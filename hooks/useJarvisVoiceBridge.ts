import React, { useRef, useCallback, useEffect } from 'react';
import { stopVoice, playShadowVoice, isShadowVoicePlaying } from '../services/speechService';
import { WakeWordEngine, playWakeChime } from '../services/wakeWordService';
import { jarvisVoiceSocket, type VoiceSocketState } from '../services/jarvisVoiceSocketService';
import { getAdminAuthHeaders } from '../services/adminIdentity';
import { toast } from '../components/jarvis/jarvisToast';
import { SOVEREIGN_GLOBAL_SCOPE } from './useJarvisBrandScope';
import type { JarvisVoicePhase } from '../components/jarvis/JarvisArcReactorCore';

export interface UseJarvisVoiceBridgeParams {
  isOpen: boolean;
  persona: 'visitor' | 'trial' | 'client' | 'tito';
  visitorName: string;
  storeUserEmail: string;
  allBrandsList: any[];
  selectedBrandId: string;
  currentSelectedBrand: any;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  readScopedTrialBrand: () => any;
  openRealStudioUnderCore: (view?: string, targetBrandId?: string) => void;
  openRealAgentUnderCore: (windowName?: string, targetBrandId?: string) => void;
  setStudioEmbed: React.Dispatch<React.SetStateAction<any>>;
  setAgentEmbed: React.Dispatch<React.SetStateAction<any>>;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  scrollToWorkspace: () => void;
  setTradingDeskState: React.Dispatch<React.SetStateAction<any>>;
  setIsMatrixWallOpen: (v: boolean) => void;
  handleSelectBrand: (id: string) => void;
  setHasMicPermission: (v: boolean) => void;
  setConversationHistory: React.Dispatch<React.SetStateAction<Array<{ role: 'user' | 'model'; text: string }>>>;
  setTranscript: (v: string) => void;
  setLastJarvisReply: (v: string) => void;
  setAudioLevel: (v: number) => void;
  setPendingGreetingPlay: (v: boolean) => void;
  voiceSession: {
    wakeWordEnabled: boolean;
    wakeArmed: boolean;
    setWakeArmed: (v: boolean) => void;
    wakeWordEnabledRef: React.MutableRefObject<boolean>;
    wakeArmedUntilRef: React.MutableRefObject<number>;
    manualDirectListenRef: React.MutableRefObject<boolean>;
    isListening: boolean;
    setIsListening: (v: boolean) => void;
    isPlayingVoice: boolean;
    setIsPlayingVoice: (v: boolean) => void;
    isThinking: boolean;
    setIsThinking: (v: boolean) => void;
    liveVoiceMode: boolean;
    isLiveApiConnected: boolean;
    setIsLiveApiConnected: (v: boolean) => void;
    voicePhase: JarvisVoicePhase;
    voicePhaseRef: React.MutableRefObject<JarvisVoicePhase>;
    setVoicePhaseSync: (phase: JarvisVoicePhase) => void;
    isPlayingVoiceRef: React.MutableRefObject<boolean>;
    isThinkingRef: React.MutableRefObject<boolean>;
    autoLoopEnabledRef: React.MutableRefObject<boolean>;
    isOpenRef: React.MutableRefObject<boolean>;
    liveVoiceModeRef: React.MutableRefObject<boolean>;
    startListeningLoopRef: React.MutableRefObject<(isManualTap?: boolean) => void>;
    startGeminiLiveVoiceRef: React.MutableRefObject<() => Promise<boolean>>;
    jarvisWakeEngineRef: React.MutableRefObject<WakeWordEngine | null>;
    handleSendLiveCommandRef: React.MutableRefObject<
      (cmd: string, opts?: { silent?: boolean }) => Promise<{ ok: boolean; replyText?: string; action?: any; executionResult?: any }>
    >;
    clearMicRestartTimer: () => void;
    startWakeStandbySafely: () => void;
    scheduleMicRestart: (delayMs: number, manualTap?: boolean) => void;
  };
}

