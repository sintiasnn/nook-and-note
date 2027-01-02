import { createServer } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { emulator, host, port, projectId } from './environment';

const probe = await fetch(`http://${emulator}/emulator/v1/projects/${projectId}:ruleCoverage`, { redirect: 'error' });
if (!probe.ok) throw new Error('Firestore emulator unavailable');
const adapter = resolve('tests/e2e/firebase.ts');
const server = await createServer({
  configFile: false,
  envFile: false,
  plugins: [tailwindcss()],
  esbuild: { jsx: 'automatic' },
  resolve: { alias: [
    { find: /^\.\/lib\/firebase$/, replacement: adapter },
    { find: /^firebase\/auth$/, replacement: adapter },
  ] },
  define: { __TEST_PORT__: String(port), __TEST_PROJECT__: JSON.stringify(projectId) },
  server: {
    host, port: Number(process.env.NOOK_WEB_PORT), strictPort: true, hmr: false,
    headers: {
      'Content-Security-Policy': `default-src 'self'; connect-src 'self' http://${emulator}; style-src 'self' 'unsafe-inline'; img-src 'self' data:`,
    },
  },
});
await server.listen();
