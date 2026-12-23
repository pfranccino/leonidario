// Draws the progress image: a page of the album with one cell per sticker, coloured by zone once stuck. It is drawn in
// the browser, so nothing about the person's progress is sent anywhere.
import { formatNumber } from '../core/format';
import { text } from '../core/i18n';
import { getCategory, getZone, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { categoryGlyphsUrl } from '../ui/icons';
import { fitCellGrid, type ProgressSummary } from './progress-summary';

// 4:5, the tallest shape that Instagram and the chats show without cropping.
export const IMAGE_WIDTH = 1080;
export const IMAGE_HEIGHT = 1350;
const MARGIN = 72;
const CONTENT_WIDTH = IMAGE_WIDTH - MARGIN * 2;
const FOOTER_HEIGHT = 150;
const GRID_TOP = 760;
const GRID_HEIGHT = IMAGE_HEIGHT - FOOTER_HEIGHT - GRID_TOP - 56;
const LARGEST_CELL_STEP = 76;
const STICKER_SIZE = 220;
const GLYPH_VIEW_BOX_SIZE = 512;

// The image is always light, like the paper album: whoever receives it does not know the sender's theme.
const PAPER = '#ffffff';
const INK = '#14181c';
const SOFT_INK = '#47515b';
const MISSING_CELL = '#dfe4e8';

const CONDENSED_FAMILY = "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif";
const TEXT_FAMILY = "'Sofia Sans', system-ui, sans-serif";
const condensed = (size: number): string => `900 ${size}px ${CONDENSED_FAMILY}`;

/** The zone colour in viewer.css. All of Leonida takes Vice City's, the site's accent. */
const zoneColor = (zoneId: string): string =>
  getComputedStyle(document.documentElement)
    .getPropertyValue(`--z-${zoneId === LEONIDA_ZONE_ID ? 'vice-city' : zoneId}`)
    .trim();

/** The category's glyph, from the same sprite as the page. null if it cannot be read: the image goes without it. */
async function readCategoryGlyph(categoryId: string): Promise<Path2D | null> {
  try {
    const sprite = new DOMParser().parseFromString(await (await fetch(categoryGlyphsUrl)).text(), 'image/svg+xml');
    const pathData = sprite.getElementById(`c-${categoryId}`)?.querySelector('path')?.getAttribute('d');
    return pathData ? new Path2D(pathData) : null;
  } catch {
    return null;
  }
}

/** Sets the largest font up to maxSize with which the text fits in the width, and returns its size. */
function fitCondensedFont(context: CanvasRenderingContext2D, content: string, maxSize: number, width: number): number {
  context.font = condensed(maxSize);
  const size = Math.min(maxSize, Math.floor((maxSize * width) / context.measureText(content).width));
  context.font = condensed(size);
  return size;
}

function drawSticker(context: CanvasRenderingContext2D, color: string, glyph: Path2D | null, label: string): void {
  context.save();
  context.translate(IMAGE_WIDTH - MARGIN - STICKER_SIZE / 2, MARGIN + STICKER_SIZE / 2 + 8);
  context.rotate((4 * Math.PI) / 180);
  context.shadowColor = 'rgb(20 24 28 / 0.28)';
  context.shadowBlur = 28;
  context.shadowOffsetY = 10;
  context.fillStyle = PAPER;
  context.beginPath();
  context.roundRect(-STICKER_SIZE / 2, -STICKER_SIZE / 2, STICKER_SIZE, STICKER_SIZE, 12);
  context.fill();
  context.shadowColor = 'transparent';
  const innerSize = STICKER_SIZE - 24;
  context.fillStyle = color;
  context.fillRect(-innerSize / 2, -innerSize / 2, innerSize, innerSize);
  context.fillStyle = PAPER;
  if (glyph) {
    const glyphSize = 156;
    context.scale(glyphSize / GLYPH_VIEW_BOX_SIZE, glyphSize / GLYPH_VIEW_BOX_SIZE);
    context.translate(-GLYPH_VIEW_BOX_SIZE / 2, -GLYPH_VIEW_BOX_SIZE / 2);
    context.fill(glyph);
  } else {
    context.font = condensed(150);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, 0, 10);
  }
  context.restore();
}

