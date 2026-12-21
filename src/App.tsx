import { useEffect } from 'react';
import { Footer, Hud, Toast } from './components/Chrome';
import { Scene } from './components/Scene';
import { SheetHost } from './sheets/Sheets';
import { initAccount } from './store/account';
import { boot, minuteTick, step, useStore } from './store/store';

export default function App() {
  const { ui } = useStore();
  useEffect(() => {
    boot();
    initAccount();
    const id = setInterval(minuteTick, 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ui.sheet) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ui.sheet]);
  return (
    <>
      <Scene />
      <Hud />
      <Footer />
      <SheetHost />
      <Toast />
    </>
  );
}
