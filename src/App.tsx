import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { Book, PenTool, Moon, Sun, Coffee, BookOpen, Plus, Trash2, X, Quote, Edit3, Heart, ArrowRight, LogOut, Share2, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { JournalDrafts, type ReflectionWrite } from './lib/journalDrafts';
import { auth, db } from './lib/firebase';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, deleteDoc, deleteField, orderBy, type UpdateData } from 'firebase/firestore';

type Theme = 'light' | 'dark' | 'sepia';

interface IReflection extends ReflectionWrite {
  id: string;
}

interface IBook {
  id: string;
  title: string;
  author: string;
  genre?: string;
  userId: string;
  addedAt: number;
  coverUrl?: string;
  status?: 'unread' | 'reading' | 'finished';
  rating?: number;
  totalPages?: number;
  currentPage?: number;
  reflections?: IReflection[];
}

type BookFields = Omit<IBook, 'id' | 'userId' | 'addedAt' | 'reflections'>;

function bookChanges(original: IBook, fields: BookFields): UpdateData<BookFields> {
  const changes = { ...fields };
  // Don't overwrite unrelated metadata that may have changed since the form opened.
  for (const key of Object.keys(changes) as (keyof BookFields)[]) {
    if (changes[key] === original[key]) delete changes[key];
  }
  // A legacy book without status displays as unread until the reader changes it.
  if (original.status === undefined && fields.status === 'unread') delete changes.status;

  const update: UpdateData<BookFields> = changes;
  for (const key of ['totalPages', 'currentPage'] as const) {
    if (original[key] !== undefined && fields[key] === undefined) update[key] = deleteField();
  }
  return update;
}