function drawCells(context: CanvasRenderingContext2D, summary: ProgressSummary): void {
  const { columns, step } = fitCellGrid(summary.cells.length, CONTENT_WIDTH, GRID_HEIGHT, LARGEST_CELL_STEP);
  const cellSize = step - Math.max(1, Math.round(step * 0.14));
  const colorByZone = new Map(summary.cells.map((cell) => [cell.zoneId, zoneColor(cell.zoneId)]));
  summary.cells.forEach((cell, index) => {
    context.fillStyle = cell.stuck ? (colorByZone.get(cell.zoneId) ?? INK) : MISSING_CELL;
    const x = MARGIN + (index % columns) * step;
    const y = GRID_TOP + Math.floor(index / columns) * step;
    context.fillRect(x, y, cellSize, cellSize);
  });
}

/** Name of what the image counts: the category, or the zone's stickers. */
export const summaryTitle = ({ categoryId, zoneId }: ProgressSummary): string =>
  categoryId ? getCategory(categoryId).name : getZone(zoneId).name;

export async function drawProgressImage(summary: ProgressSummary): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = IMAGE_WIDTH;
  canvas.height = IMAGE_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser gives no 2D canvas');
  const [glyph] = await Promise.all([
    summary.categoryId ? readCategoryGlyph(summary.categoryId) : null,
    document.fonts.load(condensed(100)),
    document.fonts.load(`600 40px ${TEXT_FAMILY}`),
  ]);
  const color = zoneColor(summary.zoneId);
  const zone = getZone(summary.zoneId);

  context.fillStyle = PAPER;
  context.fillRect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT);
  drawSticker(context, color, glyph, zone.abbreviation);

  const besideStickerWidth = CONTENT_WIDTH - STICKER_SIZE - 40;
  const complete = summary.stuck === summary.total;
  context.fillStyle = SOFT_INK;
  fitCondensedFont(context, (complete ? text.shareProgress.complete : text.shareProgress.soFar).toUpperCase(), 76, 560);
  context.fillText((complete ? text.shareProgress.complete : text.shareProgress.soFar).toUpperCase(), MARGIN, 136);

  context.fillStyle = color;
  const stuckText = formatNumber(summary.stuck);
  fitCondensedFont(context, stuckText, 400, besideStickerWidth);
  context.fillText(stuckText, MARGIN - 8, 440);
  const stuckWidth = context.measureText(stuckText).width;
  context.fillStyle = INK;
  const totalText = text.layout.counterTotal(summary.total).toUpperCase();
  fitCondensedFont(context, totalText, 150, CONTENT_WIDTH - stuckWidth - 24);
  context.fillText(totalText, MARGIN + stuckWidth + 16, 440);

  const title = summaryTitle(summary).toUpperCase();
  fitCondensedFont(context, title, 128, CONTENT_WIDTH);
  context.fillText(title, MARGIN, 600);
  context.fillStyle = SOFT_INK;
  context.font = `600 42px ${TEXT_FAMILY}`;
  context.fillText(
    summary.categoryId ? text.shareProgress.inAllLeonida : text.shareProgress.albumStickers,
    MARGIN,
    672,
  );

  drawCells(context, summary);

  context.fillStyle = color;
  context.fillRect(0, IMAGE_HEIGHT - FOOTER_HEIGHT, IMAGE_WIDTH, FOOTER_HEIGHT);
  context.fillStyle = PAPER;
  context.textBaseline = 'middle';
  const footerMiddle = IMAGE_HEIGHT - FOOTER_HEIGHT / 2;
  context.font = condensed(84);
  context.fillText('leonidario.app', MARGIN, footerMiddle + 4);
  context.font = `600 32px ${TEXT_FAMILY}`;
  context.textAlign = 'right';
  context.fillText(text.shareProgress.siteLine, IMAGE_WIDTH - MARGIN, footerMiddle + 4);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be made'))), 'image/png');
  });
}
