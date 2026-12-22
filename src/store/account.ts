import { useSyncExternalStore } from 'react';
import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import { adoptGame, getGame, isBusy, openSheet, resetLocalGarden, setChangeHook, toast } from './store';
import { SyncEngine, type SyncStatus } from './sync';

/**
 * Optional accounts (Supabase Auth: email link / code, or Google) and cloud sync of the garden.
 * Guests never load the Supabase library: it is fetched only when someone opens the account sheet,
 * comes back from a sign-in link, or already has a session on this device.
 */

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** False when the build has no Supabase settings: the app is guest-only and hides the account UI. */
export const accountsEnabled = Boolean(URL_ && KEY);

const AUTH_KEY = 'pocketGarden.auth';
const LINKED_KEY = 'pocketGarden.linkedUser';

export type Phase = 'guest' | 'loading' | 'signedIn';
export interface AccountState {
  phase: Phase;
  email: string | null;
  sync: SyncStatus;
  /** Email address a sign-in link/code was just sent to. */
  sentTo: string | null;
  error: string | null;
  working: boolean;
  /** Whether Google sign-in is turned on in Supabase. null = not known yet (or offline): the button stays hidden. */
  google: boolean | null;
}

let state: AccountState = { phase: 'guest', email: null, sync: 'idle', sentTo: null, error: null, working: false, google: null };
const listeners = new Set<() => void>();
function set(patch: Partial<AccountState>) { state = { ...state, ...patch }; listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export function useAccount() { return useSyncExternalStore(subscribe, () => state); }

let client: SupabaseClient | null = null;
let loading: Promise<SupabaseClient> | null = null;
let engine: SyncEngine | null = null;
let userId: string | null = null;

const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

function authParamsInUrl(): { code: boolean; error: string | null } {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const err = q.get('error_description') ?? h.get('error_description');
  return { code: q.has('code') || h.has('access_token'), error: err ? err.replace(/\+/g, ' ') : null };
}

function cleanUrl() {
  const u = new URL(location.href);
  ['code', 'error', 'error_code', 'error_description'].forEach((k) => u.searchParams.delete(k));
  history.replaceState(history.state, '', u.pathname + u.search);
}

function getClient(): Promise<SupabaseClient> {
  if (client) return Promise.resolve(client);
  if (!loading) {
    set({ phase: state.phase === 'signedIn' ? 'signedIn' : 'loading' });
    loading = import('@supabase/supabase-js').then(({ createClient }) => {
      const c = createClient(URL_!, KEY!, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: AUTH_KEY },
      });
      client = c;
      c.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
        // Supabase advises not to await other auth calls inside this callback.
        setTimeout(() => onSession(event, session), 0);
      });
      return c;
    });
    loading.catch(() => { loading = null; set({ phase: 'guest', error: 'Could not reach the sign-in service. Check your connection.' }); });
  }
  return loading;
}

function onSession(event: AuthChangeEvent, session: Session | null) {
  if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') cleanUrl();
  const user = session?.user ?? null;
  if (!user) {
    if (userId) endSync();
    set({ phase: 'guest', email: null, sync: 'idle' });
    return;
  }
  set({ phase: 'signedIn', email: user.email ?? null, sentTo: null, error: null });
  if (user.id !== userId) void startSync(user.id);
}

async function startSync(id: string) {
  endSync();
  userId = id;
  const c = await getClient();
  const { supabaseAdapter } = await import('./supabaseAdapter');
  const firstHere = ls.get(LINKED_KEY) !== id;
  engine = new SyncEngine(supabaseAdapter(c, id), id, {
    getLocal: getGame,
    adopt: (next, dropped) => {
      if (isBusy()) return false;
      adoptGame(next);
      if (dropped.length) toast(`Your garden holds 6 plants, so ${dropped.map((r) => r.name).join(', ')} couldn't be added.`);
      return true;
    },
    isLinked: (u) => ls.get(LINKED_KEY) === u,
    setLinked: (u) => ls.set(LINKED_KEY, u),
    onStatus: (sync) => set({ sync }),
    now: () => Date.now(),
  });
  setChangeHook(() => engine?.changed());
  await engine.pull();
  if (firstHere && state.sync === 'synced') toast('Signed in. Your garden is saved to your account.');
}

