// Proves that a backup brings back what was lost, and nothing that people have withdrawn since.
//
//   npm run e2e:up
//   npm run e2e:restore
//
// It works on the site for the browser tests, with made-up families. It never touches a real one.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { COMPOSE, compose, get, ROOT, siteIsReady, step, wait } from './stack.mjs';

const sql = (query) =>
  compose('exec', '-T', 'postgres', 'psql', '-U', 'postgres', '-d', 'obnovimo', '-Atc', query);

const backup = (...args) => compose('exec', '-T', 'backup', 'backup', ...args);

const project = async (slug) => JSON.parse((await get(`/api/v1/projects/${slug}`)).body);
const statusOf = async (slug) => (await get(`/api/v1/projects/${slug}`)).status;

async function photograph(id) {
  const { status, body } = await get(`/api/v1/media/${id}/medium`);
  return status === 200 ? createHash('sha256').update(body).digest('hex') : `status ${status}`;
}

/** Runs the script for servers, and answers what visitors saw in the meantime. */
async function restore(...args) {
  const script = spawn('sh', ['infrastructure/scripts/restore.sh', ...args], {
    cwd: ROOT,
    env: { ...process.env, COMPOSE_OPTIONS: COMPOSE.join(' ') },
    stdio: 'inherit',
  });
  let isRunning = true;
  const ended = new Promise((resolve) => script.on('close', resolve)).finally(() => {
    isRunning = false;
  });
  const seen = [];
  while (isRunning) {
    seen.push(await get('/').catch(() => ({ status: 0, text: '' })));
    await wait(250);
  }
  assert.equal(await ended, 0, 'restore.sh');
  await siteIsReady();
  return seen;
}

const backups = () => backup('list').match(/^\d{4}-\S+Z/gm) ?? [];

await siteIsReady();

// -------------------------------------------------------------------------------------------------

step('Choosing five families, and a backup of the site as it is now');
const families = sql(`
  SELECT p.slug || ' ' || p.id || ' ' || p."ownerId" || ' ' || i.id
  FROM "ReconstructionProject" p
  JOIN "ProjectContact" c ON c."projectId" = p.id AND c."isPublic"
  JOIN LATERAL (
    SELECT id FROM "ProjectImage" WHERE "projectId" = p.id AND "hiddenAt" IS NULL LIMIT 1
  ) i ON true
  JOIN "User" u ON u.id = p."ownerId" AND u.status = 'ACTIVE'
  WHERE p.status IN ('PUBLISHED', 'IN_PROGRESS')
  ORDER BY p."createdAt", p.id
`)
  .split('\n')
  .map((line) => line.split(' '))
  .map(([slug, id, ownerId, imageId]) => ({ slug, id, ownerId, imageId }))
  // Each of them belongs to somebody else.
  .filter(({ ownerId }, index, all) => all.findIndex((one) => one.ownerId === ownerId) === index);
assert.ok(families.length >= 5, `only ${families.length} families have a public phone and a photo`);
const [accident, phone, hidden, photo, erased] = families;

const before = {
  project: await project(accident.slug),
  photograph: await photograph(accident.imageId),
};
assert.ok(before.project.requirements.length > 0);
backup('create');
const first = backups().at(-1);

const providers = sql(`
  SELECT id FROM "HelpProvider" WHERE status = 'PUBLISHED' AND "isActive" ORDER BY "createdAt", id
`).split('\n');
assert.ok(providers.length >= 3, 'three public offers of help');
const [paused, removed, untouched] = providers;
const isListed = async (id) => (await get(`/api/v1/providers/${id}`)).status === 200;
assert.ok(await isListed(removed));

step('Later, some people withdraw something');
sql(`
  UPDATE "HelpProvider" SET "isActive" = false WHERE id = '${paused}';
  DELETE FROM "HelpProvider" WHERE id = '${removed}';
  UPDATE "ProjectContact" SET phone = NULL, "isPublic" = false, "consentedAt" = NULL
  WHERE "projectId" = '${phone.id}';
  UPDATE "ReconstructionProject" SET "statusBeforeHidden" = status, status = 'UNPUBLISHED'
  WHERE id = '${hidden.id}';
  DELETE FROM "ProjectImage" WHERE id = '${photo.imageId}';
  INSERT INTO "AuditLog" (action, "entityType", "entityId")
  VALUES ('ACCOUNT_ERASED', 'User', '${erased.ownerId}');
  DELETE FROM "User" WHERE id = '${erased.ownerId}';
`);

