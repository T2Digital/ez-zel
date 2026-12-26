import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  Minimize2,
  Maximize2,
  VolumeX,
  Volume2,
  X,
} from 'lucide-react';
import { stopVoice } from '../../services/speechService';
import { SOVEREIGN_GLOBAL_SCOPE } from '../../hooks/useJarvisBrandScope';

const MissionClock: React.FC = React.memo(() => {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour12: false })
  );
  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="hidden sm:inline font-mono text-xs md:text-sm font-bold text-slate-300 tracking-wider">
      {clock}
    </span>
  );
});

export interface JarvisTopStatusBarProps {
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  setAdminPreviewVisitor: React.Dispatch<React.SetStateAction<boolean>>;
  persona: 'visitor' | 'trial' | 'client' | 'tito';
  setPersona: React.Dispatch<React.SetStateAction<'visitor' | 'trial' | 'client' | 'tito'>>;
  allBrandsList: any[];
  realStats: any;
  isGlobalMasterScope: boolean;
  currentSelectedBrand: any;
  selectedBrandId: string;
  activeDeckTab: string;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  handleSelectBrand: (id: string) => void;
  handleInspectObsidianNode: (nodeOrId: any) => void;
  scrollToWorkspace: () => void;
  setIsOnboardingOpen: (v: boolean) => void;
  isStartingGoogleTrial: boolean;
  handleStartTrialClick: () => void;
  stopAllJarvisAudio: () => void;
  onNavigateTo?: (route: string) => void;
  storeUser: any;
  onClose: () => void;
  isEzZelNavOpen: boolean;
  setIsEzZelNavOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveDynamicWidget: (w: any) => void;
  isFullscreen: boolean;
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  isPlayingVoice: boolean;
  setIsPlayingVoice: (v: boolean) => void;
  handlePlayPersonaGreeting: (targetPersona?: any, opts?: any) => void;
  isHomePage: boolean;
}

