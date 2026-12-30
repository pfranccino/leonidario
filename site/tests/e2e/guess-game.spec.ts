import { expect, test, type Page } from '@playwright/test';

// The game against a made-up server: the page only knows an answer after a guess (D-30).
const ANSWER = {
  nombre: 'Lugar de prueba',
  lugar: 'Vice City',
  zona: 'vice-city',
  posicion: [-240, 215],
  real: 'Una calle',
  realPosicion: [25, -80],
  cerca: { id: 'punto-1', tipo: 'Un punto', metros: 20 },
  en: { nombre: 'Test place', tipo: 'A point' },
};
const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>';

async function mockServer(page: Page): Promise<void> {
  await page.route('**/api/adivina/tanda?*', (route) =>
    route.fulfill({ json: { fotos: [0, 1, 2, 3, 4].map((id) => ({ id: `foto${id}`, ancho: 1600, alto: 900 })) } }),
  );
  await page.route('**/api/adivina/respuesta', (route) => route.fulfill({ json: ANSWER }));
  await page.route('**/api/adivina?*', (route) => route.fulfill({ json: { mejores: [{ apodo: 'Ana', puntos: 9 }] } }));
  await page.route('**/v2/*.webp', (route) => route.fulfill({ contentType: 'image/svg+xml', body: PIXEL }));
}

async function answerPhoto(page: Page): Promise<void> {
  const closeHelp = page.locator('#adivina-ayuda-cerrar');
  if (await closeHelp.isVisible()) await closeHelp.click();
  await page.locator('#adivina-mapa').click({ position: { x: 150, y: 90 } });
  await page.locator('#adivina-confirmar').click();
  await expect(page.locator('#adivina-nombre')).toHaveText('Lugar de prueba');
  await page.locator('#adivina-siguiente').click();
}

test('any round can be played, its score stays and the next one is offered', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.getByRole('link', { name: 'Tanda 3', exact: true }).click();
  await expect(page).toHaveURL(/\?tanda=3$/);
  await answerPhoto(page);
  await page.reload();
  await expect(page.locator('#adivina-casillas .es-pegada')).toHaveCount(1);
  for (let photo = 1; photo < 5; photo++) await answerPhoto(page);
  await expect(page.locator('#adivina-final-titulo')).toHaveText('Tanda 3');
  await expect(page.locator('#adivina-siguiente-tanda')).toHaveText('Jugar la tanda 4');
  const points = await page.locator('#adivina-total').innerText();
  await page.locator('#adivina-todas').click();
  await expect(page.locator('#adivina-tanda-3')).toHaveAccessibleName(`Tanda 3, ${points} puntos`);
  await expect(page.locator('#adivina-empezar')).toHaveText('Ver mi resultado');
});

test('repeating a round does not change its score nor open the ranking form', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  for (let photo = 0; photo < 5; photo++) await answerPhoto(page);
  const saved = () => page.evaluate(() => localStorage.getItem('leonidario:adivina'));
  const before = await saved();
  await page.locator('#adivina-repetir').click();
  for (let photo = 0; photo < 5; photo++) await answerPhoto(page);
  await expect(page.locator('#adivina-final-titulo')).toHaveText('Práctica');
  await page.locator('#adivina-tab-ranking').click();
  await expect(page.locator('#adivina-ranking li')).toHaveCount(1);
  await expect(page.locator('#adivina-apodo')).toBeHidden();
  expect(await saved()).toBe(before);
});

test('a lost answer keeps the pin, to try again', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  await page.route('**/api/adivina/respuesta', (route) => route.abort(), { times: 1 });
  await page.locator('#adivina-ayuda-cerrar').click();
  await page.locator('#adivina-mapa').click({ position: { x: 150, y: 90 } });
  await page.locator('#adivina-confirmar').click();
  await expect(page.locator('#toast')).toContainText('No se pudo revisar tu respuesta');
  await page.locator('#adivina-confirmar').click();
  await expect(page.locator('#adivina-nombre')).toHaveText('Lugar de prueba');
});

