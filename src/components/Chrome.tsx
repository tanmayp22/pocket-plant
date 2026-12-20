import { useEffect, useState } from 'react';
import { defOf, frac, modeOf, stageName, stageOf } from '../game/rules';
import { current, mainAction, openSheet, pourAnyway, today, toggleSheet, useStore } from '../store/store';
import { Drop, Flame, IconGarden, IconMore, IconProgress, Jar } from './icons';

/** Top bar: plant name (opens the garden), plant dots, water + streak stats, More button. */
export function Hud() {
  const { game, ui } = useStore();
  const r = current(), p = r ? defOf(r) : null;
  return (
    <div className="hud">
      <button className="who" aria-label="Open your garden" onClick={() => openSheet({ kind: 'garden' })}>
        <small>Pocket Garden</small>
        <b>{r ? r.name : 'Empty pot'}</b>
        <span>{r && p ? `${p.name} · day ${today() - r.planted + 1} · ${stageName(stageOf(frac(r)), p)}` : 'Pick a seed to begin'}</span>
        {game.plants.length > 1 && <div className="dots">{game.plants.map((x) => <i key={x.uid} className={x.uid === game.cur ? 'on' : ''} />)}</div>}
      </button>
      <div className="right">
        <div className="stats glass">
          <div className="st" title="Free water for this plant today"><Drop /><span>{Math.round(r?.can ?? 0)}</span></div>
          <div className="st" title="Saved water"><Jar /><span>{Math.round(game.reserve)}</span></div>
          <div className="st" title="Day streak"><Flame /><span>{r?.streak ?? 0}</span></div>
        </div>
        <button className="morebtn glass" aria-label="More options" aria-pressed={ui.sheet?.kind === 'more'} onClick={() => toggleSheet('more')}><IconMore /></button>
      </div>
    </div>
  );
}

const LABEL = { none: 'Plant a seed', broken: 'Save streak', grown: 'Move to shelf', done: 'Done today', pour: 'Pour', check: 'Check soil' } as const;

/** Status chip + footer dock with Progress | main action | Garden. */
export function Footer() {
  const { ui } = useStore();
  const m = modeOf(current(), today());
  const tone = m.k === 'check' || m.k === 'none' || m.k === 'grown' ? ' alt' : m.k === 'broken' ? ' warn' : '';
  return (
    <>
      <div className={`status glass ${m.cls}`}>
        <i /><span>{m.chip}</span>
        {m.k === 'check' && <button onClick={pourAnyway}>Pour anyway</button>}
      </div>
      <nav className="dock glass" aria-label="Main">
        <button className="tab" aria-pressed={ui.sheet?.kind === 'progress'} onClick={() => toggleSheet('progress')}><IconProgress />Progress</button>
        <button className={'pour' + tone} disabled={m.k === 'done' || ui.busy} onClick={mainAction}><Drop size={22} fill="currentColor" /><span>{LABEL[m.k]}</span></button>
        <button className="tab" aria-pressed={ui.sheet?.kind === 'garden'} onClick={() => toggleSheet('garden')}><IconGarden />Garden</button>
      </nav>
    </>
  );
}

export function Toast() {
  const { ui } = useStore();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!ui.toast) { setShow(false); return; }
    setShow(true);
    const id = setTimeout(() => setShow(false), 3000);
    return () => clearTimeout(id);
  }, [ui.toast]);
  return <div className={'toast' + (show ? ' show' : '')} role="status" aria-live="polite">{ui.toast?.msg}</div>;
}
