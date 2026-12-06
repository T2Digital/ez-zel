import React, { useEffect, useRef, useState } from 'react';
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

function renderQuadrantCoreCanvas(
  canvas: HTMLCanvasElement,
  corner: 'TL' | 'TR' | 'BL' | 'BR',
  primaryRgb: string,
  secondaryRgb: string
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const cx = corner === 'TL' || corner === 'BL' ? w : 0;
  const cy = corner === 'TL' || corner === 'TR' ? h : 0;
  const R = Math.min(w, h) * 0.88;
  const now = Date.now();
  const baseRad = ((now % 24000) / 24000) * Math.PI * 2;
  const fastRad = ((now % 9000) / 9000) * Math.PI * 2;
  const revRad = -((now % 16000) / 16000) * Math.PI * 2;
  const pulse = 0.5 + 0.5 * Math.sin((now / 1600) * Math.PI);

  // 1. Ambient Nebula Core Glow spanning 95% of R
  const grad = ctx.createRadialGradient(cx, cy, R * 0.04, cx, cy, R);
  grad.addColorStop(0, `rgba(255,255,255,${0.48 + pulse * 0.22})`);
  grad.addColorStop(0.18, `rgba(${primaryRgb},${0.52 + pulse * 0.18})`);
  grad.addColorStop(0.45, `rgba(${secondaryRgb},${0.22 + pulse * 0.1})`);
  grad.addColorStop(0.78, `rgba(${primaryRgb},0.06)`);
  grad.addColorStop(1, 'rgba(3,6,14,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // 2. Synchronized Expanding Shockwave Pulses every 3000ms across all 4 monitors
  for (let i = 0; i < 3; i++) {
    const wave = ((now + i * 1000) % 3000) / 3000;
    const waveR = R * (0.1 + wave * 0.96);
    const alpha = Math.pow(1 - wave, 1.5) * 0.55;
    ctx.strokeStyle = `rgba(${primaryRgb},${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.5 - wave * 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Five Concentric Rotating Segmented HUD Rings
  const ringDefs = [
    { frac: 0.96, rot: baseRad, width: 2.4, dash: [38, 16, 12, 16], alpha: 0.65, color: primaryRgb },
    { frac: 0.84, rot: revRad, width: 1.6, dash: [14, 10], alpha: 0.48, color: secondaryRgb },
    { frac: 0.72, rot: baseRad * 1.25, width: 3.0, dash: [72, 24, 18, 24], alpha: 0.72, color: primaryRgb },
    { frac: 0.56, rot: revRad * 1.4, width: 1.4, dash: [6, 10], alpha: 0.42, color: secondaryRgb },
    { frac: 0.39, rot: fastRad * 0.6, width: 2.2, dash: [44, 14], alpha: 0.68, color: primaryRgb },
  ];
  for (const ring of ringDefs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ring.rot);
    ctx.strokeStyle = `rgba(${ring.color},${ring.alpha})`;
    ctx.lineWidth = ring.width;
    ctx.setLineDash(ring.dash);
    ctx.shadowColor = `rgba(${ring.color},0.7)`;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, R * ring.frac, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Precision Degree Tick Crown around 0.64R
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(baseRad * 0.5);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = R * 0.62;
    const r1 = R * (major ? 0.67 : 0.642);
    ctx.strokeStyle = major ? `rgba(255,255,255,0.55)` : `rgba(${secondaryRgb},0.28)`;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Rotating Sweeping Radar Beam Crossing All 4 Quadrants in Exact Time Sync
  for (let b = 0; b < 2; b++) {
    const beamAngle = baseRad + b * Math.PI;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 0.97, beamAngle - 0.22, beamAngle);
    ctx.closePath();
    const beamGrad = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 0.97);
    beamGrad.addColorStop(0, `rgba(${primaryRgb},0.34)`);
    beamGrad.addColorStop(1, `rgba(${primaryRgb},0)`);
    ctx.fillStyle = beamGrad;
    ctx.fill();
    ctx.restore();
  }

  // 6. Three Glowing Photon Satellites Orbiting Across Physical Monitor Seams (0..2PI)
  const satellites = [
    { radius: R * 0.96, angle: fastRad, size: 6.5, color: '255,255,255' },
    { radius: R * 0.72, angle: revRad + 1.2, size: 5.5, color: secondaryRgb },
    { radius: R * 0.39, angle: fastRad * 1.5 + 2.4, size: 5.0, color: primaryRgb },
  ];
  for (const sat of satellites) {
    // Glowing comet tail arc
    ctx.save();
    ctx.strokeStyle = `rgba(${sat.color},0.85)`;
    ctx.lineWidth = 3.2;
    ctx.shadowColor = `rgba(${primaryRgb},0.95)`;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, sat.radius, sat.angle - 0.32, sat.angle);
    ctx.stroke();
    // Bright photon orb
    const sx = cx + Math.cos(sat.angle) * sat.radius;
    const sy = cy + Math.sin(sat.angle) * sat.radius;
    ctx.fillStyle = `rgb(${sat.color})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sat.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let lastUiSync = 0;
    const tick = () => {
      if (canvasRef.current) {
        renderQuadrantCoreCanvas(canvasRef.current, 'TL', '56,189,248', '34,211,238');
      }
      const now = Date.now();
      if (now - lastUiSync > 90) {
        lastUiSync = now;
        setPhaseDeg(((now % 24000) / 24000) * 360);
      }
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
  const isMatrix = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('matrix') === '1';

  return (
    <div
      dir="rtl"
      className={`relative h-screen w-full overflow-hidden bg-[#03060e] text-slate-100 flex flex-col justify-between select-none ${
        isMatrix ? 'p-3 sm:p-4' : 'p-5 sm:p-8'
      }`}
      style={{ fontFamily: 'var(--t2-font-ar)' }}
    >
      <div className="absolute inset-0 t2-ambient-grid opacity-80 pointer-events-none" />
      <div
        className="absolute -top-28 -left-28 w-[540px] h-[540px] rounded-full pointer-events-none blur-[120px]"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.22), transparent 70%)' }}
      />

      {/* Massive Shared Synchronized 60fps Canvas Core — Bottom-Right Corner (TL Quarter of 2x2 Cosmic Core) */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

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
          {!isMatrix && (
            <button
              onClick={toggleFullscreen}
              className="t2-obsidian-pill rounded-xl p-3 text-slate-300 hover:text-white cursor-pointer"
              title="ملء الشاشة"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* 4-Pillar Status Matrix */}
        <div className={`grid grid-cols-2 sm:grid-cols-4 w-full lg:w-auto lg:min-w-[600px] ${isMatrix ? 'gap-2' : 'gap-3'}`}>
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
      <div className={`relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-3 my-auto ${isMatrix ? 'py-1.5' : 'py-4'}`}>
        <div className="sm:col-span-7 sm:col-start-6 space-y-2.5">
          <div className={`t2-obsidian-panel rounded-2xl border-sky-400/25 ${isMatrix ? 'p-3 space-y-1.5' : 'p-4 space-y-2.5'}`}>
            <div className="flex items-center justify-between text-xs font-black text-sky-200">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-sky-400" />
                تدفق التواصل الحي بين الإدارات الأربع (Live Mesh Telemetry)
              </span>
              <span className="text-[10px] font-mono text-emerald-300">
                {summary?.totalBrands ?? 0} BRANDS • {summary?.diskFreeGb ?? '—'} GB FREE
              </span>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-hidden">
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
                .slice(0, isMatrix ? 2 : 4)
                .map((ev: any) => (
                  <div
                    key={ev.id}
                    className={`t2-obsidian-pill rounded-xl px-3 flex items-center justify-between gap-2 text-[11px] ${isMatrix ? 'py-1.5' : 'py-2'}`}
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

          {!isMatrix && (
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
          )}
        </div>
      </div>

      <div className={`relative z-10 flex items-center justify-between border-t border-white/10 text-[11px] text-slate-400 ${isMatrix ? 'pt-2' : 'pt-3'}`}>
        <span>نظام T2OS البيئي الذكي • T2 Digital • Powered by T2OS</span>
        <span className="font-mono text-sky-300/90">SYNC CLOCK LOCK • {Math.round(phaseDeg)}°</span>
      </div>
    </div>
  );
};
