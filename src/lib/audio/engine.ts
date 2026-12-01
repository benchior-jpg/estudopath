/**
 * AudioEngine: toca os SFX e as BGMs gerados por scripts/generate_audio_assets.py.
 * Web Audio API (só no navegador): buffers decodificados em cache, BGM em loop sem
 * emenda (AudioBufferSourceNode.loop), crossfade entre trilhas, ducking da música nos
 * momentos de celebração, pausa com a aba oculta e fallback sintetizado em Dó Maior
 * quando um .mp3 não carrega.
 */

export type SfxName =
  | "ui-tap"
  | "ui-select"
  | "pair-match"
  | "correct-base"
  | "combo-step"
  | "combo-milestone"
  | "wrong-soft"
  | "heart-lost"
  | "heart-recovered"
  | "quest-complete"
  | "lesson-complete"
  | "sprint-tick";

export type BgmName = "bgm-home" | "bgm-study" | "bgm-sprint" | "bgm-review";

/** Preferências vindas das configurações do servidor (volumes de 0 a 100). */
export type AudioPrefs = {
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
};

export const DEFAULT_PREFS: AudioPrefs = { soundEnabled: true, sfxVolume: 80, musicEnabled: true, musicVolume: 35 };

const CROSSFADE_SEC = 0.8;
const DUCK_LEVEL = 0.3;
const DUCK_SEC = 1.6;

type Listener = (prefs: AudioPrefs) => void;
type PlayOptions = { rate?: number; duck?: boolean };

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private duckBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private bgm: { name: BgmName; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** Trilha que a página atual pediu (tocada assim que o navegador liberar o áudio). */
  private wantedBgm: BgmName | null = null;
  private prefs: AudioPrefs = DEFAULT_PREFS;
  private listeners = new Set<Listener>();
  private unlockBound = false;
  private duckTimer: ReturnType<typeof setTimeout> | undefined;

  getPrefs(): AudioPrefs {
    return this.prefs;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setPrefs(patch: Partial<AudioPrefs>) {
    const prev = this.prefs;
    this.prefs = { ...prev, ...patch };
    this.listeners.forEach((l) => l(this.prefs));
    this.applyVolumes();
    if (!this.prefs.musicEnabled) this.stopBgm();
    else if (!prev.musicEnabled && this.wantedBgm) void this.startBgm(this.wantedBgm);
  }

  /** Toca um efeito. `rate` muda o pitch; `duck` abaixa a música por 1,6 s. */
  playSfx(name: SfxName, { rate = 1, duck = false }: PlayOptions = {}) {
    if (!this.prefs.soundEnabled || this.prefs.sfxVolume <= 0) return;
    const ctx = this.context();
    if (!ctx || ctx.state !== "running") return; // sem gesto do usuário ainda: silêncio
    if (duck) this.duck();
    void this.load("sfx", name).then((buffer) => {
      if (!this.sfxBus) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(this.sfxBus);
      source.start();
    });
  }

  /** Define a trilha de fundo da página atual (null = silêncio). Mesma trilha não reinicia. */
  setBgm(name: BgmName | null) {
    this.wantedBgm = name;
    if (!name || !this.prefs.musicEnabled) {
      this.stopBgm();
      return;
    }
    void this.startBgm(name);
  }

  /** Pré-carrega efeitos para o primeiro toque não atrasar. */
  preload(names: SfxName[]) {
    if (!this.context()) return;
    names.forEach((n) => void this.load("sfx", n));
  }

  private context(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.duckBus = ctx.createGain();
      this.duckBus.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.duckBus);
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(ctx.destination);
      this.applyVolumes();
      let resumeOnShow = false;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          resumeOnShow = ctx.state === "running";
          void ctx.suspend();
        } else if (resumeOnShow) {
          void ctx.resume();
        }
      });
    }
    if (this.ctx.state !== "running") this.bindUnlock();
    return this.ctx;
  }

  private applyVolumes() {
    if (!this.ctx || !this.musicBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.prefs.musicVolume / 100, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.prefs.sfxVolume / 100, now, 0.05);
  }

  private duck() {
    if (!this.ctx || !this.duckBus) return;
    const g = this.duckBus.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(DUCK_LEVEL, now + 0.15);
    clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      if (!this.ctx || !this.duckBus) return;
      const t = this.ctx.currentTime;
      this.duckBus.gain.cancelScheduledValues(t);
      this.duckBus.gain.setValueAtTime(this.duckBus.gain.value, t);
      this.duckBus.gain.linearRampToValueAtTime(1, t + 0.6);
    }, DUCK_SEC * 1000);
  }

  /** Navegadores só liberam áudio após um gesto: retoma o contexto no primeiro clique/tecla. */
  private bindUnlock() {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const unlock = () => {
      void this.ctx?.resume().then(() => {
        if (this.ctx?.state !== "running") return;
        window.removeEventListener("pointerdown", unlock, true);
        window.removeEventListener("keydown", unlock, true);
        this.unlockBound = false;
        if (this.wantedBgm && this.prefs.musicEnabled) void this.startBgm(this.wantedBgm);
      });
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
  }

  private load(kind: "sfx" | "bgm", name: SfxName | BgmName): Promise<AudioBuffer> {
    const url = `/audio/${kind}/${name}.mp3`;
    let pending = this.buffers.get(url);
    if (!pending) {
      const ctx = this.ctx!;
      pending = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((data) => ctx.decodeAudioData(data))
        .catch((err: unknown) => {
          console.warn(`[audio] ${url} indisponível, usando som sintetizado`, err);
          return synthesize(ctx, name);
        });
      this.buffers.set(url, pending);
    }
    return pending;
  }

  private async startBgm(name: BgmName) {
    const ctx = this.context();
    if (!ctx || ctx.state !== "running" || this.bgm?.name === name) return;
    const buffer = await this.load("bgm", name);
    // A página pode ter mudado (ou a música sido desligada) durante o download.
    if (!this.musicBus || this.wantedBgm !== name || !this.prefs.musicEnabled || this.bgm?.name === name) return;

    this.stopBgm();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + CROSSFADE_SEC);
    gain.connect(this.musicBus);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    this.bgm = { name, source, gain };
  }

  private stopBgm() {
    if (!this.bgm || !this.ctx) return;
    const { source, gain } = this.bgm;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + CROSSFADE_SEC);
    source.stop(now + CROSSFADE_SEC);
    source.onended = () => gain.disconnect();
    this.bgm = null;
  }
}

