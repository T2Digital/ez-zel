import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles, ArrowRight, ExternalLink, Layers,
} from 'lucide-react';
import { playShadowVoice, stopVoice } from '../services/speechService';
const JarvisAutonomousAgencyDeck = React.lazy(() => import('./jarvis/JarvisAutonomousAgencyDeck').then(m => ({ default: m.JarvisAutonomousAgencyDeck })));
const ClientOnboardingModal = React.lazy(() => import('./chat/ClientOnboardingModal').then(m => ({ default: m.ClientOnboardingModal })));
const VisitorIntelligenceOnboarding = React.lazy(() => import('./chat/VisitorIntelligenceOnboarding').then(m => ({ default: m.VisitorIntelligenceOnboarding })));
const SpaceCanvas = React.lazy(() => import('./SpaceCanvas'));
const JarvisUnifiedCatalogModal = React.lazy(() => import('./jarvis/JarvisUnifiedCatalogModal').then(m => ({ default: m.JarvisUnifiedCatalogModal })));
import { JarvisContentPostCard } from './jarvis/JarvisContentPostCard';
const JarvisStudioCalendarDeck = React.lazy(() => import('./jarvis/JarvisStudioCalendarDeck').then(m => ({ default: m.JarvisStudioCalendarDeck })));
const JarvisAgentFleetDeck = React.lazy(() => import('./jarvis/JarvisAgentFleetDeck').then(m => ({ default: m.JarvisAgentFleetDeck })));
import { resolveBrandWebUrl } from '../services/brandUrlResolver';
const JarvisBrandCommandHub = React.lazy(() => import('./jarvis/JarvisBrandCommandHub').then(m => ({ default: m.JarvisBrandCommandHub })));
const JarvisOperationsDecks = React.lazy(() => import('./jarvis/JarvisOperationsDecks').then(m => ({ default: m.JarvisOperationsDecks })));
import { JarvisTopStatusBar } from './jarvis/JarvisTopStatusBar';
import { JarvisHeroConstellationSection } from './jarvis/JarvisHeroConstellationSection';
import { JarvisWorkspaceNavBar } from './jarvis/JarvisWorkspaceNavBar';
import { JarvisEmbeddedLiveDocks } from './jarvis/JarvisEmbeddedLiveDocks';
import { JarvisModalsOverlayStack } from './jarvis/JarvisModalsOverlayStack';
import { useJarvisBrandScope, SOVEREIGN_GLOBAL_SCOPE } from '../hooks/useJarvisBrandScope';
import { useJarvisVoiceSession } from '../hooks/useJarvisVoiceSession';
import { useJarvisVoiceBridge } from '../hooks/useJarvisVoiceBridge';
import { useJarvisActions } from '../hooks/useJarvisActions';
import { normalizeArabicBrandText, normalizeIdKey, normalizePhoneKey } from '../services/brandCanonicalizer';
import { BRAND_VAULT } from '../services/brandVault';
import { shadowDB } from '../services/dbService';
import { useAppStore } from '../services/store';
import { isMasterAdminEmail, getAdminAuthHeaders } from '../services/adminIdentity';
import { jarvisVoiceSocket } from '../services/jarvisVoiceSocketService';

const toast = {
  success: (msg: string) => console.log('[Toast Success]:', msg),
  error: (msg: string) => console.error('[Toast Error]:', msg),
  info: (msg: string) => console.log('[Toast Info]:', msg)
};

interface JarvisBattleStationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPersona?: 'visitor' | 'trial' | 'client' | 'tito';
  onNavigateTo?: (section: string) => void;
  isHomePage?: boolean;
}

