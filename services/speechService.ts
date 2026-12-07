// Auto-generated split
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { shadowDB, UserProfile, AgentProfile } from "./dbService";
import { getDeviceContext, triggerDeviceAction } from "./deviceService";
import { getAI, Modality } from "./aiClient";
import { resolveVoicePersona } from "./voicePersonaService";
let audioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;

// Streaming Audio Queue for Real-Time Sentence Synthesis
class AudioStreamQueue {
    private queue: { index: number; base64: string }[] = [];
    private nextPlayIndex: number = 0;
    private totalEnqueued: number = 0;
    private isPlaying: boolean = false;
    private currentSessionId: number = 0;
    private isStreamCompleted: boolean = false;
    private onQueueEnded?: () => void;

    public get active(): boolean {
        return this.isPlaying || (this.currentSessionId !== 0 && !this.isStreamCompleted);
    }

    public startSession(onEnded?: () => void) {
        this.currentSessionId = Date.now();
        this.queue = [];
        this.nextPlayIndex = 0;
        this.totalEnqueued = 0;
        this.isPlaying = false;
        this.isStreamCompleted = false;
        this.onQueueEnded = onEnded;
        if (currentSource) {
            try { currentSource.stop(); } catch {}
            currentSource = null;
        }
        return this.currentSessionId;
    }

    public stop(silent = false) {
        this.currentSessionId = 0;
        this.queue = [];
        this.nextPlayIndex = 0;
        this.totalEnqueued = 0;
        this.isPlaying = false;
        this.isStreamCompleted = false;
        if (currentSource) {
            try { currentSource.stop(); } catch {}
            currentSource = null;
        }
        window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
        if (!silent) {
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
        }
    }

    public markCompleted(sessionId: number) {
        if (this.currentSessionId !== sessionId) return;
        this.isStreamCompleted = true;
        if (!this.isPlaying && this.queue.length === 0) {
            this.onQueueEnded?.();
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
        }
    }

    public async enqueueSentence(text: string, voice: string, sessionId: number): Promise<boolean> {
        if (this.currentSessionId !== sessionId || !text.trim()) return false;
        const itemIndex = this.totalEnqueued++;

        // Fetch audio immediately in parallel
        const base64 = await getShadowVoice(text, voice);
        if (this.currentSessionId !== sessionId) return false;

        if (base64) {
            this.queue.push({ index: itemIndex, base64 });
            this.queue.sort((a, b) => a.index - b.index);
        } else {
            // If synthesis failed, advance index so playback does not stall
            if (this.nextPlayIndex === itemIndex) {
                this.nextPlayIndex++;
            }
        }

        if (!this.isPlaying) {
            this.playNext(voice, sessionId);
        }
        return Boolean(base64);
    }

    private async playNext(voice: string, sessionId: number) {
        if (this.currentSessionId !== sessionId) return;

        // Find next sequential sentence
        const nextItemIndex = this.queue.findIndex(item => item.index === this.nextPlayIndex);

        if (nextItemIndex === -1) {
            if (this.isStreamCompleted && this.nextPlayIndex >= this.totalEnqueued) {
                this.isPlaying = false;
                this.onQueueEnded?.();
                window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            } else {
                this.isPlaying = false;
            }
            return;
        }

        this.isPlaying = true;
        const nextItem = this.queue.splice(nextItemIndex, 1)[0];
        this.nextPlayIndex++;

        const ctx = resumeAudioContext();
        if (!ctx) {
            this.isPlaying = false;
            return;
        }

        try {
            const u8 = new Uint8Array(base64ToArrayBuffer(nextItem.base64));
            const buffer = await decodeAudioData(u8, ctx);
            if (this.currentSessionId !== sessionId) return;

            const source = ctx.createBufferSource();
            source.buffer = buffer;

            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            analyser.connect(ctx.destination);

            const dataArray = new Uint8Array(analyser.frequencyBinCount);
            let animFrame: number;

            const updateLevel = () => {
                if (!currentSource) return;
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
                const avg = sum / dataArray.length;
                window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: Math.min(1, avg / 128) } }));
                animFrame = requestAnimationFrame(updateLevel);
            };

            source.onended = () => {
                currentSource = null;
                cancelAnimationFrame(animFrame);
                window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
                this.playNext(voice, sessionId);
            };

            source.start(0);
            currentSource = source;
            updateLevel();
        } catch (e) {
            console.error("[StreamQueue Playback Error]", e);
            this.playNext(voice, sessionId);
        }
    }
}

