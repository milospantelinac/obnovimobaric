// Checks what surrounds the two applications: nginx, HTTPS, limits, logs and the rights of the
// containers.
//
//   npm run e2e:up
//   npm run e2e:server
//
// The site is stopped for a moment and gets another certificate, so nothing else should use it.

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { connect } from 'node:tls';
import {
  compose,
  composeQuietly,
  containerOf,
  docker,
  get,
  open,
  PLAIN_SITE,
  SITE,
  siteIsReady,
  step,
  until,
  wait,
} from './stack.mjs';

const SERVICES = ['postgres', 'backend', 'frontend', 'nginx', 'backup'];
const inspect = (service, format) => docker('inspect', '--format', format, containerOf(service));

function certificate() {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: 'localhost', port: 8443, rejectUnauthorized: false }, () => {
      resolve(socket.getPeerCertificate().fingerprint256);
      socket.destroy();
    });
    socket.on('error', reject);
  });
}

await siteIsReady();

// -------------------------------------------------------------------------------------------------

step('Every other address leads to the right one');
for (const answer of [
  await get(`${PLAIN_SITE}/projekti?q=crep`),
  await get('/projekti?q=crep', { headers: { host: 'www.example.org' } }),
]) {
  assert.equal(answer.status, 301);
  assert.equal(answer.headers.location, `${SITE}/projekti?q=crep`);
}

step('Photographs can only be reached through the API');
for (const path of [
  '/_uploads/',
  '/_uploads/a/b/medium.webp',
  '/_uploads/%2e%2e/%2e%2e/etc/passwd',
]) {
  assert.notEqual((await get(path)).status, 200, path);
}

step('Only nginx can be reached from outside');
for (const service of SERVICES) {
  const published = Object.values(
    JSON.parse(inspect(service, '{{json .NetworkSettings.Ports}}')),
  ).filter(Boolean);
  assert.equal(published.length, service === 'nginx' ? 2 : 0, service);
}

step('No container has more rights than it needs');
for (const service of SERVICES) {
  assert.equal(inspect(service, '{{.HostConfig.ReadonlyRootfs}}'), 'true', service);
  assert.equal(inspect(service, '{{json .HostConfig.CapDrop}}'), '["ALL"]', service);
  assert.equal(
    inspect(service, '{{json .HostConfig.SecurityOpt}}'),
    '["no-new-privileges:true"]',
    service,
  );
  assert.notEqual(inspect(service, '{{.HostConfig.Memory}}'), '0', service);

  const processes = docker('top', containerOf(service), '-eo', 'uid,pid,comm')
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    // The first process only passes signals on. Where a container starts as root, it stays root.
    .filter(([, , name]) => name !== 'docker-init');
  assert.ok(processes.length > 0);
  for (const [user, , name] of processes) assert.notEqual(user, '0', `${service}: ${name}`);
}

step('Too large requests end before they have arrived');
for (const [path, size, expected] of [
  [`/api/v1/projects/${randomUUID()}/images`, 14 * 1024 * 1024, 413],
  ['/api/v1/auth/login', 200 * 1024, 413],
]) {
  const { call, answer } = open(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': size },
    pause: true,
  });
  const { status, headers, json } = await answer;
  call.destroy();
  assert.equal(status, expected, path);
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.match(json().message, /^Fajl je prevelik/);
}

step('One visitor cannot keep the server busy for all others');
const held = Array.from({ length: 130 }, () =>
  open('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': 10 },
    pause: true,
  }),
);
const refused = await Promise.race(held.map(({ answer }) => answer));
assert.equal(refused.status, 429);
assert.equal(refused.headers['retry-after'], '60');
assert.equal(refused.json().code, 'TOO_MANY_REQUESTS');
for (const { call, answer } of held) {
  answer.catch(() => undefined);
  call.destroy();
}
await siteIsReady();

