import categoryGlyphsUrl from './category-glyphs.svg?url';
import { UI_ICON_PATHS, type IconName } from './ui-icons.generated';

export type { IconName };

export const renderIcon = (name: IconName): string =>
  `<svg class="ico" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${UI_ICON_PATHS[name]}</svg>`;

// Glyphs live in a separate sprite (category-glyphs.svg, fingerprinted name and one-year cache) and each pin references
// them with <use>. That way they do not travel inside the JavaScript and the browser reads them only once.
export const renderCategoryGlyph = (categoryId: string): string =>
  `<svg class="glifo" aria-hidden="true" focusable="false"><use href="${categoryGlyphsUrl}#c-${categoryId}"/></svg>`;

export const renderGroupGlyph = (groupId: string): string =>
  `<svg class="glifo" aria-hidden="true" focusable="false"><use href="${categoryGlyphsUrl}#g-${groupId}"/></svg>`;

export { categoryGlyphsUrl };