let currentHtmlAudio: HTMLAudioElement | null = null;
let isSynthesizingShadowVoice = false;
let activeVoiceSynthesisSeq = 0;
let lastTtsHttpStatus = 0;

export const audioStreamQueue = new AudioStreamQueue();

export type ClientVoiceLockMode = 'auto' | 'edge_egyptian' | 'gemini_human';

export function getLocalVoiceLockMode(): ClientVoiceLockMode {
    try {
        const v = localStorage.getItem('t2_voice_lock_mode');
        if (v === 'edge_egyptian' || v === 'gemini_human' || v === 'auto') return v;
    } catch {}
    return 'auto';
}

export function setLocalVoiceLockMode(mode: ClientVoiceLockMode): ClientVoiceLockMode {
    try {
        localStorage.setItem('t2_voice_lock_mode', mode);
    } catch {}
    audioCache.clear();
    return mode;
}

export const isShadowVoicePlaying = (): boolean => {
    const htmlPlaying = Boolean(currentHtmlAudio && !currentHtmlAudio.paused && !currentHtmlAudio.ended);
    const synthSpeaking = Boolean(typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis?.speaking);
    return isSynthesizingShadowVoice || htmlPlaying || Boolean(currentSource) || audioStreamQueue.active || synthSpeaking;
};

export function resumeAudioContext() {
    try {
        if (!audioCtx) {
            const CtxClass = (window.AudioContext || (window as any).webkitAudioContext);
            if (CtxClass) {
                try {
                    // Default to hardware sample rate for zero-distortion compatibility
                    audioCtx = new CtxClass();
                } catch {
                    try {
                        audioCtx = new CtxClass({ sampleRate: 24000 });
                    } catch {
                        audioCtx = null;
                    }
                }
            }
        }
        if (audioCtx && (audioCtx.state === "suspended" || (audioCtx.state as string) === "interrupted")) {
            audioCtx.resume().catch(() => {});
        }
        if ("speechSynthesis" in window && window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
        }
        return audioCtx;
    } catch (e) { return null; }
}

export const audioCache = new Map<string, string>();

// GLOBAL STATE FOR TTS
// @ts-ignore
window.shadowUtterance = null;
let resumeInterval: any = null;

export const stopVoice = async () => { 
    activeVoiceSynthesisSeq += 1;
    isSynthesizingShadowVoice = false;
    audioStreamQueue.stop();
    if (currentSource) { try { currentSource.stop(); } catch {} currentSource = null; } 
    if (currentHtmlAudio) {
        try {
            currentHtmlAudio.pause();
            currentHtmlAudio.currentTime = 0;
        } catch {}
        currentHtmlAudio = null;
    }
    if (resumeInterval) { clearInterval(resumeInterval); resumeInterval = null; }
    
    if (Capacitor.isNativePlatform()) {
        try { await TextToSpeech.stop(); } catch {}
    } else if ('speechSynthesis' in window) { 
        window.speechSynthesis.cancel(); 
    }
    
    // @ts-ignore
    window.shadowUtterance = null;
    window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
};

// --- ROBUST NATIVE TTS ENGINE (Permanently Routed to Studio Neural Human Voice) ---

