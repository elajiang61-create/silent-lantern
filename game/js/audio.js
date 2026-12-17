(function (global) {
  'use strict';

  const AudioEngine = (() => {
    let ctx = null;
    let muted = false;
    let lastHeartbeat = 0;

    function ensureContext() {
      if (muted) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function playTone(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    function playNoiseBurst(dur, vol = 0.06, cutoff = 900) {
      const c = ensureContext();
      if (!c) return;
      const bufSize = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start();
    }

    return {
      isMuted: () => muted,
      toggleMute() { muted = !muted; return muted; },
      step(soft) { playNoiseBurst(0.055, soft ? 0.015 : 0.045, soft ? 420 : 1200); },
      chime() {
        playTone(1180, 0.45, 'sine', 0.08, 1170);
        setTimeout(() => playTone(1760, 0.35, 'triangle', 0.05), 35);
      },
      smoke() { playNoiseBurst(0.55, 0.09, 650); playTone(160, 0.3, 'sine', 0.05, 70); },
      snuff() { playNoiseBurst(0.18, 0.06, 520); playTone(320, 0.14, 'triangle', 0.05, 140); },
      switchClick() {
        playTone(520, 0.08, 'square', 0.05, 780);
        setTimeout(() => playTone(880, 0.12, 'triangle', 0.06), 70);
      },
      relic() {
        playTone(587.3, 0.22, 'triangle', 0.08);
        setTimeout(() => playTone(880, 0.25, 'triangle', 0.08), 90);
        setTimeout(() => playTone(1174.6, 0.38, 'sine', 0.09), 180);
      },
      suspicion() { playTone(240, 0.16, 'sawtooth', 0.035, 340); },
      alert() {
        playTone(220, 0.28, 'sawtooth', 0.08, 440);
        setTimeout(() => playTone(330, 0.32, 'sawtooth', 0.07, 190), 110);
      },
      heartbeat(nowMs) {
        if (nowMs - lastHeartbeat < 560) return;
        lastHeartbeat = nowMs;
        playTone(68, 0.12, 'sine', 0.11, 42);
        setTimeout(() => playTone(62, 0.1, 'sine', 0.08, 38), 145);
      },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => playTone(f, 0.38, 'triangle', 0.08), i * 110);
        });
      },
      caught() {
        playTone(190, 0.35, 'sawtooth', 0.09, 95);
        setTimeout(() => playTone(130, 0.45, 'sawtooth', 0.09, 60), 180);
      }
    };
  })();

  global.SilentLanternAudio = AudioEngine;
})(window);
