import React from 'react';
import { Car, Monitor, MousePointer, ShieldCheck, Sparkles, Terminal, X } from 'lucide-react';

export interface JarvisExecutiveBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  executiveRunning: boolean;
  executiveUrl: string;
  executiveScreenshot: string | null;
  executiveLogs: { time: string; msg: string; type: string }[];
  isClickingCursor: boolean;
  cursorPos: { x: number; y: number };
  handleRunExecutiveBrowser: (scenario: string, customUrl?: string) => void;
}

export const JarvisExecutiveBrowserModal: React.FC<JarvisExecutiveBrowserModalProps> = ({
  isOpen,
  onClose,
  executiveRunning,
  executiveUrl,
  executiveScreenshot,
  executiveLogs,
  isClickingCursor,
  cursorPos,
  handleRunExecutiveBrowser,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-4 md:inset-10 z-[60] bg-[#020512]/98 border-2 border-amber-500/50 rounded-3xl shadow-[0_0_100px_rgba(245,158,11,0.35)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
      {/* Browser Header Bar */}
      <div className="flex items-center justify-between px-6 py-3 bg-[#060c24] border-b border-amber-500/30">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm md:text-base font-black text-white flex items-center gap-2">
              الأجنت التنفيذي المستقل • Autonomous Executive Browser (Chromium Actuator)
              <span className="text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded-full font-mono">
                LIVE EYE & HANDS
              </span>
            </h2>
            <p className="text-xs text-white/60">
              متصفح سيادي مستقل ينفذ الضغط الفعلي على الأزرار وتعبئة الاستمارات وحجز الخدمات آلياً
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 border border-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Scenario Triggers Bar */}
      <div className="flex items-center justify-between px-6 py-2.5 bg-[#030718] border-b border-white/10 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs text-amber-400 font-bold">السيناريوهات التنفيذية:</span>
          <button
            onClick={() => handleRunExecutiveBrowser('alkhedr_booking')}
            disabled={executiveRunning}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <Car className="w-3.5 h-3.5" />
            حجز سيارة تويوتا (الخضر VIP)
          </button>
          <button
            onClick={() => handleRunExecutiveBrowser('clean_master_booking')}
            disabled={executiveRunning}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            حجز معاينة (كلين ماستر)
          </button>
          <button
            onClick={() => handleRunExecutiveBrowser('admin_audit')}
            disabled={executiveRunning}
            className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            فحص الواتساب (T2-Agent Admin)
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-cyan-300">
            {executiveRunning ? '⏳ جاري التنفيذ الفعلي...' : '🟢 جاهز للإطلاق'}
          </span>
        </div>
      </div>

      {/* Browser Cockpit Viewport & Live Canvas */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-hidden bg-black/60">
        {/* Viewport Canvas (8 Cols) */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border-2 border-cyan-500/40 overflow-hidden bg-[#070b18] relative">
          <div className="flex items-center gap-2 px-4 py-2 bg-[#0b132b] border-b border-cyan-500/20 text-xs font-mono text-white/70">
            <span className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500/80" />
            </span>
            <span className="bg-black/60 px-3 py-1 rounded-lg text-cyan-300 border border-white/5 flex-1 truncate">
              🔒 {executiveUrl}
            </span>
            <span className="text-[10px] text-cyan-400 bg-cyan-500/20 px-2 py-0.5 rounded">HEADLESS CHROMIUM</span>
          </div>

          <div className="flex-1 relative flex items-center justify-center p-2 overflow-hidden bg-slate-950">
            {executiveScreenshot ? (
              <img
                src={`data:image/jpeg;base64,${executiveScreenshot}`}
                alt="Autonomous Browser Stream"
                className="w-full h-full object-contain rounded-xl shadow-2xl"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                <Monitor className="w-16 h-16 text-cyan-400/40 animate-pulse" />
                <p className="text-sm font-bold text-white/80">شاشة المتصفح التنفيذي جاهزة لبدء العملية</p>
                <p className="text-xs text-white/40 max-w-md">
                  اضغط على أحد السيناريوهات بالأعلى، وسيقوم محرك Chromium المستقل بفتح الصفحة، تحريك المؤشر، والضغط على الأزرار الفعلية أمامك لايف.
                </p>
              </div>
            )}

            {executiveRunning && (
              <div
                className={`absolute z-20 pointer-events-none transition-all duration-300 flex items-center gap-1 ${
                  isClickingCursor ? 'scale-125' : 'scale-100'
                }`}
                style={{ top: `${cursorPos.y}%`, left: `${cursorPos.x}%` }}
              >
                <div className="w-7 h-7 rounded-full border-2 border-amber-400 bg-amber-500/40 flex items-center justify-center shadow-[0_0_20px_#f59e0b] animate-ping absolute" />
                <MousePointer className="w-6 h-6 text-amber-300 fill-amber-400 drop-shadow-[0_0_10px_#f59e0b]" />
                <span className="text-[10px] font-mono font-bold bg-black/90 text-amber-300 px-2 py-0.5 rounded border border-amber-500/50 shadow">
                  JARVIS_ACTUATOR
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Live Execution Logs & DOM Inspect (4 Cols) */}
        <div className="lg:col-span-4 flex flex-col rounded-2xl border border-amber-500/30 bg-[#04081c] p-4 overflow-hidden shadow-inner">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-amber-500/20 text-xs font-mono font-bold text-amber-400">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-4 h-4" />
              سجل الأجنت التنفيذي اللحظي
            </span>
            <span className="text-[10px] text-cyan-400">PUPPETEER OK</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 scrollbar-none font-mono text-xs text-white/80 leading-relaxed">
            {executiveLogs.length > 0 ? (
              executiveLogs.map((log, idx) => (
                <div key={idx} className="p-2 rounded-xl bg-black/50 border border-white/5 space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] text-amber-400/80">
                    <span>[{log.time}]</span>
                    <span className="uppercase text-[9px] bg-white/5 px-1.5 py-0.2 rounded">{log.type}</span>
                  </div>
                  <p className="text-cyan-200 text-xs font-sans">{log.msg}</p>
                </div>
              ))
            ) : (
              <div className="text-white/40 text-xs p-4 text-center">
                بانتظار تشغيل سيناريو تنفيذي لعرض الخطوات اللحظية ومسارات عناصر DOM...
              </div>
            )}
          </div>

          <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center justify-between">
            <span>زمن الاستجابة والتنفيذ:</span>
            <span className="font-mono font-bold text-white">~2,400ms</span>
          </div>
        </div>
      </div>
    </div>
  );
};
