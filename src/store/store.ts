import { useSyncExternalStore } from 'react';
import { chime } from '../audio/sound';
import { plantById } from '../data/plants';
import { potById } from '../data/pots';
import {
  addLog, applyWatering, createPlant, dayIndex, defOf, freshState, frac, harvest as harvestRule, MAX_PLANTS, modeOf, moisture,
  resetStreak as resetStreakRule, revive as reviveRule, stageName, takeWater, tick, visit, type VisitResult,
} from '../game/rules';
import type { GameState, GrownPlant, PlantRecord } from '../game/types';
import { pourAnim } from '../scene/runtime';
import { clockHour } from '../scene/sky';
import { localStorageAdapter, type LocalAdapter } from './storage';

export type SheetKind =
  | 'progress' | 'garden' | 'more' | 'guide' | 'rename' | 'remove' | 'reset'
  | 'picker' | 'plant' | 'repot' | 'revive' | 'harvest' | 'account';

export interface Sheet {
  kind: SheetKind;
  /** species id for the 'plant' step */
  species?: string;
  /** the plant that just finished, for the 'harvest' sheet */
  harvested?: GrownPlant;
  /** where the back arrow goes */
  back?: SheetKind;
}

export interface UIState {
  sheet: Sheet | null;
  /** null = follow the real clock; otherwise a preview hour from the More sheet */
  previewHour: number | null;
  busy: boolean;
  toast: { msg: string; id: number } | null;
}

interface Snapshot { game: GameState; ui: UIState; version: number }

const storage: LocalAdapter = localStorageAdapter;
let game: GameState = storage.load() ?? freshState();
let ui: UIState = { sheet: null, previewHour: null, busy: false, toast: null };
let snap: Snapshot = { game, ui, version: 0 };
const listeners = new Set<() => void>();

/**
 * - 'change': the player changed the garden. Stamp `saved`, store it on this device and tell sync.
 * - 'local': store on this device only (daily catch-up from `tick`, or a copy that came from sync).
 *   It doesn't touch `saved`, so simply opening the app never looks newer than another device.
 * - 'ui': screen state only, nothing to store.
 */
type EmitKind = 'change' | 'local' | 'ui';
let changeHook: (() => void) | null = null;
/** account.ts listens here to push changes to the server. */
export function setChangeHook(fn: (() => void) | null) { changeHook = fn; }

function emit(kind: EmitKind = 'change') {
  if (kind === 'change') game.saved = Date.now();
  if (kind !== 'ui') storage.save(game);
  snap = { game, ui, version: snap.version + 1 };
  listeners.forEach((l) => l());
  if (kind === 'change') changeHook?.();
}

export const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const getSnapshot = () => snap;
export function useStore() { return useSyncExternalStore(subscribe, getSnapshot); }

/* ---------- selectors ---------- */
export const today = () => dayIndex(game.offset);
export const hourNow = () => ui.previewHour ?? clockHour();
export const current = (): PlantRecord | null => game.plants.find((x) => x.uid === game.cur) ?? null;
export const isBusy = () => ui.busy;
export const dayOffset = () => game.offset;
export const getGame = () => game;

/* ---------- ui ---------- */
let toastN = 0;
export function toast(msg: string) {
  ui = { ...ui, toast: { msg, id: ++toastN } };
  emit('ui');
}
export function openSheet(sheet: Sheet) { ui = { ...ui, sheet, toast: null }; emit('ui'); }
/** Locked sheets (first seed, revive) can only be closed by their own buttons (force=true). */
export function closeSheet(force = false) {
  if (!force && isLocked()) return;
  ui = { ...ui, sheet: null }; emit('ui');
}
export function toggleSheet(kind: SheetKind) { ui.sheet?.kind === kind ? closeSheet() : openSheet({ kind }); }
export function isLocked() {
  const k = ui.sheet?.kind;
  if (k === 'revive') return true;
  if (k === 'picker' || k === 'plant') return !game.plants.length && !game.grown.length;
  return false;
}
export function setPreviewHour(h: number | null) { ui = { ...ui, previewHour: h }; emit('ui'); }

/* ---------- game actions ---------- */
export function tickAll() { const t = today(); game.plants.forEach((r) => tick(r, t)); }

function afterVisit(r: PlantRecord, v: VisitResult) {
  if (v.stageUp !== null) setTimeout(() => { chime(); toast(`${r.name} is now: ${stageName(v.stageUp!, defOf(r))}`); }, 1200);
  if (v.bonus) setTimeout(() => toast(`${r.streak}-day streak! +${v.bonus} saved water`), 2400);
}

function doPour() {
  const r = current(); if (!r) return;
  const p = defOf(r), t = today();
  if (!takeWater(game, r, p.dose)) { toast('Out of water for today.'); return; }
  ui = { ...ui, busy: true }; emit();
  pourAnim(moisture(r, t), () => {
    const res = applyWatering(game, r, t);
    ui = { ...ui, busy: false };
    emit();
    toast(res.due ? 'Lovely. Right amount, right time.' : 'The soil was still moist. Too much water: health −15.');
    afterVisit(r, res.visit);
  });
}

