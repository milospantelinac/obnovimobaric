import type { OwnerOffer, Paginated } from '@obnovimo/shared';
import { captchaHeader } from '../support/captcha.js';
import { linkFor, messageFor } from '../support/mailbox.js';
import { newPerson } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { publishedProject, Someone } from '../support/someone.js';
import { expect, test } from '../support/test.js';

const CONSENT = { privacyConsent: true, trap: '' };

test('a donor without an account cancels through the link in the message', async ({
  browser,
  page: donor,
}) => {
  const { family, project } = await publishedProject(browser);
  const { email, name } = newPerson('Goran Primer');
  const need = project.requirements[0]?.id ?? '';
  await family.page.goto(`/projekti/${project.slug}`);
  const sent = await donor.request.post(`/api/v1/requirements/${need}/offers`, {
    data: { donorName: name, email, description: 'Imam 100 crepova.', quantity: 100, ...CONSENT },
    headers: {
      origin: new URL(family.page.url()).origin,
      ...(await captchaHeader(donor.request)),
    },
  });
  expect(sent.ok(), await sent.text()).toBe(true);
  const { items } = await family.api<Paginated<OwnerOffer>>(
    'GET',
    `/projects/${project.id}/offers`,
  );
  await family.api('POST', `/offers/${items[0]?.id}/respond`, { action: 'ACCEPT' });

  await donor.goto(await linkFor(email, /prosleđena porodici/i, /^\/otkazi-ponudu$/));
  await donor.getByRole('button', { name: 'Otkaži ponudu' }).click();
  await expect(donor.getByText('Ponuda je otkazana')).toBeVisible();

  // The family was counting on this help, so it hears about it.
  expect(await messageFor(family.person.email, /otkazana je ponuda/i)).toContain(name);
  await family.page.goto(`/nalog/projekti/${project.id}/ponude`);
  await expect(family.page.getByRole('listitem').filter({ hasText: name })).toContainText(
    'Otkazana',
  );
});

test('a donor with an account sees what happens to an offer', async ({ browser }) => {
  const { family, project } = await publishedProject(browser);
  const donor = await Someone.registered(browser, 'Vesna Primer', 'DONOR');
  const { page } = donor;

  await page.goto(`/projekti/${project.slug}`);
  await page.getByRole('button', { name: /^Mogu da pomognem/ }).click();
  const dialog = page.getByRole('dialog');
  // The name and the contact come from the account.
  await expect(dialog.getByLabel('Vaše ime ili naziv firme')).toHaveValue('Vesna Primer');
  await expect(dialog.getByLabel('E-pošta')).toHaveValue(donor.person.email);
  await dialog.getByLabel('Šta možete da ponudite?').fill('Imam 40 crepova od starog krova.');
  await dialog.getByLabel('Koliko?').fill('40');
  await dialog.getByRole('button', { name: 'Pošalji ponudu porodici' }).click();
  await expect(dialog.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Pošalji ponudu porodici' }).click();
  await expect(dialog.getByText(/Porodica je dobila Vašu ponudu/)).toBeVisible();

  await family.page.goto(`/nalog/projekti/${project.id}/ponude`);
  await family.page.getByRole('button', { name: /^Ne prihvatam/ }).click();
  const answer = family.page.getByRole('dialog');
  await answer.getByLabel('Poruka').fill('Crep smo u međuvremenu dobili. Hvala Vam!');
  await answer.getByRole('button', { name: 'Ne prihvatam' }).click();
  await expect(answer).toBeHidden();

  await page.goto('/nalog/ponude');
  await expect(page.getByText('Crep smo u međuvremenu dobili. Hvala Vam!')).toBeVisible();
  await picture(page, 'odbijena-ponuda');
});

test('what a family no longer needs disappears from the public lists', async ({
  browser,
  page: visitor,
}) => {
  const { family, project } = await publishedProject(browser);
  const address = `/projekti/${project.slug}`;
  await visitor.goto(address);
  await expect(visitor.getByRole('button', { name: /^Mogu da pomognem/ })).toHaveCount(1);

  await family.page.goto(`/nalog/projekti/${project.id}/materijal`);
  await family.page.getByRole('button', { name: /^Više nije potrebno/ }).click();
  await family.page.getByRole('dialog').getByRole('button', { name: 'Više nije potrebno' }).click();
  await expect(family.page.getByRole('dialog')).toBeHidden();
  await expect(family.page.getByText('Više nije potrebno (1)')).toBeVisible();

  await visitor.reload();
  await expect(visitor.getByRole('button', { name: /^Mogu da pomognem/ })).toHaveCount(0);
});
