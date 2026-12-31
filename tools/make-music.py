"""
The score for A Sky Full of Us: an original piece, synthesised here from nothing but maths,
so there is no recording or licence to worry about.   python tools/make-music.py

One bar is 3 seconds (80 bpm, 4/4), the same grid js/film.js uses:
  bar 0 night sky   bar 4 (12s) the flame   bar 6 (18s) release   bar 10 (30s) the heart
  bar 12 (36s) the letter   bar 14 (42s) last chord, ringing out to 45s
"""
import subprocess
import wave
from pathlib import Path
import numpy as np

SR, DUR, BAR = 44100, 45.0, 3.0
BEAT = BAR / 4
N = int(SR * DUR)
OUT = Path(__file__).resolve().parent.parent / "assets" / "audio"
rng = np.random.default_rng(2027)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def bus():
    return np.zeros((2, N + SR * 8))


def put(b, at, sig, gain=1.0, pan=0.0):
    i = max(0, int(at * SR))
    sig = sig[: b.shape[1] - i] * gain
    b[0, i : i + len(sig)] += sig * np.cos((pan + 1) * np.pi / 4)
    b[1, i : i + len(sig)] += sig * np.sin((pan + 1) * np.pi / 4)


def band(x, lo, hi, soft=0.35):
    """Smooth band-pass in the frequency domain."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    shape = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x) * shape, len(x))


def piano(m, vel=0.6, length=4.5):
    """Felt piano: slightly stretched partials, each dying at its own rate, and a soft hammer."""
    f0, t = hz(m), np.arange(int(length * SR)) / SR
    out = np.zeros_like(t)
    for n in range(1, 13):
        f = n * f0 * np.sqrt(1 + 0.00035 * n * n)
        if f > 9000:
            break
        amp = np.exp(-(n - 1) * (0.92 - 0.42 * vel)) * (1.0 if n > 1 else 1.15)
        rate = (0.55 + 0.0016 * f0) * (1 + 0.33 * (n - 1))
        env = 0.72 * np.exp(-rate * 1.7 * t) + 0.28 * np.exp(-rate * 0.45 * t)
        for cents in (-0.7, 0.8):
            out += 0.5 * amp * env * np.sin(2 * np.pi * f * 2 ** (cents / 1200) * t + rng.uniform(0, 0.6))
    k = int(0.05 * SR)
    out[:k] += band(rng.normal(size=k), 120, 900) * np.exp(-np.arange(k) / SR * 90) * 0.5 * vel
    out *= np.minimum(1, t / 0.006) * np.minimum(1, (length - t) / 0.4)
    return out * vel


def strings(m, length, attack=1.1, release=1.6, bright=1500):
    t = np.arange(int((length + release) * SR)) / SR
    out = np.zeros_like(t)
    vib = 0.0028 * np.sin(2 * np.pi * 5.1 * t + rng.uniform(0, 6)) * np.clip(t - 0.6, 0, 1)
    for _ in range(5):
        f = hz(m) * 2 ** (rng.uniform(-7, 7) / 1200)
        phase = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR + rng.uniform(0, 6)
        for n in range(1, 9):
            if n * f < 7000:
                out += np.sin(n * phase) / n / (1 + (n * f / bright) ** 2)
    env = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((length + release - t) / release, 0, 1) ** 1.5
    return out * env / 5


def pad(m, length):
    t = np.arange(int((length + 2) * SR)) / SR
    out = sum(np.sin(2 * np.pi * hz(m) * 2 ** (c / 1200) * t + rng.uniform(0, 6)) for c in (-5, 0, 6))
    out = out + 0.25 * np.sin(4 * np.pi * hz(m) * t)
    return out * np.clip(t / 1.6, 0, 1) * np.clip((length + 2 - t) / 2, 0, 1) / 3


def chime(m, length=3.0):
    t = np.arange(int(length * SR)) / SR
    parts = ((1, 1, 1.5), (2.76, 0.35, 2.8), (5.4, 0.14, 5.0))
    return sum(a * np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-d * t) for r, a, d in parts) * np.minimum(1, t / 0.003)


keys, strs, pads, bells, fx = bus(), bus(), bus(), bus(), bus()

# D major, one chord a bar. The G minor in bar 13 is the lump in the throat before home.
CHORDS = [
    [38, 57, 62, 64, 66], [43, 57, 59, 62, 66], [47, 57, 62, 64, 66], [45, 57, 59, 62, 64],
    [43, 59, 62, 66, 69], [45, 57, 61, 64, 69], [38, 57, 62, 66, 69], [49, 57, 61, 64, 69],
    [47, 59, 62, 66, 71], [43, 59, 62, 67, 71], [38, 62, 66, 69, 74], [45, 61, 64, 69, 73],
    [43, 59, 62, 66, 69], [43, 58, 62, 67, 70], [38, 57, 62, 66, 69],
]
LOUD = [0.24, 0.3, 0.36, 0.38, 0.44, 0.5, 0.6, 0.64, 0.7, 0.76, 0.82, 0.66, 0.46, 0.4, 0.4]
for b, chord in enumerate(CHORDS):
    at, v = b * BAR, LOUD[b]
    put(keys, at, piano(chord[0], v * 0.95, 5), 0.8, -0.25)
    if b == 14:  # last chord, rolled
        for i, m in enumerate(chord[1:] + [74, 81]):
            put(keys, at + 0.09 * i, piano(m, 0.36, 5), 0.7, -0.1 + i * 0.07)
    elif b < 2 or b >= 12:  # sparse
        for i, k in enumerate([1, 3, 4, 2]):
            put(keys, at + (i + 0.5) * BEAT + rng.uniform(-0.01, 0.01), piano(chord[k], v * 0.7), 0.62, -0.15 + k * 0.08)
    else:  # flowing eighths
        for i, k in enumerate([1, 2, 3, 4, 3, 2, 3, 4]):
            put(keys, at + i * BEAT / 2 + rng.uniform(-0.008, 0.008), piano(chord[k], v * (0.72 if i else 0.85), 3.5), 0.55, -0.2 + k * 0.1)
    for m in (chord[0] + 12, chord[2], chord[4]):
        put(pads, at - (0.4 if b else 0), pad(m, BAR), 0.05 + 0.03 * v, rng.uniform(-0.5, 0.5))
    if b >= 3:
        level = [0, 0, 0, 0.25, 0.4, 0.5, 0.75, 0.85, 0.95, 1.05, 1.15, 0.85, 0.5, 0.48, 0.42][b]
        voices = [chord[0] + 12, chord[1], chord[3]] + ([chord[4] + 12] if 6 <= b <= 11 else [])
        for i, m in enumerate(voices):
            put(strs, at - 0.25, strings(m, BAR + 0.1, bright=1100 + 900 * level), 0.1 * level, -0.55 + i * 0.36)

# The melody: (beat from the start, note, loudness). It waits, climbs with the lantern, then comes home.
MELODY = [
    (5, 78, 0.34), (6, 76, 0.3), (7, 74, 0.3), (9, 73, 0.32), (10, 74, 0.34), (11, 69, 0.32),
    (13, 71, 0.36), (14, 73, 0.36), (15, 76, 0.38),
    (16, 78, 0.5), (18, 81, 0.46), (19, 78, 0.42), (20, 76, 0.48), (22, 73, 0.44), (23, 76, 0.46),
    (24, 81, 0.62), (26, 78, 0.54), (27, 81, 0.56), (28, 85, 0.64), (30, 81, 0.58), (31, 83, 0.58),
    (32, 86, 0.68), (34, 85, 0.6), (35, 81, 0.58), (36, 83, 0.66), (37, 86, 0.68), (38, 88, 0.72), (39, 85, 0.7),
    (40, 90, 0.8), (42, 86, 0.64), (43, 88, 0.62), (44, 85, 0.62), (46, 81, 0.54),
    (48, 78, 0.44), (50, 81, 0.42), (51, 79, 0.38), (52, 79, 0.4), (54, 74, 0.36), (55, 76, 0.34), (56.6, 78, 0.38),
]
for beat, m, v in MELODY:
    put(keys, beat * BEAT + 0.012, piano(m, v, 4.5), 0.9, 0.12)
    if 24 <= beat < 47:
        put(strs, beat * BEAT - 0.08, strings(m - 12, 1.3, attack=0.35, release=0.9, bright=2200), 0.075 * v, 0.3)
for beat, m in [(0, 93), (2.6, 90), (4.2, 98), (7.5, 95), (12, 97), (58, 98), (58.7, 102)]:
    put(bells, beat * BEAT + 0.4, chime(m), 0.03, rng.uniform(-0.7, 0.7))

# ── sound effects, placed on the picture ──
noise = lambda s: rng.normal(size=int(s * SR))
wind = band(noise(DUR), 180, 620)
gust = np.interp(np.arange(len(wind)) / SR, [0, 1.5, 4, 7, 9, 12, 16, 18, 21, 25, 29, 33, 40, 45], [0, 0.6, 1, 0.55, 0.8, 0.35, 0.3, 0.8, 1.15, 0.9, 0.7, 0.35, 0.3, 0.1])
put(fx, 0, wind * gust, 0.034, -0.3)
put(fx, 0.011, wind * gust, 0.034, 0.3)
# the flame catching: a soft breath of air, then a quiet crackle
t = np.arange(int(1.3 * SR)) / SR
put(fx, 11.95, band(noise(1.3), 160, 1500) * np.clip(t / 0.1, 0, 1) * np.exp(-3.4 * t), 0.17)
for _ in range(46):
    k = np.arange(int(0.012 * SR)) / SR
    put(fx, 12.1 + rng.exponential(1.1), rng.normal(size=len(k)) * np.exp(-k * 500), rng.uniform(0.008, 0.028), rng.uniform(-0.3, 0.3))
# letting go
t = np.arange(int(2.4 * SR)) / SR
put(fx, 17.9, band(noise(2.4), 240, 1300) * np.sin(np.pi * t / 2.4) ** 2, 0.07)
SCALE = [86, 88, 90, 93, 95, 98, 100, 102, 105]


def sparkle(at, n, spread, gain, rising=True):
    for i in range(n):
        m = SCALE[min(8, int(i / n * 9))] if rising else SCALE[rng.integers(0, 9)]
        put(bells, at + spread * i / n + rng.uniform(0, 0.03), chime(m, 1.8), gain * rng.uniform(0.5, 1), rng.uniform(-0.8, 0.8))


sparkle(12.25, 9, 1.0, 0.022)
sparkle(18.1, 10, 1.4, 0.022)
sparkle(20.5, 14, 8.0, 0.011, False)
sparkle(29.3, 14, 1.0, 0.026)
sparkle(31.6, 16, 1.4, 0.018, False)
sparkle(35.7, 9, 1.0, 0.017)
sparkle(38.6, 5, 1.0, 0.013)

# ── room and mix ──
t = np.arange(int(3.4 * SR)) / SR
rooms = []
for _ in range(2):
    ir = band(rng.normal(size=len(t)), 160, 4200) * np.exp(-2.1 * t) * np.clip(t / 0.018, 0, 1)
    rooms.append(ir / np.sqrt((ir ** 2).sum()))
dry = keys * 0.5 + strs * 1.35 + pads * 1.3 + bells + fx
send = keys * 0.24 + strs * 0.75 + pads * 0.4 + bells * 0.9 + fx * 0.15
size = 2 ** int(np.ceil(np.log2(dry.shape[1] + len(t))))
wet = np.array([np.fft.irfft(np.fft.rfft(send[c], size) * np.fft.rfft(rooms[c], size), size)[: dry.shape[1]] for c in range(2)])
mix = (dry + wet * 0.62)[:, :N]
time = np.arange(N) / SR
mix *= np.clip(time / 0.4, 0, 1) * np.where(time > 42.8, np.cos(np.clip((time - 42.8) / 2.2, 0, 1) * np.pi / 2) ** 1.5, 1)
mix /= np.abs(mix).max()
mix = np.tanh(mix * 1.25) / np.tanh(1.25) * 0.84
assert np.isfinite(mix).all() and mix.shape[1] == N

OUT.mkdir(parents=True, exist_ok=True)
wav = OUT / "a-sky-full-of-us.wav"
with wave.open(str(wav), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(wav.with_suffix(".m4a"))], check=True)
for s in range(0, 45, 3):
    r = mix[:, s * SR : (s + 3) * SR]
    print(f"{s:2d}s  {20 * np.log10(np.sqrt((r ** 2).mean()) + 1e-9):6.1f} dB")
