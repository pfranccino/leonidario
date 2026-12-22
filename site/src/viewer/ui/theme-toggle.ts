// Light or dark theme. The <head> script applies it before painting; here it is switched and saved.
import { requireElement } from '../core/dom';
import { PREFERENCE_KEYS, savePreference } from '../core/preferences';
import type { ThemeName } from '../progress/legacy-domain-import';
import { renderIcon } from './icons';
import { text } from '../core/i18n';

const themeButton = requireElement('#boton-tema');

const currentTheme = (): ThemeName => (document.documentElement.dataset['tema'] === 'oscuro' ? 'oscuro' : 'claro');

function renderThemeButton(): void {
  const isDark = currentTheme() === 'oscuro';
  themeButton.innerHTML = renderIcon(isDark ? 'sun' : 'moon');
  themeButton.setAttribute('aria-label', isDark ? text.layout.switchToLight : text.layout.switchToDark);
}

export function applyTheme(theme: ThemeName): void {
  document.documentElement.dataset['tema'] = theme;
  savePreference(PREFERENCE_KEYS.theme, theme);
  renderThemeButton();
}

export function installThemeToggle(): void {
  themeButton.addEventListener('click', () => applyTheme(currentTheme() === 'oscuro' ? 'claro' : 'oscuro'));
  renderThemeButton();
}
