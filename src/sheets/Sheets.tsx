import { useState } from 'react';
import { PLANTS, STAGES, plantById } from '../data/plants';
import { POTS, potById } from '../data/pots';
import { defOf, frac, MAX_PLANTS, modeOf, moisture, reviveCost, stageName, stageOf } from '../game/rules';
import { miniPot, potOnly } from '../scene/potArt';
import { clockHour } from '../scene/sky';
import {
  advance, closeSheet, current, growDemo, hourNow, letStreakReset, openSheet, plantSeed, removeCurrent, rename, repot,
  reviveCurrent, setPreviewHour, startOver, switchTo, today, useStore,
} from '../store/store';
import { Overlay, SheetFrame } from '../components/SheetFrame';
import { Art, IconBook, IconChevron, IconPen, IconPot, IconReset, IconTrash } from '../components/icons';

const fmtHour = (h: number) => { const H = Math.floor(h) % 24, M = Math.round((h - Math.floor(h)) * 60); return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Picks the sheet component for the current UI state. */
export function SheetHost() {
  const { ui } = useStore();
  const s = ui.sheet;
  if (!s) return null;
  return <Overlay><SheetBody /></Overlay>;
}

function SheetBody() {
  const { ui } = useStore();
  const s = ui.sheet!;
  switch (s.kind) {
    case 'progress': return <Progress />;
    case 'garden': return <Garden />;
    case 'more': return <More />;
    case 'guide': return <Guide />;
    case 'rename': return <Rename />;
    case 'remove': return <Remove />;
    case 'reset': return <Reset />;
    case 'picker': return <Picker />;
    case 'plant': return <PlantStep key={s.species} species={s.species!} />;
    case 'repot': return <Repot />;
    case 'revive': return <Revive />;
    case 'harvest': return <Harvest />;
  }
}

function Track({ f, final }: { f: number; final: string }) {
  return (
    <>
      <div className="track">
        {[...STAGES, final].map((_, i) => {
          const lo = i / 5, hi = (i + 1) / 5;
          if (i === 5) return <div key={i} className={f >= 1 ? 'on' : ''} />;
          if (f >= hi) return <div key={i} className="on" />;
          if (f >= lo) return <div key={i} className="cur" style={{ '--p': `${Math.round(((f - lo) / (hi - lo)) * 100)}%` } as React.CSSProperties} />;
          return <div key={i} />;
        })}
      </div>
      <div className="tl"><span>Seed</span><span>{final}</span></div>
    </>
  );
}
const Bar = ({ label, v, color }: { label: string; v: number; color: string }) => (
  <div className="bar"><span>{label}</span><div className="b"><i style={{ width: `${Math.round(v)}%`, background: color }} /></div><span>{Math.round(v)}%</span></div>
);

function Progress() {
  const { game } = useStore();
  const r = current();
  if (!r) return (
    <SheetFrame title="Progress" foot={<button className="btn pri" onClick={() => openSheet({ kind: 'picker' })}>Choose a seed</button>}>
      <div className="empty">Plant a seed to start tracking its growth.</div>
    </SheetFrame>
  );
  const p = defOf(r), f = frac(r), s = stageOf(f), m = moisture(r, today());
  return (
    <SheetFrame title="Progress">
      <div className="head"><Art svg={miniPot(p, r.pot, f, r.health, 'th')} /><div><b>{r.name}</b><span>{p.name} · day {today() - r.planted + 1} · water {p.every === 1 ? 'daily' : `every ${p.every} days`}</span></div></div>
      <p className="sec">Growth stage <small>{stageName(s, p)}</small></p>
      <Track f={f} final={p.final} />
      <p className="sec">Condition</p>
      <Bar label="Health" v={r.health} color={r.health < 40 ? 'var(--bad)' : 'var(--leaf)'} />
      <Bar label="Soil water" v={m * 100} color="var(--water)" />
      <Bar label="Growth" v={f * 100} color="var(--warm)" />
      <p className="sec">Habit</p>
      <div className="big">
        <div><b>{r.streak}</b><span>Day streak</span></div>
        <div><b>{r.best}</b><span>Best streak</span></div>
        <div><b>{Math.max(0, Math.ceil(p.days - r.growth))}</b><span>Care days left</span></div>
        <div><b>{Math.round(game.reserve)}</b><span>Saved water</span></div>
      </div>
    </SheetFrame>
  );
}

function Garden() {
  const { game } = useStore();
  const t = today(), full = game.plants.length >= MAX_PLANTS;
  return (
    <SheetFrame title="Your garden" foot={<button className="btn pri" disabled={full} onClick={() => openSheet({ kind: 'picker' })}>{full ? 'Garden is full' : 'Add a plant'}</button>}>
      <p className="sec">Growing <small>{game.plants.length} of {MAX_PLANTS}</small></p>
      {game.plants.length ? (
        <>
          <div className="list">
            {game.plants.map((r) => {
              const p = defOf(r), md = modeOf(r, t);
              const cls = md.k === 'pour' ? (md.cls === 'late' ? 'late' : 'due') : md.k === 'broken' ? 'late' : md.k === 'grown' ? 'gold' : 'ok';
              return (
                <button key={r.uid} className={'prow' + (r.uid === game.cur ? ' cur' : '')} onClick={() => { closeSheet(); switchTo(r.uid); }}>
                  <Art svg={miniPot(p, r.pot, frac(r), r.health, 'th')} />
                  <span className="tx"><b>{r.name}</b><span>{p.name} · day {t - r.planted + 1} · {stageName(stageOf(frac(r)), p)}</span></span>
                  <span className={'badge ' + cls}>{md.badge}</span>
                </button>
              );
            })}
          </div>
          <p className="hint" style={{ marginTop: 10, fontSize: 14 }}>Tap a plant to tend it. You can also swipe the terrace to switch.</p>
        </>
      ) : <div className="empty">No plants yet. Add your first one.</div>}
      <p className="sec">Fully grown <small>{game.grown.length}</small></p>
      {game.grown.length ? (
        <div className="shelf">
          {game.grown.map((g, i) => { const gp = plantById(g.id); return <div key={i}><Art svg={miniPot(gp, g.pot)} /><b>{g.name}</b>{gp.name} · {g.days} days</div>; })}
        </div>
      ) : <div className="empty">Plants you raise to full bloom rest here.</div>}
    </SheetFrame>
  );
}

function More() {
  const { ui } = useStore();
  const r = current(), p = r ? defOf(r) : null, h = hourNow();
  return (
    <SheetFrame title="More">
      {r && p && (
        <div className="menu">
          <button onClick={() => openSheet({ kind: 'guide', back: 'more' })}><IconBook /><span>How to grow {p.name.toLowerCase()}</span><IconChevron /></button>
          <button onClick={() => openSheet({ kind: 'repot', back: 'more' })}><IconPot /><span>Change pot</span><small>{potById(r.pot).name}</small></button>
          <button onClick={() => openSheet({ kind: 'rename', back: 'more' })}><IconPen /><span>Rename plant</span></button>
        </div>
      )}
      <p className="sec">Sky time <small>{ui.previewHour === null ? 'Live' : fmtHour(h)}</small></p>
      <div className="panel">
        <input type="range" min={0} max={23.75} step={0.25} value={(ui.previewHour ?? clockHour()).toFixed(2)} aria-label="Preview time of day" onChange={(e) => setPreviewHour(+e.target.value)} />
        <div className="row"><button className="btn" onClick={() => setPreviewHour(null)}>Back to live time</button></div>
      </div>
      <p className="sec">Demo <small>test streaks without waiting</small></p>
      <div className="panel"><div className="row" style={{ margin: 0 }}>
        <button className="btn" onClick={() => advance(1)}>Next day</button>
        <button className="btn" onClick={() => advance(3)}>Skip 2 days</button>
        <button className="btn" onClick={growDemo}>Grow +3 days</button>
      </div></div>
      <p className="sec">Danger zone</p>
      <div className="menu">
        {r && <button className="danger" onClick={() => openSheet({ kind: 'remove', back: 'more' })}><IconTrash /><span>Remove {r.name}</span></button>}
        <button className="danger" onClick={() => openSheet({ kind: 'reset', back: 'more' })}><IconReset /><span>Start over</span></button>
      </div>
    </SheetFrame>
  );
}

function Guide() {
  const r = current(); if (!r) return null;
  const p = defOf(r);
  return (
    <SheetFrame title={`Growing ${p.name.toLowerCase()}`} back="more">
      <div className="gi"><b>Sunlight</b><p>{p.sun}</p></div>
      <div className="gi"><b>Soil</b><p>{p.soil}</p></div>
      <div className="gi"><b>Water</b><p>{p.water}</p></div>
      <div className="gi"><b>Grower's tip</b><p>{p.tip}</p></div>
      <div className="gi warn"><b>Common mistake</b><p>{p.mistake}</p></div>
    </SheetFrame>
  );
}

function Rename() {
  const r = current();
  const [v, setV] = useState(r?.name ?? '');
  if (!r) return null;
  return (
    <SheetFrame title="Rename plant" back="more" foot={<button className="btn pri" onClick={() => rename(v)}>Save name</button>}>
      <label className="field" htmlFor="rn">Name<input id="rn" maxLength={18} value={v} autoComplete="off" onChange={(e) => setV(e.target.value)} /></label>
    </SheetFrame>
  );
}

const DangerBtn = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button className="btn pri" style={{ background: 'var(--bad)', color: '#fff' }} onClick={onClick}>{label}</button>
);
function Remove() {
  const r = current(); if (!r) return null;
  return (
    <SheetFrame title={`Remove ${r.name}?`} back="more" foot={<><button className="btn" onClick={() => openSheet({ kind: 'more' })}>Keep it</button><DangerBtn label="Remove" onClick={removeCurrent} /></>}>
      <p className="hint">{r.name} and its streak will be removed from your garden. This cannot be undone.</p>
    </SheetFrame>
  );
}
function Reset() {
  return (
    <SheetFrame title="Start over?" back="more" foot={<><button className="btn" onClick={() => openSheet({ kind: 'more' })}>Cancel</button><DangerBtn label="Start over" onClick={startOver} /></>}>
      <p className="hint">This clears every plant, your shelf and your saved water. It cannot be undone.</p>
    </SheetFrame>
  );
}

