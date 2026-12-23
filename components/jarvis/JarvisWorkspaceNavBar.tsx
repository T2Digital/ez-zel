import React from 'react';
import { resolveBrandWebUrl } from '../../services/brandUrlResolver';

const JarvisDynamicWidgetHUD = React.lazy(() =>
  import('./JarvisDynamicWidgetHUD').then((m) => ({ default: m.JarvisDynamicWidgetHUD }))
);

export interface JarvisWorkspaceNavBarProps {
  persona: 'visitor' | 'trial' | 'client' | 'tito';
  setPersona: React.Dispatch<React.SetStateAction<'visitor' | 'trial' | 'client' | 'tito'>>;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  isGlobalMasterScope: boolean;
  currentSelectedBrand: any;
  onNavigateTo?: (route: string) => void;
  activeDynamicWidget: any;
  setActiveDynamicWidget: (w: any) => void;
  handleSelectBrand: (id: string) => void;
  activeDeckTab: string;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  studioEmbed: { open: boolean; view: string; clinicId: string; embedUrl: string; fullUrl?: string } | null;
  setStudioEmbed: React.Dispatch<React.SetStateAction<any>>;
  agentEmbed: { open: boolean; windowName: string; brandId: string; embedUrl: string; fullUrl?: string } | null;
  setAgentEmbed: React.Dispatch<React.SetStateAction<any>>;
  scrollToWorkspace: () => void;
  setIsMatrixWallOpen: (v: boolean) => void;
  openRealStudioUnderCore: (view?: string, targetBrandId?: string) => void;
  openRealAgentUnderCore: (windowName?: string, targetBrandId?: string) => void;
  activeBrandLiveBookings: number;
  activeBrandChannelsStatus: any;
}

