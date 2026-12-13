import { publishedProject, Someone } from '../support/someone.js';
import { DONOR } from '../support/people.js';
import { expect, test } from '../support/test.js';

/**
 * What browsers are told about the site. The development setup has neither HTTPS nor a
 * Content-Security-Policy, so this is only about the production build.
 */
test.skip(
  ({ baseURL }) => !baseURL?.startsWith('https:'),
  'the development setup works without HTTPS',
);

test('every answer carries the protective headers', async ({ browser, request }) => {
  const { project } = await publishedProject(browser);
  const image = `/api/v1/media/${project.images[0]!.id}/medium`;

  for (const address of ['/', '/nema-ove-stranice', '/api/v1/projects', image, '/robots.txt']) {
    const headers = (await request.get(address)).headers();
    expect(headers, address).toMatchObject({
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': expect.stringMatching(/^(no-referrer|strict-origin-when-cross-origin)$/),
    });
    // Nothing about the software, because a version number tells which known holes to try.
    expect(headers['x-powered-by'], address).toBeUndefined();
    expect(headers.server, address).toBe('nginx');
  }
});

test('scripts that somebody smuggles into a page do not run', async ({ page, problems }) => {
  const policyOf = async (address: string): Promise<string> =>
    (await page.goto(address))!.headers()['content-security-policy']!;

  const policy = await policyOf('/projekti');
  expect(policy).toContain(
    "child-src 'none'; media-src 'none'; object-src 'none'; script-src 'self' ",
  );
  expect(policy).not.toMatch(/unsafe|data:|\*/);
  const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
  expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  expect(await policyOf('/projekti'), 'the number is different each time').not.toContain(nonce);

  const ran = await page.evaluate(async () => {
    const marks: string[] = [];
    Object.assign(window, { mark: (name: string) => marks.push(name) });

    const script = document.createElement('script');
    script.textContent = 'mark("script")';
    document.body.append(script);

    const holder = document.createElement('div');
    holder.innerHTML = '<img src="/nema-slike.png" onerror="mark(\'attribute\')">';
    document.body.append(holder);

    const foreign = document.createElement('script');
    foreign.src = 'https://example.org/script.js';
    const answer = new Promise((resolve) => {
      foreign.onload = () => resolve(marks.push('foreign'));
      foreign.onerror = resolve;
    });
    document.body.append(foreign);
    await answer;

    // Time for the picture to fail.
    await new Promise((resolve) => setTimeout(resolve, 500));
    return marks;
  });
  expect(ran).toEqual([]);
  // The browser says what it has refused. Nothing of that is a problem here.
  expect(problems.length).toBeGreaterThan(0);
  problems.splice(0);
});

test('a session travels only over HTTPS', async ({ browser }) => {
  const donor = await Someone.signedIn(browser, DONOR);
  const cookies = await donor.page.context().cookies();
  expect(cookies.map(({ name }) => name).sort()).toEqual([
    '__Secure-ob_access',
    '__Secure-ob_refresh',
    'ob_csrf',
  ]);
  for (const { name, secure } of cookies) expect(secure, name).toBe(true);
});
