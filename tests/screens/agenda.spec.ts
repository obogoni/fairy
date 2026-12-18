import {
  APPOINTMENTS,
  fail,
  failure,
  hold,
  loader,
  MONDAY,
  monday,
  open,
  today,
} from '../e2e/agenda-support.js';
import {
  dentist,
  desktopOnly,
  expect,
  invite,
  newIdentity,
  phoneOnly,
  pinClock,
  seed,
  signIn,
  test,
} from '../e2e/support.js';
import { shoot } from './shoot.js';

// Sign-in, Semana and the agenda's states (agenda-screens 01-03, 06, 07, 07b; assistant-screens
// 02). Names, phones and addresses are invented (D4).

// Never invited, so its sign-in is always refused; fixed, because the refusal shows it.
const STRANGER = 'dra.exemplo@gmail.com';

test('Entrar', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();

  await shoot(page, 'entrar');
});

test('Acesso recusado: not invited', async ({ page }) => {
  await signIn(page, newIdentity({ email: STRANGER }));
  await expect(page.getByRole('heading', { name: 'Este e-mail não tem convite' })).toBeVisible();

  await shoot(page, 'acesso-recusado');
});

test('Acesso recusado: an address Google did not confirm', async ({ page }) => {
  await signIn(page, newIdentity({ email: STRANGER, emailVerified: false }));
  await expect(
    page.getByRole('heading', { name: 'Não conseguimos confirmar este e-mail' }),
  ).toBeVisible();

  await shoot(page, 'acesso-recusado-nao-confirmado');
});

test('Primeiro uso', async ({ page }) => {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();

  await shoot(page, 'primeiro-uso');
});

test('Semana', async ({ page }) => {
  // The desktop's week is Hoje's picture: today and the week share one page there.
  phoneOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
    workplace: 1,
  });
  await seed(page, who, {
    patientName: 'Clara Ribeiro',
    localDate: '2026-12-03',
    localStart: '16:00',
    workplace: 2,
  });
  await open(page, '/semana');

  await shoot(page, 'semana');
});

test('Dia livre', async ({ page }) => {
  await pinClock(page, MONDAY, '07:42');
  const who = await dentist(page);
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2026-12-01',
    localStart: '08:00',
    patientPhone: '11900000004',
  });
  await open(page);
  await expect(today(page).getByRole('heading', { name: 'Dia livre' })).toBeVisible();

  await shoot(page, 'dia-livre');
});

test('Falha ao carregar', async ({ page }) => {
  await monday(page);
  await fail(page, APPOINTMENTS);
  await page.goto('/');
  await expect(failure(page)).toBeVisible();

  await shoot(page, 'falha-ao-carregar');
});

test('Carregando', async ({ page }) => {
  await monday(page);
  await hold(page, APPOINTMENTS);
  await page.goto('/');
  await expect(loader(page)).toBeVisible();

  await shoot(page, 'carregando');
});

// Neither desktop state is drawn; each is pictured so the desktop keeps its look through FRY-80.
test('Semana carregando', async ({ page }) => {
  desktopOnly();
  await monday(page);
  await hold(page, '**/appointments?from=2026-11-30&to=2026-12-06');
  await page.goto('/');
  await expect(today(page).getByText('Carlos Lima', { exact: true })).toBeVisible();
  await expect(loader(page.getByRole('main'))).toBeVisible();

  await shoot(page, 'semana-carregando');
});

test('Dia encerrado', async ({ page }) => {
  desktopOnly();
  await monday(page, '18:00');
  await open(page);
  await expect(today(page).getByText('Sem mais consultas hoje.')).toBeVisible();

  await shoot(page, 'dia-encerrado');
});

// The header's "Hoje" shows only off this week (AD-043); pictured so FRY-86 keeps its look.
test('Outra semana', async ({ page }) => {
  desktopOnly();
  await monday(page);
  await open(page, '/semana?de=2026-12-07');
  await expect(page.getByRole('link', { name: 'Hoje', exact: true })).toBeVisible();

  await shoot(page, 'outra-semana');
});
