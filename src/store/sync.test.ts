import { describe, expect, it } from 'vitest';
import { plantById } from '../data/plants';
import { createPlant, freshState } from '../game/rules';
import type { GameState, PlantRecord } from '../game/types';
import type { StorageAdapter } from './storage';
import { decide, SyncEngine, type SyncStatus } from './sync';

const T = 20000;
const withPlants = (ids: string[], prefix: string, saved: number): GameState => {
  const s = freshState();
  ids.forEach((id, i) => s.plants.push(createPlant(plantById(id), id, 'terra', T, `${prefix}${i}`)));
  s.cur = s.plants[0]?.uid ?? null;
  s.saved = saved;
  return s;
};

/** Behaves like public.push_garden: one row, written only when the incoming copy is newer. */
class FakeServer {
  row: GameState | null = null;
  down = false;
  writes = 0;
  adapter(): StorageAdapter {
    return {
      load: async () => { if (this.down) throw new Error('network'); return this.row ? structuredClone(this.row) : null; },
      save: async (s) => {
        if (this.down) throw new Error('network');
        if (this.row && this.row.saved >= s.saved) return false;
        this.row = structuredClone(s); this.writes++;
        return true;
      },
    };
  }
}

/** One device: its local garden plus a sync engine for user u1. */
function device(server: FakeServer, local: GameState, opts: { linked?: boolean; clock?: () => number; retryMs?: number } = {}) {
  const d = {
    game: local,
    linked: opts.linked ? 'u1' : null as string | null,
    status: 'idle' as SyncStatus,
    dropped: [] as PlantRecord[],
    busy: false,
    engine: null as unknown as SyncEngine,
  };
  d.engine = new SyncEngine(server.adapter(), 'u1', {
    getLocal: () => d.game,
    adopt: (s, dropped) => { if (d.busy) return false; d.game = structuredClone(s); d.dropped = dropped; return true; },
    isLinked: (u) => d.linked === u,
    setLinked: (u) => { d.linked = u; },
    onStatus: (s) => { d.status = s; },
    now: opts.clock ?? (() => 5_000),
  }, 0, opts.retryMs ?? 0);
  return d;
}
const settle = () => new Promise((r) => setTimeout(r, 5));

describe('choosing which copy to keep', () => {
  it('uploads this device when the account has nothing yet', () => {
    const local = withPlants(['tulsi'], 'a', 10);
    expect(decide(local, null, true, 99)).toEqual({ kind: 'push', state: local });
  });

  it('on first sign-in with an empty device, takes the account garden', () => {
    const remote = withPlants(['tulsi'], 'r', 10);
    expect(decide(freshState(), remote, true, 99)).toMatchObject({ kind: 'adopt', state: remote, push: false });
  });

  it('on first sign-in with plants on both sides, merges and stamps the result newer than both', () => {
    const d = decide(withPlants(['cactus'], 'g', 500), withPlants(['tulsi'], 'r', 700), true, 100);
    expect(d.kind).toBe('adopt');
    if (d.kind !== 'adopt') return;
    expect(d.push).toBe(true);
    expect(d.state.plants.map((x) => x.id)).toEqual(['tulsi', 'cactus']);
    expect(d.state.saved).toBeGreaterThan(700);
  });

  it('on first sign-in with an empty account row, uploads the guest garden as newer', () => {
    const remote = freshState(); remote.saved = 900;
    const d = decide(withPlants(['cactus'], 'g', 10), remote, true, 100);
    expect(d.kind).toBe('push');
    if (d.kind === 'push') expect(d.state.saved).toBeGreaterThan(900);
  });

  it('after that, the newer copy wins', () => {
    const older = withPlants(['tulsi'], 'a', 10), newer = withPlants(['cactus'], 'b', 20);
    expect(decide(older, newer, false, 99)).toMatchObject({ kind: 'adopt', state: newer });
    expect(decide(newer, older, false, 99)).toEqual({ kind: 'push', state: newer });
    expect(decide(newer, structuredClone(newer), false, 99)).toEqual({ kind: 'none' });
  });
});