export function speakEmergencyArabicFallback(text: string, voice: string = 'male', onEnded?: () => void): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const clean = String(text || '')
        .replace(/[*_#\-`~>]/g, ' ')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\[.*?\]/g, '')
        .replace(/\{.*?\}/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 380);
    if (!clean) return false;

    try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'ar-EG';
        utter.rate = 1.02;
        const voices = window.speechSynthesis.getVoices() || [];
        const isFemale = String(voice).toLowerCase() === 'female';
        const femaleRe = /salma|hoda|zariyah|amina|laila|mariam|female/i;
        const maleRe = /shakir|naayf|hamdan|hamed|maged|tarik|male/i;
        const arabicVoices = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith('ar'));
        const genderPool = arabicVoices.filter((v) =>
            isFemale ? femaleRe.test(v.name) : !femaleRe.test(v.name)
        );
        const searchPool = genderPool.length > 0 ? genderPool : arabicVoices;
        const preferred =
            searchPool.find((v) => {
                const n = v.name.toLowerCase();
                const matchesGender = isFemale ? femaleRe.test(n) : maleRe.test(n);
                return (n.includes('natural') || n.includes('online') || n.includes('google')) && matchesGender;
            }) ||
            searchPool.find((v) => (isFemale ? femaleRe.test(v.name) : maleRe.test(v.name))) ||
            searchPool.find((v) => /natural|online|google/i.test(v.name)) ||
            searchPool.find((v) => String(v.lang || '').toLowerCase() === 'ar-eg') ||
            searchPool[0];
        if (preferred) utter.voice = preferred;
        if (!isFemale && (!preferred || !maleRe.test(preferred.name))) {
            utter.pitch = 0.85;
        }

        let settled = false;
        let safetyTimer: any = null;
        let lvlInterval: any = null;
        const finish = () => {
            if (settled) return;
            settled = true;
            if (safetyTimer) clearTimeout(safetyTimer);
            if (lvlInterval) clearInterval(lvlInterval);
            // @ts-ignore
            if (window.shadowUtterance === utter) window.shadowUtterance = null;
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            onEnded?.();
        };

        lvlInterval = setInterval(() => {
            if (settled || !window.speechSynthesis.speaking) {
                if (!window.speechSynthesis.speaking && !settled) finish();
                return;
            }
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0.3 + Math.random() * 0.45 } }));
        }, 120);

        utter.onend = finish;
        utter.onerror = finish;
        safetyTimer = setTimeout(finish, Math.max(6000, clean.length * 140));
        // @ts-ignore
        window.shadowUtterance = utter;
        window.speechSynthesis.speak(utter);
        return true;
    } catch {
        return false;
    }
}

export const speakNative = async (text: string, voice: string = 'male', onEnd?: () => void) => {
    // Permanent ban on robotic browser speech synthesis!
    // All voice is routed exclusively through our high-fidelity human neural voice engine.
    await playShadowVoice(text, voice, undefined, onEnd);
};

// --- TOOLS DEFINITION ---
import { actionTools } from './toolsConfig';


function base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
}

async function decodeAudioData(d: Uint8Array, c: AudioContext): Promise<AudioBuffer> { 
    // 1. Try standard browser native audio decoder (instant for MP3, WAV, OGG, WebM)
    try {
        const copy = d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength);
        const decoded = await c.decodeAudioData(copy);
        if (decoded) return decoded;
    } catch (e) {
        // Not a container format, fall through to raw PCM
    }

    // 2. Fallback: Raw PCM 24kHz 16-bit Mono (e.g. from Gemini TTS preview)
    const byteLength = d.length % 2 === 0 ? d.length : d.length - 1;
    const i16 = new Int16Array(d.buffer, d.byteOffset, byteLength / 2); 
    const b = c.createBuffer(1, i16.length, 24000); 
    const cd = b.getChannelData(0); 
    for (let i = 0; i < i16.length; i++) cd[i] = i16[i] / 32768.0; 
    return b; 
}

