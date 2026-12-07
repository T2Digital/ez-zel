/**
 * Jarvis Sovereign Voice Socket Engine (2026 Full-Duplex Architecture)
 * 
 * Capabilities:
 * 1. 100% Cross-device Compatibility (iOS Safari, Android Chrome, Windows, macOS).
 * 2. Real-time Raw PCM 16kHz audio capture & WebSocket streaming.
 * 3. 24kHz studio-quality streaming playback queue.
 * 4. Native Barge-in / Interruptibility (interrupts assistant when user speaks).
 * 5. Visual Frequency / Volume Analyser (drives 3D living reactive orb).
 * 6. Dual-Mode Failover (Gemini Live native stream + Intelligent Server Audio Pipeline).
 */

export type VoiceSocketState = 'disconnected' | 'connecting' | 'connected' | 'listening' | 'speaking' | 'error';

export interface JarvisVoiceSocketCallbacks {
    onStateChange?: (state: VoiceSocketState) => void;
    onInputTranscript?: (text: string, isFinal?: boolean) => void;
    onOutputTranscript?: (text: string, isFinal?: boolean) => void;
    onVolumeChange?: (rms: number) => void;
    onError?: (error: string) => void;
    onTurnComplete?: () => void;
    onToolCall?: (toolCall: any) => void;
    onModeInfo?: (mode: 'native-live' | 'smart-stream') => void;
}

export interface JarvisLiveConnectOptions {
    userName?: string;
    voicePreference?: 'male' | 'female';
    brandId?: string;
    brandName?: string;
    persona?: string;
    authHeaders?: Record<string, string>;
}

const JARVIS_PCM_WORKLET_CODE = `
class JarvisPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const ch = input[0];
      for (let i = 0; i < ch.length; i++) this.buffer.push(ch[i]);
      if (this.buffer.length >= 2048) {
        const chunk = new Float32Array(this.buffer.splice(0, 2048));
        this.port.postMessage(chunk, [chunk.buffer]);
      }
    }
    return true;
  }
}
registerProcessor('jarvis-pcm-capture-processor', JarvisPcmCaptureProcessor);
`;

function downsampleTo16kHz(buffer: Float32Array, inputRate: number): Int16Array {
    if (inputRate === 16000) {
        const out = new Int16Array(buffer.length);
        for (let i = 0; i < buffer.length; i++) {
            const s = Math.max(-1, Math.min(1, buffer[i]));
            out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        return out;
    }
    const sampleRateRatio = inputRate / 16000;
    const newLength = Math.round(buffer.length / sampleRateRatio);
    const result = new Int16Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < result.length) {
        const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
        let accum = 0, count = 0;
        for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
            accum += buffer[i];
            count++;
        }
        const avg = count > 0 ? accum / count : 0;
        const s = Math.max(-1, Math.min(1, avg));
        result[offsetResult] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        offsetResult++;
        offsetBuffer = nextOffsetBuffer;
    }
    return result;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

class JarvisVoiceSocketService {
    private ws: WebSocket | null = null;
    private audioContext: AudioContext | null = null;
    private playbackContext: AudioContext | null = null;
    private mediaStream: MediaStream | null = null;
    private processorNode: ScriptProcessorNode | null = null;
    private workletNode: AudioWorkletNode | null = null;
    private workletUrl: string | null = null;
    private analyserNode: AnalyserNode | null = null;
    private playbackNodes: AudioBufferSourceNode[] = [];
    private nextStartTime = 0;
    private isConnected = false;
    private isSpeaking = false;
    private callbacks: JarvisVoiceSocketCallbacks = {};
    private volumeInterval: any = null;
    private userInterrupted = false;

    public setCallbacks(cbs: JarvisVoiceSocketCallbacks) {
        this.callbacks = { ...this.callbacks, ...cbs };
    }

