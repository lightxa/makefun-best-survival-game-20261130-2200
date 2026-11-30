// Embervale — tiny generated sounds. No audio files: every effect is a
// short WebAudio oscillator phrase, built on the first user gesture so the
// browser's autoplay rules stay happy. M mutes.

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
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  const sounds = {
    chop: () => tone(180, 0.08, 'square', 0.05, 90),
    pickup: () => { tone(660, 0.09, 'sine', 0.06); setTimeout(() => tone(880, 0.1, 'sine', 0.05), 70); },
    craft: () => { tone(440, 0.1, 'triangle', 0.06); setTimeout(() => tone(660, 0.14, 'triangle', 0.06), 90); },
    eat: () => tone(520, 0.12, 'sine', 0.05, 700),
    swing: () => tone(300, 0.1, 'sawtooth', 0.03, 140),
    hit: () => tone(140, 0.14, 'square', 0.08, 70),
    hurt: () => tone(220, 0.25, 'sawtooth', 0.09, 90),
    howl: () => tone(420, 0.7, 'sine', 0.04, 640),
  };
  return {
    play(name) { if (sounds[name]) sounds[name](); },
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
  };
}