/** The big footer button. What it does depends on the plant's current mode. */
export function mainAction() {
  if (ui.busy) return;
  const r = current(), m = modeOf(r, today());
  switch (m.k) {
    case 'none': return openSheet({ kind: 'picker' });
    case 'broken': return openSheet({ kind: 'revive' });
    case 'grown': return harvestCurrent();
    case 'pour': return doPour();
    case 'check': {
      const t = today(), v = visit(game, r!, t);
      addLog(r!, t, 'Soil check: still moist, no water needed');
      chime(); emit(); toast('Still moist 2 cm down. Skipping water is right. Streak kept!'); afterVisit(r!, v);
      return;
    }
  }
}
export function pourAnyway() { if (!ui.busy && current()) doPour(); }

export function switchTo(uid: string) {
  if (uid === game.cur) return;
  game.cur = uid; emit();
  if (current()?.broken) openSheet({ kind: 'revive' });
}
export function step(dir: number) {
  const n = game.plants.length; if (n < 2 || ui.busy) return;
  const i = game.plants.findIndex((x) => x.uid === game.cur);
  switchTo(game.plants[(i + dir + n) % n].uid);
}

export function plantSeed(species: string, name: string, pot: string) {
  if (game.plants.length >= MAX_PLANTS) return;
  const p = plantById(species), t = today();
  const r = createPlant(p, name.trim().slice(0, 18) || p.name, pot, t, 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  game.plants.push(r); game.cur = r.uid;
  ui = { ...ui, sheet: null };
  chime(); emit(); toast(`${r.name} is planted and watered. See you tomorrow!`);
}
export function repot(pot: string) {
  const r = current(); if (!r) return;
  if (pot !== r.pot) { r.pot = pot; addLog(r, today(), `Repotted into ${potById(pot).name.toLowerCase()}`); }
  ui = { ...ui, sheet: null }; emit(); toast('Nice new pot!');
}
export function rename(name: string) {
  const r = current(), v = name.trim().slice(0, 18);
  if (r && v) r.name = v;
  ui = { ...ui, sheet: null }; emit();
}
export function removeCurrent() {
  const r = current(); if (!r) return;
  game.plants = game.plants.filter((x) => x.uid !== r.uid);
  game.cur = game.plants[0]?.uid ?? null;
  ui = { ...ui, sheet: game.cur ? null : { kind: 'picker' } }; emit(); toast(`${r.name} removed.`);
}
export function startOver() { game = freshState(); ui = { ...ui, sheet: { kind: 'picker' } }; emit(); }
export function reviveCurrent() {
  const r = current(); if (!r) return;
  if (reviveRule(game, r, today())) { ui = { ...ui, sheet: null }; chime(); emit(); toast('Streak saved! Now give it a drink.'); }
}
export function letStreakReset() { const r = current(); if (!r) return; resetStreakRule(r, today()); ui = { ...ui, sheet: null }; emit(); }
function harvestCurrent() {
  const r = current(); if (!r) return;
  harvestRule(game, r, today());
  const harvested = game.grown[game.grown.length - 1];
  ui = { ...ui, sheet: { kind: 'harvest', harvested } }; chime(); emit();
}

/* ---------- demo time travel ---------- */
export function advance(n: number) {
  game.offset += n; tickAll();
  const r = current();
  ui = { ...ui, sheet: r?.broken ? { kind: 'revive' } : null }; emit();
  if (!r?.broken) toast(`Moved ${n} day${n > 1 ? 's' : ''} ahead.`);
}
export function growDemo() {
  const r = current(); if (!r) return;
  for (let i = 0; i < 3; i++) { game.offset += 1; tickAll(); r.lastWater = today(); r.broken = null; visit(game, r, today()); }
  ui = { ...ui, sheet: null }; emit(); toast('Three caring days later...');
}

/** Run once at start and every minute: catch up all plants to today. */
export function boot() {
  tickAll();
  if (game.cur && !current()) game.cur = game.plants[0]?.uid ?? null;
  const r = current();
  ui = { ...ui, sheet: !game.plants.length ? { kind: 'picker' } : r?.broken ? { kind: 'revive' } : null };
  emit('local');
}
export function minuteTick() { if (ui.busy) return; tickAll(); emit('local'); }

/* ---------- sync ---------- */
/** Replace the garden with a copy from the account (newer, or merged). Keeps the account sheet open. */
export function adoptGame(next: GameState) {
  game = structuredClone(next);
  tickAll();
  if (game.cur && !current()) game.cur = game.plants[0]?.uid ?? null;
  const r = current(), keep = ui.sheet?.kind === 'account';
  ui = { ...ui, sheet: keep ? ui.sheet : !game.plants.length && !game.grown.length ? { kind: 'picker' } : r?.broken ? { kind: 'revive' } : null };
  emit('local');
}
/** After signing out: this device starts again as an empty guest garden (the account keeps its copy). */
export function resetLocalGarden() {
  game = freshState();
  ui = { ...ui, sheet: { kind: 'picker' } };
  emit('local');
}

export { frac };
