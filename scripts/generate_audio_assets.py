#!/usr/bin/env python3
"""
Gerador de assets de áudio iniciais do EstudoPath (100% Python stdlib + FFmpeg).
Produz 12 SFX táteis e 4 BGMs em loop perfeito (Dó Maior / Pentatônica)
diretamente em public/audio/sfx e public/audio/bgm.

Uso:
  python scripts/generate_audio_assets.py
  python scripts/generate_audio_assets.py --keep-wav   # também salva .wav em raw-audio/
"""

from __future__ import annotations

import argparse
import math
import random
import shutil
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

SR = 44100
TWO_PI = 2.0 * math.pi

# Notas MIDI em Dó Maior / Pentatônica (A4 = 440 Hz)
NOTES: dict[str, int] = {
    "C2": 36, "D2": 38, "E2": 40, "F2": 41, "G2": 43, "A2": 45, "B2": 47,
    "C3": 48, "D3": 50, "E3": 52, "F3": 53, "G3": 55, "A3": 57, "B3": 59,
    "C4": 60, "C#4": 61, "D4": 62, "Eb4": 63, "E4": 64, "F4": 65, "G4": 67, "A4": 69, "B4": 71,
    "C5": 72, "D5": 74, "E5": 76, "F5": 77, "G5": 79, "A5": 81, "B5": 83,
    "C6": 84, "D6": 86, "E6": 88, "G6": 91,
}


def hz(note: str | int) -> float:
    midi = NOTES[note] if isinstance(note, str) else note
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def db_to_amp(db: float) -> float:
    return 10.0 ** (db / 20.0)