const translations = {
  id: {
    "login.loading": "Menyeduh keheningan...",
    "login.welcome": "\"Selamat datang kembali di tempat teduhmu.\"",
    "login.about.title": "Ruang Tenang untuk Pikiranmu",
    "login.about.desc": "Nook & Note bukan sekadar aplikasi membaca, melainkan suaka digital bagi pikiranmu; tempat di mana buku bukan hanya target untuk diselesaikan, melainkan teman untuk berbincang.",
    "login.feature.1": "Perpustakaan Pribadi",
    "login.feature.1.desc": "Susun koleksi bacaanmu dengan ritme milikmu sendiri.",
    "login.feature.2": "Jurnal Refleksi",
    "login.feature.2.desc": "Tuliskan percikan pemikiran di antara setiap halaman.",
    "login.feature.3": "Jejak Perjalanan",
    "login.feature.3.desc": "Rekam kapan dan bagaimana sebuah buku mengubahmu.",
    "login.button": "Masuk dengan Google",
    "theme.light": "Kapas Lembut",
    "theme.sepia": "Kertas Tua",
    "theme.dark": "Malam Indigo",
    "header.ritual": "Ritual Baru",
    "filter.all": "Semua",
    "filter.unread": "Belum Dibaca",
    "filter.reading": "Sedang Dibaca",
    "filter.finished": "Selesai",
    "book.genre.default": "Sastra",
    "book.tooltip.journal": "Buka Jurnal",
    "book.tooltip.edit": "Ubah Volume",
    "book.tooltip.delete": "Hapus",
    "empty.title": "Rak masih hening...",
    "empty.subtitle": "Biarkan sebuah cerita masuk.",
    "journal.placeholder": "Goreskan pemikiran yang bersemi di benakmu...",
    "journal.time": "Waktu Keheningan:",
    "journal.save": "Abadikan Refleksi",
    "journal.saving": "Menyimpan…",
    "journal.pending": "Menunggu konfirmasi. Draf hanya tersedia selama sesi ini.",
    "journal.saved": "Refleksi tersimpan.",
    "journal.failed": "Belum tersimpan. Draf tetap tersedia. Coba lagi.",
    "journal.retry": "Coba lagi",
    "journal.previousFailed": "Versi yang dikirim gagal disimpan. Hanya draf saat ini yang tersedia dan belum disimpan.",
    "journal.saveCurrent": "Simpan draf saat ini",
    "journal.previousSaved": "Versi yang dikirim sudah tersimpan. Menyimpan lagi akan membuat refleksi baru, meski isinya sama.",
    "journal.saveNew": "Simpan sebagai refleksi baru",
    "journal.invalidPage": "Gunakan nomor halaman bulat mulai dari 1.",
    "journal.loadError": "Refleksi belum bisa dimuat. Buka kembali jurnal untuk mencoba lagi.",
    "error.delete": "Tidak dapat menghapus. Coba lagi.",
    "error.share": "Tidak dapat membagikan. Coba lagi.",
    "error.books": "Buku belum bisa dimuat. Muat ulang untuk mencoba lagi.",
    "error.bookSave": "Buku belum tersimpan. Coba lagi.",
    "error.login": "Tidak dapat masuk. Coba lagi.",
    "journal.close": "Tutup jurnal",
    "journal.page": "Halaman (opsional)",
    "journal.history": "Goresan Terdahulu",
    "journal.empty": "Halaman ini masih menunggu gema pikiranmu.",
    "modal.add.title": "Ritual Volume Baru",
    "modal.edit.title": "Penyempurnaan Volume",
    "modal.book.title": "Gelar / Nama Karya",
    "modal.book.title.placeholder": "Judul yang bergaung...",
    "modal.book.author": "Sang Pujangga",
    "modal.book.author.placeholder": "Penulis...",
    "modal.book.genre": "Aliran / Genre",
    "modal.book.genre.placeholder": "Sastra...",
    "modal.book.cover": "Sampul Buku (URL)",
    "modal.book.status": "Status",
    "modal.book.rating": "Penilaian",
    "modal.button.cancel": "Batalkan",
    "modal.button.save": "Simpan ke Rak",
    "modal.button.update": "Sempurnakan",
    "footer": "— Terkurasi dalam Keheningan —",
    "auth.logout": "Keluar",
    "confirm.delete": "Apakah koleksi ini benar-benar harus pergi?",
    "confirm.update": "Apakah Anda yakin ingin menyimpan perubahan ini?",
    "confirm.yes_delete": "Ya, hapus",
    "confirm.yes_update": "Ya, simpan",
    "confirm.cancel": "Batal",
    "analytics.collection": "Koleksi",
    "analytics.reading": "Perjalanan",
    "analytics.finished": "Tuntas",
    "toast.shared": "Gema pikiran telah disalin.",
    "affirmations": [
      "Buku adalah saku yang penuh dengan mimpi.",
      "Membaca memberi kita tempat untuk pergi ketika kita harus tetap di tempat kita berada.",
      "Sebuah perpustakaan adalah tempat di mana sejarah datang untuk beristirahat.",
      "Kata-kata memiliki kekuatan untuk menyembuhkan jiwa yang lelah.",
      "Di antara dua sampul, ada dunia yang menanti untuk ditemukan.",
      "Membaca adalah meditasi tanpa perlu menutup mata.",
      "Setiap buku adalah petualangan baru yang tenang."
    ]
  },
  en: {
    "login.loading": "Brewing silence...",
    "login.welcome": "\"Welcome back to your shady retreat.\"",
    "login.about.title": "A Quiet Room for Your Mind",
    "login.about.desc": "Nook & Note is not just a reading app, but a digital sanctuary for your mind; a place where books are not just lists to finish, but conversational companions.",
    "login.feature.1": "Personal Library",
    "login.feature.1.desc": "Curate your reading collection at your own pace.",
    "login.feature.2": "Reflection Journal",
    "login.feature.2.desc": "Scribble the sparks of thoughts between the pages.",
    "login.feature.3": "Journey Trace",
    "login.feature.3.desc": "Record when and how a book changes you.",
    "login.button": "Sign in with Google",
    "theme.light": "Soft Cotton",
    "theme.sepia": "Old Paper",
    "theme.dark": "Indigo Night",
    "header.ritual": "New Ritual",
    "filter.all": "All",
    "filter.unread": "Unread",
    "filter.reading": "Reading",
    "filter.finished": "Finished",
    "book.genre.default": "Literature",
    "book.tooltip.journal": "Open Journal",
    "book.tooltip.edit": "Edit Volume",
    "book.tooltip.delete": "Delete",
    "empty.title": "The shelf is still silent...",
    "empty.subtitle": "Let a story enter.",
    "journal.placeholder": "Write down the thoughts blooming in your mind...",
    "journal.time": "Time of Silence:",
    "journal.save": "Capture Reflection",
    "journal.saving": "Saving…",
    "journal.pending": "Waiting for confirmation. Drafts only last for this session.",
    "journal.saved": "Reflection saved.",
    "journal.failed": "Save failed. Your draft is still here. Try again.",
    "journal.retry": "Retry",
    "journal.previousFailed": "The submitted version failed to save. Only the current draft remains, and it is unsaved.",
    "journal.saveCurrent": "Save current draft",
    "journal.previousSaved": "The submitted version was saved. Saving again creates a new reflection, even if the text is identical.",
    "journal.saveNew": "Save as new reflection",
    "journal.invalidPage": "Enter a whole page number starting at 1.",
    "journal.loadError": "Could not load reflections. Reopen the journal to retry.",
    "error.delete": "Could not delete. Try again.",
    "error.share": "Could not share. Try again.",
    "error.books": "Could not load books. Reload to try again.",
    "error.bookSave": "Could not save book. Try again.",
    "error.login": "Could not sign in. Try again.",
    "journal.close": "Close journal",
    "journal.page": "Page (optional)",
    "journal.history": "Past Strokes",
    "journal.empty": "This page is still waiting for the echo of your thoughts.",
    "modal.add.title": "New Volume Ritual",
    "modal.edit.title": "Volume Refinement",
    "modal.book.title": "Title / Name of Work",
    "modal.book.title.placeholder": "A resonant title...",
    "modal.book.author": "The Poet",
    "modal.book.author.placeholder": "Author...",
    "modal.book.genre": "Flow / Genre",
    "modal.book.genre.placeholder": "Literature...",
    "modal.book.cover": "Book Cover (URL)",
    "modal.book.status": "Status",
    "modal.book.rating": "Rating",
    "modal.button.cancel": "Cancel",
    "modal.button.save": "Save to Shelf",
    "modal.button.update": "Refine",
    "footer": "— Curated in Silence —",
    "auth.logout": "Sign out",
    "confirm.delete": "Should this collection really leave?",
    "confirm.update": "Are you sure you want to save these changes?",
    "confirm.yes_delete": "Yes, delete",
    "confirm.yes_update": "Yes, save",
    "confirm.cancel": "Cancel",
    "analytics.collection": "Collection",
    "analytics.reading": "Journey",
    "analytics.finished": "Accomplished",
    "toast.shared": "Echo of thought copied.",
    "affirmations": [
      "A book is a pocket full of dreams.",
      "Reading gives us someplace to go when we have to stay where we are.",
      "A library is a place where history comes to rest.",
      "Words have the power to heal a weary soul.",
      "Between two covers, there is a world waiting to be discovered.",
      "Reading is meditation without the need to close your eyes.",
      "Every book is a quiet new adventure."
    ]
  }
};

type Language = 'id' | 'en';

export default function App() {
  const [session, setSession] = useState<{ user: User | null; id: number }>();
  const [theme, setTheme] = useState<Theme>('sepia');
  const [lang, setLang] = useState<Language>('id');

  useEffect(() => onAuthStateChanged(auth, user => {
    setSession(previous => previous && previous.user?.uid === user?.uid
      ? previous
      : { user, id: (previous?.id ?? 0) + 1 });
  }), []);

  if (!session) {
    return <div className={`min-h-screen flex items-center justify-center theme-${theme}`}>{translations[lang]['login.loading']}</div>;
  }
  // Remount all private state together, even when the same account signs in again.
  return (
    <React.Fragment key={session.id}>
      <Library user={session.user} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
    </React.Fragment>
  );
}

