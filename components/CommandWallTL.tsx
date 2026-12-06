import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Sparkles, Radio, Cpu, ExternalLink, Activity } from 'lucide-react';

/**
 * Physical 2x2 Monitor Puzzle Wall — Quadrant 01 (Top-Left: TL)
 * Sits left of tech.t2os.app/wall (TR) and directly above studio.t2os.app/wall (BL).
 * Its Bottom-Right inner corner anchors the Top-Left quarter of the giant shared T2OS Core.
 */
export const CommandWallTL: React.FC = () => {
  const [eco, setEco] = useState<any>(null);
  const [phaseDeg, setPhaseDeg] = useState(() => ((Date.now() % 24000) / 24000) * 360);
  const [pulse, setPulse] = useState(() => 0.5 + 0.5 * Math.sin((Date.now() / 1600) * Math.PI));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const now = Date.now();
      setPhaseDeg(((now % 24000) / 24000) * 360);
      setPulse(0.5 + 0.5 * Math.sin((now / 1600) * Math.PI));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/system/ecosystem-health');
        const json = await res.json();
        if (json?.ok) setEco(json);
      } catch {}
    };
    void load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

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

  return (
    <div
      dir="rtl"
      className="relative min-h-screen w-full overflow-hidden bg-[#03060e] text-slate-100 flex flex-col justify-between p-6 sm:p-10 select-none"
      style={{ fontFamily: 'var(--t2-font-ar)' }}
    >
      <div className="absolute inset-0 t2-ambient-grid opacity-70 pointer-events-none" />
      <div
        className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full pointer-events-none blur-[110px]"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.2), transparent 70%)' }}
      />

      {/* Shared Central Core — Bottom-Right corner forms the TL Quarter of the 2x2 Cosmic Core */}
      <div className="absolute bottom-0 right-0 translate-x-1/2 translate-y-1/2 w-[520px] h-[520px] sm:w-[660px] sm:h-[660px] pointer-events-none">
        <div
          className="absolute inset-0 rounded-full border border-sky-400/40"
          style={{
            transform: `rotate(${phaseDeg}deg)`,
            boxShadow: `0 0 ${45 + pulse * 30}px rgba(56, 189, 248, ${0.24 + pulse * 0.16})`,
          }}
        />
        <div
          className="absolute inset-12 rounded-full border border-dashed border-cyan-300/35"
          style={{ transform: `rotate(${-phaseDeg * 1.4}deg)` }}
        />
        <div
          className="absolute inset-24 rounded-full"
          style={{
            background: `radial-gradient(circle, rgba(56,189,248,${0.34 + pulse * 0.18}), rgba(14,165,233,0.08) 60%, transparent 75%)`,
          }}
        />
      </div>

      {/* Horizontal & Vertical Seam Alignment Lines */}
      <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-l from-sky-400/50 via-sky-400/15 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-t from-sky-400/50 via-sky-400/15 to-transparent pointer-events-none" />

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between gap-4 max-w-2xl">
        <div className="t2-obsidian-pill rounded-2xl px-4 py-2.5 flex items-center gap-3">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8]" />
          <div>
            <div className="text-[11px] font-mono text-sky-300 tracking-widest">QUADRANT TL • 01 • T2OS.APP</div>
            <h1 className="text-lg sm:text-2xl font-black text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sky-400" />
              T2OS Core — العقل التنفيذي (جارفس)
            </h1>
          </div>
        </div>
        <button
          onClick={toggleFullscreen}
          className="t2-obsidian-pill rounded-xl p-2.5 text-slate-300 hover:text-white cursor-pointer"
          title="ملء الشاشة"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Ecosystem Core Telemetry */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mb-auto mt-8">
        <div className="t2-obsidian-panel rounded-2xl p-4">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-sky-400" />
            النظام البيئي
          </div>
          <div className="text-xl font-black text-white mt-1.5">{eco?.ok ? 'متناغم بالكامل' : 'جاري الفحص'}</div>
          <div className="text-[11px] text-sky-300 mt-1">
            Studio: {eco?.titoStudio?.latencyMs ?? '—'}ms • Sales: {eco?.t2Agent?.latencyMs ?? '—'}ms
          </div>
        </div>

        <div className="t2-obsidian-panel rounded-2xl p-4">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            البراندات والقنوات
          </div>
          <div className="text-xl font-black text-white mt-1.5">
            {eco?.brandTokensSummary?.totalBrands ?? '—'} براند
          </div>
          <div className="text-[11px] text-emerald-300 mt-1">
            {eco?.agentHealth?.brandsCount ?? 0} واتساب • {eco?.brandTokensSummary?.brandsWithTokens ?? 0} سوشيال
          </div>
        </div>

        <div className="t2-obsidian-panel rounded-2xl p-4">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            موارد الخادم
          </div>
          <div className="text-xl font-black text-white mt-1.5">
            {eco?.systemResources?.diskFreeGb ? `${eco.systemResources.diskFreeGb} GB متاح` : 'نشط'}
          </div>
          <div className="text-[11px] text-slate-300 mt-1">
            RAM: {eco?.systemResources?.memoryRssMb ?? '—'} MB
          </div>
        </div>
      </div>

      {/* Quick Puzzle Quadrant Links */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-white/10 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-300">أركان جدار البازل (2×2):</span>
          <a href="https://t2os.app/wall" className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">TL•01 Core</a>
          <a href="https://tech.t2os.app/wall" target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded bg-white/5 hover:bg-indigo-500/20 text-indigo-300 inline-flex items-center gap-1">
            TR•02 Tech <ExternalLink className="w-2.5 h-2.5" />
          </a>
          <a href="https://studio.t2os.app/wall" target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded bg-white/5 hover:bg-cyan-500/20 text-cyan-300 inline-flex items-center gap-1">
            BL•03 Studio <ExternalLink className="w-2.5 h-2.5" />
          </a>
          <a href="https://sales.t2os.app/wall" target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded bg-white/5 hover:bg-emerald-500/20 text-emerald-300 inline-flex items-center gap-1">
            BR•04 Sales <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
        <span className="font-mono text-sky-300/80">SYNC CLOCK LOCK • {Math.round(phaseDeg)}°</span>
      </div>
    </div>
  );
};

export default CommandWallTL;
