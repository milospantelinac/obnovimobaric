/**
 * Does the site still work on a phone that no longer gets updates? npm run e2e:old
 *
 * The other tests use the newest browsers. They don't notice when a package begins to use something
 * that was invented later than the phone.
 */
import playwright from 'playwright-core';
import { unknownStyles } from './styles.mjs';
import { visit } from './visit.mjs';

let isGood = true;

for (const name of ['chromium', 'webkit']) {
  const browser = await playwright[name].launch();
  console.log(`${name} ${browser.version()}`);

  const unknown = await unknownStyles(browser);
  console.log(`  ${unknown.length === 0 ? 'ok   ' : 'FAIL '} the stylesheet`);
  for (const style of unknown) console.log(`          doesn't know  ${style}`);

  const hasArrived = await visit(browser, `/pictures/${name}`);
  isGood = isGood && unknown.length === 0 && hasArrived;
  await browser.close();
}
process.exit(isGood ? 0 : 1);
