import {
  asOwner,
  expect,
  invite,
  nameFirstWorkplace,
  newContext,
  newIdentity,
  signIn,
  signInAtIssuer,
  test,
} from './support.js';

test('Sair de todos os aparelhos signs out every device', async ({ page, browser }) => {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  await nameFirstWorkplace(page, 'Clínica Bela Vista');
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  const other = await newContext(browser);
  const otherPage = await other.newPage();
  await signIn(otherPage, identity);
  await expect(otherPage.getByRole('heading', { name: 'Sua semana' })).toBeVisible();

  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs++;
    void dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Sair de todos os aparelhos' }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  expect(dialogs).toBe(0);
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === '__Host-fairy_session')).toBeUndefined();

  await otherPage.reload();
  await expect(otherPage).toHaveURL(/\/entrar$/);
  await other.close();
});

test('an expired session shows Entrar', async ({ page }) => {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  await asOwner((client) =>
    client.query(
      `update sessions set expires_at = now() - interval '1 second'
       where tenant_id = (select id from tenants where google_subject = $1)`,
      [identity.sub],
    ),
  );
  await page.reload();
  await expect(page).toHaveURL(/\/entrar$/);
});

test('signing in again returns to the path that was open', async ({ page }) => {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  await nameFirstWorkplace(page, 'Clínica Bela Vista');
  await page.goto('/ajustes?aba=conta');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();

  // The session ends elsewhere; the next API call answers 401.
  await asOwner((client) =>
    client.query(
      'delete from sessions where tenant_id = (select id from tenants where google_subject = $1)',
      [identity.sub],
    ),
  );
  await page.getByRole('button', { name: 'Sair de todos os aparelhos' }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, identity);
  await expect(page).toHaveURL(/\/ajustes\?aba=conta$/);
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
});
