import { expect, test, type Page } from '@playwright/test';
import { dayNumber } from '../../src/domain/guess/scoring';

// The link to the guessing game on the map page (public/boot/game-entry.js).
const entry = (page: Page) => page.locator('.entrada-juego');

async function openWithRound(page: Page, day: number, guessCount: number): Promise<void> {
  const round = { dia: day, intentos: Array.from({ length: guessCount }, () => [-50, 50]), puntos: 9759 };
  await page.addInitScript((saved) => localStorage.setItem('leonidario:adivina', saved), JSON.stringify(round));
  await page.goto('/');
}

test('it invites to play, with the photo of the day', async ({ page }) => {
  await page.goto('/');
  await expect(entry(page)).toContainText('Adivina 5 lugares en el mapa');
  await expect(entry(page).locator('img')).toHaveAttribute('src', /^\/adivina\/entrada-\d+\.webp$/);
  await entry(page).click();
  await expect(page.locator('#adivina-empezar')).toHaveText('Jugar las de hoy');
});

test("once today's round is played it is one line with the points, and opens the ranking", async ({ page }) => {
  await openWithRound(page, dayNumber(new Date()), 5);
  await expect(entry(page)).toContainText('Hoy: 9.759 puntos');
  expect((await entry(page).boundingBox())?.height).toBe(36);
  await entry(page).click();
  await expect(page.locator('#adivina-tab-ranking')).toHaveAttribute('aria-selected', 'true');
});

test('a round of yesterday or half played does not count', async ({ page }) => {
  await openWithRound(page, dayNumber(new Date()) - 1, 5);
  await expect(entry(page)).toContainText('Jugar');
  await openWithRound(page, dayNumber(new Date()), 3);
  await expect(entry(page)).toContainText('Jugar');
});

test('the English page does not have it', async ({ page }) => {
  await page.goto('/en');
  await expect(page.locator('#zona-nombre')).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
});