    public async connect(
        userNameOrOpts: string | JarvisLiveConnectOptions = 'ماستر تيتو',
        voicePreferenceArg: 'male' | 'female' = 'male'
    ): Promise<boolean> {
        const opts: JarvisLiveConnectOptions =
            typeof userNameOrOpts === 'string'
                ? { userName: userNameOrOpts, voicePreference: voicePreferenceArg }
                : userNameOrOpts || {};
        const userName = opts.userName || 'ماستر تيتو';
        const voicePreference = opts.voicePreference || 'male';
        const brandId = opts.brandId || '';
        const brandName = opts.brandName || '';
        const persona = opts.persona || 'visitor';

        this.disconnect();
        this.callbacks.onStateChange?.('connecting');

        try {
            // 0. Request signed short-lived Live session ticket
            const tokenRes = await fetch('/api/gemini/live-token', {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    ...(opts.authHeaders || {}),
                },
                body: JSON.stringify({ brandId, brandName, persona }),
            });
            const tokenData = await tokenRes.json().catch(() => ({}));
            if (!tokenRes.ok || !tokenData?.ticket) {
                throw new Error(tokenData?.error || 'تعذر الحصول على تذكرة الاتصال الحي');
            }

            // 1. Request microphone stream with clean voice constraints
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1
                }
            });
            this.mediaStream = stream;

            // 2. Initialize Web Audio Contexts
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            this.audioContext = new AudioCtx({ sampleRate: 16000 });
            this.playbackContext = new AudioCtx({ sampleRate: 24000 });

            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            if (this.playbackContext.state === 'suspended') {
                await this.playbackContext.resume();
            }
            this.nextStartTime = this.playbackContext.currentTime;

            // 3. Setup Mic Analyser for reactive visuals & Barge-in VAD
            const source = this.audioContext.createMediaStreamSource(stream);
            this.analyserNode = this.audioContext.createAnalyser();
            this.analyserNode.fftSize = 256;
            source.connect(this.analyserNode);

            this.startVolumeTracker();

            // 4. Construct authenticated WebSocket URL
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = window.location.host;
            const params = new URLSearchParams({
                ticket: String(tokenData.ticket),
                voice: voicePreference,
                user: userName,
                brandName,
                persona,
            });
            const wsUrl = `${protocol}//${host}/api/gemini/live?${params.toString()}`;

            // 5. Connect WebSocket
            const ws = new WebSocket(wsUrl);
            this.ws = ws;

            const processPcmFloatChunk = (inputChannel: Float32Array, inputRate: number) => {
                if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
                let sum = 0;
                for (let i = 0; i < inputChannel.length; i++) {
                    sum += inputChannel[i] * inputChannel[i];
                }
                const rms = Math.sqrt(sum / Math.max(1, inputChannel.length));
                if (rms > 0.08 && this.isSpeaking) {
                    this.interruptPlayback();
                    this.ws.send(JSON.stringify({ interrupted: true }));
                }
                const pcm16 = downsampleTo16kHz(inputChannel, inputRate);
                const base64Audio = arrayBufferToBase64(pcm16.buffer as ArrayBuffer);
                this.ws.send(JSON.stringify({ audio: base64Audio }));
            };

            ws.onopen = async () => {
                this.isConnected = true;
                this.callbacks.onStateChange?.('connected');
                if (!this.audioContext) return;
                const inputRate = this.audioContext.sampleRate;

                // Prefer off-thread AudioWorklet capture; fall back cleanly to ScriptProcessorNode
                if (this.audioContext.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
                    try {
                        const blob = new Blob([JARVIS_PCM_WORKLET_CODE], { type: 'application/javascript' });
                        const workletUrl = URL.createObjectURL(blob);
                        this.workletUrl = workletUrl;
                        await this.audioContext.audioWorklet.addModule(workletUrl);
                        if (!this.audioContext || !this.isConnected) return;
                        const workletNode = new AudioWorkletNode(this.audioContext, 'jarvis-pcm-capture-processor');
                        workletNode.port.onmessage = (ev) => {
                            if (ev.data) processPcmFloatChunk(ev.data as Float32Array, inputRate);
                        };
                        source.connect(workletNode);
                        this.workletNode = workletNode;
                        return;
                    } catch (workletErr) {
                        console.warn('[Jarvis Voice] AudioWorklet unavailable, falling back to ScriptProcessor:', workletErr);
                    }
                }

                const processor = this.audioContext.createScriptProcessor(4096, 1, 1);
                this.processorNode = processor;
                processor.onaudioprocess = (event) => {
                    processPcmFloatChunk(event.inputBuffer.getChannelData(0), inputRate);
                };
                source.connect(processor);
                processor.connect(this.audioContext.destination);
            };

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.status === 'connected') {
                        this.callbacks.onModeInfo?.(msg.mode === 'smart-stream' ? 'smart-stream' : 'native-live');
                        this.callbacks.onStateChange?.('listening');
                    } else if (msg.interrupted) {
                        this.interruptPlayback();
                    } else if (msg.audio) {
                        this.enqueuePcmAudio(msg.audio);
                    } else if (msg.inputTranscript) {
                        this.callbacks.onInputTranscript?.(msg.inputTranscript, true);
                    } else if (msg.outputTranscript) {
                        this.callbacks.onOutputTranscript?.(msg.outputTranscript, true);
                    } else if (msg.toolCall) {
                        this.callbacks.onToolCall?.(msg.toolCall);
                    } else if (msg.turnComplete) {
                        this.callbacks.onTurnComplete?.();
                        this.isSpeaking = false;
                        this.callbacks.onStateChange?.('listening');
                    } else if (msg.error) {
                        console.warn('[Jarvis Voice Socket Warning]:', msg.error);
                        this.callbacks.onError?.(msg.error);
                    }
                } catch (err: any) {
                    console.error('[Jarvis Voice Socket Parse Error]:', err);
                }
            };

            ws.onerror = (e) => {
                console.error('[Jarvis Voice Socket Error]:', e);
                this.callbacks.onError?.('تعذر الاتصال بخادم الصوت المباشر');
                this.callbacks.onStateChange?.('error');
            };

            ws.onclose = () => {
                this.isConnected = false;
                this.callbacks.onStateChange?.('disconnected');
                this.cleanup();
            };

            return true;
        } catch (err: any) {
            console.error('[Jarvis Voice Init Failed]:', err);
            this.callbacks.onError?.(err?.message || 'فشل فتح المايك أو الاتصال');
            this.callbacks.onStateChange?.('error');
            this.cleanup();
            return false;
        }
    }

    public sendTextMessage(text: string) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ text }));
        }
    }

    public sendToolResponse(functionResponses: any[]) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
        }
    }

    public sendVideoFrame(base64Jpeg: string) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN && base64Jpeg) {
            this.ws.send(JSON.stringify({ video: base64Jpeg }));
        }
    }

    public interruptPlayback(silent: boolean = false) {
        this.userInterrupted = true;
        this.playbackNodes.forEach((node) => {
            try {
                node.stop();
                node.disconnect();
            } catch {}
        });
        this.playbackNodes = [];
        if (this.playbackContext) {
            this.nextStartTime = this.playbackContext.currentTime;
        }
        this.isSpeaking = false;
        if (!silent) {
            this.callbacks.onStateChange?.('listening');
        }
    }

    private enqueuePcmAudio(base64Pcm: string) {
        if (!this.playbackContext) return;
        this.isSpeaking = true;
        this.callbacks.onStateChange?.('speaking');

        try {
            const binary = atob(base64Pcm);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const int16 = new Int16Array(bytes.buffer);
            const float32 = new Float32Array(int16.length);
            for (let i = 0; i < int16.length; i++) {
                float32[i] = int16[i] / 32768.0;
            }

            const audioBuffer = this.playbackContext.createBuffer(1, float32.length, 24000);
            audioBuffer.getChannelData(0).set(float32);

            const sourceNode = this.playbackContext.createBufferSource();
            sourceNode.buffer = audioBuffer;
            sourceNode.connect(this.playbackContext.destination);

            const now = this.playbackContext.currentTime;
            const startTime = Math.max(now, this.nextStartTime);
            sourceNode.start(startTime);
            this.nextStartTime = startTime + audioBuffer.duration;
            this.playbackNodes.push(sourceNode);

            sourceNode.onended = () => {
                const idx = this.playbackNodes.indexOf(sourceNode);
                if (idx !== -1) this.playbackNodes.splice(idx, 1);
                if (this.playbackNodes.length === 0) {
                    this.isSpeaking = false;
                    this.callbacks.onStateChange?.('listening');
                }
            };
        } catch (err) {
            console.error('[Playback PCM Error]:', err);
        }
    }

    private startVolumeTracker() {
        if (this.volumeInterval) clearInterval(this.volumeInterval);
        const dataArray = new Uint8Array(this.analyserNode ? this.analyserNode.frequencyBinCount : 0);

        this.volumeInterval = setInterval(() => {
            if (!this.analyserNode || !this.isConnected) return;
            this.analyserNode.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            const normalized = Math.min(1, avg / 128);
            this.callbacks.onVolumeChange?.(normalized);
        }, 50);
    }

    public disconnect() {
        if (this.ws) {
            try {
                this.ws.close();
            } catch {}
            this.ws = null;
        }
        this.cleanup();
    }

    private cleanup() {
        if (this.volumeInterval) {
            clearInterval(this.volumeInterval);
            this.volumeInterval = null;
        }
        if (this.workletNode) {
            try {
                this.workletNode.disconnect();
            } catch {}
            this.workletNode = null;
        }
        if (this.workletUrl) {
            try {
                URL.revokeObjectURL(this.workletUrl);
            } catch {}
            this.workletUrl = null;
        }
        if (this.processorNode) {
            try {
                this.processorNode.disconnect();
            } catch {}
            this.processorNode = null;
        }
        if (this.mediaStream) {
            try {
                this.mediaStream.getTracks().forEach((t) => t.stop());
            } catch {}
            this.mediaStream = null;
        }
        this.interruptPlayback(true);
        if (this.audioContext && this.audioContext.state !== 'closed') {
            try {
                this.audioContext.close();
            } catch {}
            this.audioContext = null;
        }
        if (this.playbackContext && this.playbackContext.state !== 'closed') {
            try {
                this.playbackContext.close();
            } catch {}
            this.playbackContext = null;
        }
        this.isConnected = false;
        this.callbacks.onStateChange?.('disconnected');
    }

    public get active(): boolean {
        return this.isConnected;
    }
}

export const jarvisVoiceSocket = new JarvisVoiceSocketService();
