// Writes the icons of the installed app (public/app-icons/) from the tab icon, public/favicon.svg: the same drawing, not
// a new one. Run it again only if that file changes: `node scripts/build-app-icons.mjs`. sharp comes with Astro.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const INK = '#14181C';
const tabIcon = readFileSync('public/favicon.svg');

/** The drawing at a share of the icon's side, centred on the background. */
async function writeIcon(fileName, { side, drawingShare, background }) {
  const drawingSide = Math.round(side * drawingShare);
  const drawing = await sharp(tabIcon, { density: (72 * drawingSide) / 32 })
    .resize(drawingSide, drawingSide)
    .png()
    .toBuffer();
  await sharp({ create: { width: side, height: side, channels: 4, background } })
    .composite([{ input: drawing, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toFile(`public/app-icons/${fileName}`);
}

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
await writeIcon('icon-192.png', { side: 192, drawingShare: 1, background: TRANSPARENT });
await writeIcon('icon-512.png', { side: 512, drawingShare: 1, background: TRANSPARENT });
// Android crops this one to its own shape and only guarantees the central circle, 80 % of the side: at 0.6 the corners
// of the sticker stay inside it.
await writeIcon('icon-maskable-512.png', { side: 512, drawingShare: 0.6, background: INK });
// iOS does not read the manifest's icons, rounds the corners and paints transparency black.
await writeIcon('apple-touch-icon.png', { side: 180, drawingShare: 0.72, background: INK });
