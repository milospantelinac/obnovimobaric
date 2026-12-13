/**
 * Compiles after every change and then starts the API again: npm run dev -w @obnovimo/backend
 *
 * "node --watch" does almost the same. On Windows, however, it also starts again when an editor, a
 * virus scanner or the website only reads a file, and requests fail at that moment.
 */
import { spawn } from 'node:child_process';
import { existsSync, watchFile } from 'node:fs';
import { createRequire } from 'node:module';

/** The compiler writes these files once, at the end of a build. See tsconfig.build.json. */
const BUILDS = ['dist/.tsbuildinfo', '../../packages/shared/dist/.tsbuildinfo'];
const SETTINGS = '../../.env';
const COMPILER = createRequire(import.meta.url).resolve('typescript/bin/tsc');

const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit' });

let api;
let isWanted = true;

function start() {
  isWanted = false;
  api = run('--enable-source-maps', 'dist/main.js');
  api.on('exit', () => {
    api = undefined;
    if (isWanted) start();
    else console.log('The API has stopped. It starts again after the next change.');
  });
}

function restart() {
  isWanted = true;
  if (api) api.kill();
  else start();
}

if (existsSync(SETTINGS)) process.loadEnvFile(SETTINGS);
run(COMPILER, '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput').on('exit', (code) =>
  process.exit(code ?? 1),
);
for (const build of BUILDS) {
  watchFile(build, { interval: 300 }, (now, before) => {
    if (now.mtimeMs !== before.mtimeMs) restart();
  });
}
start();
