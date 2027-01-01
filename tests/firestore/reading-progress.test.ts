import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  completeBook, legacyBook, progressUpdate, readerId, readingBook, reflection, titleUpdate,
} from './fixtures';

const projectId = 'demo-nook-note-r1';
const host = '127.0.0.1';
const port = 8080;
let env: RulesTestEnvironment;

before(async () => {
  if (process.env.FIRESTORE_EMULATOR_HOST !== `${host}:${port}`) {
    throw new Error('Run npm run test:firestore to start the local Firestore emulator.');
  }
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host,
      port,
      rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
    },
  });
});

beforeEach(async () => env.clearFirestore());
after(async () => env?.cleanup());

function books() {
  return env.authenticatedContext(readerId).firestore().collection('books');
}

async function journal() {
  const book = await books().add(readingBook);
  return book.collection('reflections');
}

// These denials describe the current rules. Revisit them when the contract changes.
test('S01 ALLOW reading and updating a legacy book without progress', async () => {
  const book = await books().add(legacyBook);
  assert.deepEqual((await book.get()).data(), legacyBook);
  await book.update(titleUpdate);
  assert.deepEqual((await book.get()).data(), { ...legacyBook, title: titleUpdate.title });
});

test('S02 DENY creating a book with all ten fields', async () => {
  const collection = books();
  await assertFails(collection.add(completeBook));
  const owned = await collection.where('userId', '==', readerId).get();
  assert.equal(owned.size, 0);
});

test('S03 DENY updating currentPage from 45 to 60', async () => {
  const book = await books().add(readingBook);
  await assertFails(book.update(progressUpdate));
  assert.deepEqual((await book.get()).data(), readingBook);
});

test('S04 ALLOW creating a reflection without pageNumber', async () => {
  const entries = await journal();
  const created = await entries.add(reflection);
  const saved = await entries.get();
  assert.equal(saved.size, 1);
  assert.equal(saved.docs[0].id, created.id);
  assert.deepEqual(saved.docs[0].data(), reflection);
});

test('S05 DENY creating a reflection with pageNumber', async () => {
  const entries = await journal();
  await assertFails(entries.add({ ...reflection, pageNumber: 45 }));
  assert.equal((await entries.get()).size, 0);
});
