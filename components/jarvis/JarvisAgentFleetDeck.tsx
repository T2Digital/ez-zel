import React from 'react';
import { Bot, MessageSquare, QrCode, Sliders, Radio, Calendar, Package, ExternalLink, Activity } from 'lucide-react';

export interface JarvisAgentFleetDeckProps {
  activeBrand?: any;
  isWhatsAppConnected?: boolean;
  onOpenRealAgent?: (windowName: string) => void;
  onOpenFullAgent?: () => void;
  // Optional legacy props preserved for backward caller compatibility
  botStates?: Record<string, boolean>;
  setBotStates?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  realStats?: any;
  setIsOnboardingOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCrmModalOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMetaReadinessOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  handleSendLiveCommand?: (cmd: string) => Promise<void>;
}

const AGENT_REAL_WINDOWS: Array<{
  id: string;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'crm', label: 'المحادثات CRM', desc: 'صندوق الوارد والرد على العملاء', icon: MessageSquare },
  { id: 'qr', label: 'ربط واتساب QR', desc: 'مسح QR أو كود الربط السريع', icon: QrCode },
  { id: 'playground', label: 'تدريب البوت', desc: 'تعديل الأسلوب وبنك المعرفة', icon: Sliders },
  { id: 'broadcast-whatsapp', label: 'حملات واتساب', desc: 'إرسال العروض والمتابعة الجماعية', icon: Radio },
  { id: 'calendar', label: 'الحجوزات والمواعيد', desc: 'جدول المواعيد الحية للبراند', icon: Calendar },
  { id: 'catalog', label: 'الكتالوج والأسعار', desc: 'مزامنة منتجات وخدمات البوت', icon: Package },
];

export const JarvisAgentFleetDeck: React.FC<JarvisAgentFleetDeckProps> = ({
  activeBrand,
  isWhatsAppConnected,
  onOpenRealAgent,
  onOpenFullAgent,
  setIsCrmModalOpen,
}) => {
  const brandName = String(activeBrand?.name || activeBrand?.slug || 'البراند النشط').trim();
  const brandSlug = String(activeBrand?.slug || activeBrand?.id || '').trim();
  const waConnected = isWhatsAppConnected ?? Boolean(activeBrand?.whatsappConnected);

  return (
    <div className="w-full max-w-2xl rounded-3xl bg-[#020617]/95 border-2 border-emerald-500/40 shadow-[0_0_35px_rgba(16,185,129,0.2)] p-4 flex flex-col gap-3 backdrop-blur-md animate-in fade-in duration-200 font-['Cairo'] text-right" dir="rtl">
      <div className="flex items-center justify-between pb-2.5 border-b border-emerald-500/20 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-emerald-400" />
          <div>
            <h4 className="text-xs font-black text-white">
              جسر تيتو أجنت الحقيقي: <span className="text-emerald-300">{brandName}</span>
            </h4>
            <p className="text-[10px] text-white/55 font-mono">{brandSlug || 'T2 Agent SSO Connected'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1 ${
              waConnected
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
            }`}
          >
            <Activity className="w-3 h-3" />
            {waConnected ? 'واتساب متصل بالبراند' : 'بانتظار ربط واتساب'}
          </span>
          {onOpenFullAgent && (
            <button
              type="button"
              onClick={onOpenFullAgent}
              className="px-2.5 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-[10.5px] font-black flex items-center gap-1 cursor-pointer transition"
            >
              <ExternalLink className="w-3 h-3" />
              <span>فتح التطبيق الكامل</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {AGENT_REAL_WINDOWS.map((win) => {
          const Icon = win.icon;
          return (
            <button
              key={win.id}
              type="button"
              onClick={() => {
                if (onOpenRealAgent) onOpenRealAgent(win.id);
                else setIsCrmModalOpen?.(true);
              }}
              className="p-3 rounded-2xl bg-black/50 hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/45 text-right transition cursor-pointer flex flex-col gap-1 group"
            >
              <div className="flex items-center justify-between text-emerald-300">
                <Icon className="w-4 h-4" />
                <span className="text-[9px] font-mono text-white/40 group-hover:text-emerald-300">{win.id}</span>
              </div>
              <div className="text-xs font-black text-white">{win.label}</div>
              <div className="text-[10px] text-white/55 leading-snug">{win.desc}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
