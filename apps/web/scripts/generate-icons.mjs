import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcSvg = join(__dirname, '../public/brand/app-icon-1024.svg');
const outDir = join(__dirname, '../public/icons');

mkdirSync(outDir, { recursive: true });

const svgBuffer = readFileSync(srcSvg);

const sizes = [192, 384, 512];

for (const size of sizes) {
  await sharp(svgBuffer)
    .resize(size, size)
    .png()
    .toFile(join(outDir, `icon-${size}x${size}.png`));
  console.log(`✓ icon-${size}x${size}.png`);
}

// Maskable: ícono al 60% centrado sobre fondo rojo HemoCore (#C8102E)
const innerSize = Math.round(512 * 0.6); // 307px
const padding = Math.floor((512 - innerSize) / 2); // ~102px

await sharp(svgBuffer)
  .resize(innerSize, innerSize)
  .extend({
    top: padding,
    bottom: 512 - innerSize - padding,
    left: padding,
    right: 512 - innerSize - padding,
    background: { r: 200, g: 16, b: 46, alpha: 1 },
  })
  .png()
  .toFile(join(outDir, 'icon-512x512-maskable.png'));
console.log('✓ icon-512x512-maskable.png');

console.log('\nTodos los íconos generados en public/icons/');
