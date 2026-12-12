export type AmbientSoundMode = "off" | "rain" | "vinyl";

/**
 * 零外部音频依赖的 Web Audio API 环境白噪音引擎（用于禅意专注写作模式）
 * - rain：轻柔低通滤波粉红噪雨声
 * - vinyl：温暖黑胶底噪与细微沙沙声
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;

  start(mode: Exclude<AmbientSoundMode, "off">) {
    this.stop();
    if (typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // 粉红噪声基底
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      let sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;

      if (mode === "vinyl" && Math.random() < 0.00045) {
        sample += (Math.random() * 2 - 1) * 0.22;
      }
      data[i] = sample;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = mode === "rain" ? 1150 : 680;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(mode === "rain" ? 0.24 : 0.16, ctx.currentTime + 0.8);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.ctx = ctx;
    this.source = src;
    this.gain = gain;
  }

  stop() {
    try {
      this.source?.stop();
      this.source?.disconnect();
      this.gain?.disconnect();
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.source = null;
    this.gain = null;
    this.ctx = null;
  }
}