// ---------------------------------------------------------------------------
// Fallback sintetizado (Dó Maior): notas senoidais com decaimento, só se o mp3 falhar.
// ---------------------------------------------------------------------------

/** [semitons a partir de C4, início (s), duração (s)] */
type Note = [number, number, number];

const SFX_NOTES: Record<SfxName, Note[]> = {
  "ui-tap": [[12, 0, 0.06]],
  "ui-select": [[7, 0, 0.11]],
  "pair-match": [[16, 0, 0.12], [19, 0.075, 0.16]],
  "correct-base": [[12, 0, 0.18], [19, 0.085, 0.26]],
  "combo-step": [[12, 0, 0.28], [24, 0, 0.28]],
  "combo-milestone": [[12, 0, 0.36], [16, 0.075, 0.36], [19, 0.15, 0.36], [24, 0.225, 0.5]],
  "wrong-soft": [[4, 0, 0.15], [3, 0.095, 0.19]],
  "heart-lost": [[7, 0, 0.16], [4, 0.1, 0.16], [0, 0.2, 0.22]],
  "heart-recovered": [[12, 0, 0.34], [14, 0.08, 0.34], [16, 0.16, 0.34], [19, 0.24, 0.34], [24, 0.32, 0.4]],
  "quest-complete": [[5, 0, 0.38], [9, 0, 0.38], [0, 0.3, 0.68], [4, 0.3, 0.68], [7, 0.3, 0.68]],
  "lesson-complete": [[12, 0, 0.24], [16, 0.13, 0.24], [19, 0.26, 0.24], [21, 0.39, 0.22], [24, 0.56, 1.15], [-12, 0.56, 1.25]],
  "sprint-tick": [[19, 0, 0.045]],
};

/** Progressão por compasso (acordes em semitons a partir de C4). */
const BGM_PATTERNS: Record<BgmName, { bpm: number; chords: number[][] }> = {
  "bgm-home": { bpm: 96, chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 4]] },
  "bgm-study": { bpm: 86, chords: [[0, 2, 4, 7], [-7, -3, 0, 4], [-3, 0, 4, 7], [-7, -3, 0, 4]] },
  "bgm-sprint": { bpm: 124, chords: [[-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-5, -1, 2]] },
  "bgm-review": { bpm: 82, chords: [[-7, -3, 0, 4], [0, 4, 7, 11], [-10, -3, 0, 4], [-5, -1, 2, 4]] },
};

function synthesize(ctx: BaseAudioContext, name: SfxName | BgmName): AudioBuffer {
  if (name in BGM_PATTERNS) {
    const { bpm, chords } = BGM_PATTERNS[name as BgmName];
    const beat = 60 / bpm;
    const notes: Note[] = [];
    chords.forEach((chord, bar) => {
      for (let step = 0; step < 8; step++) {
        notes.push([chord[step % chord.length] + 12, (bar * 4 + step * 0.5) * beat, beat * 0.9]);
      }
      notes.push([chord[0] - 12, bar * 4 * beat, beat * 3.6]);
    });
    return render(ctx, notes, chords.length * 4 * beat, 0.12, true);
  }
  const notes = SFX_NOTES[name as SfxName];
  const end = Math.max(...notes.map(([, start, dur]) => start + dur));
  return render(ctx, notes, end, 0.5, false);
}

function render(ctx: BaseAudioContext, notes: Note[], seconds: number, amp: number, loop: boolean): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.round(seconds * sr));
  const buffer = ctx.createBuffer(1, length, sr);
  const data = buffer.getChannelData(0);
  for (const [semi, start, dur] of notes) {
    const freq = 261.63 * 2 ** (semi / 12);
    const s0 = Math.round(start * sr);
    const count = Math.round(dur * sr);
    const attack = Math.max(1, Math.round(0.004 * sr));
    for (let i = 0; i < count; i++) {
      const t = i / sr;
      const env = Math.min(1, i / attack) * Math.exp((-6 * t) / dur) * Math.min(1, (count - i) / attack);
      const idx = loop ? (s0 + i) % length : s0 + i;
      if (idx < length) data[idx] += amp * env * Math.sin(2 * Math.PI * freq * t);
    }
  }
  return buffer;
}

export const audio = new AudioEngine();
