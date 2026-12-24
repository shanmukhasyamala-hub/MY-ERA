import type { UniverseId } from '../types';
import { getCustomFocusTrackBlob } from './focusTracksStorage';

export interface SoundscapePreset {
  id: string;
  label: string;
  subtitle: string;
}

export type DefaultFocusTrackId =
  | 'lofi-rain-keys'
  | 'midnight-library'
  | 'forest-creek-wind'
  | 'deep-focus-40hz'
  | 'cafe-warmth-vinyl';

export interface BuiltInFocusTrack {
  id: DefaultFocusTrackId;
  label: string;
  subtitle: string;
}

export const DEFAULT_FOCUS_TRACKS: BuiltInFocusTrack[] = [
  {
    id: 'lofi-rain-keys',
    label: 'Lo-Fi Rain & Cozy Keys',
    subtitle: 'Warm soft chords + gentle rain hiss',
  },
  {
    id: 'midnight-library',
    label: 'Midnight Library Ambience',
    subtitle: 'Deep brown noise + subtle room warmth',
  },
  {
    id: 'forest-creek-wind',
    label: 'Forest Creek & Soft Wind',
    subtitle: 'Gentle pink noise + nature breeze modulation',
  },
  {
    id: 'deep-focus-40hz',
    label: 'Deep Focus 40Hz Hum',
    subtitle: 'Subtle soft ambient drone for concentration',
  },
  {
    id: 'cafe-warmth-vinyl',
    label: 'Cafe Warmth & Soft Vinyl',
    subtitle: 'Warm low-pass static crackle + mellow tone',
  },
];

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
  private chordTimer: number | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  private playing = false;
  private currentSourceKey: string | null = null;
  private loop = true;
  private volume = getSavedAmbientVolume();
  private onEndedCallback: (() => void) | null = null;

  setOnEnded(cb: (() => void) | null): void {
    this.onEndedCallback = cb;
  }

  setLoop(nextLoop: boolean): void {
    this.loop = nextLoop;
    if (this.customAudioEl) {
      this.customAudioEl.loop = nextLoop;
    }
  }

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

  private stopCustomAudio(): void {
    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
        this.customAudioEl.onended = null;
        this.customAudioEl.src = '';
      } catch {
        // ignore
      }
      this.customAudioEl = null;
    }
    if (this.customObjectUrl) {
      try {
        URL.revokeObjectURL(this.customObjectUrl);
      } catch {
        // ignore
      }
      this.customObjectUrl = null;
    }
  }

  private clearActiveGraph(): void {
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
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

  private buildPresetGraph(ctx: AudioContext, dest: GainNode, presetId: string): void {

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

      case 'lofi-rain-keys': {
        // 1. Lo-Fi Rain & Cozy Keys: warm soft electric piano chords + gentle rain hiss
        attachLoopedNoise('pink', 'lowpass', 720, 0.55, 0.26);
        attachLoopedNoise('brown', 'lowpass', 210, 0.5, 0.18);

        const keyFilter = ctx.createBiquadFilter();
        keyFilter.type = 'lowpass';
        keyFilter.frequency.value = 820;
        keyFilter.Q.value = 0.8;
        keyFilter.connect(dest);
        this.activeNodes.push(keyFilter);

        const chords: number[][] = [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
        ];
        let chordIdx = 0;

        const playChord = () => {
          if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
          const now = this.ctx.currentTime;
          const notes = chords[chordIdx % chords.length];
          chordIdx += 1;

          notes.forEach((freq, i) => {
            const osc = this.ctx!.createOscillator();
            osc.type = i === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, now);

            const env = this.ctx!.createGain();
            const peak = i === 0 ? 0.055 : 0.036;
            const offset = i * 0.05;
            env.gain.setValueAtTime(0.0001, now + offset);
            env.gain.linearRampToValueAtTime(peak, now + offset + 0.45);
            env.gain.exponentialRampToValueAtTime(0.0008, now + offset + 3.6);

            osc.connect(env);
            env.connect(keyFilter);
            osc.start(now + offset);
            osc.stop(now + offset + 3.8);
          });
        };

        playChord();
        this.chordTimer = window.setInterval(playChord, 4200);
        break;
      }

      case 'midnight-library': {
        // 2. Midnight Library Ambience: deep brown noise + subtle room warmth
        attachLoopedNoise('brown', 'lowpass', 185, 0.65, 0.56);
        const { filter } = attachLoopedNoise('pink', 'bandpass', 320, 0.9, 0.16);
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.08;
        lfoGain.gain.value = 55;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());
        break;
      }

      case 'forest-creek-wind': {
        // 3. Forest Creek & Soft Wind: gentle pink noise + nature breeze modulation + soft creek shimmer
        const { filter: windFilter } = attachLoopedNoise('pink', 'bandpass', 480, 1.0, 0.3);
        const windLfo = ctx.createOscillator();
        const windLfoGain = ctx.createGain();
        windLfo.frequency.value = 0.13;
        windLfoGain.gain.value = 240;
        windLfo.connect(windLfoGain);
        windLfoGain.connect(windFilter.frequency);
        windLfo.start();
        this.activeNodes.push(windLfo, windLfoGain);
        this.activeStoppers.push(() => windLfo.stop());

        const { filter: creekFilter } = attachLoopedNoise('white', 'bandpass', 1450, 2.2, 0.085);
        const creekLfo = ctx.createOscillator();
        const creekLfoGain = ctx.createGain();
        creekLfo.frequency.value = 0.37;
        creekLfoGain.gain.value = 420;
        creekLfo.connect(creekLfoGain);
        creekLfoGain.connect(creekFilter.frequency);
        creekLfo.start();
        this.activeNodes.push(creekLfo, creekLfoGain);
        this.activeStoppers.push(() => creekLfo.stop());
        break;
      }

      case 'deep-focus-40hz': {
        // 4. Deep Focus 40Hz Hum: subtle soft ambient drone with gentle 40Hz gamma pulse
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 360;
        filter.Q.value = 0.8;

        const modGain = ctx.createGain();
        modGain.gain.value = 0.85;

        const gammaOsc = ctx.createOscillator();
        gammaOsc.type = 'sine';
        gammaOsc.frequency.value = 40;
        const gammaDepth = ctx.createGain();
        gammaDepth.gain.value = 0.14;
        gammaOsc.connect(gammaDepth);
        gammaDepth.connect(modGain.gain);
        gammaOsc.start();

        filter.connect(modGain);
        modGain.connect(dest);
        this.activeNodes.push(filter, modGain, gammaOsc, gammaDepth);
        this.activeStoppers.push(() => gammaOsc.stop());

        const droneFreqs = [120, 160, 240];
        droneFreqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.13 : 0.055;
          osc.connect(g);
          g.connect(filter);
          osc.start();
          this.activeNodes.push(osc, g);
          this.activeStoppers.push(() => osc.stop());
        });

        attachLoopedNoise('brown', 'lowpass', 140, 0.6, 0.18);
        break;
      }

      case 'cafe-warmth-vinyl': {
        // 5. Cafe Warmth & Soft Vinyl: warm low-pass static crackle + mellow tone
        const { filter: cafeFilter } = attachLoopedNoise('pink', 'bandpass', 410, 0.85, 0.28);
        attachLoopedNoise('brown', 'lowpass', 165, 0.55, 0.22);
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 80;
        lfo.connect(lfoGain);
        lfoGain.connect(cafeFilter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
        this.activeStoppers.push(() => lfo.stop());

        // Soft mellow warm tone underneath
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 420;
        padFilter.connect(dest);
        this.activeNodes.push(padFilter);

        [146.83, 220.0, 277.18].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.05 : 0.032;
          osc.connect(g);
          g.connect(padFilter);
          osc.start();
          this.activeNodes.push(osc, g);
          this.activeStoppers.push(() => osc.stop());
        });

        // Delicate vinyl crackle pops
        scheduleImpulses(230, 0.45, 3200, 0.15);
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
    const presetId = UNIVERSE_SOUNDSCAPES[universeId]?.id || 'lofi-rain';
    await this.startSynthPreset(`theme:${universeId}`, presetId, volume);
  }

  async startFocusTrack(
    trackId: string,
    universeId: UniverseId,
    volume = this.volume,
    loop = this.loop
  ): Promise<boolean> {
    this.loop = loop;
    this.volume = Math.max(0, Math.min(1, volume));

    if (trackId === 'theme-auto') {
      await this.start(universeId, this.volume);
      return true;
    }

    if (trackId.startsWith('custom_')) {
      return await this.startCustomTrack(trackId, this.volume, loop);
    }

    await this.startSynthPreset(`focus:${trackId}`, trackId, this.volume);
    return true;
  }

  private async startSynthPreset(
    sourceKey: string,
    presetId: string,
    volume: number
  ): Promise<void> {
    this.stopCustomAudio();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.volume = Math.max(0, Math.min(1, volume));
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.playing && this.currentSourceKey === sourceKey) {
      this.setVolume(this.volume);
      return;
    }

    this.clearActiveGraph();
    this.currentSourceKey = sourceKey;
    this.playing = true;
    this.buildPresetGraph(ctx, this.masterGain, presetId);

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.55, now + 0.35);
  }

  private async startCustomTrack(
    trackId: string,
    volume: number,
    loop: boolean
  ): Promise<boolean> {
    this.clearActiveGraph();
    if (this.ctx && this.masterGain && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0, now);
    }

    this.volume = Math.max(0, Math.min(1, volume));
    this.loop = loop;

    if (this.customAudioEl && this.currentSourceKey === `custom:${trackId}`) {
      this.customAudioEl.loop = loop;
      this.customAudioEl.volume = this.volume;
      try {
        await this.customAudioEl.play();
        this.playing = true;
        return true;
      } catch {
        return false;
      }
    }

    this.stopCustomAudio();
    const blob = await getCustomFocusTrackBlob(trackId);
    if (!blob) {
      this.playing = false;
      return false;
    }

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.loop = loop;
    audio.volume = this.volume;
    audio.onended = () => {
      if (!this.loop) {
        this.playing = false;
        this.onEndedCallback?.();
      }
    };

    this.customObjectUrl = url;
    this.customAudioEl = audio;
    this.currentSourceKey = `custom:${trackId}`;

    try {
      await audio.play();
      this.playing = true;
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    saveAmbientVolume(this.volume);
    if (this.customAudioEl) {
      this.customAudioEl.volume = this.volume;
    }
    if (!this.ctx || !this.masterGain || !this.playing || this.customAudioEl) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.55, now + 0.08);
  }

  stop(): void {
    this.playing = false;
    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
      } catch {
        // ignore
      }
    }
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
    this.stopCustomAudio();
    this.clearActiveGraph();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

