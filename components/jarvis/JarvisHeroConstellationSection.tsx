import React from 'react';
import { Send, Layers } from 'lucide-react';
import { JarvisArcReactorCore, JarvisVoicePhase } from './JarvisArcReactorCore';
import { JarvisMasterVoiceDock } from './JarvisMasterVoiceDock';
import { LiveTelemetryNotifier } from '../LiveTelemetryNotifier';
import { resolveBrandWebUrl } from '../../services/brandUrlResolver';
import { getAdminAuthHeaders } from '../../services/adminIdentity';
import { toast } from './jarvisToast';

const ObsidianHolographicConstellation = React.lazy(() =>
  import('../ObsidianHolographicConstellation').then((m) => ({
    default: m.ObsidianHolographicConstellation,
  }))
);

export interface JarvisHeroConstellationSectionProps {
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  persona: 'visitor' | 'trial' | 'client' | 'tito';
  isConstellationFullscreen: boolean;
  setIsConstellationFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  isConstellationCollapsed: boolean;
  setIsConstellationCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  qaHiddenCount: number;
  showQaBrands: boolean;
  setShowQaBrands: (v: boolean) => void;
  showAllEcosystemBrands: boolean;
  setShowAllEcosystemBrands: React.Dispatch<React.SetStateAction<boolean>>;
  allBrandsList: any[];
  setAllBrandsList: React.Dispatch<React.SetStateAction<any[]>>;
  mergeBrandsDeduped: (prev: any[], incoming: any[], replaceAdmin?: boolean) => any[];
  selectedBrandId: string;
  currentSelectedBrand: any;
  isGlobalMasterScope: boolean;
  storeUser: any;
  handleSelectBrand: (id: string) => void;
  handleInspectObsidianNode: (nodeOrId: any) => void;
  openRealAgentUnderCore: (windowName?: string, targetBrandId?: string) => void;
  openRealStudioUnderCore: (view?: string, targetBrandId?: string) => void;
  handleToggleListening: () => void;
  isListening: boolean;
  isPlayingVoice: boolean;
  setIsPlayingVoice: (v: boolean) => void;
  isThinking: boolean;
  isThinkingRef: React.MutableRefObject<boolean>;
  audioLevel: number;
  voicePhase: JarvisVoicePhase;
  transcript: string;
  lastJarvisReply: string;
  setLastJarvisReply: (v: string) => void;
  speakJarvisReply: (replyText: string, audioBase64?: string, forceFullSpeech?: boolean, skipAutoListen?: boolean) => void;
  pendingGreetingPlay: boolean;
  handlePlayPersonaGreeting: (targetPersona?: any, opts?: any) => void;
  wakeWordEnabled: boolean;
  wakeArmed: boolean;
  liveVoiceMode: boolean;
  isLiveApiConnected: boolean;
  stopAllJarvisAudio: () => void;
  handleSendLiveCommand: (cmd: string, opts?: any) => Promise<any>;
  handleCancelThinking: () => void;
  jarvisLoopTraces: Array<{ step: number; toolName: string; status: string; summary?: string }>;
  briefingPreview: { period?: 'morning' | 'evening'; title: string; text: string; delivered?: boolean; note?: string } | null;
  setBriefingPreview: (v: any) => void;
  pendingBrandCreation: {
    brandName: string;
    industry: string;
    appTemplate: string;
    phone?: string;
    isDropshipping?: boolean;
  } | null;
  setPendingBrandCreation: React.Dispatch<React.SetStateAction<any>>;
  textCommandInput: string;
  setTextCommandInput: (v: string) => void;
  activeDeckTab: string;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  detectedVisitorBrand: { businessName?: string };
}