function Picker() {
  const { game } = useStore();
  const first = !game.plants.length && !game.grown.length;
  return (
    <SheetFrame title={first ? 'Choose your first seed' : 'Choose a seed'} wide>
      <p className="hint" style={{ marginBottom: 14 }}>Each plant drinks differently. Learn its rhythm, then keep it alive one day at a time.</p>
      <div className="pick">
        {PLANTS.map((p) => (
          <button key={p.id} className="pc" onClick={() => openSheet({ kind: 'plant', species: p.id, back: 'picker' })}>
            <Art svg={miniPot(p, 'terra')} />
            <b>{p.name}</b>
            <small>Water {p.every === 1 ? 'daily' : `every ${p.every} days`}<br />{p.days} days to grow</small>
            <span className="lvl" aria-label={`Difficulty ${p.lvl} of 3`}>{[1, 2, 3].map((i) => <i key={i} className={i <= p.lvl ? 'on' : ''} />)}</span>
          </button>
        ))}
      </div>
    </SheetFrame>
  );
}

function PotGrid({ sel, onPick }: { sel: string; onPick: (id: string) => void }) {
  return (
    <div className="potg">
      {POTS.map((q) => (
        <button key={q.id} className={'po' + (q.id === sel ? ' sel' : '')} aria-pressed={q.id === sel} onClick={() => onPick(q.id)}>
          <Art svg={potOnly(q.id)} /><span>{q.name}</span>
        </button>
      ))}
    </div>
  );
}