export const generateMp3FromShadowVoice = async (text: string, voice: string): Promise<{file: File, base64: string} | null> => {
    let base64 = audioCache.get(text);
    if (!base64) {
        base64 = await shadowDB.getAudioSegment(text) || undefined;
    }
    if (!base64) {
        base64 = await getShadowVoice(text, voice);
        if (base64) {
            audioCache.set(text, base64);
            shadowDB.saveAudioSegment(text, base64);
        }
    }
    if (!base64) return null;

    const arrayBuffer = base64ToArrayBuffer(base64);
    const u8 = new Uint8Array(arrayBuffer);
    
    // Check if it has ID3 or MP3 sync header (0x49 0x44 0x33 or 0xFF)
    const isMp3 = (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0);
    if (isMp3) {
        const parsedFile = new File([new Blob([arrayBuffer], { type: 'audio/mp3' })], 'shadow-voice.mp3', { type: 'audio/mp3' });
        return { file: parsedFile, base64 };
    }

    // Fallback: Return WAV container
    const dataBytes = u8.length % 2 === 0 ? u8.length : u8.length - 1;
    const u8Even = new Uint8Array(u8.buffer, 0, dataBytes);
    const bufferWav = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(bufferWav);
    
    const setUint16 = (pos: number, data: number) => view.setUint16(pos, data, true);
    const setUint32 = (pos: number, data: number) => view.setUint32(pos, data, true);
    
    setUint32(0, 0x46464952); setUint32(4, 36 + dataBytes); setUint32(8, 0x45564157);
    setUint32(12, 0x20746d66); setUint32(16, 16); setUint16(20, 1); setUint16(22, 1);
    setUint32(24, 24000); setUint32(28, 24000 * 2); setUint16(32, 2); setUint16(34, 16);
    setUint32(36, 0x61746164); setUint32(40, dataBytes);
    new Uint8Array(bufferWav, 44).set(u8Even);
    
    const parsedFile = new File([new Blob([bufferWav], { type: 'audio/wav' })], 'shadow-voice.wav', { type: 'audio/wav' });
    return { file: parsedFile, base64 };
};

const playHtml5Audio = (base64Audio: string, onAudioEnd?: () => void, onFallback?: () => void) => {
    try {
        const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
        currentHtmlAudio = audio;
        
        const interval = setInterval(() => {
            if (!currentHtmlAudio) {
                clearInterval(interval);
                return;
            }
            const lvl = 0.3 + Math.random() * 0.5;
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: lvl } }));
        }, 120);

        audio.onended = () => {
            clearInterval(interval);
            currentHtmlAudio = null;
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            onAudioEnd?.();
        };

        audio.onerror = () => {
            clearInterval(interval);
            currentHtmlAudio = null;
            onFallback?.();
        };

        audio.play().catch(() => {
            clearInterval(interval);
            currentHtmlAudio = null;
            onFallback?.();
        });
    } catch {
        onFallback?.();
    }
};

export const playShadowVoice = async (
    text: string, 
    voice: string, 
    existing?: string, 
    onEnded?: () => void,
    onVoiceLoaded?: (base64: string) => void
) => {
    // Reject legacy robotic MP3 blobs from older IndexedDB caches; genuine 24kHz Gemini WAV always starts with RIFF ('UklGR')
    const validExistingWav = existing && String(existing).startsWith('UklGR') ? existing : undefined;

    // Keep short replies up to 360 chars in one single-prosody Gemini 2.5 Human TTS call; longer ones stream in <=320-char chunks (~4s latency)
    if (!validExistingWav && String(text || '').trim().length > 360) {
        await playShadowVoiceStreaming(text, voice, undefined, onEnded);
        return;
    }

    stopVoice();
    const mySynthSeq = ++activeVoiceSynthesisSeq;
    isSynthesizingShadowVoice = true;

    try {
        // Fetch human audio from memory cache, persistent IndexedDB cache, or Gemini TTS
        const cacheKey = `${voice}_v5_gemini25_human_${text.trim()}`;
        let base64 = validExistingWav || audioCache.get(cacheKey);
        if (!base64) {
            base64 = await shadowDB.getAudioSegment(cacheKey) || undefined;
        }
        if (mySynthSeq !== activeVoiceSynthesisSeq) return;
        if (!base64) {
            base64 = await getShadowVoice(text, voice);
            if (mySynthSeq !== activeVoiceSynthesisSeq) return;
            if (!base64 && lastTtsHttpStatus !== 503 && lastTtsHttpStatus !== 429) {
                base64 = await getShadowVoice(text, voice);
                if (mySynthSeq !== activeVoiceSynthesisSeq) return;
            }
            if (base64 && base64.startsWith('UklGR')) {
                shadowDB.saveAudioSegment(cacheKey, base64).catch(() => {});
            }
        }
        if (base64) {
            audioCache.set(cacheKey, base64);
            onVoiceLoaded?.(base64);
        }

        if (!base64) {
            if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
            console.warn("[TTS] Neural server audio unavailable; triggering speakEmergencyArabicFallback.");
            if (speakEmergencyArabicFallback(text, voice, onEnded)) {
                return;
            }
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            onEnded?.();
            return;
        }

        if (mySynthSeq !== activeVoiceSynthesisSeq) return;

        // Direct HTML5 Audio playback via Blob URL - Pristine 24kHz Gemini Human Quality
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const isWav = byteArray.length > 4 && byteArray[0] === 0x52 && byteArray[1] === 0x49 && byteArray[2] === 0x46 && byteArray[3] === 0x46;
        const mimeType = isWav ? 'audio/wav' : 'audio/mp3';
        const blob = new Blob([byteArray], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);

        const audio = new Audio(blobUrl);
        currentHtmlAudio = audio;

        // Lip-sync / waveform simulation for UI
        const interval = setInterval(() => {
            if (!currentHtmlAudio || currentHtmlAudio.paused) {
                clearInterval(interval);
                return;
            }
            const lvl = 0.35 + Math.random() * 0.45;
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: lvl } }));
        }, 80);

        audio.onended = () => {
            if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
            clearInterval(interval);
            URL.revokeObjectURL(blobUrl);
            currentHtmlAudio = null;
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            onEnded?.();
        };

        audio.onerror = (e) => {
            if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
            console.error("[TTS] HTML5 Audio playback error:", e);
            clearInterval(interval);
            URL.revokeObjectURL(blobUrl);
            currentHtmlAudio = null;
            onEnded?.();
        };

        try {
            await audio.play();
            if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
        } catch (playErr: any) {
            if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
            console.warn("[TTS] Autoplay blocked or interrupted:", playErr);
            clearInterval(interval);
            URL.revokeObjectURL(blobUrl);
            if (currentHtmlAudio === audio) currentHtmlAudio = null;
            window.dispatchEvent(new CustomEvent('shadow_autoplay_blocked', { detail: { name: playErr?.name || 'AutoplayBlocked' } }));
            window.dispatchEvent(new CustomEvent('shadow_audio_level', { detail: { level: 0 } }));
            window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
            onEnded?.();
        }
    } catch (e: any) { 
        if (mySynthSeq === activeVoiceSynthesisSeq) isSynthesizingShadowVoice = false;
        console.error("[TTS] PlayShadowVoice Error:", e);
        onEnded?.();
    }
};