export const JarvisHeroConstellationSection: React.FC<JarvisHeroConstellationSectionProps> = ({
  isMasterAdmin,
  adminPreviewVisitor,
  persona,
  isConstellationFullscreen,
  setIsConstellationFullscreen,
  isConstellationCollapsed,
  setIsConstellationCollapsed,
  qaHiddenCount,
  showQaBrands,
  setShowQaBrands,
  showAllEcosystemBrands,
  setShowAllEcosystemBrands,
  allBrandsList,
  setAllBrandsList,
  mergeBrandsDeduped,
  selectedBrandId,
  currentSelectedBrand,
  isGlobalMasterScope,
  storeUser,
  handleSelectBrand,
  handleInspectObsidianNode,
  openRealAgentUnderCore,
  openRealStudioUnderCore,
  handleToggleListening,
  isListening,
  isPlayingVoice,
  setIsPlayingVoice,
  isThinking,
  isThinkingRef,
  audioLevel,
  voicePhase,
  transcript,
  lastJarvisReply,
  setLastJarvisReply,
  speakJarvisReply,
  pendingGreetingPlay,
  handlePlayPersonaGreeting,
  wakeWordEnabled,
  wakeArmed,
  liveVoiceMode,
  isLiveApiConnected,
  stopAllJarvisAudio,
  handleSendLiveCommand,
  handleCancelThinking,
  jarvisLoopTraces,
  briefingPreview,
  setBriefingPreview,
  pendingBrandCreation,
  setPendingBrandCreation,
  textCommandInput,
  setTextCommandInput,
  activeDeckTab,
  setActiveDeckTab,
  detectedVisitorBrand,
}) => {
  return (
    <div className="w-full flex flex-col items-center justify-start gap-2.5 py-0 mx-auto font-['Cairo'] shrink-0">
      {/* DEDICATED MOBILE-FIRST HERO CORE (Zero overlap on <640px; 3D Constellation opens cleanly in Fullscreen) */}
      <div className="flex sm:hidden w-full flex-col items-center justify-center gap-2 py-2.5 px-3 rounded-3xl bg-[#03091e]/80 border border-cyan-500/25 backdrop-blur-md">
        <button
          type="button"
          onClick={handleToggleListening}
          title="اضغط على النواة للتحدث مع جارفس"
          className="cursor-pointer rounded-full focus:outline-none active:scale-95 transition-transform"
        >
          <JarvisArcReactorCore
            isListening={isListening}
            isPlayingVoice={isPlayingVoice}
            isThinking={isThinking}
            audioLevel={audioLevel}
            voicePhase={voicePhase}
          />
        </button>
        <button
          type="button"
          onClick={() => setIsConstellationFullscreen(true)}
          className="min-h-[40px] px-4 py-2 rounded-full bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <span>🌐 فتح الشبكة الهولوغرامية 360°</span>
        </button>
      </div>

      {/* ADMIN OBSIDIAN LIVING CORE HERO (COLLAPSIBLE & DECLUTTERED) */}
      {isMasterAdmin && !adminPreviewVisitor && persona === 'tito' && (isConstellationFullscreen || (typeof window !== 'undefined' && window.innerWidth >= 640)) && (
        <div className={`${isConstellationFullscreen ? 'flex' : 'hidden sm:flex'} w-full flex-col gap-2 animate-in fade-in duration-300 font-['Cairo'] text-right shrink-0`}>
          <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
            <div className="flex items-center gap-2 text-[11px] font-bold text-sky-200">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
              <span>النواة المركزية 360°</span>
            </div>
            <div className="flex items-center gap-1.5">
              {qaHiddenCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const nextQa = !showQaBrands;
                    setShowQaBrands(nextQa);
                    try {
                      const headers = await getAdminAuthHeaders();
                      const r = await fetch(`/api/cloner/brands?includeAll=1${nextQa ? '&includeQa=1' : ''}`, { credentials: 'include', headers });
                      const d = r.ok ? await r.json() : null;
                      if (d?.success && Array.isArray(d.brands)) {
                        setAllBrandsList(mergeBrandsDeduped([], d.brands, true));
                      }
                    } catch {}
                  }}
                  className={`t2-obsidian-pill px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${showQaBrands ? 'text-amber-200 border-amber-400/50' : 'text-slate-300'}`}
                >
                  {showQaBrands ? 'إخفاء براندات الاختبار' : `إظهار الاختبار (${qaHiddenCount})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAllEcosystemBrands((v) => !v)}
                className="t2-obsidian-pill px-3 py-1 rounded-full text-[10.5px] font-bold text-cyan-200 cursor-pointer"
              >
                {showAllEcosystemBrands ? '🌐 الكل' : '⚡ النشطة فقط'}
              </button>
              <button
                type="button"
                onClick={() => setIsConstellationCollapsed((v) => !v)}
                className="t2-obsidian-pill px-3 py-1 rounded-full text-[10.5px] font-bold text-sky-200 cursor-pointer"
              >
                {isConstellationCollapsed ? '👁️ إظهار الخريطة' : '🔽 إخفاء الخريطة'}
              </button>
            </div>
          </div>
          {!isConstellationCollapsed && (
            <div className="w-full relative overflow-hidden rounded-3xl h-[240px] sm:h-[295px] shrink-0 t2-obsidian-panel border-sky-400/20">
              <React.Suspense fallback={null}>
                <ObsidianHolographicConstellation
                  compact={false}
                  showSectorFilters={isMasterAdmin && !adminPreviewVisitor}
                  isFullscreen={isConstellationFullscreen}
                  onToggleFullscreen={() => setIsConstellationFullscreen((v) => !v)}
                  brands={(showAllEcosystemBrands
                    ? allBrandsList
                    : allBrandsList.filter((b: any) => b?.metaConnected || b?.whatsappConnected || b?.youtubeConnected || b?.lifecycleStage !== 'paused_archive')
                  ).map((b: any) => ({
                    id: b.id,
                    slug: b.slug,
                    name: b.name,
                    businessType: b.businessType,
                    sourceApp: b.sourceApp,
                    phone: b.phone,
                    logoUrl: b.logo || b.logoUrl || b.brandKit?.logoUrl || '',
                    primaryColor: b.primaryColor,
                    postsCount: Number((b as any).studioPostsCount ?? (Array.isArray(b.weekContentPlan) ? b.weekContentPlan.length : 0)),
                    conversationsCount: Number((b as any).liveWhatsappMessagesCount ?? 0),
                    hasWhatsApp: Boolean((b as any).whatsappConnected),
                    hasMeta: Boolean((b as any).metaConnected || (b as any).metaPageId),
                  }))}
                  selectedBrandId={selectedBrandId}
                  onSelectBrand={(id) => {
                    handleSelectBrand(id);
                    handleInspectObsidianNode(id);
                  }}
                  onOpenStore={(slug) => {
                    const matched = allBrandsList.find((item: any) => item.slug === slug || item.id === slug);
                    const u = resolveBrandWebUrl(matched || { slug });
                    if (u) window.open(u, '_blank', 'noopener,noreferrer');
                  }}
                  onOpenChat={(bId) => {
                    openRealAgentUnderCore('crm', bId || currentSelectedBrand?.slug || currentSelectedBrand?.id);
                  }}
                  onOpenStudio={(bId) => {
                    openRealStudioUnderCore('calendar', bId || currentSelectedBrand?.titoStudioClinicId || currentSelectedBrand?.slug || currentSelectedBrand?.id);
                  }}
                  centerCore={
                    <button
                      type="button"
                      onClick={handleToggleListening}
                      title="اضغط على النواة للتحدث مع جارفس"
                      className="cursor-pointer rounded-full focus:outline-none hover:scale-105 active:scale-95 transition-transform"
                    >
                      <JarvisArcReactorCore
                        isListening={isListening}
                        isPlayingVoice={isPlayingVoice}
                        isThinking={isThinking}
                        audioLevel={audioLevel}
                        voicePhase={voicePhase}
                      />
                    </button>
                  }
                  className="!bg-transparent !border-transparent !shadow-none"
                />
              </React.Suspense>
            </div>
          )}
          {isConstellationCollapsed && (
            <div className="w-full flex justify-center py-1">
              <button
                type="button"
                onClick={handleToggleListening}
                title="اضغط على النواة للتحدث مع جارفس"
                className="cursor-pointer rounded-full focus:outline-none hover:scale-105 active:scale-95 transition-transform"
              >
                <JarvisArcReactorCore
                  isListening={isListening}
                  isPlayingVoice={isPlayingVoice}
                  isThinking={isThinking}
                  audioLevel={audioLevel}
                  voicePhase={voicePhase}
                />
              </button>
            </div>
          )}
        </div>
      )}

      {/* PUBLIC/TRIAL/CLIENT CONSTELLATION ORB (CLEAN CORE + REAL BRANDS ONLY — NO FAKE DEMO PLANETS) */}
      {(persona !== 'tito' || !isMasterAdmin || adminPreviewVisitor) && (isConstellationFullscreen || (typeof window !== 'undefined' && window.innerWidth >= 640)) && (
        <div className={`${isConstellationFullscreen ? 'block' : 'hidden sm:block'} w-full ${persona === 'visitor' ? 'h-[145px] sm:h-[165px]' : 'h-[180px] sm:h-[215px]'} sm:min-h-[180px] shrink-0 relative overflow-hidden rounded-3xl transition-all duration-300`}>
          <React.Suspense fallback={null}>
            <ObsidianHolographicConstellation
              compact={true}
              showSectorFilters={false}
              isFullscreen={isConstellationFullscreen}
              onToggleFullscreen={() => setIsConstellationFullscreen((v) => !v)}
              brands={
                persona !== 'visitor' && !adminPreviewVisitor && allBrandsList.length > 0
                  ? (() => {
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
                      return (scoped.length > 0 ? scoped : currentSelectedBrand ? [currentSelectedBrand] : []).map((b: any) => ({
                        id: b.id,
                        slug: b.slug,
                        name: b.name,
                        businessType: b.businessType,
                        postsCount: Number((b as any).studioPostsCount ?? 1),
                        logoUrl: b.logo || b.logoUrl || b.brandKit?.logoUrl || '',
                        hasWhatsApp: Boolean((b as any).whatsappConnected),
                        hasMeta: Boolean((b as any).metaConnected),
                      }));
                    })()
                  : []
              }
              selectedBrandId={selectedBrandId || ''}
              onSelectBrand={(id) => {
                handleSelectBrand(id);
              }}
              centerCore={
                <button
                  type="button"
                  onClick={handleToggleListening}
                  title="اضغط على النواة للتحدث مع جارفس"
                  className="cursor-pointer rounded-full focus:outline-none hover:scale-105 active:scale-95 transition-transform"
                >
                  <JarvisArcReactorCore
                    isListening={isListening}
                    isPlayingVoice={isPlayingVoice}
                    isThinking={isThinking}
                    audioLevel={audioLevel}
                    voicePhase={voicePhase}
                  />
                </button>
              }
              className="!bg-transparent !border-cyan-400/20 !shadow-none"
            />
          </React.Suspense>
        </div>
      )}

      {/* DEDICATED NON-OVERLAPPING TOP CONTROL STACK (Voice Dock + Wake Guard + Text Bar) */}
      <div className="shrink-0 relative z-20 w-full max-w-2xl flex flex-col items-center gap-2 px-1 pt-1">
        <JarvisMasterVoiceDock
          transcript={transcript}
          lastReplyText={lastJarvisReply}
          onClearLastReply={() => setLastJarvisReply('')}
          onReplayFullReply={() => speakJarvisReply(lastJarvisReply, undefined, true, true)}
          pendingGreetingPlay={pendingGreetingPlay}
          onPlayPendingGreeting={() => handlePlayPersonaGreeting(persona, { skipAutoListen: true })}
          wakeWordEnabled={wakeWordEnabled}
          wakeArmed={wakeArmed}
          voicePhase={voicePhase}
          liveVoiceMode={liveVoiceMode}
          isLiveApiConnected={isLiveApiConnected}
          activeBrandName={persona === 'visitor' || isGlobalMasterScope ? undefined : currentSelectedBrand?.name}
          onQuickCommand={(cmd) => {
            if (isThinking || isThinkingRef.current) return;
            stopAllJarvisAudio();
            handleSendLiveCommand(cmd);
          }}
          isThinking={isThinking}
          isListening={isListening}
          isPlayingVoice={isPlayingVoice}
          audioLevel={audioLevel}
          persona={persona}
          handleToggleListening={handleToggleListening}
          handlePlayPersonaGreeting={handlePlayPersonaGreeting}
          setIsPlayingVoice={setIsPlayingVoice}
          onCancelThinking={handleCancelThinking}
        />

        {/* Live ReAct Agentic Loop Trace Pills */}
        {jarvisLoopTraces.length > 0 && (
          <div className="shrink-0 w-full max-w-2xl px-2 py-1.5 rounded-2xl bg-[#041026]/85 border border-cyan-500/30 flex flex-wrap items-center gap-1.5 justify-center text-[10px] font-['Cairo']">
            <span className="text-cyan-300 font-black">حلقات تنفيذ جارفس:</span>
            {jarvisLoopTraces.map((tr) => (
              <span
                key={`${tr.step}_${tr.toolName}`}
                className={`px-2 py-0.5 rounded-full border font-bold ${
                  tr.status === 'running'
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 animate-pulse'
                    : tr.status === 'error'
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                }`}
              >
                #{tr.step} {tr.toolName} {tr.status === 'running' ? '⏳' : tr.status === 'error' ? '⚠️' : '✓'}
              </span>
            ))}
          </div>
        )}

        {/* Visible Briefing Card (Morning / Evening Executive Report) */}
        {briefingPreview && (
          <div className="shrink-0 w-full max-w-xl p-3 rounded-2xl bg-[#041129]/95 border-2 border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.2)] text-right space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-200">{briefingPreview.title}</span>
              <button
                type="button"
                onClick={() => setBriefingPreview(null)}
                aria-label="إغلاق التقرير"
                className="text-[11px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-rose-500/25 text-white/80 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="text-[11px] text-white/85 whitespace-pre-line leading-relaxed">{briefingPreview.text}</div>
          </div>
        )}

        {/* Pending Brand Creation Confirmation Card (Never silently hijacks Cockpit on vague prompt) */}
        {pendingBrandCreation && (
          <div className="shrink-0 w-full max-w-xl p-3 rounded-2xl bg-[#041129]/95 border-2 border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.2)] text-right space-y-2">
            <div className="text-xs font-black text-amber-200">
              تأكيد إنشاء براند جديد: {pendingBrandCreation.brandName} ({pendingBrandCreation.industry})
            </div>
            <div className="text-[11px] text-white/75">
              سيتم إنشاء مساحة عمل مستقلة بنموذج ({pendingBrandCreation.appTemplate === 'services_booking' ? 'تطبيق حجوزات وخدمات' : 'متجر إلكتروني'}) دون المساس ببيانات براندك الحالي.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={pendingBrandCreation.brandName}
                onChange={(e) => setPendingBrandCreation((prev: any) => (prev ? { ...prev, brandName: e.target.value } : prev))}
                placeholder="اكتب اسم البراند المختصر..."
                className="px-2.5 py-1.5 rounded-xl bg-black/55 border border-white/15 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <input
                type="tel"
                value={pendingBrandCreation.phone || ''}
                onChange={(e) => setPendingBrandCreation((prev: any) => (prev ? { ...prev, phone: e.target.value } : prev))}
                placeholder="رقم الواتساب (اختياري)..."
                className="px-2.5 py-1.5 rounded-xl bg-black/55 border border-white/15 text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
                dir="ltr"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const p = pendingBrandCreation;
                  const cleanName = String(p.brandName || '').trim() || 'براند جديد';
                  const phonePart = p.phone && p.phone.trim() ? ` ورقم واتساب ${p.phone.trim()}` : '';
                  setPendingBrandCreation(null);
                  handleSendLiveCommand(`تأكيد إنشاء البراند: اعمل ${p.appTemplate === 'services_booking' ? 'تطبيق حجوزات' : 'متجر إلكتروني'} باسم "${cleanName}" في مجال ${p.industry}${phonePart}`);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                ✅ تأكيد وإنشاء البراند الآن
              </button>
              <button
                type="button"
                onClick={() => setPendingBrandCreation(null)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-white/80 text-xs font-bold cursor-pointer"
              >
                ❌ إلغاء والبقاء على البراند الحالي
              </button>
            </div>
          </div>
        )}

        {/* Direct Free-Text Command Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = textCommandInput.trim();
            if (!q) return;
            if (isThinking || isThinkingRef.current) {
              toast.info('جارفيس يجهز الرد على رسالتك السابقة حالياً، انتظر لحظة ثم أعد الإرسال.');
              return;
            }
            setTextCommandInput('');
            stopAllJarvisAudio();
            handleSendLiveCommand(q);
          }}
          className="shrink-0 w-full max-w-xl flex items-center gap-2 px-1"
        >
          <input
            type="text"
            value={textCommandInput}
            onChange={(e) => setTextCommandInput(e.target.value)}
            placeholder="اكتب أمرك أو سؤالك لجارفيس مباشرة..."
            className="flex-1 bg-[#03091e]/95 border border-cyan-500/40 focus:border-cyan-400 rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none shadow-inner"
          />
          <button
            type="submit"
            disabled={isThinking || !textCommandInput.trim()}
            className="px-4 py-2.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-black font-black text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-[0_0_15px_rgba(0,240,255,0.25)]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>إرسال</span>
          </button>
        </form>
      </div>

      {/* RETURN TO BRAND HUB WHEN IN SUB-DECKS */}
      {isMasterAdmin && !adminPreviewVisitor && persona === 'tito' && activeDeckTab !== 'brand_hub' && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveDeckTab('brand_hub')}
            className="min-h-[38px] py-1.5 px-3.5 rounded-full bg-cyan-950/75 hover:bg-cyan-500/25 border border-cyan-400/45 text-cyan-200 text-[11px] font-bold flex items-center gap-1.5 transition backdrop-blur-xl cursor-pointer font-['Cairo']"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>العودة إلى غرفة البراند الرئيسية</span>
          </button>
        </div>
      )}

      {persona === 'visitor' && detectedVisitorBrand.businessName && (
        <div className="w-full max-w-md p-2.5 rounded-2xl bg-[#040b1e]/90 border border-emerald-500/35 flex items-center justify-between gap-3 shadow-lg" dir="rtl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-black font-black text-xs shrink-0">
              {detectedVisitorBrand.businessName.slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-white truncate">
                📱 معاينة حية: {detectedVisitorBrand.businessName}
              </div>
              <div className="text-[10px] text-emerald-300 truncate">
                تطبيق PWA متكامل بالهوية والألوان والكتالوج
              </div>
            </div>
          </div>
          <span className="text-[9px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-400/30 shrink-0">
            LIVE PREVIEW
          </span>
        </div>
      )}

      {/* SWARM & EXECUTIVE SERVICES SUMMARY DRAWER (Unified in BattleStation + Chat) */}
      <LiveTelemetryNotifier
        isMasterAdmin={isMasterAdmin}
        activeBrandId={currentSelectedBrand?.id !== 'clean_master' ? currentSelectedBrand?.id : undefined}
      />
    </div>
  );
};
