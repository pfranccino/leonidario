import { expect, test, type Page } from '@playwright/test';
import { dayNumber } from '../../src/domain/guess/scoring';

// The tabs of the site, "Mapa" and "Juego de hoy", and the mark of the second one (public/boot/game-tab.js).
const mark = (page: Page) => page.locator('#juego-marca');

async function openWithRound(page: Page, day: number, guessCount: number): Promise<void> {
  const round = { dia: day, intentos: Array.from({ length: guessCount }, () => [-50, 50]), puntos: 9759 };
  await page.addInitScript((saved) => localStorage.setItem('leonidario:adivina', saved), JSON.stringify(round));
  await page.goto('/');
}

test('the tabs go from the map to the game and back', async ({ page }) => {
  await page.goto('/');
  const currentTab = page.locator('.menu-seccion[aria-current="page"]');
  await expect(currentTab).toHaveText('Mapa');
  await expect(mark(page)).toHaveText('nuevo');
  await page.getByRole('link', { name: 'Juego de hoy' }).click();
  await expect(page.locator('#adivina-empezar')).toHaveText('Jugar las de hoy');
  await expect(currentTab).toHaveText('Juego de hoy');
  await page.getByRole('link', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('#zona-nombre')).toHaveText('Leonida');
});

test("once today's round is played, the tab shows its points", async ({ page }) => {
  await openWithRound(page, dayNumber(new Date()), 5);
  await expect(mark(page)).toHaveText('9.759 pts');
});

test('a round of yesterday or half played is still new', async ({ page }) => {
  await openWithRound(page, dayNumber(new Date()) - 1, 5);
  await expect(mark(page)).toHaveText('nuevo');
  await openWithRound(page, dayNumber(new Date()), 3);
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

test('the English page has no tabs: the game is only in Spanish', async ({ page }) => {
  await page.goto('/en');
  await expect(page.locator('#zona-nombre')).toBeVisible();
  await expect(page.locator('.menu')).toHaveCount(0);
});
