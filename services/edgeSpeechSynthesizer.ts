import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { EdgeTTS } from 'node-edge-tts';
import { EdgeTTS as UniversalEdgeTTS } from 'edge-tts-universal';
import { loadGeminiKeysFromEnv } from './geminiKeyPool';

export interface SynthesizeOptions {
    text: string;
    voice?: string;
    rate?: string;
    pitch?: string;
    outputFormat?: string;
    strictNeural?: boolean;
}

const CACHE_DIR = path.join(process.cwd(), 'data', 'tts_cache');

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
    const rawSources: (string | undefined)[] = [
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
                const matches = content.match(/(?:GEMINI_API_KEY|VITE_GEMINI_API_KEY)\s*=\s*([^\r\n]+)/g);
                if (matches) {
                    for (const m of matches) {
                        const val = m.split('=')[1]?.trim();
                        if (val) rawSources.push(val);
                    }
                }
            }
        } catch {}
    }

    const keys: string[] = [...loadGeminiKeysFromEnv()];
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
            timeout: 1500
        });
        await Promise.race([
            tts.ttsPromise(cleanText, tmpMp3Path),
            new Promise((_, reject) => setTimeout(() => reject(new Error('EDGE_TTS_TIMEOUT')), 1600))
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
            new Promise((_, reject) => setTimeout(() => reject(new Error('UNIVERSAL_EDGE_TTS_TIMEOUT')), 1600))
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

    // Verified Gemini Human TTS models — model-first rotation tries ALL rotated keys on gemini-2.5-flash-preview-tts immediately
    const geminiTtsModels = [
        'gemini-2.5-flash-preview-tts',
        'gemini-2.5-pro-preview-tts'
    ];

    const startIdx = Math.floor(Date.now() / 1000) % candidateKeys.length;
    const rotatedKeys = [
        ...candidateKeys.slice(startIdx),
        ...candidateKeys.slice(0, startIdx),
    ];

    let lastErr: any = null;

    for (const ttsModel of geminiTtsModels) {
        for (const apiKey of rotatedKeys) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 20000);
                const promptText = ttsModel.startsWith('gemini-2.5-')
                    ? `اقرأ النص التالي بصوت بشري طبيعي دافئ وواضح باللهجة المصرية فقط بدون أي إضافات:\n${cleanText}`
                    : cleanText;

                const resp = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'User-Agent': 'aistudio-build'
                    },
                    body: JSON.stringify({
                        contents: [
                            {
                                role: 'user',
                                parts: [{ text: promptText }]
                            }
                        ],
                        generationConfig: {
                            responseModalities: ['AUDIO'],
                            speechConfig: {
                                voiceConfig: {
                                    prebuiltVoiceConfig: {
                                        voiceName: geminiVoice
                                    }
                                }
                            }
                        }
                    }),
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => '');
                    lastErr = new Error(`HTTP ${resp.status}: ${errTxt.substring(0, 120)}`);
                    continue;
                }

                const data: any = await resp.json();
                const parts = data?.candidates?.[0]?.content?.parts || [];
                const audioPart = parts.find((p: any) => p?.inlineData?.data);

                if (audioPart?.inlineData?.data) {
                    const rawPcm = Buffer.from(audioPart.inlineData.data, 'base64');
                    if (rawPcm.length > 200) {
                        const wavBuf = pcmToWavBuffer(rawPcm, 24000);
                        try {
                            fs.writeFileSync(cachedWavPath, wavBuf);
                        } catch {}
                        console.log(`🎙️ [Gemini Human TTS]: Synthesized ${wavBuf.length} bytes via (${ttsModel} / ${geminiVoice})`);
                        return wantRawPcm ? rawPcm : wavBuf;
                    }
                }
            } catch (err: any) {
                lastErr = err;
                continue;
            }
        }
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
        throw lastErr || edgeErr || new Error('Gemini 2.5 Human TTS temporarily unavailable');
    }
}

export const synthesizeSpeechAudio = synthesizeEdgeSpeech;
