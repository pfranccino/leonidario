// Spoken and written labels for stickers and pages.
import { formatNumber, padTwoDigits } from '../core/format';
import { getCategory, isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { viewerState } from '../state/viewer-state';

export function progressPhrase(stuckCount: number, totalCount: number): string {
  const missingCount = totalCount - stuckCount;
  if (totalCount === 0) return 'Página en blanco: no hay láminas aquí con estos filtros.';
  if (missingCount === 0) return 'Página completa. Ni la policía te sigue el ritmo.';
  if (stuckCount === 0) return `Página en blanco. Hay ${formatNumber(totalCount)} láminas por encontrar.`;
  if (missingCount === 1) return 'Te falta 1. No lo arruines ahora.';
  if (missingCount <= 3) return `Te faltan ${missingCount}. Ya casi, no lo arruines.`;
  if (missingCount > 200) return `Te faltan ${formatNumber(missingCount)}. Hay para rato.`;
  return `Te faltan ${formatNumber(missingCount)}.`;
}

/** Accessible name of a map pin. */
export function pinLabel(point: MapPoint): string {
  const category = getCategory(point.categoryId);
  const unverifiedNote = point.unverified ? ', sin verificar' : '';
  if (!isCollectible(point)) return `${point.name}. ${category.name}${unverifiedNote}.`;
  const stuck = viewerState.stuckIds.has(point.id);
  return `${category.name}, número ${padTwoDigits(point.number)}: ${point.name}. ${stuck ? 'Pegada' : 'Te falta'}${unverifiedNote}.`;
}

// In a slot the accessible name starts with what is shown (number and short name) and continues with the detail.
export function slotLabel(point: MapPoint): string {
  const category = getCategory(point.categoryId);
  const collectible = isCollectible(point);
  const visibleText = `${collectible ? `${padTwoDigits(point.number)} ` : ''}${point.shortName || point.name}`;
  const unverifiedNote = point.unverified ? ', sin verificar' : '';
  if (!collectible) return `${visibleText}. ${category.name}${unverifiedNote}.`;
  const stuckText = viewerState.stuckIds.has(point.id) ? 'pegada' : 'te falta';
  return `${visibleText}. ${category.name}, ${stuckText}${unverifiedNote}.`;
}
