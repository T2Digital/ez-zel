import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, X, ExternalLink, ChevronDown, ChevronUp, Square, Radio, Cpu } from 'lucide-react';
import type { JarvisVoicePhase } from './JarvisArcReactorCore';

export const FormattedJarvisReply: React.FC<{ text: string }> = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  const raw = String(text || '').trim();
  const isLong = raw.length > 320;
  const visibleText = isLong && !expanded ? `${raw.slice(0, 300)}...` : raw;

  const renderInline = (line: string) => {
    const tokenRe = /(\*\*[^*]+\*\*|\*[^*\n]+\*|https?:\/\/[^\s)<>\]"']+)/g;
    const parts = line.split(tokenRe);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-black text-cyan-200">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={idx} className="not-italic font-bold text-amber-200/95">
            {part.slice(1, -1)}
          </em>
        );
      }
      if (/^https?:\/\//i.test(part)) {
        const cleanHref = part.replace(/[.,،؛!؟]+$/, '');
        return (
          <a
            key={idx}
            href={cleanHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/35 underline decoration-cyan-400/60 font-bold break-all"
          >
            <span>{cleanHref.replace(/^https?:\/\//i, '').slice(0, 42)}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0 inline" />
          </a>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const lines = visibleText.split(/\r?\n/);

  return (
    <div className="space-y-1 text-xs text-white/95 leading-relaxed select-text">
      {lines.map((line, i) => {
        const trimmed = line.trim().replace(/^>+\s*/, '');
        if (!trimmed) return <div key={i} className="h-1" />;
        if (/^([-*•]|\d+[.)])\s+/.test(trimmed)) {
          const content = trimmed.replace(/^([-*•]|\d+[.)])\s+/, '');
          return (
            <div key={i} className="flex items-start gap-1.5 pr-1">
              <span className="text-cyan-400 font-black mt-0.5">•</span>
              <span className="flex-1">{renderInline(content)}</span>
            </div>
          );
        }
        return <p key={i} className="m-0">{renderInline(trimmed)}</p>;
      })}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-black text-cyan-300 hover:text-cyan-200 cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>عرض أقل</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>عرض المزيد ({raw.length} حرف)</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};

export interface JarvisMasterVoiceDockProps {
  transcript: string;
  lastReplyText?: string;
  onClearLastReply?: () => void;
  onReplayFullReply?: () => void;
  pendingGreetingPlay?: boolean;
  onPlayPendingGreeting?: () => void;
  wakeWordEnabled?: boolean;
  onToggleWakeWord?: () => void;
  wakeArmed?: boolean;
  voicePhase?: JarvisVoicePhase;
  liveVoiceMode?: boolean;
  isLiveApiConnected?: boolean;
  onToggleLiveVoiceMode?: () => void;
  onQuickCommand?: (cmd: string) => void;
  activeBrandName?: string;
  isThinking: boolean;
  isListening: boolean;
  isPlayingVoice: boolean;
  audioLevel: number;
  persona: string;
  handleToggleListening: () => void;
  handlePlayPersonaGreeting: (persona: string) => void;
  setIsPlayingVoice: React.Dispatch<React.SetStateAction<boolean>>;
  onCancelThinking?: () => void;
}

export const JarvisMasterVoiceDock: React.FC<JarvisMasterVoiceDockProps> = ({
  transcript,
  lastReplyText,
  onClearLastReply,
  onReplayFullReply,
  pendingGreetingPlay,
  onPlayPendingGreeting,
  wakeWordEnabled = true,
  onToggleWakeWord,
  wakeArmed = false,
  voicePhase,
  liveVoiceMode = true,
  isLiveApiConnected = false,
  onToggleLiveVoiceMode,
  onQuickCommand,
  isThinking,
  isListening,
  isPlayingVoice,
  audioLevel,
  persona,
  handleToggleListening,
  onCancelThinking,
}) => {
  const effectivePhase: JarvisVoicePhase =
    voicePhase || (isThinking ? 'thinking' : isPlayingVoice ? 'speaking' : isListening ? 'listening' : 'idle');

  const phaseGlowBorder =
    effectivePhase === 'listening'
      ? 'border-rose-400/50 shadow-[0_0_24px_rgba(244,63,94,0.22)]'
      : effectivePhase === 'speaking'
      ? 'border-purple-400/50 shadow-[0_0_24px_rgba(168,85,247,0.22)]'
      : effectivePhase === 'thinking'
      ? 'border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
      : 'border-sky-400/30 shadow-[0_12px_36px_rgba(2,6,23,0.55)]';

  const quickExecutiveActions =
    persona === 'visitor'
      ? [
          { label: '🚀 فكرة جديدة من الصفر', cmd: 'عاوز أبدأ مشروع جديد من الصفر' },
          { label: '🏢 عندي بيزنس قائم', cmd: 'عندي بيزنس قائم وعاوز أطوره وأربط المنصات' },
          { label: '💳 الباقات والأسعار', cmd: 'إيه الباقات والأسعار المتاحة في المنظومة؟' },
          { label: '💸 التسويق بالعمولة', cmd: 'احكيلي عن نظام التسويق بالعمولة' },
        ]
      : [
          { label: '📊 تقرير اليوم', cmd: 'اعرض تقرير الأداء التنفيذي اليومي الحالي' },
          { label: '🎨 خطة أسبوع ستوديو', cmd: 'ولد محتوى أول أسبوع في الاستوديو' },
          { label: '🤖 فحص T2 Sales', cmd: 'افحص حالة T2 Sales وبوت الواتساب الآن' },
          { label: '🧱 تأسيس تطبيق جديد', cmd: 'عاوز أأسس تطبيق أو متجر جديد' },
          { label: '📱 حالة المنصات', cmd: 'اعرض حالة ربط ونشر المنصات الاجتماعية' },
        ];

  const liveHearingText =
    effectivePhase === 'listening' || effectivePhase === 'standby_wake'
      ? transcript.replace(/\*\*/g, '').trim()
      : '';

  return (
    <div className="w-full max-w-3xl shrink-0 relative z-20 flex flex-col items-center gap-2 font-['Cairo'] select-none">
      {pendingGreetingPlay && onPlayPendingGreeting && (
        <button
          type="button"
          onClick={onPlayPendingGreeting}
          className="shrink-0 px-4 py-1.5 rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black shadow-[0_0_24px_rgba(56,189,248,0.4)] flex items-center gap-1.5 cursor-pointer transition-all"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>اضغط لسماع ترحيب جارفيس الصوتي</span>
        </button>
      )}

      {/* Compact Single Obsidian News-Ticker Caption Bar (Never duplicated) */}
      <AnimatePresence>
        {lastReplyText && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: 'spring', damping: 24, stiffness: 320 }}
            className="w-full shrink-0 rounded-2xl t2-obsidian-panel t2-caption-ticker border-sky-400/35 overflow-hidden text-right"
            dir="rtl"
          >
            <div className="px-3.5 py-1.5 bg-sky-500/10 border-b border-white/10 flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-black text-sky-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                كابشن جارفس المباشر
              </span>
              <div className="flex items-center gap-1.5">
                {onReplayFullReply && (
                  <button
                    type="button"
                    onClick={onReplayFullReply}
                    className="px-2.5 py-0.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border border-sky-400/35 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>استماع</span>
                  </button>
                )}
                {onClearLastReply && (
                  <button
                    type="button"
                    onClick={onClearLastReply}
                    aria-label="إخفاء الرد"
                    className="p-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-24 overflow-y-auto px-4 py-2">
              <FormattedJarvisReply text={lastReplyText} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unified Sleek Obsidian Voice & Spectrum HUD Strip (Zero duplicated reply text) */}
      <div className="w-full shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-1">
        <div
          className={`flex-1 min-w-0 px-3.5 py-2 rounded-2xl t2-obsidian-panel ${phaseGlowBorder} text-xs text-sky-100 font-bold flex items-center justify-between gap-2 transition-all`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {effectivePhase === 'thinking' ? (
              <Cpu className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
            ) : effectivePhase === 'speaking' ? (
              <Volume2 className="w-3.5 h-3.5 text-purple-300 animate-pulse shrink-0" />
            ) : effectivePhase === 'listening' ? (
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
            ) : effectivePhase === 'standby_wake' ? (
              <Radio className="w-3.5 h-3.5 text-emerald-300 animate-pulse shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-sky-400/80 shrink-0" />
            )}
            <span className="leading-snug truncate text-[11px] flex items-center gap-1.5">
              {isLiveApiConnected && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black shrink-0">
                  ⚡ بث حي مباشر
                </span>
              )}
              <span className="truncate">
                {effectivePhase === 'thinking'
                  ? 'جاري التحليل وتنفيذ أمرك...'
                  : effectivePhase === 'speaking'
                  ? 'جارفس يتحدث الآن...'
                  : effectivePhase === 'standby_wake'
                  ? liveHearingText || 'جاهز — قل «يا جارفس» أو «يا ظل» ثم طلبك...'
                  : effectivePhase === 'listening'
                  ? liveHearingText
                    ? `🗣️ "${liveHearingText}"`
                    : isLiveApiConnected
                    ? '⚡ قناة الصوت الحية مفتوحة — اتفضل اتكلم...'
                    : 'سامعك الآن — اتفضل اتكلم...'
                  : 'اضغط النواة فوق للتحدث أو اكتب أمرك'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {effectivePhase === 'thinking' && onCancelThinking && (
              <button
                type="button"
                onClick={onCancelThinking}
                className="px-2.5 py-1 rounded-lg text-[10px] font-black border bg-amber-500/20 hover:bg-rose-500/30 border-amber-400/50 hover:border-rose-400/50 text-amber-100 hover:text-rose-100 flex items-center gap-1 cursor-pointer transition"
              >
                <X className="w-2.5 h-2.5" />
                <span>إلغاء</span>
              </button>
            )}
            {(effectivePhase === 'listening' || effectivePhase === 'standby_wake' || effectivePhase === 'speaking') && (
              <button
                type="button"
                onClick={handleToggleListening}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 cursor-pointer transition ${
                  effectivePhase === 'speaking'
                    ? 'bg-purple-500/20 hover:bg-purple-500/35 border-purple-400/50 text-purple-200'
                    : 'bg-rose-500/20 hover:bg-rose-500/35 border-rose-400/50 text-rose-200'
                }`}
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>{effectivePhase === 'speaking' ? 'مقاطعة' : 'إيقاف'}</span>
              </button>
            )}

            <div className="flex items-end gap-0.5 h-4 shrink-0">
              {[...Array(12)].map((_, i) => {
                const height =
                  isPlayingVoice || isListening
                    ? Math.max(3, Math.min(16, Math.round(Math.sin((i + Date.now() / 150) * 0.7) * 6 + audioLevel * 12 + 5)))
                    : 3;
                return (
                  <div
                    key={i}
                    className={`w-0.5 rounded-full transition-all duration-75 ${
                      isPlayingVoice ? 'bg-purple-400' : isListening ? 'bg-sky-400' : 'bg-sky-400/30'
                    }`}
                    style={{ height: `${height}px` }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {onToggleLiveVoiceMode && (
          <button
            type="button"
            onClick={onToggleLiveVoiceMode}
            className={`shrink-0 px-3 py-2 rounded-2xl t2-obsidian-pill text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer ${
              liveVoiceMode
                ? isLiveApiConnected
                  ? 'border-emerald-400 text-emerald-200 bg-emerald-500/20'
                  : 'text-cyan-200 border-cyan-400/40 bg-cyan-500/10'
                : 'text-slate-300 border-white/15'
            }`}
            title="التبديل بين البث الصوتي الحي (Gemini 3.8 Live) والوضع التقليدي"
          >
            <span className={`w-2 h-2 rounded-full ${liveVoiceMode ? (isLiveApiConnected ? 'bg-emerald-400 animate-ping' : 'bg-cyan-400') : 'bg-slate-400'}`} />
            <span>{liveVoiceMode ? '⚡ صوت حي مباشر' : '🎙️ صوت تقليدي'}</span>
          </button>
        )}

        {onToggleWakeWord && !liveVoiceMode && (
          <button
            type="button"
            onClick={onToggleWakeWord}
            className={`shrink-0 px-3 py-2 rounded-2xl t2-obsidian-pill text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer ${
              wakeWordEnabled
                ? wakeArmed
                  ? 'border-emerald-400 text-emerald-200 bg-emerald-500/15'
                  : 'text-sky-200 border-sky-400/30'
                : 'text-slate-300 border-white/15'
            }`}
            title="التبديل بين وضع النداء التلقائي والمحادثة المتواصلة"
          >
            <span className={`w-2 h-2 rounded-full ${wakeWordEnabled ? (wakeArmed ? 'bg-emerald-400 animate-ping' : 'bg-sky-400') : 'bg-amber-400'}`} />
            <span>{wakeWordEnabled ? (wakeArmed ? 'سامعك' : 'نداء يا جارفس') : 'محادثة متواصلة'}</span>
          </button>
        )}
      </div>

      {/* Slim Single-Row Scrollable Executive Pills */}
      {onQuickCommand && !isThinking && (
        <div className="w-full shrink-0 flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto scrollbar-none px-1 py-0.5">
          {quickExecutiveActions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => onQuickCommand(act.cmd)}
              className="t2-obsidian-pill px-3 py-1 rounded-full text-[10.5px] font-bold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
