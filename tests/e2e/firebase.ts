// Vite substitutes this module only in the Playwright server.
import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, disableNetwork, enableNetwork, getFirestore, type Firestore } from 'firebase/firestore';

declare const __TEST_PORT__: number;
declare const __TEST_PROJECT__: string;
type Reader = { uid: string; displayName: string };
export const auth = { currentUser: null as Reader | null };
export let db: Firestore;
const databases = new Map<string, Firestore>();
let notify: ((user: Reader | null) => void) | undefined;

function select(uid: string | null) {
  if (uid) {
    if (!databases.has(uid)) {
      const instance = getFirestore(initializeApp({ projectId: __TEST_PROJECT__ }, uid));
      connectFirestoreEmulator(instance, '127.0.0.1', __TEST_PORT__, { mockUserToken: { sub: uid } });
      databases.set(uid, instance);
    }
    db = databases.get(uid)!;
    sessionStorage.setItem('reader', uid);
  } else {
    sessionStorage.removeItem('reader');
  }
  auth.currentUser = uid ? { uid, displayName: uid } : null;
  notify?.(auth.currentUser);
}

select(sessionStorage.getItem('reader'));
export class GoogleAuthProvider {}
export function onAuthStateChanged(_: unknown, callback: typeof notify) {
  notify = callback;
  callback?.(auth.currentUser);
  return () => { notify = undefined; };
}
export const signInWithPopup = async () => select(sessionStorage.getItem('nextReader'));
export const signOut = async () => select(null);

declare global {
  interface Window { setTestNetwork: (online: boolean) => Promise<void> }
}
window.setTestNetwork = online => online ? enableNetwork(db) : disableNetwork(db);
