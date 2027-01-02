import assert from 'node:assert/strict';
import test from 'node:test';
import { JournalDrafts, type ReflectionWrite } from '../src/lib/journalDrafts';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const blank = { content: '', page: '', status: 'idle' };
const first = { content: 'Synthetic passage', page: '12' };

test('J01–J03, J11: opening another book isolates both fields and restores each draft', () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  assert.deepEqual(drafts.get('b'), blank);
  drafts.edit('b', { content: 'Second', page: '9' });
  assert.deepEqual(drafts.get('a'), { ...first, status: 'idle' });
  assert.equal(drafts.get('b').page, '9');
});

test('J04–J05: session disposal clears every book and another session starts empty', () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  drafts.edit('b', first);
  assert.deepEqual(new JournalDrafts().get('a'), blank);
  drafts.clear();
  for (const id of ['a', 'b']) assert.deepEqual(drafts.get(id), blank);
});

test('J06–J07: lock before the first await and clear only on acknowledgement', async () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  const pending = deferred();
  let calls = 0;
  const write = () => { calls++; return pending.promise; };
  const save = drafts.save('a', write);
  await Promise.all([drafts.save('a', write), drafts.save('a', write)]);
  assert.equal(calls, 1);
  assert.equal(drafts.get('a').status, 'saving');
  assert.equal(drafts.get('a').content, first.content);
  pending.resolve();
  await save;
  assert.deepEqual(drafts.get('a'), { ...blank, status: 'saved' });
});

test('J08, J14: rejection keeps both fields, omits diagnostics and permits retry', async () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  await drafts.save('a', async () => { throw Error('synthetic private diagnostic'); });
  assert.deepEqual(drafts.get('a'), { ...first, status: 'failed', request: undefined });
  const retries: ReflectionWrite[] = [];
  await drafts.save('a', async (_, data) => { retries.push(data); });
  assert.deepEqual(retries.map(({ timestamp, ...fields }) => fields), [
    { content: first.content, pageNumber: 12 },
  ]);
  assert.equal(drafts.get('a').status, 'saved');
});

for (const outcome of ['resolve', 'reject']) {
  test('J09–J10: newer edits and other books survive delayed ' + outcome, async () => {
    const drafts = new JournalDrafts();
    drafts.edit('a', first);
    const pending = deferred();
    const writes: [string, ReflectionWrite][] = [];
    const save = drafts.save('a', (id, data) => {
      writes.push([id, data]);
      return pending.promise;
    });
    drafts.edit('a', { content: 'Updated', page: '13' });
    await drafts.save('a', async (id, data) => { writes.push([id, data]); });
    assert.equal(writes.length, 1);
    assert.equal(writes[0][0], 'a');
    assert.equal(writes[0][1].content, first.content);
    assert.equal(writes[0][1].pageNumber, 12);
    drafts.edit('b', first);
    await drafts.save('b', async () => {});
    assert.equal(drafts.get('b').status, 'saved');
    drafts.edit('b', { content: 'Independent' });
    if (outcome === 'resolve') pending.resolve();
    else pending.reject(Error('synthetic failure'));
    await save;
    assert.equal(drafts.get('a').content, 'Updated');
    assert.equal(drafts.get('a').page, '13');
    assert.equal(drafts.get('a').status, outcome === 'resolve' ? 'previousSaved' : 'previousFailed');
    assert.equal(drafts.get('b').content, 'Independent');
  });
}

function startSubmission() {
  const drafts = new JournalDrafts();
  drafts.edit('a', { content: 'Original', page: '12' });
  const pending = deferred();
  const writes: Omit<ReflectionWrite, 'timestamp'>[] = [];
  const submit = () => drafts.save('a', async (_, { timestamp, ...fields }) => {
    writes.push(fields);
    if (writes.length === 1) await pending.promise;
  });
  const initial = submit();
  return { drafts, pending, writes, submit, initial };
}

const original = { content: 'Original', pageNumber: 12 };

