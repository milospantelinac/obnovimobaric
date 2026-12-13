/**
 * Makes the icons and the default sharing picture in `public`, from the mark and the drawing that
 * the site itself uses. Needed only after the name, the headline or the drawing changes:
 *
 *   npm run dev -w @obnovimo/frontend            (in another terminal)
 *   npm run images -w @obnovimo/frontend -- http://localhost:3000
 *
 * It needs Playwright's Chromium, or an installed Chrome with PLAYWRIGHT_CHANNEL=chrome.
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const site = process.argv[2] ?? 'http://localhost:3000';
const PUBLIC = new URL('../public/', import.meta.url);
const FOREST = '#38583e';
const SAGE = '#e7ede3';
const PAPER = '#f6f4ee';

/** The mark again, with fewer and thicker dashes, because it has to work at 16 pixels. */
const mark = (color) => `
  <path d="M31 6 7 26.5V56h24Z" fill="${color}"/>
  <path d="M36 9.6 55 26v28H36" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="10.5 6.2"/>`;

const icon = ({ background, scale }) => {
  const offset = (64 * (1 - scale)) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="1024" height="1024">
    ${background ? `<rect width="64" height="64" fill="${background}"/>` : ''}
    <g transform="translate(${offset} ${offset}) scale(${scale})">${mark(FOREST)}</g></svg>`);
};

async function icons() {
  // On a dark tab the dark green would disappear.
  await writeFile(
    new URL('favicon.svg', PUBLIC),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <style>:root{color:${FOREST}}@media (prefers-color-scheme:dark){:root{color:${SAGE}}}</style>${mark('currentColor')}
</svg>
`,
  );
  const files = [
    ['favicon-48.png', 48, { scale: 1 }],
    ['apple-touch-icon.png', 180, { scale: 0.72, background: PAPER }],
    ['icon-192.png', 192, { scale: 0.78, background: PAPER }],
    ['icon-512.png', 512, { scale: 0.78, background: PAPER }],
    // Android cuts this one into a circle, so the house stays inside the safe area.
    ['icon-maskable-512.png', 512, { scale: 0.58, background: PAPER }],
  ];
  for (const [name, size, options] of files) {
    const image = await sharp(icon(options)).resize(size, size).png({ palette: true }).toBuffer();
    await writeFile(new URL(name, PUBLIC), image);
  }
}

async function sharePicture() {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      bypassCSP: true,
    });
    await page.goto(site, { waitUntil: 'networkidle' });
    // The development server shows its own badge in the corner.
    await page.addStyleTag({ content: 'nuxt-error-overlay-badge{display:none!important}' });
    await page.evaluate(() => {
      const drawing = document.querySelector('main svg[viewBox="60 90 660 490"]');
      // The numbers belong to the list next to the drawing, which isn't in this picture.
      for (const number of drawing.querySelectorAll('text')) number.parentElement.remove();
      const headline = document.querySelector('h1').textContent.trim();
      const name = document.querySelector('header a').textContent.trim();
      const logo = document.querySelector('header a svg');
      const layout = document.createElement('div');
      layout.innerHTML = `
        <div style="display:grid;grid-template-columns:560px 1fr;gap:24px;width:1200px;height:630px;
          padding:56px 40px 56px 64px;background:var(--color-paper);align-items:center">
          <div style="display:flex;flex-direction:column;height:100%;justify-content:space-between">
            <div data-name style="display:flex;align-items:center;gap:16px;color:var(--color-forest);
              font:700 34px/1 var(--font-display);letter-spacing:-.02em"></div>
            <div data-headline style="font:800 66px/1.06 var(--font-display);letter-spacing:-.025em;
              text-wrap:balance"></div>
            <div style="border-top:3px solid var(--color-ink);padding-top:18px;
              font:500 27px/1.4 var(--font-sans)">Materijal, rad, prevoz i znanje. Bez novca.</div>
          </div>
          <div data-drawing></div>
        </div>`;
      logo.setAttribute('style', 'width:60px;height:60px');
      const label = document.createElement('span');
      label.style.color = 'var(--color-ink)';
      label.textContent = name;
      layout.querySelector('[data-name]').append(logo, label);
      layout.querySelector('[data-headline]').textContent = headline;
      layout.querySelector('[data-drawing]').append(drawing);
      document.body.replaceChildren(layout.firstElementChild);
    });
    await page.evaluate(() => document.fonts.ready);
    const screenshot = await page.screenshot({ type: 'png' });
    const image = await sharp(screenshot).png({ palette: true, quality: 90 }).toBuffer();
    await writeFile(new URL('share.png', PUBLIC), image);
  } finally {
    await browser.close();
  }
}

await icons();
await sharePicture();
