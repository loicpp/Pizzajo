import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const lan = process.argv.includes('--lan');
const seed = JSON.parse(readFileSync('emulator-seed/auth_export/accounts.json', 'utf8'));
const admin = seed.users.find(user => user.localId === 'local-admin');
const server = await createServer({
  server: { host: lan ? '0.0.0.0' : 'localhost', port: 5173, strictPort: false },
});
await server.listen();
server.printUrls();
console.log(`
  Administration : http://localhost:${server.httpServer.address().port}/admin/
  E-mail         : ${admin.email}
  Mot de passe   : ${admin.passwordHash.split(':password=')[1]}
  Console locale : http://127.0.0.1:4000/
  ${lan ? 'Mode LAN : utiliser uniquement sur un réseau de confiance.' : ''}
  Ctrl+C pour arrêter Vite et Firebase.
`);