export const JarvisTopStatusBar: React.FC<JarvisTopStatusBarProps> = ({
  isMasterAdmin,
  adminPreviewVisitor,
  setAdminPreviewVisitor,
  persona,
  setPersona,
  allBrandsList,
  realStats,
  isGlobalMasterScope,
  currentSelectedBrand,
  selectedBrandId,
  activeDeckTab,
  setActiveDeckTab,
  handleSelectBrand,
  handleInspectObsidianNode,
  scrollToWorkspace,
  setIsOnboardingOpen,
  isStartingGoogleTrial,
  handleStartTrialClick,
  stopAllJarvisAudio,
  onNavigateTo,
  storeUser,
  onClose,
  isEzZelNavOpen,
  setIsEzZelNavOpen,
  setActiveDynamicWidget,
  isFullscreen,
  setIsFullscreen,
  isPlayingVoice,
  setIsPlayingVoice,
  handlePlayPersonaGreeting,
  isHomePage,
}) => {
  const renderBrandOptions = () =>
    allBrandsList
      .filter((b: any) =>
        Boolean(
          (b?.id || b?.slug) &&
            String(b?.name || b?.businessName || b?.englishName || b?.slug || b?.id || '').trim()
        )
      )
      .map((b: any) => {
        const optVal = b.id || b.slug;
        const optLabel =
          String(b.name || '').trim() ||
          String(b.businessName || '').trim() ||
          String(b.englishName || '').trim() ||
          String(b.slug || b.id || '').replace(/[-_]+/g, ' ').trim();
        const stageSuffix =
          b.lifecycleStage === 'trial'
            ? ' (تجربة)'
            : b.lifecycleStage === 'self_growth'
              ? ' (ذاتي)'
              : '';
        return (
          <option key={optVal} value={optVal} className="bg-[#020614] text-white">
            {optLabel}{stageSuffix}
          </option>
        );
      });

  const handleScopeChange = (nextId: string) => {
    if (nextId === SOVEREIGN_GLOBAL_SCOPE) {
      handleSelectBrand(SOVEREIGN_GLOBAL_SCOPE);
      if (activeDeckTab !== 'trading_desk' && activeDeckTab !== 'mind_map' && activeDeckTab !== 'vault_crm') {
        setActiveDeckTab('mind_map');
      }
    } else if (nextId) {
      handleSelectBrand(nextId);
      handleInspectObsidianNode(nextId);
      scrollToWorkspace();
    }
  };

  return (
    <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-white/[0.08] bg-[#060913]/92 backdrop-blur-2xl shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
      {/* Left: Real Ecosystem Telemetry & Clock */}
      <div className="hidden sm:flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-65" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]" />
          </span>
          <MissionClock />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] font-['Cairo'] border-r border-white/10 pr-2.5 shrink-0">
          {isMasterAdmin && !adminPreviewVisitor ? (
            <>
              <span className="hidden md:inline-block px-2.5 py-0.5 rounded-full bg-amber-400/12 border border-amber-300/35 text-amber-200 font-black whitespace-nowrap">
                👑 T2OS Executive
              </span>
              <button
                type="button"
                onClick={() => setActiveDeckTab((prev: string) => (prev === 'vault_crm' ? 'brand_hub' : 'vault_crm'))}
                className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-white/[0.045] hover:bg-white/[0.09] border border-white/[0.10] hover:border-amber-300/40 text-slate-200 font-bold whitespace-nowrap transition cursor-pointer"
                title="عرض وإدارة جميع البراندات الموحدة"
              >
                {allBrandsList.length || realStats.totalVaultBrandsCount || 0} براند نشط
              </button>
            </>
          ) : persona === 'client' ? (
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 font-black whitespace-nowrap">
              💎 شريك نجاح مفعّل
            </span>
          ) : persona === 'trial' ? (
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-amber-400/12 border border-amber-300/30 text-amber-100 font-bold whitespace-nowrap">
              ✨ تجربة مجانية 7 أيام
            </span>
          ) : (
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/15 text-slate-200 font-bold whitespace-nowrap">
              تجربة مجانية 7 أيام
            </span>
          )}
          {isMasterAdmin && !adminPreviewVisitor && allBrandsList.length > 0 && (
            <select
              aria-label="اختيار البراند النشط"
              value={isGlobalMasterScope ? SOVEREIGN_GLOBAL_SCOPE : currentSelectedBrand?.id || selectedBrandId || SOVEREIGN_GLOBAL_SCOPE}
              onChange={(e) => handleScopeChange(e.target.value)}
              className="max-w-[215px] px-2.5 py-1 rounded-xl bg-white/[0.045] border border-white/[0.12] hover:border-amber-300/40 text-[11px] font-bold text-slate-100 focus:outline-none focus:border-amber-300/60 cursor-pointer transition"
            >
              <option value={SOVEREIGN_GLOBAL_SCOPE} className="bg-[#060913] text-amber-200 font-black">
                👑 القيادة الشاملة (كل المنظومة)
              </option>
              {renderBrandOptions()}
            </select>
          )}
        </div>
      </div>

      {/* Center: Official Unified T2OS Executive Title */}
      <div className="flex items-center justify-between w-full sm:w-auto gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex sm:hidden h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-300" />
          </span>
          <Cpu className="w-4 h-4 text-amber-300 shrink-0" />
          <h1 className="text-xs md:text-sm font-black tracking-wide text-white/95 font-['Cairo'] whitespace-nowrap truncate">
            T2OS <span className="text-amber-300/80 mx-0.5">•</span> جارفس{' '}
            <span className="hidden md:inline text-slate-400 font-bold text-[11.5px]">
              | منصة الحلول الرقمية لتطوير الأعمال
            </span>
          </h1>
        </div>
        {isMasterAdmin && !adminPreviewVisitor && allBrandsList.length > 0 && (
          <select
            aria-label="اختيار البراند النشط للموبايل"
            value={isGlobalMasterScope ? SOVEREIGN_GLOBAL_SCOPE : currentSelectedBrand?.id || selectedBrandId || SOVEREIGN_GLOBAL_SCOPE}
            onChange={(e) => handleScopeChange(e.target.value)}
            className="sm:hidden max-w-[165px] px-2 py-1 rounded-xl bg-white/[0.05] border border-white/[0.12] text-[10.5px] font-bold text-slate-100 focus:outline-none cursor-pointer"
          >
            <option value={SOVEREIGN_GLOBAL_SCOPE} className="bg-[#060913] text-amber-200 font-black">
              👑 القيادة الشاملة
            </option>
            {renderBrandOptions()}
          </select>
        )}
      </div>

      {/* Right: Role-Separated Action Buttons */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto min-w-0">
        <div className="flex items-center gap-1.5 w-full sm:w-auto flex-nowrap sm:flex-wrap min-w-0 overflow-x-auto scrollbar-none pb-0.5 pt-1.5 sm:pt-0 border-t border-white/10 sm:border-t-0">
          {isMasterAdmin && !adminPreviewVisitor ? (
            <>
              <button
                onClick={() => setIsOnboardingOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs whitespace-nowrap shadow-[0_6px_20px_rgba(245,158,11,0.25)] transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>براند جديد</span>
              </button>

              <button
                onClick={() => setActiveDeckTab((prev: string) => (prev === 'vault_crm' ? 'brand_hub' : 'vault_crm'))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer ${
                  activeDeckTab === 'vault_crm'
                    ? 'bg-amber-400/20 text-amber-100 border-amber-300/45 shadow-[0_0_16px_rgba(251,191,36,0.16)]'
                    : 'bg-white/[0.045] hover:bg-white/[0.09] text-slate-200 border-white/[0.10] hover:border-amber-300/35'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>إدارة الأسطول</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isStartingGoogleTrial}
                onClick={handleStartTrialClick}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-black text-[11px] sm:text-xs whitespace-nowrap shadow-[0_6px_20px_rgba(245,158,11,0.25)] transition-all cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isStartingGoogleTrial ? 'جاري تسجيل الدخول...' : 'تجهيز براندك الآن'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllJarvisAudio();
                  if (onNavigateTo) onNavigateTo('/pricing?upgrade=1');
                  else window.location.href = '/pricing';
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-purple-500/20 text-purple-200 border border-purple-400/35 font-bold text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer"
              >
                <span>الباقات والأسعار</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllJarvisAudio();
                  const dest = storeUser
                    ? isMasterAdmin
                      ? '/admin'
                      : currentSelectedBrand?.slug
                        ? `/client/${encodeURIComponent(currentSelectedBrand.slug)}`
                        : '/command-center'
                    : '/auth';
                  if (onNavigateTo) onNavigateTo(dest);
                  else {
                    onClose();
                    window.location.assign(dest);
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-cyan-500/20 text-cyan-200 border border-cyan-400/35 font-bold text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer"
              >
                <span>{storeUser ? 'لوحة التحكم' : 'دخول العملاء'}</span>
              </button>
            </>
          )}
        </div>

        {/* Pinned Header Controls + Consolidated More Dropdown */}
        <div className="flex items-center justify-end gap-1.5 shrink-0 w-full sm:w-auto relative">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsEzZelNavOpen((v) => !v)}
              className={`px-2 sm:px-2.5 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-black whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                isEzZelNavOpen
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                  : 'bg-white/5 hover:bg-cyan-500/15 text-cyan-200 border-cyan-500/35'
              }`}
              title="أدوات إضافية وتطبيق الظل وصحة المنظومة"
            >
              <span>⋯ المزيد</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${isEzZelNavOpen ? 'rotate-180' : ''}`} />
            </button>
            {isEzZelNavOpen && (
              <div
                className="absolute left-0 sm:right-0 top-full mt-2 w-64 rounded-2xl bg-[#040b1f]/98 border border-cyan-400/45 shadow-[0_12px_40px_rgba(0,240,255,0.28)] backdrop-blur-2xl p-2 flex flex-col gap-1 z-[9999] text-right font-['Cairo']"
                dir="rtl"
              >
                {isMasterAdmin && !adminPreviewVisitor && (
                  <button
                    type="button"
                    onClick={async () => {
                      setIsEzZelNavOpen(false);
                      try {
                        const res = await fetch('/api/system/ecosystem-health');
                        const json = await res.json();
                        if (json.ok) {
                          setActiveDynamicWidget({ widgetType: 'ecosystem_health', data: json });
                        }
                      } catch {}
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-emerald-500/20 text-xs font-black text-emerald-300 flex items-center justify-between cursor-pointer text-right"
                  >
                    <span>📡 صحة المنظومة والربط</span>
                    <span className="text-[10px] text-emerald-400 font-mono">Live</span>
                  </button>
                )}
                {isMasterAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEzZelNavOpen(false);
                      setAdminPreviewVisitor((prev) => {
                        const next = !prev;
                        setPersona(next ? 'visitor' : 'tito');
                        return next;
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-cyan-500/20 text-xs font-black text-cyan-200 flex items-center justify-between cursor-pointer text-right"
                  >
                    <span>{adminPreviewVisitor ? '🛡️ العودة لوضع الإدارة' : '👁️ معاينة كزائر'}</span>
                  </button>
                )}
                {isMasterAdmin && !adminPreviewVisitor && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEzZelNavOpen(false);
                        stopAllJarvisAudio();
                        if (onNavigateTo) onNavigateTo('/planet');
                        else window.location.assign('/planet');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-cyan-500/20 text-xs font-black text-white flex items-center justify-between cursor-pointer text-right"
                    >
                      <span>🪐 داشبورد الكوكب والمدارات</span>
                      <span className="text-[10px] text-cyan-300 font-mono">/planet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEzZelNavOpen(false);
                        stopAllJarvisAudio();
                        if (onNavigateTo) onNavigateTo('/chat');
                        else window.location.assign('/chat');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-emerald-500/20 text-xs font-black text-emerald-200 flex items-center justify-between cursor-pointer text-right"
                    >
                      <span>💬 الشات الشخصي مع الظل</span>
                      <span className="text-[10px] text-emerald-300 font-mono">/chat</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsEzZelNavOpen(false);
                    stopAllJarvisAudio();
                    if (onNavigateTo) onNavigateTo('/affiliate');
                    else window.location.assign('/affiliate');
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-amber-500/20 text-xs font-black text-amber-200 flex items-center justify-between cursor-pointer text-right"
                >
                  <span>💸 برنامج اعمل فلوس (العمولة)</span>
                  <span className="text-[10px] text-amber-300 font-mono">/affiliate</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEzZelNavOpen(false);
                    stopAllJarvisAudio();
                    if (onNavigateTo) onNavigateTo('/pricing');
                    else window.location.assign('/pricing');
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-purple-500/20 text-xs font-black text-purple-200 flex items-center justify-between cursor-pointer text-right"
                >
                  <span>💳 الباقات والاشتراكات</span>
                  <span className="text-[10px] text-purple-300 font-mono">/pricing</span>
                </button>
                {persona !== 'visitor' && currentSelectedBrand?.slug && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEzZelNavOpen(false);
                      window.open(`/client/${encodeURIComponent(currentSelectedBrand.slug)}`, '_blank', 'noopener,noreferrer');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-black text-cyan-200 flex items-center justify-between cursor-pointer text-right"
                  >
                    <span>🎯 بوابة العميل الموحدة</span>
                    <span className="text-[10px] text-cyan-300">↗</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'تصغير' : 'ملء الشاشة بالكامل'}
            className="p-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 transition-all shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => {
              if (isPlayingVoice) {
                stopVoice();
                setIsPlayingVoice(false);
              } else {
                handlePlayPersonaGreeting(persona);
              }
            }}
            title="تشغيل / إيقاف الصوت"
            className={`p-2 rounded-xl border transition-all shrink-0 ${
              isPlayingVoice
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.4)]'
                : 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20'
            }`}
          >
            {isPlayingVoice ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {!isHomePage && (
            <button
              type="button"
              onClick={() => {
                stopAllJarvisAudio();
                onClose();
                if (typeof window !== 'undefined' && window.location.pathname === '/jarvis') {
                  window.history.replaceState({}, '', '/pricing');
                }
              }}
              title="إغلاق المحطة"
              aria-label="إغلاق المحطة"
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 border border-white/10 hover:border-rose-500/40 transition-all cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
