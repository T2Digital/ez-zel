import React from 'react';
import { ExternalLink, X } from 'lucide-react';

const JarvisUnifiedCatalogModal = React.lazy(() =>
  import('./JarvisUnifiedCatalogModal').then((m) => ({ default: m.JarvisUnifiedCatalogModal }))
);
const JarvisMindMapWorkspace = React.lazy(() =>
  import('./JarvisMindMapWorkspace').then((m) => ({ default: m.JarvisMindMapWorkspace }))
);
const JarvisTradingDesk = React.lazy(() =>
  import('./JarvisTradingDesk').then((m) => ({ default: m.JarvisTradingDesk }))
);

export interface JarvisEmbeddedLiveDocksProps {
  activeDeckTab: string;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  allBrandsList: any[];
  setAllBrandsList: React.Dispatch<React.SetStateAction<any[]>>;
  selectedBrandId: string;
  storeUser: any;
  currentSelectedBrand: any;
  activeBrandChannelsStatus: any;
  studioEmbed: { open: boolean; view: string; clinicId: string; embedUrl: string; fullUrl?: string } | null;
  setStudioEmbed: React.Dispatch<React.SetStateAction<any>>;
  studioIframeRef: React.RefObject<HTMLIFrameElement | null>;
  openRealStudioUnderCore: (view?: string, targetBrandId?: string) => void;
  agentEmbed: { open: boolean; windowName: string; brandId: string; embedUrl: string; fullUrl?: string } | null;
  setAgentEmbed: React.Dispatch<React.SetStateAction<any>>;
  agentIframeRef: React.RefObject<HTMLIFrameElement | null>;
  openRealAgentUnderCore: (windowName?: string, targetBrandId?: string) => void;
  handleSelectBrand: (id: string) => void;
  stopAllJarvisAudio: () => void;
  handleSendLiveCommand: (cmd: string, opts?: any) => Promise<any>;
  handleStartTrialClick: () => void;
  tradingDeskState: { symbol: string; interval: string; analysis?: any };
  allowedStudioViews?: string[] | null;
  allowedAgentWindows?: string[] | null;
}

