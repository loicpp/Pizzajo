import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { lan: { type: 'boolean' }, host: { type: 'string' } },
});
const lan = values.lan || values.host === '0.0.0.0';
if (values.host && !lan && values.host !== 'localhost') {
  throw new Error('Utiliser --lan pour partager le site sur le réseau local.');
}

// Firebase lance Vite après l’import des comptes et arrête les émulateurs à sa sortie.
const run = spawnSync('npx', [
  '--yes', 'firebase-tools@14.27.0', 'emulators:exec', '--ui',
  '--only', 'auth,firestore', '--project', 'demo-pizzajo', '--import=emulator-seed',
  `node scripts/serve.mjs${lan ? ' --lan' : ''}`,
], { stdio: 'inherit', shell: process.platform === 'win32' });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
