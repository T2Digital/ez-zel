import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, RefreshCw, Home, Radio, Sparkles, Grid2x2 } from 'lucide-react';

type QuadKey = 'all' | 'tl' | 'tr' | 'bl' | 'br';

const QUADRANTS: Array<{
  key: Exclude<QuadKey, 'all'>;
  label: string;
  src: string;
  title: string;
  accent: string;
}> = [
  { key: 'tl', label: 'TL Core', src: '/wall?matrix=1', title: 'T2OS Core TL', accent: '#38bdf8' },
  { key: 'tr', label: 'TR Tech', src: 'https://tech.t2os.app/wall?matrix=1', title: 'T2 Tech TR', accent: '#818cf8' },
  { key: 'bl', label: 'BL Studio', src: 'https://studio.t2os.app/wall?matrix=1', title: 'T2 Studio BL', accent: '#22d3ee' },
  { key: 'br', label: 'BR Sales', src: 'https://sales.t2os.app/wall?matrix=1', title: 'T2 Sales BR', accent: '#34d399' },
];

/**
 * Unified 2x2 Zero-Seam Command Wall Matrix (/wall-matrix)
 * - Embeds TL/TR/BL/BR in compact ?matrix=1 mode (zero center overlap, zero redundant FS buttons)
 * - Overlays a Holographic T2OS Core Emblem & Live Event Pulse at intersection (50%, 50%)
 * - Supports 1-Click / Hotkey (1-4, 0) Focus Mode without reloading iframes
 */
