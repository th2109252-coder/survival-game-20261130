// Tiny synthesised sound effects (Web Audio, no audio files): chopping is a
// woody knock, a wolf's snarl is a low sawtooth, gathering is a soft pluck.
// Created lazily on the first user gesture; M mutes.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = undefined;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx || null;
  }
  function noiseBurst(duration, freq, gain) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(ac.destination);
    src.start();
  }
  function tone(freq0, freq1, duration, gain, type = 'sine') {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), ac.currentTime + duration);
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(g); g.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + duration);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    chop() { noiseBurst(0.09, 700, 0.4); tone(180, 90, 0.08, 0.2, 'triangle'); },
    gather() { tone(520, 780, 0.12, 0.18); },
    build() { tone(220, 220, 0.1, 0.25, 'square'); setTimeout(() => tone(330, 330, 0.12, 0.25, 'square'), 110); },
    eat() { tone(440, 660, 0.1, 0.15); },
    hit() { noiseBurst(0.2, 900, 0.35); tone(160, 60, 0.25, 0.25, 'sawtooth'); },
    wolfDown() { tone(300, 90, 0.4, 0.25, 'sawtooth'); },
    night() { tone(220, 110, 0.8, 0.15, 'sine'); },
    dawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, f, 0.2, 0.18), i * 130)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.25, 0.22), i * 140)); },
  };
}
