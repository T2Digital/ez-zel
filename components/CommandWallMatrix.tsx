import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, RefreshCw, Home } from 'lucide-react';

/**
 * Unified 2x2 Zero-Seam Command Wall Matrix (/wall-matrix)
 * Combines TL (t2os.app/wall), TR (tech.t2os.app/wall), BL (studio.t2os.app/wall), and BR (sales.t2os.app/wall)
 * into a borderless cinema viewport. Press F11 or F to toggle true fullscreen.
 */
export const CommandWallMatrix: React.FC = () => {
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {}
  };

  useEffect(() => {
    const bumpHud = () => {
      setShowHud(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setShowHud(false), 2500);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        void toggleFullscreen();
      }
      bumpHud();
    };

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    bumpHud();
    window.addEventListener('mousemove', bumpHud);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      window.removeEventListener('mousemove', bumpHud);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  return (
    <div dir="ltr" className="fixed inset-0 w-screen h-screen bg-[#03060e] overflow-hidden select-none">
      <div className="grid grid-cols-2 grid-rows-2 gap-0 w-full h-full">
        <iframe
          key={`tl-${reloadKey}`}
          src="/wall"
          title="T2OS Core TL"
          className="w-full h-full border-0 block bg-[#03060e]"
          allow="fullscreen"
        />
        <iframe
          key={`tr-${reloadKey}`}
          src="https://tech.t2os.app/wall"
          title="T2 Tech TR"
          className="w-full h-full border-0 block bg-[#03060e]"
          allow="fullscreen"
        />
        <iframe
          key={`bl-${reloadKey}`}
          src="https://studio.t2os.app/wall"
          title="T2 Studio BL"
          className="w-full h-full border-0 block bg-[#03060e]"
          allow="fullscreen"
        />
        <iframe
          key={`br-${reloadKey}`}
          src="https://sales.t2os.app/wall"
          title="T2 Sales BR"
          className="w-full h-full border-0 block bg-[#03060e]"
          allow="fullscreen"
        />
      </div>

      {/* Auto-Hiding Floating Cinema Control Bar */}
      <div
        dir="rtl"
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3 py-2 rounded-2xl bg-[#040919]/90 border border-sky-400/35 backdrop-blur-2xl shadow-[0_16px_45px_rgba(0,0,0,0.75)] flex items-center gap-2 transition-opacity duration-300 ${
          showHud ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{ fontFamily: 'var(--t2-font-ar)' }}
      >
        <button
          type="button"
          onClick={toggleFullscreen}
          className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة السينمائي (F11)'}</span>
        </button>

        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
          <span>تحديث الكل</span>
        </button>

        <a
          href="/"
          className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
        >
          <Home className="w-3.5 h-3.5 text-indigo-300" />
          <span>العودة لـ T2OS</span>
        </a>
      </div>
    </div>
  );
};

export default CommandWallMatrix;
