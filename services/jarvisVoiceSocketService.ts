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
    onIdleTimeout?: () => void;
}

export interface JarvisLiveConnectOptions {
    userName?: string;
    voicePreference?: 'male' | 'female';
    brandId?: string;
    brandName?: string;
    persona?: string;
    authHeaders?: Record<string, string>;
    resumeHandle?: string;
    idleTimeoutMs?: number;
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

const JARVIS_PCM_PLAYBACK_WORKLET_CODE = `
class JarvisPcmPlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ring = new Float32Array(24000 * 30);
    this.readIdx = 0;
    this.writeIdx = 0;
    this.available = 0;
    this.wasPlaying = false;
    this.port.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg) return;
      if (msg.type === 'clear') {
        this.readIdx = 0;
        this.writeIdx = 0;
        this.available = 0;
        if (this.wasPlaying) {
          this.wasPlaying = false;
          this.port.postMessage({ type: 'drained' });
        }
        return;
      }
      if (msg.type === 'samples' && msg.samples) {
        const samples = msg.samples;
        const len = this.ring.length;
        for (let i = 0; i < samples.length; i++) {
          this.ring[this.writeIdx] = samples[i];
          this.writeIdx = (this.writeIdx + 1) % len;
          if (this.available < len) {
            this.available++;
          } else {
            this.readIdx = (this.readIdx + 1) % len;
          }
        }
        if (!this.wasPlaying && this.available > 0) {
          this.wasPlaying = true;
          this.port.postMessage({ type: 'playing' });
        }
      }
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0]?.[0];
    if (!out) return true;
    const len = this.ring.length;
    for (let i = 0; i < out.length; i++) {
      if (this.available > 0) {
        out[i] = this.ring[this.readIdx];
        this.readIdx = (this.readIdx + 1) % len;
        this.available--;
      } else {
        out[i] = 0;
      }
    }
    if (this.wasPlaying && this.available === 0) {
      this.wasPlaying = false;
      this.port.postMessage({ type: 'drained' });
    }
    return true;
  }
}
registerProcessor('jarvis-pcm-playback-processor', JarvisPcmPlaybackProcessor);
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
    private playbackWorkletNode: AudioWorkletNode | null = null;
    private playbackWorkletUrl: string | null = null;
    private analyserNode: AnalyserNode | null = null;
    private playbackNodes: AudioBufferSourceNode[] = [];
    private nextStartTime = 0;
    private isConnected = false;
    private isSpeaking = false;
    private callbacks: JarvisVoiceSocketCallbacks = {};
    private volumeInterval: any = null;
    private idleCheckInterval: any = null;
    private lastActivityAt = Date.now();
    private lastResumeHandle = '';
    private lastConnectOpts: JarvisLiveConnectOptions | null = null;
    private userClosed = false;
    private hasRetriedResume = false;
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
        const resumeHandle = opts.resumeHandle || '';
        const idleTimeoutMs = opts.idleTimeoutMs ?? 22000;

        this.lastConnectOpts = opts;
        if (!resumeHandle) {
            this.hasRetriedResume = false;
            this.lastResumeHandle = '';
        }

        this.disconnect(true);
        this.userClosed = false;
        this.lastActivityAt = Date.now();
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

            // 2B. Setup smooth AudioWorklet Ring-Buffer Playback (fallback gracefully to AudioBufferSourceNode)
            if (this.playbackContext.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
                try {
                    const pBlob = new Blob([JARVIS_PCM_PLAYBACK_WORKLET_CODE], { type: 'application/javascript' });
                    const pUrl = URL.createObjectURL(pBlob);
                    this.playbackWorkletUrl = pUrl;
                    await this.playbackContext.audioWorklet.addModule(pUrl);
                    const pNode = new AudioWorkletNode(this.playbackContext, 'jarvis-pcm-playback-processor');
                    pNode.port.onmessage = (ev) => {
                        if (ev.data?.type === 'drained') {
                            this.isSpeaking = false;
                            if (this.isConnected) this.callbacks.onStateChange?.('listening');
                        } else if (ev.data?.type === 'playing') {
                            this.isSpeaking = true;
                            this.callbacks.onStateChange?.('speaking');
                        }
                    };
                    pNode.connect(this.playbackContext.destination);
                    this.playbackWorkletNode = pNode;
                } catch (pErr) {
                    console.warn('[Jarvis Voice] Playback AudioWorklet unavailable, using BufferSource queue:', pErr);
                }
            }

            // 3. Setup Mic Analyser for reactive visuals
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
                brandId,
                brandName,
                persona,
                ...(resumeHandle ? { resumeHandle } : {}),
            });
            const wsUrl = `${protocol}//${host}/api/gemini/live?${params.toString()}`;

