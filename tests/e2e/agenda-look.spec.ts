import type { Locator, Page } from '@playwright/test';
import { consulta, hold, MONDAY, monday, MUTED, open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  julianas,
  requestBox,
  stubTurns,
  THURSDAY,
} from './assistant-support.js';
import { desktopOnly, expect, isDesktop, test } from './support.js';

// FRY-85: what agenda.css drew that the screenshots cannot show - a disabled control's look, and
// the side panel's frame beyond the visible window.

/** A control's colour, opacity and cursor. */
function look(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return { colour: style.color, opacity: style.opacity, cursor: style.cursor };
  });
}

test('a Faltou not yet possible is greyed at full opacity, and a busy change fades (criterion 18)', async ({
  page,
}) => {
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=${MONDAY}`);
  const screen = consulta(page);

  // 11:30 has not started at 10:20.
  const faltou = screen.getByRole('button', { name: /^Faltou/ });
  await expect(faltou).toBeDisabled();
  expect(await look(faltou)).toEqual({ colour: MUTED, opacity: '1', cursor: 'default' });
  // 64 px, and 56 px under the pointer, as agenda.css drew it (criterion 17).
  const height = () => faltou.evaluate((element) => element.getBoundingClientRect().height);
  expect(await height()).toBe(64);
  await faltou.hover();
  expect(await height()).toBe(56);
  await page.mouse.move(0, 0);
  expect(await height()).toBe(64);
  const cancel = screen.getByRole('button', { name: 'Cancelar consulta' });
  expect(await look(cancel)).toEqual({
    colour: 'rgb(180, 35, 24)',
    opacity: '1',
    cursor: 'pointer',
  });

  // While a change is on its way, every other change is disabled and faded.
  const release = await hold(page, '**/appointments/*');
  await cancel.click();
  await expect(cancel).toBeDisabled();
  expect(await look(cancel)).toEqual({
    colour: 'rgb(180, 35, 24)',
    opacity: '0.6',
    cursor: 'default',
  });
  // "Faltou" stays greyed, not faded.
  expect(await look(faltou)).toEqual({ colour: MUTED, opacity: '1', cursor: 'default' });
  await release();
});

test("the assistant's cancel card fades its button while the cancel is on its way (criterion 20)", async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, {
    change: { kind: 'cancel', appointmentId: rocha.id, localDate: THURSDAY },
  });
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).fill('Oi, aqui é a Juliana. Vou precisar desmarcar a de quinta, desculpa');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  const card = page.getByRole('region', { name: 'Pedido para cancelar esta consulta.' });
  const button = card.getByRole('button', { name: 'Cancelar consulta' });
  await expect(button).toBeEnabled();
  expect(await look(button)).toMatchObject({ opacity: '1', cursor: 'pointer' });

  const release = await hold(page, '**/appointments/*');
  await button.click();
  await expect(button).toBeDisabled();
  expect(await look(button)).toEqual({
    colour: 'rgb(255, 255, 255)',
    opacity: '0.6',
    cursor: 'default',
  });
  // The title, snapped to 15 px, on one line (AD-059).
  await expect(card.getByRole('heading')).toHaveCSS('font-size', '15px');
  expect((await card.getByRole('heading').boundingBox())?.height).toBeLessThan(25);
  await expect(card.getByRole('heading')).toHaveCSS('letter-spacing', '0.35px');
  await release();
});

/** The panel's frame: where it sits, how it scrolls, and the dim under it. */
async function frame(page: Page, dialog: Locator, dim: Locator) {
  return {
    dialog: await dialog.evaluate((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return {
        width: box.width,
        top: box.top,
        right: box.right,
        height: box.height,
        overflowY: style.overflowY,
        padding: style.padding,
        gap: style.rowGap,
      };
    }),
    dim: await dim.evaluate((element) => getComputedStyle(element).backgroundColor),
    viewport: page.viewportSize(),
  };
}

test('an appointment opens as a 440 px side panel over a 45 % índigo dim (criterion 22)', async ({
  page,
}) => {
  desktopOnly();
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=${MONDAY}`);

  const seen = await frame(page, consulta(page), page.getByTestId('panel-dim'));
  expect(seen.dialog).toEqual({
    width: 440,
    top: 0,
    right: seen.viewport?.width,
    height: seen.viewport?.height,
    overflowY: 'auto',
    padding: '16px 20px 28px',
    gap: '16px',
  });
  expect(seen.dim).toBe('rgba(42, 30, 92, 0.45)');
});
