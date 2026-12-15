// Writes switch from D-11 (config/sitio, field `escrituras: false`), cached for up to 60 seconds.
import type { Firestore } from 'firebase-admin/firestore';
import { CONFIG_COLLECTION } from '../firestore-collections';

const CACHE_DURATION_MS = 60_000;

let cachedSwitch: { writesOpen: boolean; validUntilMs: number } | null = null;

export async function areWritesOpen(firestore: Firestore, nowMs: number): Promise<boolean> {
  if (cachedSwitch && cachedSwitch.validUntilMs > nowMs) return cachedSwitch.writesOpen;
  const siteConfig = await firestore.collection(CONFIG_COLLECTION).doc('sitio').get();
  const writesOpen = siteConfig.data()?.['escrituras'] !== false;
  cachedSwitch = { writesOpen, validUntilMs: nowMs + CACHE_DURATION_MS };
  return writesOpen;
}
