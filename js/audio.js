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

    playMove(playerNum) {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const baseFreq = playerNum === 2 ? 392 : 523.25;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.035);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playSelect(playerNum) {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const notes = playerNum === 2 ? [440, 554.37, 659.25] : [523.25, 659.25, 783.99];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.035;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(notes[i], t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      }
    }

    playCancel() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.085);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    playError() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.07;
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(140 - i * 24, t);
        gain.gain.setValueAtTime(0.04, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.065);
      }
    }

    playMatchReady() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;

      const gong = ctx.createOscillator();
      const gongGain = ctx.createGain();
      gong.type = "sawtooth";
      gong.frequency.setValueAtTime(98, now);
      gong.frequency.exponentialRampToValueAtTime(42, now + 0.55);
      gongGain.gain.setValueAtTime(0.15, now);
      gongGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(580, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + 0.55);
      gong.connect(filter);
      filter.connect(gongGain);
      gongGain.connect(ctx.destination);
      gong.start(now);
      gong.stop(now + 0.62);

      const chord = [261.63, 392.0, 523.25, 659.25];
      for (let i = 0; i < chord.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.05;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(chord[i], t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      }
    }
  }

  MK.AudioManager = AudioManager;
})((window.MortalKode = window.MortalKode || {}));
