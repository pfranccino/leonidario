// Título y descripción de la página de una región. Los usan la compilación ([zona].astro) y el visor, que los pone
// al cambiar de región sin recargar (revisión Codex 11, R11-2): así el documento nunca muestra los de otra región.
const numero = new Intl.NumberFormat('es');

// La portada (/) muestra Leonida entera.
export const TITULO_PORTADA = 'Leonidario: mapa de GTA 6 en español para seguir tu avance';
export const DESCRIPCION_PORTADA =
  'Mapa interactivo de Leonida en GTA 6, en español. Marca lo que ya encontraste y mira lo que te falta en cada zona, pensado para el celular.';

export const tituloZona = (nombre: string): string => `Mapa de ${nombre} en GTA 6, en español | Leonidario`;

export const descripcionZona = (nombre: string, total: number): string =>
  `Mapa interactivo de ${nombre} en GTA 6: ${numero.format(total)} láminas por encontrar. Marca lo que ya tienes y mira lo que te falta cerca, en español.`;
