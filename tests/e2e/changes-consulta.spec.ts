import { card, consulta, inWeek, MONDAY, monday, open, runClock, today } from './agenda-support.js';
import { overlapSheet, patches, setStatus, stored } from './changes-support.js';
import { expect, isDesktop, phoneOnly, seed, test } from './support.js';

// S1, S3 - the appointment screen's changes and Faltou

test('a scheduled appointment offers its four changes', async ({ page }) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  const screen = consulta(page);

  await expect(screen.locator('.changes__item')).toHaveText([
    'Mover para outro horário',
    'Corrigir nome, telefone ou duração',
    'Cancelar consulta',
    'Faltou' + 'Disponível depois do horário da consulta',
  ]);
  for (const name of ['Mover para outro horário', 'Corrigir nome, telefone ou duração']) {
    await expect(screen.getByRole('link', { name })).toHaveAttribute(
      'href',
      `/consulta/${id}/editar?dia=${MONDAY}`,
    );
  }
  await expect(screen.getByRole('button', { name: 'Cancelar consulta' })).toBeEnabled();
  // 11:30 has not started at 10:20.
  const faltou = screen.getByRole('button', { name: /^Faltou/ });
  await expect(faltou).toBeDisabled();
  await expect(faltou).toHaveAccessibleDescription('Disponível depois do horário da consulta');

  // Under the phone card.
  const phone = await screen.getByRole('link', { name: 'WhatsApp' }).boundingBox();
  const first = await screen.locator('.changes__item').first().boundingBox();
  expect((first?.y ?? 0) >= (phone?.y ?? 0) + (phone?.height ?? 0)).toBe(true);
  // No "Faltou" badge on a scheduled appointment.
  await expect(screen.locator('.consulta__badge')).toHaveCount(0);
});

test('Faltou waits for the start of the appointment', async ({ page }) => {
  phoneOnly();
  // Off the minute: "now" is read every 15 seconds from the page's load, about 11:29:42.
  await runClock(page, '11:29:40');
  const { ids } = await monday(page, null);
  const id = ids['Juliana Rocha'] ?? '';
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  const sent = patches(page);
  const faltou = page.getByRole('button', { name: /^Faltou/ });

  // 11:29:59, a second before the start: greyed, and a tap does nothing.
  await page.clock.pauseAt(new Date(`${MONDAY}T11:29:59-03:00`));
  await expect(faltou).toBeDisabled();
  await expect(page.getByText('Disponível depois do horário da consulta')).toBeVisible();
  await faltou.click({ force: true });
  expect(sent()).toEqual([]);

  // 11:30:15, still paused: usable.
  await page.clock.fastForward(16_000);
  await expect(faltou).toBeEnabled();
  await expect(page.getByText('Disponível depois do horário da consulta')).toHaveCount(0);
  expect(sent()).toEqual([]);
  expect((await stored(id)).status).toBe('scheduled');
});

test('Faltou marks a past appointment and Desfazer falta takes it back', async ({ page }) => {
  const { who, ids } = await monday(page);
  const id = ids['Carlos Lima'] ?? '';
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  const screen = consulta(page);
  // 10:00 has started at 10:20.
  await expect(screen.getByRole('button', { name: 'Faltou', exact: true })).toBeEnabled();

  await screen.getByRole('button', { name: 'Faltou', exact: true }).click();

  await expect(screen.locator('.consulta__badge')).toHaveText('Faltou');
  await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Carlos Lima');
  await expect(screen.getByText('(11) 90000-0001')).toBeVisible();
  await expect(screen.getByRole('link', { name: 'Ligar' })).toBeVisible();
  await expect(screen.getByRole('note')).toHaveText(
    'Isto é só um marcador na agenda. Não substitui a anotação da falta no prontuário da paciente.',
  );
  await expect(screen.getByRole('note').locator('strong')).toHaveText(
    'Isto é só um marcador na agenda.',
  );
  await expect(screen.getByRole('button', { name: 'Desfazer falta' })).toBeVisible();
  await expect(screen.getByText('Para mover ou cancelar, desfaça a falta primeiro.')).toBeVisible();
  for (const name of ['Mover para outro horário', 'Corrigir nome, telefone ou duração']) {
    await expect(screen.getByRole('link', { name })).toHaveCount(0);
  }
  await expect(screen.getByRole('button', { name: 'Cancelar consulta' })).toHaveCount(0);
  await expect(screen.getByRole('button', { name: 'Faltou', exact: true })).toHaveCount(0);
  expect((await stored(id)).status).toBe('missed');

  // Its time taken meanwhile: Desfazer falta still asks nothing.
  await seed(page, who, { patientName: 'Paulo Mendes', localDate: MONDAY, localStart: '10:00' });
  await screen.getByRole('button', { name: 'Desfazer falta' }).click();

  await expect(screen.locator('.changes__item')).toHaveText([
    'Mover para outro horário',
    'Corrigir nome, telefone ou duração',
    'Cancelar consulta',
    'Faltou',
  ]);
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(screen.locator('.consulta__badge')).toHaveCount(0);
  await expect(screen.getByRole('note')).toHaveCount(0);
  expect((await stored(id)).status).toBe('scheduled');
});

test('a missed appointment is tagged and never the card', async ({ page }) => {
  const { ids } = await monday(page);
  // Carlos Lima, 10:00 to 11:00, in progress at 10:20, marked missed.
  await setStatus(page, ids['Carlos Lima'] ?? '', 'missed');
  await open(page);

  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText('Juliana Rocha');
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(today(page).getByText('Carlos Lima')).toHaveCount(0);
  if (!isDesktop()) {
    // Hoje's ended rows, behind "Mais cedo".
    await page.getByRole('button', { name: /^Mais cedo/ }).click();
    const earlier = page.getByRole('list', { name: 'Mais cedo' });
    await expect(
      earlier.getByRole('listitem').filter({ hasText: 'Carlos Lima' }).getByTestId('faltou-tag'),
    ).toHaveText('Faltou');
    await expect(
      earlier.getByRole('listitem').filter({ hasText: 'Ana Souza' }).getByTestId('faltou-tag'),
    ).toHaveCount(0);
  }
  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Carlos Lima').getByTestId('faltou-tag')).toHaveText('Faltou');
  await expect(inWeek(page, 'Ana Souza').getByTestId('faltou-tag')).toHaveCount(0);
  await expect(inWeek(page, 'Juliana Rocha').getByTestId('faltou-tag')).toHaveCount(0);

  // With every later one missed too, the day is over.
  for (const name of ['Juliana Rocha', 'Marcos Pereira', 'Beatriz Alves']) {
    await setStatus(page, ids[name] ?? '', 'missed');
  }
  await open(page);
  await expect(card(page)).toHaveCount(0);
  await expect(today(page).getByText('Sem mais consultas hoje.')).toBeVisible();
  await open(page, `/semana?de=${MONDAY}`);
  for (const name of ['Carlos Lima', 'Juliana Rocha', 'Marcos Pereira', 'Beatriz Alves']) {
    await expect(inWeek(page, name).getByTestId('faltou-tag')).toHaveText('Faltou');
  }
});
