import { picture } from '../support/pictures.js';
import { photo, publishedProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

test('only real photographs are accepted, and only without the place where they were taken', async ({
  browser,
}) => {
  const { family, project } = await publishedProject(browser);
  const { page } = family;
  await page.goto(`/nalog/projekti/${project.id}/fotografije`);
  await expect(page.getByRole('heading', { name: 'Dodate fotografije (1)' })).toBeVisible();
  const input = page.getByLabel('Dodaj fotografije');

  await input.setInputFiles({
    name: 'virus.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('<html><script>alert(1)</script></html>'),
  });
  await expect(page.locator('.text-danger')).toContainText(/fotografij/i);
  await picture(page, 'pogresan-fajl');
  await page.getByRole('button', { name: 'Odustani od ove fotografije' }).click();
  await expect(page.getByRole('heading', { name: 'Dodate fotografije (1)' })).toBeVisible();

  await input.setInputFiles(photo('prozori.jpg'));
  await expect(page.getByRole('heading', { name: 'Dodate fotografije (2)' })).toBeVisible();

  const { images } = await family.api<{ images: { id: string }[] }>(
    'GET',
    `/projects/${project.id}/manage`,
  );
  for (const { id } of images) {
    const response = await page.request.get(`/api/v1/media/${id}/fallback`);
    expect(response.headers()['content-type']).toBe('image/jpeg');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect((await response.body()).includes(Buffer.from('Exif'))).toBe(false);
  }
});

/** The browser makes photographs smaller before sending, so the server is asked directly as well. */
test('the server does not trust the browser', async ({ browser }) => {
  const { family, project } = await publishedProject(browser);
  const upload = async (name: string, mimeType: string, content: string | Buffer) => {
    const file = { name, mimeType, buffer: Buffer.from(content) };
    const response = await family.send(
      'POST',
      `/projects/${project.id}/images`,
      { kind: 'BEFORE' },
      file,
    );
    return response.status();
  };

  expect(await upload('x.php', 'image/png', '<?php echo 1;')).toBe(415);
  expect(await upload('x.svg', 'image/svg+xml', '<svg onload="alert(1)"/>')).toBe(415);
  expect(await upload('x.jpg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]))).toBe(
    415,
  );
});
