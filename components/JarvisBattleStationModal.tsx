import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, ShieldCheck, Zap, Activity, Users, DollarSign, 
  Cpu, Sparkles, Volume2, VolumeX, ArrowRight, ExternalLink, 
  Smartphone, Globe, Building2, Car, ShoppingBag, Truck, HeartPulse, 
  CheckCircle, Play, Pause, RefreshCw, Layers, TrendingUp,
  Video, Share2, MessageSquare, Bot, FileText, Send, Radio, Maximize2, Minimize2,
  Mic, MicOff, MousePointer, Monitor, Terminal, CheckCircle2, ChevronRight, Compass,
  Search, Sliders, PhoneCall, Trash2, Key, Bell, Copy, Check, ChevronDown, Server,
  Calendar, CalendarDays, Clock, Megaphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { playShadowVoice, stopVoice, speakBrowserNaturalVoice, isShadowVoicePlaying } from '../services/speechService';
import { WakeWordEngine, playWakeChime } from '../services/wakeWordService';
const JarvisAutonomousAgencyDeck = React.lazy(() => import('./jarvis/JarvisAutonomousAgencyDeck').then(m => ({ default: m.JarvisAutonomousAgencyDeck })));
const ClientOnboardingModal = React.lazy(() => import('./chat/ClientOnboardingModal').then(m => ({ default: m.ClientOnboardingModal })));
const VisitorIntelligenceOnboarding = React.lazy(() => import('./chat/VisitorIntelligenceOnboarding').then(m => ({ default: m.VisitorIntelligenceOnboarding })));
import { LiveTelemetryNotifier } from './LiveTelemetryNotifier';
import { FluidLuminescentOrb } from './FluidLuminescentOrb';
const ObsidianHolographicConstellation = React.lazy(() =>
  import('./ObsidianHolographicConstellation').then((m) => ({
    default: m.ObsidianHolographicConstellation,
  }))
);
const SpaceCanvas = React.lazy(() => import('./SpaceCanvas'));
const JarvisGrowthRadarDeck = React.lazy(() => import('./jarvis/JarvisGrowthRadarDeck').then(m => ({ default: m.JarvisGrowthRadarDeck })));
const JarvisUnifiedCatalogModal = React.lazy(() => import('./jarvis/JarvisUnifiedCatalogModal').then(m => ({ default: m.JarvisUnifiedCatalogModal })));
import { JarvisMasterVoiceDock } from './jarvis/JarvisMasterVoiceDock';
import { JarvisContentPostCard } from './jarvis/JarvisContentPostCard';
const JarvisStudioCalendarDeck = React.lazy(() => import('./jarvis/JarvisStudioCalendarDeck').then(m => ({ default: m.JarvisStudioCalendarDeck })));
const JarvisAgentFleetDeck = React.lazy(() => import('./jarvis/JarvisAgentFleetDeck').then(m => ({ default: m.JarvisAgentFleetDeck })));
import { JarvisArcReactorCore, JarvisVoicePhase } from './jarvis/JarvisArcReactorCore';
const JarvisDynamicWidgetHUD = React.lazy(() => import('./jarvis/JarvisDynamicWidgetHUD').then(m => ({ default: m.JarvisDynamicWidgetHUD })));
const JarvisConnectionModals = React.lazy(() => import('./jarvis/JarvisConnectionModals').then(m => ({ default: m.JarvisConnectionModals })));
import { JarvisBrandCommandHub, resolveBrandWebUrl } from './jarvis/JarvisBrandCommandHub';
const AdkVentureArchitectModal = React.lazy(() => import('./jarvis/AdkVentureArchitectModal').then(m => ({ default: m.AdkVentureArchitectModal })));
import { jarvisVoiceSocket, VoiceSocketState } from '../services/jarvisVoiceSocketService';
import { normalizeArabicBrandText, normalizeIdKey, normalizePhoneKey } from '../services/brandCanonicalizer';
import { BRAND_VAULT } from '../services/brandVault';
import { shadowDB } from '../services/dbService';
import { useAppStore } from '../services/store';
import { isMasterAdminEmail, getAdminAuthHeaders } from '../services/adminIdentity';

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
    <span className="hidden sm:inline font-mono text-xs md:text-sm font-black text-cyan-300 tracking-wider">
      {clock}
    </span>
  );
});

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
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isAdkVentureOpen, setIsAdkVentureOpen] = useState(false);
  const [adkPresetName, setAdkPresetName] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isConstellationFullscreen, setIsConstellationFullscreen] = useState(false);
  const [isEzZelNavOpen, setIsEzZelNavOpen] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('t2_jarvis_ui_state_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.wakeWordOptIn === 'boolean') return parsed.wakeWordOptIn;
      }
    } catch {}
    return false;
  });
  const [wakeArmed, setWakeArmed] = useState(false);
  const wakeWordEnabledRef = useRef(wakeWordEnabled);
  const wakeArmedUntilRef = useRef<number>(0);
  const manualDirectListenRef = useRef<boolean>(false);
  useEffect(() => { wakeWordEnabledRef.current = wakeWordEnabled; }, [wakeWordEnabled]);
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

  // Two-Way Live Conversation State
  const [isListening, setIsListening] = useState(false);
  const [voiceSocketState, setVoiceSocketState] = useState<VoiceSocketState>('disconnected');
  const [lastJarvisReply, setLastJarvisReply] = useState<string>('');
  const [transcript, setTranscript] = useState(() => {
    try {
      return localStorage.getItem('ezzel_last_jarvis_transcript') || '';
    } catch {
      return '';
    }
  });
  const buildConciseSpokenSummary = useCallback((fullText: string): string => {
    const cleaned = String(fullText || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[*_`~#>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length <= 250) return cleaned;
    const sentences = cleaned.split(/(?<=[.!؟])\s+/).filter(Boolean);
    let summary = '';
    for (const s of sentences) {
      if ((summary + ' ' + s).trim().length > 240) break;
      summary = (summary ? `${summary} ` : '') + s;
      if (summary.length >= 130) break;
    }
    return summary || cleaned.slice(0, 235);
  }, []);
  useEffect(() => {
    if (transcript) {
      try { localStorage.setItem('ezzel_last_jarvis_transcript', transcript); } catch {}
    }
  }, [transcript]);
  const [voicePhase, setVoicePhase] = useState<JarvisVoicePhase>('idle');
  const voicePhaseRef = useRef<JarvisVoicePhase>('idle');
  const setVoicePhaseSync = useCallback((phase: JarvisVoicePhase) => {
    voicePhaseRef.current = phase;
    if (typeof window !== 'undefined') {
      (window as any).__T2_JARVIS_SPEAKING__ = phase === 'speaking' || phase === 'thinking';
    }
    setVoicePhase(phase);
  }, []);
  const micRestartTimerRef = useRef<any>(null);
  const startListeningLoopRef = useRef<(isManualTap?: boolean) => void>(() => {});
  const startGeminiLiveVoiceRef = useRef<() => Promise<boolean>>(async () => false);
  const liveVoiceModeRef = useRef<boolean>(true);
  const jarvisWakeEngineRef = useRef<WakeWordEngine | null>(null);
  const handleSendLiveCommandRef = useRef<(cmd: string) => void>(() => {});
  const clearMicRestartTimer = useCallback(() => {
    if (micRestartTimerRef.current) {
      clearTimeout(micRestartTimerRef.current);
      micRestartTimerRef.current = null;
    }
  }, []);
  const startWakeStandbySafely = useCallback(() => {
    if (
      !isOpenRef.current ||
      !wakeWordEnabledRef.current ||
      voicePhaseRef.current === 'thinking' ||
      voicePhaseRef.current === 'speaking' ||
      voicePhaseRef.current === 'listening' ||
      isPlayingVoiceRef.current ||
      isThinkingRef.current ||
      isShadowVoicePlaying()
    ) {
      return;
    }
    try {
      jarvisWakeEngineRef.current?.start();
      setVoicePhaseSync('standby_wake');
    } catch {}
  }, [setVoicePhaseSync]);

  const scheduleMicRestart = useCallback((delayMs: number, manualTap: boolean = false) => {
    clearMicRestartTimer();
    micRestartTimerRef.current = setTimeout(() => {
      micRestartTimerRef.current = null;
      if (
        !isOpenRef.current ||
        !autoLoopEnabledRef.current ||
        voicePhaseRef.current === 'thinking' ||
        voicePhaseRef.current === 'speaking' ||
        isPlayingVoiceRef.current ||
        isThinkingRef.current ||
        isShadowVoicePlaying()
      ) {
        return;
      }
      if (manualTap) {
        startListeningLoopRef.current(true);
      } else if (wakeWordEnabledRef.current) {
        startWakeStandbySafely();
      } else {
        startListeningLoopRef.current(true);
      }
    }, delayMs);
  }, [clearMicRestartTimer, startWakeStandbySafely]);

  useEffect(() => {
    if (!isOpen) return;
    const syncSpeaking = () => {
      if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) {
        setIsPlayingVoice(true);
        isPlayingVoiceRef.current = true;
        setVoicePhaseSync('speaking');
      }
    };
    syncSpeaking();
    const t = setInterval(() => {
      const directAudioPlaying = Boolean(activeAudioRef.current && !activeAudioRef.current.paused && !activeAudioRef.current.ended);
      if (typeof window !== 'undefined' && isPlayingVoiceRef.current && !isShadowVoicePlaying() && !directAudioPlaying && !window.speechSynthesis?.speaking) {
        if (Date.now() - speechStartedAtRef.current > 20000) {
          setIsPlayingVoice(false);
          isPlayingVoiceRef.current = false;
          if (voicePhaseRef.current === 'speaking') {
            setVoicePhaseSync('idle');
          }
        }
      }
    }, 800);
    return () => clearInterval(t);
  }, [isOpen, setVoicePhaseSync]);
  const transcriptRef = useRef<string>('');
  const streamTimerRef = useRef<any>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechStartedAtRef = useRef<number>(0);
  const lastJarvisSpokenTextRef = useRef<string>('');
  const lastSpeechEndedAtRef = useRef<number>(0);
  const speechSeqRef = useRef<number>(0);
  const silenceTimerRef = useRef<any>(null);
  const speechTimeoutRef = useRef<any>(null);
  const accumulatedFinalRef = useRef<string>('');

  const stopListeningForSpeech = useCallback(() => {
    clearMicRestartTimer();
    try { jarvisWakeEngineRef.current?.stop(); } catch {}
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
    if (voicePhaseRef.current === 'listening' || voicePhaseRef.current === 'standby_wake') {
      setVoicePhaseSync('idle');
    }
  }, [clearMicRestartTimer, setVoicePhaseSync]);

  useEffect(() => {
    if (!isOpen) {
      try { jarvisWakeEngineRef.current?.stop(); } catch {}
      return;
    }
    jarvisWakeEngineRef.current = new WakeWordEngine((heardText?: string) => {
      if (
        !isOpenRef.current ||
        voicePhaseRef.current === 'thinking' ||
        voicePhaseRef.current === 'speaking' ||
        isThinkingRef.current ||
        isPlayingVoiceRef.current ||
        isShadowVoicePlaying()
      ) {
        return;
      }
      playWakeChime('wake');
      autoLoopEnabledRef.current = true;
      const raw = String(heardText || '').trim();
      const lower = raw.toLowerCase();
      const wakePrefixes = ['يا جارفيس', 'يا جارفس', 'يا جارفز', 'جارفيس', 'جارفس', 'جارفز', 'يا ظل', 'الظل', 'يا ضل', 'يا زل', 'يا شادو', 'يا تيتو', 'jarvis', 'shadow', 'tito'];
      let remainder = raw;
      for (const wp of wakePrefixes) {
        const idx = lower.indexOf(wp);
        if (idx >= 0) {
          remainder = raw.slice(idx + wp.length).replace(/^[،,:!؟\s]+/, '').trim();
          break;
        }
      }
      if (liveVoiceModeRef.current) {
        const trailing = remainder.length >= 4 && !/^(نعم|ايه|أيوة|ايوه|الو|ألو)$/.test(remainder) ? remainder : '';
        if (trailing) setTranscript(trailing);
        void startGeminiLiveVoiceRef.current().then((connected) => {
          if (connected) {
            if (trailing) jarvisVoiceSocket.sendTextMessage(trailing);
            return;
          }
          if (trailing) {
            clearMicRestartTimer();
            setVoicePhaseSync('thinking');
            isThinkingRef.current = true;
            setIsThinking(true);
            handleSendLiveCommandRef.current(trailing);
          } else {
            setTimeout(() => startListeningLoopRef.current(true), 120);
          }
        });
        return;
      }
      if (remainder.length >= 4 && !/^(نعم|ايه|أيوة|ايوه|الو|ألو)$/.test(remainder)) {
        clearMicRestartTimer();
        setVoicePhaseSync('thinking');
        isThinkingRef.current = true;
        setIsThinking(true);
        setTranscript(remainder);
        handleSendLiveCommandRef.current(remainder);
      } else {
        setTimeout(() => startListeningLoopRef.current(true), 120);
      }
    });
    return () => {
      try { jarvisWakeEngineRef.current?.stop(); } catch {}
      jarvisWakeEngineRef.current = null;
      if (typeof window !== 'undefined') {
        (window as any).__T2_JARVIS_SPEAKING__ = false;
      }
    };
  }, [isOpen, clearMicRestartTimer, setVoicePhaseSync]);

  const stopAllJarvisAudio = useCallback(() => {
    clearMicRestartTimer();
    speechSeqRef.current += 1;
    if (typeof window !== 'undefined') {
      (window as any).__T2_JARVIS_SPEAKING__ = false;
    }
    if (speechTimeoutRef.current) {
      clearTimeout(speechTimeoutRef.current);
      speechTimeoutRef.current = null;
    }
    try { stopVoice(); } catch {}
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {}
      activeAudioRef.current = null;
    }
    setIsPlayingVoice(false);
    isPlayingVoiceRef.current = false;
    if (voicePhaseRef.current === 'speaking') {
      setVoicePhaseSync('idle');
    }
  }, [clearMicRestartTimer, setVoicePhaseSync]);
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

  const streamTranscriptWords = useCallback((fullText: string) => {
    if (streamTimerRef.current) clearInterval(streamTimerRef.current);
    const words = String(fullText || '').split(/\s+/).filter(Boolean);
    if (words.length <= 4) {
      setTranscript(fullText);
      return;
    }
    let idx = 3;
    setTranscript(words.slice(0, idx).join(' '));
    streamTimerRef.current = setInterval(() => {
      idx += 3;
      if (idx >= words.length) {
        setTranscript(fullText);
        clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
      } else {
        setTranscript(words.slice(0, idx).join(' '));
      }
    }, 55);
  }, []);
  const [isThinking, setIsThinking] = useState(false);
  const [liveVoiceMode, setLiveVoiceMode] = useState<boolean>(true);
  useEffect(() => {
    liveVoiceModeRef.current = liveVoiceMode;
  }, [liveVoiceMode]);
  const [isLiveApiConnected, setIsLiveApiConnected] = useState<boolean>(false);
  const liveOutputBufferRef = useRef<string>('');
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
  const recognitionRef = useRef<any>(null);
  const autoLoopEnabledRef = useRef<boolean>(false);
  const isOpenRef = useRef<boolean>(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
    if (!isOpen) {
      autoLoopEnabledRef.current = false;
      autoGreetedKeyRef.current = '';
      stopListeningForSpeech();
      stopAllJarvisAudio();
      setVoicePhaseSync('idle');
    }
  }, [isOpen, stopListeningForSpeech, stopAllJarvisAudio, setVoicePhaseSync]);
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

  // Active Command Deck Tab: 'studio_calendar' | 'content_post_card' | 'content_qa_monitor' | 'agent_fleet' | 'ad_launcher' | 'vault_crm' | 'microservices_gateway' | 'agency_overview' | 'brand_hub' | 'catalog'
  const [activeDeckTab, setActiveDeckTab] = useState<'autonomous_agency' | 'studio_calendar' | 'content_post_card' | 'content_qa_monitor' | 'agent_fleet' | 'ad_launcher' | 'vault_crm' | 'microservices_gateway' | 'agency_overview' | 'brand_hub' | 'catalog'>(() => {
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
          return p.activeDeckTab;
        }
      }
    } catch {}
    return 'brand_hub';
  });
  const [qaMonitorData, setQaMonitorData] = useState<{ loading: boolean; items: any[]; avgScore: number; passCount: number; publishedCount: number; scheduledCount: number; draftCount: number }>({ loading: false, items: [], avgScore: 0, passCount: 0, publishedCount: 0, scheduledCount: 0, draftCount: 0 });
  const [showAllEcosystemBrands, setShowAllEcosystemBrands] = useState<boolean>(true);
  const [isStartingGoogleTrial, setIsStartingGoogleTrial] = useState<boolean>(false);
  const workspaceDeckRef = useRef<HTMLDivElement>(null);
  const jarvisAbortRef = useRef<AbortController | null>(null);
  const scrollToWorkspace = useCallback(() => {
    setTimeout(() => {
      workspaceDeckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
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
        if (isConstellationFullscreen) setIsConstellationFullscreen(false);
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
  }, [isConstellationFullscreen, isWaConnectModalOpen, isMetaConnectModalOpen, isBrandingModalOpen, isCrmModalOpen, isMetaReadinessOpen, isBrandSuperWindowOpen, studioEmbed?.open, agentEmbed?.open, activeDeckTab, isMasterAdmin, adminPreviewVisitor, onClose]);

  // Selected Brand for Active Deep Interaction across all 3 Apps
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('t2_jarvis_ui_state_v1');
      if (raw) {
        const p = JSON.parse(raw);
        if (
          p?.selectedBrandId &&
          (p?.ownerEmail || 'visitor') === ownerScopeKey &&
          Date.now() - (p.updatedAt || 0) < 24 * 60 * 60 * 1000
        ) {
          return String(p.selectedBrandId);
        }
      }
    } catch {}
    return '';
  });

  useEffect(() => {
    if (!isOpen || !selectedBrandId || persona === 'visitor' || adminPreviewVisitor) return;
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
    if (!isOpen || !selectedBrandId) return;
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
  const [selectedPost, setSelectedPost] = useState<any>(null);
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

  // Explicit Mic Permission Handler (Fixed Chrome security gesture requirement)
  const handleExplicitMicRequest = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasMicPermission(true);
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume();
      }
      stream.getTracks().forEach(t => t.stop());
      // Silent button activation
    } catch (e: any) {
      console.warn("Explicit mic request error:", e);
      toast.error("يرجى الضغط على علامة القفل بجوار رابط الموقع في المتصفح واختيار (Allow) للميكروفون.");
    }
  };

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
  const [hasMicPermission, setHasMicPermission] = useState(false);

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

  // Listen to audio level for pulsing reactor HUD
  useEffect(() => {
    const handleAudioLevel = (e: any) => {
      setAudioLevel(e.detail?.level || 0);
    };
    const handleVoiceEnd = () => {
      setIsPlayingVoice(false);
      setAudioLevel(0);
    };

    window.addEventListener('shadow_audio_level', handleAudioLevel);
    window.addEventListener('shadow_voice_ended', handleVoiceEnd);
    return () => {
      window.removeEventListener('shadow_audio_level', handleAudioLevel);
      window.removeEventListener('shadow_voice_ended', handleVoiceEnd);
    };
  }, []);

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
    if (adminPreviewVisitor && activeDeckTab !== 'brand_hub' && activeDeckTab !== 'catalog') {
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

  const selectedBrand = selectedBrandId ? (allBrandsList.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) || null) : null;
  const currentSelectedBrand = selectedBrand || allBrandsList[0] || null;

  const handleSelectBrand = (brandId: string) => {
    setSelectedBrandId(brandId);
    const b = allBrandsList.find(x => x.id === brandId || x.slug === brandId);
    if (b) {
      if (b.weekContentPlan?.[0]) {
        setSelectedPost({
          ...b.weekContentPlan[0],
          brandId: b.id,
          brandName: b.name,
          platform: 'Instagram & Facebook (Meta Graph)',
          status: 'PUBLISHED'
        });
      }
      // Silent button activation
    }
  };

  const openRealStudioUnderCore = async (view: string = 'calendar', explicitBrandId?: string) => {
    const targetObj =
      (explicitBrandId && allBrandsList.find((x: any) => x.id === explicitBrandId || x.slug === explicitBrandId)) ||
      currentSelectedBrand;
    const rawBrandKey = String(explicitBrandId || targetObj?.slug || targetObj?.id || '');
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
    const targetObj =
      (explicitBrandId && allBrandsList.find((x: any) => x.id === explicitBrandId || x.slug === explicitBrandId)) ||
      currentSelectedBrand;
    const bKey = String(explicitBrandId || targetObj?.slug || targetObj?.id || '');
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

  const isMobile = typeof window !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || ''));
  const isContinuousLiveRef = useRef<boolean>(false);
  const isPlayingVoiceRef = useRef<boolean>(false);
  const isThinkingRef = useRef<boolean>(false);

  const dedupeAndroidSpeechResults = (results: any): { finals: string; interim: string } => {
    const finalSegments: string[] = [];
    let latestInterim = '';
    for (let i = 0; i < (results?.length || 0); i++) {
      const r = results[i];
      const chunk = String(r?.[0]?.transcript || '').trim();
      if (!chunk) continue;
      if (r.isFinal) {
        const prev = finalSegments[finalSegments.length - 1];
        if (prev && chunk.startsWith(prev)) {
          finalSegments[finalSegments.length - 1] = chunk;
        } else if (!prev || (!prev.endsWith(chunk) && prev !== chunk)) {
          finalSegments.push(chunk);
        }
      } else {
        latestInterim = chunk;
      }
    }
    return { finals: finalSegments.join(' ').trim(), interim: latestInterim.trim() };
  };

  const extractWakeWordCommand = (rawText: string): { matched: boolean; command: string } => {
    const txt = String(rawText || '').trim();
    const wakeRegex =
      /(?:^|[\s،,.!؟])(?:و)?(?:يا\s*)?(?:جارفيس|جارفز|جارفس|جارف|جرفس|جرفيس|جرفز|جارڤيس|جارڤس|جرڤس|جافيس|يارفس|قارفس|كارفس|جورج|جرجس|تشارلز|دارفس|جارس|سرفس|الظل|ظل|ظلي|الضل|ضل|زل|الزل|تيتو|jarvis|garvis|shadow)(?:[\s،,:!؟]+|$)/i;
    const m = txt.match(wakeRegex);
    if (!m || m.index === undefined) return { matched: false, command: txt };
    const afterWake = txt.slice(m.index + m[0].length).replace(/^[،,:!؟\s]+/, '').trim();
    return { matched: true, command: afterWake };
  };

  const isLikelySpeakerEcho = (spokenText: string): boolean => {
    if (manualDirectListenRef.current) return false;
    if (Date.now() - lastSpeechEndedAtRef.current > 2000) return false;
    const reference = String(lastJarvisSpokenTextRef.current || '').trim();
    if (!reference) return false;
    const normWords = (s: string) =>
      s.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).map((w) => w.trim()).filter((w) => w.length >= 2);
    const spokenWords = normWords(spokenText);
    const refSet = new Set(normWords(reference));
    if (spokenWords.length < 4 || refSet.size === 0) return false;
    let overlap = 0;
    for (const w of spokenWords) {
      if (refSet.has(w)) overlap++;
    }
    return overlap / spokenWords.length >= 0.80;
  };

  const startListeningLoop = (isManualTap: boolean = false) => {
    // Hard Half-Duplex Seal: NEVER open microphone while thinking, synthesizing TTS, or speaking
    if (
      voicePhaseRef.current === 'thinking' ||
      voicePhaseRef.current === 'speaking' ||
      isPlayingVoiceRef.current ||
      isThinkingRef.current ||
      isShadowVoicePlaying()
    ) {
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('المتصفح لا يدعم الميكروفون المباشر، استخدم Google Chrome أو Microsoft Edge');
      return;
    }

    try {
      stopListeningForSpeech();
      accumulatedFinalRef.current = '';
      transcriptRef.current = '';
      if (isManualTap) {
        manualDirectListenRef.current = true;
        wakeArmedUntilRef.current = Date.now() + 25000;
        setWakeArmed(true);
      }

      const recognition = new SpeechRec();
      recognition.lang = 'ar-EG';
      recognition.continuous = !isMobile;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let hasCommitted = false;
      const commitSpokenCommand = () => {
        if (hasCommitted) return;
        hasCommitted = true;
        clearMicRestartTimer();
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        const finalRecorded = (accumulatedFinalRef.current || transcriptRef.current || '').trim();
        const wasManualTap = manualDirectListenRef.current;
        manualDirectListenRef.current = false;
        accumulatedFinalRef.current = '';
        transcriptRef.current = '';
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.stop();
        } catch {}
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        setIsListening(false);
        if (finalRecorded && !finalRecorded.includes('اتفضل اتكلم') && !finalRecorded.includes('قل «يا جارفس»') && !finalRecorded.includes('سامعك مباشرة') && finalRecorded.length > 1) {
          if (!wasManualTap && isLikelySpeakerEcho(finalRecorded)) {
            setVoicePhaseSync('idle');
            if (isOpenRef.current && autoLoopEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current) {
              scheduleMicRestart(500, false);
            }
            return;
          }

          const { matched, command } = extractWakeWordCommand(finalRecorded);
          const isWindowArmed = wasManualTap || Date.now() < wakeArmedUntilRef.current;

          if (wakeWordEnabledRef.current && !matched && !isWindowArmed) {
            setVoicePhaseSync('idle');
            setTranscript(`👂 سمعت: "${finalRecorded.slice(0, 34)}" — قل «يا جارفس» أو «يا ظل» أو اضغط النواة`);
            if (isOpenRef.current && autoLoopEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current) {
              scheduleMicRestart(350, false);
            }
            return;
          }

          if (matched && !command) {
            wakeArmedUntilRef.current = Date.now() + 18000;
            setWakeArmed(true);
            setVoicePhaseSync('listening');
            setTranscript('🟢 نعم، سامعك الآن — قل طلبك...');
            if (isOpenRef.current && autoLoopEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current) {
              scheduleMicRestart(250, true);
            }
            return;
          }

          wakeArmedUntilRef.current = 0;
          setWakeArmed(false);
          const cleanCmd = matched ? command : finalRecorded;
          // Seal immediately into 'thinking' BEFORE dispatching command so zero timers can reopen mic
          clearMicRestartTimer();
          setVoicePhaseSync('thinking');
          isThinkingRef.current = true;
          setIsThinking(true);
          stopListeningForSpeech();
          handleSendLiveCommand(cleanCmd);
          return;
        } else {
          setVoicePhaseSync('idle');
          if (isOpenRef.current && autoLoopEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current) {
            scheduleMicRestart(450, false);
          }
        }
      };

      recognition.onstart = () => {
        // Double-check seal in case thinking/speaking started while STT was booting
        if (
          voicePhaseRef.current === 'thinking' ||
          voicePhaseRef.current === 'speaking' ||
          isPlayingVoiceRef.current ||
          isThinkingRef.current ||
          isShadowVoicePlaying()
        ) {
          try { recognition.abort(); } catch {}
          setIsListening(false);
          return;
        }
        try { jarvisWakeEngineRef.current?.stop(); } catch {}
        setIsListening(true);
        setHasMicPermission(true);
        setWakeArmed(true);
        setVoicePhaseSync('listening');
        setTranscript('🎙️ سامعك الآن — اتكلم براحتك...');
      };

      recognition.onresult = (event: any) => {
        if (
          voicePhaseRef.current === 'thinking' ||
          voicePhaseRef.current === 'speaking' ||
          isPlayingVoiceRef.current ||
          isThinkingRef.current ||
          isShadowVoicePlaying() ||
          (!manualDirectListenRef.current && Date.now() - lastSpeechEndedAtRef.current < (isMobile ? 950 : 750))
        ) {
          return;
        }
        const { finals, interim } = dedupeAndroidSpeechResults(event.results);
        if (finals) accumulatedFinalRef.current = finals;
        const combined = interim && !finals.endsWith(interim)
          ? [accumulatedFinalRef.current, interim].filter(Boolean).join(' ').trim()
          : (accumulatedFinalRef.current || interim);
        transcriptRef.current = combined;
        if (combined && combined.length >= 2) {
          setTranscript(combined);
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => {
            playWakeChime('done');
            commitSpokenCommand();
          }, isMobile ? 2100 : 1900);
        }
      };

      recognition.onerror = (err: any) => {
        const code = String(err?.error || '');
        console.warn('[Speech Recognition Error]:', code || err);
        setIsListening(false);
        manualDirectListenRef.current = false;
        setWakeArmed(false);
        setVoicePhaseSync('idle');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          autoLoopEnabledRef.current = false;
          setHasMicPermission(false);
          toast.error('يرجى السماح بالوصول للميكروفون من إعدادات المتصفح');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        const pending = (accumulatedFinalRef.current || transcriptRef.current || '').trim();
        if (!hasCommitted && pending && !pending.includes('سامعك الآن') && !pending.includes('قل «يا جارفس»') && pending.length > 1) {
          commitSpokenCommand();
        } else if (!hasCommitted) {
          // One-shot command recording ended with no speech -> return silently to wake standby (if enabled) or idle
          setWakeArmed(false);
          setVoicePhaseSync('idle');
          if (isOpenRef.current && wakeWordEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current && !isShadowVoicePlaying()) {
            setTimeout(() => startWakeStandbySafely(), 400);
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch (e: any) {
      console.error('[Speech Recognition Start Error]:', e);
      setIsListening(false);
      manualDirectListenRef.current = false;
      if (voicePhaseRef.current === 'listening' || voicePhaseRef.current === 'standby_wake') {
        setVoicePhaseSync('idle');
      }
    }
  };
  startListeningLoopRef.current = startListeningLoop;

  const speakJarvisReply = useCallback((replyText: string, audioBase64?: string, forceFullSpeech: boolean = true, skipAutoListen: boolean = false) => {
    clearMicRestartTimer();
    stopListeningForSpeech();
    stopAllJarvisAudio();
    if (typeof window !== 'undefined') {
      (window as any).__T2_JARVIS_SPEAKING__ = true;
    }
    setPendingGreetingPlay(false);
    const activeSeq = speechSeqRef.current;
    speechStartedAtRef.current = Date.now();
    const spokenText = (!audioBase64 && !forceFullSpeech) ? buildConciseSpokenSummary(replyText) : String(replyText || '').slice(0, 950);
    lastJarvisSpokenTextRef.current = spokenText;
    setVoicePhaseSync('speaking');
    setIsPlayingVoice(true);
    isPlayingVoiceRef.current = true;

    let finished = false;
    const onSpeechEnd = () => {
      if (finished) return;
      finished = true;
      lastSpeechEndedAtRef.current = Date.now();
      if (speechTimeoutRef.current) {
        clearTimeout(speechTimeoutRef.current);
        speechTimeoutRef.current = null;
      }
      if (speechSeqRef.current !== activeSeq) return;
      if (typeof window !== 'undefined') {
        (window as any).__T2_JARVIS_SPEAKING__ = false;
      }
      setIsPlayingVoice(false);
      isPlayingVoiceRef.current = false;
      setVoicePhaseSync('idle');
      if (!skipAutoListen && isOpenRef.current && wakeWordEnabledRef.current) {
        // Silently re-arm background WakeWordEngine ("يا ظل / يا جارفس") ONLY after speech fully ends + audio hardware cooldown
        setTimeout(() => {
          if (wakeWordEnabledRef.current) {
            startWakeStandbySafely();
          }
        }, isMobile ? 1600 : 1400);
      }
    };

    // Smart watchdog: waits patiently during Gemini TTS synthesis (isSynthesizingShadowVoice) AND audio playback (up to 95s ceiling)
    const scheduleWatchdog = () => {
      speechTimeoutRef.current = setTimeout(() => {
        if (finished || speechSeqRef.current !== activeSeq) return;
        const directPlaying = Boolean(activeAudioRef.current && !activeAudioRef.current.paused && !activeAudioRef.current.ended);
        if ((isShadowVoicePlaying() || directPlaying) && (Date.now() - speechStartedAtRef.current < 95000)) {
          scheduleWatchdog();
          return;
        }
        onSpeechEnd();
      }, 4000);
    };
    scheduleWatchdog();

    // Yield 180ms after releasing SpeechRecognition so browser/OS releases mic audio session before speaker output
    setTimeout(() => {
      if (speechSeqRef.current !== activeSeq || !isOpenRef.current) return;
      if (audioBase64) {
        const mime = audioBase64.startsWith('UklGR') ? 'audio/wav' : 'audio/mp3';
        const audio = new Audio(`data:${mime};base64,${audioBase64}`);
        activeAudioRef.current = audio;
        audio.onended = () => {
          if (activeAudioRef.current === audio) activeAudioRef.current = null;
          onSpeechEnd();
        };
        audio.onerror = () => {
          if (activeAudioRef.current === audio) activeAudioRef.current = null;
          if (speechSeqRef.current === activeSeq) playShadowVoice(spokenText, 'male', undefined, onSpeechEnd);
        };
        audio.play().catch(() => {
          if (activeAudioRef.current === audio) activeAudioRef.current = null;
          if (speechSeqRef.current === activeSeq) playShadowVoice(spokenText, 'male', undefined, onSpeechEnd);
        });
      } else {
        playShadowVoice(spokenText, 'male', undefined, onSpeechEnd);
      }
    }, 180);
  }, [clearMicRestartTimer, stopListeningForSpeech, stopAllJarvisAudio, buildConciseSpokenSummary, setVoicePhaseSync, startWakeStandbySafely, isMobile]);

  const handlePlayPersonaGreeting = async (
    targetPersona?: 'visitor' | 'trial' | 'client' | 'tito',
    opts?: { skipAutoListen?: boolean; brandNameOverride?: string }
  ) => {
    const activeP = targetPersona || persona;
    clearMicRestartTimer();
    stopListeningForSpeech();
    stopAllJarvisAudio();
    setPendingGreetingPlay(false);
    setVoicePhaseSync('speaking');
    setIsPlayingVoice(true);
    isPlayingVoiceRef.current = true;

    const tbScoped = readScopedTrialBrand();
    const savedTrialName = tbScoped?.name || '';
    let savedJourney: any = null;
    try {
      const raw = !storeUserEmail ? localStorage.getItem('ezzel_visitor_journey_v1') : null;
      if (raw) savedJourney = JSON.parse(raw);
    } catch {}
    const activeBrandName =
      opts?.brandNameOverride ||
      savedTrialName ||
      savedJourney?.generatedBrand?.name ||
      allBrandsList.find((b) => b.id === selectedBrandId || b.slug === selectedBrandId)?.name ||
      allBrandsList[0]?.name ||
      '';

    let text = '';
    if (activeP === 'tito') {
      text = 'أهلاً يا تيتو، تحب نعمل إيه؟';
    } else if ((activeP === 'trial' || activeP === 'client') && activeBrandName) {
      text = visitorName
        ? `أهلاً يا ${visitorName}، براند ${activeBrandName} جاهز معاك — تحب نعمل إيه؟`
        : `أهلاً بيك في ${activeBrandName}، تحب نعمل إيه النهاردة؟`;
    } else if (activeP === 'trial' || activeP === 'client') {
      text = visitorName
        ? `أهلاً يا ${visitorName} في منظومة T2OS، جاهزين نبدأ معاك — تحب نعمل إيه؟`
        : 'أهلاً بيك في منظومة T2OS، جاهزين نبدأ معاك — تحب نعمل إيه؟';
    } else if (savedJourney?.generatedBrand?.name) {
      text = `أهلاً يا ${savedJourney.generatedBrand.name}، تحب نعمل إيه؟`;
    } else {
      text = visitorName
        ? `أهلاً يا ${visitorName} في منظومة T2OS من تيتو ديجيتال! أنا جارفس مديرك التنفيذي، ومعانا 3 إدارات متكاملة: التقنية (T2 Tech)، التسويق (T2 Studio)، والمبيعات (T2 Sales). تحب نبدأ بفكرة جديدة ولا نطوّر بيزنسك الحالي؟`
        : 'أهلاً بيك في منظومة T2OS من تيتو ديجيتال! أنا جارفس مديرك التنفيذي، ومعانا 3 إدارات متكاملة بتشتغل ليك 24/7: إدارة التقنية (T2 Tech)، إدارة التسويق (T2 Studio)، وإدارة المبيعات (T2 Sales). تحب نبدأ بفكرة جديدة ولا نطوّر بيزنسك الحالي؟';
    }

    setTranscript(text);
    setLastJarvisReply(text);
    streamTranscriptWords(text);
    setConversationHistory(prev => (prev.length === 0 ? [{ role: 'model', text }] : prev));
    speakJarvisReply(text, undefined, true, opts?.skipAutoListen ?? false);
  };

  // Real Bidirectional Gemini 3.8 Live Voice Connector (with non-blocking Tool Calling & Fallback)
  const startGeminiLiveVoice = async (): Promise<boolean> => {
    clearMicRestartTimer();
    stopListeningForSpeech();
    stopAllJarvisAudio();
    liveOutputBufferRef.current = '';
    setVoicePhaseSync('thinking');

    let authHeaders: Record<string, string> = {};
    try {
      authHeaders = await getAdminAuthHeaders();
    } catch {}

    jarvisVoiceSocket.setCallbacks({
      onStateChange: (st: VoiceSocketState) => {
        if (st === 'connecting') {
          setVoicePhaseSync('thinking');
          setIsLiveApiConnected(false);
        } else if (st === 'connected' || st === 'listening') {
          setIsLiveApiConnected(true);
          setIsPlayingVoice(false);
          isPlayingVoiceRef.current = false;
          setIsListening(true);
          setVoicePhaseSync('listening');
        } else if (st === 'speaking') {
          setIsLiveApiConnected(true);
          setIsListening(false);
          setIsPlayingVoice(true);
          isPlayingVoiceRef.current = true;
          setVoicePhaseSync('speaking');
        } else {
          setIsLiveApiConnected(false);
          setIsListening(false);
          setIsPlayingVoice(false);
          isPlayingVoiceRef.current = false;
          setVoicePhaseSync('idle');
        }
      },
      onVolumeChange: (rms: number) => {
        setAudioLevel(rms);
      },
      onInputTranscript: (txt: string) => {
        const clean = String(txt || '').trim();
        if (clean) {
          setTranscript(clean);
          liveOutputBufferRef.current = '';
        }
      },
      onOutputTranscript: (chunk: string) => {
        const clean = String(chunk || '');
        if (!clean) return;
        liveOutputBufferRef.current = `${liveOutputBufferRef.current}${clean}`.trimStart();
        setLastJarvisReply(liveOutputBufferRef.current);
      },
      onTurnComplete: () => {
        setIsPlayingVoice(false);
        isPlayingVoiceRef.current = false;
        setVoicePhaseSync('listening');
      },
      onToolCall: (toolCall: any) => {
        const calls = Array.isArray(toolCall?.functionCalls) ? toolCall.functionCalls : [];
        if (calls.length === 0) return;
        const responses = calls.map((call: any) => {
          const name = String(call?.name || '');
          const args = call?.args || {};
          if (name === 'open_t2os_workspace') {
            const tab = String(args.tab || 'brand_hub');
            if (tab === 'studio') {
              void openRealStudioUnderCore('calendar');
            } else if (tab === 'meta_ads') {
              void openRealStudioUnderCore('metaAds');
            } else if (tab === 'sales') {
              void openRealAgentUnderCore('crm');
            } else if (tab === 'catalog') {
              setStudioEmbed((prev) => (prev ? { ...prev, open: false } : null));
              setAgentEmbed((prev) => (prev ? { ...prev, open: false } : null));
              setActiveDeckTab('catalog');
              scrollToWorkspace();
            } else if (tab === 'pricing') {
              window.location.href = '/pricing';
            } else {
              setStudioEmbed((prev) => (prev ? { ...prev, open: false } : null));
              setAgentEmbed((prev) => (prev ? { ...prev, open: false } : null));
              setActiveDeckTab('brand_hub');
              scrollToWorkspace();
            }
            return { id: call.id, name, response: { ok: true, openedTab: tab } };
          }
          if (name === 'execute_jarvis_action') {
            const cmd = String(args.command || '').trim();
            if (cmd) handleSendLiveCommandRef.current?.(cmd);
            return { id: call.id, name, response: { ok: true, dispatched: Boolean(cmd) } };
          }
          return { id: call.id, name, response: { ok: false, error: 'Unknown tool' } };
        });
        jarvisVoiceSocket.sendToolResponse(responses);
      },
      onError: (errMsg: string) => {
        setIsLiveApiConnected(false);
        if (errMsg) toast.info(errMsg);
      },
      onIdleTimeout: () => {
        setIsLiveApiConnected(false);
        setIsListening(false);
        setIsPlayingVoice(false);
        isPlayingVoiceRef.current = false;
        if (isOpenRef.current && wakeWordEnabledRef.current) {
          setTimeout(() => startWakeStandbySafely(), 250);
        } else {
          setVoicePhaseSync('idle');
        }
      },
    });

    const ok = await jarvisVoiceSocket.connect({
      userName: visitorName || (persona === 'tito' ? 'ماستر تيتو' : 'شريك T2OS'),
      voicePreference: 'male',
      brandId: String(currentSelectedBrand?.slug || currentSelectedBrand?.id || ''),
      brandName: String(currentSelectedBrand?.name || ''),
      persona,
      authHeaders,
      idleTimeoutMs: 22000,
    });
    if (!ok) {
      setIsLiveApiConnected(false);
      setVoicePhaseSync('idle');
    }
    return ok;
  };
  startGeminiLiveVoiceRef.current = startGeminiLiveVoice;

  // Unified Single-Core Voice Controller (Gemini 3.8 Live API primary + Half-Duplex Fallback)
  const handleToggleListening = async () => {
    // 1. Immediately unlock browser audio context on user gesture
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume();
      }
    } catch {}

    // If Jarvis is actively thinking/executing, do not open mic or corrupt state
    if (voicePhaseRef.current === 'thinking' || isThinkingRef.current) {
      toast.info('جارفيس يعالج أمرك الآن، ثوانٍ وسيرد عليك...');
      return;
    }

    // Active Gemini Live session: tap to barge-in if speaking, or cleanly end live stream
    if (jarvisVoiceSocket.active) {
      if (voicePhaseRef.current === 'speaking' || isPlayingVoiceRef.current) {
        jarvisVoiceSocket.interruptPlayback();
        setIsPlayingVoice(false);
        isPlayingVoiceRef.current = false;
        setVoicePhaseSync('listening');
        return;
      }
      jarvisVoiceSocket.disconnect();
      setIsLiveApiConnected(false);
      setIsListening(false);
      setVoicePhaseSync('idle');
      setTranscript('');
      return;
    }

    // Barge-In: clicking Core/Interrupt while legacy TTS is speaking stops audio & opens direct listening
    if (voicePhaseRef.current === 'speaking' || isPlayingVoiceRef.current || isShadowVoicePlaying()) {
      stopAllJarvisAudio();
      if (liveVoiceMode) {
        const started = await startGeminiLiveVoice();
        if (started) return;
      }
      autoLoopEnabledRef.current = true;
      startListeningLoop(true);
      return;
    }

    // If already listening or in wake-word standby, stop mic cleanly
    if (isListening || voicePhaseRef.current === 'listening' || voicePhaseRef.current === 'standby_wake') {
      autoLoopEnabledRef.current = false;
      manualDirectListenRef.current = false;
      wakeArmedUntilRef.current = 0;
      setWakeArmed(false);
      stopListeningForSpeech();
      stopAllJarvisAudio();
      setVoicePhaseSync('idle');
      setTranscript('');
      return;
    }

    if (liveVoiceMode) {
      const connected = await startGeminiLiveVoice();
      if (connected) return;
    }

    autoLoopEnabledRef.current = true;
    stopAllJarvisAudio();
    playWakeChime('wake');
    startListeningLoop(true);
  };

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

  // Process Live Voice Command through Jarvis Brain & Gemini Human TTS
  const handleSendLiveCommand = async (commandText: string) => {
    clearMicRestartTimer();
    stopListeningForSpeech();
    stopAllJarvisAudio();
    try { jarvisAbortRef.current?.abort(); } catch {}
    const controller = new AbortController();
    jarvisAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    const mySpeechSeq = speechSeqRef.current;
    setVoicePhaseSync('thinking');
    setIsThinking(true);
    isThinkingRef.current = true;
    appendLiveLog(`[VOICE_CMD]: "${commandText}"`);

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
        await handleExecuteAutonomousAgency(matchedBrand.id, true);
        return;
      }
      if (matchedBrand?.id && !isNegated && /استراتيجي|إستراتيجي|خطة تسويق|خطه تسويق/i.test(commandText)) {
        await handleBuildStudioStrategy(matchedBrand.id);
        const voiceReply = `${persona === 'tito' ? 'أمرك يا ماستر تيتو' : 'بكل سرور'}، جهزت الاستراتيجية التسويقية لبراند ${matchedBrand.name} وحفظتها في استوديو المحتوى!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        speakJarvisReply(voiceReply);
        return;
      }
      if (matchedBrand?.id && !isNegated && /ولد محتوى|محتوى اول اسبوع|محتوى أول أسبوع|خطة محتوى|خطه محتوى|محتوى الأسبوع|محتوى الاسبوع/i.test(commandText)) {
        await handleGenerateWeekPlan(matchedBrand.id);
        const voiceReply = `${persona === 'tito' ? 'أمرك يا ماستر' : 'تمام يا فندم'}، تم توليد خطة محتوى أول أسبوع لـ ${matchedBrand.name} بنجاح!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        speakJarvisReply(voiceReply);
        return;
      }
      if (matchedBrand?.id && !isNegated && /اعتمد الجدول|اعتماد الجدول|جدول المحتوى|جدولة الخطة/i.test(commandText)) {
        await handleApproveSchedule(matchedBrand.id);
        const voiceReply = `تم اعتماد جدولة خطة المحتوى في استوديو المحتوى للنشر التلقائي ${persona === 'tito' ? 'يا ماستر' : 'بنجاح'}!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        speakJarvisReply(voiceReply);
        return;
      }
      if (matchedBrand?.id && !isNegated && /اعرض منشور|اعرض بوست|افتح المنشور|اعرض الفيديو|اعرض التصميم|اعرض خطة المحتوى/i.test(commandText)) {
        const plan = matchedBrand.weekContentPlan || [];
        const dayMatch = plan.find((p: any) => commandText.includes(p.day));
        const postToShow = dayMatch || selectedPost || plan[0];
        if (postToShow) {
          setSelectedPost({ ...postToShow, brandId: matchedBrand.id, brandName: matchedBrand.name });
        }
        setActiveDeckTab('content_post_card');
        const voiceReply = `عرضت لك بطاقة المنشور والتصميم لبراند ${matchedBrand.name} قدامك. قولي انشره لو تحب أنشره فوراً!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        speakJarvisReply(voiceReply);
        return;
      }
      const trimmedCmd = commandText.trim();
      if (matchedBrand?.id && !isNegated && trimmedCmd.length <= 28 && /^(انشره|انشر المنشور|انشر البوست|انشر دلوقتي)(\s+فوراً|\s+الآن)?$/i.test(trimmedCmd)) {
        await handlePublishPost(matchedBrand.id, 0);
        const voiceReply = `تم اعتماد ونشر البوست فوراً لصفحات ميتا وتيتو ستوديو!`;
        setLastJarvisReply(voiceReply);
        setTranscript(voiceReply);
        speakJarvisReply(voiceReply);
        return;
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
      const res = await fetch('/api/system/jarvis-conversation', {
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
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setIsThinking(false);
        isThinkingRef.current = false;
        setVoicePhaseSync('idle');
        const retryErr = data?.error || data?.message || 'حدث تأخير مؤقت في الرد، من فضلك أعد إرسال رسالتك وسيتم التنفيذ فوراً.';
        setLastJarvisReply(retryErr);
        setTranscript(retryErr);
        toast.error(retryErr);
        if (autoLoopEnabledRef.current && !isPlayingVoiceRef.current) {
          scheduleMicRestart(900, false);
        }
        return;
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

        // Play authentic Egyptian Gemini Human voice reply with strict half-duplex echo guard
        // Transition directly from 'thinking' -> 'speaking' BEFORE clearing isThinkingRef so zero mic race occurs
        if (speechSeqRef.current !== mySpeechSeq) return;
        speakJarvisReply(cleanReply || data.replyText, data.audioBase64);
        setIsThinking(false);
        isThinkingRef.current = false;

        // LIVE VOICE-TO-ACTION EXECUTIVE CONTROLLER
        if (data.action) {
          appendLiveLog(`[EXEC_ACTION]: ${data.action.type} -> ${data.action.tab || data.action.modal || data.action.action || data.action.brandId || 'OK'}`);
          if (data.action.type === 'OPEN_INVOICE_PRINT' && data.action.url) {
            window.open(data.action.url, '_blank', 'noopener,noreferrer');
          }
          if ((data.action.type === 'SWITCH_BRAND' || data.action.type === 'OPEN_BRAND_HUB') && persona !== 'visitor') {
            if (data.action.brandId) {
              handleSelectBrand(data.action.brandId);
              handleInspectObsidianNode(data.action.brandId);
            }
            setIsBrandSuperWindowOpen(false);
            setActiveDeckTab('brand_hub');
          }
          if (data.action.type === 'STUDIO_EMBED_VIEW' && data.action.embedUrl && persona !== 'visitor') {
            setStudioEmbed({
              open: true,
              view: data.action.view || 'calendar',
              clinicId: data.action.clinicId || '1',
              embedUrl: data.action.embedUrl
            });
          }
          if (data.action.type === 'AGENT_EMBED_VIEW' && data.action.embedUrl && persona !== 'visitor') {
            setAgentEmbed({
              open: true,
              windowName: data.action.windowName || 'crm',
              brandId: data.action.brandId || currentSelectedBrand?.id || '',
              embedUrl: data.action.embedUrl
            });
          }
          if (data.action.type === 'SWITCH_TAB' && data.action.tab) {
            // STRICT SHIELD: Never hijack view away from visitor onboarding
            if (persona !== 'visitor') {
              const targetId = data.action.brandId || data.action.result?.brandId || data.action.result?.brand?.id;
              const targetBrandName = data.action.brandName || data.action.result?.brandName || data.action.result?.brand?.name;
              if (targetId) {
                handleSelectBrand(targetId);
                handleInspectObsidianNode(targetId);
              }
              if (data.action.result?.post) {
                setSelectedPost({
                  ...data.action.result.post,
                  brandId: targetId || data.action.result.post.brandId,
                  brandName: targetBrandName || data.action.result.post.brandName,
                  visualUrl: data.action.result.post.visualUrl || data.action.result?.visualUrl,
                });
              }
              setActiveDeckTab(data.action.tab);
            }
          } else if (data.action.type === 'VISITOR_DIAGNOSTIC_UPDATE' && data.action.visitorUpdate) {
            const upd = data.action.visitorUpdate;
            setBrandingForm(prev => ({
              ...prev,
              ...(upd.hasExistingBusiness !== undefined ? { isNewBusiness: !upd.hasExistingBusiness } : {}),
              ...(upd.industry ? { category: upd.industry } : {}),
              ...(upd.hasWebsite !== undefined ? { hasWebsite: upd.hasWebsite } : {}),
              ...(upd.hasSocialPages !== undefined ? { hasSocialPages: upd.hasSocialPages } : {}),
              ...(upd.phone ? { phone: upd.phone } : {})
            }));
            setDetectedVisitorBrand(prev => ({
              ...prev,
              ...(upd.hasExistingBusiness !== undefined ? { hasExistingBusiness: upd.hasExistingBusiness } : {}),
              ...(upd.industry ? { industry: upd.industry } : {}),
              ...(upd.businessName ? { businessName: upd.businessName } : {}),
              ...(upd.phone ? { phone: upd.phone } : {}),
            }));
          } else if ((data.action.type === 'SWITCH_BRAND' || data.action.type === 'OPEN_BRAND_HUB') && persona !== 'visitor') {
            if (data.action.brandId) {
              handleSelectBrand(data.action.brandId);
              handleInspectObsidianNode(data.action.brandId);
            }
            setIsBrandSuperWindowOpen(false);
            setActiveDeckTab('brand_hub');
          } else if (data.action.type === 'OPEN_BRAND_SUPER_WINDOW' && persona !== 'visitor') {
            if (data.action.brandId) {
              handleSelectBrand(data.action.brandId);
              handleInspectObsidianNode(data.action.brandId);
            }
            setIsBrandSuperWindowOpen(true);
          } else if (data.action.type === 'OPEN_MODAL') {
            if (data.action.brandId) handleSelectBrand(data.action.brandId);
            if (data.action.modal === 'whatsapp_connect') {
              handleOpenWhatsAppConnectModal(data.action.brandId);
            } else if (data.action.modal === 'meta_connect') {
              handleOpenMetaConnectModal(data.action.brandId);
            } else if (data.action.modal === 'brand_super_window' && persona !== 'visitor') {
              setIsBrandSuperWindowOpen(true);
            }
          } else if (data.action.type === 'DYNAMIC_WIDGET') {
            if (data.action.data?.brand?.id) {
              setAllBrandsList(prev => mergeBrandsDeduped(prev, [data.action.data.brand], !isMasterAdmin));
            }
            if (data.action.brandId) handleSelectBrand(data.action.brandId);
            setActiveDynamicWidget({ widgetType: data.action.widgetType || 'analytics_kpis', data: data.action.data || {} });
          } else if (data.action.type === 'TRIGGER_ACTION') {
            if (data.action.brandId) {
              handleSelectBrand(data.action.brandId);
            }
            if (data.action.result?.post) {
              setSelectedPost(data.action.result.post);
            }
            if (data.action.action === 'PUBLISH_POST') {
              handlePublishPost(data.action.brandId || selectedBrandId, 0);
            } else if (data.action.action === 'LAUNCH_CAMPAIGN') {
              handleLaunchAdForPost(data.action.result?.post || selectedPost);
            }
          } else if (data.action.type === 'RUN_SANDBOX') {
            setActiveDeckTab('studio_calendar');
            if (data.action.companyName) {
              const matched = allBrandsList.find(b => (b.name || '').includes(data.action.companyName));
              if (matched) handleSelectBrand(matched.id || matched.slug);
            }
          } else if (data.action.type === 'TOGGLE_BOT') {
            setBotStates(prev => ({ ...prev, [data.action.brandId]: data.action.status !== 'paused' }));
          } else if (data.action.type === 'CATALOG_MUTATED') {
            const mutatedBrandId = data.action.brandId || currentSelectedBrand?.slug || currentSelectedBrand?.id;
            fetchObsidianVault();
            if (mutatedBrandId) {
              handleInspectObsidianNode(mutatedBrandId);
              fetch(`/api/brand-hub/${encodeURIComponent(String(mutatedBrandId))}`, { credentials: 'include' })
                .then((r) => (r.ok ? r.json() : null))
                .then((hubRes) => {
                  if (hubRes?.ok && Array.isArray(hubRes?.brand?.productsCatalog)) {
                    setAllBrandsList((prev) =>
                      mergeBrandsDeduped(
                        prev,
                        [{ ...(hubRes.brand || {}), id: hubRes.brand?.id || mutatedBrandId, productsCatalog: hubRes.brand.productsCatalog }],
                        !isMasterAdmin
                      )
                    );
                  }
                })
                .catch(() => {});
              window.dispatchEvent(new CustomEvent('t2_brand_catalog_updated', { detail: { brandId: mutatedBrandId } }));
            }
          } else if (data.action.type === 'BOT_PROMPT_MUTATED') {
            setActiveDeckTab('brand_hub');
            fetchObsidianVault();
            if (data.action.brandId) handleInspectObsidianNode(data.action.brandId);
          }
        }

        // If the user requested a browser action, open executive agent!
        if (data.shouldTriggerBrowser) {
          setIsExecutiveOpen(true);
          if (data.suggestedScenario) {
            handleRunExecutiveBrowser(data.suggestedScenario);
          }
        }
      } else {
        setIsThinking(false);
        isThinkingRef.current = false;
        setVoicePhaseSync('idle');
        const errMsg = data?.error || data?.message || 'تعذر الاتصال بعقل جارفيس لحظياً، جرّب إعادة الإرسال الآن.';
        setLastJarvisReply(errMsg);
        setTranscript(errMsg);
        toast.error(errMsg);
        if (autoLoopEnabledRef.current && !isPlayingVoiceRef.current) {
          scheduleMicRestart(900, false);
        }
      }
    } catch (err: any) {
      console.error("Jarvis conversation error:", err);
      setIsThinking(false);
      isThinkingRef.current = false;
      setVoicePhaseSync('idle');
      const fallbackMsg = 'حصل تأخير مؤقت في الشبكة مع عقل جارفيس، اضغط النواة أو أعد الإرسال وسأنفذ فوراً.';
      setLastJarvisReply(fallbackMsg);
      setTranscript(fallbackMsg);
      toast.error(fallbackMsg);
      if (isContinuousLiveRef.current || autoLoopEnabledRef.current) {
        scheduleMicRestart(1000, false);
      }
    } finally {
      clearTimeout(timeoutId);
      jarvisAbortRef.current = null;
      setIsThinking(false);
      isThinkingRef.current = false;
      if (!isPlayingVoiceRef.current && voicePhaseRef.current === 'thinking') {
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
        <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-cyan-500/30 bg-[#010410]/95">
          {/* Left: Real Ecosystem Telemetry & Clock */}
          <div className="hidden sm:flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400 shadow-[0_0_12px_#00f0ff]" />
              </span>
              <MissionClock />
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] font-['Cairo'] border-r border-white/10 pr-2 shrink-0">
              {isMasterAdmin && !adminPreviewVisitor ? (
                <>
                  <span className="hidden md:inline-block px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black whitespace-nowrap">
                    👑 الماستر تيتو
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveDeckTab((prev) => (prev === 'vault_crm' ? 'brand_hub' : 'vault_crm'))}
                    className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-400/25 hover:border-cyan-400/60 text-cyan-200 font-bold whitespace-nowrap transition cursor-pointer"
                    title="عرض وإدارة جميع البراندات الموحدة"
                  >
                    {allBrandsList.length || realStats.totalVaultBrandsCount || 0} براند متصل
                  </button>
                </>
              ) : persona === 'client' ? (
                <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-black whitespace-nowrap">
                  💎 باقة مفعّلة • شريك نجاح
                </span>
              ) : persona === 'trial' ? (
                <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-bold whitespace-nowrap">
                  🚀 تجربة مجانية 7 أيام (0 ج.م اليوم)
                </span>
              ) : (
                <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold whitespace-nowrap">
                  تجربة مجانية 7 أيام
                </span>
              )}
              {isMasterAdmin && !adminPreviewVisitor && allBrandsList.length > 0 && (
                <select
                  aria-label="اختيار البراند النشط"
                  value={currentSelectedBrand?.id || selectedBrandId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (nextId) {
                      handleSelectBrand(nextId);
                      handleInspectObsidianNode(nextId);
                    }
                  }}
                  className="max-w-[170px] px-2 py-0.5 rounded-xl bg-[#041028] border border-cyan-400/35 text-[11px] font-bold text-cyan-100 focus:outline-none focus:border-cyan-300 cursor-pointer"
                >
                  {allBrandsList
                    .filter((b: any) => Boolean((b?.id || b?.slug) && (String(b?.name || b?.businessName || b?.englishName || b?.slug || b?.id || '').trim())))
                    .map((b: any) => {
                      const optVal = b.id || b.slug;
                      const optLabel =
                        String(b.name || '').trim() ||
                        String(b.businessName || '').trim() ||
                        String(b.englishName || '').trim() ||
                        String(b.slug || b.id || '').replace(/[-_]+/g, ' ').trim();
                      return (
                        <option key={optVal} value={optVal} className="bg-[#020614] text-white">
                          {optLabel}
                        </option>
                      );
                    })}
                </select>
              )}
            </div>
          </div>

          {/* Center: Clean Minimalist Title */}
          <div className="flex items-center justify-between w-full sm:w-auto gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="relative flex sm:hidden h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
              </span>
              <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
              <h1 className="text-xs md:text-sm font-black tracking-wider text-white/95 font-['Cairo'] whitespace-nowrap truncate">
                جارفس <span className="hidden sm:inline text-cyan-400">//</span> <span className="hidden sm:inline">{(isMasterAdmin && !adminPreviewVisitor) ? 'العقل التنفيذي الموحد' : 'المستشار التنفيذي لأعمالك'}</span>
              </h1>
            </div>
            {isMasterAdmin && !adminPreviewVisitor && allBrandsList.length > 0 && (
              <select
                aria-label="اختيار البراند النشط للموبايل"
                value={currentSelectedBrand?.id || selectedBrandId || ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  if (nextId) {
                    handleSelectBrand(nextId);
                    handleInspectObsidianNode(nextId);
                  }
                }}
                className="sm:hidden max-w-[145px] px-2 py-1 rounded-xl bg-[#041028] border border-cyan-400/35 text-[10.5px] font-bold text-cyan-100 focus:outline-none cursor-pointer"
              >
                {allBrandsList
                  .filter((b: any) => Boolean((b?.id || b?.slug) && (String(b?.name || b?.businessName || b?.englishName || b?.slug || b?.id || '').trim())))
                  .map((b: any) => {
                    const optVal = b.id || b.slug;
                    const optLabel =
                      String(b.name || '').trim() ||
                      String(b.businessName || '').trim() ||
                      String(b.englishName || '').trim() ||
                      String(b.slug || b.id || '').replace(/[-_]+/g, ' ').trim();
                    return (
                      <option key={optVal} value={optVal} className="bg-[#020614] text-white">
                        {optLabel}
                      </option>
                    );
                  })}
              </select>
            )}
          </div>

          {/* Right: Role-Separated Action Buttons (Dedicated Full-Width Row on <640px Mobile, Inline on Desktop) */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto min-w-0">
            <div className="flex items-center gap-1.5 w-full sm:w-auto flex-nowrap sm:flex-wrap min-w-0 overflow-x-auto scrollbar-none pb-0.5 pt-1.5 sm:pt-0 border-t border-white/10 sm:border-t-0">
              {isMasterAdmin && !adminPreviewVisitor ? (
              <>
                <button
                  onClick={() => setIsOnboardingOpen(true)}
                  className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>براند جديد</span>
                </button>

                <button
                  onClick={() => setActiveDeckTab((prev) => (prev === 'vault_crm' ? 'brand_hub' : 'vault_crm'))}
                  className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl border font-bold text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer ${
                    activeDeckTab === 'vault_crm'
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 border-amber-400/40'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>إدارة الأسطول</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isStartingGoogleTrial}
                  onClick={handleStartTrialClick}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-[11px] sm:text-xs whitespace-nowrap transition-all cursor-pointer disabled:opacity-60"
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
                    else { onClose(); window.location.assign(dest); }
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

        {/* MAIN HUD INTERACTION VIEWPORT (Zero-Overlap Vertical Stack) */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-start gap-2.5 p-2 md:p-3 w-full max-w-[96vw] xl:max-w-[1780px] mx-auto overflow-y-auto overscroll-contain pb-10">

          {/* CENTER HERO: VOICE DOCK + INPUT + CONSTELLATION */}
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
                        logoUrl: b.logo || b.logoUrl || '',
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
                            logoUrl: b.logo || b.logoUrl || '',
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
                onToggleWakeWord={() => {
                  setWakeWordEnabled((prev) => {
                    const next = !prev;
                    wakeWordEnabledRef.current = next;
                    wakeArmedUntilRef.current = 0;
                    setWakeArmed(false);
                    if (next) {
                      autoLoopEnabledRef.current = true;
                      playWakeChime('wake');
                      if (!isListening && !isThinkingRef.current && !isPlayingVoiceRef.current && !isShadowVoicePlaying()) {
                        startWakeStandbySafely();
                      }
                    } else {
                      try { jarvisWakeEngineRef.current?.stop(); } catch {}
                      if (voicePhaseRef.current === 'standby_wake') {
                        setVoicePhaseSync('idle');
                      }
                    }
                    return next;
                  });
                }}
                wakeArmed={wakeArmed}
                voicePhase={voicePhase}
                liveVoiceMode={liveVoiceMode}
                isLiveApiConnected={isLiveApiConnected}
                onToggleLiveVoiceMode={() => {
                  if (jarvisVoiceSocket.active) {
                    jarvisVoiceSocket.disconnect();
                    setIsLiveApiConnected(false);
                    setIsListening(false);
                    setVoicePhaseSync('idle');
                  }
                  setLiveVoiceMode((v) => !v);
                }}
                activeBrandName={persona === 'visitor' ? undefined : currentSelectedBrand?.name}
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
                      onChange={(e) => setPendingBrandCreation((prev) => prev ? { ...prev, brandName: e.target.value } : prev)}
                      placeholder="اكتب اسم البراند المختصر..."
                      className="px-2.5 py-1.5 rounded-xl bg-black/55 border border-white/15 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={pendingBrandCreation.phone || ''}
                      onChange={(e) => setPendingBrandCreation((prev) => prev ? { ...prev, phone: e.target.value } : prev)}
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

            {/* Voice conversation is synced directly to main Shadow Chat */}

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
                onOpenCalendar={(bId) => { setActiveDynamicWidget(null); handleSelectBrand(bId); setActiveDeckTab('studio_calendar'); }}
                onOpenBrandChannels={(bId) => { setActiveDynamicWidget(null); if (bId) handleSelectBrand(bId); setActiveDeckTab('brand_hub'); }}
              />
            )}

            {/* UNIFIED 5-TAB WORKSPACE BAR (ZERO SHADOW-EYE DUPLICATION) */}
              <div ref={workspaceDeckRef} className="relative z-20 w-full flex flex-col gap-2 font-['Cairo'] text-right">
                <div className="w-full flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-2xl t2-obsidian-panel">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (studioEmbed?.open) setStudioEmbed((prev) => prev ? { ...prev, open: false } : null);
                        if (agentEmbed?.open) setAgentEmbed((prev) => prev ? { ...prev, open: false } : null);
                        setActiveDeckTab('brand_hub');
                        scrollToWorkspace();
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                        activeDeckTab === 'brand_hub' && !studioEmbed?.open && !agentEmbed?.open
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-white/[0.04] text-slate-300 border-white/10 hover:border-sky-400/40 hover:text-white'
                      }`}
                    >
                      🏢 غرفة البراند والـ 8 منصات
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (studioEmbed?.open) setStudioEmbed((prev) => prev ? { ...prev, open: false } : null);
                        if (agentEmbed?.open) setAgentEmbed((prev) => prev ? { ...prev, open: false } : null);
                        setActiveDeckTab('catalog');
                        scrollToWorkspace();
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                        activeDeckTab === 'catalog' && !studioEmbed?.open && !agentEmbed?.open
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-white/[0.04] text-slate-300 border-white/10 hover:border-sky-400/40 hover:text-white'
                      }`}
                    >
                      📦 الكتالوج
                    </button>
                    {isMasterAdmin && !adminPreviewVisitor && (
                      <button
                        type="button"
                        onClick={() => {
                          if (studioEmbed?.open) setStudioEmbed((prev) => prev ? { ...prev, open: false } : null);
                          if (agentEmbed?.open) setAgentEmbed((prev) => prev ? { ...prev, open: false } : null);
                          setActiveDeckTab('studio_calendar');
                          scrollToWorkspace();
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                          activeDeckTab === 'studio_calendar' && !studioEmbed?.open && !agentEmbed?.open
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-white/[0.04] text-slate-300 border-white/10 hover:border-sky-400/40 hover:text-white'
                        }`}
                      >
                        📅 ملخص الخطة
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (studioEmbed?.open) {
                          setStudioEmbed((prev) => prev ? { ...prev, open: false } : null);
                        } else {
                          openRealStudioUnderCore(studioEmbed?.view || 'calendar');
                        }
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                        studioEmbed?.open
                          ? 'bg-purple-500 text-white border-purple-300'
                          : 't2-obsidian-pill text-purple-200 hover:bg-purple-500/20'
                      }`}
                    >
                      {(isMasterAdmin && !adminPreviewVisitor) ? '🎬 تيتو ستوديو الحقيقي' : '🎬 استوديو المحتوى'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (agentEmbed?.open) {
                          setAgentEmbed((prev) => prev ? { ...prev, open: false } : null);
                        } else {
                          openRealAgentUnderCore(agentEmbed?.windowName || 'crm');
                        }
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                        agentEmbed?.open
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 't2-obsidian-pill text-emerald-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      🤖 وكيل المبيعات والواتساب
                    </button>
                    <button
                      type="button"
                      onClick={() => openRealStudioUnderCore('metaAds')}
                      className="px-2.5 py-1 rounded-xl text-[10px] font-bold t2-obsidian-pill text-amber-200 hover:bg-amber-500/20 transition cursor-pointer"
                    >
                      📈 إعلانات ميتا
                    </button>
                  </div>
                </div>

                {/* SLIM 1-ROW ACTIVE BRAND SUMMARY STRIP WHEN OUTSIDE BRAND HUB */}
                {currentSelectedBrand && !studioEmbed?.open && !agentEmbed?.open && activeDeckTab !== 'brand_hub' && (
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
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${(activeBrandChannelsStatus?.whatsapp?.connected ?? currentSelectedBrand?.whatsappConnected) ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30' : 'bg-amber-500/10 text-amber-300 border border-amber-400/25'}`}>
                        {(activeBrandChannelsStatus?.whatsapp?.connected ?? currentSelectedBrand?.whatsappConnected) ? 'واتساب متصل' : 'واتساب جاهز للربط'}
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

                {/* IN-FLOW EMBEDDED TITO STUDIO LIVE DOCK (UNDER CORE) */}
                {studioEmbed && (
                  <div className={`w-full h-[540px] sm:h-[600px] flex-col rounded-3xl bg-[#040a1a] border border-purple-500/45 shadow-[0_0_35px_rgba(168,85,247,0.22)] overflow-hidden ${studioEmbed.open ? 'flex' : 'hidden'}`} dir="rtl">
                    <div className="px-3 py-2 bg-purple-950/50 border-b border-purple-500/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-purple-200">🎬 استوديو المحتوى ({currentSelectedBrand?.name}):</span>
                        {[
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
                          { id: 'analytics', label: 'التحليلات' }
                        ].map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              openRealStudioUnderCore(v.id);
                              try {
                                studioIframeRef.current?.contentWindow?.postMessage(
                                  { type: 'T2_REMOTE_COMMAND', command: 'SET_VIEW', view: v.id, clinicId: studioEmbed.clinicId },
                                  '*'
                                );
                              } catch {}
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              studioEmbed.view === v.id
                                ? 'bg-purple-500 text-white border-purple-300'
                                : 'bg-white/5 text-white/70 border-white/10 hover:text-white'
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
                            className="px-2 py-1 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/40 text-purple-100 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>فتح الكامل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setStudioEmbed(prev => prev ? { ...prev, open: false } : null)}
                          className="p-1 rounded-lg bg-white/10 hover:bg-rose-500/30 text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <iframe
                      ref={studioIframeRef}
                      src={studioEmbed.embedUrl}
                      title="T2OS Studio Embed"
                      className="w-full flex-1 border-0 bg-[#020617]"
                      allow="clipboard-write; microphone; camera"
                    />
                  </div>
                )}

                {/* IN-FLOW EMBEDDED T2 AGENT LIVE DOCK (UNDER CORE) */}
                {agentEmbed && (
                  <div className={`w-full h-[540px] sm:h-[600px] flex-col rounded-3xl bg-[#040a1a] border border-emerald-500/45 shadow-[0_0_35px_rgba(16,185,129,0.22)] overflow-hidden ${agentEmbed.open ? 'flex' : 'hidden'}`} dir="rtl">
                    <div className="px-3 py-2 bg-emerald-950/50 border-b border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-emerald-200">🤖 تيتو أجنت ({currentSelectedBrand?.name}):</span>
                        {[
                          { id: 'crm', label: 'المحادثات CRM' },
                          { id: 'qr', label: 'واتساب QR' },
                          { id: 'calendar', label: 'الحجوزات' },
                          { id: 'catalog', label: 'الكتالوج والأسعار' },
                          { id: 'broadcast-whatsapp', label: 'حملات واتساب' },
                          { id: 'omnichannel', label: 'المنصات' },
                          { id: 'playground', label: 'تدريب البوت' },
                          ...(isMasterAdmin ? [{ id: 'brands', label: 'البراندات' }] : [])
                        ].map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              openRealAgentUnderCore(w.id);
                              try {
                                agentIframeRef.current?.contentWindow?.postMessage(
                                  { type: 'T2_NAVIGATE', payload: { window: w.id, brandId: agentEmbed.brandId } },
                                  '*'
                                );
                              } catch {}
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              agentEmbed.windowName === w.id
                                ? 'bg-emerald-500 text-black border-emerald-300'
                                : 'bg-white/5 text-white/70 border-white/10 hover:text-white'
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
                            className="px-2 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/40 text-emerald-100 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>فتح الكامل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setAgentEmbed(prev => prev ? { ...prev, open: false } : null)}
                          className="p-1 rounded-lg bg-white/10 hover:bg-rose-500/30 text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {agentEmbed.embedUrl ? (
                      <iframe
                        key={agentEmbed.embedUrl}
                        ref={agentIframeRef}
                        src={agentEmbed.embedUrl}
                        title="T2 Sales Embed"
                        className="w-full flex-1 border-0 bg-[#020617]"
                        allow="clipboard-write; microphone; camera"
                      />
                    ) : (
                      <div className="w-full flex-1 bg-[#020617] flex items-center justify-center text-emerald-300 text-xs font-bold gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                        <span>جاري تفعيل الدخول الموحد لإدارة المبيعات T2 Sales...</span>
                      </div>
                    )}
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
                        setAllBrandsList(prev => prev.map(b => b.id === currentSelectedBrand.id ? { ...b, productsCatalog: newCatalog } : b));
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
              </div>

            {/* TAB 0B: UNIFIED 4-PILLAR BRAND COMMAND HUB (CLEANLY UNDERNEATH CONSTELLATION — ZERO OVERLAP) */}
            {activeDeckTab === 'brand_hub' && (
              <div className="relative z-20 w-full mt-1">
                {currentSelectedBrand?.id || currentSelectedBrand?.slug || selectedBrandId ? (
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

            {/* TAB 0D: CONTENT QA & VISION MONITOR */}
            {activeDeckTab === 'content_qa_monitor' && (
              <div className="w-full max-w-2xl rounded-3xl bg-[#020617]/95 border-2 border-emerald-500/45 shadow-[0_0_40px_rgba(16,185,129,0.2)] p-4 flex flex-col gap-3 backdrop-blur-md animate-in fade-in duration-200 font-['Cairo'] text-right">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-emerald-500/20">
                  <div>
                    <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>مراقب جودة المحتوى والفحص البصري — {currentSelectedBrand?.name || 'المنظومة'}</span>
                    </h4>
                    <p className="text-[10px] text-white/55">متابعة درجات فحص الجودة في تيتو ستوديو، الجاهز للاعتماد، المجدول، والمنشور فعلياً</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => loadQaMonitor(currentSelectedBrand)}
                      className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${qaMonitorData.loading ? 'animate-spin' : ''}`} />
                      <span>تحديث</span>
                    </button>
                    <button
                      onClick={handleRunVisionQaCycle}
                      disabled={isRunningQaCycle}
                      className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isRunningQaCycle ? 'جاري الفحص...' : 'تشغيل دورة QA جديدة'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDeckTab('brand_hub')}
                      aria-label="إغلاق مراقب الجودة"
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 border border-white/10 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <div className="text-[10px] text-white/60">متوسط جودة QA</div>
                    <div className="text-base font-black text-emerald-300">{qaMonitorData.avgScore}/100</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                    <div className="text-[10px] text-white/60">منشور فعلياً</div>
                    <div className="text-base font-black text-cyan-300">{qaMonitorData.publishedCount}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30">
                    <div className="text-[10px] text-white/60">مجدول للنشر</div>
                    <div className="text-base font-black text-purple-300">{qaMonitorData.scheduledCount}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <div className="text-[10px] text-white/60">بانتظار الاعتماد</div>
                    <div className="text-base font-black text-amber-300">{qaMonitorData.draftCount}</div>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {qaMonitorData.items.length === 0 ? (
                    <div className="text-xs text-white/50 text-center py-4">
                      {qaMonitorData.loading ? 'جاري جلب تقارير جودة المحتوى من تيتو ستوديو...' : 'لا توجد عناصر محتوى مسجلة لهذا البراند بعد — اضغط تشغيل دورة QA جديدة.'}
                    </div>
                  ) : (
                    qaMonitorData.items.map((item: any, idx: number) => (
                      <div key={item.id || idx} className="p-2 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-2 text-[10px]">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-white truncate">{item.hook || item.title || item.caption?.slice(0, 60) || `منشور #${idx + 1}`}</div>
                          <div className="text-white/50 truncate">الحالة: {item.status || 'draft'} • النوع: {item.type || 'image'}</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-black shrink-0 ${
                          Number(item.qaScore || 0) >= 75 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}>
                          {typeof item.qaScore === 'number' ? `QA ${item.qaScore}/100` : 'قيد الفحص'}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => currentSelectedBrand?.id && handleApproveSchedule(currentSelectedBrand.id)}
                    disabled={isApprovingSchedule || !currentSelectedBrand?.id}
                    className="px-3 py-1.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/45 text-purple-200 text-[10px] font-black cursor-pointer"
                  >
                    📅 اعتماد وجدولة المحتوى
                  </button>
                  <button
                    onClick={() => {
                      const cId = currentSelectedBrand?.titoStudioClinicId || currentSelectedBrand?.id || '';
                      if (!cId) return;
                      setStudioEmbed({ open: true, view: 'showroom', clinicId: cId, embedUrl: `https://studio.t2os.app/?embed=1&view=showroom&hideSidebar=1&hideHeader=1&clinicId=${encodeURIComponent(cId)}` });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 text-[10px] font-black cursor-pointer"
                  >
                    🎨 فتح صالة الاعتماد (Showroom)
                  </button>
                </div>
              </div>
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
                handleSendLiveCommand={handleSendLiveCommand}
              />
            )}

            {/* TAB 5: REAL META & WHATSAPP ADS BRIDGE */}
            {activeDeckTab === 'ad_launcher' && (
              <div className="w-full max-w-xl rounded-3xl bg-[#020617]/95 border-2 border-amber-500/40 shadow-[0_0_35px_rgba(245,158,11,0.2)] p-4 flex flex-col gap-3 backdrop-blur-md animate-in fade-in duration-200 font-['Cairo'] text-right">
                
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                    <div>
                      <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                        ماكينة إعلانات ميتا وواتساب الحقيقية: <span className="text-amber-300">{currentSelectedBrand?.name || 'المنظومة'}</span>
                      </h4>
                      <p className="text-[10px] text-white/50">إدارة الحملات والـ ROAS مباشرة عبر تيتو ستوديو وبيانات الأداء الحية</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRealStudioUnderCore('metaAds')}
                    className="text-[10px] bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded-xl font-black cursor-pointer"
                  >
                    فتح إعلانات ميتا الحقيقية ↗
                  </button>
                </div>

                {/* Campaign Configuration Card */}
                <div className="p-3.5 rounded-2xl bg-black/60 border border-amber-500/30 flex flex-col gap-2.5">
                  {/* Hook preview */}
                  <div className="p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-1">
                    <span className="text-[9px] text-amber-400/80 font-bold block">الخطاف الإعلاني (Creative Hook):</span>
                    <p className="text-xs font-bold text-white leading-relaxed">
                      "{selectedPost?.hook || currentSelectedBrand?.marketAnalysis?.irresistibleHooks?.[0] || 'جاهز لجلب أعلى الخطافات التسويقية من أبحاث السوق الحية لبراندك'}"
                    </p>
                  </div>

                  {/* Launch & Live ROAS Optimization Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={() => openRealStudioUnderCore('metaAds')}
                      className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black rounded-xl text-xs shadow-lg shadow-amber-500/30 transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <TrendingUp className="w-4 h-4" />
                      <span>فتح لوحة الإعلانات في الاستوديو 🚀</span>
                    </button>
                    <button
                      onClick={handleOptimizeAdsLoop}
                      disabled={isOptimizingAds}
                      className="w-full py-2.5 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/45 font-black rounded-xl text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <Activity className={`w-4 h-4 ${isOptimizingAds ? 'animate-spin' : ''}`} />
                      <span>{isOptimizingAds ? 'جاري تحليل الأداء...' : 'تحليل وتحسين أداء الحملة (ROAS/CPA)'}</span>
                    </button>
                  </div>

                  {adPerfData?.telemetry && (
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 grid grid-cols-3 gap-2 text-center text-[10px]">
                      <div>
                        <span className="text-white/50 block">زيارات المتجر</span>
                        <span className="text-cyan-300 font-black">{adPerfData.telemetry.visits ?? adPerfData.telemetry.storeVisits ?? 0}</span>
                      </div>
                      <div>
                        <span className="text-white/50 block">محادثات واتساب</span>
                        <span className="text-emerald-300 font-black">{adPerfData.telemetry.whatsappMessages ?? 0}</span>
                      </div>
                      <div>
                        <span className="text-white/50 block">طلبات/حجوزات</span>
                        <span className="text-amber-300 font-black">{(adPerfData.telemetry.orders ?? 0) + (adPerfData.telemetry.bookings ?? 0)}</span>
                      </div>
                    </div>
                  )}

                  {adOptimizeResult && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/35 text-[10.5px] text-emerald-200 leading-relaxed">
                      <div className="font-black text-emerald-300 mb-1">📊 نتيجة تحليل وتحسين الأداء:</div>
                      <div>{adOptimizeResult.summary || adOptimizeResult.recommendation || JSON.stringify(adOptimizeResult).slice(0, 220)}</div>
                    </div>
                  )}
                </div>
              </div>
            )}
            {/* TAB 4: REAL FINANCIALS & AUTHENTIC CRM BOOKINGS */}
            {activeDeckTab === 'vault_crm' && (
              <div className="w-full max-w-xl rounded-3xl bg-gradient-to-r from-cyan-950/50 via-[#030d26] to-cyan-950/50 border border-cyan-400/40 shadow-[0_0_30px_rgba(6,182,212,0.25)] p-3.5 text-center relative overflow-hidden backdrop-blur-md animate-in fade-in duration-200">
                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
                
                <div className="flex items-center justify-between px-2 mb-2">
                  <span className="text-[11px] font-mono font-bold text-cyan-300 uppercase tracking-widest flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                    خزنة البراندات الموحدة • Unified Brand Vault
                  </span>
                  <span className="text-[10px] font-mono bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30">
                    {realStats.totalVaultBrandsCount ?? allBrandsList.length ?? 0} براند إنتاجي
                  </span>
                </div>

                {/* 3 Pillars Metric Cards */}
                <div className="grid grid-cols-3 gap-2 text-right">
                  <div className="p-2 rounded-2xl bg-black/40 border border-white/5 flex flex-col">
                    <span className="text-[9px] text-cyan-400/80 font-bold">تيتو ستوديو (نشر وجدولة)</span>
                    <span className="text-sm md:text-base font-black font-mono text-white mt-0.5">
                      {realStats.studioConnectedCount ?? allBrandsList.length ?? 0} براند
                    </span>
                    <span className="text-[8px] text-cyan-400 font-mono">فيسبوك • إنستجرام</span>
                  </div>

                  <div className="p-2 rounded-2xl bg-black/40 border border-white/5 flex flex-col">
                    <span className="text-[9px] text-amber-400/80 font-bold">تيتو أجنت (واتساب وميتا)</span>
                    <span className="text-sm md:text-base font-black font-mono text-white mt-0.5">
                      {realStats.agentActiveCount ?? 0} بوتات نشطة
                    </span>
                    <span className="text-[8px] text-amber-300 font-mono">{realStats.totalHandledMessages ?? 0} محادثة مسجلة</span>
                  </div>

                  <div 
                    onClick={() => setIsCrmModalOpen(true)}
                    className="p-2 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-black/60 border border-cyan-500/30 flex flex-col cursor-pointer hover:border-cyan-400 transition"
                  >
                    <span className="text-[9px] text-cyan-300 font-bold flex items-center justify-between">
                      حجوزات CRM
                      <ExternalLink className="w-2.5 h-2.5" />
                    </span>
                    <span className="text-sm md:text-base font-black font-mono text-cyan-400 mt-0.5">
                      {realStats.confirmedBookingsCount ?? 0} حجز مؤكد
                    </span>
                    <span className="text-[8px] text-cyan-300/80 font-mono">
                      {realStats.realConfirmedRevenueEgp ?? 0} ج.م (كلين ماستر)
                    </span>
                  </div>
                </div>

                {/* Interactive Unified Brand Control List (1-click 4-Pillar Hub + Store Launch) */}
                <div className="mt-3 max-h-56 overflow-y-auto space-y-1.5 text-right pr-0.5">
                  {allBrandsList.map((b: any) => (
                    <div
                      key={b.id}
                      className="p-2 rounded-xl bg-black/50 border border-white/10 hover:border-cyan-400/40 flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-black text-white truncate">{b.name}</span>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full border font-bold ${
                              b.whatsappConnected
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                : 'bg-white/5 text-white/50 border-white/15'
                            }`}
                          >
                            {b.whatsappConnected ? 'واتساب متصل' : 'واتساب غير مربوط'}
                          </span>
                        </div>
                        <span className="text-[9px] text-white/50 block truncate">
                          {b.businessType || b.slug} • منشورات: {Number(b.studioPostsCount ?? (Array.isArray(b.weekContentPlan) ? b.weekContentPlan.length : 0))}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectBrand(b.id);
                            setActiveDeckTab('brand_hub');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-[10px] font-black cursor-pointer"
                        >
                          🎛️ إدارة (4 أركان)
                        </button>
                        <button
                          type="button"
                          onClick={() => window.open(resolveBrandWebUrl(b), '_blank', 'noopener,noreferrer')}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 text-[10px] font-bold cursor-pointer"
                        >
                          فتح التطبيق
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Action Buttons: View CRM & Meta Settings */}
                <div className="flex items-center justify-center gap-2 mt-2.5 pt-2 border-t border-cyan-500/20 text-[11px] flex-wrap">
                  <button
                    onClick={() => setIsCrmModalOpen(true)}
                    className="px-3 py-1 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 font-bold transition flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3 text-cyan-400" />
                    تفاصيل حجوزات الـ CRM الفعلية ({realStats.confirmedBookingsCount ?? 0})
                  </button>

                  <button
                    onClick={() => setIsMetaReadinessOpen(true)}
                    className="px-3 py-1 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-bold transition flex items-center gap-1"
                  >
                    <Share2 className="w-3 h-3 text-purple-400" />
                    فحص صلاحيات ميتا وإطلاق الحملات
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: CENTRAL MICROSERVICES API GATEWAY & FLEET ORCHESTRATOR */}
            {activeDeckTab === 'microservices_gateway' && (
              <div className="w-full max-w-xl bg-gradient-to-br from-[#020b18] via-[#031525] to-[#010810] border-2 border-blue-500/40 rounded-3xl p-3 md:p-4 shadow-[0_0_30px_rgba(59,130,246,0.25)] flex flex-col gap-3 text-right animate-in fade-in">
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-blue-500/20">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
                    <span className="text-xs font-black text-blue-300">
                      بوابة الـ Microservices المركزية (API Gateway)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/30">
                    SSE LIVE STREAM • نشط
                  </span>
                </div>

                {/* Microservice Fleet Status Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-right">
                  {/* Service 1: T2 Agent Core */}
                  <div className="p-2.5 rounded-2xl bg-[#020914] border border-cyan-500/30 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-cyan-400 font-bold">
                        <span>وكيل الواتساب (T2 Agent)</span>
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                      </div>
                      <p className="text-[9px] text-white/60 mt-1 leading-tight">
                        مستقل 100% • محرك صوت نقي وتفاوض مبيعات
                      </p>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                      <span className="text-white/40">الردود: {realStats.totalHandledMessages || 0} محادثة</span>
                      <span className="text-cyan-400 font-bold">متصل</span>
                    </div>
                  </div>

                  {/* Service 2: Meta Content Machine */}
                  <div className="p-2.5 rounded-2xl bg-[#020914] border border-purple-500/30 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-purple-400 font-bold">
                        <span>ماكينة محتوى ميتا</span>
                        <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                      </div>
                      <p className="text-[9px] text-white/60 mt-1 leading-tight">
                        Meta Graph API • جدولة إعلانات وتوليد ليدز
                      </p>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                      <span className="text-white/40">الحملات: نشط</span>
                      <span className="text-purple-400 font-bold">متزامن</span>
                    </div>
                  </div>

                  {/* Service 3: Sovereign Gateway & Hub */}
                  <div className="p-2.5 rounded-2xl bg-[#020914] border border-blue-500/30 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-blue-400 font-bold">
                        <span>بوابة الظل (Sovereign Hub)</span>
                        <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                      </div>
                      <p className="text-[9px] text-white/60 mt-1 leading-tight">
                        واجهة موحدة • استقبال الويب هوك والـ CRM
                      </p>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                      <span className="text-white/40">الحجوزات: {realStats.confirmedBookingsCount || 2}</span>
                      <span className="text-blue-400 font-bold">جاهز</span>
                    </div>
                  </div>
                </div>

                {/* Webhook Endpoint Box for External Services */}
                <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-white/70 font-bold">رابط الويب هوك لاستقبال الحجوزات من T2 Agent:</span>
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/api/bookings/webhook`;
                        navigator.clipboard.writeText(url);
                        toast.success('تم نسخ رابط الـ Webhook بنجاح!');
                        playShadowVoice('تم نسخ رابط الويب هوك الموحد إلى الحافظة يا ماستر!', 'male');
                      }}
                      className="px-2 py-0.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 font-bold border border-blue-500/30 flex items-center gap-1 transition"
                    >
                      <Copy className="w-2.5 h-2.5" />
                      نسخ الرابط
                    </button>
                  </div>
                  <code className="text-[9px] font-mono text-cyan-300 bg-black/60 px-2 py-1 rounded border border-cyan-500/20 select-all overflow-x-auto text-left ltr">
                    POST {window.location.origin}/api/bookings/webhook
                  </code>
                </div>

                {/* Test Action Button: Live Webhook Ping / Mock Booking */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                  <button
                    onClick={async () => {
                      try {
                        const testId = `book_${Date.now()}`;
                        const res = await fetch('/api/bookings/webhook', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            'X-T2-Secret': 'cm_live_sec_892147'
                          },
                          body: JSON.stringify({
                            event: 'BOOKING_CONFIRMED',
                            brandId: 'clean_master',
                            data: {
                              id: testId,
                              customerName: 'تجربة حية - ماستر تيتو',
                              customerPhone: currentSelectedBrand?.phone || '',
                              service: 'تنظيف عميق بالبخار',
                              price: '650 ج.م',
                              status: 'CONFIRMED',
                              source: 'live_test_webhook'
                            }
                          })
                        });
                        const data = await res.json();
                        if (data.success) {
                          toast.success('تم إرسال تجربة الـ Webhook بنجاح وتم استقبالها لحظياً!');
                        }
                      } catch (err: any) {
                        toast.error(err?.message || 'فشل إرسال التجربة');
                      }
                    }}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-cyan-400 text-black font-black text-[11px] shadow-lg shadow-cyan-500/30 transition flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3 h-3" />
                    إرسال تجربة حجز حقيقي عبر الـ Webhook لحظياً
                  </button>

                  <button
                    onClick={() => setIsCrmModalOpen(true)}
                    className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 text-[11px] font-bold transition flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3 text-white/60" />
                    عرض سجل الحجوزات
                  </button>
                </div>
              </div>
            )}
              </>
            )}



          </div>

          

        </div>

      </div>

      {/* ============================================================== */}
      {/* AUTONOMOUS EXECUTIVE LIVE BROWSER ACTUATOR DRAWER / MODAL     */}
      {/* ============================================================== */}
      {isExecutiveOpen && (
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
              onClick={() => setIsExecutiveOpen(false)}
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
              
              {/* Fake Chrome Address Bar */}
              <div className="flex items-center gap-2 px-4 py-2 bg-[#0b132b] border-b border-cyan-500/20 text-xs font-mono text-white/70">
                <span className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-500/80" />
                </span>
                <span className="bg-black/60 px-3 py-1 rounded-lg text-cyan-300 border border-white/5 flex-1 truncate">
                  🔒 {executiveUrl}
                </span>
                <span className="text-[10px] text-cyan-400 bg-cyan-500/20 px-2 py-0.5 rounded">
                  HEADLESS CHROMIUM
                </span>
              </div>

              {/* Live Canvas / Screenshot Display with Virtual Cursor */}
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
                    <p className="text-sm font-bold text-white/80">
                      شاشة المتصفح التنفيذي جاهزة لبدء العملية
                    </p>
                    <p className="text-xs text-white/40 max-w-md">
                      اضغط على أحد السيناريوهات بالأعلى، وسيقوم محرك Chromium المستقل بفتح الصفحة، تحريك المؤشر، والضغط على الأزرار الفعلية أمامك لايف.
                    </p>
                  </div>
                )}

                {/* Animated Cyber Virtual Cursor */}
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
                        <span className="uppercase text-[9px] bg-white/5 px-1.5 py-0.2 rounded">
                          {log.type}
                        </span>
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

              {/* Execution Summary Pill */}
              <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center justify-between">
                <span>زمن الاستجابة والتنفيذ:</span>
                <span className="font-mono font-bold text-white">~2,400ms</span>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* Unified Sovereign Product & Services Ingestion Modal */}
      <JarvisUnifiedCatalogModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        brand={currentSelectedBrand}
        onProductSynced={(newCatalog) => {
          if (!currentSelectedBrand?.id) return;
          setAllBrandsList(prev => prev.map(b => b.id === currentSelectedBrand.id ? { ...b, productsCatalog: newCatalog } : b));
        }}
      />

      {/* Client Onboarding Modal for New Brand Registration (Unified Wizard) */}
      <ClientOnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        initialBusinessName={adkPresetName}
        isMasterAdmin={isMasterAdmin && !adminPreviewVisitor}
        onBrandProvisioned={bindProvisionedBrandState}
        onSuccess={(createdTenant) => {
          setIsOnboardingOpen(false);
          setAdkPresetName('');
          bindProvisionedBrandState(createdTenant);
          scrollToWorkspace();
        }}
      />

      {/* ADK Venture Architect (0 -> 1 Business Invention & Feasibility Study) */}
      <React.Suspense fallback={null}>
        <AdkVentureArchitectModal
          isOpen={isAdkVentureOpen}
          onClose={() => setIsAdkVentureOpen(false)}
          onLaunchBusiness={(venture) => {
            setAdkPresetName(venture?.recommendedBrandName || '');
            setIsAdkVentureOpen(false);
            setIsOnboardingOpen(true);
            playShadowVoice(`رائع! تم اعتماد دراسة مشروع ${venture?.recommendedBrandName || 'البراند الجديد'} — أكمل خطوات التأسيس لإطلاق التطبيق فوراً.`, 'male');
          }}
        />
      </React.Suspense>

            {/* AUXILIARY CONNECTION MODALS (Modular Component) */}
      <JarvisConnectionModals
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
        currentSelectedBrand={currentSelectedBrand}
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
      />

{/* MULTI-WINDOW BRAND SUPER-WINDOW (نافذة البراند الشاملة - 4 شاشات) */}
      {/* ============================================================== */}
      {isBrandSuperWindowOpen && currentSelectedBrand && (
        <div className="fixed inset-2 md:inset-5 z-[80] bg-[#01030b]/98 border-2 border-cyan-400/60 rounded-3xl shadow-[0_0_120px_rgba(0,240,255,0.4)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 font-['Cairo']" dir="rtl">
          {/* Top Bar: Brand Switcher + Close */}
          <div className="flex items-center justify-between px-5 py-3 bg-[#020618] border-b border-cyan-500/35 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.3)]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm md:text-base font-black text-white flex items-center gap-2">
                  نافذة القيادة المتعددة لبراند: <span className="text-cyan-300">{currentSelectedBrand.name}</span>
                  <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2 py-0.5 rounded-full">
                    4 نوافذ حية • العقل الثاني
                  </span>
                </h2>
                <p className="text-[11px] text-white/60">
                  عرض وتحكم متزامن في: متجر وتطبيق البراند PWA • تقويم وتصميمات تيتو ستوديو • وكيل الواتساب وميتا • عقدة أوبسيديان الحية
                </p>
              </div>
            </div>

            {/* Quick Brand Selector Dropdown + Close */}
            <div className="flex items-center gap-2">
              <select
                value={currentSelectedBrand.id}
                onChange={(e) => {
                  handleSelectBrand(e.target.value);
                  handleInspectObsidianNode(e.target.value);
                }}
                className="bg-[#01040f] border border-cyan-500/50 text-cyan-200 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-none"
              >
                {allBrandsList.map((b: any) => (
                  <option key={b.id || b.slug} value={b.id || b.slug}>
                    {b.name} ({b.businessType || b.category || 'نشاط تجاري'})
                  </option>
                ))}
              </select>

              <button
                onClick={() => setIsBrandSuperWindowOpen(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/25 text-white/70 hover:text-rose-300 border border-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 4-Window Fiber-Optic Grid Workspace */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 overflow-y-auto bg-[#010208]">
            
            {/* WINDOW 1: STOREFRONT PWA & LIVE CATALOG EDITOR */}
            <div className="rounded-2xl bg-[#020614] border border-blue-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(59,130,246,0.15)]">
              <div className="flex items-center justify-between pb-2 border-b border-blue-500/25">
                <span className="text-xs font-black text-blue-300 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-blue-400" />
                  النافذة 1: متجر وتطبيق البراند الرسمي (PWA Storefront)
                </span>
                <button
                  onClick={() => window.open(resolveBrandWebUrl(currentSelectedBrand), '_blank', 'noopener,noreferrer')}
                  className="px-2.5 py-1 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-[10px] font-black flex items-center gap-1 transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>فتح المتجر في تبويب مستقل</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-mono">
                <div className="p-2 rounded-xl bg-black/60 border border-white/10">
                  <span className="text-white/40 block text-[8.5px]">المسار المباشر</span>
                  <span className="text-cyan-300 font-bold truncate block">/store/{currentSelectedBrand.slug || currentSelectedBrand.id}</span>
                </div>
                <div className="p-2 rounded-xl bg-black/60 border border-white/10">
                  <span className="text-white/40 block text-[8.5px]">واتساب المبيعات</span>
                  <span className="text-cyan-400 font-bold block">{currentSelectedBrand.phone || 'غير محدد'}</span>
                </div>
                <div className="p-2 rounded-xl bg-black/60 border border-white/10">
                  <span className="text-white/40 block text-[8.5px]">عناصر الكتالوج</span>
                  <span className="text-amber-300 font-bold block">{(currentSelectedBrand.productsCatalog || []).length || 4} خدمات/منتجات</span>
                </div>
              </div>

              {/* Catalog Items List */}
              <div className="flex-1 max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {((currentSelectedBrand.productsCatalog && currentSelectedBrand.productsCatalog.length > 0)
                  ? currentSelectedBrand.productsCatalog
                  : [
                      { name: 'الباقة الأساسية للبراند', price: '500 ج.م', description: 'خدمة فورية مع ضمان الجودة' },
                      { name: 'الباقة المتكاملة VIP', price: '1,200 ج.م', description: 'شاملة المتابعة والدعم الكامل' }
                    ]
                ).map((item: any, i: number) => (
                  <div key={i} className="p-2 rounded-xl bg-black/50 border border-white/5 flex items-center justify-between text-xs">
                    <span className="font-bold text-white truncate">{item.name || item.title}</span>
                    <span className="font-mono text-cyan-400 font-bold shrink-0">{item.price || 'حسب الطلب'}</span>
                  </div>
                ))}
              </div>

              {/* Quick Add Service */}
              <div className="flex gap-1.5 pt-2 border-t border-blue-500/20">
                <input
                  type="text"
                  value={newServiceTitle}
                  onChange={(e) => setNewServiceTitle(e.target.value)}
                  placeholder="إضافة منتج/خدمة جديدة للمتجر..."
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={newServicePrice}
                  onChange={(e) => setNewServicePrice(e.target.value)}
                  placeholder="السعر"
                  className="w-24 px-2.5 py-1.5 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
                <button
                  onClick={handleAddCatalogService}
                  disabled={isSavingCatalog || !newServiceTitle.trim()}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs transition disabled:opacity-40"
                >
                  + إضافة
                </button>
              </div>
            </div>

            {/* WINDOW 2: TITO STUDIO 7-DAY CONTENT CALENDAR & VISUAL DESIGN */}
            <div className="rounded-2xl bg-[#020614] border border-cyan-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(0,240,255,0.15)]">
              <div className="flex items-center justify-between pb-2 border-b border-cyan-500/25">
                <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-cyan-400" />
                  النافذة 2: تقويم وتصميمات تيتو ستوديو السحابي (7 أيام Omni-CTA)
                </span>
                <button
                  onClick={() => handlePublishPost(currentSelectedBrand.id, 0)}
                  disabled={isPublishingPost}
                  className="px-2.5 py-1 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-[10px] font-black flex items-center gap-1 transition"
                >
                  <Send className="w-3 h-3" />
                  <span>{isPublishingPost ? 'جاري النشر...' : 'نشر بوست اليوم'}</span>
                </button>
              </div>

              <div className="flex-1 max-h-56 overflow-y-auto space-y-2 pr-1">
                {(currentSelectedBrand.weekContentPlan || []).map((post: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-black/60 border border-cyan-500/25 flex items-start gap-2.5">
                    {post.imageUrl && (
                      <img
                        src={post.imageUrl}
                        alt={post.day}
                        className="w-14 h-14 rounded-lg object-cover border border-cyan-500/30 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-black text-cyan-300">{post.day} • {post.contentType}</span>
                        <span className="text-[9px] font-mono text-cyan-300 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/30">
                          {post.ctaBadge || 'Omni-CTA'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white truncate mt-0.5">🎯 {post.hook}</p>
                      <p className="text-[10px] text-white/60 line-clamp-1">{post.caption}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* WINDOW 3: WHATSAPP VOICE AGENT, META GRAPH & LIVE CHANNELS */}
            <div className="rounded-2xl bg-[#020614] border border-cyan-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(0,240,255,0.15)]">
              <div className="flex items-center justify-between pb-2 border-b border-cyan-500/25">
                <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-cyan-400" />
                  النافذة 3: وكيل الواتساب الصوتي وقنوات ميتا
                </span>
                <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30">
                  نشط 24/7
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleOpenWhatsAppConnectModal()}
                  className="p-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-black flex items-center justify-center gap-2 transition"
                >
                  <MessageSquare className="w-4 h-4 text-cyan-400" />
                  <span>ربط واتساب (كود / QR)</span>
                </button>
                <button
                  onClick={() => handleOpenMetaConnectModal()}
                  className="p-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-200 text-xs font-black flex items-center justify-center gap-2 transition"
                >
                  <Share2 className="w-4 h-4 text-indigo-400" />
                  <span>ربط فيسبوك وإنستجرام</span>
                </button>
              </div>

              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={botPromptInput}
                  onChange={(e) => setBotPromptInput(e.target.value)}
                  placeholder="توجيه فوري لوكيل الواتساب (مثال: قدم خصم 20% اليوم)..."
                  className="flex-1 px-3 py-2 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
                <button
                  onClick={handleUpdateBotPrompt}
                  disabled={isSavingCatalog || !botPromptInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs transition disabled:opacity-40"
                >
                  تحديث الأيجنت
                </button>
              </div>
            </div>

            {/* WINDOW 4: OBSIDIAN SECOND BRAIN MARKDOWN NODE (TWO-WAY SYNC) */}
            <div className="rounded-2xl bg-[#020614] border border-fuchsia-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(217,70,239,0.15)]">
              <div className="flex items-center justify-between pb-2 border-b border-fuchsia-500/25">
                <span className="text-xs font-black text-fuchsia-300 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-fuchsia-400" />
                  النافذة 4: عقدة أوبسيديان الحية (<code className="text-cyan-300 font-mono">{currentSelectedBrand.id}.md</code>)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsEditingObsidianMd(!isEditingObsidianMd)}
                    className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-500/40 text-[10px] font-bold"
                  >
                    {isEditingObsidianMd ? 'معاينة' : '✏️ تحرير العقدة'}
                  </button>
                  {isEditingObsidianMd && (
                    <button
                      onClick={handleSaveObsidianMarkdown}
                      disabled={isSavingObsidianMd}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-[10px] font-black"
                    >
                      {isSavingObsidianMd ? 'حفظ...' : '💾 حفظ ومزامنة'}
                    </button>
                  )}
                </div>
              </div>

              {isEditingObsidianMd ? (
                <textarea
                  value={obsidianNodeMarkdown}
                  onChange={(e) => setObsidianNodeMarkdown(e.target.value)}
                  rows={7}
                  className="w-full flex-1 text-[10.5px] font-mono text-cyan-100 bg-[#01030a] p-3 rounded-xl border border-fuchsia-400/50 focus:outline-none leading-relaxed text-right"
                />
              ) : (
                <pre className="w-full flex-1 max-h-44 overflow-y-auto text-[10.5px] font-mono text-cyan-100/85 bg-[#01030a] p-3 rounded-xl border border-white/10 whitespace-pre-wrap leading-relaxed text-right">
                  {obsidianNodeMarkdown || `# ${currentSelectedBrand.name}\n- **Storefront PWA**: [[Storefront_${currentSelectedBrand.id}|/store/${currentSelectedBrand.slug || currentSelectedBrand.id}]]\n- **Tito Studio Calendar**: [[Studio_Calendar_${currentSelectedBrand.id}|7 Days Active]]\n- **WhatsApp Agent**: [[WA_Agent_${currentSelectedBrand.id}|Connected 24/7]]`}
                </pre>
              )}
            </div>

          </div>
        </div>
      )}

      </React.Suspense>
    </div>
  );
};
