import { randomBytes } from 'crypto';
import fs from 'fs';
import http from 'http';

/** nginx's own address, because the browser shares its network. */
export const SITE = 'https://localhost:8443';

const WINDOW = 'dialog[open]';

/**
 * Somebody with an old phone looks around, calls a family, offers help, opens an account and reports
 * damage with a photograph. Every step leaves a picture. Returns whether all of them worked.
 */
export async function visit(browser, folder) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    // Without "isMobile", because then Safari's engine can't press anything after the first picture.
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    locale: 'sr-Latn-RS',
  });
  context.setDefaultTimeout(15_000);
  const problems = [];
  context.on('page', (opened) => {
    opened.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
    opened.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });
  });
  const page = await context.newPage();
  const person = {
    email: `stari-telefon-${randomBytes(6).toString('hex')}@example.com`,
    password: `proba-${randomBytes(9).toString('hex')}`,
  };

  fs.mkdirSync(folder, { recursive: true });
  for (const [index, [title, step]] of Object.entries(steps(page, person)).entries()) {
    let failure = '';
    try {
      await step();
      // A new page is already in the address bar before it is on the screen.
      await page.waitForTimeout(500);
    } catch (error) {
      failure = `${error.message.slice(0, 600)}\nat ${page.url()}`;
    }
    const name = `${String(index + 1).padStart(2, '0')}-${title.replace(/\W+/g, '-')}.png`;
    await page.screenshot({ path: `${folder}/${name}`, fullPage: true });

    const found = [failure, ...problems].filter(Boolean);
    console.log(`  ${found.length === 0 ? 'ok   ' : 'FAIL '} ${title}`);
    if (found.length > 0) {
      console.log(found.join('\n').replace(/^/gm, '          '));
      return false;
    }
  }
  await context.close();
  return true;
}

function steps(page, { email, password }) {
  const { at, choose, fill, follow, isClosed, open, press, see, tap, tapEach } = actions(page);

  return {
    'the menu leads to the services': async () => {
      await open('/');
      await tap('header summary');
      await follow('Šta je potrebno', 'header');
      await at('/projekti$');
      await follow('Usluge', 'main');
      await at('/usluge$');
    },
    'the telephone number of a family': async () => {
      await open('/projekti');
      const projects = await page.evaluate(() =>
        fetch('/api/v1/projects?limit=20').then((response) => response.json()),
      );
      for (const { slug } of projects.items) {
        await open(`/projekti/${slug}`);
        // Not every family has published one.
        if (/Pozovi porodicu/.test(await page.textContent('main'))) break;
      }
      await press('Pozovi porodicu', '#kontakt');
      await page.waitForSelector('#kontakt a[href^="tel:"]');
    },
    'an offer without an account': async () => {
      await press('Mogu da pomognem', 'li[id^="potreba-"]');
      await fill('Šta možete da ponudite?', 'Dva nova PVC prozora.', WINDOW);
      await fill('Vaše ime ili naziv firme', 'Stolarija Primer', WINDOW);
      await fill('E-pošta', `ponuda-${email}`, WINDOW);
      await tap(`${WINDOW} input[type="checkbox"]`);
      await press('Pošalji ponudu porodici', WINDOW);
      await see('Hvala. Porodica je dobila Vašu ponudu', WINDOW);
      await press('U redu', WINDOW);
      await isClosed();
    },
    'an account': async () => {
      await follow('Prijavi štetu', 'footer');
      await at('/prijavi-stetu$');
      await fill('Ime i prezime', 'Milica Primer');
      await fill('E-pošta', email);
      await fill('Lozinka', password);
      await tapEach('form input[type="checkbox"]:not([tabindex="-1"])');
      await press('Otvori nalog i nastavi');
      await at('/potvrdite-email$');
      await see('Potvrdio/la sam adresu');
      const other = await page.context().newPage();
      await other.goto(await linkFromMessage(email, '/potvrda-adrese'));
      await other.waitForFunction(() => /potvrđena/i.test(document.body.textContent));
      await other.close();
      await press('Potvrdio/la sam adresu');
      await see('Ko prima pomoć?');
    },
    'step 1, contact': async () => {
      await fill('Ime koje će ljudi videti', 'Porodica Primer');
      await fill('Broj telefona', '060 000 12 34');
      await press('Sačuvaj i nastavi');
      await at('/steta$');
    },
    'step 2, damage': async () => {
      await see('Naslov projekta');
      await fill('Naslov projekta', 'Obnova krova i prozora');
      await tap('form input[type="checkbox"]');
      await fill('Šta se dogodilo i šta je oštećeno?', 'Oštećen je krov, a popucala su i stakla.');
      await fill('Približna lokacija', 'blizu škole');
      await tap('form input[type="radio"]');
      await press('Sačuvaj i nastavi');
      await at('/fotografije$');
    },
    'step 3, a photograph': async () => {
      const field = await page.waitForSelector('input[type="file"]', { state: 'attached' });
      await field.setInputFiles('krov.jpg');
      await see('Dodate fotografije (1)');
      await follow('Nastavi');
      await at('/materijal$');
    },
    'step 4, a material': async () => {
      await press('Dodaj materijal');
      await choose('Koji materijal Vam je potreban?', 'Crep', WINDOW);
      await fill('Koliko Vam ukupno treba?', '200', WINDOW);
      await press('Sačuvaj', WINDOW);
      await isClosed();
      await see('Crep', 'main li');
      await follow('Nastavi');
      await at('/usluge$');
    },
    'steps 5 and 6, the application is sent': async () => {
      await follow('Nastavi');
      await see('Pošalji prijavu na pregled');
      await tapEach('main input[type="checkbox"]');
      await press('Pošalji prijavu na pregled');
      await at('/nalog/projekti/[0-9a-f-]+$');
    },
    'another sign-in': async () => {
      await page.context().clearCookies();
      await open('/prijava');
      await fill('E-pošta', email);
      await fill('Lozinka', password);
      await press('Prijavi se');
      await at('/nalog$');
      await see('Obnova krova i prozora');
    },
  };
}

