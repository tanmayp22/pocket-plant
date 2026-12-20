import { describe, expect, it } from 'vitest';
import { plantById } from '../data/plants';
import {
  applyWatering, createPlant, frac, freshState, harvest, migrate, modeOf, moisture, revive, reviveCost, stageOf, takeWater, tick, visit,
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
