import React, { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Sparkles,
  Radio,
  Cpu,
  ExternalLink,
  Activity,
  Server,
} from 'lucide-react';

/**
 * Physical 2x2 Monitor Puzzle Wall — Quadrant 01 (Top-Left: TL)
 * Sits left of tech.t2os.app/wall (TR) and directly above studio.t2os.app/wall (BL).
 * Its Bottom-Right inner corner anchors the Top-Left quarter of the giant shared T2OS Core.
 * Anti-void layout fills Top & Left cleanly away from the Bottom-Right quarter-core.
 */
export const CommandWallTL: React.FC = () => {
  const [summary, setSummary] = useState<any>(() => {
    try {
      const raw = localStorage.getItem('t2_core_wall_snapshot_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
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
        const res = await fetch('/api/wall/summary');
        const json = await res.json();
        if (json?.ok) {
          setSummary(json);
          try {
            localStorage.setItem('t2_core_wall_snapshot_v1', JSON.stringify(json));
          } catch {}
        }
      } catch {}
    };
    void load();
    const timer = setInterval(load, 10000);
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

  const eco = summary?.ecosystem || {};
  const events = Array.isArray(summary?.recentEvents) ? summary.recentEvents : [];

  return (
    <div
      dir="rtl"
      className="relative h-screen w-full overflow-hidden bg-[#03060e] text-slate-100 flex flex-col justify-between p-5 sm:p-8 select-none"
      style={{ fontFamily: 'var(--t2-font-ar)' }}
    >
      <div className="absolute inset-0 t2-ambient-grid opacity-80 pointer-events-none" />
      <div
        className="absolute -top-28 -left-28 w-[540px] h-[540px] rounded-full pointer-events-none blur-[120px]"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.22), transparent 70%)' }}
      />

      {/* Massive Shared Central Core — Bottom-Right Corner (TL Quarter of 2x2 Cosmic Core) */}
      <div className="absolute bottom-0 right-0 translate-x-1/2 translate-y-1/2 w-[min(78vh,78vw)] h-[min(78vh,78vw)] pointer-events-none">
        <div
          className="absolute inset-0 rounded-full border-2 border-sky-400/45"
          style={{
            transform: `rotate(${phaseDeg}deg)`,
            boxShadow: `0 0 ${70 + pulse * 45}px rgba(56, 189, 248, ${0.3 + pulse * 0.2})`,
          }}
        />
        <div
          className="absolute inset-[7%] rounded-full border border-dashed border-cyan-300/40"
          style={{ transform: `rotate(${-phaseDeg * 1.35}deg)` }}
        />
        <div
          className="absolute inset-[16%] rounded-full border border-sky-300/30"
          style={{
            transform: `rotate(${phaseDeg * 0.75}deg)`,
            boxShadow: 'inset 0 0 60px rgba(56,189,248,0.18)',
          }}
        />
        <div
          className="absolute inset-[27%] rounded-full"
          style={{
            background: `radial-gradient(circle, rgba(125,211,252,${0.5 + pulse * 0.25}), rgba(56,189,248,0.22) 48%, rgba(14,165,233,0.06) 72%, transparent 82%)`,
          }}
        />
      </div>

      {/* Animated Optical Data Conduits linking TL <-> BL (Bottom) & TL <-> TR (Right) */}
      <div className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-l from-sky-400/75 via-cyan-400/35 to-transparent pointer-events-none overflow-hidden">
        <div
          className="w-32 h-full bg-gradient-to-r from-transparent via-white to-sky-300"
          style={{ animation: 't2PacketFlowX 2.6s linear infinite' }}
        />
      </div>
      <div className="absolute inset-y-0 right-0 w-[2px] bg-gradient-to-t from-sky-400/75 via-cyan-400/35 to-transparent pointer-events-none overflow-hidden">
        <div
          className="h-32 w-full bg-gradient-to-b from-transparent via-white to-sky-300"
          style={{ animation: 't2PacketFlowY 2.7s linear infinite' }}
        />
      </div>

      {/* Top Row: Header + 4-Pillar Real Latency Strip */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="t2-obsidian-panel rounded-2xl px-4 py-3 flex items-center gap-3 border-sky-400/35">
            <span className="w-3 h-3 rounded-full bg-sky-400 shadow-[0_0_14px_#38bdf8] animate-pulse" />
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
            className="t2-obsidian-pill rounded-xl p-3 text-slate-300 hover:text-white cursor-pointer"
            title="ملء الشاشة"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* 4-Pillar Status Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto lg:min-w-[600px]">
          <div className="t2-obsidian-panel rounded-2xl p-3.5 border-sky-400/30">
            <div className="text-[10.5px] text-slate-400 flex items-center gap-1">
              <Radio className="w-3.5 h-3.5 text-sky-400" /> T2OS Core
            </div>
            <div className="text-base font-black text-white mt-1">{summary?.ok ? 'متناغم بالكامل' : 'نشط'}</div>
            <div className="text-[10px] text-sky-300 mt-0.5">RAM: {summary?.memoryRssMb ?? '—'} MB</div>
          </div>
          <div className="t2-obsidian-panel rounded-2xl p-3.5 border-indigo-400/25">
            <div className="text-[10.5px] text-slate-400">T2 Tech (TR)</div>
            <div className="text-base font-black text-indigo-300 mt-1">{eco?.t2Tech?.status || 'CONNECTED'}</div>
            <div className="text-[10px] text-slate-300 mt-0.5">{eco?.t2Tech?.latencyMs ?? '—'}ms • 7 قوالب</div>
          </div>
          <div className="t2-obsidian-panel rounded-2xl p-3.5 border-cyan-400/25">
            <div className="text-[10.5px] text-slate-400">T2 Studio (BL)</div>
            <div className="text-base font-black text-cyan-300 mt-1">{eco?.titoStudio?.status || 'CONNECTED'}</div>
            <div className="text-[10px] text-slate-300 mt-0.5">
              {eco?.titoStudio?.latencyMs ?? '—'}ms • {summary?.studioBrandsCount ?? summary?.totalBrands ?? '—'} براند
            </div>
          </div>
          <div className="t2-obsidian-panel rounded-2xl p-3.5 border-emerald-400/25">
            <div className="text-[10.5px] text-slate-400">T2 Sales (BR)</div>
            <div className="text-base font-black text-emerald-300 mt-1">{eco?.t2Agent?.status || 'CONNECTED'}</div>
            <div className="text-[10px] text-slate-300 mt-0.5">
              {eco?.t2Agent?.latencyMs ?? '—'}ms • {summary?.salesBrandsCount ?? '—'} براند
            </div>
          </div>
        </div>
      </div>

      {/* Left Mid Panel (Visual Left in RTL = Away from Bottom-Right Core!) */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 my-auto py-4">
        <div className="lg:col-span-6 lg:col-start-7 space-y-3">
          <div className="t2-obsidian-panel rounded-2xl p-4 space-y-2.5 border-sky-400/25">
            <div className="flex items-center justify-between text-xs font-black text-sky-200">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-sky-400" />
                تدفق التواصل الحي بين الإدارات الأربع (Live Mesh Telemetry)
              </span>
              <span className="text-[10px] font-mono text-emerald-300">
                {summary?.totalBrands ?? 0} BRANDS • {summary?.diskFreeGb ?? '—'} GB FREE
              </span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-hidden">
              {(events.length > 0
                ? events
                : [
                    {
                      id: 'mesh_ready',
                      source: 'T2OS Core',
                      target: 'Tech • Studio • Sales',
                      summary: 'مزامنة حزم البيانات والأوامر التنفيذية عبر المنظومة الرباعية نشطة',
                      timestamp: new Date().toISOString(),
                    },
                  ]
              )
                .slice(0, 4)
                .map((ev: any) => (
                  <div
                    key={ev.id}
                    className="t2-obsidian-pill rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="text-white/90 font-bold truncate">
                      <span className="text-sky-300 font-mono">[{ev.source} ➔ {ev.target}]</span> {ev.summary}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div className="t2-obsidian-panel rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-sky-400" />
              الربط الرباعي للشاشات (`2×2` Matrix)
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
              <a href="https://tech.t2os.app/wall" target="_blank" rel="noreferrer" className="t2-obsidian-pill px-2.5 py-1 rounded-lg text-indigo-300 flex items-center gap-1">
                TR•02 Tech <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a href="https://studio.t2os.app/wall" target="_blank" rel="noreferrer" className="t2-obsidian-pill px-2.5 py-1 rounded-lg text-cyan-300 flex items-center gap-1">
                BL•03 Studio <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a href="https://sales.t2os.app/wall" target="_blank" rel="noreferrer" className="t2-obsidian-pill px-2.5 py-1 rounded-lg text-emerald-300 flex items-center gap-1">
                BR•04 Sales <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 flex items-center gap-1">
                <Server className="w-2.5 h-2.5 text-sky-400" /> {summary?.connectedChannels ?? 0} قناة
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between pt-3 border-t border-white/10 text-[11px] text-slate-400">
        <span>نظام T2OS البيئي الذكي • T2 Digital • Powered by T2OS</span>
        <span className="font-mono text-sky-300/90">SYNC CLOCK LOCK • {Math.round(phaseDeg)}°</span>
      </div>
    </div>
  );
};
