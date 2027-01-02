import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { deleteField } from 'firebase/firestore';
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
const port = Number(process.env.NOOK_TEST_PORT);
let env: RulesTestEnvironment;

before(async () => {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || process.env.FIRESTORE_EMULATOR_HOST !== `${host}:${port}`) {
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

test('S01 ALLOW reading and updating a legacy book without progress', async () => {
  const book = await books().add(legacyBook);
  assert.deepEqual((await book.get()).data(), legacyBook);
  await book.update(titleUpdate);
  assert.deepEqual((await book.get()).data(), { ...legacyBook, title: titleUpdate.title });
});

test('S02 ALLOW creating a book with all ten fields', async () => {
  const book = await books().add(completeBook);
  assert.deepEqual((await book.get()).data(), completeBook);
});

test('S03 ALLOW updating currentPage from 45 to 60', async () => {
  const book = await books().add(readingBook);
  await book.update({ currentPage: 60 });
  assert.deepEqual((await book.get()).data(), { ...readingBook, currentPage: 60 });
});

test('ALLOW the original five-field R1 update payload', async () => {
  const book = await books().add(readingBook);
  await book.update(progressUpdate);
  assert.deepEqual((await book.get()).data(), { ...readingBook, currentPage: 60 });
});

for (const [scenario, payload] of [
  ['S04 ALLOW reflection without pageNumber', reflection],
  ['S05 ALLOW reflection with pageNumber', { ...reflection, pageNumber: 45 }],
  ['ALLOW reflection on the first page', { ...reflection, pageNumber: 1 }],
] as const) {
  test(scenario, async () => {
    const entries = await journal();
    const created = await entries.add(payload);
    const saved = await entries.get();
    assert.equal(saved.size, 1);
    assert.equal(saved.docs[0].id, created.id);
    assert.deepEqual(saved.docs[0].data(), payload);
  });
}

for (const currentPage of [0, readingBook.totalPages]) {
  test(`ALLOW currentPage ${currentPage} on create and update`, async () => {
    const collection = books();
    const initial = { ...readingBook, currentPage };
    const created = await collection.add(initial);
    assert.deepEqual((await created.get()).data(), initial);

    const edited = await collection.add(completeBook);
    await edited.update({ currentPage });
    assert.deepEqual((await edited.get()).data(), { ...completeBook, currentPage });
  });
}

test('ALLOW adding progress to a legacy document with only required fields', async () => {
  const { title, author, userId, addedAt } = legacyBook;
  const minimal = { title, author, userId, addedAt };
  const book = await books().add(minimal);
  await book.update({ totalPages: 1, currentPage: 0 });
  assert.deepEqual((await book.get()).data(), { ...minimal, totalPages: 1, currentPage: 0 });
});

test('ALLOW independent optional fields and clearing existing progress', async () => {
  const book = await books().add({ ...legacyBook, currentPage: 12 });
  assert.deepEqual((await book.get()).data(), { ...legacyBook, currentPage: 12 });
  await book.update({ currentPage: deleteField(), totalPages: 100 });
  assert.deepEqual((await book.get()).data(), { ...legacyBook, totalPages: 100 });
  await book.update({ totalPages: deleteField() });
  assert.deepEqual((await book.get()).data(), legacyBook);
  await book.update({ totalPages: 250, currentPage: 0 });
  assert.deepEqual((await book.get()).data(), { ...legacyBook, totalPages: 250, currentPage: 0 });
});

const invalidBookFields = [
  { currentPage: -1 }, { currentPage: 301 }, { currentPage: 1.5 },
  { currentPage: '45' }, { currentPage: null },
  { totalPages: 0 }, { totalPages: -1 }, { totalPages: 100.5 },
  { totalPages: '300' }, { totalPages: null }, { totalPages: 44 },
  { unsupported: true },
];

for (const fields of invalidBookFields) {
  const label = JSON.stringify(fields);
  test(`DENY create with ${label}`, async () => {
    const collection = books();
    await assertFails(collection.add({ ...readingBook, ...fields }));
    assert.equal((await collection.where('userId', '==', readerId).get()).size, 0);
  });

  test(`DENY update with ${label} and preserve the original book`, async () => {
    const book = await books().add(readingBook);
    await assertFails(book.update(fields));
    assert.deepEqual((await book.get()).data(), readingBook);
  });
}

for (const fields of [
  { pageNumber: 0 }, { pageNumber: -1 }, { pageNumber: 1.5 },
  { pageNumber: '45' }, { pageNumber: null }, { unsupported: true },
]) {
  test(`DENY reflection with ${JSON.stringify(fields)}`, async () => {
    const entries = await journal();
    await assertFails(entries.add({ ...reflection, ...fields }));
    assert.equal((await entries.get()).size, 0);
  });
}

test('DENY changes to book ownership or creation time and edits to reflections', async () => {
  const book = await books().add(completeBook);
  await assertFails(book.update({ userId: 'reader-test-02' }));
  await assertFails(book.update({ addedAt: completeBook.addedAt + 1 }));
  assert.deepEqual((await book.get()).data(), completeBook);

  const entry = await book.collection('reflections').add(reflection);
  await assertFails(entry.update({ pageNumber: 12 }));
  assert.deepEqual((await entry.get()).data(), reflection);
});

for (const actor of ['unauthenticated', 'other reader']) {
  test(`DENY book and reflection access for ${actor}`, async () => {
    const book = await books().add(readingBook);
    const entries = book.collection('reflections');
    const entry = await entries.add(reflection);
    const context = actor === 'unauthenticated'
      ? env.unauthenticatedContext()
      : env.authenticatedContext('reader-test-02');
    const db = context.firestore();
    const otherBook = db.doc(book.path);
    const otherEntry = db.doc(entry.path);

    await assertFails(db.collection('books').add(readingBook));
    await assertFails(db.collection('books').where('userId', '==', readerId).get());
    await assertFails(otherBook.get());
    await assertFails(otherBook.update({ currentPage: 60 }));
    await assertFails(otherBook.delete());
    await assertFails(otherBook.collection('reflections').add(reflection));
    await assertFails(otherBook.collection('reflections').get());
    await assertFails(otherEntry.get());
    await assertFails(otherEntry.delete());
    assert.deepEqual((await book.get()).data(), readingBook);
    assert.deepEqual((await entry.get()).data(), reflection);
    assert.equal((await entries.get()).size, 1);
  });
}
