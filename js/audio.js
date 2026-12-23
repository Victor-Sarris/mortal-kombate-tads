(function (MK) {
  "use strict";

  class AudioManager {
    constructor() {
      this._ctx = null;
      this.enabled = true;
    }

    _ensureContext() {
      if (!this.enabled) {
        return null;
      }
      if (!this._ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        try {
          this._ctx = new AudioCtx();
        } catch (_err) {
          return null;
        }
      }
      if (this._ctx.state === "suspended") {
        this._ctx.resume().catch(function () {});
      }
      return this._ctx;
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playHover();
      }
      return this.enabled;
    }

    playHover() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.045);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playStart() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;

      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = "sawtooth";
      boom.frequency.setValueAtTime(110, now);
      boom.frequency.exponentialRampToValueAtTime(36, now + 0.42);
      boomGain.gain.setValueAtTime(0.14, now);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(90, now + 0.42);
      boom.connect(filter);
      filter.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 0.46);

      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.045;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(notes[i], t);
        gain.gain.setValueAtTime(0.065, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      }
    }
  }

  MK.AudioManager = AudioManager;
})((window.MortalKode = window.MortalKode || {}));
