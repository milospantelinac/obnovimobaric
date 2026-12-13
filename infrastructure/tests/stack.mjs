// What the two tests in this folder need: the site from docker-compose.e2e.yml, with made-up families.
// They never touch a real one.

import { execFileSync } from 'node:child_process';
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const SITE = 'https://localhost:8443';
export const PLAIN_SITE = 'http://localhost:8088';
export const COMPOSE = [
  '--env-file',
  'tests/e2e/stack.env',
  '-f',
  'docker-compose.prod.yml',
  '-f',
  'docker-compose.e2e.yml',
];

const run = (args, stderr) =>
  execFileSync('docker', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', stderr],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

export const docker = (...args) => run(args, 'inherit');
export const compose = (...args) => run(['compose', ...COMPOSE, ...args], 'inherit');
/** The same without the progress messages, which Compose writes to the error output. */
export const composeQuietly = (...args) => run(['compose', ...COMPOSE, ...args], 'ignore');

export const containerOf = (service) =>
  docker(
    'ps',
    '--all',
    '--quiet',
    '--filter',
    'label=com.docker.compose.project=obnovimo-e2e',
    '--filter',
    `label=com.docker.compose.service=${service}`,
  );

/**
 * One request over a connection of its own. With `pause` only the headers are sent, as if the rest
 * were still on its way.
 */
export function open(address, { method = 'GET', headers = {}, pause = false } = {}) {
  const url = address.startsWith('/') ? `${SITE}${address}` : address;
  const send = url.startsWith('https:') ? https : http;
  // The certificate is one that nginx or the test made.
  const call = send(url, { method, headers, agent: false, rejectUnauthorized: false });
  const answer = new Promise((resolve, reject) => {
    call.on('response', (response) => {
      const parts = [];
      response.on('data', (part) => parts.push(part));
      response.on('end', () => {
        const body = Buffer.concat(parts);
        resolve({
          status: response.statusCode,
          headers: response.headers,
          body,
          text: body.toString('utf8'),
          json: () => JSON.parse(body.toString('utf8')),
        });
      });
      response.on('error', reject);
    });
    call.on('error', reject);
  });
  if (pause) call.flushHeaders();
  else call.end();
  return { call, answer };
}

export const get = (address, options) => open(address, options).answer;

export const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Asks again and again until the answer is true. */
export async function until(what, isDone, seconds = 90) {
  for (const end = Date.now() + seconds * 1_000; Date.now() < end; await wait(500)) {
    if (await isDone().catch(() => false)) return;
  }
  throw new Error(`Waited ${seconds} seconds for: ${what}`);
}

export const siteIsReady = () =>
  until('the site answers', async () => {
    const answers = await Promise.all([get('/api/v1/health/ready'), get('/healthz')]);
    return answers.every(({ status }) => status === 200);
  });

export const step = (text) => console.log(`\n# ${text}`);
