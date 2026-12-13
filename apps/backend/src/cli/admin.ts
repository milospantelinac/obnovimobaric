import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { createAdmin, listAdmins, revokeAdmin } from './admin-accounts.js';
import { runWithDatabase } from './prisma-cli.js';

const USAGE = `Usage:
  admin create --email <address> --name <name>    New account, or rights for an existing one
  admin revoke --email <address>                  Takes the rights away and ends all sessions
  admin list

The password is asked for. Without a terminal, it is read from the ADMIN_PASSWORD variable.
Never put it on the command line: other users of the server could see it.`;

async function readPassword(): Promise<string> {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (!process.stdin.isTTY) throw new Error('No terminal. Set ADMIN_PASSWORD instead.');

  // readline prints what is typed to its output, so it gets one that goes nowhere.
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: true });
  try {
    process.stdout.write('Password (not shown): ');
    const password = await terminal.question('');
    process.stdout.write('\nRepeat it: ');
    const repeated = await terminal.question('');
    process.stdout.write('\n');
    if (password !== repeated) throw new Error('The passwords are different.');
    return password;
  } finally {
    terminal.close();
  }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { email: { type: 'string' }, name: { type: 'string' } },
});

await runWithDatabase(async (prisma) => {
  const [command] = positionals;
  if (command === 'list') console.log(await listAdmins(prisma));
  else if (command === 'create' && values.email) {
    console.log(await createAdmin(prisma, values.email, values.name, readPassword));
  } else if (command === 'revoke' && values.email) {
    console.log(await revokeAdmin(prisma, values.email));
  } else throw new Error(USAGE);
});