function endSync() {
  engine?.stop();
  engine = null;
  userId = null;
  setChangeHook(null);
}

/* ---------- app lifecycle ---------- */

/** Called once at start-up. Only loads Supabase when there is a session or a sign-in to finish. */
let started = false;
export function initAccount() {
  if (!accountsEnabled || started) return;
  started = true;
  const url = authParamsInUrl();
  if (url.error) {
    cleanUrl();
    set({ error: friendly(url.error) });
    setTimeout(() => openSheet({ kind: 'account' }), 0);
  }
  if (url.code || ls.get(AUTH_KEY)) void getClient();
  document.addEventListener('visibilitychange', () => {
    if (!engine) return;
    if (document.visibilityState === 'visible') void engine.pull();
    else void engine.flush();
  });
  window.addEventListener('online', () => { void engine?.pull(); });
}

/** Opening the account sheet warms up the client so the buttons respond at once. */
export function prepareAccount() {
  if (!accountsEnabled) return;
  void getClient();
  void checkProviders();
}

/**
 * Ask Supabase which sign-in methods are switched on (a public endpoint), so the Google button
 * only appears once Google is enabled in the dashboard. Otherwise tapping it shows a raw error page.
 */
let providersChecked = false;
async function checkProviders() {
  if (providersChecked) return;
  try {
    const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY! } });
    if (!res.ok) return;
    const body = (await res.json()) as { external?: Record<string, unknown> };
    providersChecked = true;
    set({ google: body.external?.google === true });
  } catch {
    /* offline: try again next time the sheet opens */
  }
}

/* ---------- actions (account sheet) ---------- */

function friendly(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('expired') || m.includes('invalid')) return 'That link or code has expired or was already used. Ask for a new one.';
  if (m.includes('rate') || m.includes('security purposes')) return 'Please wait a minute before asking for another email.';
  if (m.includes('fetch') || m.includes('network')) return 'Could not reach the sign-in service. Check your connection.';
  return msg;
}

async function act(fn: (c: SupabaseClient) => Promise<{ error: { message: string } | null }>, ok?: Partial<AccountState>) {
  set({ working: true, error: null });
  try {
    const c = await getClient();
    const { error } = await fn(c);
    set(error ? { working: false, error: friendly(error.message) } : { working: false, ...ok });
  } catch (e) {
    set({ working: false, error: friendly(e instanceof Error ? e.message : String(e)) });
  }
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export function sendEmailLink(email: string) {
  const to = email.trim();
  return act((c) => c.auth.signInWithOtp({ email: to, options: { emailRedirectTo: location.origin + '/' } }), { sentTo: to });
}

/** The 6-digit code from the same email: works inside an installed iPhone app, where links open in Safari. */
export function verifyEmailCode(code: string) {
  const email = state.sentTo; if (!email) return Promise.resolve();
  return act((c) => c.auth.verifyOtp({ email, token: code.replace(/\D/g, ''), type: 'email' }));
}

export function signInWithGoogle() {
  return act((c) => c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } }));
}

export function changeEmail() { set({ sentTo: null, error: null }); }

export function syncNow() { void engine?.pull(); }

/** Signing out leaves the garden in the account and gives this device an empty guest garden. */
export async function signOut() {
  set({ working: true });
  await engine?.flush().catch(() => undefined);
  endSync();
  try { await client?.auth.signOut({ scope: 'local' }); } catch { /* the local session is cleared anyway */ }
  ls.del(LINKED_KEY);
  resetLocalGarden();
  set({ phase: 'guest', email: null, sync: 'idle', working: false, sentTo: null, error: null });
  toast('Signed out. Your garden is safe in your account.');
}
