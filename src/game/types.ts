/** A plant the user is currently growing. All day values are "day indexes" (see time.ts). */
export interface PlantRecord {
  uid: string;
  /** Species id from data/plants.ts */
  id: string;
  name: string;
  /** Pot style id from data/pots.ts */
  pot: string;
  planted: number;
  lastWater: number;
  lastVisit: number;
  /** Care points earned; reaching PlantDef.days means fully grown */
  growth: number;
  /** 0-100 */
  health: number;
  streak: number;
  best: number;
  /** Free water left for today (refilled to PlantDef.dose each day, unused water dries up) */
  can: number;
  canDay: number;
  /** Last day whose overdue-water penalty has been applied */
  processed: number;
  /** Set when 2+ days pass without care: the streak can be revived with saved water */
  broken: { missed: number; streak: number } | null;
  log: { t: number; text: string }[];
}

/** A plant that reached its final stage and rests on the shelf. */
export interface GrownPlant {
  id: string;
  name: string;
  days: number;
  pot: string;
}

export interface GameState {
  v: 2;
  plants: PlantRecord[];
  cur: string | null;
  grown: GrownPlant[];
  /** Saved water, shared by all plants */
  reserve: number;
  /** Demo time travel, in whole days */
  offset: number;
  /** ms timestamp of last save, used to pick the newer copy when syncing */
  saved: number;
}

export type ModeKind = 'none' | 'broken' | 'grown' | 'done' | 'pour' | 'check';

export interface Mode {
  k: ModeKind;
  chip: string;
  cls: '' | 'due' | 'late';
  badge?: string;
}
