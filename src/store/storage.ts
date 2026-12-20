import { migrate } from '../game/rules';
import type { GameState } from '../game/types';

/**
 * Where the garden is saved. Today: the browser's localStorage.
 * To add accounts and cross-device sync (see CLAUDE.md, step 3), implement this
 * interface with Supabase and keep the newest copy by comparing `saved`.
 */
export interface StorageAdapter {
  load(): GameState | null;
  save(state: GameState): void;
}

/** Same key as the original single-file app, so existing gardens carry over. */
const KEY = 'pocketGarden.v1';

export const localStorageAdapter: StorageAdapter = {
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
    } catch {
      /* storage full or blocked: the game keeps running in memory */
    }
  },
};
