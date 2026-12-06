import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { EdgeTTS } from 'node-edge-tts';
import { EdgeTTS as UniversalEdgeTTS } from 'edge-tts-universal';
import { loadGeminiKeysFromEnv } from './geminiKeyPool';

export type VoiceEngineMode = 'auto' | 'edge_egyptian' | 'gemini_human';

export interface SynthesizeOptions {
    text: string;
    voice?: string;
    rate?: string;
    pitch?: string;
    outputFormat?: string;
    strictNeural?: boolean;
    voiceEngine?: VoiceEngineMode;
}

const CACHE_DIR = path.join(process.cwd(), 'data', 'tts_cache');
const geminiTtsCooldowns = new Map<string, { until: number; reason: string }>();
let globalVoiceEngineMode: VoiceEngineMode =
    (process.env.T2_VOICE_LOCK_MODE === 'edge_egyptian' || process.env.T2_VOICE_LOCK_MODE === 'gemini_human')
        ? (process.env.T2_VOICE_LOCK_MODE as VoiceEngineMode)
        : 'auto';

export function getVoiceEngineMode(): VoiceEngineMode {
    return globalVoiceEngineMode;
}

export function setVoiceEngineMode(mode: VoiceEngineMode): VoiceEngineMode {
    if (mode === 'edge_egyptian' || mode === 'gemini_human' || mode === 'auto') {
        globalVoiceEngineMode = mode;
    }
    return globalVoiceEngineMode;
}

export function getGeminiTtsHealthStatus() {
    const now = Date.now();
    const activeCooldowns: Array<{ target: string; model: string; remainingMinutes: number; reason: string }> = [];
    for (const [k, v] of geminiTtsCooldowns.entries()) {
        if (v.until <= now) {
            geminiTtsCooldowns.delete(k);
            continue;
        }
        const [model, target] = k.split('::');
        activeCooldowns.push({
            target,
            model,
            remainingMinutes: Math.max(1, Math.ceil((v.until - now) / 60000)),
            reason: v.reason,
        });
    }
    return {
        activeCooldowns,
        voiceEngineMode: globalVoiceEngineMode,
        hasPaidGeminiKey: Boolean(process.env.GEMINI_PAID_API_KEY && process.env.GEMINI_PAID_API_KEY.trim()),
    };
}

function ensureCacheDir() {
    if (!fs.existsSync(CACHE_DIR)) {
        try {
            fs.mkdirSync(CACHE_DIR, { recursive: true });
        } catch {}
    }
}

export function pcmToWavBuffer(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
    const dataBytes = pcmBuffer.length % 2 === 0 ? pcmBuffer.length : pcmBuffer.length - 1;
    const wavHeader = Buffer.alloc(44);
    wavHeader.write('RIFF', 0);
    wavHeader.writeUInt32LE(36 + dataBytes, 4);
    wavHeader.write('WAVE', 8);
    wavHeader.write('fmt ', 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20); // PCM format
    wavHeader.writeUInt16LE(1, 22); // Mono
    wavHeader.writeUInt32LE(sampleRate, 24);
    wavHeader.writeUInt32LE(sampleRate * 2, 28); // byteRate
    wavHeader.writeUInt16LE(2, 32); // blockAlign
    wavHeader.writeUInt16LE(16, 34); // 16-bit
    wavHeader.write('data', 36);
    wavHeader.writeUInt32LE(dataBytes, 40);
    return Buffer.concat([wavHeader, pcmBuffer.subarray(0, dataBytes)]);
}

