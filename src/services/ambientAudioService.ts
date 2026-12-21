import type { UniverseId } from '../types';

export interface SoundscapePreset {
  id: string;
  label: string;
  subtitle: string;
}

export const UNIVERSE_SOUNDSCAPES: Record<UniverseId, SoundscapePreset> = {
  'alpine-chalet': {
    id: 'fireplace',
    label: 'Fireplace Crackle',
    subtitle: 'Warm hearth embers & soft wood pops',
  },
  'vinyl-shop': {
    id: 'vinyl',
    label: 'Vinyl Crackle & Hiss',
    subtitle: 'Warm analog needle dust & turntable glow',
  },
  'cat-mouse-chase': {
    id: 'window-rain',
    label: 'Rain on Window Glass',
    subtitle: 'Gentle cozy rain tapping on the sill',
  },
  'parisian-bakery': {
    id: 'cafe-hum',
    label: 'Warm Café Murmur',
    subtitle: 'Soft muffled boulangerie ambience',
  },
  'retro-arcade': {
    id: 'arcade-hum',
    label: '8-Bit Ambient Hum',
    subtitle: 'Nostalgic low-pass chiptune cabinet drone',
  },
  'space-odyssey': {
    id: 'cosmic-drone',
    label: 'Cosmic Cabin Drone',
    subtitle: 'Deep orbital hull resonance & nebula drift',
  },
  'enchanted-studio': {
    id: 'forest-breeze',
    label: 'Forest Breeze',
    subtitle: 'Soft wind sweeping through meadow leaves',
  },
  'storybook-treehouse': {
    id: 'forest-breeze',
    label: 'Canopy Breeze',
    subtitle: 'Gentle rustling leaves around the treehouse',
  },
  'pastel-scrapbook': {
    id: 'lofi-rain',
    label: 'Lo-Fi Focus Rain',
    subtitle: 'Soft warm rain & study room hush',
  },
  'comic-heroes': {
    id: 'lofi-rain',
    label: 'Rooftop Night Rain',
    subtitle: 'Steady lo-fi focus rain over the skyline',
  },
};

const VOLUME_STORAGE_KEY = 'my_era_ambient_focus_volume';

export function getSavedAmbientVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return 0.45;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
  } catch {
    // ignore storage errors
  }
  return 0.45;
}

export function saveAmbientVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  try {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, String(Math.round(clamped * 100) / 100));
  } catch {
    // ignore storage errors
  }
}

function createNoiseBuffer(
  ctx: AudioContext,
  kind: 'pink' | 'brown' | 'white',
  durationSec = 4
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === 'white') {
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  if (kind === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.2;
    }
    return buffer;
  }

  // Pink noise (Paul Kellet filter)
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
    b6 = white * 0.115926;
  }
  return buffer;
}

