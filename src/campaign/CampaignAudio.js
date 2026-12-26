/**
 * Zero-dependency Web Audio synthesizer for Campaign Mode SFX & engine hum.
 * Gracefully silent when muted or before user interaction.
 */
export function createCampaignAudio() {
  let ctx = null;
  let muted = true;
  let engineOsc = null;
  let engineGain = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 65;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur = 0.14, type = 'triangle', vol = 0.12, endFreq = null) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    setMuted(isMuted) {
      muted = Boolean(isMuted);
      if (!muted) ensureContext();
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      }
    },
    isMuted() {
      return muted;
    },
    updateEngine(speedRatio, isBoosting, active) {
      if (muted || !active || !engineOsc || !engineGain || !ctx) {
        if (engineGain && ctx) {
          engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        }
        return;
      }
      const freq = 58 + speedRatio * 145 + (isBoosting ? 55 : 0);
      engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(0.022 + speedRatio * 0.028 + (isBoosting ? 0.018 : 0), ctx.currentTime, 0.05);
    },
    playCountdown(go = false) {
      tone(go ? 880 : 440, go ? 0.32 : 0.14, 'triangle', 0.14);
    },
    playCoin() {
      tone(980, 0.09, 'sine', 0.12, 1480);
    },
    playNitro() {
      tone(210, 0.28, 'sawtooth', 0.06, 520);
    },
    playHit() {
      tone(140, 0.24, 'square', 0.13, 42);
    },
    playVictory() {
      if (muted) return;
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        setTimeout(() => tone(n, 0.22, 'triangle', 0.13), idx * 110);
      });
    },
    playGameOver() {
      if (muted) return;
      tone(290, 0.24, 'sawtooth', 0.1, 210);
      setTimeout(() => tone(190, 0.36, 'sawtooth', 0.11, 100), 210);
    },
  };
}
