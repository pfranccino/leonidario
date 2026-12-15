// Title and description of a region's page. Used by the build ([zona].astro) and by the viewer, which sets them when
// the region changes without reloading (Codex review 11, R11-2): the document never shows another region's.
const spanishNumberFormat = new Intl.NumberFormat('es');

// The home page (/) shows all of Leonida.
export const HOME_PAGE_TITLE = 'Leonidario: mapa de GTA 6 en español para seguir tu avance';
export const HOME_PAGE_DESCRIPTION =
  'Mapa interactivo de Leonida en GTA 6, en español. Marca lo que ya encontraste y mira lo que te falta en cada zona, pensado para el celular.';

export const zonePageTitle = (zoneName: string): string => `Mapa de ${zoneName} en GTA 6, en español | Leonidario`;

export const zonePageDescription = (zoneName: string, stickerCount: number): string =>
  `Mapa interactivo de ${zoneName} en GTA 6: ${spanishNumberFormat.format(stickerCount)} láminas por encontrar. Marca lo que ya tienes y mira lo que te falta cerca, en español.`;
