import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { COLOURS, monday, open, consulta, card } from './agenda-support.js';
import { expect, phoneOnly, seed, test } from './support.js';

// S3 - the appointment screen

test('the appointment screen shows the place, the patient, the time and the phone', async ({
  page,
}) => {
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  const screen = consulta(page);

  await expect(screen.getByTestId('consulta-place')).toHaveText('Odonto Centro');
  await expect(screen.getByTestId('consulta-place').getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );
  await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  await expect(screen.getByTestId('consulta-when')).toHaveText(
    'Segunda, 30 nov · 11:30 – 12:30 · 60 min',
  );
  await expect(screen.getByTestId('consulta-when').locator('strong')).toHaveText('11:30 – 12:30');
  await expect(screen.getByText('(11) 90000-0002')).toBeVisible();
  await expect(screen.getByRole('link', { name: 'Ligar' })).toHaveAttribute(
    'href',
    'tel:+5511900000002',
  );
  const chat = screen.getByRole('link', { name: 'WhatsApp' });
  await expect(chat).toHaveAttribute('href', 'https://wa.me/5511900000002');
  await expect(chat).toHaveAttribute('target', '_blank');
  await expect(chat).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(
    screen.getByText('Abre o telefone ou o WhatsApp, sem mensagem pronta.'),
  ).toBeVisible();
  // Then its changes (Appointment changes, capture 08).
  await expect(screen.getByRole('link')).toHaveText([
    'Hoje',
    'Ligar',
    'WhatsApp',
    'Mover para outro horário',
    'Corrigir nome, telefone ou duração',
  ]);
  await expect(screen.getByRole('button')).toHaveText([
    'Cancelar consulta',
    'Faltou' + 'Disponível depois do horário da consulta',
  ]);
});

test('an appointment without a phone shows sem telefone and no links', async ({ page }) => {
  phoneOnly();
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Ana Souza'] ?? ''}?dia=2026-11-30`);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ana Souza');
  await expect(page.getByTestId('consulta-phone')).toHaveText('sem telefone');
  await expect(page.getByRole('link', { name: 'Ligar' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveCount(0);
  await expect(page.getByText('Abre o telefone')).toHaveCount(0);
});

/** The way back: the screen's first link, over the patient's name. */
const back = (page: Page) => consulta(page).getByRole('link').first();

test('the back link reads Hoje for today and Semana for another day', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const tuesday = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });

  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  await expect(back(page)).toHaveText('Hoje');
  await expect(back(page)).toHaveAttribute('href', '/');
  await back(page).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');

  await open(page, `/consulta/${tuesday}?dia=2026-12-01`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paulo Mendes');
  await expect(back(page)).toHaveText('Semana');
  await expect(back(page)).toHaveAttribute('href', '/semana?de=2026-12-01');
  await back(page).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-01$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
});

test('an appointment that is not there says Consulta não encontrada', async ({ page }) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const paths = [
    `/consulta/${id}?dia=2026-12-01`,
    `/consulta/${randomUUID()}?dia=2026-11-30`,
    `/consulta/${id}`,
    `/consulta/${id}?dia=2026-02-30`,
  ];
  for (const path of paths) {
    await page.goto(path);
    const screen = consulta(page);
    await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Consulta não encontrada.');
    await expect(screen.getByRole('link', { name: 'Ver agenda' })).toHaveAttribute('href', '/');
    await expect(screen.getByText('Juliana Rocha')).toHaveCount(0);
  }

  await consulta(page).getByRole('link', { name: 'Ver agenda' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(card(page)).toContainText('Carlos Lima');
});
