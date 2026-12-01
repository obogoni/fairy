import { expect, invite, newIdentity, signInAtIssuer, test } from './support.js';

test('signed out, any path shows Entrar', async ({ page }) => {
  for (const path of ['/', '/ajustes']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole('heading', { name: 'siso' })).toBeVisible();
    await expect(
      page.getByText('Sua agenda de todos os consultórios, num lugar só.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
    await expect(
      page.getByText('O Siso é só para convidados. Entre com o e-mail que recebeu o convite.'),
    ).toBeVisible();
  }
});

test('an invited dentist signs in and lands on Ajustes', async ({ page }) => {
  const identity = newIdentity();
  await invite(identity.email);

  await page.goto('/');
  const button = page.getByRole('link', { name: 'Entrar com Google' });
  await button.click();
  await expect(page).toHaveURL(/prompt=select_account/);
  await signInAtIssuer(page, identity);

  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conta' })).toBeVisible();
  await expect(page.getByText('Você entra com sua conta Google.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sair de todos os aparelhos' })).toBeVisible();
  // CONTA only, until Workplace (AD-002); no e-mail shown (AD-001).
  await expect(page.getByText('Locais')).toHaveCount(0);
  await expect(page.getByText('Duração padrão')).toHaveCount(0);
  await expect(page.getByText(identity.email)).toHaveCount(0);
  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === '__Host-fairy_session');
  expect(session?.httpOnly).toBe(true);
  expect(session?.secure).toBe(true);
});
