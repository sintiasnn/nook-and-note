export const host = '127.0.0.1';
export const port = Number(process.env.NOOK_TEST_PORT);
export const projectId = 'demo-nook-note-r4';
export const emulator = `${host}:${port}`;
if (!Number.isInteger(port) || port < 1 || port > 65535 ||
    process.env.FIRESTORE_EMULATOR_HOST !== emulator || process.env.GCLOUD_PROJECT !== projectId) {
  throw new Error('Expected the local demo emulator. Run npm run test:e2e.');
}
