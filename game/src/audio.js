// Tiny synthesized sound effects: no audio files, just WebAudio oscillators.
// Created lazily on the first user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    scanTick() { blip(660, 0.08, 'sine', 0.05); },
    scanDone() { blip(523, 0.12, 'sine', 0.08); setTimeout(() => blip(784, 0.22, 'sine', 0.08), 110); },
    pickup() { blip(880, 0.1, 'triangle', 0.07); },
    hit() { blip(140, 0.25, 'sawtooth', 0.08); },
    complete() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.08), i * 130)); },
  };
}
