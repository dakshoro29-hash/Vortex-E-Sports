/**
 * Gentle synthesized Web Audio API feedback for moves, bounces, captures, and drills.
 */

let ctx: AudioContext | null = null;
let muted = false;

export function setAudioMuted(next: boolean): void {
  muted = next;
}

export function isAudioMuted(): boolean {
  return muted;
}

function getContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(
  freq: number,
  endFreq: number,
  duration: number,
  volume = 0.08,
  type: OscillatorType = 'triangle',
  delay = 0,
): void {
  const audio = getContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export const sfx = {
  drop(): void {
    playTone(210, 120, 0.11, 0.09, 'triangle');
  },
  stone(): void {
    playTone(540, 320, 0.06, 0.06, 'sine');
  },
  flip(): void {
    playTone(320, 480, 0.09, 0.07, 'triangle');
  },
  capture(): void {
    playTone(280, 520, 0.09, 0.08, 'triangle');
    playTone(520, 660, 0.11, 0.06, 'sine', 0.06);
  },
  paddle(): void {
    playTone(360, 260, 0.065, 0.08, 'square');
  },
  wall(): void {
    playTone(200, 160, 0.05, 0.045, 'sine');
  },
  score(): void {
    playTone(440, 554, 0.12, 0.07, 'triangle');
    playTone(554, 659, 0.18, 0.07, 'triangle', 0.09);
  },
  win(): void {
    playTone(392, 392, 0.14, 0.07, 'triangle', 0);
    playTone(494, 494, 0.14, 0.07, 'triangle', 0.1);
    playTone(587, 587, 0.24, 0.08, 'triangle', 0.2);
  },
  lose(): void {
    playTone(330, 294, 0.16, 0.06, 'sine', 0);
    playTone(262, 220, 0.24, 0.06, 'sine', 0.14);
  },
  drillHit(): void {
    playTone(620, 780, 0.075, 0.06, 'sine');
  },
  drillMiss(): void {
    playTone(170, 120, 0.12, 0.06, 'triangle');
  },
  cueStrike(): void {
    playTone(190, 90, 0.09, 0.1, 'triangle');
  },
  clack(): void {
    playTone(760, 480, 0.04, 0.055, 'sine');
  },
  pocket(): void {
    playTone(260, 130, 0.14, 0.09, 'triangle');
    playTone(180, 95, 0.14, 0.06, 'sine', 0.05);
  },
  chomp(): void {
    playTone(280, 440, 0.05, 0.038, 'triangle');
  },
  coin(): void {
    playTone(988, 988, 0.05, 0.055, 'sine', 0);
    playTone(1319, 1319, 0.14, 0.055, 'sine', 0.045);
  },
  jump(): void {
    playTone(240, 560, 0.11, 0.055, 'square');
  },
  spring(): void {
    playTone(200, 740, 0.16, 0.07, 'triangle');
    playTone(360, 900, 0.18, 0.05, 'sine', 0.05);
  },
  powerUp(): void {
    playTone(392, 523, 0.08, 0.06, 'triangle', 0);
    playTone(523, 659, 0.08, 0.06, 'triangle', 0.07);
    playTone(659, 784, 0.14, 0.07, 'triangle', 0.14);
  },
  hurt(): void {
    playTone(240, 95, 0.22, 0.07, 'sawtooth');
  },
  slice(): void {
    playTone(920, 260, 0.085, 0.065, 'sawtooth');
  },
  flap(): void {
    playTone(300, 480, 0.075, 0.05, 'triangle');
  },
  nitro(): void {
    playTone(140, 420, 0.22, 0.06, 'sawtooth');
  },
  crash(): void {
    playTone(150, 55, 0.28, 0.1, 'sawtooth');
  },
  match(): void {
    playTone(523, 659, 0.09, 0.06, 'sine', 0);
    playTone(659, 784, 0.14, 0.065, 'triangle', 0.07);
  },
  laser(): void {
    playTone(860, 220, 0.08, 0.045, 'square');
  },
  lineClear(): void {
    playTone(440, 554, 0.08, 0.06, 'triangle', 0);
    playTone(554, 659, 0.08, 0.06, 'triangle', 0.06);
    playTone(659, 880, 0.16, 0.07, 'triangle', 0.12);
  },
  brick(): void {
    playTone(520, 320, 0.05, 0.055, 'square');
  },
  rotate(): void {
    playTone(340, 420, 0.04, 0.035, 'triangle');
  },
  boom(): void {
    playTone(130, 45, 0.22, 0.085, 'sawtooth');
  },
  hop(): void {
    playTone(260, 460, 0.065, 0.055, 'triangle');
  },
  bonk(): void {
    playTone(220, 95, 0.09, 0.085, 'square');
    playTone(340, 180, 0.06, 0.05, 'triangle', 0.02);
  },
  bumper(): void {
    playTone(540, 880, 0.075, 0.07, 'sine');
    playTone(420, 620, 0.09, 0.05, 'triangle', 0.03);
  },
  flipper(): void {
    playTone(180, 310, 0.045, 0.065, 'square');
  },
  mine(): void {
    playTone(210, 115, 0.075, 0.075, 'triangle');
  },
  placeBlock(): void {
    playTone(320, 220, 0.06, 0.065, 'square');
  },
  craft(): void {
    playTone(440, 554, 0.07, 0.06, 'sine', 0);
    playTone(554, 659, 0.07, 0.06, 'sine', 0.06);
    playTone(659, 880, 0.14, 0.07, 'triangle', 0.12);
  },
};