export function useJarvisVoiceBridge(params: UseJarvisVoiceBridgeParams) {
  const {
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
    openRealStudioUnderCore,
    openRealAgentUnderCore,
    setStudioEmbed,
    setAgentEmbed,
    setActiveDeckTab,
    scrollToWorkspace,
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
  } = params;

  const {
    wakeWordEnabled,
    wakeWordEnabledRef,
    wakeArmedUntilRef,
    manualDirectListenRef,
    isListening,
    setIsListening,
    setIsPlayingVoice,
    setIsThinking,
    liveVoiceMode,
    isLiveApiConnected,
    setIsLiveApiConnected,
    voicePhaseRef,
    setVoicePhaseSync,
    isPlayingVoiceRef,
    isThinkingRef,
    autoLoopEnabledRef,
    isOpenRef,
    liveVoiceModeRef,
    startListeningLoopRef,
    startGeminiLiveVoiceRef,
    jarvisWakeEngineRef,
    handleSendLiveCommandRef,
    clearMicRestartTimer,
    startWakeStandbySafely,
    scheduleMicRestart,
    setWakeArmed,
  } = voiceSession;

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
  const liveOutputBufferRef = useRef<string>('');
  const recognitionRef = useRef<any>(null);
  const isMobile = typeof window !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');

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

  const streamTranscriptWords = useCallback(
    (fullText: string) => {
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
    },
    [setTranscript]
  );

  const stopListeningForSpeech = useCallback(() => {
    clearMicRestartTimer();
    try {
      jarvisWakeEngineRef.current?.stop();
    } catch {}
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
  }, [clearMicRestartTimer, jarvisWakeEngineRef, setIsListening, setVoicePhaseSync, voicePhaseRef]);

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
    try {
      stopVoice();
    } catch {}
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
  }, [clearMicRestartTimer, isPlayingVoiceRef, setIsPlayingVoice, setVoicePhaseSync, voicePhaseRef]);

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
      const directAudioPlaying = Boolean(
        activeAudioRef.current && !activeAudioRef.current.paused && !activeAudioRef.current.ended
      );
      if (
        typeof window !== 'undefined' &&
        isPlayingVoiceRef.current &&
        !isShadowVoicePlaying() &&
        !directAudioPlaying &&
        !window.speechSynthesis?.speaking
      ) {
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
  }, [isOpen, isPlayingVoiceRef, setIsPlayingVoice, setVoicePhaseSync, voicePhaseRef]);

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
  }, [setAudioLevel, setIsPlayingVoice]);

  useEffect(() => {
    if (!isOpen) {
      try {
        jarvisWakeEngineRef.current?.stop();
      } catch {}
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
      const wakePrefixes = [
        'يا جارفيس',
        'يا جارفس',
        'يا جارفز',
        'جارفيس',
        'جارفس',
        'جارفز',
        'يا ظل',
        'الظل',
        'يا ضل',
        'يا زل',
        'يا شادو',
        'يا تيتو',
        'jarvis',
        'shadow',
        'tito',
      ];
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
    const standbyBootTimer = setTimeout(() => {
      if (isOpenRef.current && !jarvisVoiceSocket.active && voicePhaseRef.current === 'idle') {
        startWakeStandbySafely();
      }
    }, 550);
    return () => {
      clearTimeout(standbyBootTimer);
      try {
        jarvisWakeEngineRef.current?.stop();
      } catch {}
      jarvisWakeEngineRef.current = null;
      if (typeof window !== 'undefined') {
        (window as any).__T2_JARVIS_SPEAKING__ = false;
      }
    };
  }, [
    isOpen,
    autoLoopEnabledRef,
    clearMicRestartTimer,
    handleSendLiveCommandRef,
    isOpenRef,
    isPlayingVoiceRef,
    isThinkingRef,
    jarvisWakeEngineRef,
    liveVoiceModeRef,
    setIsThinking,
    setTranscript,
    setVoicePhaseSync,
    startGeminiLiveVoiceRef,
    startListeningLoopRef,
    startWakeStandbySafely,
    voicePhaseRef,
  ]);

  const handleExplicitMicRequest = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasMicPermission(true);
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume();
      }
      stream.getTracks().forEach((t) => t.stop());
    } catch (e: any) {
      console.warn('Explicit mic request error:', e);
      toast.error('يرجى الضغط على علامة القفل بجوار رابط الموقع في المتصفح واختيار (Allow) للميكروفون.');
    }
  };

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
      s
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2);
    const spokenWords = normWords(spokenText);
    const refSet = new Set(normWords(reference));
    if (spokenWords.length < 4 || refSet.size === 0) return false;
    let overlap = 0;
    for (const w of spokenWords) {
      if (refSet.has(w)) overlap++;
    }
    return overlap / spokenWords.length >= 0.8;
  };

  const startListeningLoop = (isManualTap: boolean = false) => {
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
        if (
          finalRecorded &&
          !finalRecorded.includes('اتفضل اتكلم') &&
          !finalRecorded.includes('قل «يا جارفس»') &&
          !finalRecorded.includes('سامعك مباشرة') &&
          finalRecorded.length > 1
        ) {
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
          clearMicRestartTimer();
          setVoicePhaseSync('thinking');
          isThinkingRef.current = true;
          setIsThinking(true);
          stopListeningForSpeech();
          handleSendLiveCommandRef.current(cleanCmd);
          return;
        } else {
          setVoicePhaseSync('idle');
          if (isOpenRef.current && autoLoopEnabledRef.current && !isPlayingVoiceRef.current && !isThinkingRef.current) {
            scheduleMicRestart(450, false);
          }
        }
      };

      recognition.onstart = () => {
        if (
          voicePhaseRef.current === 'thinking' ||
          voicePhaseRef.current === 'speaking' ||
          isPlayingVoiceRef.current ||
          isThinkingRef.current ||
          isShadowVoicePlaying()
        ) {
          try {
            recognition.abort();
          } catch {}
          setIsListening(false);
          return;
        }
        try {
          jarvisWakeEngineRef.current?.stop();
        } catch {}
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
        const combined =
          interim && !finals.endsWith(interim)
            ? [accumulatedFinalRef.current, interim].filter(Boolean).join(' ').trim()
            : accumulatedFinalRef.current || interim;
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
        if (
          !hasCommitted &&
          pending &&
          !pending.includes('سامعك الآن') &&
          !pending.includes('قل «يا جارفس»') &&
          pending.length > 1
        ) {
          commitSpokenCommand();
        } else if (!hasCommitted) {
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

  const speakJarvisReply = useCallback(
    (replyText: string, audioBase64?: string, forceFullSpeech: boolean = true, skipAutoListen: boolean = false) => {
      clearMicRestartTimer();
      stopListeningForSpeech();
      stopAllJarvisAudio();
      if (typeof window !== 'undefined') {
        (window as any).__T2_JARVIS_SPEAKING__ = true;
      }
      setPendingGreetingPlay(false);
      const activeSeq = speechSeqRef.current;
      speechStartedAtRef.current = Date.now();
      const spokenText = !audioBase64 && !forceFullSpeech ? buildConciseSpokenSummary(replyText) : String(replyText || '').slice(0, 950);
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
          setTimeout(() => {
            if (wakeWordEnabledRef.current) {
              startWakeStandbySafely();
            }
          }, isMobile ? 1600 : 1400);
        }
      };

      const scheduleWatchdog = () => {
        speechTimeoutRef.current = setTimeout(() => {
          if (finished || speechSeqRef.current !== activeSeq) return;
          const directPlaying = Boolean(activeAudioRef.current && !activeAudioRef.current.paused && !activeAudioRef.current.ended);
          if ((isShadowVoicePlaying() || directPlaying) && Date.now() - speechStartedAtRef.current < 95000) {
            scheduleWatchdog();
            return;
          }
          onSpeechEnd();
        }, 4000);
      };
      scheduleWatchdog();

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
    },
    [
      clearMicRestartTimer,
      stopListeningForSpeech,
      stopAllJarvisAudio,
      buildConciseSpokenSummary,
      setPendingGreetingPlay,
      setVoicePhaseSync,
      setIsPlayingVoice,
      isPlayingVoiceRef,
      isOpenRef,
      wakeWordEnabledRef,
      startWakeStandbySafely,
      isMobile,
    ]
  );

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
    setConversationHistory((prev) => (prev.length === 0 ? [{ role: 'model', text }] : prev));
    speakJarvisReply(text, undefined, true, opts?.skipAutoListen ?? false);
  };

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
      onToolCall: async (toolCall: any) => {
        const calls = Array.isArray(toolCall?.functionCalls) ? toolCall.functionCalls : [];
        if (calls.length === 0) return;
        const responses = await Promise.all(
          calls.map(async (call: any) => {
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
                setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setActiveDeckTab('catalog');
                scrollToWorkspace();
              } else if (tab === 'mind_map') {
                setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setActiveDeckTab('mind_map');
                scrollToWorkspace();
              } else if (tab === 'trading_desk' && isMasterAdmin && !adminPreviewVisitor) {
                setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setActiveDeckTab('trading_desk');
                scrollToWorkspace();
              } else if (tab === 'pricing') {
                window.location.href = '/pricing';
              } else {
                setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
                setActiveDeckTab('brand_hub');
                scrollToWorkspace();
              }
              return { id: call.id, name, response: { ok: true, openedTab: tab } };
            }
            if (name === 'open_live_trading_chart') {
              if (!isMasterAdmin || adminPreviewVisitor) {
                return { id: call.id, name, response: { ok: false, error: 'Trading desk is admin-only' } };
              }
              setTradingDeskState({
                symbol: String(args.symbol || 'BTCUSDT').toUpperCase(),
                interval: String(args.interval || '1h'),
                analysis: null,
              });
              setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
              setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
              setActiveDeckTab('trading_desk');
              scrollToWorkspace();
              return { id: call.id, name, response: { ok: true, openedSymbol: args.symbol || 'BTCUSDT' } };
            }
            if (name === 'toggle_matrix_wall') {
              if (!isMasterAdmin || adminPreviewVisitor) {
                return { id: call.id, name, response: { ok: false, error: 'Matrix Wall is admin-only' } };
              }
              const shouldOpen = String(args.action || 'open').toLowerCase() !== 'close';
              setIsMatrixWallOpen(shouldOpen);
              return { id: call.id, name, response: { ok: true, matrixWallOpen: shouldOpen } };
            }
            if (name === 'switch_workspace_scope') {
              if (!isMasterAdmin || adminPreviewVisitor) {
                return { id: call.id, name, response: { ok: false, error: 'Scope switching is admin-only' } };
              }
              const sc = String(args.scope || 'global').toLowerCase();
              if (sc === 'global') {
                handleSelectBrand(SOVEREIGN_GLOBAL_SCOPE);
                return { id: call.id, name, response: { ok: true, scope: 'global' } };
              }
              const query = String(args.brandNameOrId || '').trim().toLowerCase();
              const found = allBrandsList.find(
                (b: any) =>
                  String(b?.id || '').toLowerCase() === query ||
                  String(b?.slug || '').toLowerCase() === query ||
                  String(b?.name || '').toLowerCase().includes(query)
              );
              if (found) {
                handleSelectBrand(found.id || found.slug);
                setActiveDeckTab('brand_hub');
                scrollToWorkspace();
                return { id: call.id, name, response: { ok: true, scope: 'brand', brandName: found.name } };
              }
              return { id: call.id, name, response: { ok: false, error: 'لم أجد براند بهذا الاسم' } };
            }
            if (name === 'close_voice_session') {
              setTimeout(() => {
                jarvisVoiceSocket.disconnect();
                setIsLiveApiConnected(false);
                setIsListening(false);
                setIsPlayingVoice(false);
                isPlayingVoiceRef.current = false;
                setTranscript('');
                if (isOpenRef.current) {
                  setTimeout(() => startWakeStandbySafely(), 250);
                } else {
                  setVoicePhaseSync('idle');
                }
              }, 1400);
              return { id: call.id, name, response: { ok: true, closing: true } };
            }
            if (name === 'execute_jarvis_action') {
              const cmd = String(args.command || '').trim();
              if (!cmd) return { id: call.id, name, response: { ok: false, error: 'Missing command' } };
              const res = await handleSendLiveCommandRef.current?.(cmd, { silent: true });
              return {
                id: call.id,
                name,
                response: {
                  ok: Boolean(res?.ok),
                  replySummary: String(res?.replyText || 'تم التنفيذ بنجاح').slice(0, 450),
                  actionType: res?.action?.type || '',
                },
              };
            }
            return { id: call.id, name, response: { ok: false, error: 'Unknown tool' } };
          })
        );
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

  useEffect(() => {
    if (!isLiveApiConnected) return;
    const nextBrandId = String(currentSelectedBrand?.slug || currentSelectedBrand?.id || selectedBrandId || '');
    const nextBrandName = String(currentSelectedBrand?.name || '');
    jarvisVoiceSocket.updateContext(nextBrandId, nextBrandName);
  }, [isLiveApiConnected, selectedBrandId, currentSelectedBrand?.id, currentSelectedBrand?.slug, currentSelectedBrand?.name]);

  const handleToggleListening = async () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume();
      }
    } catch {}

    if (voicePhaseRef.current === 'thinking' || isThinkingRef.current) {
      toast.info('جارفيس يعالج أمرك الآن، ثوانٍ وسيرد عليك...');
      return;
    }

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

  return {
    streamTranscriptWords,
    stopListeningForSpeech,
    stopAllJarvisAudio,
    handleExplicitMicRequest,
    speakJarvisReply,
    handlePlayPersonaGreeting,
    startGeminiLiveVoice,
    handleToggleListening,
    recognitionRef,
    speechSeqRef,
  };
}
