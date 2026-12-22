import { plantById, STAGES, type PlantDef } from '../data/plants';
import type { GameState, Mode, PlantRecord } from './types';

export const REVIVE_COST_PER_DAY = 15;
export const MAX_PLANTS = 6;
export const STREAK_BONUS_EVERY = 7;
export const STREAK_BONUS = 20;
export const HARVEST_BONUS = 30;
/** Daily health loss while water is overdue */
export const OVERDUE_PENALTY = 12;
export const OVERWATER_PENALTY = 15;
export const GOOD_WATER_BONUS = 8;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Local calendar day as an integer (days since 1970-01-01 in the viewer's time zone), plus demo offset. */
export function dayIndex(offset = 0, now = new Date()): number {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) + offset;
}

export const freshState = (): GameState => ({ v: 2, plants: [], cur: null, grown: [], reserve: 30, offset: 0, saved: 0 });

export const defOf = (r: PlantRecord): PlantDef => plantById(r.id);
export const frac = (r: PlantRecord | null): number => (r ? clamp(r.growth / defOf(r).days, 0, 1) : 0);
/** 0 seed … 4 mature, 5 final stage */
export const stageOf = (f: number): number => (f >= 1 ? 5 : Math.floor(f * 5));
export const stageName = (s: number, p: PlantDef): string => (s === 5 ? p.final : STAGES[s]);

/** Soil moisture 0-1: 1 on watering day, drying out over the plant's rhythm. */
export function moisture(r: PlantRecord | null, t: number): number {
  if (!r) return 0.35;
  const p = defOf(r);
  return r.lastWater === t ? 1 : clamp(1 - (t - r.lastWater) / (p.every + 1), 0, 1);
}

export function addLog(r: PlantRecord, t: number, text: string) {
  r.log.unshift({ t, text });
  r.log = r.log.slice(0, 40);
}

export function createPlant(p: PlantDef, name: string, pot: string, t: number, uid: string): PlantRecord {
  const r: PlantRecord = {
    uid, id: p.id, name, pot, planted: t, lastWater: t, lastVisit: t, growth: 0, health: 85,
    streak: 1, best: 1, can: p.dose, canDay: t, processed: t, broken: null, log: [],
  };
  addLog(r, t, `Planted ${name} the ${p.name}`);
  return r;
}

/** Bring a plant up to day t: refill free water, apply overdue penalties, detect a broken streak. */
export function tick(r: PlantRecord, t: number) {
  const p = defOf(r);
  if (r.canDay !== t) { r.can = p.dose; r.canDay = t; }
  for (let d = r.processed + 1; d <= t; d++) {
    if (d - r.lastWater > p.every) r.health = Math.max(8, r.health - OVERDUE_PENALTY);
  }
  r.processed = Math.max(r.processed, t);
  if (!r.broken && r.streak > 0 && t - r.lastVisit >= 2 && frac(r) < 1) {
    r.broken = { missed: t - r.lastVisit - 1, streak: r.streak };
  }
}

export interface VisitResult { stageUp: number | null; bonus: number }

/** Count today's care: extends the streak and adds growth. One visit per day. */
export function visit(state: GameState, r: PlantRecord, t: number): VisitResult {
  const p = defOf(r);
  if (r.lastVisit === t) return { stageUp: null, bonus: 0 };
  r.streak = r.lastVisit === t - 1 ? r.streak + 1 : 1;
  r.best = Math.max(r.best, r.streak);
  r.lastVisit = t;
  const before = stageOf(frac(r));
  r.growth = Math.min(p.days, r.growth + (r.health > 40 ? 1 : 0.5));
  const after = stageOf(frac(r));
  let bonus = 0;
  if (r.streak % STREAK_BONUS_EVERY === 0) { state.reserve += STREAK_BONUS; bonus = STREAK_BONUS; }
  if (after > before) addLog(r, t, `Reached ${stageName(after, p)}`);
  return { stageUp: after > before ? after : null, bonus };
}

/** What the main action should do right now for this plant. */
export function modeOf(r: PlantRecord | null, t: number): Mode {
  if (!r) return { k: 'none', chip: 'Pick a seed to begin', cls: '' };
  const p = defOf(r);
  if (r.broken) return { k: 'broken', chip: `Streak at risk · ${r.broken.missed} day${r.broken.missed > 1 ? 's' : ''} missed`, cls: 'late', badge: 'Streak at risk' };
  if (frac(r) >= 1) return { k: 'grown', chip: 'Fully grown', cls: '', badge: 'Fully grown' };
  const since = t - r.lastWater, due = since >= p.every, late = since - p.every;
  if (r.lastWater === t) return { k: 'done', chip: 'Watered today', cls: '', badge: 'Done today' };
  if (r.lastVisit === t && !due) { const d = p.every - since; return { k: 'done', chip: `Next water in ${d} day${d > 1 ? 's' : ''}`, cls: '', badge: 'Done today' }; }
  if (late >= 1) return { k: 'pour', chip: `Water ${late} day${late > 1 ? 's' : ''} overdue`, cls: 'late', badge: 'Thirsty' };
  if (due) return { k: 'pour', chip: 'Soil is dry', cls: 'due', badge: 'Needs water' };
  return { k: 'check', chip: 'Soil still moist', cls: '', badge: 'Check soil' };
}

