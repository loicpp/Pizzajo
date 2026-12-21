import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST_DIR = join(process.cwd(), 'dist');
const HARD_LIMIT_BYTES = 100 * 1024 * 1024; // 100 MB absolute max requested
const SOFT_TARGET_BYTES = 10 * 1024 * 1024; // 10 MB warning threshold

function collectFiles(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      const { size } = statSync(fullPath);
      results.push({ path: relative(DIST_DIR, fullPath), size });
    }
  }
  return results;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  }
  return `${(bytes / 1024).toFixed(1)} Ko`;
}

const files = collectFiles(DIST_DIR).sort((a, b) => b.size - a.size);
const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
const pct = ((totalBytes / HARD_LIMIT_BYTES) * 100).toFixed(2);

console.log('\n=======================================================');
console.log('📊 RAPPORT DE POIDS DU SITE (Plafond strict : 100,00 Mo)');
console.log('=======================================================');
for (const file of files) {
  console.log(`  ${formatBytes(file.size).padStart(10)}  ${file.path}`);
}
console.log('-------------------------------------------------------');
console.log(`  TOTAL : ${formatBytes(totalBytes)} / 100,00 Mo (${pct}% du budget max)`);
console.log('=======================================================\n');

if (totalBytes > HARD_LIMIT_BYTES) {
  console.error('❌ ERREUR : Le site dépasse la limite stricte de 100 Mo !');
  process.exit(1);
}

if (totalBytes > SOFT_TARGET_BYTES) {
  console.warn('⚠️  ATTENTION : Le site dépasse le seuil de vigilance de 10 Mo (tout en restant < 100 Mo).');
} else {
  console.log('✅ Budget largement respecté (< 10 Mo et bien sous les 100 Mo).');
}