export const JarvisWorkspaceNavBar: React.FC<JarvisWorkspaceNavBarProps> = ({
  persona,
  setPersona,
  isMasterAdmin,
  adminPreviewVisitor,
  isGlobalMasterScope,
  currentSelectedBrand,
  onNavigateTo,
  activeDynamicWidget,
  setActiveDynamicWidget,
  handleSelectBrand,
  activeDeckTab,
  setActiveDeckTab,
  studioEmbed,
  setStudioEmbed,
  agentEmbed,
  setAgentEmbed,
  scrollToWorkspace,
  setIsMatrixWallOpen,
  openRealStudioUnderCore,
  openRealAgentUnderCore,
  activeBrandLiveBookings,
  activeBrandChannelsStatus,
}) => {
  const closeEmbedsAndSwitch = (tab: string) => {
    if (studioEmbed?.open) setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
    if (agentEmbed?.open) setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
    setActiveDeckTab(tab);
    scrollToWorkspace();
  };

  return (
    <>
      {/* COMPACT CLIENT / TRIAL STATUS STRIP (NO DUPLICATE PORTAL BUTTONS OR FAKE MOCK VALUES) */}
      {(persona === 'trial' || persona === 'client') && (
        <div className="w-full rounded-2xl bg-[#040c22]/90 border border-cyan-500/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-right font-['Cairo']">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="text-xs font-black text-white truncate">
              {!currentSelectedBrand
                ? '🚀 ابدأ تأسيس براندك الأول الآن (تجربة مجانية 7 أيام)'
                : persona === 'trial'
                  ? `🚀 تجربة مجانية 7 أيام لبراند: ${currentSelectedBrand.name}`
                  : `💎 براند مفعّل: ${currentSelectedBrand.name}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (onNavigateTo) onNavigateTo('/affiliate');
                else window.location.assign('/affiliate');
              }}
              className="px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-black cursor-pointer"
            >
              💸 برنامج اعمل فلوس
            </button>
            {persona === 'trial' && (
              <button
                type="button"
                onClick={() => {
                  const dest = `/pricing?brandId=${encodeURIComponent(currentSelectedBrand?.slug || currentSelectedBrand?.id || '')}&upgrade=1`;
                  if (onNavigateTo) onNavigateTo(dest);
                  else window.location.assign(dest);
                }}
                className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-black text-[10px] font-black cursor-pointer"
              >
                ⚡ تفعيل الاشتراك الدائم
              </button>
            )}
            {isMasterAdmin && (
              <button
                onClick={() => setPersona('tito')}
                className="text-[10px] text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 rounded-xl border border-amber-500/30 font-bold cursor-pointer"
              >
                👑 وضع الماستر تيتو
              </button>
            )}
          </div>
        </div>
      )}

      {activeDynamicWidget && (
        <JarvisDynamicWidgetHUD
          widget={activeDynamicWidget}
          onClose={() => setActiveDynamicWidget(null)}
          onOpenCalendar={(bId) => {
            setActiveDynamicWidget(null);
            handleSelectBrand(bId);
            setActiveDeckTab('studio_calendar');
          }}
          onOpenBrandChannels={(bId) => {
            setActiveDynamicWidget(null);
            if (bId) handleSelectBrand(bId);
            setActiveDeckTab('brand_hub');
          }}
        />
      )}

      {/* UNIFIED EXECUTIVE WORKSPACE BAR (HARMONIZED LUXURY OBSIDIAN & GOLD) */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl t2-obsidian-panel">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => closeEmbedsAndSwitch('brand_hub')}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
              activeDeckTab === 'brand_hub' && !studioEmbed?.open && !agentEmbed?.open
                ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_4px_16px_rgba(245,158,11,0.14)]'
                : 'bg-white/[0.035] text-slate-300 border-white/[0.08] hover:border-amber-300/30 hover:text-white'
            }`}
          >
            🏢 بطاقة البراند
          </button>
          <button
            type="button"
            onClick={() => closeEmbedsAndSwitch('catalog')}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
              activeDeckTab === 'catalog' && !studioEmbed?.open && !agentEmbed?.open
                ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_4px_16px_rgba(245,158,11,0.14)]'
                : 'bg-white/[0.035] text-slate-300 border-white/[0.08] hover:border-amber-300/30 hover:text-white'
            }`}
          >
            📦 الكتالوج
          </button>
          <button
            type="button"
            onClick={() => closeEmbedsAndSwitch('mind_map')}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
              activeDeckTab === 'mind_map' && !studioEmbed?.open && !agentEmbed?.open
                ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_4px_16px_rgba(245,158,11,0.14)]'
                : 'bg-white/[0.035] text-slate-300 border-white/[0.08] hover:border-amber-300/30 hover:text-white'
            }`}
          >
            🧠 الخريطة الذهنية
          </button>
          {isMasterAdmin && !adminPreviewVisitor && (
            <>
              <button
                type="button"
                onClick={() => closeEmbedsAndSwitch('trading_desk')}
                className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
                  activeDeckTab === 'trading_desk' && !studioEmbed?.open && !agentEmbed?.open
                    ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_4px_16px_rgba(245,158,11,0.14)]'
                    : 'bg-white/[0.035] text-slate-300 border-white/[0.08] hover:border-amber-300/30 hover:text-white'
                }`}
              >
                📈 غرفة التداول
              </button>
              <button
                type="button"
                onClick={() => setIsMatrixWallOpen(true)}
                className="px-3 py-1.5 rounded-xl text-[10.5px] font-bold border transition cursor-pointer bg-white/[0.035] text-slate-300 border-white/[0.08] hover:border-sky-300/35 hover:text-white"
              >
                🖥️ Matrix Wall
              </button>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (studioEmbed?.open) {
                setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
              } else {
                openRealStudioUnderCore(studioEmbed?.view || 'calendar');
              }
            }}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
              studioEmbed?.open
                ? 'bg-sky-400/20 text-sky-100 border-sky-300/45 shadow-[0_4px_18px_rgba(56,189,248,0.16)]'
                : 't2-obsidian-pill text-slate-200 hover:text-white'
            }`}
          >
            🎬 استوديو المحتوى
          </button>
          <button
            type="button"
            onClick={() => {
              if (agentEmbed?.open) {
                setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
              } else {
                openRealAgentUnderCore(agentEmbed?.windowName || 'crm');
              }
            }}
            className={`px-3 py-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
              agentEmbed?.open
                ? 'bg-emerald-400/20 text-emerald-100 border-emerald-300/45 shadow-[0_4px_18px_rgba(52,211,153,0.15)]'
                : 't2-obsidian-pill text-slate-200 hover:text-white'
            }`}
          >
            🤖 وكيل المبيعات والواتساب
          </button>
          <button
            type="button"
            onClick={() => openRealStudioUnderCore('metaAds')}
            className="px-3 py-1.5 rounded-xl text-[10.5px] font-bold t2-obsidian-pill text-amber-200/90 hover:text-amber-100 transition cursor-pointer"
          >
            📈 إعلانات ميتا
          </button>
        </div>
      </div>

      {/* SLIM 1-ROW ACTIVE BRAND SUMMARY STRIP WHEN INSPECTING SPECIFIC BRAND OUTSIDE BRAND HUB */}
      {!isGlobalMasterScope && currentSelectedBrand && !studioEmbed?.open && !agentEmbed?.open && activeDeckTab !== 'brand_hub' && activeDeckTab !== 'trading_desk' && activeDeckTab !== 'mind_map' && (
        <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px]">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="font-black text-white truncate">{currentSelectedBrand.name}</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/25 text-sky-300 text-[10px] font-bold">
              {currentSelectedBrand.businessType || 'نشاط تجاري'}
            </span>
            <span className="text-slate-300 text-[10px]">
              {Array.isArray(currentSelectedBrand.productsCatalog) ? `${currentSelectedBrand.productsCatalog.length} عنصر` : '0 عنصر'} •{' '}
              {Number(activeBrandLiveBookings || 0)} حجز/طلب
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeBrandChannelsStatus?.whatsapp?.connected ?? currentSelectedBrand?.whatsappConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  : 'bg-amber-500/10 text-amber-300 border border-amber-400/25'
              }`}
            >
              {activeBrandChannelsStatus?.whatsapp?.connected ?? currentSelectedBrand?.whatsappConnected ? 'واتساب متصل' : 'واتساب جاهز للربط'}
            </span>
          </div>
          <a
            href={resolveBrandWebUrl(currentSelectedBrand)}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-indigo-200 text-[10px] font-bold shrink-0"
          >
            فتح التطبيق ↗
          </a>
        </div>
      )}
    </>
  );
};