export const JarvisEmbeddedLiveDocks: React.FC<JarvisEmbeddedLiveDocksProps> = ({
  activeDeckTab,
  setActiveDeckTab,
  isMasterAdmin,
  adminPreviewVisitor,
  allBrandsList,
  setAllBrandsList,
  selectedBrandId,
  storeUser,
  currentSelectedBrand,
  activeBrandChannelsStatus,
  studioEmbed,
  setStudioEmbed,
  studioIframeRef,
  openRealStudioUnderCore,
  agentEmbed,
  setAgentEmbed,
  agentIframeRef,
  openRealAgentUnderCore,
  handleSelectBrand,
  stopAllJarvisAudio,
  handleSendLiveCommand,
  handleStartTrialClick,
  tradingDeskState,
  allowedStudioViews,
  allowedAgentWindows,
}) => {
  const studioTabs = [
    { id: 'calendar', label: 'التقويم والجدولة' },
    { id: 'showroom', label: 'صالة الاعتماد' },
    { id: 'ideas', label: 'بنك الأفكار' },
    { id: 'generator', label: 'صانع المحتوى' },
    { id: 'videoHub', label: 'مركز الفيديو' },
    { id: 'dramaFilm', label: 'الفيلم الدرامي' },
    { id: 'workflowStudio', label: 'الأوتوبايلوت' },
    { id: 'marketResearch', label: 'أبحاث السوق' },
    { id: 'metaAds', label: 'إعلانات ميتا' },
    { id: 'settings', label: 'قنوات النشر' },
    { id: 'analytics', label: 'التحليلات' },
  ].filter((t) => !allowedStudioViews || (isMasterAdmin && !adminPreviewVisitor) || allowedStudioViews.includes(t.id));

  const agentTabs = [
    { id: 'crm', label: 'المحادثات CRM' },
    { id: 'qr', label: 'واتساب QR' },
    { id: 'calendar', label: 'الحجوزات' },
    { id: 'catalog', label: 'الكتالوج والأسعار' },
    { id: 'broadcast-whatsapp', label: 'حملات واتساب' },
    { id: 'omnichannel', label: 'المنصات' },
    { id: 'playground', label: 'تدريب البوت' },
    ...(isMasterAdmin && !adminPreviewVisitor ? [{ id: 'brands', label: 'البراندات' }] : []),
  ].filter((w) => !allowedAgentWindows || (isMasterAdmin && !adminPreviewVisitor) || allowedAgentWindows.includes(w.id));
  return (
    <>
      {/* IN-FLOW EMBEDDED TITO STUDIO LIVE DOCK (EXECUTIVE OBSIDIAN GLASS) */}
      {studioEmbed && (
        <div
          className={`w-full h-[540px] sm:h-[600px] flex-col rounded-3xl bg-[#060a14]/96 border border-white/[0.11] shadow-[0_28px_70px_rgba(0,0,0,0.68)] overflow-hidden ${studioEmbed.open ? 'flex' : 'hidden'}`}
          dir="rtl"
        >
          <div className="px-4 py-2.5 bg-white/[0.025] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-amber-200 ml-1">🎬 استوديو المحتوى:</span>
              {studioTabs.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    if (studioEmbed.embedUrl) {
                      setStudioEmbed((prev: any) => (prev ? { ...prev, view: v.id } : null));
                      try {
                        studioIframeRef.current?.contentWindow?.postMessage(
                          { type: 'T2_REMOTE_COMMAND', command: 'SET_VIEW', view: v.id, clinicId: studioEmbed.clinicId },
                          '*'
                        );
                      } catch {}
                    } else {
                      openRealStudioUnderCore(v.id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition cursor-pointer ${
                    studioEmbed.view === v.id
                      ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_2px_12px_rgba(245,158,11,0.16)]'
                      : 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:text-white hover:border-white/20'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {studioEmbed.fullUrl && (
                <button
                  type="button"
                  onClick={() => window.open(studioEmbed.fullUrl, '_blank', 'noopener,noreferrer')}
                  className="px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-200 text-[10px] font-bold cursor-pointer flex items-center gap-1 transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>فتح الكامل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null))}
                className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/25 border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {studioEmbed.embedUrl ? (
            <iframe
              ref={studioIframeRef}
              src={studioEmbed.embedUrl}
              title="T2OS Studio Embed"
              className="w-full flex-1 border-0 bg-[#050811]"
              allow="clipboard-write; microphone; camera"
            />
          ) : (
            <div className="w-full flex-1 flex flex-col items-center justify-center gap-3 bg-[#050811] text-slate-300 text-xs font-bold">
              <div className="w-8 h-8 rounded-full border-2 border-amber-300/70 border-t-transparent animate-spin" />
              <span>جاري فتح استوديو المحتوى على براند {currentSelectedBrand?.name}...</span>
            </div>
          )}
        </div>
      )}

      {/* IN-FLOW EMBEDDED T2 AGENT LIVE DOCK (EXECUTIVE OBSIDIAN GLASS) */}
      {agentEmbed && (
        <div
          className={`w-full h-[540px] sm:h-[600px] flex-col rounded-3xl bg-[#060a14]/96 border border-white/[0.11] shadow-[0_28px_70px_rgba(0,0,0,0.68)] overflow-hidden ${agentEmbed.open ? 'flex' : 'hidden'}`}
          dir="rtl"
        >
          <div className="px-4 py-2.5 bg-white/[0.025] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-emerald-200 ml-1">🤖 وكيل المبيعات:</span>
              {agentTabs.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    if (agentEmbed.embedUrl) {
                      setAgentEmbed((prev: any) => (prev ? { ...prev, windowName: w.id } : null));
                      try {
                        agentIframeRef.current?.contentWindow?.postMessage(
                          { type: 'T2_NAVIGATE', payload: { window: w.id, brandId: agentEmbed.brandId } },
                          '*'
                        );
                      } catch {}
                    } else {
                      openRealAgentUnderCore(w.id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition cursor-pointer ${
                    agentEmbed.windowName === w.id
                      ? 'bg-emerald-400/20 text-emerald-100 border-emerald-300/45 shadow-[0_2px_12px_rgba(52,211,153,0.16)]'
                      : 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:text-white hover:border-white/20'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {agentEmbed.fullUrl && (
                <button
                  type="button"
                  onClick={() => window.open(agentEmbed.fullUrl, '_blank', 'noopener,noreferrer')}
                  className="px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-200 text-[10px] font-bold cursor-pointer flex items-center gap-1 transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>فتح الكامل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null))}
                className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/25 border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {agentEmbed.embedUrl ? (
            <iframe
              key={agentEmbed.embedUrl}
              ref={agentIframeRef}
              src={agentEmbed.embedUrl}
              title="T2 Sales Embed"
              className="w-full flex-1 border-0 bg-[#050811]"
              allow="clipboard-write; microphone; camera"
            />
          ) : (
            <div className="w-full flex-1 bg-[#050811] flex items-center justify-center text-slate-300 text-xs font-bold gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>جاري تفعيل الدخول الموحد لإدارة المبيعات T2 Sales...</span>
            </div>
          )}
        </div>
      )}

      {/* FLEXIBLE LIVING MIND-MAP WORKSPACE (ROLE-SCOPED) */}
      {activeDeckTab === 'mind_map' && !studioEmbed?.open && !agentEmbed?.open && (
        <div className="relative z-20 w-full mt-1">
          <React.Suspense
            fallback={
              <div className="p-8 rounded-3xl bg-[#030916] border border-cyan-500/30 text-center text-cyan-200 text-xs font-bold">
                جاري تحميل الخريطة الذهنية التفاعلية...
              </div>
            }
          >
            <JarvisMindMapWorkspace
              brands={
                isMasterAdmin && !adminPreviewVisitor
                  ? allBrandsList
                  : (() => {
                      const targetNorm = String(selectedBrandId || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                      const userEmail = String(storeUser?.email || '').trim().toLowerCase();
                      const scoped = allBrandsList.filter((b: any) => {
                        const idNorm = String(b?.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                        const slugNorm = String(b?.slug || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                        const ownerMail = String(b?.ownerEmail || b?.email || '').trim().toLowerCase();
                        return (
                          (targetNorm && (idNorm === targetNorm || slugNorm === targetNorm)) ||
                          (userEmail && ownerMail && ownerMail === userEmail)
                        );
                      });
                      return scoped.length > 0 ? scoped : currentSelectedBrand ? [currentSelectedBrand] : [];
                    })()
              }
              selectedBrand={currentSelectedBrand}
              isMasterAdmin={isMasterAdmin}
              adminPreviewVisitor={adminPreviewVisitor}
              channelsStatus={activeBrandChannelsStatus}
              onSelectBrand={(id) => handleSelectBrand(id)}
              onOpenBrandHub={(id) => {
                if (id) handleSelectBrand(id);
                setActiveDeckTab('brand_hub');
              }}
              onOpenCatalog={(id) => {
                if (id) handleSelectBrand(id);
                setActiveDeckTab('catalog');
              }}
              onOpenStudio={(v) => openRealStudioUnderCore(v || 'calendar')}
              onOpenAgent={(w) => openRealAgentUnderCore(w || 'crm')}
              onSendCommand={(cmd) => {
                stopAllJarvisAudio();
                handleSendLiveCommand(cmd);
              }}
              onStartTrial={handleStartTrialClick}
            />
          </React.Suspense>
        </div>
      )}

      {/* MASTER TITO EXCLUSIVE LIVE TRADING DESK */}
      {activeDeckTab === 'trading_desk' && isMasterAdmin && !adminPreviewVisitor && !studioEmbed?.open && !agentEmbed?.open && (
        <div className="relative z-20 w-full mt-1">
          <React.Suspense
            fallback={
              <div className="p-8 rounded-3xl bg-[#030814] border border-amber-500/30 text-center text-amber-200 text-xs font-bold">
                جاري تشغيل غرفة التداول والشارت الحي...
              </div>
            }
          >
            <JarvisTradingDesk
              initialSymbol={tradingDeskState.symbol}
              initialInterval={tradingDeskState.interval}
              initialAnalysis={tradingDeskState.analysis}
              onSendCommand={(cmd) => {
                stopAllJarvisAudio();
                handleSendLiveCommand(cmd);
              }}
            />
          </React.Suspense>
        </div>
      )}

      {/* INLINE UNDER-CORE CATALOG TAB */}
      {activeDeckTab === 'catalog' && !studioEmbed?.open && !agentEmbed?.open && (
        <div className="relative z-20 w-full mt-1">
          {currentSelectedBrand ? (
            <JarvisUnifiedCatalogModal
              isOpen={true}
              inlineMode={true}
              onClose={() => setActiveDeckTab('brand_hub')}
              brand={currentSelectedBrand}
              onProductSynced={(newCatalog) => {
                if (!currentSelectedBrand?.id) return;
                setAllBrandsList((prev) => prev.map((b) => (b.id === currentSelectedBrand.id ? { ...b, productsCatalog: newCatalog } : b)));
              }}
            />
          ) : (
            <div className="p-8 rounded-3xl bg-[#04091a]/95 border border-cyan-500/35 text-center space-y-4 font-['Cairo']">
              <div className="text-lg font-black text-white">أسّس براندك لإدارة الكتالوج والمنتجات</div>
              <p className="text-xs text-white/65 max-w-md mx-auto">
                بعد تأسيس براندك بحساب Google ستتمكن من إضافة وتعديل المنتجات والأسعار هنا ومزامنتها فوراً مع المتجر ووكيل الواتساب.
              </p>
              <button
                type="button"
                onClick={handleStartTrialClick}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs shadow-lg cursor-pointer"
              >
                ✨ تأسيس براند جديد الآن (مجاناً 7 أيام)
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};
