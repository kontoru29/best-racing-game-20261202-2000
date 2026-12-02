// Sound, synthesised live with WebAudio — no audio files, no network. An engine hum
// whose pitch follows the player's speed, a filtered-noise skid when the car slides,
// short beeps for the start lights and a little fanfare at the finish. Everything is
// created lazily on the first user gesture, so a headless screenshot never needs it.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Skid: looped white noise through a band-pass, silent until a slide starts.
      const length = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buffer;
      skidSrc.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 1.4;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when, volume) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds + 0.05);
  }

  return {
    /** Call from a user gesture (start / restart) so the browser allows sound. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** Engine pitch and skid volume follow the player's speed and slide, each frame. */
    update(speedKmh, drifting, offTrack) {
      if (!started || muted || !ctx) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0.05 + Math.min(0.075, speedKmh / 2600), t, 0.08);
      engineOsc.frequency.setTargetAtTime(58 + speedKmh * 0.9, t, 0.06);
      skidGain.gain.setTargetAtTime(drifting ? 0.11 : offTrack ? 0.05 : 0, t, 0.05);
    },
    /** One red light lights up: a low beep. */
    light() {
      if (ensure()) beep(440, 0.12, 0, 0.16);
    },
    /** Green: a higher beep, and the engine wakes up. */
    go() {
      if (ensure()) {
        beep(880, 0.3, 0, 0.22);
        beep(1320, 0.22, 0.08, 0.12);
      }
    },
    /** The finish: three rising notes. */
    fanfare() {
      if (!ensure()) return;
      beep(523, 0.18, 0, 0.2);
      beep(659, 0.18, 0.16, 0.2);
      beep(784, 0.4, 0.32, 0.22);
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
  };
}
