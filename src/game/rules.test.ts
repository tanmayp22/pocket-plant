import { describe, expect, it } from 'vitest';
import { plantById } from '../data/plants';
import {
  applyWatering, createPlant, frac, freshState, harvest, hasGarden, MAX_PLANTS, mergeGardens, migrate, modeOf, moisture, revive, reviveCost, stageOf, takeWater, tick, visit,
} from './rules';

const T = 20000;
function setup(id = 'tulsi') {
  const s = freshState();
  const r = createPlant(plantById(id), 'Test', 'terra', T, 'u1');
  s.plants.push(r);
  s.cur = r.uid;
  return { s, r };
}

describe('care rules', () => {
  it('plants start watered with a 1-day streak and full free water', () => {
    const { r } = setup();
    expect(r.streak).toBe(1);
    expect(r.can).toBe(plantById('tulsi').dose);
    expect(modeOf(r, T).k).toBe('done');
  });

  it('daily plant is due the next day; cactus asks for a soil check instead', () => {
    expect(modeOf(setup('tulsi').r, T + 1).k).toBe('pour');
    expect(modeOf(setup('cactus').r, T + 1).k).toBe('check');
    expect(modeOf(setup('cactus').r, T + 7).k).toBe('pour');
  });

  it('watering on time grows the plant and extends the streak', () => {
    const { s, r } = setup();
    tick(r, T + 1);
    expect(takeWater(s, r, plantById('tulsi').dose)).toBe(true);
    const res = applyWatering(s, r, T + 1);
    expect(res.due).toBe(true);
    expect(r.streak).toBe(2);
    expect(r.growth).toBe(1);
    expect(r.health).toBe(93);
  });

  it('watering moist soil costs health', () => {
    const { s, r } = setup('cactus');
    tick(r, T + 1);
    const res = applyWatering(s, r, T + 1);
    expect(res.due).toBe(false);
    expect(r.health).toBe(70);
  });

  it('a soil check counts as care without water', () => {
    const { s, r } = setup('money');
    visit(s, r, T + 1);
    expect(r.streak).toBe(2);
    expect(modeOf(r, T + 1).k).toBe('done');
  });

  it('missing 2+ days breaks the streak; saved water can revive it', () => {
    const { s, r } = setup();
    tick(r, T + 3);
    expect(r.broken).toEqual({ missed: 2, streak: 1 });
    expect(reviveCost(r)).toBe(30);
    expect(revive(s, r, T + 3)).toBe(true);
    expect(s.reserve).toBe(0);
    expect(r.lastVisit).toBe(T + 2);
  });

  it('overdue water costs health each day', () => {
    const { r } = setup();
    tick(r, T + 3);
    expect(r.health).toBe(85 - 24);
  });

  it('every 7-day streak pays a bonus', () => {
    const { s, r } = setup();
    for (let d = 1; d <= 6; d++) visit(s, r, T + d);
    expect(r.streak).toBe(7);
    expect(s.reserve).toBe(50);
  });

  it('moisture dries out over the rhythm', () => {
    const { r } = setup('marigold');
    expect(moisture(r, T)).toBe(1);
    expect(moisture(r, T + 1)).toBeCloseTo(2 / 3);
  });

  it('harvest moves a plant to the shelf', () => {
    const { s, r } = setup();
    r.growth = plantById('tulsi').days;
    expect(stageOf(frac(r))).toBe(5);
    harvest(s, r, T + 12);
    expect(s.plants).toHaveLength(0);
    expect(s.grown[0]).toMatchObject({ id: 'tulsi', days: 13 });
    expect(s.reserve).toBe(60);
  });

  it('migrates the original single-plant save', () => {
    const s = migrate({ v: 1, plant: 'marigold', name: 'Genda', pot: 'indigo', planted: 5, lastWater: 6, lastVisit: 6, growth: 3, health: 80, streak: 2, best: 4, reserve: 50, garden: [{ id: 'tulsi', name: 'T', days: 13 }] });
    expect(s.v).toBe(2);
    expect(s.plants[0]).toMatchObject({ id: 'marigold', name: 'Genda', pot: 'indigo', streak: 2 });
    expect(s.grown[0].pot).toBe('terra');
    expect(s.cur).toBe('p1');
  });
});