function Library({ user, theme, setTheme, lang, setLang }: {
  user: User | null;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  lang: Language;
  setLang: (language: Language) => void;
}) {
  const t = translations[lang];
  const [books, setBooks] = useState<IBook[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showAddBook, setShowAddBook] = useState(false);
  const [editingBook, setEditingBook] = useState<IBook | null>(null);
  const [journalBook, setJournalBook] = useState<IBook | null>(null);
  const [newBook, setNewBook] = useState<{title: string; author: string; genre: string; coverUrl: string; status: 'unread'|'reading'|'finished'; rating: number; totalPages?: number; currentPage?: number}>({ 
    title: '', author: '', genre: '', coverUrl: '', status: 'unread', rating: 0, totalPages: undefined, currentPage: undefined
  });
  const [drafts] = useState(() => new JournalDrafts());
  const deletingBooks = useRef(new Set<string>());
  const journalId = journalBook?.id;
  const draft = useSyncExternalStore(drafts.subscribe, () => drafts.get(journalId ?? ''));
  const saving = draft.status === 'saving';
  const saveLabel = {
    idle: t['journal.save'],
    invalidPage: t['journal.save'],
    saving: t['journal.saving'],
    saved: t['journal.save'],
    failed: t['journal.retry'],
    previousFailed: t['journal.saveCurrent'],
    previousSaved: t['journal.saveNew'],
  }[draft.status];
  const [historyError, setHistoryError] = useState(false);
  const [booksError, setBooksError] = useState(false);
  useEffect(() => () => drafts.clear(), [drafts]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };
  
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
  } | null>(null);
  
  const affirmation = useMemo(() => {
    const list = t.affirmations;
    return list[Math.floor(Math.random() * list.length)];
  }, [lang]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch {
      alert(t['error.login']);
    }
  };

  const handleLogout = () => {
    signOut(auth);
  };

  const stats = useMemo(() => {
    return {
      total: books.length,
      reading: books.filter(b => b.status === 'reading').length,
      finished: books.filter(b => b.status === 'finished').length,
    };
  }, [books]);

  const filteredBooksList = useMemo(() => {
    return books.filter(b => filterStatus === 'all' || b.status === filterStatus);
  }, [books, filterStatus]);

  useEffect(() => {
    document.body.className = `theme-${theme}`;

    const colors: Record<Theme, string> = {
      light: '#292524',
      dark: '#e2e8f0',
      sepia: '#433422'
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${colors[theme]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path></svg>`;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (link) {
      link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    }
  }, [theme]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const q = query(collection(db, 'books'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, snapshot => {
      if (!active) return;
      const booksData = snapshot.docs.map(item => ({ ...item.data(), id: item.id } as IBook));
      booksData.sort((a, b) => b.addedAt - a.addedAt);
      setBooks(booksData);

      for (const change of snapshot.docChanges()) {
        // Local deletes are optimistic. Only discard their drafts after deleteDoc resolves.
        if (change.type === 'removed' && !deletingBooks.current.has(change.doc.id)) {
          drafts.remove(change.doc.id);
        }
      }
      setJournalBook(previous => {
        if (!previous) return null;
        const updated = booksData.find(book => book.id === previous.id);
        return updated ? { ...updated, reflections: previous.reflections } : null;
      });
    }, () => {
      if (active) setBooksError(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, drafts]);

  useEffect(() => {
    setHistoryError(false);
    if (!journalId || !user) return;
    let active = true;
    const unsubscribe = onSnapshot(
      query(collection(db, 'books', journalId, 'reflections'), orderBy('timestamp', 'asc')),
      { includeMetadataChanges: true },
      snapshot => {
        if (!active) return;
        // Firestore emits local writes before acknowledgement. Show confirmed entries only.
        const reflections = snapshot.docs
          .filter(item => !item.metadata.hasPendingWrites)
          .map(item => ({ ...item.data(), id: item.id } as IReflection));
        setJournalBook(previous => previous?.id === journalId ? { ...previous, reflections } : previous);
      },
      () => { if (active) setHistoryError(true); }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [journalId, user]);

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBook.title || !user) return;
    const { totalPages, currentPage } = newBook;
    if ((totalPages !== undefined && (!Number.isSafeInteger(totalPages) || totalPages < 1)) ||
        (currentPage !== undefined && (!Number.isSafeInteger(currentPage) || currentPage < 0 ||
          (totalPages !== undefined && currentPage > totalPages)))) {
      alert(lang === 'id' ? 'Periksa kembali jumlah dan progres halaman.' : 'Check the total and current page.');
      return;
    }
    
    const performSave = async () => {
      try {
        const bookDataToSave: BookFields = {
          title: newBook.title,
          author: newBook.author || 'Anonim',
          status: newBook.status,
        };
        
        if (newBook.genre) bookDataToSave.genre = newBook.genre;
        if (newBook.coverUrl) bookDataToSave.coverUrl = newBook.coverUrl;
        if (newBook.rating && newBook.rating > 0) bookDataToSave.rating = newBook.rating;
        
        if (totalPages !== undefined) bookDataToSave.totalPages = totalPages;
        if (currentPage !== undefined) bookDataToSave.currentPage = currentPage;
        
        if (editingBook) {
          const changes = bookChanges(editingBook, bookDataToSave);
          if (Object.keys(changes).length) await updateDoc(doc(db, 'books', editingBook.id), changes);
        } else {
          await addDoc(collection(db, 'books'), {
            ...bookDataToSave,
            userId: user.uid,
            addedAt: Date.now(),
          });
        }
        
        setNewBook({ title: '', author: '', genre: '', coverUrl: '', status: 'unread', rating: 0, totalPages: undefined, currentPage: undefined });
        setShowAddBook(false);
        setEditingBook(null);
      } catch {
        showToast(t['error.bookSave']);
      }
    };

    if (editingBook) {
      setConfirmModal({
        isOpen: true,
        message: t["confirm.update"],
        onConfirm: () => {
          setConfirmModal(null);
          performSave();
        },
        confirmText: t["confirm.yes_update"],
        cancelText: t["confirm.cancel"]
      });
    } else {
      performSave();
    }
  };

  const handleAddReflection = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!journalId || !user || auth.currentUser?.uid !== user.uid) return;
    void drafts.save(journalId, (id, payload) =>
      addDoc(collection(db, 'books', id, 'reflections'), payload)
    );
  };

  const handleDeleteReflection = async (refId: string) => {
    if (!journalBook) return;
    
    setConfirmModal({
      isOpen: true,
      message: t["confirm.delete"],
      isDestructive: true,
      confirmText: t["confirm.yes_delete"],
      cancelText: t["confirm.cancel"],
      onConfirm: async () => {
        setConfirmModal(null);
        try {
          await deleteDoc(doc(db, `books/${journalBook.id}/reflections`, refId));
        } catch {
          showToast(t['error.delete']);
        }
      }
    });
  };

  const handleShareReflection = async (ref: IReflection) => {
    if (!journalBook) return;
    const text = `"${ref.content}"\n\n— thoughts on ${journalBook.title} by ${journalBook.author}${ref.pageNumber ? ` (${lang === 'id' ? 'hal.' : 'pg.'} ${ref.pageNumber})` : ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: journalBook.title, text });
      } else {
        await navigator.clipboard.writeText(text);
        showToast(t["toast.shared"]);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) showToast(t['error.share']);
    }
  };

  const handleDeleteBook = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      message: t["confirm.delete"],
      isDestructive: true,
      confirmText: t["confirm.yes_delete"],
      cancelText: t["confirm.cancel"],
      onConfirm: async () => {
        setConfirmModal(null);
        deletingBooks.current.add(id);
        try {
          await deleteDoc(doc(db, 'books', id));
          drafts.remove(id);
        } catch {
          showToast(t['error.delete']);
        } finally {
          deletingBooks.current.delete(id);
        }
      }
    });
  };

  const themesData: { id: Theme; icon: any; label: string; textKey: keyof typeof translations['id'] }[] = [
    { id: 'light', icon: Sun, label: 'Kapas Lembut', textKey: 'theme.light' },
    { id: 'sepia', icon: Coffee, label: 'Kertas Tua', textKey: 'theme.sepia' },
    { id: 'dark', icon: Moon, label: 'Malam Indigo', textKey: 'theme.dark' },
  ];

  if (!user) {
    return (
      <AnimatePresence mode="wait">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className={`min-h-screen flex items-center justify-center p-6 theme-${theme} relative`}
        >
          <div className="absolute top-8 right-8 flex items-center gap-2 p-1.5 rounded-full border border-current opacity-40 hover:opacity-80 transition-opacity text-xs font-bold uppercase overflow-hidden">
            <button onClick={() => setLang('id')} className={`px-2 py-1 rounded-full transition-colors ${lang === 'id' ? 'bg-text-sanc text-bg-sanc' : ''}`}>ID</button>
            <button onClick={() => setLang('en')} className={`px-2 py-1 rounded-full transition-colors ${lang === 'en' ? 'bg-text-sanc text-bg-sanc' : ''}`}>EN</button>
          </div>
          <div className="max-w-4xl w-full flex flex-col md:flex-row gap-16 items-center md:items-start text-center md:text-left">
            <div className="flex-1 space-y-12">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <BookOpen className="w-12 h-12 mb-6 opacity-20 mx-auto md:mx-0" />
                <h1 className="font-serif text-5xl italic font-medium mb-4 tracking-tight">Nook & Note</h1>
                <p className="font-serif italic opacity-40 text-lg">{t["login.welcome"]}</p>
              </motion.div>

              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="space-y-6"
              >
                <button 
                  onClick={handleLogin}
                  className="group flex flex-col items-center md:items-start gap-3 px-10 py-4 opacity-40 hover:opacity-100 transition-all border border-transparent hover:border-current/10 rounded-[2rem] mx-auto md:mx-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-sans text-[10px] font-bold uppercase tracking-[0.4em]">{t["login.button"]}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
                  </div>
                </button>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="flex justify-center md:justify-start gap-4 pt-4"
              >
                {themesData.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={`p-2 rounded-full border border-current/10 ${theme === t.id ? 'bg-current opacity-100' : 'opacity-20 hover:opacity-40'}`}
                  >
                    <div className={theme === t.id ? 'mix-blend-difference text-bg-sanc' : ''}>
                      <t.icon className="w-3 h-3" />
                    </div>
                  </button>
                ))}
              </motion.div>
            </div>

            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 }}
              className="flex-[1.2] space-y-10 border-t md:border-t-0 md:border-l border-current/10 pt-16 md:pt-0 md:pl-16 relative w-full"
            >
              <div className="space-y-4 text-left">
                <h2 className="font-serif text-2xl italic font-medium">{t["login.about.title"]}</h2>
                <p className="text-sm opacity-60 leading-relaxed font-serif">
                  {t["login.about.desc"]}
                </p>
              </div>

              <div className="space-y-8 text-left">
                {[
                  { title: t["login.feature.1"], desc: t["login.feature.1.desc"], icon: <Book className="w-5 h-5 opacity-40 mt-1" /> },
                  { title: t["login.feature.2"], desc: t["login.feature.2.desc"], icon: <PenTool className="w-5 h-5 opacity-40 mt-1" /> },
                  { title: t["login.feature.3"], desc: t["login.feature.3.desc"], icon: <Quote className="w-5 h-5 opacity-40 mt-1" /> }
                ].map((feat, idx) => (
                  <div key={idx} className="flex gap-5 items-start">
                    <div>{feat.icon}</div>
                    <div className="flex-1">
                      <h3 className="font-bold text-sm tracking-wide mb-1 uppercase opacity-80">{feat.title}</h3>
                      <p className="text-xs opacity-50 leading-relaxed font-serif">{feat.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence mode="popLayout">
      <motion.div 
        key={theme}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        className={`min-h-screen flex flex-col font-sans theme-${theme}`}
      >
        {/* Soft Header */}
      <header className="px-6 py-10 md:px-16 md:py-16 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <BookOpen className="w-8 h-8 opacity-40 shrink-0" />
            <h1 className="text-3xl md:text-4xl font-serif italic font-medium tracking-tight">Nook & Note</h1>
          </div>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-base md:text-lg font-serif italic opacity-40 max-w-md leading-relaxed"
          >
            "{affirmation}"
          </motion.p>
        </div>

        <div className="flex flex-col items-start md:items-end gap-6 w-full md:w-auto">
          <div className="flex items-center justify-between md:justify-end w-full gap-4">
            <p className="text-[10px] uppercase tracking-[0.2em] opacity-40 font-bold truncate max-w-[150px] md:max-w-none">{user.displayName || user.email}</p>
            <button onClick={handleLogout} className="p-2 opacity-30 hover:opacity-100 transition-opacity" title={t["auth.logout"]}>
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-full border border-current opacity-20 text-xs font-bold uppercase overflow-hidden shrink-0">
              <button onClick={() => setLang('id')} className={`px-2 py-1 rounded-full transition-colors ${lang === 'id' ? 'bg-text-sanc text-bg-sanc' : ''}`}>ID</button>
              <button onClick={() => setLang('en')} className={`px-2 py-1 rounded-full transition-colors ${lang === 'en' ? 'bg-text-sanc text-bg-sanc' : ''}`}>EN</button>
            </div>
            <div className="flex items-center gap-1.5 p-1.5 rounded-full border border-current opacity-20 shrink-0">
              {themesData.map((themeData) => (
                <button
                  key={themeData.id}
                  onClick={() => setTheme(themeData.id)}
                  title={t[themeData.textKey]}
                  className={`p-1.5 md:p-2 rounded-full transition-all ${
                    theme === themeData.id ? 'bg-current shadow-sm scale-110' : 'hover:scale-110'
                  }`}
                >
                  <div className={theme === themeData.id ? 'mix-blend-difference' : ''}>
                    <themeData.icon className="w-3 h-3 md:w-4 md:h-4" />
                  </div>
                </button>
              ))}
            </div>
            <button 
              onClick={() => {
                setEditingBook(null);
                setNewBook({ title: '', author: '', genre: '', coverUrl: '', status: 'unread', rating: 0 });
                setShowAddBook(true);
              }}
              className="px-6 md:px-8 py-3 md:py-4 bg-accent-sanc text-bg-sanc rounded-full hover:shadow-2xl transition-all flex items-center gap-3 group ml-auto md:ml-0"
            >
              <Plus className="w-4 h-4 md:w-5 md:h-5 group-hover:rotate-90 transition-transform" />
              <span className="font-medium text-sm md:text-base">{t["header.ritual"]}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Bookshelf */}
      <main className="flex-1 px-6 md:px-16 pb-24">
        
        {books.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-7xl mx-auto mb-16 grid grid-cols-3 gap-4 md:flex items-center justify-start border-b border-current/10 pb-8"
          >
            <div className="text-center md:text-left md:pr-12 md:border-r border-current/10">
              <p className="font-serif text-3xl italic">{stats.total}</p>
              <p className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-40 mt-1">{t["analytics.collection"]}</p>
            </div>
            <div className="text-center md:text-left md:px-12 md:border-r border-current/10">
              <p className="font-serif text-3xl italic">{stats.reading}</p>
              <p className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-40 mt-1">{t["analytics.reading"]}</p>
            </div>
            <div className="text-center md:text-left md:px-12">
              <p className="font-serif text-3xl italic">{stats.finished}</p>
              <p className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-40 mt-1">{t["analytics.finished"]}</p>
            </div>
          </motion.div>
        )}

        {books.length > 0 && (
          <div className="max-w-7xl mx-auto mb-10 flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {['all', 'unread', 'reading', 'finished'].map(status => (
              <button 
                key={status} 
                onClick={() => setFilterStatus(status)}
                className={`px-5 py-2 rounded-full border transition-all text-xs font-bold uppercase tracking-widest ${
                  filterStatus === status 
                    ? 'bg-text-sanc text-bg-sanc border-text-sanc opacity-100' 
                    : 'border-current/20 hover:border-current/50 opacity-50 hover:opacity-100'
                }`}
              >
                {status === 'all' ? t["filter.all"] : status === 'unread' ? t["filter.unread"] : status === 'reading' ? t["filter.reading"] : t["filter.finished"]}
              </button>
            ))}
          </div>
        )}

        {booksError && <p role="alert">{t['error.books']}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-12 max-w-7xl mx-auto">
          {filteredBooksList.map((book, idx) => (
            <motion.div
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              key={book.id}
              className="group cursor-pointer aspect-[3/4.5] relative rounded-[2rem] p-8 flex flex-col border border-current/10 hover:border-current/30 transition-all hover:shadow-2xl hover:-translate-y-2 overflow-hidden bg-cover bg-center"
              onClick={() => setJournalBook(book)}
              style={{
                backgroundImage: book.coverUrl ? `linear-gradient(to bottom, rgba(0,0,0,0.6), rgba(0,0,0,0.8)), url(${book.coverUrl})` : 'none',
                color: book.coverUrl ? '#E5E5E5' : 'inherit',
                borderColor: book.coverUrl ? 'rgba(255,255,255,0.1)' : ''
              }}
            >
              <div className="absolute top-0 left-0 w-2 h-full bg-current/5" />
              
              <div className="flex-1 relative z-10">
                <div className="flex justify-between items-start mb-3">
                  <span className={`text-[10px] uppercase tracking-widest font-bold px-3 py-1 rounded-full ${book.coverUrl ? 'bg-white/10 text-white' : 'bg-current/5'} opacity-80 backdrop-blur-sm`}>
                    {book.genre || t["book.genre.default"]}
                  </span>
                  
                  {book.rating ? (
                    <div className="flex gap-0.5">
                      {Array.from({ length: book.rating }).map((_, i) => (
                        <Heart key={i} className={`w-3 h-3 fill-current ${book.coverUrl ? 'text-white' : ''}`} />
                      ))}
                    </div>
                  ) : null}
                </div>
                
                <h3 className={`font-serif text-3xl leading-snug group-hover:italic transition-all duration-500 mb-2 mt-4`}>{book.title}</h3>
                <p className={`opacity-70 text-sm font-medium italic`}>{book.author}</p>
                
                {book.status === 'reading' && book.totalPages && book.currentPage !== undefined && (
                  <div className="mt-6 flex flex-col gap-2">
                    <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-widest opacity-50">
                      <span>Progress</span>
                      <span>{Math.round((book.currentPage / book.totalPages) * 100)}%</span>
                    </div>
                    <div className="h-1 w-full bg-current/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-current transition-all duration-1000" 
                        style={{ width: `${Math.min(100, (book.currentPage / book.totalPages) * 100)}%` }}
                        />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between mt-auto pt-6 border-t relative z-10" style={{ borderColor: book.coverUrl ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }}>
                <div className="flex gap-2">
                  <button 
                    onClick={(e) => { e.stopPropagation(); setJournalBook(book); }}
                    title={t["book.tooltip.journal"]}
                    className={`p-3 rounded-full transition-colors ${book.coverUrl ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-current/5 hover:bg-current/10'}`}
                  >
                    <PenTool className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingBook(book);
                      setNewBook({ 
                        title: book.title, 
                        author: book.author, 
                        genre: book.genre ?? '',
                        coverUrl: book.coverUrl || '',
                        status: book.status || 'unread',
                        rating: book.rating ?? 0,
                        totalPages: book.totalPages,
                        currentPage: book.currentPage
                      });
                      setShowAddBook(true);
                    }}
                    title={t["book.tooltip.edit"]}
                    className={`p-3 rounded-full transition-colors ${book.coverUrl ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-current/5 hover:bg-current/10'}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDeleteBook(book.id); }}
                  title={t["book.tooltip.delete"]}
                  className={`p-3 transition-colors opacity-50 hover:opacity-100 ${book.coverUrl ? 'hover:text-red-400 text-white' : 'hover:text-red-500'}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}

          {books.length === 0 && (
            <div className="col-span-full py-40 text-center opacity-20 flex flex-col items-center">
              <Book className="w-20 h-20 mb-8 stroke-1" />
              <p className="text-2xl font-serif italic mb-2 tracking-wide">{t["empty.title"]}</p>
              <p className="text-sm uppercase tracking-widest">{t["empty.subtitle"]}</p>
            </div>
          )}
        </div>
      </main>

      {/* Journaling Overlay */}
      <AnimatePresence>
        {journalBook && (
          <motion.div
            key={journalBook.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 z-[200] flex items-center justify-center p-6 md:p-12 theme-${theme}`}
          >
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setJournalBook(null)}
              className="absolute inset-0 bg-stone-950/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.95, y: 40, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 40, opacity: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 150 }}
              className="w-full max-w-4xl h-full max-h-[90vh] bg-bg-sanc rounded-[2rem] md:rounded-[3rem] shadow-3xl relative z-10 overflow-hidden flex flex-col border border-border-sanc"
            >
              <div className="p-6 md:p-14 border-b border-current/5 flex flex-col md:flex-row justify-between items-start bg-current/[0.02] gap-6 md:gap-8">
                <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-8 w-full mr-4">
                  {journalBook.coverUrl ? (
                    <img src={journalBook.coverUrl} className="w-32 md:w-40 rounded-xl object-cover shadow-2xl aspect-[2/3] shrink-0" alt="Cover" />
                  ) : (
                    <div className="w-32 md:w-40 rounded-xl bg-current/5 flex items-center justify-center aspect-[2/3] shrink-0 shadow-inner border border-current/10">
                      <Book className="w-8 h-8 opacity-20" />
                    </div>
                  )}
                  <div className="flex-1 w-full text-center md:text-left">
                    <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-4">
                      {journalBook.genre && (
                        <span className="text-[10px] uppercase tracking-widest font-bold px-3 py-1 bg-current/5 rounded-full">
                          {journalBook.genre}
                        </span>
                      )}
                      
                      {journalBook.status === 'reading' && (
                        <span className="text-[10px] uppercase tracking-widest font-bold px-3 py-1 bg-current/5 rounded-full">
                          {t["filter.reading"]}
                        </span>
                      )}

                      {journalBook.rating ? (
                        <div className="flex items-center gap-0.5 ml-2">
                          {Array.from({ length: journalBook.rating }).map((_, i) => (
                            <Heart key={i} className={`w-3 h-3 fill-current`} />
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <h3 className="font-serif text-3xl md:text-5xl font-medium tracking-tight mb-2 leading-tight">{journalBook.title}</h3>
                    <p className="text-sm md:text-base opacity-60 italic mb-6 font-medium">{journalBook.author}</p>
                    
                    {journalBook.status === 'reading' && journalBook.totalPages && journalBook.currentPage !== undefined && (
                      <div className="mt-4 flex flex-col gap-2 max-w-sm mx-auto md:mx-0">
                        <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-widest opacity-50">
                          <span>Progress</span>
                          <span>{Math.round((journalBook.currentPage / journalBook.totalPages) * 100)}%</span>
                        </div>
                        <div className="h-2 w-full bg-current/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-current transition-all duration-1000" 
                            style={{ width: `${Math.min(100, (journalBook.currentPage / journalBook.totalPages) * 100)}%` }}
                          />
                        </div>
                        <p className="text-[10px] opacity-40 text-right uppercase tracking-[0.2em] mt-1">{journalBook.currentPage} / {journalBook.totalPages} {lang === 'id' ? 'hal' : 'pgs'}</p>
                      </div>
                    )}
                  </div>
                </div>
                <button 
                  aria-label={t['journal.close']}
                  onClick={() => setJournalBook(null)}
                  className="absolute right-6 top-6 p-3 md:p-4 hover:bg-current/10 bg-current/5 rounded-full transition-all group shrink-0"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6 opacity-30 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 md:p-20 space-y-12 md:space-y-16 scrollbar-hide">
                <form key={journalBook.id} onSubmit={handleAddReflection} className="space-y-6 md:space-y-8">
                  <textarea 
                    value={draft.content}
                    onChange={e => drafts.edit(journalBook.id, { content: e.target.value })}
                    placeholder={t["journal.placeholder"]}
                    className="w-full h-32 md:h-48 bg-transparent border-none outline-none resize-none font-serif text-2xl md:text-4xl leading-relaxed placeholder:opacity-5 placeholder:italic focus:placeholder:opacity-0 transition-all"
                  />
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center pt-6 md:pt-8 border-t border-current/5 gap-6">
                    <div className="flex items-center gap-4 flex-wrap">
                      <span className="text-[10px] uppercase tracking-[0.3em] opacity-20 font-bold">
                        {t["journal.time"]} {new Date().toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'short' })}
                      </span>
                      {(journalBook.status === 'reading' || draft.page !== '') && (
                        <input
                          type="number"
                          placeholder={lang === 'id' ? "Hal (Opt)" : "Pg (Opt)"}
                          name="pageNumber"
                          aria-label={t['journal.page']}
                          value={draft.page}
                          onChange={e => drafts.edit(journalBook.id, { page: e.target.value })}
                          min="1"
                          step="1"
                          className="bg-current/5 border border-transparent rounded-lg px-3 py-1.5 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-xs w-24 placeholder:opacity-40"
                        />
                      )}
                    </div>
                    <button 
                      type="submit"
                      disabled={saving || !draft.content.trim()}
                      className="disabled:opacity-50 disabled:cursor-not-allowed px-12 py-5 bg-accent-sanc text-bg-sanc rounded-full font-bold shadow-xl hover:-translate-y-1 active:scale-95 transition-all text-sm tracking-wide"
                    >
                      {saveLabel}
                    </button>
                  </div>
                  <p role="status" className="text-sm font-serif italic empty:hidden">
                    {saving && t['journal.pending']}
                    {draft.status === 'saved' && t['journal.saved']}
                    {draft.status === 'failed' && t['journal.failed']}
                    {draft.status === 'previousFailed' && t['journal.previousFailed']}
                    {draft.status === 'previousSaved' && t['journal.previousSaved']}
                    {draft.status === 'invalidPage' && t['journal.invalidPage']}
                  </p>
                </form>

                <div className="space-y-12">
                  <h4 className="text-[10px] uppercase tracking-[0.4em] opacity-20 font-bold border-b border-current/5 pb-6">{t["journal.history"]}</h4>
                  
                  <div className="space-y-12">
                    {(journalBook.reflections || []).slice().reverse().map((ref, idx) => (
                      <motion.div 
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        key={ref.id} 
                        className="relative pl-14 group"
                      >
                        <div className="absolute left-0 top-2 w-1 h-full bg-current/[0.03] group-hover:bg-current/10 rounded-full transition-colors" />
                        <div className="absolute left-[-2px] top-2 w-2 h-2 rounded-full bg-current/20" />
                        <p className="text-3xl font-serif italic leading-relaxed opacity-80">{ref.content}</p>
                        <div className="flex flex-wrap items-center gap-4 mt-8">
                          {ref.pageNumber && (
                            <span className="text-[10px] uppercase font-bold tracking-[0.2em] px-2 py-1 bg-current/5 rounded-md">
                              {lang === 'id' ? 'Hal' : 'Pg'} {ref.pageNumber}
                            </span>
                          )}
                          <p className="text-[10px] opacity-30 uppercase tracking-[0.2em]">
                            {new Date(ref.timestamp).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })} • {new Date(ref.timestamp).toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => handleShareReflection(ref)}
                              className="p-1.5 hover:bg-current/10 rounded-full opacity-0 group-hover:opacity-100 transition-all text-current/40"
                              title="Share"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => ref.id && handleDeleteReflection(ref.id)}
                              className="p-1.5 hover:bg-red-500/10 hover:text-red-600 rounded-full opacity-0 group-hover:opacity-100 transition-all text-current/40"
                              title={t["confirm.delete"]}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    
                    {historyError && <p role="alert">{t['journal.loadError']}</p>}
                    {!historyError && journalBook.reflections?.length === 0 && (
                      <div className="text-center py-20 opacity-10 italic font-serif text-2xl">
                        {t["journal.empty"]}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit/Add Modal */}
      <AnimatePresence>
        {showAddBook && (
          <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 theme-${theme}`}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddBook(false)}
              className="absolute inset-0 bg-stone-950/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 30, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="bg-bg-sanc w-full max-w-lg rounded-[2rem] md:rounded-[3rem] p-6 md:p-14 shadow-3xl relative z-10 border border-border-sanc overflow-y-auto max-h-[90vh]"
            >
              {/* Subtle background decoration */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent-sanc/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />

              <motion.h3 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
                className="font-serif text-4xl mb-12 italic tracking-tight"
              >
                {editingBook ? t["modal.edit.title"] : t["modal.add.title"]}
              </motion.h3>

              <form onSubmit={handleSaveBook} className="space-y-10 relative">
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="space-y-3"
                >
                  <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.title"]}</label>
                  <input 
                    autoFocus
                    required
                    value={newBook.title}
                    onChange={e => setNewBook({...newBook, title: e.target.value})}
                    type="text" 
                    placeholder={t["modal.book.title.placeholder"]}
                    className="w-full bg-current/5 border border-transparent rounded-2xl px-7 py-5 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-serif text-2xl placeholder:opacity-10 placeholder:italic"
                  />
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="space-y-3"
                  >
                    <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.author"]}</label>
                    <input 
                      value={newBook.author}
                      onChange={e => setNewBook({...newBook, author: e.target.value})}
                      type="text" 
                      placeholder={t["modal.book.author.placeholder"]}
                      className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-lg placeholder:opacity-10"
                    />
                  </motion.div>

                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="space-y-3"
                  >
                    <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.genre"]}</label>
                    <input 
                      value={newBook.genre}
                      onChange={e => setNewBook({...newBook, genre: e.target.value})}
                      type="text"
                      placeholder={t["modal.book.genre.placeholder"]}
                      className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-lg placeholder:opacity-10"
                    />
                  </motion.div>
                </div>
                
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45 }}
                  className="space-y-3"
                >
                  <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.cover"]}</label>
                  <input 
                    value={newBook.coverUrl}
                    onChange={e => setNewBook({...newBook, coverUrl: e.target.value})}
                    type="url"
                    placeholder="https://..."
                    className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-sm placeholder:opacity-10"
                  />
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.46 }}
                    className="space-y-3"
                  >
                    <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.status"]}</label>
                    <select
                      value={newBook.status}
                      onChange={e => setNewBook({...newBook, status: e.target.value as any})}
                      className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-lg outline-none appearance-none cursor-pointer"
                    >
                      <option value="unread" className="bg-bg-sanc">{t["filter.unread"]}</option>
                      <option value="reading" className="bg-bg-sanc">{t["filter.reading"]}</option>
                      <option value="finished" className="bg-bg-sanc">{t["filter.finished"]}</option>
                    </select>
                  </motion.div>

                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.47 }}
                    className="space-y-3"
                  >
                    <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">{t["modal.book.rating"]}</label>
                    <div className="flex gap-2 items-center bg-current/5 rounded-2xl px-6 py-4">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewBook({...newBook, rating: star === newBook.rating ? 0 : star})}
                          className={`p-1 transition-transform hover:scale-110 ${newBook.rating >= star ? 'text-accent-sanc' : 'opacity-20'}`}
                        >
                          <Heart className={newBook.rating >= star ? 'fill-current' : ''} />
                        </button>
                      ))}
                    </div>
                  </motion.div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.48 }}
                    className="space-y-3"
                  >
                    <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">Total Pages / Total Halaman (Opt)</label>
                    <input 
                      value={newBook.totalPages ?? ''}
                      onChange={e => setNewBook({...newBook, totalPages: e.target.value ? Number(e.target.value) : undefined})}
                      type="number"
                      min="1"
                      step="1"
                      placeholder="e.g. 300"
                      className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-lg placeholder:opacity-10"
                    />
                  </motion.div>
                  
                  {(newBook.status === 'reading' || newBook.currentPage !== undefined) && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.49 }}
                      className="space-y-3"
                    >
                      <label className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-30 ml-2">Current Page / Halaman Saat Ini</label>
                      <input 
                        value={newBook.currentPage ?? ''}
                        onChange={e => setNewBook({...newBook, currentPage: e.target.value ? Number(e.target.value) : undefined})}
                        type="number"
                        min="0"
                        step="1"
                        max={newBook.totalPages}
                        placeholder="e.g. 45"
                        className="w-full bg-current/5 border border-transparent rounded-2xl px-6 py-4 focus:outline-none focus:border-current/20 focus:bg-transparent transition-all font-sans text-lg placeholder:opacity-10"
                      />
                    </motion.div>
                  )}
                </div>

                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="flex gap-6 pt-6"
                >
                  <button 
                    type="button"
                    onClick={() => setShowAddBook(false)}
                    className="flex-1 py-5 rounded-2xl font-bold opacity-30 hover:opacity-100 transition-opacity uppercase text-[10px] tracking-widest"
                  >
                    {t["modal.button.cancel"]}
                  </button>
                  <button 
                    type="submit" 
                    className="flex-[2] py-5 bg-accent-sanc text-bg-sanc rounded-2xl font-bold hover:shadow-2xl hover:-translate-y-1 active:scale-95 transition-all text-sm tracking-wide"
                  >
                    {editingBook ? t["modal.button.update"] : t["modal.button.save"]}
                  </button>
                </motion.div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Modal */}
      <AnimatePresence>
        {confirmModal && confirmModal.isOpen && (
          <div className={`fixed inset-0 z-[300] flex items-center justify-center p-6 theme-${theme}`}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-bg-sanc/90 backdrop-blur-xl"
              onClick={() => setConfirmModal(null)}
            />
            <motion.div 
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="bg-bg-sanc w-full max-w-sm rounded-[2rem] p-8 shadow-3xl relative z-10 border border-border-sanc"
            >
              <div className="text-center space-y-6">
                {confirmModal.title && <h3 className="font-serif text-2xl font-medium">{confirmModal.title}</h3>}
                <p className="text-base font-serif italic text-current/70">{confirmModal.message}</p>
                
                <div className="flex gap-4 pt-4">
                  <button 
                    onClick={() => setConfirmModal(null)}
                    className="flex-1 py-4 rounded-xl font-bold opacity-50 hover:opacity-100 transition-opacity uppercase text-[10px] tracking-widest bg-current/5 hover:bg-current/10"
                  >
                    {confirmModal.cancelText || t["confirm.cancel"]}
                  </button>
                  <button 
                    onClick={confirmModal.onConfirm}
                    className={`flex-1 py-4 text-bg-sanc rounded-xl font-bold hover:shadow-xl hover:-translate-y-0.5 active:scale-95 transition-all text-[10px] tracking-widest uppercase ${
                      confirmModal.isDestructive ? 'bg-red-800/90' : 'bg-accent-sanc'
                    }`}
                  >
                    {confirmModal.confirmText || 'Confirm'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-[400] flex items-center gap-3 px-6 py-3 rounded-full shadow-2xl bg-text-sanc text-bg-sanc font-medium text-sm`}
          >
            {toastMessage === t['toast.shared'] && <Check className="w-4 h-4" />}
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="py-16 text-center opacity-20 text-[10px] tracking-[0.6em] uppercase font-light">
        {t["footer"]}
      </footer>
      </motion.div>
    </AnimatePresence>
  );
}