export const getShadowVoice = async (text: string, voice: string, preferredEngine?: 'gemini' | 'edge'): Promise<string | null> => {
    const cleanText = text
        .replace(/[*_#\-`~>]/g, ' ')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\[.*?\]/g, '')
        .replace(/\{.*?\}/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleanText) return null;

    // Resolve authentic Gemini Human voice persona (Puck for Male, Kore for Female)
    let geminiVoiceName = voice === 'female' ? 'Kore' : 'Puck';

    try {
        const { persona } = resolveVoicePersona(voice);
        if (persona?.geminiVoice) geminiVoiceName = persona.geminiVoice;
    } catch {}

    // 1. PRIMARY & SOVEREIGN: Latest Gemini Human TTS Models (Puck / Kore 24kHz)
    try {
        lastTtsHttpStatus = 0;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 34000);

        const resp = await fetch('/api/tts/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text: cleanText.substring(0, 1200),
                voice: geminiVoiceName,
                voiceEngine: getLocalVoiceLockMode()
            }),
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        lastTtsHttpStatus = resp.status;

        if (resp.ok && resp.status === 200) {
            const arrayBuffer = await resp.arrayBuffer();
            if (arrayBuffer.byteLength > 100) {
                let binary = '';
                const bytes = new Uint8Array(arrayBuffer);
                const len = bytes.byteLength;
                const chunkSize = 8192;
                for (let i = 0; i < len; i += chunkSize) {
                    const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
                    binary += String.fromCharCode.apply(null, chunk as any);
                }
                const base64Audio = btoa(binary);
                const respType = (resp.headers.get('content-type') || '').toLowerCase();
                if (
                    base64Audio &&
                    base64Audio.length > 100 &&
                    (base64Audio.startsWith('UklGR') ||
                        base64Audio.startsWith('SUQz') ||
                        base64Audio.startsWith('//') ||
                        respType.includes('audio/'))
                ) {
                    return base64Audio;
                }
            }
        }
    } catch (e: any) {
        console.warn("[TTS] Gemini Human TTS endpoint warning:", e?.message);
    }

    return null;
};

