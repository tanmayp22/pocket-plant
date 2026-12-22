import type { SupabaseClient } from '@supabase/supabase-js';
import { migrate } from '../game/rules';
import type { GameState } from '../game/types';
import type { StorageAdapter } from './storage';

/**
 * The signed-in player's garden in Supabase: one row per user in `public.gardens`
 * (see supabase/migrations). Row-level security limits every query to the caller's own row.
 */
export function supabaseAdapter(client: SupabaseClient, userId: string): StorageAdapter {
  return {
    async load() {
      const { data, error } = await client.from('gardens').select('state, saved').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const row = data as { state: unknown; saved: number };
      // Old app versions may have written older save shapes: run them through migrate like local saves.
      return { ...migrate(row.state), saved: Number(row.saved) };
    },
    async save(state: GameState) {
      // push_garden only writes when our copy is newer than the stored one, in a single statement,
      // so two devices saving at once can't overwrite a newer garden with an older one.
      const { data, error } = await client.rpc('push_garden', { p_state: state, p_saved: state.saved });
      if (error) throw error;
      return data === true;
    },
  };
}
