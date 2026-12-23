// Preferences saved in localStorage. STORAGE FORMAT: the keys and values are read by browsers that already saved
// them, so they stay as they are (in Spanish).

export const PREFERENCE_KEYS = {
  theme: 'leonidario:tema',
  missions: 'leonidario:misiones',
  /** Ids of the hidden groups, separated by commas; empty when every group shows. */
  hiddenGroups: 'leonidario:grupos-ocultos',
  /** 'si' while the map hides the stickers already stuck. */
  onlyMissing: 'leonidario:solo-faltan',
  hadSession: 'leonidario:sesion',
} as const;

export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

export function removePreference(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* private mode */
  }
}
