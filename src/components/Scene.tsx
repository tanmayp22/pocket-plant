import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { defOf, frac, moisture } from '../game/rules';
import { buildScene } from '../scene/buildScene';
import { attachRuntime, detachRuntime, refreshNow } from '../scene/runtime';
import { moonPhase, nightness, setVB } from '../scene/sky';
import { current, dayOffset, hourNow, isBusy, step, today, useStore } from '../store/store';

/**
 * The full-screen terrace. React rebuilds the SVG when game state changes (or every minute);
 * scene/runtime.ts animates it between rebuilds. Swipe left/right to switch plants.
 */
export function Scene() {
  const ref = useRef<SVGSVGElement>(null);
  const { version, ui } = useStore();
  const [minute, setMinute] = useState(0);

  useEffect(() => {
    attachRuntime(ref.current!, { hour: hourNow, offset: dayOffset, busy: isBusy });
    const id = setInterval(() => setMinute((m) => m + 1), 60_000);
    const onResize = () => { if (ref.current) { setVB(ref.current); refreshNow(); } };
    window.addEventListener('resize', onResize);
    return () => { detachRuntime(); clearInterval(id); window.removeEventListener('resize', onResize); };
  }, []);

  useLayoutEffect(() => {
    const svg = ref.current!;
    if (isBusy()) return; // never rebuild mid-pour
    const r = current(), h = hourNow();
    document.body.classList.toggle('night', nightness(h) > 0.5);
    setVB(svg);
    svg.innerHTML = buildScene({
      hour: h, plant: r ? defOf(r) : null, f: frac(r), health: r?.health ?? 85,
      pot: r?.pot ?? 'terra', moist: moisture(r, today()), moonPhase: moonPhase(dayOffset()),
    });
    refreshNow();
  }, [version, minute, ui.previewHour]);

  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <svg
      id="scene" ref={ref} viewBox="0 0 1600 1240" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label="A potted plant on a rooftop terrace"
      onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        const s = start.current; start.current = null; if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 60 && Math.abs(dy) < 60) step(dx < 0 ? 1 : -1);
      }}
    />
  );
}
