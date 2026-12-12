// Procedural WebAudio sound for Lanterndeep: every effect is synthesised,
// there are no audio files. A soft cave drone sits under footsteps, chimes
// and wisp shrieks. The context is created lazily on the first user gesture
// so browsers never block it, and everything can be muted with M.

export class SoundSynth {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.droneStarted = false;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
    this.startCaveDrone();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.5,
        this.context.currentTime,
        0.03,
      );
    }
    return this.muted;
  }

  startCaveDrone() {
    if (this.droneStarted || !this.context) return;
    this.droneStarted = true;
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 240;
    for (const freq of [55, 82.4, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    filter.connect(gain);
    gain.connect(this.master);
  }

  tone({ freq, endFreq, type = "sine", seconds = 0.2, volume = 0.2, delay = 0 }) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  noiseBurst({ seconds = 0.08, volume = 0.12, filterFreq = 900, delay = 0 }) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  footstep(running) {
    this.noiseBurst({
      seconds: 0.06,
      volume: running ? 0.1 : 0.065,
      filterFreq: 480 + Math.random() * 260,
    });
  }

  gemChime(combo) {
    const base = 880 * Math.pow(2, Math.min(combo, 8) / 12);
    this.tone({ freq: base, type: "sine", seconds: 0.35, volume: 0.18 });
    this.tone({ freq: base * 2, type: "sine", seconds: 0.22, volume: 0.07, delay: 0.03 });
  }

  oilPickup() {
    this.tone({ freq: 392, endFreq: 587, type: "triangle", seconds: 0.28, volume: 0.16 });
    this.noiseBurst({ seconds: 0.18, volume: 0.05, filterFreq: 1600 });
  }

  keyPickup() {
    for (const [i, freq] of [659, 880, 1318].entries()) {
      this.tone({ freq, type: "triangle", seconds: 0.3, volume: 0.15, delay: i * 0.09 });
    }
  }

  gateUnlock() {
    this.noiseBurst({ seconds: 0.3, volume: 0.14, filterFreq: 300 });
    this.tone({ freq: 196, endFreq: 98, type: "square", seconds: 0.4, volume: 0.06 });
    this.tone({ freq: 784, type: "triangle", seconds: 0.4, volume: 0.12, delay: 0.22 });
  }

  gateRattle() {
    this.noiseBurst({ seconds: 0.12, volume: 0.12, filterFreq: 2200 });
    this.noiseBurst({ seconds: 0.1, volume: 0.1, filterFreq: 1800, delay: 0.09 });
    this.tone({ freq: 220, type: "square", seconds: 0.16, volume: 0.05 });
  }

  compassPulse() {
    this.tone({ freq: 1175, endFreq: 1568, type: "sine", seconds: 0.5, volume: 0.13 });
    this.tone({ freq: 587, type: "sine", seconds: 0.6, volume: 0.08, delay: 0.05 });
  }

  chalkScratch() {
    this.noiseBurst({ seconds: 0.14, volume: 0.09, filterFreq: 3200 });
  }

  wispShriek() {
    this.tone({ freq: 1568, endFreq: 622, type: "sawtooth", seconds: 0.42, volume: 0.07 });
    this.tone({ freq: 2093, endFreq: 880, type: "sine", seconds: 0.36, volume: 0.1, delay: 0.04 });
  }

  hurt() {
    this.tone({ freq: 311, endFreq: 155, type: "triangle", seconds: 0.35, volume: 0.2 });
    this.noiseBurst({ seconds: 0.2, volume: 0.12, filterFreq: 700 });
  }

  heartPickup() {
    this.tone({ freq: 523, type: "sine", seconds: 0.25, volume: 0.15 });
    this.tone({ freq: 784, type: "sine", seconds: 0.35, volume: 0.15, delay: 0.12 });
  }

  levelComplete() {
    for (const [i, freq] of [523, 659, 784, 1047].entries()) {
      this.tone({ freq, type: "triangle", seconds: 0.55, volume: 0.16, delay: i * 0.13 });
    }
  }

  victoryFanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((freq, i) => {
      this.tone({ freq, type: "triangle", seconds: 0.7, volume: 0.17, delay: i * 0.16 });
      this.tone({ freq: freq / 2, type: "sine", seconds: 0.7, volume: 0.08, delay: i * 0.16 });
    });
  }

  gameOver() {
    for (const [i, freq] of [392, 330, 262, 196].entries()) {
      this.tone({ freq, type: "triangle", seconds: 0.6, volume: 0.16, delay: i * 0.22 });
    }
  }

  uiClick() {
    this.tone({ freq: 740, type: "triangle", seconds: 0.09, volume: 0.1 });
  }
}
