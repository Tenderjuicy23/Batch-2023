/**
 * Generates crisp Royal Blue branded PWA icons & Apple Touch Icon
 * from the official Saint Joseph School of Kiangan Inc. seal (public/sjski-logo.png).
 *
 * Outputs:
 *   - public/icons/icon-192.png           (192x192, any)
 *   - public/icons/icon-512.png           (512x512, any)
 *   - public/icons/icon-maskable-192.png  (192x192, maskable safe zone)
 *   - public/icons/icon-maskable-512.png  (512x512, maskable safe zone)
 *   - public/icons/apple-touch-icon.png   (180x180, opaque royal blue)
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const sharp = require('../functions/node_modules/sharp');

const SRC_LOGO = path.resolve(process.cwd(), 'public/sjski-logo.png');
const OUT_DIR = path.resolve(process.cwd(), 'public/icons');

fs.mkdirSync(OUT_DIR, { recursive: true });

function buildBackgroundSvg(size, { isMaskable = false, showRing = true } = {}) {
  const cx = size / 2;
  const cy = size / 2;
  const ringR = Math.round(size * (isMaskable ? 0.34 : 0.42));
  const strokeW = Math.max(2, Math.round(size * 0.012));

  return Buffer.from(`
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="royalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1E40AF"/>
          <stop offset="55%" stop-color="#1E3A8A"/>
          <stop offset="100%" stop-color="#172554"/>
        </linearGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#royalGrad)"/>
      ${
        showRing
          ? `<circle cx="${cx}" cy="${cy}" r="${ringR}" fill="#FFFFFF" stroke="#93C5FD" stroke-width="${strokeW}" stroke-opacity="0.55"/>`
          : ''
      }
    </svg>
  `);
}

async function generateIcon({ filename, size, logoScale, isMaskable = false }) {
  const logoSize = Math.round(size * logoScale);

  // Trim minor whitespace around the seal and make it crisp
  const resizedLogo = await sharp(SRC_LOGO)
    .trim({ threshold: 18 })
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();

  // Create circular clip mask so the seal sits cleanly inside the white medallion
  const circleMask = Buffer.from(
    `<svg width="${logoSize}" height="${logoSize}"><circle cx="${logoSize / 2}" cy="${logoSize / 2}" r="${logoSize / 2}" fill="white"/></svg>`
  );

  const circularLogo = await sharp(resizedLogo)
    .composite([{ input: circleMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const bg = buildBackgroundSvg(size, { isMaskable, showRing: true });
  const offset = Math.round((size - logoSize) / 2);

  await sharp(bg)
    .composite([{ input: circularLogo, top: offset, left: offset }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, filename));

  console.log(`+ Generated public/icons/${filename} (${size}x${size})`);
}

async function run() {
  if (!fs.existsSync(SRC_LOGO)) {
    throw new Error(`Missing source logo at ${SRC_LOGO}`);
  }

  await generateIcon({ filename: 'icon-192.png', size: 192, logoScale: 0.78, isMaskable: false });
  await generateIcon({ filename: 'icon-512.png', size: 512, logoScale: 0.78, isMaskable: false });
  await generateIcon({ filename: 'icon-maskable-192.png', size: 192, logoScale: 0.62, isMaskable: true });
  await generateIcon({ filename: 'icon-maskable-512.png', size: 512, logoScale: 0.62, isMaskable: true });
  await generateIcon({ filename: 'apple-touch-icon.png', size: 180, logoScale: 0.78, isMaskable: false });

  console.log('All PWA icons generated successfully.');
}

run().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