for (const { field, edit, expected } of [
  { field: 'content', edit: { content: 'Next' }, expected: { content: 'Next', pageNumber: 12 } },
  { field: 'page', edit: { page: '19' }, expected: { content: 'Original', pageNumber: 19 } },
]) {
  test('failure after changing ' + field + ' applies to the previous submission only', async () => {
    const { drafts, pending, writes, submit, initial } = startSubmission();
    drafts.edit('a', edit);
    pending.reject(Error('synthetic failure'));
    await initial;
    assert.equal(drafts.get('a').status, 'previousFailed');
    assert.deepEqual(writes, [original]);
    await submit();
    assert.deepEqual(writes, [original, expected]);
    assert.equal(drafts.get('a').status, 'saved');
  });
}

test('editing after a failure replaces retry with a new save using the visible fields', async () => {
  const { drafts, pending, writes, submit, initial } = startSubmission();
  pending.reject(Error('synthetic failure'));
  await initial;
  assert.equal(drafts.get('a').status, 'failed');
  drafts.edit('a', { content: 'Revised', page: '' });
  assert.equal(drafts.get('a').status, 'idle');
  await submit();
  assert.deepEqual(writes, [original, { content: 'Revised' }]);
});

test('edit and revert preserves the new draft and requires an explicit second submission', async () => {
  const { drafts, pending, writes, submit, initial } = startSubmission();
  drafts.edit('a', { content: 'Changed' });
  drafts.edit('a', { content: 'Original' });
  pending.resolve();
  await initial;
  assert.equal(drafts.get('a').status, 'previousSaved');
  assert.equal(drafts.get('a').content, 'Original');
  assert.equal(drafts.get('a').page, '12');
  assert.deepEqual(writes, [original]);
  await submit();
  assert.deepEqual(writes, [original, original]);
  assert.equal(drafts.get('a').status, 'saved');
});

test('delayed success keeps both changed fields for the next submission', async () => {
  const { drafts, pending, writes, submit, initial } = startSubmission();
  drafts.edit('a', { content: 'Next', page: '33' });
  pending.resolve();
  await initial;
  assert.equal(drafts.get('a').status, 'previousSaved');
  assert.deepEqual(writes, [original]);
  await submit();
  assert.deepEqual(writes, [original, { content: 'Next', pageNumber: 33 }]);
});

test('J12: optional page is omitted or sent as a positive integer', async () => {
  const drafts = new JournalDrafts();
  const writes: ReflectionWrite[] = [];
  for (const page of ['', '1']) {
    drafts.edit('a', { ...first, page });
    await drafts.save('a', async (_, data) => { writes.push(data); });
  }
  assert.equal(writes.length, 2);
  assert.equal('pageNumber' in writes[0], false);
  assert.equal(typeof writes[0].timestamp, 'number');
  assert.equal(writes[1].pageNumber, 1);
});

test('empty text, whitespace and invalid pages never reach the writer', async () => {
  const drafts = new JournalDrafts();
  let calls = 0;
  const write = async () => { calls++; };
  for (const content of ['', ' \n\t']) {
    drafts.edit('a', { content });
    await drafts.save('a', write);
  }
  for (const page of ['-1', '0', '1.2', 'NaN', '9007199254740992']) {
    drafts.edit('a', { ...first, page });
    await drafts.save('a', write);
    assert.equal(drafts.get('a').status, 'invalidPage');
  }
  assert.equal(calls, 0);
});

test('J13: deletion removes only that book and late failure cannot restore it', async () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  drafts.edit('b', first);
  const pending = deferred();
  const save = drafts.save('a', () => pending.promise);
  drafts.remove('a');
  pending.reject(Error('deleted'));
  await save;
  assert.deepEqual(drafts.get('a'), blank);
  assert.equal(drafts.get('b').content, first.content);
});

test('J15: completion after clear cannot unlock another write with the same book ID', async () => {
  const drafts = new JournalDrafts();
  drafts.edit('a', first);
  const old = deferred();
  const save = drafts.save('a', () => old.promise);
  drafts.clear();
  drafts.edit('a', first);
  const next = deferred();
  const newSave = drafts.save('a', () => next.promise);
  old.resolve();
  await save;
  assert.equal(drafts.get('a').status, 'saving');
  next.resolve();
  await newSave;
  assert.equal(drafts.get('a').status, 'saved');
});