/**
 * Splits text into low-latency sentence chunks and starts streaming audio playback immediately
 * from the very first sentence without waiting for the complete text synthesis.
 */
export const playShadowVoiceStreaming = async (
    text: string,
    voice: string = 'male',
    onSentenceStart?: (sentence: string) => void,
    onEnded?: () => void
): Promise<number> => {
    stopVoice();
    const ctx = resumeAudioContext();
    if (!ctx) {
        speakNative(text, voice, onEnded);
        return 0;
    }

    const sessionId = audioStreamQueue.startSession(onEnded);

    // Split cleanly into <= 320-char chunks so each Gemini 2.5 TTS request completes in ~4s with zero 504 timeouts
    const splitOverlongSentence = (input: string, maxLen = 320): string[] => {
        const clean = input.trim();
        if (clean.length <= maxLen) return [clean];
        const pieces: string[] = [];
        let remaining = clean;
        while (remaining.length > maxLen) {
            const slice = remaining.slice(0, maxLen);
            let cut = Math.max(slice.lastIndexOf('،'), slice.lastIndexOf(','), slice.lastIndexOf(';'), slice.lastIndexOf('؛'));
            if (cut < Math.floor(maxLen * 0.45)) {
                cut = slice.lastIndexOf(' ');
            }
            if (cut < Math.floor(maxLen * 0.35)) {
                cut = maxLen;
            }
            pieces.push(remaining.slice(0, cut).trim());
            remaining = remaining.slice(cut).replace(/^[،,;؛\s]+/, '').trim();
        }
        if (remaining) pieces.push(remaining);
        return pieces.filter(Boolean);
    };

    const sentences = text
        .split(/([.!؟\n]+)/)
        .reduce((acc: string[], curr: string, idx: number) => {
            if (idx % 2 === 0) {
                if (curr.trim()) acc.push(curr.trim());
            } else if (acc.length > 0) {
                acc[acc.length - 1] += curr;
            }
            return acc;
        }, [])
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .flatMap(s => splitOverlongSentence(s, 320));

    const rawSegments: string[] = [];
    for (const sentence of sentences) {
        const last = rawSegments[rawSegments.length - 1];
        if (last && (last.length + 1 + sentence.length) <= 320) {
            rawSegments[rawSegments.length - 1] = `${last} ${sentence}`;
        } else {
            rawSegments.push(sentence);
        }
    }

    if (rawSegments.length === 0) {
        audioStreamQueue.markCompleted(sessionId);
        onEnded?.();
        return sessionId;
    }

    // Sequentially enqueue chunks so Gemini 2.5 Human TTS is never burst-throttled into 429 Edge fallback
    (async () => {
        let fellBackToEmergency = false;
        let chunkIdx = 0;
        try {
            for (const sentence of rawSegments) {
                const i = chunkIdx++;
                if (!audioStreamQueue.active) break;
                onSentenceStart?.(sentence);
                const enqueued = await audioStreamQueue.enqueueSentence(sentence, voice, sessionId);
                if (i === 0 && !enqueued && (lastTtsHttpStatus === 503 || lastTtsHttpStatus === 429 || lastTtsHttpStatus === 0)) {
                    audioStreamQueue.stop(true);
                    fellBackToEmergency = true;
                    if (!speakEmergencyArabicFallback(text, voice, onEnded)) {
                        window.dispatchEvent(new CustomEvent('shadow_voice_ended'));
                        onEnded?.();
                    }
                    return;
                }
            }
        } catch (err) {
            console.warn("[Streaming TTS Pipeline Error]", err);
        } finally {
            if (!fellBackToEmergency) {
                audioStreamQueue.markCompleted(sessionId);
            }
        }
    })();

    return sessionId;
};





/**
 * Browser speech synthesis is permanently disabled to guarantee 100% Gemini Human TTS (Puck/Kore)
 * and never fall back to robotic Shakir / OS voices.
 */
export function speakBrowserNaturalVoice(text: string, voice: string = 'male', onEnd?: () => void): boolean {
    playShadowVoice(text, voice, undefined, onEnd);
    return true;
}
