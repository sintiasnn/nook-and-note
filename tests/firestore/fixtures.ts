export const readerId = 'reader-test-01';

const metadata = {
  title: 'Buku Contoh',
  author: 'Penulis Contoh',
  status: 'reading',
};

const book = {
  ...metadata,
  userId: readerId,
  addedAt: 1767225600000,
};

export const legacyBook = { ...book, genre: 'Nonfiction' };
export const titleUpdate = {
  ...metadata,
  genre: legacyBook.genre,
  title: 'Buku Contoh Edisi Baru',
};

// Seven fields keep the progress update independent of the eight-field limit.
export const readingBook = { ...book, totalPages: 300, currentPage: 45 };
export const progressUpdate = {
  ...metadata,
  totalPages: readingBook.totalPages,
  currentPage: 60,
};

export const completeBook = {
  ...readingBook,
  genre: legacyBook.genre,
  coverUrl: 'https://example.com/cover.jpg',
  rating: 4,
};

export const reflection = {
  content: 'Pemikiran dari buku contoh.',
  timestamp: 1767225600000,
};
