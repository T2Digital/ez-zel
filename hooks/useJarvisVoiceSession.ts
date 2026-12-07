import { useState, useRef, useCallback, useEffect } from 'react';
import type { JarvisVoicePhase } from '../components/jarvis/JarvisArcReactorCore';
import type { VoiceSocketState } from '../services/jarvisVoiceSocketService';
import { isShadowVoicePlaying } from '../services/speechService';
import type { WakeWordEngine } from '../services/wakeWordService';

export interface UseJarvisVoiceSessionOptions {
  isOpen: boolean;
}

export function useJarvisVoiceSession({ isOpen }: UseJarvisVoiceSessionOptions) {
  const [wakeWordEnabled] = useState<boolean>(true);
  const [wakeArmed, setWakeArmed] = useState(false);
  const wakeWordEnabledRef = useRef(true);
  const wakeArmedUntilRef = useRef<number>(0);
  const manualDirectListenRef = useRef<boolean>(false);

  const [isListening, setIsListening] = useState(false);
  const [voiceSocketState, setVoiceSocketState] = useState<VoiceSocketState>('disconnected');
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [liveVoiceMode] = useState<boolean>(true);
  const [isLiveApiConnected, setIsLiveApiConnected] = useState<boolean>(false);
  const [voicePhase, setVoicePhase] = useState<JarvisVoicePhase>('idle');

  const voicePhaseRef = useRef<JarvisVoicePhase>('idle');
  const isPlayingVoiceRef = useRef<boolean>(false);
  const isThinkingRef = useRef<boolean>(false);
  const autoLoopEnabledRef = useRef<boolean>(false);
  const isOpenRef = useRef<boolean>(isOpen);
  const liveVoiceModeRef = useRef<boolean>(true);
  const micRestartTimerRef = useRef<any>(null);
  const startListeningLoopRef = useRef<(isManualTap?: boolean) => void>(() => {});
  const startGeminiLiveVoiceRef = useRef<() => Promise<boolean>>(async () => false);
  const jarvisWakeEngineRef = useRef<WakeWordEngine | null>(null);
  const handleSendLiveCommandRef = useRef<
    (cmd: string, opts?: { silent?: boolean }) => Promise<{ ok: boolean; replyText?: string; action?: any; executionResult?: any }>
  >(async () => ({ ok: false }));

  useEffect(() => {
    wakeWordEnabledRef.current = wakeWordEnabled;
  }, [wakeWordEnabled]);

  useEffect(() => {
    liveVoiceModeRef.current = liveVoiceMode;
  }, [liveVoiceMode]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const setVoicePhaseSync = useCallback((phase: JarvisVoicePhase) => {
    voicePhaseRef.current = phase;
    if (typeof window !== 'undefined') {
      (window as any).__T2_JARVIS_SPEAKING__ = phase === 'speaking' || phase === 'thinking';
    }
    setVoicePhase(phase);
  }, []);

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

  const scheduleMicRestart = useCallback(
    (delayMs: number, manualTap: boolean = false) => {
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
    },
    [clearMicRestartTimer, startWakeStandbySafely]
  );

  return {
    wakeWordEnabled,
    wakeArmed,
    setWakeArmed,
    wakeWordEnabledRef,
    wakeArmedUntilRef,
    manualDirectListenRef,
    isListening,
    setIsListening,
    voiceSocketState,
    setVoiceSocketState,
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
    isOpenRef,
    liveVoiceModeRef,
    micRestartTimerRef,
    startListeningLoopRef,
    startGeminiLiveVoiceRef,
    jarvisWakeEngineRef,
    handleSendLiveCommandRef,
    clearMicRestartTimer,
    startWakeStandbySafely,
    scheduleMicRestart,
  };
}