/**
 * Playwright from 2021 can't find a field by its label or wait for an address, and it doesn't scroll
 * to something that is further down in a window.
 */
function actions(page) {
  const click = async (element) => {
    await element.evaluate((found) => found.scrollIntoView({ block: 'center' }));
    await element.click();
  };
  const find = async (selector, text, within) => {
    const found = await page.waitForFunction(
      ([wanted, start, root]) =>
        Array.from(document.querySelectorAll(`:is(${root}) :is(${wanted})`)).find(
          (element) =>
            element.getClientRects().length > 0 &&
            element.textContent.replace(/\s+/g, ' ').trim().startsWith(start),
        ),
      [selector, text, within],
    );
    return found.asElement();
  };
  const field = async (label, within) => {
    const found = await find('label', label, within);
    return (await found.evaluateHandle((element) => element.control)).asElement();
  };

  return {
    open: async (path) => {
      await page.goto(SITE + path);
      await page.waitForSelector('html[data-ready]', { state: 'attached' });
    },
    at: (end) => page.waitForFunction((path) => new RegExp(path).test(location.pathname), end),
    see: (text, within = 'body') => find('*', text, within),
    isClosed: () => page.waitForSelector(WINDOW, { state: 'detached' }),
    press: async (text, within = 'body') => click(await find('button', text, within)),
    follow: async (text, within = 'body') => click(await find('a[href]', text, within)),
    tap: async (selector) => click(await page.waitForSelector(selector)),
    tapEach: async (selector) => {
      await page.waitForSelector(selector);
      for (const element of await page.$$(selector)) await click(element);
    },
    fill: async (label, text, within = 'body') => (await field(label, within)).fill(text),
    choose: async (label, option, within = 'body') =>
      (await field(label, within)).selectOption({ label: option }),
  };
}

/** The address in a message that the site has sent, as Mailpit received it. */
async function linkFromMessage(email, path) {
  const ask = (question) =>
    new Promise((resolve, reject) => {
      const request = http.get(`${process.env.E2E_MAIL_URL}/api/v1/${question}`, (response) => {
        let text = '';
        response.on('data', (part) => (text += part));
        response.on('end', () => resolve(JSON.parse(text)));
      });
      request.on('error', reject);
    });

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const { messages } = await ask(`search?query=${encodeURIComponent(`to:"${email}"`)}`);
    for (const { ID } of messages) {
      const { Text } = await ask(`message/${ID}`);
      const link = Text.match(/https?:\/\/\S+/g)?.find((address) => address.includes(path));
      if (link) return link;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`No message with ${path} has arrived for ${email}.`);
}