describe('merging a guest garden into an account', () => {
  const garden = (ids: string[], uidPrefix: string, t = T) => {
    const s = freshState();
    ids.forEach((id, i) => s.plants.push(createPlant(plantById(id), id, 'terra', t, `${uidPrefix}${i}`)));
    s.cur = s.plants[0]?.uid ?? null;
    return s;
  };

  it('knows when a garden is empty', () => {
    expect(hasGarden(freshState())).toBe(false);
    expect(hasGarden(garden(['tulsi'], 'a'))).toBe(true);
    const shelfOnly = freshState(); shelfOnly.grown.push({ id: 'cactus', name: 'C', days: 14, pot: 'terra' });
    expect(hasGarden(shelfOnly)).toBe(true);
  });

  it('adds guest plants after the account plants and keeps the account current plant', () => {
    const acc = garden(['tulsi', 'cactus'], 'a'), guest = garden(['marigold'], 'g');
    const { state, dropped } = mergeGardens(acc, guest);
    expect(state.plants.map((x) => x.id)).toEqual(['tulsi', 'cactus', 'marigold']);
    expect(state.cur).toBe('a0');
    expect(dropped).toHaveLength(0);
  });

  it('does not change either input', () => {
    const acc = garden(['tulsi'], 'a'), guest = garden(['marigold'], 'g');
    const before = JSON.stringify([acc, guest]);
    mergeGardens(acc, guest);
    expect(JSON.stringify([acc, guest])).toBe(before);
  });

  it('keeps the larger saved water instead of adding them', () => {
    const acc = garden([], 'a'), guest = garden([], 'g');
    acc.reserve = 50; guest.reserve = 30;
    expect(mergeGardens(acc, guest).state.reserve).toBe(50);
    acc.reserve = 10;
    expect(mergeGardens(acc, guest).state.reserve).toBe(30);
  });

  it('combines both shelves', () => {
    const acc = garden([], 'a'), guest = garden([], 'g');
    acc.grown.push({ id: 'tulsi', name: 'A', days: 12, pot: 'terra' });
    guest.grown.push({ id: 'cactus', name: 'B', days: 14, pot: 'glaze' });
    expect(mergeGardens(acc, guest).state.grown.map((g) => g.name)).toEqual(['A', 'B']);
  });

  it('stops at the plant limit and reports the plants that did not fit', () => {
    const acc = garden(['tulsi', 'tulsi', 'tulsi', 'tulsi', 'tulsi'], 'a'), guest = garden(['cactus', 'marigold'], 'g');
    const { state, dropped } = mergeGardens(acc, guest);
    expect(state.plants).toHaveLength(MAX_PLANTS);
    expect(state.plants[5].id).toBe('cactus');
    expect(dropped.map((x) => x.id)).toEqual(['marigold']);
  });

  it('gives a guest plant a new id when it clashes with an account plant', () => {
    const acc = garden(['tulsi'], 'p'), guest = garden(['cactus'], 'p');
    const { state } = mergeGardens(acc, guest);
    expect(new Set(state.plants.map((x) => x.uid)).size).toBe(2);
    expect(state.plants[1]).toMatchObject({ id: 'cactus', uid: 'p0m' });
  });

  it('moves guest plant days onto the account demo offset so care state is unchanged', () => {
    const acc = garden([], 'a'); acc.offset = 5;
    const guest = garden(['cactus'], 'g', T + 2); guest.offset = 2;
    const { state } = mergeGardens(acc, guest);
    const r = state.plants[0];
    expect(r.planted).toBe(T + 5);
    expect(r.log[0].t).toBe(T + 5);
    // Same number of days since watering in both gardens means the same mode.
    expect(modeOf(r, T + 5 + 3).k).toBe(modeOf(guest.plants[0], T + 2 + 3).k);
  });

  it('picks the first plant as current when the account has none', () => {
    const { state } = mergeGardens(garden([], 'a'), garden(['tulsi'], 'g'));
    expect(state.cur).toBe('g0');
  });
});
