import { migrate } from '../game/rules';
import type { GameState } from '../game/types';

type Awaitable<T> = T | Promise<T>;

/**
 * Where the garden is saved. The browser copy (`localStorageAdapter`, synchronous) is always used,
 * so guests and offline play just work. Signed-in players also sync through `supabaseAdapter`
 * (asynchronous); `sync.ts` keeps the newer copy by comparing `saved`.
 */
export interface StorageAdapter {
  load(): Awaitable<GameState | null>;
  /** Returns false when the store already holds a newer copy and nothing was written. */
  save(state: GameState): Awaitable<boolean>;
}

/** The browser copy is synchronous, so the store can read it before the first render. */
export interface LocalAdapter extends StorageAdapter {
  load(): GameState | null;
  save(state: GameState): boolean;
}

/** Same key as the original single-file app, so existing gardens carry over. */
const KEY = 'pocketGarden.v1';

export const localStorageAdapter: LocalAdapter = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? migrate(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  },
  save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      /* storage full or blocked: the game keeps running in memory */
      return false;
    }
  },
};