function PlantStep({ species }: { species: string }) {
  const p = plantById(species);
  const [pot, setPot] = useState('terra');
  const [name, setName] = useState(p.id === 'tulsi' ? 'Tulsi' : p.name.split(' ').pop()!);
  return (
    <SheetFrame title={p.name} back="picker" wide foot={<button className="btn pri" onClick={() => plantSeed(p.id, name, pot)}>Plant the seed</button>}>
      <div className="s2">
        <div className="prev"><Art svg={miniPot(p, pot)} /></div>
        <div>
          <p className="hint" style={{ marginBottom: 10 }}>{p.sci} · {p.dose} free drops each day</p>
          <div className="facts">
            <div className="gi"><b>Sunlight</b><p>{p.sun}</p></div>
            <div className="gi"><b>Water</b><p>{p.water}</p></div>
            <div className="gi warn"><b>Watch out</b><p>{p.mistake}</p></div>
          </div>
          <p className="sec">Choose a pot</p>
          <PotGrid sel={pot} onPick={setPot} />
          <p className="sec">Name it</p>
          <label className="field"><input maxLength={18} value={name} autoComplete="off" aria-label="Plant name" onChange={(e) => setName(e.target.value)} /></label>
        </div>
      </div>
    </SheetFrame>
  );
}