class StereoBuffer:
    """Buffer estéreo em float com suporte nativo a loops circulares sem cliques."""

    def __init__(self, duration_sec: float, loop: bool = False) -> None:
        self.n = max(1, int(round(duration_sec * SR)))
        self.loop = loop
        self.left = [0.0] * self.n
        self.right = [0.0] * self.n

    def _pan_gains(self, pan: float) -> tuple[float, float]:
        p = max(-1.0, min(1.0, pan))
        angle = (p + 1.0) * (math.pi / 4.0)
        return math.cos(angle), math.sin(angle)

    def _mix_sample(self, idx: int, val: float, gl: float, gr: float) -> None:
        if self.loop:
            idx %= self.n
        elif idx < 0 or idx >= self.n:
            return
        self.left[idx] += val * gl
        self.right[idx] += val * gr

    def add_marimba(
        self,
        start: float,
        freq: float,
        dur: float = 0.35,
        amp: float = 0.45,
        pan: float = 0.0,
        brightness: float = 0.28,
    ) -> None:
        """Marimba/kalimba orgânica: ataque < 3 ms, overtone de madeira e micro-drop inicial."""
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.0025 * SR))
        decay_fund = 6.5 / max(0.05, dur)
        decay_over = 26.0 / max(0.05, dur)
        sin = math.sin
        exp = math.exp
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env_a = (i / attack) if i < attack else 1.0
            env_f = env_a * exp(-decay_fund * t)
            env_o = env_a * exp(-decay_over * t)
            # Pequeno golpe percussivo de baqueta nos primeiros 4 ms
            pitch_knock = 1.0 + 0.035 * exp(-t * 420.0)
            phase = TWO_PI * freq * pitch_knock * t
            sample = amp * (
                sin(phase) * env_f
                + brightness * sin(phase * 3.98) * env_o
                + 0.08 * sin(phase * 2.0) * env_f
            )
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def add_bell(
        self,
        start: float,
        freq: float,
        dur: float = 0.55,
        amp: float = 0.25,
        pan: float = 0.0,
    ) -> None:
        """Sino cristalino suave estilo glockenspiel/sparkle para acertos e combos."""
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.003 * SR))
        sin, exp = math.sin, math.exp
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env_a = (i / attack) if i < attack else 1.0
            e1 = env_a * exp(-t * (5.2 / max(0.08, dur)))
            e2 = env_a * exp(-t * (12.0 / max(0.08, dur)))
            w = TWO_PI * freq * t
            sample = amp * (
                0.70 * sin(w) * e1
                + 0.22 * sin(w * 2.0) * e1
                + 0.14 * sin(w * 3.01) * e2
            )
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def add_rhodes(
        self,
        start: float,
        freq: float,
        dur: float = 1.8,
        amp: float = 0.22,
        pan: float = 0.0,
        tine: float = 0.25,
    ) -> None:
        """Piano elétrico Rhodes quente via síntese FM suave + leve tremolo."""
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.010 * SR))
        release = max(1, int(min(0.22, dur * 0.25) * SR))
        sin, exp = math.sin, math.exp
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env_a = (i / attack) if i < attack else 1.0
            env_r = ((count - i) / release) if i > count - release else 1.0
            env = env_a * env_r * exp(-t * 1.15)
            mod_env = exp(-t * 18.0) * tine
            trem = 0.92 + 0.08 * sin(TWO_PI * 3.6 * t)
            w = TWO_PI * freq * t
            mod = mod_env * sin(w * 7.0)
            sample = amp * env * trem * (
                0.82 * sin(w + mod) + 0.18 * sin(w * 2.0) * exp(-t * 2.5)
            )
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def add_felt_piano(
        self,
        start: float,
        freq: float,
        dur: float = 1.6,
        amp: float = 0.22,
        pan: float = 0.0,
    ) -> None:
        """Felt piano abafado para estudo focado sem fadiga auditiva."""
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.022 * SR))
        release = max(1, int(min(0.25, dur * 0.3) * SR))
        sin, exp = math.sin, math.exp
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env_a = (i / attack) if i < attack else 1.0
            env_r = ((count - i) / release) if i > count - release else 1.0
            env = env_a * env_r * exp(-t * 1.55)
            w = TWO_PI * freq * t
            sample = amp * env * (
                0.85 * sin(w)
                + 0.12 * sin(w * 2.0) * exp(-t * 3.5)
                + 0.03 * sin(w * 3.0) * exp(-t * 7.0)
            )
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def add_pad(
        self,
        start: float,
        freq: float,
        dur: float = 2.6,
        amp: float = 0.08,
        pan: float = 0.0,
    ) -> None:
        """Pad aéreo com leve detune em estéreo para preencher a cama harmônica."""
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        fade = max(1, int(min(0.55, dur * 0.35) * SR))
        sin = math.sin
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            if i < fade:
                env = i / fade
            elif i > count - fade:
                env = (count - i) / fade
            else:
                env = 1.0
            w1 = TWO_PI * (freq * 0.998) * t
            w2 = TWO_PI * (freq * 1.002) * t
            sample = amp * env * (0.55 * sin(w1) + 0.45 * sin(w2))
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def add_bass(
        self,
        start: float,
        freq: float,
        dur: float = 0.5,
        amp: float = 0.28,
        punch: bool = False,
    ) -> None:
        """Baixo redondo (modo foco) ou firme e percussivo (modo sprint)."""
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int((0.005 if punch else 0.018) * SR))
        release = max(1, int(min(0.08, dur * 0.25) * SR))
        decay = 4.2 if punch else 1.2
        sin, exp = math.sin, math.exp
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env_a = (i / attack) if i < attack else 1.0
            env_r = ((count - i) / release) if i > count - release else 1.0
            env = env_a * env_r * exp(-t * decay)
            w = TWO_PI * freq * t
            harm2 = (0.28 if punch else 0.14) * exp(-t * 8.0)
            sample = amp * env * (0.86 * sin(w) + harm2 * sin(w * 2.0))
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * 0.7071
                right[idx] += sample * 0.7071

    def add_pop(
        self,
        start: float,
        f_start: float,
        f_end: float,
        dur: float = 0.06,
        amp: float = 0.5,
    ) -> None:
        """Pop orgânico de bolha/madeira com varredura rápida de frequência."""
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.0015 * SR))
        sin, exp = math.sin, math.exp
        phase = 0.0
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            env = ((i / attack) if i < attack else 1.0) * exp(-t * (8.0 / max(0.02, dur)))
            cur_f = f_end + (f_start - f_end) * exp(-t * 85.0)
            phase += TWO_PI * cur_f / SR
            sample = amp * env * sin(phase)
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * 0.7071
                right[idx] += sample * 0.7071

    def add_kick(self, start: float, amp: float = 0.34) -> None:
        """Bumbo curto e limpo para o modo Sprint."""
        dur = 0.14
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        sin, exp = math.sin, math.exp
        phase = 0.0
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            freq = 48.0 + 95.0 * exp(-t * 48.0)
            phase += TWO_PI * freq / SR
            env = exp(-t * 24.0)
            sample = amp * env * sin(phase)
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * 0.7071
                right[idx] += sample * 0.7071

    def add_noise_perc(
        self,
        start: float,
        dur: float = 0.045,
        amp: float = 0.07,
        pan: float = 0.0,
        seed: int = 42,
    ) -> None:
        """Shaker ou chimbal suave obtido por ruído branco filtrado (high-pass)."""
        rng = random.Random(seed)
        gl, gr = self._pan_gains(pan)
        s0 = int(round(start * SR))
        count = int(round(dur * SR))
        attack = max(1, int(0.002 * SR))
        exp = math.exp
        prev = 0.0
        left, right, n, loop = self.left, self.right, self.n, self.loop

        for i in range(count):
            t = i / SR
            raw = rng.uniform(-1.0, 1.0)
            hp = raw - prev
            prev = raw
            env = ((i / attack) if i < attack else 1.0) * exp(-t * (7.5 / max(0.015, dur)))
            sample = amp * env * hp * 0.5
            idx = (s0 + i) % n if loop else s0 + i
            if 0 <= idx < n:
                left[idx] += sample * gl
                right[idx] += sample * gr

    def apply_lowpass(self, cutoff_hz: float) -> None:
        """Filtro passa-baixas suave de 1 polo; em loops aquece o estado no fim do buffer."""
        dt = 1.0 / SR
        rc = 1.0 / (TWO_PI * cutoff_hz)
        alpha = dt / (rc + dt)
        left, right, n = self.left, self.right, self.n

        yl = 0.0
        yr = 0.0
        if self.loop:
            warmup = min(2048, n)
            for i in range(n - warmup, n):
                yl += alpha * (left[i] - yl)
                yr += alpha * (right[i] - yr)

        for i in range(n):
            yl += alpha * (left[i] - yl)
            yr += alpha * (right[i] - yr)
            left[i] = yl
            right[i] = yr

    def normalize(self, peak_db: float = -3.0, target_rms_db: float | None = None) -> None:
        """Normaliza com saturação macia opcional para evitar clipping duro."""
        left, right, n = self.left, self.right, self.n

        if target_rms_db is not None:
            sq_sum = 0.0
            for i in range(n):
                sq_sum += left[i] * left[i] + right[i] * right[i]
            rms = math.sqrt(sq_sum / (2.0 * n))
            if rms > 1e-9:
                gain = db_to_amp(target_rms_db) / rms
                for i in range(n):
                    left[i] *= gain
                    right[i] *= gain

        peak = 0.0
        for i in range(n):
            al = abs(left[i])
            ar = abs(right[i])
            if al > peak:
                peak = al
            if ar > peak:
                peak = ar

        ceiling = db_to_amp(peak_db)
        if peak > 1e-9 and (target_rms_db is None or peak > ceiling):
            scale = ceiling / peak
            for i in range(n):
                left[i] *= scale
                right[i] *= scale

    def write_wav(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        left, right, n = self.left, self.right, self.n
        chunk_frames = 4096

        with wave.open(str(path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            for start in range(0, n, chunk_frames):
                end = min(n, start + chunk_frames)
                interleaved: list[int] = []
                for i in range(start, end):
                    il = max(-32767, min(32767, int(round(left[i] * 32767.0))))
                    ir = max(-32767, min(32767, int(round(right[i] * 32767.0))))
                    interleaved.append(il)
                    interleaved.append(ir)
                wf.writeframes(struct.pack(f"<{len(interleaved)}h", *interleaved))


# ============================================================================
# 12 EFEITOS SONOROS (SFX) EM DÓ MAIOR / PENTATÔNICA
# ============================================================================

def build_sfx() -> dict[str, StereoBuffer]:
    sfx: dict[str, StereoBuffer] = {}

    # 1. ui-tap: pop orgânico de madeira/bolha em C4 (~65 ms)
    b = StereoBuffer(0.065)
    b.add_pop(0.0, hz("C5") * 1.15, hz("C4"), dur=0.055, amp=0.65)
    b.normalize(peak_db=-3.0)
    sfx["ui-tap"] = b

    # 2. ui-select: pluck seco de marimba em G4 (~115 ms)
    b = StereoBuffer(0.115)
    b.add_marimba(0.0, hz("G4"), dur=0.11, amp=0.65, brightness=0.35)
    b.normalize(peak_db=-3.0)
    sfx["ui-select"] = b

    # 3. pair-match: E5 -> G5 brilhante (~220 ms)
    b = StereoBuffer(0.24)
    b.add_marimba(0.0, hz("E5"), dur=0.13, amp=0.55, pan=-0.12, brightness=0.35)
    b.add_bell(0.075, hz("G5"), dur=0.16, amp=0.45, pan=0.12)
    b.normalize(peak_db=-3.0)
    sfx["pair-match"] = b

    # 4. correct-base: C5 -> G5 (quinta justa ascendente, ~340 ms)
    b = StereoBuffer(0.36)
    b.add_marimba(0.0, hz("C5"), dur=0.18, amp=0.60, pan=-0.10, brightness=0.30)
    b.add_marimba(0.085, hz("G5"), dur=0.26, amp=0.62, pan=0.10, brightness=0.32)
    b.add_bell(0.085, hz("G5"), dur=0.26, amp=0.30, pan=0.10)
    b.normalize(peak_db=-3.0)
    sfx["correct-base"] = b

    # 5. combo-step: base C5 cristalina + shimmer oitava (AudioEngine sobe o pitch na pentatônica)
    b = StereoBuffer(0.32)
    b.add_marimba(0.0, hz("C5"), dur=0.28, amp=0.62, brightness=0.38)
    b.add_bell(0.0, hz("C6"), dur=0.28, amp=0.28)
    b.normalize(peak_db=-3.0)
    sfx["combo-step"] = b

    # 6. combo-milestone: arpejo C5 - E5 - G5 - C6 + sparkle E6 (~780 ms)
    b = StereoBuffer(0.82)
    arp = [("C5", 0.0, -0.25), ("E5", 0.075, -0.10), ("G5", 0.15, 0.10), ("C6", 0.225, 0.25)]
    for note, t, pan in arp:
        b.add_marimba(t, hz(note), dur=0.36, amp=0.50, pan=pan, brightness=0.35)
        b.add_bell(t, hz(note), dur=0.42, amp=0.24, pan=pan)
    b.add_bell(0.31, hz("E6"), dur=0.48, amp=0.32, pan=0.0)
    b.add_rhodes(0.225, hz("C4"), dur=0.55, amp=0.22, pan=0.0, tine=0.15)
    b.normalize(peak_db=-3.0)
    sfx["combo-milestone"] = b

    # 7. wrong-soft: E4 -> Eb4 abafado (nunca agressivo, ~290 ms)
    b = StereoBuffer(0.30)
    b.add_marimba(0.0, hz("E4"), dur=0.15, amp=0.55, brightness=0.08)
    b.add_marimba(0.095, hz("Eb4"), dur=0.19, amp=0.52, brightness=0.05)
    b.apply_lowpass(850.0)
    b.normalize(peak_db=-3.5)
    sfx["wrong-soft"] = b

    # 8. heart-lost: G4 -> E4 -> C4 macio (~390 ms)
    b = StereoBuffer(0.42)
    b.add_felt_piano(0.0, hz("G4"), dur=0.16, amp=0.50, pan=-0.10)
    b.add_felt_piano(0.10, hz("E4"), dur=0.16, amp=0.46, pan=0.0)
    b.add_felt_piano(0.20, hz("C4"), dur=0.22, amp=0.44, pan=0.10)
    b.apply_lowpass(1400.0)
    b.normalize(peak_db=-3.5)
    sfx["heart-lost"] = b

    # 9. heart-recovered: escala pentatônica líquida C5-D5-E5-G5-C6 (~750 ms)
    b = StereoBuffer(0.78)
    scale = ["C5", "D5", "E5", "G5", "C6"]
    for idx, note in enumerate(scale):
        t = idx * 0.08
        pan = -0.25 + idx * 0.125
        b.add_marimba(t, hz(note), dur=0.34, amp=0.46, pan=pan, brightness=0.32)
        b.add_bell(t + 0.01, hz(note), dur=0.38, amp=0.22, pan=pan)
    b.normalize(peak_db=-3.0)
    sfx["heart-recovered"] = b

    # 10. quest-complete: resolução plagal Fmaj7 -> Cmaj9 (~980 ms)
    b = StereoBuffer(1.02)
    for note, pan in [("F3", -0.2), ("A3", -0.1), ("C4", 0.1), ("E4", 0.2)]:
        b.add_rhodes(0.0, hz(note), dur=0.38, amp=0.24, pan=pan, tine=0.22)
    for note, pan in [("C4", -0.25), ("E4", -0.1), ("G4", 0.05), ("B4", 0.18), ("D5", 0.25)]:
        b.add_rhodes(0.30, hz(note), dur=0.68, amp=0.22, pan=pan, tine=0.28)
    b.add_bell(0.32, hz("G5"), dur=0.58, amp=0.26, pan=0.0)
    b.normalize(peak_db=-3.0)
    sfx["quest-complete"] = b

    # 11. lesson-complete: motivo earworm C5-E5-G5-A5-C6 + acorde cheio Cmaj9 + baixo C3 (~1.9s)
    b = StereoBuffer(1.95)
    motif = [
        ("C5", 0.00, 0.24, -0.22),
        ("E5", 0.13, 0.24, -0.10),
        ("G5", 0.26, 0.24, 0.05),
        ("A5", 0.39, 0.22, 0.15),
        ("C6", 0.56, 1.15, 0.00),
    ]
    for note, t, d, pan in motif:
        b.add_marimba(t, hz(note), dur=d, amp=0.52, pan=pan, brightness=0.36)
        b.add_bell(t, hz(note), dur=d + 0.18, amp=0.26, pan=pan)
    b.add_bass(0.56, hz("C3"), dur=1.25, amp=0.38, punch=False)
    for note, pan in [("C4", -0.3), ("E4", -0.15), ("G4", 0.0), ("B4", 0.15), ("D5", 0.3)]:
        b.add_rhodes(0.56, hz(note), dur=1.30, amp=0.20, pan=pan, tine=0.25)
    b.add_bell(0.66, hz("E6"), dur=0.95, amp=0.20, pan=0.18)
    b.normalize(peak_db=-3.0)
    sfx["lesson-complete"] = b

    # 12. sprint-tick: tique seco de woodblock em G5 (~55 ms)
    b = StereoBuffer(0.06)
    b.add_pop(0.0, hz("G5") * 1.4, hz("G5"), dur=0.042, amp=0.65)
    b.normalize(peak_db=-3.0)
    sfx["sprint-tick"] = b

    return sfx


# ============================================================================
# 4 TRILHAS DE FUNDO (SEAMLESS LOOPS EM DÓ MAIOR)
# ============================================================================

def build_bgm_home() -> StereoBuffer:
    """96 BPM, 8 compassos (20.0s): Cmaj7 - Am7 - Fmaj7 - G6 (Rhodes + marimba + shaker)."""
    bpm = 96.0
    beat = 60.0 / bpm
    bar = 4.0 * beat
    buf = StereoBuffer(8.0 * bar, loop=True)

    prog = [
        ("C3", ["C4", "E4", "G4", "B4"], ["E5", "G5", "C5", "D5"]),
        ("A2", ["A3", "C4", "E4", "G4"], ["E5", "C5", "G4", "A4"]),
        ("F2", ["F3", "A3", "C4", "E4"], ["A4", "C5", "E5", "G5"]),
        ("G2", ["G3", "B3", "D4", "E4"], ["D5", "E5", "G5", "D5"]),
    ]

    for b_idx in range(8):
        t_bar = b_idx * bar
        bass_n, chord, arp = prog[b_idx % 4]

        # Baixo quente no tempo 1 e pulso leve no tempo 3.5
        buf.add_bass(t_bar, hz(bass_n), dur=bar * 0.62, amp=0.22)
        buf.add_bass(t_bar + 2.5 * beat, hz(bass_n), dur=beat * 1.3, amp=0.16)

        # Rhodes nos tempos 1 e 3
        for idx, note in enumerate(chord):
            pan = -0.28 + idx * 0.18
            buf.add_rhodes(t_bar + idx * 0.018, hz(note), dur=beat * 2.4, amp=0.13, pan=pan, tine=0.18)
            buf.add_rhodes(t_bar + 2.5 * beat + idx * 0.015, hz(note), dur=beat * 1.5, amp=0.09, pan=-pan, tine=0.12)

        # Pad aéreo sutil na 2ª metade do loop para criar progressão
        if b_idx >= 4:
            buf.add_pad(t_bar, hz(chord[1]), dur=bar, amp=0.055, pan=-0.3)
            buf.add_pad(t_bar, hz(chord[2]), dur=bar, amp=0.055, pan=0.3)

        # Motivo leve de marimba em colcheias espaçadas
        offsets = [0.5, 1.5, 2.0, 3.5]
        for step, off in enumerate(offsets):
            note = arp[(step + (1 if b_idx >= 4 else 0)) % len(arp)]
            pan = -0.35 if step % 2 == 0 else 0.35
            buf.add_marimba(t_bar + off * beat, hz(note), dur=0.34, amp=0.14, pan=pan, brightness=0.22)

        # Percussão super discreta (shaker nas colcheias + estalo suave nos tempos 2 e 4)
        for sub in range(8):
            amp = 0.042 if sub % 2 == 0 else 0.024
            buf.add_noise_perc(t_bar + sub * 0.5 * beat, dur=0.04, amp=amp, pan=0.22, seed=100 + b_idx * 8 + sub)
        buf.add_pop(t_bar + 1.0 * beat, hz("G4"), hz("C4"), dur=0.032, amp=0.09)
        buf.add_pop(t_bar + 3.0 * beat, hz("G4"), hz("C4"), dur=0.032, amp=0.09)

    buf.apply_lowpass(5200.0)
    buf.normalize(peak_db=-2.0, target_rms_db=-19.4)
    return buf


def build_bgm_study() -> StereoBuffer:
    """86 BPM, 8 compassos (~22.3s): Cadd9 - Fmaj7 - Am7 - Fmaj7 (foco profundo, low-pass ~3.8 kHz)."""
    bpm = 86.0
    beat = 60.0 / bpm
    bar = 4.0 * beat
    buf = StereoBuffer(8.0 * bar, loop=True)

    prog = [
        ("C3", ["C4", "D4", "E4", "G4"], ["C5", "G4", "E4", "G4"]),
        ("F2", ["F3", "A3", "C4", "E4"], ["C5", "A4", "E4", "A4"]),
        ("A2", ["A3", "C4", "E4", "G4"], ["E5", "C5", "G4", "C5"]),
        ("F2", ["F3", "A3", "C4", "E4"], ["D5", "C5", "A4", "G4"]),
    ]

    for b_idx in range(8):
        t_bar = b_idx * bar
        bass_n, chord, pulse_notes = prog[b_idx % 4]

        # Baixo redondo estável
        buf.add_bass(t_bar, hz(bass_n), dur=bar * 0.92, amp=0.20)

        # Felt piano abafado sustentando a harmonia
        for idx, note in enumerate(chord):
            pan = -0.25 + idx * 0.16
            buf.add_felt_piano(t_bar + idx * 0.025, hz(note), dur=bar * 0.96, amp=0.14, pan=pan)

        # Pulso constante em colcheias suaves (mantém estado de flow sem roubar atenção)
        for step in range(8):
            note = pulse_notes[step % len(pulse_notes)]
            pan = -0.20 if step % 2 == 0 else 0.20
            accent = 0.095 if step % 2 == 0 else 0.068
            buf.add_felt_piano(t_bar + step * 0.5 * beat, hz(note), dur=beat * 0.72, amp=accent, pan=pan)

        # Pad muito baixo para continuidade entre compassos
        buf.add_pad(t_bar, hz(chord[0]), dur=bar, amp=0.05, pan=-0.35)
        buf.add_pad(t_bar, hz(chord[2]), dur=bar, amp=0.05, pan=0.35)

    buf.apply_lowpass(3800.0)
    buf.normalize(peak_db=-2.5, target_rms_db=-19.4)
    return buf


def build_bgm_sprint() -> StereoBuffer:
    """124 BPM, 16 compassos (~31.0s): Am - F - C - G energético estilo arcade/indie."""
    bpm = 124.0
    beat = 60.0 / bpm
    bar = 4.0 * beat
    buf = StereoBuffer(16.0 * bar, loop=True)

    prog = [
        ("A2", ["A3", "C4", "E4"], ["A4", "C5", "E5", "G5"]),
        ("F2", ["F3", "A3", "C4"], ["F4", "A4", "C5", "E5"]),
        ("C3", ["C4", "E4", "G4"], ["C5", "E5", "G5", "C6"]),
        ("G2", ["G3", "B3", "D4"], ["G4", "B4", "D5", "G5"]),
    ]

    for b_idx in range(16):
        t_bar = b_idx * bar
        bass_n, chord, arp = prog[b_idx % 4]
        high_energy = b_idx >= 8

        # Bumbo nos tempos 1, 2, 3, 4 (four-on-the-floor leve)
        for q in range(4):
            buf.add_kick(t_bar + q * beat, amp=0.28)
            # Chimbal no contratempo
            buf.add_noise_perc(t_bar + (q + 0.5) * beat, dur=0.045, amp=0.075, pan=0.18, seed=300 + b_idx * 4 + q)
            if high_energy:
                buf.add_noise_perc(t_bar + (q + 0.25) * beat, dur=0.025, amp=0.032, pan=-0.18, seed=500 + b_idx * 4 + q)

        # Baixo synth pulsando em colcheias sincopadas
        for step in (0.0, 0.75, 1.5, 2.0, 2.75, 3.5):
            buf.add_bass(t_bar + step * beat, hz(bass_n), dur=beat * 0.48, amp=0.25, punch=True)

        # Acordes staccato no contratempo
        for off in (0.5, 2.0, 3.0):
            for idx, note in enumerate(chord):
                buf.add_rhodes(t_bar + off * beat, hz(note), dur=beat * 0.55, amp=0.10, pan=-0.2 + idx * 0.2, tine=0.30)

        # Arpejo contínuo de marimba/pluck
        for step in range(8):
            note = arp[step % len(arp)]
            pan = -0.32 if step % 2 == 0 else 0.32
            buf.add_marimba(t_bar + step * 0.5 * beat, hz(note), dur=0.18, amp=0.16, pan=pan, brightness=0.38)

        # Na 2ª metade do loop, adiciona brilho agudo para aumentar sensação de momentum
        if high_energy:
            buf.add_bell(t_bar + 0.0, hz(arp[3]), dur=0.30, amp=0.11, pan=-0.25)
            buf.add_bell(t_bar + 2.5 * beat, hz(arp[2]), dur=0.28, amp=0.10, pan=0.25)

    buf.apply_lowpass(6200.0)
    buf.normalize(peak_db=-2.0, target_rms_db=-19.1)
    return buf


def build_bgm_review() -> StereoBuffer:
    """82 BPM, 8 compassos (~23.4s): Fmaj7 - Cmaj7 - Dm9 - G6/9 (noturno e consolidativo)."""
    bpm = 82.0
    beat = 60.0 / bpm
    bar = 4.0 * beat
    buf = StereoBuffer(8.0 * bar, loop=True)

    prog = [
        ("F2", ["F3", "A3", "C4", "E4"], ["C5", "E5", "A4"]),
        ("C3", ["C4", "E4", "G4", "B4"], ["G5", "E5", "C5"]),
        ("D2", ["D3", "A3", "C4", "E4"], ["A4", "C5", "E5"]),
        ("G2", ["G3", "B3", "D4", "E4"], ["D5", "G4", "B4"]),
    ]

    for b_idx in range(8):
        t_bar = b_idx * bar
        bass_n, chord, kalimba = prog[b_idx % 4]

        buf.add_bass(t_bar, hz(bass_n), dur=bar * 0.90, amp=0.19)

        # Rhodes aberto com leve arpejo lento
        for idx, note in enumerate(chord):
            pan = -0.32 + idx * 0.21
            buf.add_rhodes(t_bar + idx * 0.055, hz(note), dur=bar * 0.94, amp=0.135, pan=pan, tine=0.16)

        # Pad atmosférico calmo
        buf.add_pad(t_bar, hz(chord[1]), dur=bar, amp=0.06, pan=-0.35)
        buf.add_pad(t_bar, hz(chord[3]), dur=bar, amp=0.05, pan=0.35)

        # Kalimba espaçada (espaço para memória respirar)
        for idx, off in enumerate((1.0, 2.5, 3.5)):
            note = kalimba[idx % len(kalimba)]
            pan = -0.35 if idx % 2 == 0 else 0.35
            buf.add_marimba(t_bar + off * beat, hz(note), dur=0.55, amp=0.14, pan=pan, brightness=0.26)
            buf.add_bell(t_bar + off * beat, hz(note), dur=0.45, amp=0.06, pan=-pan)

    buf.apply_lowpass(4200.0)
    buf.normalize(peak_db=-2.5, target_rms_db=-19.5)
    return buf


# ============================================================================
# PIPELINE DE EXPORTAÇÃO VIA FFMPEG
# ============================================================================

def encode_mp3(ffmpeg_bin: str, wav_path: Path, mp3_path: Path) -> None:
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(wav_path),
        "-ar",
        "48000",
        "-b:a",
        "128k",
        str(mp3_path),
    ]
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Gera os 12 SFX e 4 BGMs do EstudoPath em Dó Maior.")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("public/audio"),
        help="Diretório de saída dos MP3s (padrão: public/audio)",
    )
    parser.add_argument(
        "--keep-wav",
        action="store_true",
        help="Também salva os arquivos .wav originais em raw-audio/ para edição em DAW",
    )
    args = parser.parse_args()

    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("ERRO: FFmpeg não encontrado no PATH. Instale o FFmpeg ou adicione-o ao PATH.", file=sys.stderr)
        return 1

    sfx_dir = args.out / "sfx"
    bgm_dir = args.out / "bgm"
    sfx_dir.mkdir(parents=True, exist_ok=True)
    bgm_dir.mkdir(parents=True, exist_ok=True)

    wav_root = Path("raw-audio") if args.keep_wav else None

    with tempfile.TemporaryDirectory(prefix="estudopath_audio_") as tmp:
        tmp_path = Path(tmp)

        print("Gerando 12 efeitos sonoros (SFX) em Dó Maior...")
        sfx_map = build_sfx()
        for name, buf in sfx_map.items():
            wav_file = (wav_root / "sfx" / f"{name}.wav") if wav_root else (tmp_path / f"{name}.wav")
            mp3_file = sfx_dir / f"{name}.mp3"
            buf.write_wav(wav_file)
            encode_mp3(ffmpeg_bin, wav_file, mp3_file)
            print(f"  [OK] {mp3_file}")

        bgm_builders = [
            ("bgm-home", build_bgm_home),
            ("bgm-study", build_bgm_study),
            ("bgm-sprint", build_bgm_sprint),
            ("bgm-review", build_bgm_review),
        ]

        print("\nGerando 4 trilhas de fundo (BGM seamless loops)...")
        for name, builder in bgm_builders:
            buf = builder()
            wav_file = (wav_root / "bgm" / f"{name}.wav") if wav_root else (tmp_path / f"{name}.wav")
            mp3_file = bgm_dir / f"{name}.mp3"
            buf.write_wav(wav_file)
            encode_mp3(ffmpeg_bin, wav_file, mp3_file)
            print(f"  [OK] {mp3_file} ({buf.n / SR:.1f}s)")

    print("\nConcluído! Todos os 16 arquivos foram gerados em public/audio/.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
