import { mkdirSync, existsSync, copyFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = join(ROOT, 'raw-assets');
const OUT_DIR = join(ROOT, 'public', 'images');

mkdirSync(RAW_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

const REMOTE_ASSETS = [
  { name: 'favicon.png', url: 'https://www.lapizzajo.fr/images/favicon.png' },
  { name: 'background.jpg', url: 'https://www.lapizzajo.fr/images/background.jpg' },
  { name: 'portfolio-1.jpg', url: 'https://www.lapizzajo.fr/images/portfolio-1.jpg' },
  { name: 'portfolio-2.jpg', url: 'https://www.lapizzajo.fr/images/portfolio-2.jpg' },
  { name: 'portfolio-3.jpg', url: 'https://www.lapizzajo.fr/images/portfolio-3.jpg' },
  { name: 'portfolio-4.jpg', url: 'https://www.lapizzajo.fr/images/portfolio-4.jpg' },
  { name: 'JoNBmoustache.png', url: 'https://www.lapizzajo.fr/images/JoNBmoustache.png' },
];

async function downloadIfNeeded(url, dest) {
  if (existsSync(dest)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Échec téléchargement ${url}: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const { writeFileSync } = await import('node:fs');
  writeFileSync(dest, buf);
}

for (const asset of REMOTE_ASSETS) {
  const dest = join(RAW_DIR, asset.name);
  await downloadIfNeeded(asset.url, dest);
}

// Copy favicon directly
copyFileSync(join(RAW_DIR, 'favicon.png'), join(OUT_DIR, 'favicon.png'));

const CONVERSIONS = [
  {
    src: join(RAW_DIR, 'background.jpg'),
    out: join(OUT_DIR, 'hero-bg.webp'),
    width: 1600,
    quality: 78,
  },
  {
    src: join(RAW_DIR, 'portfolio-1.jpg'),
    out: join(OUT_DIR, 'galerie-1.webp'),
    width: 1100,
    quality: 80,
  },
  {
    src: join(RAW_DIR, 'portfolio-2.jpg'),
    out: join(OUT_DIR, 'galerie-2.webp'),
    width: 1100,
    quality: 80,
  },
  {
    src: join(RAW_DIR, 'portfolio-3.jpg'),
    out: join(OUT_DIR, 'galerie-3.webp'),
    width: 1100,
    quality: 80,
  },
  {
    src: join(RAW_DIR, 'portfolio-4.jpg'),
    out: join(OUT_DIR, 'galerie-4.webp'),
    width: 1100,
    quality: 80,
  },
  {
    src: join(RAW_DIR, 'JoNBmoustache.png'),
    out: join(OUT_DIR, 'jo-moustache.webp'),
    width: 720,
    quality: 82,
  },
  {
    src: join(ROOT, 'distributeur.jpg'),
    out: join(OUT_DIR, 'distributeur.webp'),
    width: 1200,
    quality: 82,
  },
  {
    src: join(ROOT, 'distributeur.jpg'),
    out: join(OUT_DIR, 'distributeur-sm.webp'),
    width: 640,
    quality: 78,
  },
];

let totalBefore = 0;
let totalAfter = 0;

for (const job of CONVERSIONS) {
  const beforeSize = statSync(job.src).size;
  totalBefore += beforeSize;
  await sharp(job.src)
    .rotate()
    .resize({ width: job.width, withoutEnlargement: true })
    .webp({ quality: job.quality, effort: 6 })
    .toFile(job.out);
  const afterSize = statSync(job.out).size;
  totalAfter += afterSize;
  console.log(
    `✔ ${job.out.split('/').pop().padEnd(22)} : ${(beforeSize / 1024).toFixed(0).padStart(6)} Ko -> ${(afterSize / 1024).toFixed(1).padStart(6)} Ko`
  );
}

console.log(
  `\n🎉 Images optimisées : ${(totalBefore / (1024 * 1024)).toFixed(2)} Mo -> ${(totalAfter / 1024).toFixed(1)} Ko !`
);
