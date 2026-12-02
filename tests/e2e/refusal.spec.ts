import type { Page } from '@playwright/test';
import {
  expect,
  invite,
  newContext,
  newIdentity,
  signIn,
  signInAtIssuer,
  test,
} from './support.js';

async function expectRefusal(page: Page, title: string, body: string, next: string, email: string) {
  await expect(page).toHaveURL(/\/acesso-recusado$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText(body.replace('<e-mail>', email))).toBeVisible();
  await expect(page.getByRole('strong').filter({ hasText: email })).toBeVisible();
  await expect(page.getByText('O que fazer agora')).toBeVisible();
  await expect(page.getByText(next)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Entrar com outra conta' })).toBeVisible();
}

test('not_invited shows the refusal with the address', async ({ page }) => {
  const identity = newIdentity();
  await signIn(page, identity);
  await expectRefusal(
    page,
    'Este e-mail não tem convite',
    'Você entrou como <e-mail>. O Siso funciona só com convite, então nada foi criado.',
    'Entre com o e-mail em que recebeu o convite. Se não recebeu, peça um a quem te apresentou o Siso.',
    identity.email,
  );
});

test('unverified_address shows its own text', async ({ page }) => {
  const identity = newIdentity({ emailVerified: false });
  await invite(identity.email);
  await signIn(page, identity);
  await expectRefusal(
    page,
    'Não conseguimos confirmar este e-mail',
    'Você entrou como <e-mail>. O Google não confirmou que este endereço é seu, então nada foi criado.',
    'Entre com uma conta Gmail ou com um e-mail de empresa confirmado pelo Google. Se precisar, fale com quem te apresentou o Siso.',
    identity.email,
  );
});

test('invitation_taken shows its own text', async ({ page, browser }) => {
  const owner = newIdentity();
  await invite(owner.email);
  const first = await newContext(browser);
  const firstPage = await first.newPage();
  await signIn(firstPage, owner);
  await expect(firstPage.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  await first.close();

  await signIn(page, { ...owner, sub: `${owner.sub}-outra` });
  await expectRefusal(
    page,
    'Este convite já foi usado',
    'Você entrou como <e-mail>. O convite deste e-mail já foi aceito por outra conta Google, então nada mudou.',
    'Entre com a conta Google que você usou da primeira vez. Se não tem mais acesso a ela, fale com quem te apresentou o Siso.',
    owner.email,
  );
});

test('Entrar com outra conta starts sign-in again', async ({ page }) => {
  await signIn(page, newIdentity());
  await expect(page).toHaveURL(/\/acesso-recusado$/);
  const invited = newIdentity();
  await invite(invited.email);

  await page.getByRole('link', { name: 'Entrar com outra conta' }).click();
  await expect(page).toHaveURL(/\/google\/authorize\?.*prompt=select_account/);
  await signInAtIssuer(page, invited);
  await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
});

test('reloading the refusal shows Entrar', async ({ page }) => {
  await signIn(page, newIdentity());
  await expect(page.getByRole('heading', { name: 'Este e-mail não tem convite' })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
});