function Repot() {
  const r = current();
  const [pot, setPot] = useState(r?.pot ?? 'terra');
  if (!r) return null;
  const p = defOf(r);
  return (
    <SheetFrame title={`Repot ${r.name}`} back="more" wide foot={<button className="btn pri" onClick={() => repot(pot)}>Use this pot</button>}>
      <div className="s2">
        <div className="prev"><Art svg={miniPot(p, pot, frac(r), r.health)} /></div>
        <div><p className="hint" style={{ marginBottom: 12 }}>A fresh pot changes the look, not the care.</p><PotGrid sel={pot} onPick={setPot} /></div>
      </div>
    </SheetFrame>
  );
}

function Revive() {
  const { game } = useStore();
  const r = current(); if (!r?.broken) return null;
  const cost = reviveCost(r), ok = game.reserve >= cost, b = r.broken;
  return (
    <SheetFrame title="Your streak is slipping" foot={<><button className="btn" onClick={letStreakReset}>Let it reset</button><button className="btn pri" disabled={!ok} onClick={reviveCurrent}>Revive · {cost}</button></>}>
      <p className="hint" style={{ marginBottom: 12 }}>{r.name} missed {plural(b.missed, 'day')} of care. Spend saved water to keep the {b.streak}-day streak, or let it start again.</p>
      <Bar label="Cost" v={Math.min(100, (game.reserve / cost) * 100)} color="var(--water)" />
      <p className="hint" style={{ fontSize: 14 }}>You have {Math.round(game.reserve)} saved drops.{ok ? '' : ' Not enough to revive this time.'}</p>
    </SheetFrame>
  );
}

function Harvest() {
  const { ui } = useStore();
  const g = ui.sheet?.harvested; if (!g) return null;
  const p = plantById(g.id);
  return (
    <SheetFrame title={`${g.name} is fully grown`} foot={<><button className="btn" onClick={() => closeSheet()}>Done</button><button className="btn pri" onClick={() => openSheet({ kind: 'picker' })}>Plant something new</button></>}>
      <div className="prev" style={{ marginBottom: 12 }}><Art svg={miniPot(p, g.pot)} /></div>
      <p className="hint">You grew a {p.name.toLowerCase()} from seed in {g.days} days. It now rests on your shelf in the garden, and you earned +30 saved water.</p>
    </SheetFrame>
  );
}