const crowd = [];
for (let round = 0; round < 8; round += 1) {
  crowd.push(...(await Promise.all(Array.from({ length: 60 }, () => get('/robots.txt')))));
}
const stopped = crowd.filter(({ status }) => status === 429);
console.log(`${crowd.length} pages at once: ${stopped.length} refused`);
assert.ok(stopped.length > 0 && stopped.length < crowd.length);
assert.match(stopped[0].text, /Previše zahteva za kratko vreme/);
assert.equal(stopped[0].headers['retry-after'], '60');
assert.equal(stopped[0].headers['strict-transport-security'], 'max-age=31536000');
// Until this "visitor" is forgotten: 150 waiting requests, 30 each second.
await wait(6_000);

step('A program that stops finishes its work, and visitors read what is going on');
const search = `tajna-${randomUUID()}`;
const pretended = '203.0.113.77';
const visit = (path) => get(`${path}?q=${search}`, { headers: { 'x-forwarded-for': pretended } });
assert.equal((await visit('/projekti')).status, 200);

compose('stop', 'backend');
const withoutApi = await visit('/projekti');
assert.equal(withoutApi.status, 200, 'the page itself is still there');
assert.match(withoutApi.text, /ne možemo da se povežemo sa serverom/);
assert.doesNotMatch(withoutApi.text, /Internal Server Error/);
const api = await visit('/api/v1/projects');
assert.equal(api.status, 503);
assert.equal(api.json().code, 'UNAVAILABLE');

compose('stop', 'frontend');
const notice = await visit('/projekti');
assert.equal(notice.status, 503);
assert.equal(notice.headers['retry-after'], '30');
assert.match(notice.text, /Sajt se trenutno ažurira/);

for (const service of ['backend', 'frontend']) {
  // 137 would mean that it didn't react and was killed.
  const code = inspect(service, '{{.State.ExitCode}}');
  console.log(`${service} ended with ${code}`);
  assert.ok(['0', '143'].includes(code), service);
}
compose('up', '-d');
await siteIsReady();

step('Logs contain neither addresses of visitors nor what they searched for');
const gateways = docker(
  'network',
  'inspect',
  'obnovimo-e2e_outside',
  '--format',
  '{{range .IPAM.Config}}{{.Gateway}} {{end}}',
).split(' ');
const logs = composeQuietly(
  'logs',
  '--no-color',
  '--no-log-prefix',
  'nginx',
  'frontend',
  'backend',
);
assert.match(logs, /GET localhost\/projekti 200/, 'nginx writes a log');
assert.match(logs, /\[error\].*client: \d+\.\d+\.\d+\.0,/, 'also about errors');
for (const secret of [search, pretended, ...gateways.filter(Boolean)]) {
  const line = logs.split('\n').find((text) => text.includes(secret));
  assert.equal(line, undefined, `found ${secret}`);
}

step('A new certificate is used without a restart, and a broken one is not');
const inCertificates = (command) =>
  docker(
    'run',
    '--rm',
    '--volume',
    'obnovimo-e2e_e2e-certificates:/certs',
    '--workdir',
    '/certs',
    '--user',
    'root',
    '--entrypoint',
    'sh',
    'obnovimo-nginx',
    '-c',
    command,
  );
const create = (key, file) =>
  `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 ` +
  `-subj /CN=localhost -addext subjectAltName=DNS:localhost -keyout ${key} -out ${file} 2>/dev/null`;

const temporary = await certificate();
inCertificates(`${create('privkey.pem', 'fullchain.pem')} && chown 101 *.pem`);
await until('the new certificate', async () => (await certificate()) !== temporary, 90);
const renewed = await certificate();

// The key of another certificate.
inCertificates(`${create('privkey.pem', '/tmp/other.pem')} && chown 101 *.pem`);
await until(
  'the message about the broken pair',
  async () => composeQuietly('logs', '--no-color', 'nginx').includes("don't belong together"),
  90,
);
assert.equal(await certificate(), renewed, 'the last good one stays');
await siteIsReady();

// Back to the temporary one, so that the test can be repeated.
inCertificates('rm fullchain.pem privkey.pem');

console.log('\nThe server is set up correctly.');
