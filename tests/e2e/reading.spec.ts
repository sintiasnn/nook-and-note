import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { emulator } from './environment';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const book = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const text = (page: Page) => page.getByPlaceholder('Goreskan pemikiran');
const number = (page: Page) => page.getByRole('spinbutton', { name: 'Halaman (opsional)' });
const entry = (page: Page, content: string) => page.locator('p').filter({ hasText: content });

async function login(page: Page, uid: string) {
  await page.evaluate(id => sessionStorage.setItem('nextReader', id), uid);
  await button(page, 'Masuk dengan Google').click();
  await expect(page.getByText(uid, { exact: true })).toBeVisible();
}

async function createBook(page: Page, title: string) {
  await button(page, 'Ritual Baru').click();
  await page.getByPlaceholder('Judul yang bergaung').fill(title);
  await page.getByPlaceholder('Penulis...').fill('Synthetic Author');
  await page.getByPlaceholder('Sastra...').fill('Fiction');
  await page.getByRole('combobox').selectOption('reading');
  await page.getByPlaceholder('e.g. 300').fill('300');
  await page.getByPlaceholder('e.g. 45').fill('0');
  await button(page, 'Simpan ke Rak').click();
  // The form closes only after addDoc resolves.
  await expect(page.getByPlaceholder('Judul yang bergaung')).toHaveCount(0);
  await expect(book(page, title)).toBeVisible();
}

async function closeJournal(page: Page) {
  await button(page, 'Tutup jurnal').click();
  await expect(text(page)).toHaveCount(0);
}

test.beforeEach(async ({ context, page, baseURL }) => {
  const allowed = new Set([baseURL, 'http://' + emulator]);
  await context.route('**/*', route => allowed.has(new URL(route.request().url()).origin)
    ? route.continue() : route.abort());
  await page.goto('/');
  await login(page, randomUUID());
});

test('E01 book metadata survives reload', async ({ page }) => {
  await createBook(page, 'Volume A');
  await page.reload();
  await expect(book(page, 'Volume A')).toBeVisible();
  await button(page, 'Ubah Volume').click();
  await expect(page.getByPlaceholder('Penulis...')).toHaveValue('Synthetic Author');
  await expect(page.getByPlaceholder('Sastra...')).toHaveValue('Fiction');
  await expect(page.getByRole('combobox')).toHaveValue('reading');
});

test('E02 progress goes from zero to 20% after reload', async ({ page }) => {
  await createBook(page, 'Volume A');
  await expect(page.getByText('0%', { exact: true })).toBeVisible();
  await button(page, 'Ubah Volume').click();
  await expect(page.getByPlaceholder('e.g. 300')).toHaveValue('300');
  const current = page.getByPlaceholder('e.g. 45');
  await expect(current).toHaveValue('0');
  await current.fill('60');
  await button(page, 'Sempurnakan').click();
  await button(page, 'Ya, simpan').click();
  await expect(current).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('20%', { exact: true })).toBeVisible();
});

test('E03 one numbered reflection survives reopen and reload', async ({ page }) => {
  await createBook(page, 'Volume A');
  await book(page, 'Volume A').click();
  await text(page).fill('Synthetic passage');
  await number(page).fill('45');
  await button(page, 'Abadikan Refleksi').click();
  await expect(page.getByRole('status')).toContainText('Refleksi tersimpan');
  await expect(entry(page, 'Synthetic passage')).toHaveCount(1);
  await closeJournal(page);
  await book(page, 'Volume A').click();
  await expect(entry(page, 'Synthetic passage')).toHaveCount(1);
  await page.reload();
  await book(page, 'Volume A').click();
  await expect(entry(page, 'Synthetic passage')).toHaveCount(1);
  await expect(page.getByText('Hal 45', { exact: true })).toBeVisible();
});

test('E04 both draft fields belong to their book', async ({ page }) => {
  await createBook(page, 'Volume A');
  await createBook(page, 'Volume B');
  await book(page, 'Volume A').click();
  await text(page).fill('Draft A');
  await number(page).fill('12');
  await closeJournal(page);
  await book(page, 'Volume B').click();
  await expect(text(page)).toHaveValue('');
  await expect(number(page)).toHaveValue('');
  await closeJournal(page);
  await book(page, 'Volume A').click();
  await expect(text(page)).toHaveValue('Draft A');
  await expect(number(page)).toHaveValue('12');
});

test('E05 logout clears drafts across users and on return', async ({ page }) => {
  const reader = await page.evaluate(() => sessionStorage.getItem('reader')!);
  await createBook(page, 'Private volume');
  await book(page, 'Private volume').click();
  await text(page).fill('Private draft');
  await number(page).fill('7');
  await closeJournal(page);
  await button(page, 'Keluar').click();
  await login(page, randomUUID());
  await createBook(page, 'Other volume');
  await expect(book(page, 'Private volume')).toHaveCount(0);
  await book(page, 'Other volume').click();
  await expect(text(page)).toHaveValue('');
  await expect(number(page)).toHaveValue('');
  await closeJournal(page);
  await button(page, 'Keluar').click();
  await login(page, reader);
  await book(page, 'Private volume').click();
  await expect(text(page)).toHaveValue('');
  await expect(number(page)).toHaveValue('');
});

test('E06 late confirmation preserves the next edit', async ({ page }) => {
  await createBook(page, 'Volume A');
  await book(page, 'Volume A').click();
  await text(page).fill('Original passage');
  await page.evaluate(() => window.setTestNetwork(false));
  try {
    await button(page, 'Abadikan Refleksi').click();
    await expect(page.getByRole('status')).toContainText('Menunggu konfirmasi');
    await text(page).fill('New draft');
    await expect(entry(page, 'Original passage')).toHaveCount(0);
  } finally {
    await page.evaluate(() => window.setTestNetwork(true));
  }
  await expect(button(page, 'Simpan sebagai refleksi baru')).toBeEnabled();
  await expect(entry(page, 'Original passage')).toHaveCount(1);
  await expect(text(page)).toHaveValue('New draft');
});