describe('sync engine', () => {
  it('first sign-in merges the guest garden into the account, and another device picks it up', async () => {
    const server = new FakeServer();
    server.row = withPlants(['tulsi'], 'r', 1_000);
    const phone = device(server, withPlants(['cactus'], 'g', 400), { clock: () => 2_000 });
    await phone.engine.pull();
    expect(phone.status).toBe('synced');
    expect(phone.linked).toBe('u1');
    expect(phone.game.plants.map((x) => x.id)).toEqual(['tulsi', 'cactus']);
    expect(server.row!.plants).toHaveLength(2);

    const laptop = device(server, withPlants(['tulsi'], 'r', 1_000), { linked: true });
    await laptop.engine.pull();
    expect(laptop.game.plants.map((x) => x.id)).toEqual(['tulsi', 'cactus']);
  });

  it('pushes a change after the first pull', async () => {
    const server = new FakeServer();
    const d = device(server, withPlants(['tulsi'], 'a', 10), { linked: true });
    await d.engine.pull();
    d.game.reserve = 77; d.game.saved = 20;
    d.engine.changed();
    await settle();
    expect(server.row!.reserve).toBe(77);
  });

  it('never pushes before it has pulled: a stale device downloads the newer garden instead', async () => {
    const server = new FakeServer();
    server.row = withPlants(['marigold'], 'n', 500);
    const stale = device(server, withPlants(['tulsi'], 'o', 100), { linked: true });
    stale.engine.changed();
    await settle();
    expect(server.row!.plants[0].id).toBe('marigold');
    expect(stale.game.plants[0].id).toBe('marigold');
  });

  it('when the server already has a newer copy, downloads it instead of overwriting', async () => {
    const server = new FakeServer();
    const d = device(server, withPlants(['tulsi'], 'a', 10), { linked: true });
    await d.engine.pull();
    server.row = withPlants(['sunflower'], 'x', 999); // another device saved meanwhile
    d.game.saved = 50;
    d.engine.changed();
    await settle();
    expect(server.row!.plants[0].id).toBe('sunflower');
    expect(d.game.plants[0].id).toBe('sunflower');
  });

  it('keeps a change while offline and sends it on the next flush', async () => {
    const server = new FakeServer();
    const d = device(server, withPlants(['tulsi'], 'a', 10), { linked: true });
    await d.engine.pull();
    server.down = true;
    d.game.reserve = 42; d.game.saved = 30;
    d.engine.changed();
    await settle();
    expect(d.status).toBe('error');
    expect(server.row!.reserve).toBe(30);
    server.down = false;
    await d.engine.flush();
    expect(server.row!.reserve).toBe(42);
    expect(d.status).toBe('synced');
  });

  it('waits to replace the garden while a pour is running, retrying calmly', async () => {
    const server = new FakeServer();
    server.row = withPlants(['cactus'], 'r', 900);
    let loads = 0;
    const adapter = server.adapter(), load = adapter.load;
    adapter.load = () => { loads++; return load(); };
    const d = device(server, withPlants(['tulsi'], 'a', 10), { linked: true, retryMs: 40 });
    (d.engine as unknown as { remote: StorageAdapter }).remote = adapter;
    d.busy = true;
    await d.engine.pull();
    await settle();
    expect(d.game.plants[0].id).toBe('tulsi');
    expect(loads).toBe(1); // no tight retry loop while busy
    d.busy = false;
    await new Promise((r) => setTimeout(r, 60));
    expect(d.game.plants[0].id).toBe('cactus');
  });

  it('stops cleanly: nothing is written after sign-out', async () => {
    const server = new FakeServer();
    const d = device(server, withPlants(['tulsi'], 'a', 10), { linked: true });
    await d.engine.pull();
    const writes = server.writes;
    d.game.saved = 99;
    d.engine.changed();
    d.engine.stop();
    await settle();
    expect(server.writes).toBe(writes);
  });
});