/** Take a dose from today's free water first, then saved water. */
export function takeWater(state: GameState, r: PlantRecord, n: number): boolean {
  if (r.can + state.reserve < n) return false;
  const a = Math.min(r.can, n);
  r.can -= a;
  state.reserve -= n - a;
  return true;
}

/** Apply a finished pour. Returns whether the soil actually needed it. */
export function applyWatering(state: GameState, r: PlantRecord, t: number): { due: boolean; visit: VisitResult } {
  const p = defOf(r);
  const due = t - r.lastWater >= p.every;
  if (!due) { r.health = Math.max(8, r.health - OVERWATER_PENALTY); addLog(r, t, 'Overwatered moist soil'); }
  else { r.health = Math.min(100, r.health + GOOD_WATER_BONUS); addLog(r, t, `Watered (${p.dose} drops)`); }
  r.lastWater = t;
  return { due, visit: visit(state, r, t) };
}

export const reviveCost = (r: PlantRecord) => (r.broken ? REVIVE_COST_PER_DAY * r.broken.missed : 0);

export function revive(state: GameState, r: PlantRecord, t: number): boolean {
  const cost = reviveCost(r);
  if (!r.broken || state.reserve < cost) return false;
  state.reserve -= cost;
  addLog(r, t, `Revived the ${r.broken.streak}-day streak`);
  r.lastVisit = t - 1;
  r.health = Math.max(r.health, 55);
  r.broken = null;
  return true;
}

export function resetStreak(r: PlantRecord, t: number) {
  r.streak = 0;
  r.broken = null;
  addLog(r, t, 'Streak reset');
}

/** Move a fully grown plant to the shelf. */
export function harvest(state: GameState, r: PlantRecord, t: number) {
  state.grown.push({ id: r.id, name: r.name, days: t - r.planted + 1, pot: r.pot });
  state.reserve += HARVEST_BONUS;
  state.plants = state.plants.filter((x) => x.uid !== r.uid);
  state.cur = state.plants[0]?.uid ?? null;
}

/** True when a garden has anything worth keeping: a growing plant or a grown one on the shelf. */
export const hasGarden = (s: GameState): boolean => s.plants.length > 0 || s.grown.length > 0;

export interface MergeResult { state: GameState; dropped: PlantRecord[] }

/**
 * Merge a guest garden from this device into an account's garden (first sign-in on a device).
 * - The account garden is the base: its plants, current plant, and demo offset stay.
 * - Guest plants are added up to MAX_PLANTS; any that don't fit are returned in `dropped`.
 *   Their day values are shifted onto the account's demo offset so moisture and streaks stay right.
 * - Shelves are combined (account first).
 * - Saved water is the larger of the two, not the sum, so signing in can't multiply water.
 */
export function mergeGardens(account: GameState, guest: GameState): MergeResult {
  const out: GameState = structuredClone(account);
  const shift = account.offset - guest.offset;
  const taken = new Set(out.plants.map((x) => x.uid));
  const dropped: PlantRecord[] = [];
  for (const g of guest.plants) {
    const r: PlantRecord = structuredClone(g);
    if (shift) {
      r.planted += shift; r.lastWater += shift; r.lastVisit += shift;
      r.canDay += shift; r.processed += shift;
      r.log = r.log.map((e) => ({ ...e, t: e.t + shift }));
    }
    let uid = r.uid;
    while (taken.has(uid)) uid += 'm';
    r.uid = uid;
    if (out.plants.length >= MAX_PLANTS) { dropped.push(r); continue; }
    out.plants.push(r);
    taken.add(uid);
  }
  out.grown = [...out.grown, ...structuredClone(guest.grown)];
  out.reserve = Math.max(account.reserve, guest.reserve);
  out.cur = out.cur && taken.has(out.cur) ? out.cur : out.plants[0]?.uid ?? null;
  out.saved = Math.max(account.saved, guest.saved);
  return { state: out, dropped };
}

/** Accept saved data from any earlier version of the app. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrate(o: any): GameState {
  if (!o || typeof o !== 'object') return freshState();
  if (o.v === 2) return Object.assign(freshState(), o);
  const s = freshState();
  s.reserve = o.reserve ?? 30;
  s.offset = o.offset || 0;
  s.saved = o.saved || 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s.grown = (o.garden || []).map((g: any) => ({ id: g.id, name: g.name, days: g.days, pot: g.pot || 'terra' }));
  if (o.plant) {
    s.plants = [{
      uid: 'p1', id: o.plant, name: o.name || 'My plant', pot: o.pot || 'terra', planted: o.planted, lastWater: o.lastWater,
      lastVisit: o.lastVisit, growth: o.growth || 0, health: o.health ?? 85, streak: o.streak || 0, best: o.best || 0,
      can: o.can || 0, canDay: o.canDay ?? -1, processed: o.processed || 0, broken: o.broken || null, log: o.log || [],
    }];
    s.cur = 'p1';
  }
  return s;
}
