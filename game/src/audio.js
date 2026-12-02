// Synthesized sound effects: short WebAudio oscillator blips, no audio files.
// The audio context is created lazily on the first user gesture, so a quiet
// page load never asks the browser for sound.

const BLIPS = {
  shoot: { freq: 880, end: 420, dur: 0.07, type: 'square', vol: 0.05 },
  kill: { freq: 320, end: 60, dur: 0.22, type: 'sawtooth', vol: 0.09 },
  hit: { freq: 160, end: 50, dur: 0.30, type: 'sawtooth', vol: 0.12 },
  powerup: { freq: 523, end: 1046, dur: 0.18, type: 'sine', vol: 0.10 },
  wave: { freq: 392, end: 784, dur: 0.25, type: 'triangle', vol: 0.08 },
  over: { freq: 220, end: 55, dur: 0.6, type: 'triangle', vol: 0.10 },
};

export function createAudio() {
  let context = null;

  function unlock() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
    } catch {
      context = null;
    }
  }

  /** Play one named event ('shoot', 'kill', 'hit', 'powerup', 'wave', 'over'). */
  function play(name) {
    if (!context) return;
    const blip = BLIPS[name];
    if (!blip) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = blip.type;
      osc.frequency.setValueAtTime(blip.freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(blip.end, 1), now + blip.dur);
      gain.gain.setValueAtTime(blip.vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + blip.dur);
      osc.connect(gain).connect(context.destination);
      osc.start(now);
      osc.stop(now + blip.dur + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return { unlock, play };
}