export const JarvisBattleStationModal: React.FC<JarvisBattleStationModalProps> = ({
  isOpen,
  onClose,
  initialPersona,
  onNavigateTo,
  isHomePage = false
}) => {
  // Master Admin verification (Strict Sovereignty Isolation)
  const storeUser = useAppStore((s) => s.user);
  const storeUserEmail = (storeUser?.email || '').toLowerCase();
  const isMasterAdmin = typeof window !== 'undefined' && (
    localStorage.getItem('tito_admin_master') === 'true' ||
    Boolean(localStorage.getItem('t2os_admin_token')) ||
    isMasterAdminEmail(storeUserEmail) ||
    (storeUser?.tier === 'sovereign' && Boolean(storeUser?.name?.includes('تيتو')))
  );

  // Active Persona: Supports ?persona=visitor|trial|client QA preview override, Master Tito, Paid Client, Trial Brand Owner, or New Visitor
  const ownerScopeKey = storeUserEmail || 'visitor';
  const readScopedTrialBrand = (): any | null => {
    try {
      const rawTrial = localStorage.getItem('t2_active_trial_brand');
      if (!rawTrial) return null;
      const tb = JSON.parse(rawTrial);
      if (!tb || (!tb.id && !tb.slug && !tb.name)) return null;
      const tbOwner = String(tb.ownerEmail || '').toLowerCase().trim();
      if (storeUserEmail && (!tbOwner || tbOwner !== storeUserEmail)) return null;
      if (!storeUserEmail && tbOwner) return null;
      return tb;
    } catch {
      return null;
    }
  };
  const urlParamsObj = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const urlPersonaOverride = urlParamsObj ? urlParamsObj.get('persona') : null;
  const urlStartTrial = urlParamsObj ? urlParamsObj.get('startTrial') === '1' : false;
  const visitorOnboardingRef = useRef<HTMLDivElement>(null);
  const hasUrlPreviewOverride = urlPersonaOverride === 'visitor' || urlPersonaOverride === 'trial' || urlPersonaOverride === 'client';
  const [adminPreviewVisitor, setAdminPreviewVisitor] = useState<boolean>(() => hasUrlPreviewOverride);
  const [persona, setPersona] = useState<'visitor' | 'trial' | 'client' | 'tito'>(() => {
    if (urlPersonaOverride === 'visitor' || urlPersonaOverride === 'trial' || urlPersonaOverride === 'client') {
      return urlPersonaOverride;
    }
    if (isMasterAdmin) return initialPersona === 'client' ? 'tito' : (initialPersona || 'tito');
    if (initialPersona) return initialPersona;
    try {
      const tb = readScopedTrialBrand();
      if (tb) {
        if (tb?.subscriptionStatus === 'active' || tb?.lifecycleStage === 'active_client' || tb?.isPaid === true) {
          return 'client';
        }
        if (tb?.id || tb?.name) return 'trial';
      }
      const rawJourney = localStorage.getItem('ezzel_visitor_journey_v1');
      if (rawJourney && !storeUserEmail) {
        const vj = JSON.parse(rawJourney);
        if (vj?.generatedBrand?.name) return 'trial';
      }
    } catch {}
    return 'visitor';
  });
  const [textCommandInput, setTextCommandInput] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const voiceSession = useJarvisVoiceSession({ isOpen });
  const {
    wakeWordEnabled,
    wakeArmed,
    isListening,
    isPlayingVoice,
    setIsPlayingVoice,
    isThinking,
    setIsThinking,
    liveVoiceMode,
    isLiveApiConnected,
    setIsLiveApiConnected,
    voicePhase,
    voicePhaseRef,
    setVoicePhaseSync,
    isPlayingVoiceRef,
    isThinkingRef,
    autoLoopEnabledRef,
    liveVoiceModeRef,
    handleSendLiveCommandRef,
    clearMicRestartTimer,
    scheduleMicRestart,
  } = voiceSession;
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAdkVentureOpen, setIsAdkVentureOpen] = useState(false);
  const [adkPresetName, setAdkPresetName] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isConstellationFullscreen, setIsConstellationFullscreen] = useState(false);
  const [isMatrixWallOpen, setIsMatrixWallOpen] = useState(false);
  const [isEzZelNavOpen, setIsEzZelNavOpen] = useState(false);
  const [isBrandSuperWindowOpen, setIsBrandSuperWindowOpen] = useState(false);
  const [graphFilter, setGraphFilter] = useState<'all' | 'studio' | 'agent' | 'ezzel'>('all');
  const [graphZoom, setGraphZoom] = useState<number>(1);
  
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [mobileActiveView, setMobileActiveView] = useState<'stage' | 'brands' | 'radar'>('stage');
  const [telemetryMode, setTelemetryMode] = useState<'human' | 'system'>('human');
  
  // Real Database Financials & Telemetry
  const [realStats, setRealStats] = useState<any>({
    totalVaultBrandsCount: 0,
    tenantsCount: 0,
    studioConnectedCount: 0,
    agentActiveCount: 0,
    confirmedBookingsCount: 0,
    realConfirmedRevenueEgp: 0,
    totalHandledMessages: 0,
    btcPrice: 0,
    gold21kEgp: 0,
    recentBookings: []
  });

  // Modals for Real CRM Details and Meta Readiness
  const [isCrmModalOpen, setIsCrmModalOpen] = useState(false);
  const [isMetaReadinessOpen, setIsMetaReadinessOpen] = useState(false);
  const [isBrandingModalOpen, setIsBrandingModalOpen] = useState(false);
  const [isGeneratingBranding, setIsGeneratingBranding] = useState(false);
  const [generatedBrandingKit, setGeneratedBrandingKit] = useState<any>(null);
  const [brandingForm, setBrandingForm] = useState({
    brandName: '',
    category: 'خدمات ونظافة وصيانة',
    targetAudience: 'العملاء في مصر والخليج',
    phone: '',
    isNewBusiness: true,
    hasWebsite: false,
    hasSocialPages: false,
    hasLogo: false
  });

  // Real Live Ecosystem Event Stream (Zero Fake Simulation Logs)
  const [cyberLogs, setCyberLogs] = useState<string[]>([
    '[T2OS]: جاري مزامنة الأنظمة الحية (الظل + الاستوديو + الأيجنت)...'
  ]);

  const [lastJarvisReply, setLastJarvisReply] = useState<string>('');
  const [transcript, setTranscript] = useState(() => {
    try {
      return localStorage.getItem('ezzel_last_jarvis_transcript') || '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    if (transcript) {
      try { localStorage.setItem('ezzel_last_jarvis_transcript', transcript); } catch {}
    }
  }, [transcript]);

  const [quickChips, setQuickChips] = useState<string[]>([
    'عندي بيزنس قائم بالفعل',
    'فكرة جديدة من الصفر',
    'تجهيز التطبيق والكتالوج'
  ]);
  const [visitorName, setVisitorName] = useState<string>(() => {
    try { return localStorage.getItem('ezzel_visitor_name_v1') || ''; } catch { return ''; }
  });
  const [detectedVisitorBrand, setDetectedVisitorBrand] = useState<{
    businessName?: string;
    industry?: string;
    phone?: string;
    hasExistingBusiness?: boolean | null;
  }>({});
  const [studioEmbed, setStudioEmbed] = useState<{
    open: boolean;
    view: string;
    clinicId: string;
    embedUrl: string;
    fullUrl?: string;
  } | null>(null);
  const studioIframeRef = useRef<HTMLIFrameElement>(null);
  const [agentEmbed, setAgentEmbed] = useState<{
    open: boolean;
    windowName: string;
    brandId: string;
    embedUrl: string;
    fullUrl?: string;
  } | null>(null);
  const agentIframeRef = useRef<HTMLIFrameElement>(null);
  const [activeBrandChannelsStatus, setActiveBrandChannelsStatus] = useState<any>(null);
  const openRealStudioRef = useRef<(view?: string, targetBrandId?: string) => void>(() => {});
  const openRealAgentRef = useRef<(windowName?: string, targetBrandId?: string) => void>(() => {});

  const [isConstellationCollapsed, setIsConstellationCollapsed] = useState<boolean>(false);
  const [isMoreAdminMenuOpen, setIsMoreAdminMenuOpen] = useState<boolean>(false);
  const [showQaBrands, setShowQaBrands] = useState<boolean>(false);
  const [qaHiddenCount, setQaHiddenCount] = useState<number>(0);
  const [conversationHistory, setConversationHistory] = useState<Array<{ role: 'user' | 'model'; text: string }>>(() => {
    try {
      const raw = localStorage.getItem('ezzel_voice_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const voiceChatEndRef = useRef<HTMLDivElement>(null);
  const conversationHistoryRef = useRef(conversationHistory);
  useEffect(() => {
    conversationHistoryRef.current = conversationHistory;
  }, [conversationHistory]);

  useEffect(() => {
    try {
      if (conversationHistory.length > 0) {
        localStorage.setItem('ezzel_voice_history_v1', JSON.stringify(conversationHistory.slice(-20)));
      }
    } catch {}
    voiceChatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [conversationHistory]);
  const [pendingGreetingPlay, setPendingGreetingPlay] = useState(false);
  const autoGreetedKeyRef = useRef<string>('');
  useEffect(() => {
    const onAutoplayBlocked = () => setPendingGreetingPlay(true);
    window.addEventListener('shadow_autoplay_blocked', onAutoplayBlocked);
    return () => window.removeEventListener('shadow_autoplay_blocked', onAutoplayBlocked);
  }, []);

  // Autonomous Executive Browser Actuator State
  const [isExecutiveOpen, setIsExecutiveOpen] = useState(false);
  const [executiveRunning, setExecutiveRunning] = useState(false);
  const [executiveScenario, setExecutiveScenario] = useState<string>('t2_studio_command');
  const [executiveUrl, setExecutiveUrl] = useState('https://studio.t2os.app');
  const [executiveLogs, setExecutiveLogs] = useState<any[]>([]);
  const [executiveScreenshot, setExecutiveScreenshot] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: 50, y: 50 });
  const [isClickingCursor, setIsClickingCursor] = useState(false);

  // Active Command Deck Tab: 'studio_calendar' | 'content_post_card' | 'content_qa_monitor' | 'agent_fleet' | 'ad_launcher' | 'vault_crm' | 'microservices_gateway' | 'agency_overview' | 'brand_hub' | 'catalog' | 'mind_map' | 'trading_desk'
  const [activeDeckTab, setActiveDeckTab] = useState<'autonomous_agency' | 'studio_calendar' | 'content_post_card' | 'content_qa_monitor' | 'agent_fleet' | 'ad_launcher' | 'vault_crm' | 'microservices_gateway' | 'agency_overview' | 'brand_hub' | 'catalog' | 'mind_map' | 'trading_desk'>(() => {
    try {
      const raw = localStorage.getItem('t2_jarvis_ui_state_v1');
      if (raw) {
        const p = JSON.parse(raw);
        if (
          p?.activeDeckTab &&
          (!p?.ownerEmail || p.ownerEmail === ownerScopeKey) &&
          Date.now() - (p.updatedAt || 0) < 24 * 60 * 60 * 1000
        ) {
          if (p.activeDeckTab === 'obsidian_graph' || p.activeDeckTab === 'shadow_eye') {
            return 'brand_hub';
          }
          if (p.activeDeckTab === 'trading_desk' && !isMasterAdmin) {
            return 'brand_hub';
          }
          return p.activeDeckTab;
        }
      }
    } catch {}
    return 'brand_hub';
  });
  const [tradingDeskState, setTradingDeskState] = useState<{ symbol: string; interval: string; analysis?: any }>({
    symbol: 'BTCUSDT',
    interval: '1h',
    analysis: null,
  });
  const [jarvisLoopTraces, setJarvisLoopTraces] = useState<Array<{ step: number; toolName: string; status: string; summary: string }>>([]);
  const [qaMonitorData, setQaMonitorData] = useState<{ loading: boolean; items: any[]; avgScore: number; passCount: number; publishedCount: number; scheduledCount: number; draftCount: number }>({ loading: false, items: [], avgScore: 0, passCount: 0, publishedCount: 0, scheduledCount: 0, draftCount: 0 });
  const [showAllEcosystemBrands, setShowAllEcosystemBrands] = useState<boolean>(true);
  const [isStartingGoogleTrial, setIsStartingGoogleTrial] = useState<boolean>(false);
  const workspaceDeckRef = useRef<HTMLDivElement>(null);
  const jarvisAbortRef = useRef<AbortController | null>(null);
  const scrollToWorkspace = useCallback(() => {
    setTimeout(() => {
      workspaceDeckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }, []);
  const bindProvisionedBrandState = useCallback(
    (createdBrand: any, opts?: { deferPersonaSwitch?: boolean }) => {
      if (!createdBrand || (!createdBrand.id && !createdBrand.slug)) return;
      const bSlug = String(createdBrand.slug || createdBrand.id);
      if (createdBrand.portalToken) {
        try { sessionStorage.setItem(`t2_portal_token_${bSlug}`, String(createdBrand.portalToken)); } catch {}
      }
      const scopedBrand = {
        ...createdBrand,
        ...(storeUserEmail && !createdBrand.ownerEmail ? { ownerEmail: storeUserEmail } : {}),
      };
      setAllBrandsList((prev) => mergeBrandsDeduped(prev, [scopedBrand], !isMasterAdmin));
      setSelectedBrandId(scopedBrand.id || bSlug);
      try {
        if (!isMasterAdmin) {
          localStorage.setItem('t2_active_trial_brand', JSON.stringify(scopedBrand));
        }
      } catch {}
      if (!isMasterAdmin && !opts?.deferPersonaSwitch) {
        setPersona(scopedBrand.subscriptionStatus === 'active' ? 'client' : 'trial');
        setActiveDeckTab('brand_hub');
      }
      fetchObsidianVault(bSlug);
    },
    [storeUserEmail, isMasterAdmin]
  );
  const handleStartTrialClick = useCallback(() => {
    setIsStartingGoogleTrial(false);
    setIsOnboardingOpen(true);
  }, []);
  const [isRunningQaCycle, setIsRunningQaCycle] = useState<boolean>(false);
  const [adPerfData, setAdPerfData] = useState<any>(null);
  const [isOptimizingAds, setIsOptimizingAds] = useState<boolean>(false);
  const [adOptimizeResult, setAdOptimizeResult] = useState<any>(null);
  const [isExecutingAutonomousAgency, setIsExecutingAutonomousAgency] = useState<boolean>(false);
  const [autonomousAgencyData, setAutonomousAgencyData] = useState<any>(null);
  const [activeDynamicWidget, setActiveDynamicWidget] = useState<{ widgetType: string; data: any } | null>(null);
  
  // Obsidian Knowledge Graph & Agency Telemetry State
  const [obsidianSnapshot, setObsidianSnapshot] = useState<any>(null);
  const [selectedObsidianNode, setSelectedObsidianNode] = useState<any>(null);
  const [obsidianNodeMarkdown, setObsidianNodeMarkdown] = useState<string>('');
  const [isWaConnectModalOpen, setIsWaConnectModalOpen] = useState<boolean>(false);
  const [waPairingInfo, setWaPairingInfo] = useState<any>(null);
  const [waPhoneInput, setWaPhoneInput] = useState<string>('');
  const [isConnectingChannel, setIsConnectingChannel] = useState<boolean>(false);
  const [isMetaConnectModalOpen, setIsMetaConnectModalOpen] = useState<boolean>(false);
  const [metaConnectInfo, setMetaConnectInfo] = useState<any>(null);
  const [metaPageInput, setMetaPageInput] = useState<string>('');
  const [metaPageIdInput, setMetaPageIdInput] = useState<string>('');
  const [metaPageTokenInput, setMetaPageTokenInput] = useState<string>('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMatrixWallOpen) setIsMatrixWallOpen(false);
        else if (isConstellationFullscreen) setIsConstellationFullscreen(false);
        else if (isWaConnectModalOpen) setIsWaConnectModalOpen(false);
        else if (isMetaConnectModalOpen) setIsMetaConnectModalOpen(false);
        else if (isBrandingModalOpen) setIsBrandingModalOpen(false);
        else if (isCrmModalOpen) setIsCrmModalOpen(false);
        else if (isMetaReadinessOpen) setIsMetaReadinessOpen(false);
        else if (isBrandSuperWindowOpen) setIsBrandSuperWindowOpen(false);
        else if (studioEmbed?.open) setStudioEmbed(prev => prev ? { ...prev, open: false } : null);
        else if (agentEmbed?.open) setAgentEmbed(prev => prev ? { ...prev, open: false } : null);
        else if (activeDeckTab !== 'brand_hub') setActiveDeckTab('brand_hub');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMatrixWallOpen, isConstellationFullscreen, isWaConnectModalOpen, isMetaConnectModalOpen, isBrandingModalOpen, isCrmModalOpen, isMetaReadinessOpen, isBrandSuperWindowOpen, studioEmbed?.open, agentEmbed?.open, activeDeckTab, isMasterAdmin, adminPreviewVisitor, onClose]);

  const [allBrandsList, setAllBrandsList] = useState<any[]>(() => {
    try {
      const raw = localStorage.getItem('t2_session_brands_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });
  const [selectedPost, setSelectedPost] = useState<any>(null);

  // Scoped Brand Selection (fresh Master Admin opens in Sovereign Global Scope __ALL__)
  const {
    selectedBrandId,
    setSelectedBrandId,
    isGlobalMasterScope,
    currentSelectedBrand,
    handleSelectBrand,
  } = useJarvisBrandScope({
    isMasterAdmin,
    adminPreviewVisitor,
    ownerScopeKey,
    allBrandsList,
    setStudioEmbed,
    setAgentEmbed,
    setSelectedPost,
  });

  const {
    streamTranscriptWords,
    stopListeningForSpeech,
    stopAllJarvisAudio,
    handleExplicitMicRequest,
    speakJarvisReply,
    handlePlayPersonaGreeting,
    handleToggleListening,
    recognitionRef,
    speechSeqRef,
  } = useJarvisVoiceBridge({
    isOpen,
    persona,
    visitorName,
    storeUserEmail,
    allBrandsList,
    selectedBrandId,
    currentSelectedBrand,
    isMasterAdmin,
    adminPreviewVisitor,
    readScopedTrialBrand,
    openRealStudioUnderCore: (v, b) => openRealStudioRef.current(v, b),
    openRealAgentUnderCore: (w, b) => openRealAgentRef.current(w, b),
    setStudioEmbed,
    setAgentEmbed,
    setActiveDeckTab: (tab) => setActiveDeckTab(tab),
    scrollToWorkspace: () => scrollToWorkspace(),
    setTradingDeskState,
    setIsMatrixWallOpen,
    handleSelectBrand,
    setHasMicPermission,
    setConversationHistory,
    setTranscript,
    setLastJarvisReply,
    setAudioLevel,
    setPendingGreetingPlay,
    voiceSession,
  });

  useEffect(() => {
    if (!isOpen) {
      autoLoopEnabledRef.current = false;
      autoGreetedKeyRef.current = '';
      stopListeningForSpeech();
      stopAllJarvisAudio();
      setVoicePhaseSync('idle');
    }
  }, [isOpen, autoLoopEnabledRef, stopListeningForSpeech, stopAllJarvisAudio, setVoicePhaseSync]);

  useEffect(() => {
    if (!isOpen || !selectedBrandId || selectedBrandId === SOVEREIGN_GLOBAL_SCOPE || persona === 'visitor' || adminPreviewVisitor) return;
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAdminAuthHeaders();
        let portalTok = '';
        try {
          const slugKey = currentSelectedBrand?.slug || selectedBrandId;
          portalTok = sessionStorage.getItem(`t2_portal_token_${slugKey}`) || sessionStorage.getItem(`t2_portal_token_${selectedBrandId}`) || '';
        } catch {}
        if (portalTok) headers['x-portal-token'] = portalTok;
        if (!headers['Authorization'] && !headers['x-admin-token'] && !portalTok) return;
        const res = await fetch(`/api/brand-hub/${encodeURIComponent(selectedBrandId)}/channels-status`, {
          credentials: 'include',
          headers,
        });
        const d = await res.json().catch(() => null);
        if (!cancelled && res.ok && d?.ok) {
          setActiveBrandChannelsStatus(d);
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [isOpen, selectedBrandId, persona, adminPreviewVisitor, isMasterAdmin]);

  useEffect(() => {
    if (!isOpen || !selectedBrandId || selectedBrandId === SOVEREIGN_GLOBAL_SCOPE) return;
    if (studioEmbed?.open) {
      openRealStudioRef.current(studioEmbed.view || 'calendar', selectedBrandId);
    } else if (agentEmbed?.open) {
      openRealAgentRef.current(agentEmbed.windowName || 'crm', selectedBrandId);
    }
  }, [isOpen, selectedBrandId]);

  // PWA State Snapshot Persistence (never lose active tab, brand, draft command, or last reply on reload/close)
  useEffect(() => {
    if (!isOpen) return;
    try {
      localStorage.setItem(
        't2_jarvis_ui_state_v1',
        JSON.stringify({
          scopeVersion: 2,
          ownerEmail: ownerScopeKey,
          activeDeckTab,
          selectedBrandId,
          wakeWordOptIn: wakeWordEnabled,
          textCommandInput,
          lastJarvisReply,
          updatedAt: Date.now(),
        })
      );
    } catch {}
  }, [isOpen, activeDeckTab, selectedBrandId, wakeWordEnabled, textCommandInput, lastJarvisReply]);

  // In-App Back-Button Guard (prevents accidental Android/browser Back from killing the web app)
  const lastBackPressAtRef = useRef<number>(0);
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    try {
      if (!window.history.state?.t2JarvisGuard) {
        window.history.pushState({ t2JarvisGuard: true }, '', window.location.href);
      }
    } catch {}

    const onPopState = () => {
      if (isConstellationFullscreen) {
        setIsConstellationFullscreen(false);
      } else if (studioEmbed?.open) {
        setStudioEmbed((prev) => (prev ? { ...prev, open: false } : null));
      } else if (agentEmbed?.open) {
        setAgentEmbed((prev) => (prev ? { ...prev, open: false } : null));
      } else if (isCatalogModalOpen) {
        setIsCatalogModalOpen(false);
      } else if (isOnboardingOpen) {
        setIsOnboardingOpen(false);
      } else if (isAdkVentureOpen) {
        setIsAdkVentureOpen(false);
      } else if (isBrandSuperWindowOpen) {
        setIsBrandSuperWindowOpen(false);
      } else if (isWaConnectModalOpen) {
        setIsWaConnectModalOpen(false);
      } else if (isMetaConnectModalOpen) {
        setIsMetaConnectModalOpen(false);
      } else if (activeDeckTab !== 'brand_hub') {
        setActiveDeckTab('brand_hub');
      } else if (selectedBrandId) {
        setSelectedBrandId('');
      } else {
        const now = Date.now();
        if (now - lastBackPressAtRef.current < 2600) {
          onClose();
          return;
        }
        lastBackPressAtRef.current = now;
        toast.info('اضغط زر الرجوع مرة أخرى للخروج من التطبيق');
      }
      try {
        window.history.pushState({ t2JarvisGuard: true }, '', window.location.href);
      } catch {}
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    isOpen,
    isConstellationFullscreen,
    studioEmbed?.open,
    agentEmbed?.open,
    isCatalogModalOpen,
    isOnboardingOpen,
    isAdkVentureOpen,
    isBrandSuperWindowOpen,
    isWaConnectModalOpen,
    isMetaConnectModalOpen,
    activeDeckTab,
    isMasterAdmin,
    adminPreviewVisitor,
    selectedBrandId,
    onClose,
  ]);
  // Two-Way Obsidian Markdown Editor & Live Catalog Editor State
  const [isEditingObsidianMd, setIsEditingObsidianMd] = useState<boolean>(false);
  const [isSavingObsidianMd, setIsSavingObsidianMd] = useState<boolean>(false);
  const [newServiceTitle, setNewServiceTitle] = useState<string>('');
  const [newServicePrice, setNewServicePrice] = useState<string>('');
  const [botPromptInput, setBotPromptInput] = useState<string>('');
  const [isSavingCatalog, setIsSavingCatalog] = useState<boolean>(false);
  const [activeBrandLiveBookings, setActiveBrandLiveBookings] = useState<number>(0);
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState<boolean>(false);

  const mapBusinessTypeToCategoryOption = useCallback((businessType?: string): string => {
    const bt = String(businessType || '').toLowerCase();
    if (/نظاف|تنظيف|تعقيم|صيان|clean/i.test(bt)) return 'خدمات ونظافة وصيانة';
    if (/سيار|ليموزين|تأجير|قطع\s*غيار|auto/i.test(bt)) return 'تأجير وليموزين سيارات';
    if (/عياد|طب|أسنان|اسنان|دكتور|clinic/i.test(bt)) return 'عيادات ومراكز طبية';
    if (/عطر|تجارة|متجر|ملابس|دروب|إكسسوار|perfume|ecommerce|store/i.test(bt)) return 'تجارة إلكترونية وأزياء';
    if (/عقار|مقاول/i.test(bt)) return 'عقارات وتطوير ومقاولات';
    if (/مطعم|كافيه|أغذ/i.test(bt)) return 'مطاعم وكافيهات وأغذية';
    if (/شحن|لوجست/i.test(bt)) return 'شحن وخدمات لوجستية';
    return businessType ? String(businessType).trim() : 'أخرى';
  }, []);

  const mergeBrandsDeduped = useCallback((prev: any[], incoming: any[], persistSession = false) => {
    const byKey = new Map<string, number>();
    const list: any[] = [];
    const registerKeys = (b: any, idx: number) => {
      const keys = [
        b?.id ? `id:${normalizeIdKey(b.id)}` : '',
        b?.slug ? `slug:${normalizeIdKey(b.slug)}` : '',
        b?.titoStudioClinicId ? `studio:${normalizeIdKey(b.titoStudioClinicId)}` : '',
        b?.titoAgentBrandId ? `agent:${normalizeIdKey(b.titoAgentBrandId)}` : '',
        normalizePhoneKey(b?.phone || b?.whatsapp) ? `phone:${normalizePhoneKey(b?.phone || b?.whatsapp)}` : '',
        normalizeArabicBrandText(b?.name || b?.businessName || b?.englishName)
          ? `name:${normalizeArabicBrandText(b?.name || b?.businessName || b?.englishName)}`
          : '',
      ];
      for (const k of keys) {
        if (k && !byKey.has(k)) byKey.set(k, idx);
      }
    };
    const findIdx = (b: any): number => {
      const keys = [
        b?.titoStudioClinicId ? `studio:${normalizeIdKey(b.titoStudioClinicId)}` : '',
        b?.titoAgentBrandId ? `agent:${normalizeIdKey(b.titoAgentBrandId)}` : '',
        b?.id ? `id:${normalizeIdKey(b.id)}` : '',
        b?.slug ? `slug:${normalizeIdKey(b.slug)}` : '',
        normalizePhoneKey(b?.phone || b?.whatsapp) ? `phone:${normalizePhoneKey(b?.phone || b?.whatsapp)}` : '',
        normalizeArabicBrandText(b?.name || b?.businessName || b?.englishName)
          ? `name:${normalizeArabicBrandText(b?.name || b?.businessName || b?.englishName)}`
          : '',
      ];
      for (const k of keys) {
        if (k && byKey.has(k)) return byKey.get(k)!;
      }
      return -1;
    };
    const normalizeDisplayBrand = (item: any) => {
      const cleanName =
        String(item?.name || '').trim() ||
        String(item?.businessName || '').trim() ||
        String(item?.englishName || '').trim() ||
        String(item?.slug || item?.id || '').replace(/[-_]+/g, ' ').trim();
      return { ...item, name: cleanName };
    };
    for (const item of [...(prev || []), ...(incoming || [])]) {
      const clean = normalizeDisplayBrand(item);
      if (!(clean?.id || clean?.slug) || !String(clean?.name || '').trim()) continue;
      const existingIdx = findIdx(clean);
      if (existingIdx >= 0) {
        list[existingIdx] = normalizeDisplayBrand({
          ...list[existingIdx],
          ...clean,
          connectedPlatforms: Array.from(new Set([...(list[existingIdx].connectedPlatforms || []), ...(clean.connectedPlatforms || [])])),
        });
        registerKeys(list[existingIdx], existingIdx);
      } else {
        const idx = list.length;
        list.push(clean);
        registerKeys(clean, idx);
      }
    }
    const merged = list;
    if (persistSession) {
      try {
        const slimCached = merged.slice(0, 80).map((b: any) => ({
          id: b.id,
          slug: b.slug,
          name: b.name,
          businessType: b.businessType,
          phone: b.phone,
          ownerEmail: b.ownerEmail,
          logo: b.logo || b.logoUrl,
          primaryColor: b.primaryColor,
          metaConnected: b.metaConnected,
          whatsappConnected: b.whatsappConnected,
        }));
        localStorage.setItem('t2_session_brands_v1', JSON.stringify(slimCached));
      } catch {}
    }
    return merged;
  }, []);
  const [isPublishingPost, setIsPublishingPost] = useState<boolean>(false);
  const [isLaunchingCampaign, setIsLaunchingCampaign] = useState<boolean>(false);
  const [isCloningBrand, setIsCloningBrand] = useState<boolean>(false);
  const [cloneInputName, setCloneInputName] = useState<string>('');
  const [cloneInputCategory, setCloneInputCategory] = useState<string>('');
  
  // Studio Hub category filter & search
  const [studioCategory, setStudioCategory] = useState<string>('all');
  const [brandSearch, setBrandSearch] = useState<string>('');
  
  // Real-time active states for bots in fleet (populated dynamically from real backend/T2 Agent)
  const [botStates, setBotStates] = useState<Record<string, boolean>>({});

  // Copied state indicator
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Live AI Sandbox State (Screenshot 3 & 4 match)
  const [sandboxForm, setSandboxForm] = useState({
    companyName: 'الخضر لتأجير السيارات الفاخرة',
    category: 'تأجير سيارات سياحية وليموزين VIP',
    goal: 'عروض وخصومات مباشرة',
    dialect: 'مصرية تسويقية (ابن بلد)',
    format: 'feed',
    isGenerating: false,
    generatedHook: 'فخامة تليق بمقامك - استلام فوري من المطار بأعلى رفاهية',
    generatedCaption: 'استمتع بأقوى أسطول سيارات مرسيدس وبي إم دبليو وتويوتا فورتشنر 2026. حجز فوري مع سائق خاص أو بدون، واستلام في أي مكان بالقاهرة والجيزة ومطار القاهرة الدولي.',
    generatedTags: '#الخضر_لتأجير_السيارات #ليموزين_VIP #مطار_القاهرة #خدمات_رجال_الأعمال'
  });

  // Auto-request Microphone & Notification Permissions on mount (Like Google AI Studio)

  const fetchObsidianVault = async (scopedBrandId?: string) => {
    const canReadFullGraph = isMasterAdmin && !adminPreviewVisitor && persona === 'tito';
    const targetId = scopedBrandId || (!canReadFullGraph ? (selectedBrandId || undefined) : undefined);
    if (!canReadFullGraph && !targetId) return;
    const headers = await getAdminAuthHeaders();
    if (canReadFullGraph && !headers['Authorization']) return;
    const url = canReadFullGraph
      ? '/api/obsidian/graph?includeAll=1'
      : `/api/obsidian/graph?brandId=${encodeURIComponent(targetId!)}`;
    fetch(url, { credentials: 'include', headers })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d?.success) {
          setObsidianSnapshot(d);
          if (d.growthAgencyBrands && d.growthAgencyBrands.length > 0) {
            if (canReadFullGraph) {
              setAllBrandsList(d.growthAgencyBrands);
            } else {
              setAllBrandsList(prev => mergeBrandsDeduped(prev, d.growthAgencyBrands, true));
            }
          }
          const defaultNode = d.nodes?.find((n: any) => n.brandId === selectedBrandId) || d.nodes?.[1] || d.nodes?.[0];
          if (defaultNode && !selectedObsidianNode) {
            setSelectedObsidianNode(defaultNode);
          }
        }
      })
      .catch(() => {});
  };

  const handleInspectObsidianNode = (nodeOrId: any) => {
    const targetBrandId = typeof nodeOrId === 'string' ? nodeOrId : nodeOrId?.brandId;
    if (typeof nodeOrId === 'object' && nodeOrId) {
      setSelectedObsidianNode(nodeOrId);
    }
    if (targetBrandId) {
      setSelectedBrandId(targetBrandId);
      fetch(`/api/obsidian/node/${targetBrandId}`)
        .then(r => r.json())
        .then(d => {
          if (d.success && d.markdown) {
            setObsidianNodeMarkdown(d.markdown);
          }
        })
        .catch(() => {});
    }
  };

  const handleOpenWhatsAppConnectModal = async (phoneOverride?: string) => {
    const targetId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetId) {
      toast.error('اختر أو أنشئ براند أولاً لربط واتساب');
      return;
    }
    const targetPhone = phoneOverride || waPhoneInput || currentSelectedBrand?.phone || '';
    setWaPhoneInput(targetPhone);
    setIsWaConnectModalOpen(true);
    setIsConnectingChannel(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          actionType: 'CONNECT_WHATSAPP_PAIRING',
          brandId: targetId,
          payload: { phone: targetPhone },
          data: { phone: targetPhone }
        })
      });
      const d = await res.json();
      if (d.success) {
        setWaPairingInfo(d);
        // Silent button activation
      }
    } catch {} finally {
      setIsConnectingChannel(false);
    }
  };

  const handleOpenMetaConnectModal = async (targetBrandId?: string) => {
    setIsMetaConnectModalOpen(true);
    setMetaPageInput(`${currentSelectedBrand?.name || ''} - Official`);
  };

  const handleConfirmMetaConnect = async () => {
    const targetId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetId) {
      toast.error('اختر أو أنشئ براند أولاً قبل ربط ميتا');
      return;
    }
    setIsConnectingChannel(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          actionType: 'CONNECT_META_OAUTH',
          brandId: targetId,
          payload: {
            pageName: metaPageInput || currentSelectedBrand?.name || '',
            pageId: metaPageIdInput || undefined,
            pageAccessToken: metaPageTokenInput || undefined
          },
          data: {
            pageName: metaPageInput || currentSelectedBrand?.name || '',
            pageId: metaPageIdInput || undefined,
            pageAccessToken: metaPageTokenInput || undefined
          }
        })
      });
      const d = await res.json();
      if (d.success) {
        setMetaConnectInfo(d);
        setIsMetaConnectModalOpen(false);
        fetchObsidianVault();
        // Silent button activation
      }
    } catch {} finally {
      setIsConnectingChannel(false);
    }
  };

  const handleSaveObsidianMarkdown = async () => {
    const targetId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!obsidianNodeMarkdown.trim() || !targetId) return;
    setIsSavingObsidianMd(true);
    try {
      const res = await fetch(`/api/obsidian/node/${targetId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markdown: obsidianNodeMarkdown })
      });
      const d = await res.json();
      if (d.success) {
        setIsEditingObsidianMd(false);
        fetchObsidianVault();
        // Silent button activation
      }
    } catch {} finally {
      setIsSavingObsidianMd(false);
    }
  };

  const handleAddCatalogService = async () => {
    const targetId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!newServiceTitle.trim() || !targetId) return;
    setIsSavingCatalog(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          actionType: 'UPDATE_STORE_CATALOG',
          brandId: targetId,
          data: {
            addService: {
              name: newServiceTitle.trim(),
              price: newServicePrice.trim() || '650 ج.م',
              description: 'خدمة مضافة حياً من كابينة جارفيس ومتزامنة مع واتساب'
            }
          }
        })
      });
      const d = await res.json();
      if (d.success) {
        setNewServiceTitle('');
        setNewServicePrice('');
        fetchObsidianVault();
        handleInspectObsidianNode(targetId);
        // Silent button activation
      }
    } catch {} finally {
      setIsSavingCatalog(false);
    }
  };

  const handleUpdateBotPrompt = async () => {
    const targetId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!botPromptInput.trim() || !targetId) return;
    setIsSavingCatalog(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          actionType: 'UPDATE_BOT_INSTRUCTIONS',
          brandId: targetId,
          data: { systemInstruction: botPromptInput.trim() }
        })
      });
      const d = await res.json();
      if (d.success) {
        setBotPromptInput('');
        fetchObsidianVault();
        handleInspectObsidianNode(targetId);
        // Silent button activation
      }
    } catch {} finally {
      setIsSavingCatalog(false);
    }
  };

  // Center View Mode: 'deck' (Unified Operational Command Deck) vs 'vault' (Brand Vault & CRM)
  const [centerViewMode, setCenterViewMode] = useState<'deck' | 'vault'>('deck');
  const [dockedAppTab, setDockedAppTab] = useState<'t2_studio' | 't2_agent' | 'sandbox'>('t2_studio');

  // Auto-request Microphone & Notification Permissions on mount (Like Google AI Studio)
  useEffect(() => {
    if (isOpen) {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true })
          .then((stream) => {
            console.log('[PERMISSIONS] Mic permission acquired for localhost.');
            setHasMicPermission(true);
            stream.getTracks().forEach(t => t.stop());
          })
          .catch((err) => {
            console.warn('[PERMISSIONS] Mic prompt:', err);
          });
      }
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, [isOpen]);

  // Clock is now isolated inside <MissionClock /> to prevent 20Hz re-renders of the entire modal.

  // Real-time event log helper (Zero fake intervals)
  const appendLiveLog = (entry: string) => {
    const stamp = new Date().toLocaleTimeString('en-GB', { hour12: false });
    setCyberLogs(prev => [`[${stamp}] ${entry}`, ...prev.slice(0, 24)]);
  };

  const fetchDatabaseStats = async () => {
    if (!isMasterAdmin || adminPreviewVisitor) return;
    const headers = await getAdminAuthHeaders();
    fetch('/api/system/real-financials', { credentials: 'include', headers })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d?.success) {
          setRealStats((prev: any) => ({
            ...prev,
            totalVaultBrandsCount: d.totalVaultBrandsCount ?? prev.totalVaultBrandsCount ?? 0,
            studioConnectedCount: d.studioConnectedCount ?? prev.studioConnectedCount ?? 0,
            agentActiveCount: d.agentActiveCount ?? prev.agentActiveCount ?? 0,
            confirmedBookingsCount: d.confirmedBookingsCount ?? prev.confirmedBookingsCount ?? 0,
            realConfirmedRevenueEgp: d.realConfirmedRevenueEgp ?? prev.realConfirmedRevenueEgp ?? 0,
            totalHandledMessages: d.totalHandledMessages ?? prev.totalHandledMessages ?? 0,
            recentBookings: d.recentBookings || prev.recentBookings,
            agentConnectedBrands: d.agentConnectedBrands || [],
            allVaultBrands: d.allVaultBrands || []
          }));
        }
      })
      .catch(() => {});
  };

  const loadQaMonitor = useCallback(async (brandObj?: any) => {
    const fallbackBrand = (selectedBrandId ? allBrandsList.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) : null) || allBrandsList[0];
    const target = brandObj || fallbackBrand;
    const studioId = target?.titoStudioClinicId || target?.studioId || target?.slug || target?.id || '';
    if (!studioId) return;
    setQaMonitorData((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`https://studio.t2os.app/api/public/portal/${encodeURIComponent(studioId)}`);
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data?.content) ? data.content : [];
      const scored = items.filter((i: any) => typeof i?.qaScore === 'number');
      const avgScore = scored.length > 0 ? Math.round(scored.reduce((s: number, i: any) => s + Number(i.qaScore || 0), 0) / scored.length) : 0;
      const passCount = scored.filter((i: any) => Number(i.qaScore || 0) >= 75).length;
      const publishedCount = items.filter((i: any) => i?.status === 'published' || Boolean(i?.publishedAt)).length;
      const scheduledCount = items.filter((i: any) => i?.status === 'scheduled').length;
      const draftCount = items.length - publishedCount - scheduledCount;
      setQaMonitorData({ loading: false, items: items.slice(0, 12), avgScore, passCount, publishedCount, scheduledCount, draftCount });
    } catch {
      setQaMonitorData((prev) => ({ ...prev, loading: false }));
    }
  }, [selectedBrandId, allBrandsList]);

  const handleRunVisionQaCycle = async () => {
    const activeBrand = (selectedBrandId ? allBrandsList.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) : null) || allBrandsList[0];
    const bId = activeBrand?.id || activeBrand?.slug;
    if (!bId) return;
    setIsRunningQaCycle(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/growth/activate-brand-cycle', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ brandId: bId, mode: 'full_cycle' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        toast.success(`تم تشغيل دورة المحتوى وفحص الجودة Vision QA لـ ${activeBrand?.name || bId}`);
        await loadQaMonitor(activeBrand);
      } else {
        toast.error(data?.error || 'تعذر تشغيل دورة مراقب الجودة');
      }
    } catch {
      toast.error('تعذر الاتصال بمحرك فحص الجودة');
    } finally {
      setIsRunningQaCycle(false);
    }
  };

  const loadAdPerfData = useCallback(async (brandObj?: any) => {
    const activeBrand = (selectedBrandId ? allBrandsList.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) : null) || allBrandsList[0];
    const target = brandObj || activeBrand;
    const bId = target?.id || target?.slug || '';
    if (!bId) return;
    try {
      const [telRes, agencyRes] = await Promise.all([
        fetch(`/api/telemetry/live?brandId=${encodeURIComponent(bId)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/growth/agency-status').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setAdPerfData({ telemetry: telRes, agencyStatus: agencyRes });
    } catch {}
  }, [selectedBrandId, allBrandsList]);

  const handleOptimizeAdsLoop = async () => {
    const activeBrand = (selectedBrandId ? allBrandsList.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) : null) || allBrandsList[0];
    const bId = activeBrand?.id || activeBrand?.slug;
    if (!bId) return;
    setIsOptimizingAds(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/growth/optimize-loop', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ brandId: bId }),
      });
      const d = await res.json().catch(() => ({}));
      setAdOptimizeResult(d?.result || d);
      if (d?.success || d?.ok) {
        toast.success(`تم تحليل أداء الحملات وتحديث التوصيات لـ ${activeBrand?.name || bId}`);
        loadAdPerfData(activeBrand);
      } else {
        toast.error(d?.error || 'تعذر تحليل أداء الإعلانات');
      }
    } catch {
      toast.error('خطأ في الاتصال بمحرك تحليل الإعلانات');
    } finally {
      setIsOptimizingAds(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (activeDeckTab === 'content_qa_monitor') {
      loadQaMonitor();
    } else if (activeDeckTab === 'ad_launcher') {
      loadAdPerfData();
    }
  }, [isOpen, activeDeckTab, selectedBrandId, loadQaMonitor, loadAdPerfData]);

  useEffect(() => {
    if (adminPreviewVisitor && activeDeckTab !== 'brand_hub' && activeDeckTab !== 'catalog' && activeDeckTab !== 'mind_map') {
      setActiveDeckTab('brand_hub');
    }
  }, [adminPreviewVisitor]);

  // Fetch real database telemetry on open
  useEffect(() => {
    if (!isOpen) {
      jarvisVoiceSocket.disconnect();
      setIsLiveApiConnected(false);
      stopVoice();
      setIsPlayingVoice(false);
      return;
    }

    const canAccessFullFleet = isMasterAdmin && !adminPreviewVisitor;

    // Preserve completed onboarding brand ONLY for the matching signed-in owner / visitor scope
    const savedTrialBrand: any = !canAccessFullFleet ? readScopedTrialBrand() : null;

    if (canAccessFullFleet) {
      fetchDatabaseStats();
      fetchObsidianVault();

      // Fetch live market briefing (BTC / Gold)
      fetch('/api/system/jarvis-briefing')
        .then(r => r.json())
        .then(d => {
          if (d.success && d.metrics) {
            setRealStats((prev: any) => ({
              ...prev,
              btcPrice: d.metrics.btcPrice,
              gold21kEgp: d.metrics.gold21kEgp
            }));
          }
        })
        .catch(() => {});

      // Fetch canonical deduplicated brands (hides QA/Test brands by default unless showQaBrands is toggled)
      (async () => {
        const headers = await getAdminAuthHeaders();
        fetch(`/api/cloner/brands?includeAll=1${showQaBrands ? '&includeQa=1' : ''}`, { credentials: 'include', headers })
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d?.success && Array.isArray(d.brands)) {
              setQaHiddenCount(Number(d.qaHiddenCount || 0));
              setAllBrandsList(mergeBrandsDeduped([], d.brands, true));
              if (d.brands[0]?.weekContentPlan?.[0]) {
                setSelectedPost({
                  ...d.brands[0].weekContentPlan[0],
                  brandId: d.brands[0].id,
                  brandName: d.brands[0].name,
                  platform: 'Instagram & Facebook (Meta Graph)',
                  status: 'PUBLISHED'
                });
              }
            }
          })
          .catch(() => {});
      })();
    } else if (storeUserEmail && !canAccessFullFleet) {
      // Automatically restore all brands tied to this authenticated Google account
      (async () => {
        try {
          const hdrs = await getAdminAuthHeaders();
          if (hdrs['Authorization']) {
            const res = await fetch('/api/client/my-brands', { credentials: 'include', headers: hdrs });
            const d = await res.json().catch(() => null);
            if (res.ok && d?.ok && Array.isArray(d.brands) && d.brands.length > 0) {
              d.brands.forEach((b: any) => {
                const s = String(b?.slug || b?.id || '').trim();
                if (s && b?.portalToken) {
                  try { sessionStorage.setItem(`t2_portal_token_${s}`, String(b.portalToken)); } catch {}
                }
              });
              const primary = d.primaryBrand || d.brands[0];
              setAllBrandsList((prev) => mergeBrandsDeduped(prev, d.brands, true));
              setSelectedBrandId(primary.id || primary.slug);
              try { localStorage.setItem('t2_active_trial_brand', JSON.stringify(primary)); } catch {}
              setPersona(primary.subscriptionStatus === 'active' || primary.lifecycleStage === 'active_client' ? 'client' : 'trial');
              fetchObsidianVault(primary.slug || primary.id);
              return;
            }
          }
        } catch {}
        if (savedTrialBrand?.id) {
          const targetBrandId = savedTrialBrand.slug || savedTrialBrand.id;
          fetchObsidianVault(targetBrandId);
          fetch(`/api/cloner/brands?brandId=${encodeURIComponent(targetBrandId)}`)
            .then(r => {
              if (r.status === 404 && !isMasterAdmin) {
                try { localStorage.removeItem('t2_active_trial_brand'); } catch {}
                setAllBrandsList([]);
                setSelectedBrandId('');
                setPersona('visitor');
                return null;
              }
              return r.ok ? r.json() : null;
            })
            .then(d => {
              if (d?.success && Array.isArray(d.brands) && d.brands.length > 0) {
                setAllBrandsList(prev => mergeBrandsDeduped(prev, d.brands, true));
              }
            })
            .catch(() => {});
        }
      })();
    } else if (savedTrialBrand?.id) {
      const targetBrandId = savedTrialBrand.slug || savedTrialBrand.id;
      fetchObsidianVault(targetBrandId);
      fetch(`/api/cloner/brands?brandId=${encodeURIComponent(targetBrandId)}`)
        .then(r => {
          if (r.status === 404 && !isMasterAdmin) {
            try { localStorage.removeItem('t2_active_trial_brand'); } catch {}
            setAllBrandsList([]);
            setSelectedBrandId('');
            setPersona('visitor');
            return null;
          }
          return r.ok ? r.json() : null;
        })
        .then(d => {
          if (d?.success && Array.isArray(d.brands) && d.brands.length > 0) {
            setAllBrandsList(prev => mergeBrandsDeduped(prev, d.brands, true));
          }
        })
        .catch(() => {});
    }

    const activeInitial: 'visitor' | 'trial' | 'client' | 'tito' = hasUrlPreviewOverride
      ? (urlPersonaOverride as 'visitor' | 'trial' | 'client')
      : canAccessFullFleet
      ? 'tito'
      : savedTrialBrand && (savedTrialBrand.subscriptionStatus === 'active' || savedTrialBrand.lifecycleStage === 'active_client' || savedTrialBrand.isPaid === true)
      ? 'client'
      : savedTrialBrand?.id && !adminPreviewVisitor
      ? 'trial'
      : adminPreviewVisitor
      ? 'visitor'
      : initialPersona || persona;

    if (canAccessFullFleet && !hasUrlPreviewOverride) {
      if (persona !== 'tito') setPersona('tito');
    } else if (!hasUrlPreviewOverride && savedTrialBrand?.id && !adminPreviewVisitor) {
      setAllBrandsList(prev => mergeBrandsDeduped(prev, [savedTrialBrand], true));
      setSelectedBrandId(prev => prev || savedTrialBrand.id);
      if (persona === 'visitor') setPersona(activeInitial);
    } else if (!adminPreviewVisitor && initialPersona && initialPersona !== persona) {
      setPersona(initialPersona);
    }

    let journeyBrandName = '';
    try {
      const rawJ = !storeUserEmail ? localStorage.getItem('ezzel_visitor_journey_v1') : null;
      if (rawJ) journeyBrandName = JSON.parse(rawJ)?.generatedBrand?.name || '';
    } catch {}
    const resolvedBrandLabel = savedTrialBrand?.name || journeyBrandName || allBrandsList[0]?.name || '';
    const greetKey = `${activeInitial}:${resolvedBrandLabel}`;
    if (autoGreetedKeyRef.current !== greetKey && !isListening && !recognitionRef.current) {
      autoGreetedKeyRef.current = greetKey;
      handlePlayPersonaGreeting(activeInitial, { skipAutoListen: true, brandNameOverride: resolvedBrandLabel });
    }
    if (urlStartTrial && activeInitial === 'visitor') {
      setTimeout(() => {
        visitorOnboardingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 450);
    }

    // Live Server-Sent Events (SSE) Stream from Sovereign Microservices Gateway
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/gateway/events');
      eventSource.addEventListener('BOOKING_CONFIRMED', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          const booking = payload.data || payload;
          setRealStats((prev: any) => {
            const exists = (prev.recentBookings || []).some((b: any) => b.id === booking.id);
            if (exists) return prev;
            return {
              ...prev,
              confirmedBookingsCount: (prev.confirmedBookingsCount || 0) + 1,
              realConfirmedRevenueEgp: (prev.realConfirmedRevenueEgp || 0) + (parseInt(String(booking.price || '').replace(/[^\d]/g, ''), 10) || 500),
              recentBookings: [booking, ...(prev.recentBookings || [])].slice(0, 10)
            };
          });

          // Live audio announcement from Jarvis
          const customer = booking.customerName || 'عميل جديد';
          const price = booking.price || '500 ج.م';
          playShadowVoice(`يا ماستر، وصل إشعار حجز مؤكد حالا عبر الواتساب لـ ${customer} بقيمة ${price}!`, 'male');
        } catch (err) {}
      });

      eventSource.addEventListener('OBSIDIAN_VAULT_EXTERNAL_SYNC', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          const info = payload.data || payload;
          fetchObsidianVault();
          if (info.brandId) handleInspectObsidianNode(info.brandId);
          setCyberLogs(prev => [`[OBSIDIAN_2WAY_SYNC]: ${info.message || 'External Markdown change synced live'}`, ...prev].slice(0, 25));
        } catch {}
      });

      eventSource.addEventListener('OBSIDIAN_VAULT_SYNCED', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          const info = payload.data || payload;
          fetchObsidianVault();
          setCyberLogs(prev => [`[OBSIDIAN_VAULT]: Node ${info.brandId} synced (${info.catalogCount || 0} catalog items)`, ...prev].slice(0, 25));
        } catch {}
      });
    } catch {}

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [isOpen, persona]);

  if (!isOpen) return null;

  const openRealStudioUnderCore = async (view: string = 'calendar', explicitBrandId?: string) => {
    const cleanExplicit = explicitBrandId && explicitBrandId !== SOVEREIGN_GLOBAL_SCOPE ? explicitBrandId : '';
    const targetObj =
      (cleanExplicit && allBrandsList.find((x: any) => x.id === cleanExplicit || x.slug === cleanExplicit)) ||
      currentSelectedBrand ||
      (isGlobalMasterScope ? allBrandsList[0] : null);
    const rawBrandKey = String(cleanExplicit || targetObj?.slug || targetObj?.id || '');
    if (!rawBrandKey) {
      toast.info('أسّس براندك أو سجّل الدخول أولاً لفتح استوديو المحتوى');
      await handleStartTrialClick();
      return;
    }
    const cId = String(targetObj?.titoStudioClinicId || rawBrandKey);
    const instantEmbedUrl = `https://studio.t2os.app/?embed=1&view=${encodeURIComponent(view)}&hideSidebar=1&hideHeader=1&clinicId=${encodeURIComponent(cId)}&brandId=${encodeURIComponent(cId)}&theme=dark`;
    const instantFullUrl = `https://studio.t2os.app/?view=${encodeURIComponent(view)}&clinicId=${encodeURIComponent(cId)}&brandId=${encodeURIComponent(cId)}&theme=dark`;
    setAgentEmbed((prev) => (prev ? { ...prev, open: false } : null));
    setStudioEmbed({ open: true, view, clinicId: cId, embedUrl: instantEmbedUrl, fullUrl: instantFullUrl });
    scrollToWorkspace();
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch(
        `/api/embed/signed-urls?brandId=${encodeURIComponent(rawBrandKey)}&clinicId=${encodeURIComponent(cId)}&view=${encodeURIComponent(view)}`,
        { credentials: 'include', headers }
      );
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok && d?.studioEmbedUrl) {
        setStudioEmbed({
          open: true,
          view,
          clinicId: cId,
          embedUrl: d.studioEmbedUrl,
          fullUrl: d.studioFullUrl || instantFullUrl,
        });
      }
    } catch {}
  };

  const openRealAgentUnderCore = async (windowName: string = 'crm', explicitBrandId?: string) => {
    const cleanExplicit = explicitBrandId && explicitBrandId !== SOVEREIGN_GLOBAL_SCOPE ? explicitBrandId : '';
    const targetObj =
      (cleanExplicit && allBrandsList.find((x: any) => x.id === cleanExplicit || x.slug === cleanExplicit)) ||
      currentSelectedBrand ||
      (isGlobalMasterScope ? allBrandsList[0] : null);
    const bKey = String(cleanExplicit || targetObj?.slug || targetObj?.id || '');
    if (!bKey) {
      toast.info('أسّس براندك أو سجّل الدخول أولاً لتشغيل وكيل المبيعات والواتساب');
      await handleStartTrialClick();
      return;
    }
    const fallbackEmbedUrl = `https://agent.t2os.app/embed/${encodeURIComponent(windowName)}?brandId=${encodeURIComponent(bKey)}&embed=1`;
    const fallbackFullUrl = `https://agent.t2os.app/dashboard?brandId=${encodeURIComponent(bKey)}`;
    setStudioEmbed((prev) => (prev ? { ...prev, open: false } : null));
    // Hold iframe src empty until signed SSO token is fetched so agent never boots with 401 ("تعذر تحميل البراندات")
    setAgentEmbed({ open: true, windowName, brandId: bKey, embedUrl: '', fullUrl: fallbackFullUrl });
    scrollToWorkspace();
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch(
        `/api/embed/signed-urls?brandId=${encodeURIComponent(bKey)}&window=${encodeURIComponent(windowName)}`,
        { credentials: 'include', headers }
      );
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok && d?.agentEmbedUrl) {
        setAgentEmbed({
          open: true,
          windowName,
          brandId: bKey,
          embedUrl: d.agentEmbedUrl,
          fullUrl: d.agentFullUrl || fallbackFullUrl,
        });
        return;
      }
    } catch {}
    setAgentEmbed({ open: true, windowName, brandId: bKey, embedUrl: fallbackEmbedUrl, fullUrl: fallbackFullUrl });
  };

  openRealStudioRef.current = (v = 'calendar', bId?: string) => {
    void openRealStudioUnderCore(v, bId);
  };
  openRealAgentRef.current = (w = 'crm', bId?: string) => {
    void openRealAgentUnderCore(w, bId);
  };

  const handlePublishPost = async (brandId: string, postIndex: number = 0) => {
    setIsPublishingPost(true);
    try {
      const res = await fetch('/api/growth/publish-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandId, postIndex })
      });
      const d = await res.json();
      if (d.success && d.post) {
        setSelectedPost(d.post);
        setActiveDeckTab('content_post_card');
        // Silent button activation
      }
    } catch (err) {
      console.error('Publish error:', err);
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleLaunchAdForPost = async (post: any) => {
    const bId = currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!bId) return;
    setIsLaunchingCampaign(true);
    try {
      const res = await fetch('/api/growth/launch-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: bId,
          budgetEgp: 2000,
          platform: 'meta',
          objective: 'click_to_whatsapp',
          customHook: post?.hook || currentSelectedBrand?.marketAnalysis?.irresistibleHooks?.[0]
        })
      });
      const d = await res.json();
      if (d && d.id) {
        setActiveDeckTab('ad_launcher');
        // Silent button activation
      }
    } catch (err) {
      console.error('Campaign launch error:', err);
    } finally {
      setIsLaunchingCampaign(false);
    }
  };

  const [isBuildingStrategy, setIsBuildingStrategy] = useState(false);
  const [isGeneratingWeekPlan, setIsGeneratingWeekPlan] = useState(false);
  const [isApprovingSchedule, setIsApprovingSchedule] = useState(false);
  const [activeBrandStrategy, setActiveBrandStrategy] = useState<any>(null);
  const [pendingBrandCreation, setPendingBrandCreation] = useState<{
    brandName: string;
    industry: string;
    appTemplate: string;
    isDropshipping?: boolean;
    phone?: string;
  } | null>(null);
  const [briefingPreview, setBriefingPreview] = useState<{
    period: 'morning' | 'evening';
    title: string;
    text: string;
    delivered?: boolean;
    note?: string;
  } | null>(null);
  const [turboFlowVideoUrlInput, setTurboFlowVideoUrlInput] = useState('');

  // Auto-hydrate persisted marketingStrategy when selectedBrandId or allBrandsList loads/updates
  useEffect(() => {
    const active = selectedBrandId
      ? allBrandsList.find((b) => b.id === selectedBrandId || b.slug === selectedBrandId)
      : allBrandsList[0];
    if (active?.marketingStrategy) {
      setActiveBrandStrategy(active.marketingStrategy);
    } else {
      setActiveBrandStrategy(null);
    }
    const targetId = active?.slug || active?.id || selectedBrandId;
    if (!targetId) return;
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAdminAuthHeaders();
        let portalTok = '';
        try {
          portalTok = sessionStorage.getItem(`t2_portal_token_${targetId}`) || sessionStorage.getItem(`t2_portal_token_${active?.id || ''}`) || '';
        } catch {}
        if (portalTok) headers['x-portal-token'] = portalTok;
        if (!headers['Authorization'] && !headers['x-admin-token'] && !portalTok) return;
        const res = await fetch(`/api/brand-hub/${encodeURIComponent(targetId)}`, { credentials: 'include', headers });
        if (res.status === 404 && !isMasterAdmin) {
          try {
            const rawTrial = localStorage.getItem('t2_active_trial_brand');
            if (rawTrial) {
              const p = JSON.parse(rawTrial);
              if (p?.slug === targetId || p?.id === targetId) {
                localStorage.removeItem('t2_active_trial_brand');
              }
            }
          } catch {}
          if (!cancelled) {
            setAllBrandsList(prev => prev.filter(b => b.id !== targetId && b.slug !== targetId));
            setSelectedBrandId('');
            setPersona('visitor');
          }
          return;
        }
        const d = await res.json().catch(() => null);
        if (!cancelled && d?.ok && typeof d?.brand?.stats?.bookingsCount === 'number') {
          setActiveBrandLiveBookings(d.brand.stats.bookingsCount);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedBrandId, allBrandsList]);

  useEffect(() => {
    const onStatsUpdated = (ev: any) => {
      const delta = Number(ev?.detail?.bookingsDelta || 0);
      if (delta > 0) {
        setActiveBrandLiveBookings((prev) => prev + delta);
      }
    };
    window.addEventListener('t2_brand_stats_updated', onStatsUpdated as EventListener);
    return () => window.removeEventListener('t2_brand_stats_updated', onStatsUpdated as EventListener);
  }, []);

  const handleGenerateBrandingKit = async () => {
    if (!brandingForm.brandName.trim()) {
      toast.error('من فضلك اكتب اسم النشاط أو البراند');
      return;
    }
    setIsGeneratingBranding(true);
    playShadowVoice(`جاري تشغيل محرك البراندينج وتأسيس هوية وصفحات ${brandingForm.brandName} وإعداد خطة الـ 3 منشورات...`, 'male');
    try {
      const authHeaders = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/branding/forge', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({
          brandName: brandingForm.brandName,
          category: brandingForm.category,
          targetAudience: brandingForm.targetAudience,
          phone: brandingForm.phone,
          isNewBusiness: brandingForm.isNewBusiness,
          currentAssets: {
            hasWebsite: brandingForm.hasWebsite,
            hasSocialPages: brandingForm.hasSocialPages,
            hasLogo: brandingForm.hasLogo
          }
        })
      });
      const data = await res.json();
      if (data.success && data.kit) {
        setGeneratedBrandingKit(data.kit);
        await fetch('/api/branding/save', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify({ kit: data.kit, phone: brandingForm.phone, whatsapp: brandingForm.phone })
        });
        toast.success(`تم تأسيس هوية وحقيبة صفحات ${data.kit.brandName} بنجاح!`);
        playShadowVoice(`ألف مبروك يا فندم! تم تأسيس هوية براند ${data.kit.brandName} بالكامل، وتجهيز صفحات فيسبوك، إنستجرام، وتيك توك مع خطة 3 منشورات للأسبوع المجاني!`, 'male');
        fetchDatabaseStats();
      } else {
        toast.error(data.error || 'تعذر تأسيس البراند');
      }
    } catch (e: any) {
      toast.error(e?.message || 'خطأ في الاتصال بالخادم');
    } finally {
      setIsGeneratingBranding(false);
    }
  };

  const handleBuildStudioStrategy = async (brandId?: string) => {
    const targetId = brandId || currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetId) return;
    setIsBuildingStrategy(true);
    setActiveDeckTab('studio_calendar');
    // Silent button activation
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/studio/strategy', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ brandId: targetId })
      });
      const d = await res.json();
      if (d.success && d.strategy) {
        setActiveBrandStrategy(d.strategy);
        if (d.brand) {
          setAllBrandsList(prev => prev.map(b => (b.id === d.brand.id ? d.brand : b)));
        }
        toast.success(`تم بناء الاستراتيجية التسويقية لـ ${currentSelectedBrand?.name || targetId} في تيتو ستوديو!`);
        // Silent button activation
      }
    } catch (e) {
      toast.error('تعذر توليد الاستراتيجية');
    } finally {
      setIsBuildingStrategy(false);
    }
  };

  const handleGenerateWeekPlan = async (brandId?: string) => {
    const targetId = brandId || currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetId) return;
    setIsGeneratingWeekPlan(true);
    setActiveDeckTab('studio_calendar');
    // Silent button activation
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/studio/generate-week-plan', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ brandId: targetId })
      });
      const d = await res.json();
      if (d.success && d.weekPlan) {
        if (d.brand) {
          setAllBrandsList(prev => prev.map(b => (b.id === d.brand.id ? d.brand : b)));
          if (d.brand.marketingStrategy) setActiveBrandStrategy(d.brand.marketingStrategy);
        }
        if (d.weekPlan[0]) {
          setSelectedPost({
            ...d.weekPlan[0],
            brandId: targetId,
            brandName: currentSelectedBrand?.name || targetId,
            platform: 'Instagram & Facebook (Meta Graph)'
          });
        }
        fetchObsidianVault();
        toast.success(`تم توليد 7 منشورات (صور تيتو ستوديو + فيديوهات Turbo Flow)!`);
        // Silent button activation
      }
    } catch (e) {
      toast.error('تعذر توليد خطة الأسبوع');
    } finally {
      setIsGeneratingWeekPlan(false);
    }
  };

  const handleApproveSchedule = async (brandId?: string) => {
    const targetId = brandId || currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetId) return;
    setIsApprovingSchedule(true);
    try {
      const res = await fetch('/api/studio/approve-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandId: targetId })
      });
      const d = await res.json();
      if (d.success) {
        if (d.brand) {
          setAllBrandsList(prev => prev.map(b => (b.id === d.brand.id ? d.brand : b)));
        }
        fetchObsidianVault();
        toast.success(`تم اعتماد جدولة الأسبوع (${d.approvedCount || 7} منشورات) في تيتو ستوديو!`);
        // Silent button activation
      }
    } catch (e) {
      toast.error('تعذر اعتماد الجدولة');
    } finally {
      setIsApprovingSchedule(false);
    }
  };

  const handleCreatePaymobCheckout = async (planId: 'tier_5000' | 'tier_8500' | 'tier_12500' | 'starter_monthly' | 'growth_pro' | 'agency_unlimited' = 'tier_5000') => {
    try {
      const amountMap: Record<string, number> = {
        tier_5000: 5000,
        tier_8500: 8500,
        tier_12500: 12500,
        growth_pro: 5000,
        starter_monthly: 5000,
        agency_unlimited: 12500
      };
      const res = await fetch('/api/payments/paymob/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: currentSelectedBrand?.id || currentSelectedBrand?.slug || '',
          brandName: currentSelectedBrand?.name || '',
          planId: planId === 'growth_pro' || planId === 'starter_monthly' ? 'tier_5000' : planId,
          amountEgp: amountMap[planId] || 5000,
          customerPhone: currentSelectedBrand?.phone || ''
        })
      });
      const d = await res.json();
      if ((d.ok || d.success) && d.paymentUrl) {
        const resolvedUrl = new URL(d.paymentUrl, window.location.origin).toString();
        window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
        toast.success(`تم فتح بوابة الدفع الآلي Paymob لتفعيل الاشتراك!`);
        // Silent button activation
      }
    } catch {
      toast.error('تعذر فتح بوابة Paymob');
    }
  };

  const handleSendDailyBriefingNow = async (period: 'morning' | 'evening') => {
    setIsGeneratingBriefing(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/system/trigger-daily-briefing', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ period, brandId: currentSelectedBrand?.id || currentSelectedBrand?.slug })
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d?.ok) {
        setBriefingPreview({
          period,
          title: d.briefing?.title || (period === 'morning' ? '☀️ تقرير الصباح' : '🌙 تقرير المساء'),
          text: d.briefing?.text || d.message || 'تم إعداد التقرير التنفيذي الحي.',
          delivered: Boolean(d.liveDelivered),
          note: d.liveDelivered ? undefined : d.message,
        });
        toast.success(d.message || 'تم تجهيز التقرير التنفيذي الحي!');
        playShadowVoice(d.briefing?.voiceScript || d.briefing?.text || d.message, 'male');
      } else {
        toast.error(d?.error || 'تعذر تجهيز التقرير');
      }
    } catch {
      toast.error('تعذر إرسال التقرير');
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const handleCloneBrand = async (name: string, category: string) => {
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم النشاط أو البراند');
      return;
    }
    setIsCloningBrand(true);
    // Silent button activation
    try {
      const res = await fetch('/api/cloner/clone', {
        method: 'POST',
        credentials: 'include',
        headers: await getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name, industry: category || 'متجر إلكتروني' })
      });
      const d = await res.json();
      if (d.success && d.brand) {
        setAllBrandsList(prev => [d.brand, ...prev]);
        setSelectedBrandId(d.brand.id);
        toast.success(`تم بناء تطبيق ومتجر ${d.brand.name} بنجاح!`);
        // Silent button activation
        setCloneInputName('');
        setCloneInputCategory('');
      } else {
        toast.error('حدث خطأ أثناء بناء المتجر');
      }
    } catch (e) {
      console.error(e);
      toast.error('تعذر الاتصال بمنصة بناء المتاجر');
    } finally {
      setIsCloningBrand(false);
    }
  };

  // Voice session orchestration delegated to modular useJarvisVoiceBridge hook.

  // Autonomous Marketing Agency Operator: 1-Month Plan (4 Weeks / 12 Posts) + Firestore Sync + First Post Spotlight
  const handleExecuteAutonomousAgency = async (brandId?: string, isVoiceTriggered: boolean = false) => {
    const targetBrandId = brandId || currentSelectedBrand?.id || currentSelectedBrand?.slug || '';
    if (!targetBrandId) {
      toast.error('يرجى اختيار براند أو إنشاء براند جديد أولاً');
      return;
    }
    const targetBrand = allBrandsList.find(b => b.id === targetBrandId) || currentSelectedBrand || { id: targetBrandId, name: targetBrandId };
    
    setIsExecutingAutonomousAgency(true);
    setVoicePhaseSync('thinking');
    setIsThinking(true);
    isThinkingRef.current = true;
    setActiveDeckTab('studio_calendar');
    appendLiveLog(`[AUTONOMOUS_AGENCY]: تشغيل وكالة التسويق الآلي لـ "${targetBrand.name}"...`);

    try {
      const res = await fetch('/api/studio/autonomous-agency-cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandId: targetBrandId })
      });
      const data = await res.json();
      
      if (data.success) {
        setAutonomousAgencyData(data);
        if (data.brand?.weekContentPlan) {
          targetBrand.weekContentPlan = data.brand.weekContentPlan;
          setAllBrandsList(prev => prev.map(b => b.id === targetBrandId ? { ...b, weekContentPlan: data.brand.weekContentPlan } : b));
        }
        if (data.firstPost) {
          setSelectedPost({
            ...data.firstPost,
            brandId: targetBrandId,
            brandName: targetBrand.name,
            platform: 'Instagram & Facebook (Meta Graph)',
            status: 'DRAFT_APPROVAL_REQUIRED'
          });
        }
        toast.success(`تم إنجاز خطة الشهر وجدولة ${data.scheduledCount || 11} منشور لـ ${targetBrand.name}!`);
        appendLiveLog(`[AUTONOMOUS_AGENCY]: تم إنشاء خطة 4 أسابيع (12 بوست)، وجدولة ${data.scheduledCount || 11} بوست في فايربيس.`);

        if (isVoiceTriggered) {
          const voiceMsg = `يا ماستر تيتو، حللت هوية براند ${targetBrand.name}، وعملت خطة شهر كامل من 12 منشور على 4 محاور (أحد وثلاثاء وخميس). جدولنا 11 منشور في تيتو ستوديو فايربيس، والبوست الأول جاهز قدامك للمراجعة والاعتماد الفوري لميتا!`;
          setLastJarvisReply(voiceMsg);
          setTranscript(voiceMsg);
          speakJarvisReply(voiceMsg);
        }
      } else {
        toast.error(data.error || 'تعذر استكمال دورة الوكالة الآلية');
      }
    } catch (err: any) {
      console.error(err);
      toast.error('خطأ في الاتصال بمشغل الوكالة الآلي');
    } finally {
      setIsExecutingAutonomousAgency(false);
      setIsThinking(false);
      isThinkingRef.current = false;
      if (!isPlayingVoiceRef.current && voicePhaseRef.current === 'thinking') {
        setVoicePhaseSync('idle');
      }
    }
  };

  const handleCancelThinking = useCallback(() => {
    try { jarvisAbortRef.current?.abort(); } catch {}
    jarvisAbortRef.current = null;
    setIsThinking(false);
    isThinkingRef.current = false;
    setVoicePhaseSync('idle');
    toast.info('تم إيقاف التحليل — يمكنك كتابة أو قول أمرك الآن.');
  }, []);

  const applyJarvisAction = useJarvisActions({
    persona,
    isMasterAdmin,
    adminPreviewVisitor,
    currentSelectedBrand,
    selectedBrandId,
    selectedPost,
    allBrandsList,
    appendLiveLog,
    setIsMatrixWallOpen,
    setTradingDeskState,
    setStudioEmbed,
    setAgentEmbed,
    setActiveDeckTab,
    setIsBrandSuperWindowOpen,
    setSelectedPost,
    setBrandingForm,
    setDetectedVisitorBrand,
    setActiveDynamicWidget,
    setAllBrandsList,
    setBotStates,
    mergeBrandsDeduped,
    handleSelectBrand,
    handleInspectObsidianNode,
    handleOpenWhatsAppConnectModal,
    handleOpenMetaConnectModal,
    handlePublishPost,
    handleLaunchAdForPost,
    fetchObsidianVault,
    scrollToWorkspace,
  });

  // Process Live Voice Command through Jarvis Brain & Gemini Human TTS
  const handleSendLiveCommand = async (
    commandText: string,
    opts?: { silent?: boolean }
  ): Promise<{ ok: boolean; replyText?: string; action?: any; executionResult?: any }> => {
    const isSilentExecution = Boolean(opts?.silent);
    if (!isSilentExecution) {
      clearMicRestartTimer();
      stopListeningForSpeech();
      stopAllJarvisAudio();
      setVoicePhaseSync('thinking');
      setIsThinking(true);
      isThinkingRef.current = true;
    }
    try { jarvisAbortRef.current?.abort(); } catch {}
    const controller = new AbortController();
    jarvisAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    const mySpeechSeq = speechSeqRef.current;
    appendLiveLog(`[VOICE_CMD${isSilentExecution ? '_LIVE_TOOL' : ''}]: "${commandText}"`);

    try {
      // Direct Studio Workflow Voice Commands (Strategy -> Week Plan -> Preview -> Publish / Approve Schedule)
      const matchedBrand =
        allBrandsList.find((b) => {
          const bName = String(b?.name || '').trim();
          const bSlug = String(b?.slug || '').trim().toLowerCase();
          return (
            (bName.length >= 2 && commandText.includes(bName)) ||
            (bSlug.length >= 2 && commandText.toLowerCase().includes(bSlug))
          );
        }) || currentSelectedBrand;
      if (matchedBrand && matchedBrand.id && matchedBrand.id !== currentSelectedBrand?.id) {
        setSelectedBrandId(matchedBrand.id);
      }

      const isNegated = /\b(لا|مش|بلاش|متعملش|ما تعملش|لا أريد|توقف)\b/i.test(commandText);

      if (matchedBrand?.id && !isNegated && /وكالة التسويق|الوكالة الآلية|مشغل الوكالة|خطة شهر|خطة الشهر|خطة شهر كامل|وكالة التسويق الآلي/i.test(commandText)) {
        await handleExecuteAutonomousAgency(matchedBrand.id, !isSilentExecution);
        return { ok: true, replyText: `تم تشغيل دورة الوكالة الآلية لبراند ${matchedBrand.name}` };
      }
      if (matchedBrand?.id && !isNegated && /استراتيجي|إستراتيجي|خطة تسويق|خطه تسويق/i.test(commandText)) {
        await handleBuildStudioStrategy(matchedBrand.id);
        const voiceReply = `${persona === 'tito' ? 'أمرك يا ماستر تيتو' : 'بكل سرور'}، جهزت الاستراتيجية التسويقية لبراند ${matchedBrand.name} وحفظتها في استوديو المحتوى!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        if (!isSilentExecution) speakJarvisReply(voiceReply);
        return { ok: true, replyText: voiceReply };
      }
      if (matchedBrand?.id && !isNegated && /ولد محتوى|محتوى اول اسبوع|محتوى أول أسبوع|خطة محتوى|خطه محتوى|محتوى الأسبوع|محتوى الاسبوع/i.test(commandText)) {
        await handleGenerateWeekPlan(matchedBrand.id);
        const voiceReply = `${persona === 'tito' ? 'أمرك يا ماستر' : 'تمام يا فندم'}، تم توليد خطة محتوى أول أسبوع لـ ${matchedBrand.name} بنجاح!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        if (!isSilentExecution) speakJarvisReply(voiceReply);
        return { ok: true, replyText: voiceReply };
      }
      if (matchedBrand?.id && !isNegated && /اعتمد الجدول|اعتماد الجدول|جدول المحتوى|جدولة الخطة/i.test(commandText)) {
        await handleApproveSchedule(matchedBrand.id);
        const voiceReply = `تم اعتماد جدولة خطة المحتوى في استوديو المحتوى للنشر التلقائي ${persona === 'tito' ? 'يا ماستر' : 'بنجاح'}!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        if (!isSilentExecution) speakJarvisReply(voiceReply);
        return { ok: true, replyText: voiceReply };
      }
      if (matchedBrand?.id && !isNegated && /اعرض منشور|اعرض بوست|افتح المنشور|اعرض الفيديو|اعرض التصميم|اعرض خطة المحتوى/i.test(commandText)) {
        const plan = matchedBrand.weekContentPlan || [];
        const dayMatch = plan.find((p: any) => commandText.includes(p.day));
        const postToShow = dayMatch || selectedPost || plan[0];
        if (postToShow) {
          setSelectedPost({ ...postToShow, brandId: matchedBrand.id, brandName: matchedBrand.name });
        }
        setActiveDeckTab('content_post_card');
        scrollToWorkspace();
        const voiceReply = `عرضت لك بطاقة المنشور والتصميم لبراند ${matchedBrand.name} قدامك. قولي انشره لو تحب أنشره فوراً!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        if (!isSilentExecution) speakJarvisReply(voiceReply);
        return { ok: true, replyText: voiceReply };
      }
      const trimmedCmd = commandText.trim();
      if (matchedBrand?.id && !isNegated && trimmedCmd.length <= 28 && /^(انشره|انشر المنشور|انشر البوست|انشر دلوقتي)(\s+فوراً|\s+الآن)?$/i.test(trimmedCmd)) {
        await handlePublishPost(matchedBrand.id, 0);
        const voiceReply = `تم اعتماد ونشر البوست فوراً لصفحات ميتا وتيتو ستوديو!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        if (!isSilentExecution) speakJarvisReply(voiceReply);
        return { ok: true, replyText: voiceReply };
      }

      let recentChatSummary = '';
      if (persona === 'tito') {
        try {
          const recentMsgs = await shadowDB.getMessages();
          recentChatSummary = (recentMsgs || [])
            .slice(-6)
            .map((m: any) => `${m.sender === 'user' ? 'الماستر' : 'الظل'}: ${(m.text || '').slice(0, 180)}`)
            .join(' | ');
        } catch {}
      }

      const headers = await Promise.race([
        getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        new Promise<Record<string, string>>((resolve) =>
          setTimeout(() => resolve({ 'Content-Type': 'application/json' }), 3500)
        )
      ]);
      setJarvisLoopTraces([]);
      let data: any = null;
      let streamOk = false;

      try {
        const res = await fetch('/api/system/jarvis-conversation-stream', {
          method: 'POST',
          credentials: 'include',
          headers: { ...headers, Accept: 'text/event-stream' },
          signal: controller.signal,
          body: JSON.stringify({
            message: commandText,
            history: conversationHistoryRef.current,
            persona,
            selectedBrandId: currentSelectedBrand?.id || undefined,
            recentChatSummary,
          })
        });
        const contentType = String(res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && contentType.includes('text/event-stream') && res.body) {
          streamOk = true;
          const reader = res.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buffer = '';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split('\n\n');
            buffer = frames.pop() || '';
            for (const frame of frames) {
              const lines = frame.split('\n');
              let evtName = 'message';
              let dataStr = '';
              for (const ln of lines) {
                if (ln.startsWith('event:')) evtName = ln.slice(6).trim();
                else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
              }
              if (!dataStr) continue;
              try {
                const payload = JSON.parse(dataStr);
                if (evtName === 'trace' && payload?.toolName) {
                  setJarvisLoopTraces((prev) => {
                    const idx = prev.findIndex((p) => p.step === payload.step);
                    if (idx >= 0) {
                      const next = [...prev];
                      next[idx] = payload;
                      return next;
                    }
                    return [...prev, payload];
                  });
                } else if (evtName === 'done') {
                  data = payload;
                }
              } catch {}
            }
          }
        } else if (res.ok) {
          streamOk = true;
          data = await res.json().catch(() => null);
        }
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError') throw streamErr;
      }

      if (!streamOk || !data) {
        const fallbackRes = await fetch('/api/system/jarvis-conversation', {
          method: 'POST',
          credentials: 'include',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            message: commandText,
            history: conversationHistoryRef.current,
            persona,
            selectedBrandId: currentSelectedBrand?.id || undefined,
            recentChatSummary,
            includeAudio: false
          })
        });
        if (fallbackRes.ok) {
          data = await fallbackRes.json().catch(() => null);
        }
      }

      if (Array.isArray(data?.loopSteps) && data.loopSteps.length > 0) {
        setJarvisLoopTraces(data.loopSteps);
      }

      if (!data) {
        setIsThinking(false);
        isThinkingRef.current = false;
        setVoicePhaseSync('idle');
        const retryErr = 'حدث تأخير مؤقت في الرد، من فضلك أعد إرسال رسالتك وسيتم التنفيذ فوراً.';
        setLastJarvisReply(retryErr);
        setTranscript(retryErr);
        toast.error(retryErr);
        if (autoLoopEnabledRef.current && !isPlayingVoiceRef.current) {
          scheduleMicRestart(900, false);
        }
        return { ok: false, replyText: retryErr };
      }
      if (data.detectedVisitorName) {
        setVisitorName(data.detectedVisitorName);
        try { localStorage.setItem('ezzel_visitor_name_v1', data.detectedVisitorName); } catch {}
      }
      if (Array.isArray(data.quickChips) && data.quickChips.length > 0) {
        setQuickChips(data.quickChips);
      }
      if (data.action?.type === 'VISITOR_EXISTING_BUSINESS_DETECTED' && data.action.businessName) {
        setDetectedVisitorBrand({
          businessName: data.action.businessName,
          hasExistingBusiness: true
        });
      }
      if (data.action?.type === 'CONFIRM_BRAND_CREATION' && data.action.proposedBrand) {
        const pb = data.action.proposedBrand;
        const cleanRawPhone = String(pb.phone || '').replace(/\D+/g, '');
        const curBrandPhone = String(currentSelectedBrand?.phone || '').replace(/\D+/g, '');
        const isLeakedOtherPhone =
          /^(2?01013372674|2?01013373634)$/.test(cleanRawPhone) ||
          (curBrandPhone && cleanRawPhone && curBrandPhone === cleanRawPhone);
        setPendingBrandCreation({
          ...pb,
          phone: isLeakedOtherPhone ? '' : (pb.phone || ''),
        });
      }
      if (data.success && data.replyText) {
        const activeIsClean = /clean/i.test(String(currentSelectedBrand?.id || currentSelectedBrand?.slug || ''));
        const sanitizeClientReply = (txt: string) =>
          txt
            .replace(/\[id:[^\]]+\]/gi, '')
            .replace(/([\u0600-\u06FF])ת/g, '$1ة')
            .replace(/[\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF]+/g, '')
            .replace(/\bيا\s*هوانم\b/gi, 'يا فندم')
            .replace(/\s{2,}/g, ' ')
            .trim();
        let cleanReply = isMasterAdmin
          ? sanitizeClientReply(String(data.replyText))
          : sanitizeClientReply(
              String(data.replyText)
                .replace(/[a-z_][a-z0-9_]*\s*\([^)]*\)/gi, '')
                .replace(/يا\s*ماستر\s*تيتو|يا\s*ماستر/gi, visitorName ? `يا ${visitorName}` : 'يا فندم')
                .replace(/\bBattah\b|بطاح/gi, 'منصة المتاجر والمخازن المتكاملة')
            );
        if (!isMasterAdmin && !activeIsClean && persona === 'visitor') {
          cleanReply = cleanReply.replace(/\bClean\s*Master\b|كلين\s*ماستر/gi, 'منصة الخدمات والحجوزات الذكية');
        }
        const finalDisplayReply = cleanReply || data.replyText;
        setLastJarvisReply(finalDisplayReply);
        streamTranscriptWords(finalDisplayReply);
        setConversationHistory(prev => [
          ...prev.slice(-8),
          { role: 'user', text: commandText },
          { role: 'model', text: data.replyText }
        ]);
        // Mirror conversation turns directly into the main Shadow Chat & DB
        try {
          const activeUser = useAppStore.getState().user;
          const uid = activeUser?.email || (isMasterAdmin ? 'ahm.atya@gmail.com' : 'GUEST');
          const nowTs = Date.now();
          const uMsg = { id: nowTs, role: 'user' as const, text: `🎤 ${commandText}`, timestamp: nowTs, userId: uid };
          const mMsg = { id: nowTs + 1, role: 'model' as const, text: cleanReply || data.replyText, timestamp: nowTs + 1, userId: uid };
          shadowDB.saveMessage(uMsg as any).catch(() => {});
          shadowDB.saveMessage(mMsg as any).catch(() => {});
          window.dispatchEvent(new CustomEvent('shadow_new_message', { detail: uMsg }));
          window.dispatchEvent(new CustomEvent('shadow_new_message', { detail: mMsg }));
        } catch {}
        appendLiveLog(`[JARVIS_REPLY]: ${data.replyText.slice(0, 95)}...`);

        // Play authentic Egyptian Gemini Human voice reply ONLY when NOT executing silently under Gemini Live API
        if (!isSilentExecution) {
          if (speechSeqRef.current !== mySpeechSeq) return { ok: false };
          speakJarvisReply(cleanReply || data.replyText, data.audioBase64);
          setIsThinking(false);
          isThinkingRef.current = false;
        } else {
          setIsThinking(false);
          isThinkingRef.current = false;
        }

        // LIVE VOICE-TO-ACTION EXECUTIVE CONTROLLER (Delegated to modular useJarvisActions hook)
        const actionsToRun =
          Array.isArray(data.actions) && data.actions.length > 0
            ? data.actions
            : data.action
              ? [data.action]
              : [];

        for (const act of actionsToRun) {
          applyJarvisAction(act);
        }

        // If the user requested a browser action, open executive agent!
        if (data.shouldTriggerBrowser) {
          setIsExecutiveOpen(true);
          if (data.suggestedScenario) {
            handleRunExecutiveBrowser(data.suggestedScenario);
          }
        }
        return {
          ok: true,
          replyText: finalDisplayReply,
          action: data.action || actionsToRun[0] || null,
          executionResult: data.executionResult || null,
        };
      } else {
        setIsThinking(false);
        isThinkingRef.current = false;
        if (!isSilentExecution) setVoicePhaseSync('idle');
        const errMsg = data?.error || data?.message || 'تعذر الاتصال بعقل جارفيس لحظياً، جرّب إعادة الإرسال الآن.';
        setLastJarvisReply(errMsg);
        setTranscript(errMsg);
        if (!isSilentExecution) {
          toast.error(errMsg);
          if (autoLoopEnabledRef.current && !isPlayingVoiceRef.current) {
            scheduleMicRestart(900, false);
          }
        }
        return { ok: false, replyText: errMsg };
      }
    } catch (err: any) {
      console.error("Jarvis conversation error:", err);
      setIsThinking(false);
      isThinkingRef.current = false;
      if (!isSilentExecution) setVoicePhaseSync('idle');
      const fallbackMsg = 'حصل تأخير مؤقت في الشبكة مع عقل جارفيس، اضغط النواة أو أعد الإرسال وسأنفذ فوراً.';
      setLastJarvisReply(fallbackMsg);
      setTranscript(fallbackMsg);
      if (!isSilentExecution) {
        toast.error(fallbackMsg);
        if (liveVoiceModeRef.current || autoLoopEnabledRef.current) {
          scheduleMicRestart(1000, false);
        }
      }
      return { ok: false, replyText: fallbackMsg };
    } finally {
      clearTimeout(timeoutId);
      jarvisAbortRef.current = null;
      setIsThinking(false);
      isThinkingRef.current = false;
      if (!isSilentExecution && !isPlayingVoiceRef.current && voicePhaseRef.current === 'thinking') {
        setVoicePhaseSync('idle');
      }
    }
  };
  handleSendLiveCommandRef.current = handleSendLiveCommand;

  // Execute Live Autonomous Browser Agent (Puppeteer / Chromium)
  const handleRunExecutiveBrowser = async (scenario: string, customUrl?: string) => {
    setExecutiveRunning(true);
    setExecutiveScenario(scenario);
    setExecutiveLogs([]);
    setExecutiveScreenshot(null);
    setCursorPos({ x: 30, y: 30 });

    try {
      let announcement = "أمرك يا ماستر، الأجنت التنفيذي بدأ يتحكم في المتصفح وينفذ الإجراء!";
      let targetToRun = customUrl || executiveUrl;

      if (scenario === 't2_studio_generate') {
        announcement = "أمرك يا ماستر، جاري تشغيل المتصفح التنفيذي وفتح تيتو ستوديو والضغط على زر إنتاج محتوى جديد بالذكاء الاصطناعي!";
        targetToRun = "https://studio.t2os.app";
        setDockedAppTab('t2_studio');
      } else if (scenario === 't2_agent_clean_master') {
        announcement = "جاري فتح لوحة تحكم تيتو أجنت وفحص كارت كلين ماستر وصندوق المحادثات والرسائل فوراً!";
        targetToRun = "https://agent.t2os.app/dashboard";
        setDockedAppTab('t2_agent');
      } else if (scenario === 't2_agent_salegates') {
        announcement = "جاري فحص كارت سيل جيت واستشارات العقارات عبر المتصفح التنفيذي!";
        targetToRun = "https://agent.t2os.app/dashboard";
        setDockedAppTab('t2_agent');
      } else if (scenario === 'alkhedr_booking') {
        announcement = "أمرك يا ماستر، الأجنت التنفيذي بدأ يتحكم في المتصفح، جاري فتح موقع الخضر وحجز سيارة تويوتا فورتشنر 4x4!";
        targetToRun = "https://khedr-cars.vercel.app";
      } else if (scenario === 'clean_master_booking') {
        announcement = "جاري إطلاق الأجنت التنفيذي لحجز موعد معاينة في كلين ماستر بالنيابة عنك!";
      }

      setExecutiveUrl(targetToRun);
      playShadowVoice(announcement, 'male');

      // Animate virtual cursor to simulate active AI presence
      const cursorInterval = setInterval(() => {
        setCursorPos({
          x: Math.floor(25 + Math.random() * 50),
          y: Math.floor(25 + Math.random() * 45)
        });
      }, 500);

      const res = await fetch('/api/agent/executive-browser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario,
          targetUrl: targetToRun,
          goal: scenario
        })
      });

      clearInterval(cursorInterval);
      const data = await res.json();

      if (data.success) {
        setExecutiveLogs(data.logs || []);
        setExecutiveScreenshot(data.screenshotAfter || data.screenshotBefore);
        setCursorPos({ x: 65, y: 45 });
        setIsClickingCursor(true);
        setTimeout(() => setIsClickingCursor(false), 800);

        playShadowVoice("تم تنفيذ العملية والضغط على الأزرار بنجاح داخل المتصفح، والصورة الحية واضحة أمامك على الشاشة!", 'male');
      } else {
        setExecutiveLogs([{ time: 'ERR', msg: data.error || 'فشل تشغيل السيناريو', type: 'error' }]);
      }
    } catch (err: any) {
      setExecutiveLogs([{ time: 'ERR', msg: err.message, type: 'error' }]);
    } finally {
      setExecutiveRunning(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-[9995] flex items-center justify-center font-['Cairo'] transition-all duration-300 ${
      isFullscreen ? 'p-0 bg-[#020510]' : 'p-2 sm:p-4 bg-[#020510]/95 backdrop-blur-md'
    }`} dir="rtl">
      <React.Suspense fallback={null}>
      {/* Opaque outer shield over ChatInterface + internal SpaceCanvas Earth/Moon/Planets backdrop */}
      <div className={`relative mx-auto w-full bg-[#020614]/45 border border-cyan-500/40 shadow-[0_0_60px_rgba(0,240,255,0.2)] flex flex-col overflow-hidden transition-all duration-300 ${
        isFullscreen ? 'h-[100dvh] rounded-none border-0' : 'max-w-6xl h-[92dvh] rounded-[28px]'
      }`}>

        {/* Pure Cosmic Earth, Moon, Planets & Stars Backdrop (cleanAmbient hides text clutter, stays lightweight ~60fps) */}
        <div className="absolute inset-0 pointer-events-none z-0 opacity-85">
          <SpaceCanvas interactive={false} showEarth={true} cleanAmbient={true} />
        </div>

        {/* Subtle Bioluminescent HUD Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,240,255,0.04)_0%,_rgba(1,3,11,0.35)_55%,_rgba(1,3,11,0.75)_100%)] pointer-events-none z-0" />
        <div 
          className="absolute inset-0 opacity-[0.04] pointer-events-none bg-[linear-gradient(to_right,#00f0ff_1px,transparent_1px),linear-gradient(to_bottom,#00f0ff_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] z-0" 
        />

        {/* TOP STATUS BAR: Responsive Second Brain OS & Multi-Window Header */}
        <JarvisTopStatusBar
          isMasterAdmin={isMasterAdmin}
          adminPreviewVisitor={adminPreviewVisitor}
          setAdminPreviewVisitor={setAdminPreviewVisitor}
          persona={persona}
          setPersona={setPersona}
          allBrandsList={allBrandsList}
          realStats={realStats}
          isGlobalMasterScope={isGlobalMasterScope}
          currentSelectedBrand={currentSelectedBrand}
          selectedBrandId={selectedBrandId}
          activeDeckTab={activeDeckTab}
          setActiveDeckTab={setActiveDeckTab}
          handleSelectBrand={handleSelectBrand}
          handleInspectObsidianNode={handleInspectObsidianNode}
          scrollToWorkspace={scrollToWorkspace}
          setIsOnboardingOpen={setIsOnboardingOpen}
          isStartingGoogleTrial={isStartingGoogleTrial}
          handleStartTrialClick={handleStartTrialClick}
          stopAllJarvisAudio={stopAllJarvisAudio}
          onNavigateTo={onNavigateTo}
          storeUser={storeUser}
          onClose={onClose}
          isEzZelNavOpen={isEzZelNavOpen}
          setIsEzZelNavOpen={setIsEzZelNavOpen}
          setActiveDynamicWidget={setActiveDynamicWidget}
          isFullscreen={isFullscreen}
          setIsFullscreen={setIsFullscreen}
          isPlayingVoice={isPlayingVoice}
          setIsPlayingVoice={setIsPlayingVoice}
          handlePlayPersonaGreeting={handlePlayPersonaGreeting}
          isHomePage={isHomePage}
        />

        {/* MAIN HUD INTERACTION VIEWPORT (Zero-Overlap Vertical Stack) */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-start gap-2.5 p-2 md:p-3 w-full max-w-[96vw] xl:max-w-[1780px] mx-auto overflow-y-auto overscroll-contain pb-10">

          {/* CENTER HERO: VOICE DOCK + INPUT + CONSTELLATION */}
          <JarvisHeroConstellationSection
            isMasterAdmin={isMasterAdmin}
            adminPreviewVisitor={adminPreviewVisitor}
            persona={persona}
            isConstellationFullscreen={isConstellationFullscreen}
            setIsConstellationFullscreen={setIsConstellationFullscreen}
            isConstellationCollapsed={isConstellationCollapsed}
            setIsConstellationCollapsed={setIsConstellationCollapsed}
            qaHiddenCount={qaHiddenCount}
            showQaBrands={showQaBrands}
            setShowQaBrands={setShowQaBrands}
            showAllEcosystemBrands={showAllEcosystemBrands}
            setShowAllEcosystemBrands={setShowAllEcosystemBrands}
            allBrandsList={allBrandsList}
            setAllBrandsList={setAllBrandsList}
            mergeBrandsDeduped={mergeBrandsDeduped}
            selectedBrandId={selectedBrandId}
            currentSelectedBrand={currentSelectedBrand}
            isGlobalMasterScope={isGlobalMasterScope}
            storeUser={storeUser}
            handleSelectBrand={handleSelectBrand}
            handleInspectObsidianNode={handleInspectObsidianNode}
            openRealAgentUnderCore={openRealAgentUnderCore}
            openRealStudioUnderCore={openRealStudioUnderCore}
            handleToggleListening={handleToggleListening}
            isListening={isListening}
            isPlayingVoice={isPlayingVoice}
            setIsPlayingVoice={setIsPlayingVoice}
            isThinking={isThinking}
            isThinkingRef={isThinkingRef}
            audioLevel={audioLevel}
            voicePhase={voicePhase}
            transcript={transcript}
            lastJarvisReply={lastJarvisReply}
            setLastJarvisReply={setLastJarvisReply}
            speakJarvisReply={speakJarvisReply}
            pendingGreetingPlay={pendingGreetingPlay}
            handlePlayPersonaGreeting={handlePlayPersonaGreeting}
            wakeWordEnabled={wakeWordEnabled}
            wakeArmed={wakeArmed}
            liveVoiceMode={liveVoiceMode}
            isLiveApiConnected={isLiveApiConnected}
            stopAllJarvisAudio={stopAllJarvisAudio}
            handleSendLiveCommand={handleSendLiveCommand}
            handleCancelThinking={handleCancelThinking}
            jarvisLoopTraces={jarvisLoopTraces}
            briefingPreview={briefingPreview}
            setBriefingPreview={setBriefingPreview}
            pendingBrandCreation={pendingBrandCreation}
            setPendingBrandCreation={setPendingBrandCreation}
            textCommandInput={textCommandInput}
            setTextCommandInput={setTextCommandInput}
            activeDeckTab={activeDeckTab}
            setActiveDeckTab={setActiveDeckTab}
            detectedVisitorBrand={detectedVisitorBrand}
          />

            {/* VISITOR INTELLIGENCE ONBOARDING (When Persona === 'visitor') */}
            {persona === 'visitor' ? (
              <div ref={visitorOnboardingRef} className="w-full flex justify-center">
              <VisitorIntelligenceOnboarding 
                isMasterAdmin={isMasterAdmin && !adminPreviewVisitor}
                initialBusinessName={detectedVisitorBrand.businessName}
                initialIndustry={detectedVisitorBrand.industry}
                initialPhone={detectedVisitorBrand.phone || brandingForm.phone || ''}
                initialHasExistingBusiness={detectedVisitorBrand.hasExistingBusiness}
                onSwitchToAdmin={isMasterAdmin ? () => { setAdminPreviewVisitor(false); setPersona('tito'); } : undefined}
                onBrandProvisioned={(createdBrand?: any) => bindProvisionedBrandState(createdBrand, { deferPersonaSwitch: true })}
                onComplete={(createdBrand?: any) => {
                  bindProvisionedBrandState(createdBrand, { deferPersonaSwitch: false });
                  scrollToWorkspace();
                }}
              />
              </div>
            ) : (
              <>
                <div ref={workspaceDeckRef} className="relative z-20 w-full flex flex-col gap-2 font-['Cairo'] text-right">
                  <JarvisWorkspaceNavBar
                    persona={persona}
                    setPersona={setPersona}
                    isMasterAdmin={isMasterAdmin}
                    adminPreviewVisitor={adminPreviewVisitor}
                    isGlobalMasterScope={isGlobalMasterScope}
                    currentSelectedBrand={currentSelectedBrand}
                    onNavigateTo={onNavigateTo}
                    activeDynamicWidget={activeDynamicWidget}
                    setActiveDynamicWidget={setActiveDynamicWidget}
                    handleSelectBrand={handleSelectBrand}
                    activeDeckTab={activeDeckTab}
                    setActiveDeckTab={setActiveDeckTab}
                    studioEmbed={studioEmbed}
                    setStudioEmbed={setStudioEmbed}
                    agentEmbed={agentEmbed}
                    setAgentEmbed={setAgentEmbed}
                    scrollToWorkspace={scrollToWorkspace}
                    setIsMatrixWallOpen={setIsMatrixWallOpen}
                    openRealStudioUnderCore={openRealStudioUnderCore}
                    openRealAgentUnderCore={openRealAgentUnderCore}
                    activeBrandLiveBookings={activeBrandLiveBookings}
                    activeBrandChannelsStatus={activeBrandChannelsStatus}
                  />

                  <JarvisEmbeddedLiveDocks
                    activeDeckTab={activeDeckTab}
                    setActiveDeckTab={setActiveDeckTab}
                    isMasterAdmin={isMasterAdmin}
                    adminPreviewVisitor={adminPreviewVisitor}
                    allBrandsList={allBrandsList}
                    setAllBrandsList={setAllBrandsList}
                    selectedBrandId={selectedBrandId}
                    storeUser={storeUser}
                    currentSelectedBrand={currentSelectedBrand}
                    activeBrandChannelsStatus={activeBrandChannelsStatus}
                    studioEmbed={studioEmbed}
                    setStudioEmbed={setStudioEmbed}
                    studioIframeRef={studioIframeRef}
                    openRealStudioUnderCore={openRealStudioUnderCore}
                    agentEmbed={agentEmbed}
                    setAgentEmbed={setAgentEmbed}
                    agentIframeRef={agentIframeRef}
                    openRealAgentUnderCore={openRealAgentUnderCore}
                    handleSelectBrand={handleSelectBrand}
                    stopAllJarvisAudio={stopAllJarvisAudio}
                    handleSendLiveCommand={handleSendLiveCommand}
                    handleStartTrialClick={handleStartTrialClick}
                    tradingDeskState={tradingDeskState}
                  />
                </div>

            {/* TAB 0B: UNIFIED 4-PILLAR BRAND COMMAND HUB OR SOVEREIGN GLOBAL SCOPE */}
            {activeDeckTab === 'brand_hub' && (
              <div className="relative z-20 w-full mt-1">
                {isGlobalMasterScope ? (
                  <div className="p-6 md:p-8 rounded-3xl bg-[#04091a]/95 border border-amber-400/35 text-right space-y-5 font-['Cairo'] shadow-[0_0_40px_rgba(245,158,11,0.12)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <div className="text-lg font-black text-white flex items-center gap-2">
                          <span>👑 مركز القيادة الشاملة — إمبراطورية T2OS</span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-200 border border-amber-400/35">
                            {allBrandsList.length} براند نشط
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          أنت الآن في وضع الماستر العام بدون التقيد ببراند معين — استعرض الخريطة الذهنية الكاملة، شاشات المراقبة Matrix Wall، غرفة التداول الحية، أو اضغط على أي براند للغوص داخل أدواته.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => { setActiveDeckTab('mind_map'); scrollToWorkspace(); }}
                          className="px-4 py-2 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 text-xs font-black cursor-pointer"
                        >
                          🧠 الخريطة الذهنية الكاملة
                        </button>
                        <button
                          type="button"
                          onClick={() => { setActiveDeckTab('trading_desk'); scrollToWorkspace(); }}
                          className="px-4 py-2 rounded-2xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 text-xs font-black cursor-pointer"
                        >
                          📈 غرفة التداول الحية
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsMatrixWallOpen(true)}
                          className="px-4 py-2 rounded-2xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/45 text-indigo-100 text-xs font-black cursor-pointer"
                        >
                          🖥️ Matrix Wall (ملء الشاشة)
                        </button>
                      </div>
                    </div>

                    {allBrandsList.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-black text-slate-300">الدخول السريع لأي براند:</div>
                        <div className="flex flex-wrap gap-2">
                          {allBrandsList.slice(0, 14).map((b: any) => (
                            <button
                              key={b.id || b.slug}
                              type="button"
                              onClick={() => {
                                handleSelectBrand(b.id || b.slug);
                                handleInspectObsidianNode(b.id || b.slug);
                                scrollToWorkspace();
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/45 text-xs font-bold text-slate-200 hover:text-white transition cursor-pointer"
                            >
                              {b.name || b.slug || b.id}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (currentSelectedBrand?.id || currentSelectedBrand?.slug || selectedBrandId) ? (
                <JarvisBrandCommandHub
                  key={currentSelectedBrand?.id || currentSelectedBrand?.slug || selectedBrandId}
                  brandId={currentSelectedBrand?.id || currentSelectedBrand?.slug || selectedBrandId}
                  activeBrandName={currentSelectedBrand?.name}
                  initialBrand={currentSelectedBrand}
                  isMasterAdmin={isMasterAdmin}
                  onBackToGrid={() => setActiveDeckTab('vault_crm')}
                  onBrandDeleted={(deletedId) => {
                    const delNorm = String(deletedId || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                    setAllBrandsList((prev) => {
                      const next = prev.filter((b: any) => {
                        const k1 = String(b?.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                        const k2 = String(b?.slug || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                        return k1 !== delNorm && k2 !== delNorm;
                      });
                      try {
                        localStorage.setItem('t2_session_brands_v1', JSON.stringify(next.slice(0, 12)));
                      } catch {}
                      const fallback = next[0];
                      setSelectedBrandId(fallback?.id || fallback?.slug || '');
                      return next;
                    });
                    if (!isMasterAdmin) {
                      try {
                        const raw = localStorage.getItem('t2_active_trial_brand');
                        if (raw) {
                          const parsed = JSON.parse(raw);
                          const pKey = String(parsed?.slug || parsed?.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
                          if (pKey === delNorm) localStorage.removeItem('t2_active_trial_brand');
                        }
                      } catch {}
                    }
                    toast.success('تم حذف البراند بنجاح وتحديث القائمة.');
                  }}
                  onOpenStudioCalendar={() => openRealStudioUnderCore('calendar')}
                  onOpenRealStudio={(bId, v) => openRealStudioUnderCore(v || 'calendar', bId)}
                  onOpenRealAgent={(bId, w) => openRealAgentUnderCore(w || 'crm', bId)}
                  onOpenAdLauncher={() => openRealStudioUnderCore('metaAds')}
                  onOpenWhatsAppModal={(bId) => handleOpenWhatsAppConnectModal(bId)}
                  onOpenMetaModal={(bId) => handleOpenMetaConnectModal(bId)}
                />
                ) : (
                  <div className="p-8 rounded-3xl bg-[#04091a]/95 border border-cyan-500/35 text-center space-y-4 font-['Cairo']">
                    <div className="text-lg font-black text-white">لا يوجد براند مرتبط بحسابك بعد</div>
                    <p className="text-xs text-white/65 max-w-md mx-auto">
                      حسابك مفعل الآن في فترة التجربة المجانية 7 أيام بدون أي رسوم — أسّس براندك الخاص لتجهيز متجرك ووكيل الواتساب واستوديو المحتوى في دقيقتين.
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

            {/* TAB 0C: AUTONOMOUS AGENCY DECK (1-MONTH CONTENT + UNIFIED CATALOG) */}
            {activeDeckTab === 'autonomous_agency' && (
              <JarvisAutonomousAgencyDeck
                currentSelectedBrand={currentSelectedBrand}
                autonomousAgencyData={autonomousAgencyData}
                isExecutingAutonomousAgency={isExecutingAutonomousAgency}
                isPublishingPost={isPublishingPost}
                onExecuteCycle={(bId) => handleExecuteAutonomousAgency(bId, false)}
                onPublishPost={handlePublishPost}
                onOpenCalendar={() => setActiveDeckTab('studio_calendar')}
                onOpenGraph={() => setActiveDeckTab('brand_hub')}
                onOpenCatalog={() => setIsCatalogModalOpen(true)}
              />
            )}

            {/* TAB 0D: CONTENT QA & VISION MONITOR (Lazy Modular Deck) */}
            {activeDeckTab === 'content_qa_monitor' && (
              <JarvisOperationsDecks
                activeDeckTab={activeDeckTab}
                currentSelectedBrand={currentSelectedBrand}
                allBrandsList={allBrandsList}
                realStats={realStats}
                qaMonitorData={qaMonitorData}
                loadQaMonitor={loadQaMonitor}
                handleRunVisionQaCycle={handleRunVisionQaCycle}
                isRunningQaCycle={isRunningQaCycle}
                setActiveDeckTab={setActiveDeckTab}
                handleApproveSchedule={handleApproveSchedule}
                isApprovingSchedule={isApprovingSchedule}
                setStudioEmbed={setStudioEmbed}
                openRealStudioUnderCore={openRealStudioUnderCore}
                selectedPost={selectedPost}
                handleOptimizeAdsLoop={handleOptimizeAdsLoop}
                isOptimizingAds={isOptimizingAds}
                adPerfData={adPerfData}
                adOptimizeResult={adOptimizeResult}
                setIsCrmModalOpen={setIsCrmModalOpen}
                setIsMetaReadinessOpen={setIsMetaReadinessOpen}
                handleSelectBrand={handleSelectBrand}
                playShadowVoice={playShadowVoice}
              />
            )}

            {/* TAB 1: TITO STUDIO 7-DAY CONTENT CALENDAR (Modular Component) */}
            {activeDeckTab === 'studio_calendar' && (
              <JarvisStudioCalendarDeck
                currentSelectedBrand={currentSelectedBrand}
                activeBrandStrategy={activeBrandStrategy}
                isBuildingStrategy={isBuildingStrategy}
                isGeneratingWeekPlan={isGeneratingWeekPlan}
                isApprovingSchedule={isApprovingSchedule}
                isPublishingPost={isPublishingPost}
                isGeneratingBriefing={isGeneratingBriefing}
                briefingPreview={briefingPreview}
                onDismissBriefingPreview={() => setBriefingPreview(null)}
                handleBuildStudioStrategy={handleBuildStudioStrategy}
                handleGenerateWeekPlan={handleGenerateWeekPlan}
                handleApproveSchedule={handleApproveSchedule}
                handlePublishPost={handlePublishPost}
                handleCreatePaymobCheckout={handleCreatePaymobCheckout}
                handleSendDailyBriefingNow={handleSendDailyBriefingNow}
                onOpenPostCard={(postItem) => {
                  setSelectedPost(postItem);
                  setActiveDeckTab('content_post_card');
                }}
              />
            )}

            {/* TAB 2: PUBLISHED CONTENT SHOWCASE CARD (Modular Component) */}
            {activeDeckTab === 'content_post_card' && (
              <div className="relative z-20 w-full flex justify-center mt-2">
                <JarvisContentPostCard
                  selectedPost={selectedPost}
                  currentSelectedBrand={currentSelectedBrand}
                  setSelectedPost={setSelectedPost}
                  handlePublishPost={handlePublishPost}
                  isPublishingPost={isPublishingPost}
                  handleApproveSchedule={handleApproveSchedule}
                  isApprovingSchedule={isApprovingSchedule}
                  handleLaunchAdForPost={handleLaunchAdForPost}
                  isLaunchingCampaign={isLaunchingCampaign}
                  onBackToCalendar={() => setActiveDeckTab('studio_calendar')}
                  onClose={() => setActiveDeckTab('brand_hub')}
                  onTransformResult={(widgetType, data) => setActiveDynamicWidget({ widgetType, data })}
                />
              </div>
            )}

            {/* TAB 3: T2 AI AGENT REAL BRIDGE (Modular Component) */}
            {activeDeckTab === 'agent_fleet' && (
              <JarvisAgentFleetDeck
                activeBrand={currentSelectedBrand}
                isWhatsAppConnected={Boolean(activeBrandChannelsStatus?.whatsapp ?? (currentSelectedBrand as any)?.whatsappConnected)}
                onOpenRealAgent={(win) => openRealAgentUnderCore(win)}
                onOpenFullAgent={async () => {
                  const bKey = String(currentSelectedBrand?.slug || currentSelectedBrand?.id || '');
                  if (!bKey) return;
                  try {
                    const headers = await getAdminAuthHeaders();
                    const res = await fetch(`/api/embed/signed-urls?brandId=${encodeURIComponent(bKey)}&window=crm`, { credentials: 'include', headers });
                    const d = await res.json().catch(() => null);
                    if (d?.ok && d?.agentFullUrl) {
                      window.open(d.agentFullUrl, '_blank', 'noopener,noreferrer');
                      return;
                    }
                  } catch {}
                  window.open(`https://agent.t2os.app/dashboard?brandId=${encodeURIComponent(bKey)}`, '_blank', 'noopener,noreferrer');
                }}
                botStates={botStates}
                setBotStates={setBotStates}
                realStats={realStats}
                setIsOnboardingOpen={setIsOnboardingOpen}
                setIsCrmModalOpen={setIsCrmModalOpen}
                setIsMetaReadinessOpen={setIsMetaReadinessOpen}
                handleSendLiveCommand={async (cmd: string) => {
                  await handleSendLiveCommand(cmd);
                }}
              />
            )}

            {/* TABS 4 & 5: ADS LAUNCHER, VAULT CRM & MICROSERVICES GATEWAY (Lazy Modular Deck) */}
            {(activeDeckTab === 'ad_launcher' || activeDeckTab === 'vault_crm' || activeDeckTab === 'microservices_gateway') && (
              <JarvisOperationsDecks
                activeDeckTab={activeDeckTab}
                currentSelectedBrand={currentSelectedBrand}
                allBrandsList={allBrandsList}
                realStats={realStats}
                qaMonitorData={qaMonitorData}
                loadQaMonitor={loadQaMonitor}
                handleRunVisionQaCycle={handleRunVisionQaCycle}
                isRunningQaCycle={isRunningQaCycle}
                setActiveDeckTab={setActiveDeckTab}
                handleApproveSchedule={handleApproveSchedule}
                isApprovingSchedule={isApprovingSchedule}
                setStudioEmbed={setStudioEmbed}
                openRealStudioUnderCore={openRealStudioUnderCore}
                selectedPost={selectedPost}
                handleOptimizeAdsLoop={handleOptimizeAdsLoop}
                isOptimizingAds={isOptimizingAds}
                adPerfData={adPerfData}
                adOptimizeResult={adOptimizeResult}
                setIsCrmModalOpen={setIsCrmModalOpen}
                setIsMetaReadinessOpen={setIsMetaReadinessOpen}
                handleSelectBrand={handleSelectBrand}
                playShadowVoice={playShadowVoice}
              />
            )}
              </>
            )}

        </div>

      </div>

      <JarvisModalsOverlayStack
        isExecutiveOpen={isExecutiveOpen}
        setIsExecutiveOpen={setIsExecutiveOpen}
        executiveRunning={executiveRunning}
        executiveUrl={executiveUrl}
        executiveScreenshot={executiveScreenshot}
        executiveLogs={executiveLogs}
        isClickingCursor={isClickingCursor}
        cursorPos={cursorPos}
        handleRunExecutiveBrowser={handleRunExecutiveBrowser}
        isCatalogModalOpen={isCatalogModalOpen}
        setIsCatalogModalOpen={setIsCatalogModalOpen}
        currentSelectedBrand={currentSelectedBrand}
        allBrandsList={allBrandsList}
        setAllBrandsList={setAllBrandsList}
        isOnboardingOpen={isOnboardingOpen}
        setIsOnboardingOpen={setIsOnboardingOpen}
        adkPresetName={adkPresetName}
        setAdkPresetName={setAdkPresetName}
        isMasterAdmin={isMasterAdmin}
        adminPreviewVisitor={adminPreviewVisitor}
        bindProvisionedBrandState={bindProvisionedBrandState}
        scrollToWorkspace={scrollToWorkspace}
        isAdkVentureOpen={isAdkVentureOpen}
        setIsAdkVentureOpen={setIsAdkVentureOpen}
        isCrmModalOpen={isCrmModalOpen}
        setIsCrmModalOpen={setIsCrmModalOpen}
        isMetaReadinessOpen={isMetaReadinessOpen}
        setIsMetaReadinessOpen={setIsMetaReadinessOpen}
        isWaConnectModalOpen={isWaConnectModalOpen}
        setIsWaConnectModalOpen={setIsWaConnectModalOpen}
        isMetaConnectModalOpen={isMetaConnectModalOpen}
        setIsMetaConnectModalOpen={setIsMetaConnectModalOpen}
        isBrandingModalOpen={isBrandingModalOpen}
        setIsBrandingModalOpen={setIsBrandingModalOpen}
        waPairingInfo={waPairingInfo}
        realStats={realStats}
        waPhoneInput={waPhoneInput}
        setWaPhoneInput={setWaPhoneInput}
        handleOpenWhatsAppConnectModal={handleOpenWhatsAppConnectModal}
        isConnectingChannel={isConnectingChannel}
        metaPageInput={metaPageInput}
        setMetaPageInput={setMetaPageInput}
        metaPageIdInput={metaPageIdInput}
        setMetaPageIdInput={setMetaPageIdInput}
        metaPageTokenInput={metaPageTokenInput}
        setMetaPageTokenInput={setMetaPageTokenInput}
        handleConfirmMetaConnect={handleConfirmMetaConnect}
        brandingForm={brandingForm}
        setBrandingForm={setBrandingForm}
        handleGenerateBrandingKit={handleGenerateBrandingKit}
        isGeneratingBranding={isGeneratingBranding}
        generatedBrandingKit={generatedBrandingKit}
        isBrandSuperWindowOpen={isBrandSuperWindowOpen}
        setIsBrandSuperWindowOpen={setIsBrandSuperWindowOpen}
        handleSelectBrand={handleSelectBrand}
        handleInspectObsidianNode={handleInspectObsidianNode}
        newServiceTitle={newServiceTitle}
        setNewServiceTitle={setNewServiceTitle}
        newServicePrice={newServicePrice}
        setNewServicePrice={setNewServicePrice}
        handleAddCatalogService={handleAddCatalogService}
        isSavingCatalog={isSavingCatalog}
        handlePublishPost={handlePublishPost}
        isPublishingPost={isPublishingPost}
        handleOpenMetaConnectModal={handleOpenMetaConnectModal}
        botPromptInput={botPromptInput}
        setBotPromptInput={setBotPromptInput}
        handleUpdateBotPrompt={handleUpdateBotPrompt}
        obsidianNodeMarkdown={obsidianNodeMarkdown}
        setObsidianNodeMarkdown={setObsidianNodeMarkdown}
        isEditingObsidianMd={isEditingObsidianMd}
        setIsEditingObsidianMd={setIsEditingObsidianMd}
        handleSaveObsidianMarkdown={handleSaveObsidianMarkdown}
        isSavingObsidianMd={isSavingObsidianMd}
        isMatrixWallOpen={isMatrixWallOpen}
        setIsMatrixWallOpen={setIsMatrixWallOpen}
        isLiveApiConnected={isLiveApiConnected}
      />

      </React.Suspense>
    </div>
  );
};
