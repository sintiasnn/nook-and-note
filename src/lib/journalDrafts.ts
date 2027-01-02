export type ReflectionWrite = {
  content: string;
  timestamp: number;
  pageNumber?: number;
};

type Draft = {
  content: string;
  page: string;
  request?: symbol;
  status: 'idle' | 'saving' | 'saved' | 'failed' | 'invalidPage' | 'previousFailed' | 'previousSaved';
};

const empty: Draft = { content: '', page: '', status: 'idle' };

// One instance per authenticated session. Each edit replaces the draft snapshot.
export class JournalDrafts {
  private entries = new Map<string, Draft>();
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  get(bookId: string): Readonly<Draft> {
    return this.entries.get(bookId) ?? empty;
  }

  private set(bookId: string, draft: Draft) {
    this.entries.set(bookId, draft);
    this.listeners.forEach(listener => listener());
  }

  edit(bookId: string, fields: Partial<Pick<Draft, 'content' | 'page'>>) {
    const current = this.get(bookId);
    this.set(bookId, {
      ...current, ...fields,
      status: current.status === 'saving' ? 'saving' : 'idle',
    });
  }

  remove(bookId: string) {
    if (this.entries.delete(bookId)) this.listeners.forEach(listener => listener());
  }

  clear() {
    this.entries.clear();
    this.listeners.forEach(listener => listener());
  }

  async save(bookId: string, write: (id: string, data: ReflectionWrite) => Promise<unknown>) {
    const current = this.get(bookId);
    if (current.status === 'saving' || !current.content.trim()) return;
    const data: ReflectionWrite = { content: current.content, timestamp: Date.now() };
    if (current.page !== '') {
      const page = Number(current.page);
      if (!Number.isSafeInteger(page) || page < 1) {
        this.set(bookId, { ...current, status: 'invalidPage' });
        return;
      }
      data.pageNumber = page;
    }

    // Lock synchronously, before React renders the disabled button.
    const submitted: Draft = { ...current, status: 'saving', request: Symbol() };
    this.set(bookId, submitted);
    let saved = false;
    try {
      await write(bookId, data);
      saved = true;
    } catch {
      // Keep private content and SDK diagnostics out of UI and logs.
    }

    const latest = this.entries.get(bookId);
    if (!latest || latest.request !== submitted.request) return;
    // Even an edit followed by a revert creates a new draft. Never clear it by value.
    if (latest !== submitted) {
      this.set(bookId, { ...latest, request: undefined, status: saved ? 'previousSaved' : 'previousFailed' });
    } else if (saved) {
      this.set(bookId, { ...empty, status: 'saved' });
    } else {
      this.set(bookId, { ...latest, request: undefined, status: 'failed' });
    }
  }
}