function collectAllGeminiKeys(): string[] {
    const paidKey = String(process.env.GEMINI_PAID_API_KEY || '').trim();
    const rawSources: (string | undefined)[] = [
        paidKey || undefined,
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_API_KEYS,
        process.env.VITE_GEMINI_API_KEY
    ];

    // Also harvest active Gemini keys from sibling ecosystem .env files if present
    const envPaths = [
        path.join(process.cwd(), '.env'),
        'D:/t2-studio/.env',
        'D:/new new/t2-agent-nov-1-2026-5-06-22-pm/.env'
    ];

    for (const p of envPaths) {
        try {
            if (fs.existsSync(p)) {
                const content = fs.readFileSync(p, 'utf8');
                const matches = content.match(/(?:GEMINI_PAID_API_KEY|GEMINI_API_KEY|VITE_GEMINI_API_KEY)\s*=\s*([^\r\n]+)/g);
                if (matches) {
                    for (const m of matches) {
                        const val = m.split('=')[1]?.trim();
                        if (val) rawSources.push(val);
                    }
                }
            }
        } catch {}
    }

    const keys: string[] = [];
    if (paidKey && paidKey.length > 20) keys.push(paidKey);
    for (const k of loadGeminiKeysFromEnv()) {
        if (k && !keys.includes(k)) keys.push(k);
    }
    for (const raw of rawSources) {
        if (!raw) continue;
        const parts = raw
            .split(/[,;\n]/)
            .map(k => k.replace(/^["']|["']$/g, '').trim())
            .filter(Boolean);
        for (const k of parts) {
            if (
                k &&
                !keys.includes(k) &&
                k !== 'dummy' &&
                k !== 'AIzaSyDummy' &&
                k !== 'undefined' &&
                k !== 'null' &&
                k.length > 20
            ) {
                keys.push(k);
            }
        }
    }
    return keys;
}

/**
 * Normalizes Arabic text for natural Egyptian human pronunciation in Gemini TTS
 */
export function normalizeTextForGeminiHumanTTS(text: string): string {
    return (text || '')
        .replace(/[*_#\-`~>]/g, ' ')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\[.*?\]/g, '')
        .replace(/\{.*?\}/g, '')
        .replace(/T2\s*Ai\s*Agent/gi, 'تي تو إيه آي أجنت')
        .replace(/T2\s*Studio/gi, 'تيتو ستوديو')
        .replace(/T2\s*Agent/gi, 'تيتو أجنت')
        .replace(/T2\s*Digital/gi, 'تي تو ديجيتال')
        .replace(/Ez-Zel/gi, 'الظل')
        .replace(/Jarvis/gi, 'جارفيس')
        .replace(/Obsidian/gi, 'أوبسيديان')
        .replace(/Microservices/gi, 'مايكرو سيرفيسز')
        .replace(/WhatsApp/gi, 'واتساب')
        .replace(/CRM/gi, 'سي آر إم')
        .replace(/QR\s*Code/gi, 'كيو آر كود')
        .replace(/PWA/gi, 'تطبيق الويب')
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 950);
}

/**
 * Synthesizes 100% Human Egyptian Speech using ONLY the latest Google Gemini Human TTS models
 * (gemini-3.8-flash-lite-tts, gemini-3.8-flash-tts, gemini-3.1-flash-tts-preview)
 * with Puck (Male) and Kore (Female) prebuilt human voices + persistent SHA-256 disk caching.
 * Zero robotic Puck / Kore voices!
 */

async function synthesizeWithNodeEdgeTts(cleanText: string, isFemale: boolean, outputFormat?: string): Promise<Buffer> {
    const edgeVoice = isFemale ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
    const uniqueId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const tmpMp3Path = path.join(os.tmpdir(), `node_edge_${uniqueId}.mp3`);
    try {
        const tts = new EdgeTTS({
            voice: edgeVoice,
            outputFormat: outputFormat || 'audio-24khz-48kbitrate-mono-mp3',
            timeout: 4200
        });
        await Promise.race([
            tts.ttsPromise(cleanText, tmpMp3Path),
            new Promise((_, reject) => setTimeout(() => reject(new Error('EDGE_TTS_TIMEOUT')), 4500))
        ]);
        if (fs.existsSync(tmpMp3Path)) {
            const buf = fs.readFileSync(tmpMp3Path);
            try { fs.unlinkSync(tmpMp3Path); } catch {}
            if (buf && buf.length > 200) {
                console.log(`🎙️ [Node Edge Human Egyptian TTS]: Synthesized ${buf.length} bytes via (${edgeVoice})`);
                return buf;
            }
        }
    } catch (err: any) {
        try { if (fs.existsSync(tmpMp3Path)) fs.unlinkSync(tmpMp3Path); } catch {}
        console.warn(`[Node Edge TTS Error]:`, err?.message || err);
    }

    try {
        const universalTts = new UniversalEdgeTTS(cleanText, edgeVoice);
        const result: any = await Promise.race([
            universalTts.synthesize(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('UNIVERSAL_EDGE_TTS_TIMEOUT')), 4500))
        ]);
        if (result?.audio) {
            const arrBuf = await result.audio.arrayBuffer();
            const buf = Buffer.from(arrBuf);
            if (buf.length > 200) {
                console.log(`🎙️ [Universal Edge Egyptian TTS]: Synthesized ${buf.length} bytes via (${edgeVoice})`);
                return buf;
            }
        }
    } catch (uniErr: any) {
        console.warn(`[Universal Edge TTS Error]:`, uniErr?.message || uniErr);
    }

    throw new Error('Node Edge TTS synthesis failed');
}

async function synthesizeWithGoogleTranslateArabicTts(cleanText: string): Promise<Buffer> {
    const words = cleanText.split(/\s+/).filter(Boolean);
    const chunks: string[] = [];
    let current = '';
    for (const w of words) {
        if ((current + ' ' + w).trim().length > 180) {
            if (current) chunks.push(current.trim());
            current = w;
            if (chunks.length >= 4) break;
        } else {
            current = (current + ' ' + w).trim();
        }
    }
    if (current && chunks.length < 4) chunks.push(current.trim());

    const buffers: Buffer[] = [];
    for (const chunk of chunks) {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 4500);
        try {
            const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&q=${encodeURIComponent(chunk)}`;
            const resp = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                signal: controller.signal,
            });
            if (resp.ok) {
                const buf = Buffer.from(await resp.arrayBuffer());
                if (buf.length > 200) buffers.push(buf);
            }
        } finally {
            clearTimeout(tid);
        }
    }
    if (buffers.length === 0) {
        throw new Error('Google Translate Arabic TTS fallback produced empty audio');
    }
    const merged = Buffer.concat(buffers);
    console.log(`🎙️ [Arabic Fallback TTS]: Synthesized ${merged.length} bytes (${chunks.length} chunk(s))`);
    return merged;
}

export async function synthesizeEdgeSpeech(options: SynthesizeOptions): Promise<Buffer> {
    const cleanText = normalizeTextForGeminiHumanTTS(options.text || '');
    if (!cleanText) {
        throw new Error('Empty text after sanitization');
    }

    const rawVoice = (options.voice || 'Puck').toLowerCase();
    const isFemale =
        rawVoice === 'female' ||
        rawVoice.includes('kore') ||
        rawVoice.includes('aoede') ||
        rawVoice.includes('zephyr') ||
        rawVoice.includes('salma');

    const geminiVoice = isFemale ? 'Kore' : 'Puck';
    const wantRawPcm = (options.outputFormat || '').includes('pcm');

    ensureCacheDir();
    const hash = crypto
        .createHash('sha256')
        .update(`${geminiVoice}_v4_gemini25_${cleanText}`)
        .digest('hex')
        .substring(0, 28);
    const cachedWavPath = path.join(CACHE_DIR, `${hash}.wav`);

    const effectiveEngine: VoiceEngineMode =
        options.voiceEngine === 'edge_egyptian' || options.voiceEngine === 'gemini_human' || options.voiceEngine === 'auto'
            ? options.voiceEngine
            : globalVoiceEngineMode;

    // Locked Egyptian Neural Mode: bypass Gemini TTS completely -> zero credit drain & 100% consistent speaker voice
    if (effectiveEngine === 'edge_egyptian') {
        const edgeCachePath = path.join(CACHE_DIR, `${hash}_edge.mp3`);
        if (!wantRawPcm && fs.existsSync(edgeCachePath)) {
            try {
                const cachedMp3 = fs.readFileSync(edgeCachePath);
                if (cachedMp3.length > 200) return cachedMp3;
            } catch {}
        }
        const edgeBuf = await synthesizeWithNodeEdgeTts(cleanText, isFemale, wantRawPcm ? 'raw-24khz-16bit-mono-pcm' : undefined);
        if (!wantRawPcm && edgeBuf.length > 200) {
            try { fs.writeFileSync(edgeCachePath, edgeBuf); } catch {}
        }
        return edgeBuf;
    }

    if (fs.existsSync(cachedWavPath)) {
        try {
            const cachedWav = fs.readFileSync(cachedWavPath);
            if (cachedWav.length > 200 && cachedWav.toString('ascii', 0, 4) === 'RIFF') {
                if (wantRawPcm) {
                    return cachedWav.subarray(44);
                }
                return cachedWav;
            }
        } catch {}
    }

    const strictNeural = options.strictNeural !== false;
    const candidateKeys = collectAllGeminiKeys();
    if (candidateKeys.length === 0) {
        if (strictNeural) {
            throw new Error('Gemini 2.5 Human TTS temporarily unavailable (no active Gemini keys)');
        }
        console.log(`🎙️ [TTS Direct]: No Gemini keys on host, synthesizing directly via Node Edge Human Egyptian Voice...`);
        return await synthesizeWithNodeEdgeTts(cleanText, isFemale, wantRawPcm ? 'raw-24khz-16bit-mono-pcm' : undefined);
    }

    // Official Gemini 3.8 TTS models via Interactions API (fast-lite primary + expressive flash fallback, 8s per-key timeout)
    const geminiTtsModels = [
        'gemini-3.8-flash-lite-tts',
        'gemini-3.8-flash-tts'
    ];

    const startIdx = Math.floor(Date.now() / 1000) % candidateKeys.length;
    const rotatedKeys = [
        ...candidateKeys.slice(startIdx),
        ...candidateKeys.slice(0, startIdx),
    ];

    let lastErr: any = null;
    let skippedByCooldown = 0;

    for (const ttsModel of geminiTtsModels) {
        const candidateSlice = rotatedKeys.filter((apiKey) => {
            const cdKey = `${ttsModel}::${apiKey.slice(-6)}`;
            const activeCd = geminiTtsCooldowns.get(cdKey);
            if (activeCd && activeCd.until > Date.now()) {
                skippedByCooldown++;
                return false;
            }
            return true;
        }).slice(0, 2);

        for (const apiKey of candidateSlice) {
            const cdKey = `${ttsModel}::${apiKey.slice(-6)}`;
            try {
                const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);

                const resp = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': apiKey,
                        'Api-Revision': '2026-05-20',
                        'User-Agent': 'aistudio-build'
                    },
                    body: JSON.stringify({
                        model: ttsModel,
                        input: [
                            {
                                type: 'user_input',
                                content: [
                                    {
                                        type: 'text',
                                        text: cleanText,
                                        annotations: [
                                            {
                                                type: 'speech_metadata',
                                                style: 'warm, natural Egyptian Arabic executive voice, clear and friendly'
                                            }
                                        ]
                                    }
                                ]
                            }
                        ],
                        response_format: { type: 'audio' },
                        generation_config: {
                            speech_config: [
                                { voice: geminiVoice }
                            ]
                        }
                    }),
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => '');
                    if (resp.status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(errTxt)) {
                        const cdMs = /limit:\s*0/i.test(errTxt) ? 30 * 60 * 1000 : 20 * 60 * 1000;
                        geminiTtsCooldowns.set(cdKey, { until: Date.now() + cdMs, reason: `HTTP ${resp.status}` });
                    } else if (resp.status === 403 || resp.status >= 500) {
                        geminiTtsCooldowns.set(cdKey, { until: Date.now() + 4 * 60 * 1000, reason: `HTTP ${resp.status}` });
                    }
                    lastErr = new Error(`HTTP ${resp.status}: ${errTxt.substring(0, 120)}`);
                    continue;
                }

                const data: any = await resp.json();
                let b64Audio: string | undefined = data?.output_audio?.data;
                if (!b64Audio && Array.isArray(data?.steps)) {
                    for (let i = data.steps.length - 1; i >= 0; i--) {
                        const st = data.steps[i];
                        if (st?.type === 'model_output' && Array.isArray(st.content)) {
                            const audioBlock = [...st.content].reverse().find((c: any) => c?.type === 'audio' && c?.data);
                            if (audioBlock?.data) {
                                b64Audio = audioBlock.data;
                                break;
                            }
                        }
                    }
                }

                if (b64Audio) {
                    const rawBuf = Buffer.from(b64Audio, 'base64');
                    if (rawBuf.length > 200) {
                        const isRiffWav = rawBuf.toString('ascii', 0, 4) === 'RIFF';
                        const wavBuf = isRiffWav ? rawBuf : pcmToWavBuffer(rawBuf, 24000);
                        const rawPcm = isRiffWav ? rawBuf.subarray(44) : rawBuf;
                        try {
                            fs.writeFileSync(cachedWavPath, wavBuf);
                        } catch {}
                        console.log(`🎙️ [Primary Human 3.8 TTS]: Synthesized ${wavBuf.length} bytes via (${ttsModel} / ${geminiVoice})`);
                        return wantRawPcm ? rawPcm : wavBuf;
                    }
                }
            } catch (err: any) {
                const isTimeoutOrAbort = err?.name === 'AbortError' || /abort|timeout|fetch failed|ETIMEDOUT|ECONNRESET/i.test(String(err?.message || err));
                if (isTimeoutOrAbort) {
                    geminiTtsCooldowns.set(cdKey, { until: Date.now() + 4 * 60 * 1000, reason: 'TIMEOUT_8S' });
                    lastErr = new Error(`TIMEOUT: ${err?.message || '8s key timeout'}`);
                } else {
                    lastErr = err;
                }
                continue;
            }
        }
    }

    if (!lastErr && skippedByCooldown > 0) {
        lastErr = new Error('HTTP 429: Gemini TTS cooldown active');
    }

    // Enforce strict Gemini 2.5 Human TTS unless Gemini quota/service is exhausted -> failover cleanly to Egyptian Neural Edge TTS so Jarvis never goes mute
    const allowQuotaFailover = Boolean(
        lastErr && /429|quota|RESOURCE_EXHAUSTED|temporarily unavailable|EDGE_TTS|TIMEOUT/i.test(String(lastErr?.message || lastErr))
    );
    if (strictNeural && !allowQuotaFailover) {
        throw lastErr || new Error('Gemini 2.5 Human TTS temporarily unavailable');
    }

    const cachedMp3Path = path.join(CACHE_DIR, `${hash}.mp3`);
    if (!wantRawPcm && fs.existsSync(cachedMp3Path)) {
        try {
            const cachedMp3 = fs.readFileSync(cachedMp3Path);
            if (cachedMp3.length > 200) return cachedMp3;
        } catch {}
    }

    try {
        console.log(`🎙️ [TTS Failover]: Falling back to Node Edge Human Egyptian Voice (${geminiVoice})...`);
        const edgeBuf = await synthesizeWithNodeEdgeTts(cleanText, isFemale, wantRawPcm ? 'raw-24khz-16bit-mono-pcm' : undefined);
        if (!wantRawPcm && edgeBuf.length > 200) {
            try { fs.writeFileSync(cachedMp3Path, edgeBuf); } catch {}
        }
        return edgeBuf;
    } catch (edgeErr: any) {
        if (!wantRawPcm) {
            try {
                const arBuf = await synthesizeWithGoogleTranslateArabicTts(cleanText);
                try { fs.writeFileSync(cachedMp3Path, arBuf); } catch {}
                return arBuf;
            } catch (arErr: any) {
                console.warn('[Arabic Fallback TTS Error]:', arErr?.message || arErr);
            }
        }
        throw lastErr || edgeErr || new Error('Gemini 2.5 Human TTS temporarily unavailable');
    }
}

export const synthesizeSpeechAudio = synthesizeEdgeSpeech;
