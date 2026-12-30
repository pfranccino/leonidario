import { expect, test, type Page } from '@playwright/test';

// The tabs of the site, "Mapa" and "Juego", and the mark of the second one (public/boot/game-tab.js).
const mark = (page: Page) => page.locator('#juego-marca');

async function openWithRounds(page: Page, guessCounts: Record<number, number>): Promise<void> {
  const tandas = Object.fromEntries(
    Object.entries(guessCounts).map(([round, count]) => [round, { intentos: Array(count).fill([-50, 50]) }]),
  );
  await page.addInitScript((saved) => localStorage.setItem('leonidario:adivina', saved), JSON.stringify({ tandas }));
  await page.goto('/');
}

test('the tabs go from the map to the game and back', async ({ page }) => {
  await page.goto('/');
  const currentTab = page.locator('.menu-seccion[aria-current="page"]');
  await expect(currentTab).toHaveText('Mapa');
  await expect(mark(page)).toHaveText('nuevo');
  await page.getByRole('link', { name: 'Juego' }).click();
  await expect(page.locator('#adivina-empezar')).toHaveText('Jugar la tanda 1');
  await expect(currentTab).toHaveText('Juego');
  await page.getByRole('link', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
});

test('the tab counts the finished rounds', async ({ page }) => {
  await openWithRounds(page, { 1: 5, 2: 5, 4: 3 });
  await expect(mark(page)).toHaveText('2 de 10');
});

test('a half played round is still new', async ({ page }) => {
  await openWithRounds(page, { 1: 3 });
  await expect(mark(page)).toHaveText('nuevo');
});

test('the open sheet stays below the tabs', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await page.locator('#asa').click();
  await expect(page.locator('#album')).toHaveAttribute('data-hoja', 'abierta');
  const tabs = await page.locator('.menu').boundingBox();
  await expect.poll(async () => (await page.locator('#album').boundingBox())?.y).toBeLessThan(200);
  expect((await page.locator('#album').boundingBox())?.y).toBeGreaterThanOrEqual((tabs?.y ?? 0) + (tabs?.height ?? 0));
});

test('the English page has its own tabs', async ({ page }) => {
  await page.goto('/en');
  await expect(mark(page)).toHaveText('new');
  await page.getByRole('link', { name: 'Game' }).click();
  await expect(page).toHaveURL(/\/en\/adivina$/);
  await expect(page.locator('#adivina-empezar')).toHaveText('Play round 1');
});
