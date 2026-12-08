// Synthesized sound, no audio files: a kick thump, a bounce click, the
// referee's whistle and the crowd's roar, all from one WebAudio graph.
// The context is created on the first user gesture (browsers refuse audio
// before one), and M toggles mute. Nothing here is needed for the game to
// run: every call is a no-op until the context exists.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function thump(freq, seconds, gain) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A boot or a pass: power 0..1 sets how hard it lands. */
    kick(power) {
      thump(95 + power * 40, 0.12, 0.25 + power * 0.5);
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.06);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2 + power * 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      src.connect(filter).connect(g).connect(master);
      src.start(t);
    },
    bounce() {
      thump(160, 0.05, 0.12);
    },
    click() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 660;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.08);
    },
    /** One blast, or three for full time when `long` is set. */
    whistle(long) {
      if (!ensure() || muted) return;
      const blasts = long ? [0, 0.45, 0.9] : [0];
      for (const offset of blasts) {
        const t = ctx.currentTime + offset;
        for (const freq of [2093, 2637]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
          g.gain.setValueAtTime(0.09, t + 0.28);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
          osc.connect(g).connect(master);
          osc.start(t);
          osc.stop(t + 0.36);
        }
      }
    },
    /** The crowd rising as the ball crosses the line. */
    cheer() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(1.6);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, t);
      filter.frequency.linearRampToValueAtTime(1100, t + 0.5);
      filter.frequency.linearRampToValueAtTime(700, t + 1.6);
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      src.connect(filter).connect(g).connect(master);
      src.start(t);
      src.stop(t + 1.7);
    },
  };
}
