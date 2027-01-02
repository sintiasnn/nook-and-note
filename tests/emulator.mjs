import { spawn } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

const mode = process.argv[2];
const rules = mode === 'rules';
const command = rules
  ? 'node --import tsx --test tests/firestore/reading-progress.test.ts'
  : 'playwright test' + (mode === 'headed' ? ' --headed' : '');
const project = rules ? 'demo-nook-note-r1' : 'demo-nook-note-r4';
const config = JSON.parse(await readFile('firebase.test.json', 'utf8'));

// Let the OS choose a loopback port. If another process takes it, the CLI fails closed.
const socket = createServer().listen(0, '127.0.0.1');
await once(socket, 'listening');
const { port } = socket.address();
const web = createServer().listen(0, '127.0.0.1');
await once(web, 'listening');
const webPort = web.address().port;
socket.close();
web.close();
config.emulators.firestore.port = port;
const dir = await mkdtemp(join(tmpdir(), 'nook-tests-'));
try {
  const file = join(dir, 'firebase.json');
  await copyFile(config.firestore.rules, join(dir, 'firestore.rules'));
  await writeFile(file, JSON.stringify(config));
  const child = spawn('firebase', [
    'emulators:exec', '--config', file, '--only', 'firestore', '--project', project, command,
  ], { stdio: 'inherit', env: { ...process.env, NOOK_TEST_PORT: String(port), NOOK_WEB_PORT: String(webPort) } });
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}