            // 5. Connect WebSocket
            const ws = new WebSocket(wsUrl);
            this.ws = ws;

            // Echo-safe PCM chunk forwarding: rely on Server VAD (msg.interrupted) + browser echoCancellation
            const processPcmFloatChunk = (inputChannel: Float32Array, inputRate: number) => {
                if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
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
                    if (msg.sessionResumptionHandle) {
                        this.lastResumeHandle = String(msg.sessionResumptionHandle);
                    } else if (msg.goAway) {
                        console.info('[Jarvis Voice] Server requested graceful resumption (GoAway)');
                    } else if (msg.status === 'connected') {
                        this.lastActivityAt = Date.now();
                        this.callbacks.onModeInfo?.(msg.mode === 'smart-stream' ? 'smart-stream' : 'native-live');
                        this.callbacks.onStateChange?.('listening');
                    } else if (msg.interrupted) {
                        this.lastActivityAt = Date.now();
                        this.interruptPlayback();
                    } else if (msg.audio) {
                        this.lastActivityAt = Date.now();
                        this.enqueuePcmAudio(msg.audio);
                    } else if (msg.inputTranscript) {
                        this.lastActivityAt = Date.now();
                        this.callbacks.onInputTranscript?.(msg.inputTranscript, true);
                    } else if (msg.outputTranscript) {
                        this.lastActivityAt = Date.now();
                        this.callbacks.onOutputTranscript?.(msg.outputTranscript, true);
                    } else if (msg.toolCall) {
                        this.lastActivityAt = Date.now();
                        this.callbacks.onToolCall?.(msg.toolCall);
                    } else if (msg.turnComplete) {
                        this.lastActivityAt = Date.now();
                        this.callbacks.onTurnComplete?.();
                        if (!this.playbackWorkletNode && this.playbackNodes.length === 0) {
                            this.isSpeaking = false;
                            this.callbacks.onStateChange?.('listening');
                        }
                    } else if (msg.error) {
                        console.warn('[Jarvis Voice Socket Warning]:', msg.error);
                        this.callbacks.onError?.(msg.error);
                    }
                } catch (err: any) {
                    console.error('[Jarvis Voice Socket Parse Error]:', err);
                }
            };

            if (this.idleCheckInterval) clearInterval(this.idleCheckInterval);
            if (idleTimeoutMs > 0) {
                this.idleCheckInterval = setInterval(() => {
                    if (!this.isConnected || this.isSpeaking) return;
                    if (Date.now() - this.lastActivityAt >= idleTimeoutMs) {
                        this.callbacks.onIdleTimeout?.();
                        this.disconnect();
                    }
                }, 3000);
            }

            ws.onerror = (e) => {
                console.error('[Jarvis Voice Socket Error]:', e);
                this.callbacks.onError?.('تعذر الاتصال بخادم الصوت المباشر');
                this.callbacks.onStateChange?.('error');
            };

            ws.onclose = () => {
                this.isConnected = false;
                const canResume = !this.userClosed && !this.hasRetriedResume && Boolean(this.lastResumeHandle) && Boolean(this.lastConnectOpts);
                this.cleanup();
                if (canResume && this.lastConnectOpts) {
                    this.hasRetriedResume = true;
                    const resumeOpts = { ...this.lastConnectOpts, resumeHandle: this.lastResumeHandle };
                    setTimeout(() => {
                        void this.connect(resumeOpts);
                    }, 350);
                } else {
                    this.callbacks.onStateChange?.('disconnected');
                }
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
        if (this.playbackWorkletNode) {
            try {
                this.playbackWorkletNode.port.postMessage({ type: 'clear' });
            } catch {}
        }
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

            if (this.playbackWorkletNode) {
                this.playbackWorkletNode.port.postMessage({ type: 'samples', samples: float32 }, [float32.buffer]);
                return;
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

    public disconnect(isInternalReconnect: boolean = false) {
        if (!isInternalReconnect) {
            this.userClosed = true;
        }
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
        if (this.idleCheckInterval) {
            clearInterval(this.idleCheckInterval);
            this.idleCheckInterval = null;
        }
        if (this.playbackWorkletNode) {
            try {
                this.playbackWorkletNode.disconnect();
            } catch {}
            this.playbackWorkletNode = null;
        }
        if (this.playbackWorkletUrl) {
            try {
                URL.revokeObjectURL(this.playbackWorkletUrl);
            } catch {}
            this.playbackWorkletUrl = null;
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

    public updateContext(brandId: string, brandName: string = ''): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            try {
                this.ws.send(JSON.stringify({ type: 'update_context', brandId: brandId || '', brandName: brandName || '' }));
            } catch {}
        }
    }

    public get active(): boolean {
        return this.isConnected;
    }
}

export const jarvisVoiceSocket = new JarvisVoiceSocketService();