test('the English page plays the same rounds, and a round begun in one language goes on in the other', async ({
  page,
}) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  await answerPhoto(page);
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/adivina\?tanda=1$/);
  await expect(page.locator('#adivina-casillas .es-pegada')).toHaveCount(1);
  await page.locator('#adivina-mapa').click({ position: { x: 150, y: 90 } });
  await page.locator('#adivina-confirmar').click();
  await expect(page.locator('#adivina-nombre')).toHaveText('Test place');
  await expect(page.locator('#adivina-cerca')).toHaveText('A point, 20\u00a0m away');
  await expect(page.locator('#adivina-cerca')).toHaveAttribute('href', '/en?punto=punto-1');
});

test('the first photo explains the map; after an answer, only the button on the map does', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  const help = page.locator('#adivina-ayuda');
  const helpButton = page.locator('#adivina-ayuda-boton');
  await expect(help).toBeVisible();
  await expect(help.getByRole('listitem')).toHaveCount(3);
  await answerPhoto(page);
  await expect(helpButton).toBeVisible();
  await expect(help).toBeHidden();
  await helpButton.click();
  await expect(help).toBeVisible();
  await expect(helpButton).toHaveAttribute('aria-expanded', 'true');
});

test('a round finished in another tab is not lost', async ({ page, context }) => {
  await mockServer(page);
  await page.goto('/adivina?tanda=1');
  await page.locator('#adivina-empezar').click();
  await answerPhoto(page);
  const other = await context.newPage();
  await mockServer(other);
  await other.goto('/adivina?tanda=1');
  await expect(other.locator('#adivina-casillas .es-pegada')).toHaveCount(1);
  for (let photo = 1; photo < 5; photo++) await answerPhoto(page);
  await other.locator('#adivina-mapa').click({ position: { x: 150, y: 90 } });
  await other.locator('#adivina-confirmar').click();
  await expect(other.locator('#adivina-final-titulo')).toHaveText('Tanda 1');
  const saved = await page.evaluate(() => localStorage.getItem('leonidario:adivina'));
  expect(
    (JSON.parse(saved ?? '') as { tandas: Record<string, { intentos: unknown[] }> }).tandas['1']?.intentos,
  ).toHaveLength(5);
});

test('on a slow network the last round chosen opens, without a false error', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina?tanda=5');
  await page.route('**/api/adivina/tanda?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fallback();
  });
  await page.getByRole('link', { name: 'Tanda 1', exact: true }).click();
  await page.getByRole('link', { name: 'Tanda 3', exact: true }).click();
  await expect(page).toHaveURL(/\?tanda=3$/);
  await expect(page.locator('#adivina-foto')).toBeVisible();
  await expect(page.locator('#toast')).not.toContainText('No se pudo');
});

test('the pin does not move while its answer is on the way', async ({ page }) => {
  await mockServer(page);
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  await page.locator('#adivina-ayuda-cerrar').click();
  await page.route('**/api/adivina/respuesta', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.abort();
  });
  const map = page.locator('#adivina-mapa');
  const pin = page.locator('.adivina-pin-tuyo');
  await map.click({ position: { x: 150, y: 90 } });
  const before = await pin.boundingBox();
  await page.locator('#adivina-confirmar').click();
  await map.click({ position: { x: 100, y: 150 } });
  expect(await pin.boundingBox()).toEqual(before);
  await expect(page.locator('#toast')).toContainText('No se pudo revisar tu respuesta');
  await map.click({ position: { x: 100, y: 150 } });
  expect(await pin.boundingBox()).not.toEqual(before);
});

test('a photo that loads on the second try is also enlarged', async ({ page }) => {
  await mockServer(page);
  await page.route('**/v2/foto0.webp', (route) => route.abort());
  await page.goto('/adivina');
  await page.locator('#adivina-empezar').click();
  await page.locator('#adivina-reintentar').click();
  await expect(page.locator('#adivina-ampliar')).toBeVisible();
  await expect(page.locator('#adivina-foto-grande')).toHaveAttribute('src', /foto0\.webp\?r=/);
});