export class AmbientSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeStoppers: Array<() => void> = [];
  private crackleTimer: number | null = null;
  private playing = false;
  private currentUniverse: UniverseId | null = null;
  private volume = getSavedAmbientVolume();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private clearActiveGraph(): void {
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    for (const stopFn of this.activeStoppers) {
      try {
        stopFn();
      } catch {
        // ignore already stopped
      }
    }
    this.activeStoppers = [];
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
    this.activeNodes = [];
  }

  private buildSoundscapeGraph(ctx: AudioContext, dest: GainNode, universeId: UniverseId): void {
    const presetId = UNIVERSE_SOUNDSCAPES[universeId]?.id || 'lofi-rain';

    const attachLoopedNoise = (
      kind: 'pink' | 'brown' | 'white',
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      gainLevel: number
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, kind, 4);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.value = gainLevel;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start();

      this.activeNodes.push(src, filter, gain);
      this.activeStoppers.push(() => src.stop());
      return { src, filter, gain };
    };

    const scheduleImpulses = (intervalMs: number, chance: number, centerHz: number, maxGain: number) => {
      this.crackleTimer = window.setInterval(() => {
        if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
        if (Math.random() > chance) return;

        const now = this.ctx.currentTime;
        const burstLen = Math.floor(this.ctx.sampleRate * (0.008 + Math.random() * 0.018));
        const buf = this.ctx.createBuffer(1, burstLen, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < burstLen; i++) {
          const env = Math.exp((-i / burstLen) * 5);
          ch[i] = (Math.random() * 2 - 1) * env;
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = centerHz * (0.7 + Math.random() * 0.9);
        bp.Q.value = 1.6;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(maxGain * (0.35 + Math.random() * 0.65), now);

        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        src.start(now);
      }, intervalMs);
    };

    switch (presetId) {
      case 'fireplace': {
        // Low ember bed + warm crackle bursts
        const { filter } = attachLoopedNoise('brown', 'lowpass', 150, 0.7, 0.52);
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.22;
        lfoGain.gain.value = 45;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());

        scheduleImpulses(190, 0.55, 2200, 0.22);
        break;
      }

      case 'vinyl': {
        // Warm turntable hiss + delicate dust pops
        attachLoopedNoise('pink', 'bandpass', 1600, 0.65, 0.14);
        attachLoopedNoise('brown', 'lowpass', 110, 0.6, 0.16);
        scheduleImpulses(240, 0.42, 3400, 0.16);
        break;
      }

      case 'window-rain': {
        // Rain on window glass
        attachLoopedNoise('pink', 'lowpass', 780, 0.5, 0.34);
        attachLoopedNoise('brown', 'lowpass', 240, 0.6, 0.22);
        scheduleImpulses(280, 0.3, 1800, 0.05);
        break;
      }

      case 'cafe-hum': {
        // Warm muffled café ambience
        const { filter } = attachLoopedNoise('pink', 'bandpass', 380, 0.85, 0.36);
        attachLoopedNoise('brown', 'lowpass', 190, 0.5, 0.24);
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 95;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());
        break;
      }

      case 'arcade-hum': {
        // Gentle nostalgic 8-bit warm harmonic pad
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.Q.value = 1.2;
        filter.connect(dest);
        this.activeNodes.push(filter);

        const freqs = [110, 164.81, 220];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 1 ? 'square' : 'triangle';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.value = idx === 1 ? 0.035 : 0.07;
          osc.connect(g);
          g.connect(filter);
          osc.start();
          this.activeNodes.push(osc, g);
          this.activeStoppers.push(() => osc.stop());
        });

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.09;
        lfoGain.gain.value = 90;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());
        break;
      }

      case 'cosmic-drone': {
        // Deep warm spacecraft cabin hum
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        filter.Q.value = 1.4;
        filter.connect(dest);
        this.activeNodes.push(filter);

        const freqs = [65.41, 98.0, 130.81, 131.3];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx < 2 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.14 : 0.055;
          osc.connect(g);
          g.connect(filter);
          osc.start();
          this.activeNodes.push(osc, g);
          this.activeStoppers.push(() => osc.stop());
        });

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.07;
        lfoGain.gain.value = 85;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());
        break;
      }

      case 'forest-breeze': {
        // Sweeping wind through leaves
        const { filter } = attachLoopedNoise('pink', 'bandpass', 520, 1.1, 0.32);
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 260;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());
        break;
      }

      default: {
        // Lo-Fi focus rain / warm white-pink hush
        attachLoopedNoise('pink', 'lowpass', 560, 0.55, 0.3);
        attachLoopedNoise('brown', 'lowpass', 200, 0.5, 0.22);
        break;
      }
    }
  }

  async start(universeId: UniverseId, volume = this.volume): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.volume = Math.max(0, Math.min(1, volume));
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.playing && this.currentUniverse === universeId) {
      this.setVolume(this.volume);
      return;
    }

    this.clearActiveGraph();
    this.currentUniverse = universeId;
    this.playing = true;
    this.buildSoundscapeGraph(ctx, this.masterGain, universeId);

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.55, now + 0.35);
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    saveAmbientVolume(this.volume);
    if (!this.ctx || !this.masterGain || !this.playing) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.55, now + 0.08);
  }

  stop(): void {
    this.playing = false;
    if (this.ctx && this.masterGain && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0, now + 0.18);
      window.setTimeout(() => {
        if (!this.playing) {
          this.clearActiveGraph();
        }
      }, 210);
    } else {
      this.clearActiveGraph();
    }
  }

  dispose(): void {
    this.playing = false;
    this.clearActiveGraph();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }
}
