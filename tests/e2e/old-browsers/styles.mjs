import postcss from 'postcss';
import { SITE } from './visit.mjs';

/** What an old browser may leave out, because nobody misses it. */
const HARMLESS = [
  // Lines, ticks and photographs look a little different.
  'accent-color:',
  'aspect-ratio:',
  'text-decoration: underline dotted',
  'text-wrap:',
  // Only comfort.
  'overscroll-behavior:',
  'scroll-behavior:',
  ':has(',
  // Another line of the same rule does it for them.
  'appearance:',
  'overflow-wrap: anywhere',
  'user-select:',
  // They draw their own frame around the element that has the keyboard.
  ':focus-visible',
  // There is nothing behind a window that they would have to darken, see base.css.
  '::backdrop',
  // Tailwind's basic rules for hints and dates in fields. The site has its own colour for hints.
  'color: color-mix(in oklab,currentcolor 50%,transparent)',
  'min-height: 1lh',
];
const FOR_ONE_BROWSER = /(^|[\s:])-(moz|ms|o|webkit)-/;
const KNOWN_BLOCKS = ['charset', 'font-face', 'keyframes', 'media', 'property', 'supports'];

/** Everything in the finished stylesheet that this browser would skip without a word. */
export async function unknownStyles(browser) {
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  await page.goto(SITE);
  const css = await page.evaluate(async () => {
    const links = [...document.querySelectorAll('link[rel="stylesheet"]')];
    const files = links.map(({ href }) => fetch(href).then((response) => response.text()));
    return (await Promise.all(files)).join('\n');
  });

  const declarations = new Set();
  const selectors = new Set();
  const queries = new Set();
  const unknown = [];
  postcss.parse(css).walk((node) => {
    const block = node.parent.type === 'atrule' ? node.parent.name : '';
    if (
      node.type === 'decl' &&
      !node.prop.startsWith('--') &&
      !/^(font-face|property)$/.test(block)
    )
      declarations.add(`${node.prop}: ${node.value}`);
    if (node.type === 'rule' && !block.endsWith('keyframes')) selectors.add(node.selector);
    if (node.type === 'atrule' && node.name === 'media') queries.add(node.params);
    if (node.type === 'atrule' && !KNOWN_BLOCKS.some((name) => node.name.endsWith(name)))
      unknown.push(`@${node.name} ${node.params}`);
  });

  // An empty page, because the site doesn't allow anybody to add styles.
  await page.goto('about:blank');
  unknown.push(
    ...(await page.evaluate(
      (wanted) => {
        const { sheet } = document.head.appendChild(document.createElement('style'));
        const accepts = (selector) => {
          try {
            sheet.insertRule(`${selector} {}`);
            return true;
          } catch {
            return false;
          }
        };
        return [
          ...wanted.declarations.filter((declaration) => !CSS.supports(`(${declaration})`)),
          ...wanted.selectors.filter((selector) => !accepts(selector)),
          ...wanted.queries.filter((query) => matchMedia(query).media === 'not all'),
        ];
      },
      { declarations: [...declarations], selectors: [...selectors], queries: [...queries] },
    )),
  );
  await page.close();
  return unknown.filter(
    (text) => !FOR_ONE_BROWSER.test(text) && !HARMLESS.some((known) => text.includes(known)),
  );
}