step('And then something goes wrong: needs and files of another family are lost');
const key = sql(`SELECT "storageKey" FROM "ProjectImage" WHERE id = '${accident.imageId}'`);
sql(`DELETE FROM "Requirement" WHERE "projectId" = '${accident.id}'`);
assert.match(key, /^[0-9a-f-]{36}$/);
compose(
  'exec',
  '-T',
  '--user',
  'node',
  'backend',
  'rm',
  '-r',
  `/data/uploads/${key.slice(0, 2)}/${key}`,
);
assert.equal((await project(accident.slug)).requirements.length, 0);
assert.equal(await photograph(accident.imageId), 'status 404');

step(`Restoring ${first}`);
const seen = await restore(first);
const notice = seen.find(({ status }) => status === 503);
assert.match(notice?.text ?? '', /Sajt se trenutno ažurira/, 'visitors read what is going on');
assert.ok(
  seen.every(({ status }) => [200, 503].includes(status)),
  'and never see anything else',
);

const after = await project(accident.slug);
assert.deepEqual(after, before.project, 'the project is exactly as it was');
assert.equal(await photograph(accident.imageId), before.photograph, 'and so is its photograph');

assert.equal((await project(phone.slug)).contact.hasPublicPhone, false, 'the number stays hidden');
assert.equal(
  sql(`SELECT count(*) FROM "ConsentRecord" WHERE "projectId" = '${phone.id}'
       AND type = 'PUBLIC_PHONE' AND "withdrawnAt" IS NULL`),
  '0',
);
assert.equal(await statusOf(hidden.slug), 410, 'the hidden project stays hidden');
assert.ok(
  !(await project(photo.slug)).images.some(({ id }) => id === photo.imageId),
  'the deleted photograph stays deleted',
);
assert.equal(await photograph(photo.imageId), 'status 404');
assert.deepEqual(
  [await isListed(paused), await isListed(removed), await isListed(untouched)],
  [false, false, true],
  'offers of help that were paused or deleted do not return',
);
assert.equal(await statusOf(erased.slug), 410, 'nothing of the erased account is public');
assert.equal(
  sql(`SELECT status || ' ' || ("deletionScheduledFor" <= now() AT TIME ZONE 'UTC')
       FROM "User" WHERE id = '${erased.ownerId}'`),
  'DELETION_REQUESTED true',
  'and the API will erase it again',
);
assert.equal(sql('SELECT count(*) FROM "Session"'), '0', 'everybody signs in again');
assert.equal(
  sql(`SELECT metadata->>'backup' FROM "AuditLog" ORDER BY id DESC LIMIT 1`),
  first,
  'the audit log says what happened',
);

step('The state from just before that was saved too');
const safetyCopy = backups().at(-1);
assert.notEqual(safetyCopy, first);
await restore(safetyCopy, '--as-it-was');
assert.equal((await project(accident.slug)).requirements.length, 0, 'the accident is back');
assert.equal(sql(`SELECT count(*) FROM "User" WHERE id = '${erased.ownerId}'`), '0');

step('With --as-it-was the first backup brings back everything');
await restore(first, '--as-it-was');
assert.deepEqual(await project(accident.slug), before.project);
assert.equal((await project(phone.slug)).contact.hasPublicPhone, true);
assert.equal(await statusOf(hidden.slug), 200);
assert.ok((await project(photo.slug)).images.some(({ id }) => id === photo.imageId));
assert.equal(await statusOf(erased.slug), 200);
assert.ok((await isListed(paused)) && (await isListed(removed)));

step('A damaged backup is refused');
compose(
  'exec',
  '-T',
  '--user',
  '1000',
  'backup',
  'sh',
  '-c',
  `cp /backups/${first}/rows.txt /tmp/rows.copy && echo x >> /backups/${first}/rows.txt`,
);
assert.throws(() => backup('verify', first));
compose(
  'exec',
  '-T',
  '--user',
  '1000',
  'backup',
  'sh',
  '-c',
  `cp /tmp/rows.copy /backups/${first}/rows.txt`,
);
backup('verify', first);

assert.equal(
  sql(
    `SELECT count(*) FROM pg_database WHERE datname NOT IN ('postgres', 'obnovimo') AND NOT datistemplate`,
  ),
  '0',
  'no databases are left behind',
);
console.log('\nBackup and restore work.');
