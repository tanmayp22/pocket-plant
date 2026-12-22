import { hasGarden, mergeGardens } from '../game/rules';
import type { GameState, PlantRecord } from '../game/types';
import type { StorageAdapter } from './storage';

/**
 * What to do after downloading the account's garden.
 * - firstOnDevice: this device has never synced with this account (first sign-in here).
 *   A guest garden on the device is merged into the account instead of either one being lost.
 * - Otherwise the newer copy by `saved` wins.
 */
export type Decision =
  | { kind: 'push'; state: GameState }
  | { kind: 'adopt'; state: GameState; push: boolean; dropped: PlantRecord[] }
  | { kind: 'none' };

export function decide(local: GameState, remote: GameState | null, firstOnDevice: boolean, now: number): Decision {
  if (!remote) return { kind: 'push', state: local };
  if (firstOnDevice) {
    if (!hasGarden(local)) return { kind: 'adopt', state: remote, push: false, dropped: [] };
    if (!hasGarden(remote)) return { kind: 'push', state: { ...local, saved: Math.max(local.saved, remote.saved + 1, now) } };
    const { state, dropped } = mergeGardens(remote, local);
    // The merge is a new change: stamp it newer than both copies so it wins everywhere.
    state.saved = Math.max(now, local.saved + 1, remote.saved + 1);
    return { kind: 'adopt', state, push: true, dropped };
  }
  if (remote.saved > local.saved) return { kind: 'adopt', state: remote, push: false, dropped: [] };
  if (local.saved > remote.saved) return { kind: 'push', state: local };
  return { kind: 'none' };
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncHost {
  /** The garden as it is on this device right now. */
  getLocal(): GameState;
  /** Replace the garden on this device (already saved locally by the host). Return false to try again later (e.g. mid-pour). */
  adopt(state: GameState, dropped: PlantRecord[]): boolean;
  /** Whether this device already synced with this user (so no merge is needed). */
  isLinked(userId: string): boolean;
  setLinked(userId: string): void;
  onStatus(status: SyncStatus): void;
  now(): number;
}

/**
 * Keeps one signed-in user's garden in step with the server.
 * - `pull()`: download, then adopt/merge/push as `decide` says. Run at sign-in, on focus and when back online.
 * - `changed()`: the player did something; push it shortly after (several quick taps become one write).
 * - Failures leave the change pending; the next pull/changed/retry sends it.
 * Calls never overlap: one runs at a time and requests during a run are queued as one follow-up.
 */
export class SyncEngine {
  private pending = false;
  private pulled = false;
  private running: Promise<void> | null = null;
  private again: 'pull' | 'push' | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private readonly remote: StorageAdapter,
    private readonly userId: string,
    private readonly host: SyncHost,
    private readonly debounceMs = 1200,
    private readonly retryMs = 1000,
  ) {}

  pull(): Promise<void> { return this.run('pull'); }

  changed() {
    this.pending = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; void this.run('push'); }, this.debounceMs);
  }

  /** Send now anything that is waiting (used when the app is hidden or comes back online). */
  flush(): Promise<void> {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    return this.pending || !this.pulled ? this.run(this.pulled ? 'push' : 'pull') : Promise.resolve();
  }

  stop() { this.stopped = true; if (this.timer) clearTimeout(this.timer); }

  private run(what: 'pull' | 'push'): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.running) {
      if (this.again !== 'pull') this.again = what;
      return this.running;
    }
    this.running = (async () => {
      try {
        this.host.onStatus('syncing');
        // Never push before the first successful pull: this device may be behind.
        if (what === 'pull' || !this.pulled) await this.doPull();
        else await this.doPush();
        if (!this.stopped) this.host.onStatus(this.pending ? 'idle' : 'synced');
      } catch {
        if (!this.stopped) this.host.onStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
      } finally {
        this.running = null;
        const next = this.again; this.again = null;
        if (next && !this.stopped) void this.run(next);
      }
    })();
    return this.running;
  }

  private async doPull() {
    const remote = await this.remote.load();
    if (this.stopped) return;
    const d = decide(this.host.getLocal(), remote, !this.host.isLinked(this.userId), this.host.now());
    if (d.kind === 'adopt') {
      if (!this.host.adopt(d.state, d.dropped)) {
        // The app is mid-animation: try again shortly rather than spinning.
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => { this.timer = null; void this.run('pull'); }, this.retryMs);
        return;
      }
      if (d.push) await this.write(d.state);
    } else if (d.kind === 'push') {
      if (d.state !== this.host.getLocal()) this.host.adopt(d.state, []);
      await this.write(d.state);
    }
    this.pulled = true;
    this.pending = false;
    this.host.setLinked(this.userId);
  }

  private async doPush() {
    this.pending = false;
    try {
      // The server refuses copies that are older than its own: then download the newer one instead.
      if (!(await this.write(this.host.getLocal()))) await this.doPull();
    } catch (e) {
      this.pending = true;
      throw e;
    }
  }

  private async write(state: GameState): Promise<boolean> {
    return this.remote.save(structuredClone(state));
  }
}
