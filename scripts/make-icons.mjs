// Gera os PNGs do ícone a partir dos SVGs de docs/brand. Rode só quando o ícone mudar:
//   node scripts/make-icons.mjs
import sharp from 'sharp';

const icon = 'docs/brand/myfinance-icon.svg';
const maskable = 'docs/brand/myfinance-icon-maskable.svg';

const outputs = [
  [icon, 32, 'public/favicon-32.png'],
  [icon, 180, 'public/apple-touch-icon.png'],
  [icon, 192, 'public/icon-192.png'],
  [icon, 512, 'public/icon-512.png'],
  [maskable, 512, 'public/icon-maskable-512.png'],
];

for (const [src, size, out] of outputs) {
  await sharp(src, { density: 300 }).resize(size, size).png().toFile(out);
  console.log(`${out} (${size}px)`);
}