export const CommandWallMatrix: React.FC = () => {
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusedQuad, setFocusedQuad] = useState<QuadKey>('all');
  const [showHud, setShowHud] = useState(false);
  const [pulseBurst, setPulseBurst] = useState(false);
  const [liveToast, setLiveToast] = useState<{ source: string; target: string; summary: string } | null>(null);
  const lastEventIdRef = useRef<string | null>(null);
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
      hideTimerRef.current = window.setTimeout(() => setShowHud(false), 2600);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') void toggleFullscreen();
      else if (e.key === '1') setFocusedQuad('tl');
      else if (e.key === '2') setFocusedQuad('tr');
      else if (e.key === '3') setFocusedQuad('bl');
      else if (e.key === '4') setFocusedQuad('br');
      else if (e.key === '0' || e.key === 'Escape') setFocusedQuad('all');
      bumpHud();
    };

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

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

  // Poll /api/wall/summary every 12s to fire center shockwave ripple + cinema event banner on new events
  useEffect(() => {
    let toastTimer: number | null = null;
    let burstTimer: number | null = null;

    const poll = async () => {
      try {
        const res = await fetch('/api/wall/summary');
        if (!res.ok) return;
        const json = await res.json();
        const top = Array.isArray(json?.recentEvents) ? json.recentEvents[0] : null;
        if (!top?.id) return;
        if (lastEventIdRef.current && lastEventIdRef.current !== top.id) {
          setPulseBurst(true);
          setLiveToast({
            source: String(top.source || 'T2OS Core'),
            target: String(top.target || 'Mesh'),
            summary: String(top.summary || ''),
          });
          if (burstTimer) window.clearTimeout(burstTimer);
          burstTimer = window.setTimeout(() => setPulseBurst(false), 1800);
          if (toastTimer) window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => setLiveToast(null), 4200);
        }
        lastEventIdRef.current = top.id;
      } catch {}
    };

    void poll();
    const timer = window.setInterval(poll, 12000);
    return () => {
      window.clearInterval(timer);
      if (toastTimer) window.clearTimeout(toastTimer);
      if (burstTimer) window.clearTimeout(burstTimer);
    };
  }, []);

  return (
    <div dir="ltr" className="fixed inset-0 w-screen h-screen bg-[#03060e] overflow-hidden select-none">
      {/* Keep all 4 iframes mounted permanently so focus toggles never lose canvas/data state */}
      <div className={focusedQuad === 'all' ? 'grid grid-cols-2 grid-rows-2 gap-0 w-full h-full' : 'w-full h-full'}>
        {QUADRANTS.map((q) => {
          const isVisible = focusedQuad === 'all' || focusedQuad === q.key;
          const isFocused = focusedQuad === q.key;
          return (
            <iframe
              key={`${q.key}-${reloadKey}`}
              src={q.src}
              title={q.title}
              className={
                isFocused
                  ? 'fixed inset-0 w-full h-full border-0 block bg-[#03060e] z-30'
                  : isVisible
                  ? 'w-full h-full border-0 block bg-[#03060e]'
                  : 'hidden'
              }
              allow="fullscreen"
            />
          );
        })}
      </div>

      {/* Showstopper Center Holographic T2OS Emblem at Intersection (50%, 50%) */}
      {focusedQuad === 'all' && (
        <div
          className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 flex items-center justify-center"
          style={{ fontFamily: 'var(--t2-font-ar)' }}
        >
          {/* Expanding Shockwave Halo */}
          <div
            className={`absolute rounded-full border border-sky-400/50 transition-all duration-1000 ${
              pulseBurst ? 'w-44 h-44 opacity-0 scale-150' : 'w-24 h-24 opacity-40 scale-100 animate-ping'
            }`}
            style={{ animationDuration: '3.2s' }}
          />
          {/* Outer Rotating Conic Orbital Ring */}
          <div
            className="w-20 h-20 rounded-full p-[1.5px] shadow-[0_0_38px_rgba(56,189,248,0.45)] animate-spin"
            style={{
              animationDuration: '14s',
              background: 'conic-gradient(from 0deg, #38bdf8, #818cf8, #34d399, #22d3ee, #38bdf8)',
            }}
          >
            <div className="w-full h-full rounded-full bg-[#03060e]/95" />
          </div>
          {/* Inner Crisp Obsidian Core Badge */}
          <div className="absolute w-[72px] h-[72px] rounded-full bg-[#03060e]/90 backdrop-blur-2xl border border-white/15 flex flex-col items-center justify-center shadow-[inset_0_0_20px_rgba(56,189,248,0.22)]">
            <div className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-400" />
              <span className="text-[12px] font-black tracking-widest text-white">T2OS</span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
              <span className="text-[8px] font-mono text-sky-300/90">LIVE MESH</span>
            </div>
          </div>
        </div>
      )}

      {/* Live Event Pulse Toast (Top-Center, Auto-Dismiss 4.2s) */}
      {liveToast && (
        <div
          dir="rtl"
          className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-xl px-4 py-2 rounded-2xl bg-[#040919]/92 border border-sky-400/45 backdrop-blur-2xl shadow-[0_14px_40px_rgba(0,0,0,0.75)] flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-300"
          style={{ fontFamily: 'var(--t2-font-ar)' }}
        >
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-bold text-white truncate">
            <span className="text-sky-300 font-mono">[{liveToast.source} ➔ {liveToast.target}]</span> {liveToast.summary}
          </span>
        </div>
      )}

      {/* Auto-Hiding Top-Center Cinema HUD Bar (Zero bottom-card overlap + 1-Click Quadrant Focus) */}
      <div
        dir="rtl"
        className={`fixed top-3 left-1/2 -translate-x-1/2 z-50 px-2.5 py-1.5 rounded-2xl bg-[#040919]/88 border border-sky-400/35 backdrop-blur-2xl shadow-[0_16px_45px_rgba(0,0,0,0.8)] flex flex-wrap items-center justify-center gap-1.5 transition-opacity duration-300 ${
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
          <span>{isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة (F11)'}</span>
        </button>

        {/* Focus Switcher Pills */}
        <div className="flex items-center gap-1 px-1 border-x border-white/10">
          <button
            type="button"
            onClick={() => setFocusedQuad('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer transition ${
              focusedQuad === 'all' ? 'bg-white text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Grid2x2 className="w-3 h-3" />
            <span>2×2</span>
          </button>
          {QUADRANTS.map((q) => (
            <button
              key={q.key}
              type="button"
              onClick={() => setFocusedQuad((prev) => (prev === q.key ? 'all' : q.key))}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer transition ${
                focusedQuad === q.key ? 'text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
              style={focusedQuad === q.key ? { backgroundColor: q.accent } : undefined}
            >
              {q.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
          <span>تحديث</span>
        </button>

        <a
          href="/"
          className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
        >
          <Home className="w-3.5 h-3.5 text-indigo-300" />
          <span>T2OS</span>
        </a>
      </div>
    </div>
  );
};

export default CommandWallMatrix;
