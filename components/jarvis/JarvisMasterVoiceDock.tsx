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
  onQuickCommand,
  activeBrandName,
  isThinking,
  isListening,
  isPlayingVoice,
  audioLevel,
  persona,
  handleToggleListening,
}) => {
  const effectivePhase: JarvisVoicePhase =
    voicePhase || (isThinking ? 'thinking' : isPlayingVoice ? 'speaking' : isListening ? 'listening' : 'idle');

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
          { label: '🤖 فحص بوت واتساب', cmd: 'افحص حالة الأجنت وبوت الواتساب الآن' },
          { label: '📦 إضافة منتج', cmd: 'عاوز أضيف منتج جديد للكتالوج' },
          { label: '📱 حالة المنصات', cmd: 'اعرض حالة ربط ونشر المنصات الاجتماعية' },
        ];

  return (
    <div className="w-full max-w-xl shrink-0 relative z-20 flex flex-col items-center gap-2 font-['Cairo'] select-none">
      {pendingGreetingPlay && onPlayPendingGreeting && (
        <button
          type="button"
          onClick={onPlayPendingGreeting}
          className="shrink-0 px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 text-xs font-black shadow-[0_0_24px_rgba(34,211,238,0.45)] flex items-center gap-1.5 cursor-pointer transition-all"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>اضغط لسماع ترحيب جارفيس الصوتي</span>
        </button>
      )}
      {/* Persistent Readable Jarvis Reply Card (never overwritten when mic reopens) */}
      <AnimatePresence>
        {lastReplyText && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", damping: 22, stiffness: 300 }}
            className="w-full shrink-0 rounded-2xl bg-[#040c22]/98 border border-cyan-400/45 shadow-[0_0_30px_rgba(0,240,255,0.2)] backdrop-blur-2xl overflow-hidden text-right"
            dir="rtl"
          >
            <div className="px-3.5 py-1.5 bg-cyan-500/10 border-b border-cyan-500/20 flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-black text-cyan-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                رد جارفيس التنفيذي
              </span>
              <div className="flex items-center gap-1.5">
                {onReplayFullReply && (
                  <button
                    type="button"
                    onClick={onReplayFullReply}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/35 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>استماع كامل</span>
                  </button>
                )}
                {onClearLastReply && (
                  <button
                    type="button"
                    onClick={onClearLastReply}
                    aria-label="إخفاء الرد"
                    className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto px-4 py-2">
              <FormattedJarvisReply text={lastReplyText} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unified Single-Core Voice HUD Strip (No duplicate round mic button — Center Core is the sole voice orb) */}
      <div className="w-full shrink-0 flex items-center justify-center gap-2 px-1">
        <div className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-[#030718]/95 border border-cyan-400/35 text-xs text-cyan-200 font-bold backdrop-blur-xl flex items-center justify-between gap-2">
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
              <span className="w-2 h-2 rounded-full bg-cyan-400/70 shrink-0" />
            )}
            <span className="leading-snug sm:truncate">
              {effectivePhase === 'thinking'
                ? '🧠 جاري التحليل وتنفيذ أمرك...'
                : effectivePhase === 'speaking'
                ? '🔊 جارفس يتحدث الآن — المايك مغلق تلقائياً حتى ينتهي'
                : effectivePhase === 'standby_wake'
                ? transcript
                  ? transcript.replace(/\*\*/g, '')
                  : '👂 المايك جاهز — قل «يا جارفس» أو «يا ظل» ثم طلبك...'
                : effectivePhase === 'listening'
                ? transcript
                  ? `🗣️ "${transcript.replace(/\*\*/g, '')}"`
                  : '🎙️ سامعك الآن — اتفضل اتكلم براحتك...'
                : transcript
                ? `🗣️ "${transcript.replace(/\*\*/g, '')}"`
                : 'اضغط النواة المضيئة للتحدث مع جارفس أو اختر أمراً سريعاً'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(effectivePhase === 'listening' || effectivePhase === 'standby_wake' || effectivePhase === 'speaking') && (
              <button
                type="button"
                onClick={handleToggleListening}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[10.5px] font-black border flex items-center gap-1 cursor-pointer transition ${
                  effectivePhase === 'speaking'
                    ? 'bg-purple-500/20 hover:bg-purple-500/35 border-purple-400/50 text-purple-200'
                    : 'bg-rose-500/20 hover:bg-rose-500/35 border-rose-400/50 text-rose-200'
                }`}
                title={effectivePhase === 'speaking' ? 'مقاطعة صوت جارفس والتحدث الآن' : 'إيقاف الاستماع'}
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>{effectivePhase === 'speaking' ? 'مقاطعة' : 'إيقاف'}</span>
              </button>
            )}

            {/* Compact 12-Bar Audio Spectrum Visualizer */}
            <div className="flex items-end gap-0.5 h-5 shrink-0">
              {[...Array(12)].map((_, i) => {
                const height = isPlayingVoice || isListening
                  ? Math.max(4, Math.min(20, Math.round(Math.sin((i + Date.now() / 150) * 0.7) * 8 + audioLevel * 14 + 6)))
                  : 3;
                return (
                  <div
                    key={i}
                    className={`w-0.5 rounded-full transition-all duration-75 ${
                      isPlayingVoice
                        ? 'bg-purple-400'
                        : isListening
                        ? 'bg-cyan-400'
                        : 'bg-cyan-500/30'
                    }`}
                    style={{ height: `${height}px` }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Wake-Word Guard Toggle + Active Standby Indicator */}
      {onToggleWakeWord && (
        <div className="shrink-0 flex items-center justify-center gap-2 flex-wrap px-2">
          <button
            type="button"
            onClick={onToggleWakeWord}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1.5 backdrop-blur-md ${
              wakeWordEnabled
                ? wakeArmed
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                  : 'bg-[#020817]/90 hover:bg-cyan-500/25 border-cyan-400/40 text-cyan-200'
                : 'bg-[#120d03]/90 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
            }`}
            title="اضغط للتبديل بين وضع النداء التلقائي (يا جارفس / يا ظل) والمحادثة المباشرة المتواصلة"
          >
            <span className={`w-2 h-2 rounded-full ${wakeWordEnabled ? (wakeArmed ? 'bg-emerald-400 animate-ping' : 'bg-cyan-400') : 'bg-amber-400'}`} />
            <span>
              {wakeWordEnabled
                ? wakeArmed
                  ? '🟢 وضع النداء: سامعك الآن — قل طلبك...'
                  : '👂 وضع النداء التلقائي: «يا جارفس» أو «يا ظل» (مفعّل)'
                : '🎙️ محادثة مباشرة متواصلة (ينتظر ردّه ثم يسمعك)'}
            </span>
          </button>
        </div>
      )}

      {/* Executive Quick-Action Command Strip */}
      {onQuickCommand && !isThinking && (
        <div className="w-full shrink-0 flex items-center justify-center gap-1.5 flex-wrap px-1">
          {quickExecutiveActions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => onQuickCommand(act.cmd)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#020817]/85 hover:bg-cyan-500/25 border border-cyan-500/25 hover:border-cyan-400/50 text-[10.5px] sm:text-[11px] font-bold text-white/90 hover:text-cyan-100 backdrop-blur-md transition cursor-pointer whitespace-nowrap"
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
