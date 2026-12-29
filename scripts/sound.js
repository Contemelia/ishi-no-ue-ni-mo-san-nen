// All sound is made here, in the browser. There are no audio files.

import { clamp, lerp } from './palette.js';

// The "in" scale on D, the one that sounds like an old koto.
const NOTES = [146.83, 155.56, 196, 220, 233.08, 293.66, 311.13, 392, 440];

export class Sound {
  constructor(muted) {
    this.muted = muted;
    this.context = null;
    this.untilPluck = 5;
    this.untilThud = 1;
    this.last = 4;
  }

  /** Must be called from a click or a key press. */
  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    this.context = context;

    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(context.destination);

    // A small valley to echo in.
    this.echo = context.createDelay(1.5);
    this.echo.delayTime.value = 0.43;
    const feedback = context.createGain();
    feedback.gain.value = 0.36;
    const dull = context.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 1500;
    this.echo.connect(dull).connect(feedback).connect(this.echo);
    const wet = context.createGain();
    wet.gain.value = 0.32;
    dull.connect(wet).connect(this.master);

    const seconds = 4;
    const noise = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    const stream = (type, frequency, quality) => {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.loopStart = 0;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = quality;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.master);
      source.start(0, Math.random() * seconds);
      return { filter, gain };
    };
    this.wind = stream('bandpass', 380, 0.9);
    this.rain = stream('highpass', 2600, 0.3);
    this.purr = stream('lowpass', 130, 0.6);
    const flutter = context.createOscillator();
    flutter.frequency.value = 23;
    const depth = context.createGain();
    depth.gain.value = 0;
    flutter.connect(depth).connect(this.purr.gain.gain);
    flutter.start();
    this.purrDepth = depth;

    // The stone hums, lower than you would notice.
    this.hum = context.createGain();
    this.hum.gain.value = 0;
    this.hum.connect(this.master);
    for (const [frequency, level] of [[73.4, 0.6], [73.9, 0.5], [110.1, 0.28], [146.6, 0.14]]) {
      const tone = context.createOscillator();
      tone.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.value = level;
      tone.connect(gain).connect(this.hum);
      tone.start();
    }

    // Crickets.
    const cricket = context.createOscillator();
    cricket.frequency.value = 4300;
    const chirp = context.createGain();
    chirp.gain.value = 0;
    const trill = context.createOscillator();
    trill.type = 'square';
    trill.frequency.value = 17;
    const trillDepth = context.createGain();
    trillDepth.gain.value = 0.5;
    trill.connect(trillDepth).connect(chirp.gain);
    this.crickets = context.createGain();
    this.crickets.gain.value = 0;
    cricket.connect(chirp).connect(this.crickets).connect(this.master);
    cricket.start();
    trill.start();

    this.plucked = NOTES.map((frequency) => this.makePluck(frequency));
    this.setMuted(this.muted);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.35);
  }

  /** A plucked string, by the Karplus-Strong method. */
  makePluck(frequency) {
    const { context } = this;
    const length = Math.floor(context.sampleRate * 2.6);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    const period = Math.round(context.sampleRate / frequency);
    let previous = 0;
    for (let index = 0; index < period; index += 1) {
      previous = lerp(previous, Math.random() * 2 - 1, 0.55);
      data[index] = previous;
    }
    for (let index = period; index < length; index += 1) {
      data[index] = 0.4975 * (data[index - period] + data[Math.max(0, index - period - 1)]);
    }
    return buffer;
  }

  play(buffer, level, when = 0) {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(this.master);
    gain.connect(this.echo);
    source.start(context.currentTime + when);
  }

  phrase(warmth) {
    const count = Math.random() < 0.35 + warmth * 0.3 ? (Math.random() < 0.5 ? 3 : 2) : 1;
    let when = 0;
    for (let index = 0; index < count; index += 1) {
      const step = Math.floor(Math.random() * 5) - 2;
      this.last = clamp(this.last + step, 0, NOTES.length - 1);
      this.play(this.plucked[this.last], 0.2 + Math.random() * 0.1, when);
      when += 0.34 + Math.random() * 0.5;
    }
  }

  /** The temple bell, for a year gone by. */
  bell() {
    if (!this.context) return;
    const { context } = this;
    const now = context.currentTime;
    for (const [ratio, level, length] of [[1, 0.2, 7], [2.01, 0.09, 5], [2.74, 0.06, 3.4], [4.1, 0.03, 2], [5.4, 0.018, 1.2]]) {
      const tone = context.createOscillator();
      tone.frequency.value = 98 * ratio;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      tone.connect(gain);
      gain.connect(this.master);
      gain.connect(this.echo);
      tone.start(now);
      tone.stop(now + length);
    }
  }

  thud() {
    const { context } = this;
    const now = context.currentTime;
    const tone = context.createOscillator();
    tone.frequency.setValueAtTime(92, now);
    tone.frequency.exponentialRampToValueAtTime(38, now + 0.35);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    tone.connect(gain);
    gain.connect(this.master);
    gain.connect(this.echo);
    tone.start(now);
    tone.stop(now + 0.65);
  }

  update({ delta, time, snow, rain, dark, summer, warmth, pulse, purring, fireworks }) {
    if (!this.context || this.muted || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const ease = (parameter, value, seconds = 0.8) => parameter.setTargetAtTime(value, now, seconds);
    const gust = 0.5 + 0.5 * Math.sin(time * 0.21) * Math.sin(time * 0.083 + 1);
    ease(this.wind.gain.gain, lerp(0.035, 0.12, snow) * (0.45 + gust));
    ease(this.wind.filter.frequency, lerp(260, 620, gust));
    ease(this.rain.gain.gain, rain * 0.05);
    ease(this.hum.gain, 0.008 + warmth * 0.075 + pulse * (0.03 + warmth * 0.05), 0.5);
    ease(this.crickets.gain, summer * dark * (Math.sin(time * 0.9) > -0.2 ? 0.009 : 0.001), 0.2);
    ease(this.purr.gain.gain, purring ? 0.1 : 0);
    ease(this.purrDepth.gain, purring ? 0.09 : 0);

    this.untilPluck -= delta;
    if (this.untilPluck <= 0) {
      this.phrase(warmth);
      this.untilPluck = lerp(9, 4.5, warmth) + Math.random() * 6;
    }
    if (fireworks) {
      this.untilThud -= delta;
      if (this.untilThud <= 0) {
        this.thud();
        this.untilThud = 0.7 + Math.random() * 1.3;
      }
    }
  }

  suspend() {
    this.context?.suspend();
  }

  resume() {
    this.context?.resume();
  }
}
