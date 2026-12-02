function isJarvisBusySpeaking(): boolean {
    try {
        return typeof window !== 'undefined' && Boolean((window as any).__T2_JARVIS_SPEAKING__);
    } catch {
        return false;
    }
}

export function playWakeChime(type: 'wake' | 'done' = 'wake') {
    try {
        if (typeof window === 'undefined') return;
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const notes = type === 'wake' ? [587.33, 880] : [659.25, 440];
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.09);
            gain.gain.setValueAtTime(0.001, now + idx * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.09 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.09);
            osc.stop(now + idx * 0.09 + 0.17);
        });
        setTimeout(() => {
            try { ctx.close().catch(() => {}); } catch {}
        }, 500);
    } catch {}
}

export class WakeWordEngine {
    private recognition: any;
    private isListening: boolean = false;
    private onWakeWordDetected: (transcript?: string) => void;
    private restartTimer: any = null;
    private wakeWords = [
        'يا ظل', 'الظل', 'يا ضل', 'يا زل', 'زل',
        'يا جارفيس', 'يا جارفس', 'يا جارفز', 'جارفيس', 'جارفس', 'جارفز', 'جرفس', 'جرفيس', 'جارڤيس', 'جارڤس',
        'jarvis', 'garvis', 'يا شادو', 'ظل', 'shadow', 'يا تيتو', 'تيتو', 'tito'
    ];

    constructor(onWakeWordDetected: (transcript?: string) => void) {
        this.onWakeWordDetected = onWakeWordDetected;
        this.init();
    }

    private init() {
        if (typeof window === 'undefined') return;
        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRec) {
            console.warn("Speech recognition not supported in this browser.");
            return;
        }

        this.recognition = new SpeechRec();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'ar-EG';

        this.recognition.onresult = (event: any) => {
            if (!this.isListening) return;
            if (isJarvisBusySpeaking()) {
                this.stop();
                return;
            }
            const lastResultIndex = event.results.length - 1;
            if (lastResultIndex < 0) return;
            const transcript = String(event.results[lastResultIndex][0]?.transcript || '').trim();
            if (!transcript) return;
            const lower = transcript.toLowerCase();

            for (const word of this.wakeWords) {
                if (lower.includes(word)) {
                    // Wait slightly if it's a live interim phrase so full inline command is captured cleanly, or fire on final immediately
                    const isFinal = Boolean(event.results[lastResultIndex]?.isFinal);
                    if (!isFinal && transcript.split(/\s+/).length <= 3) {
                        // Immediate wake-up when user says just "يا ظل" / "يا جارفس" without waiting
                    } else if (!isFinal) {
                        continue;
                    }
                    if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('shadow_wake_word_detected', { detail: { word, transcript } }));
                    }
                    this.stop();
                    this.onWakeWordDetected(transcript);
                    break;
                }
            }
        };

        this.recognition.onerror = (event: any) => {
            const code = String(event?.error || '');
            if (code === 'not-allowed' || code === 'service-not-allowed') {
                this.isListening = false;
                return;
            }
            if (this.isListening) {
                if (this.restartTimer) clearTimeout(this.restartTimer);
                this.restartTimer = setTimeout(() => {
                    if (this.isListening && !isJarvisBusySpeaking()) {
                        try { this.recognition.start(); } catch {}
                    }
                }, 700);
            }
        };

        this.recognition.onend = () => {
            if (this.isListening) {
                if (this.restartTimer) clearTimeout(this.restartTimer);
                this.restartTimer = setTimeout(() => {
                    if (this.isListening && !isJarvisBusySpeaking()) {
                        try { this.recognition.start(); } catch {}
                    }
                }, 250);
            }
        };
    }

    public get active(): boolean {
        return this.isListening;
    }

    public start() {
        if (!this.recognition || this.isListening || isJarvisBusySpeaking()) return;
        if (this.restartTimer) {
            clearTimeout(this.restartTimer);
            this.restartTimer = null;
        }
        this.isListening = true;
        try {
            this.recognition.start();
        } catch {}
    }

    public stop() {
        if (this.restartTimer) {
            clearTimeout(this.restartTimer);
            this.restartTimer = null;
        }
        if (!this.recognition) {
            this.isListening = false;
            return;
        }
        this.isListening = false;
        try {
            this.recognition.abort();
        } catch {
            try { this.recognition.stop(); } catch {}
        }
    }
}
