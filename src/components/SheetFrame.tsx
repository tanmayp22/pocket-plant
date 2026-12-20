import { useEffect, useRef, useState, type ReactNode } from 'react';
import { closeSheet, isLocked, openSheet, type SheetKind } from '../store/store';
import { IconBack, IconClose } from './icons';

/** Dimmed backdrop that stays mounted while any sheet is open, so moving between sheets doesn't re-animate. */
export function Overlay({ children }: { children: ReactNode }) {
  const [inn, setIn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setIn(true)));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet(); };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(id); document.removeEventListener('keydown', onKey); };
  }, []);
  return <div className={'ov show' + (inn ? ' in' : '')} onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}>{children}</div>;
}

/**
 * Bottom sheet on phones, centred dialog from 720px up.
 * Fixed header (back, title, close), scrolling body, fixed footer for the main actions.
 */
export function SheetFrame(props: { title: string; back?: SheetKind; wide?: boolean; foot?: ReactNode; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  const locked = isLocked();
  useEffect(() => { body.current?.scrollTo(0, 0); }, [props.title]);
  return (
    <section className={'sheet' + (props.wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="grab" aria-hidden="true" />
      <header className="sh-h">
        {props.back && <button className="ib" id="shBack" aria-label="Back" onClick={() => openSheet({ kind: props.back! })}><IconBack /></button>}
        <h2>{props.title}</h2>
        {!locked && <button className="ib" aria-label="Close" onClick={() => closeSheet()}><IconClose /></button>}
      </header>
      <div className="sh-b" ref={body}>{props.children}</div>
      {props.foot && <footer className="sh-f">{props.foot}</footer>}
    </section>
  );
}
