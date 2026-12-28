(function (MK) {
  "use strict";

  class AudioManager {
    constructor() {
      this._ctx = null;
      this.enabled = true;
      this.music = MK.MusicPlayer ? new MK.MusicPlayer() : null;
      /** Avisa as telas para atualizarem o texto do botão de som. */
      this.onSoundChange = null;
    }

    /** Toca a trilha da fase ("intro" ou "battle"); forceNew sorteia outra música. */
    playMusic(phase, forceNew) {
      if (this.music) {
        this.music.play(phase, forceNew);
      }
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

    _playNoiseBurst(ctx, duration, filterFreq, gainPeak) {
      const sampleRate = ctx.sampleRate;
      const frameCount = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(1.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.01);
    }

    /** Alterna o som: tudo ligado -> só efeitos (sem música) -> tudo desligado. */
    toggle() {
      const musicOn = Boolean(this.music && this.music.enabled);
      const turnAllOn = !this.enabled;
      if (this.music) {
        this.music.setEnabled(turnAllOn);
      }
      if (!musicOn) {
        this.enabled = turnAllOn;
      }
      if (this.enabled) {
        this.playHover();
      }
      if (typeof this.onSoundChange === "function") {
        this.onSoundChange();
      }
      return this.enabled;
    }

    getSoundLabel() {
      if (!this.enabled) {
        return "SOM: OFF";
      }
      return this.music && !this.music.enabled ? "SOM: SÓ SFX" : "SOM: ON";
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

    // --- Efeitos sonoros de combate ---

    playSwing(kind) {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const k = String(kind);
      const isSpecial = k === "special" || k === "super" || k.indexOf("sig_") === 0;
      const isKick = k === "kick" || k === "sweep" || k === "air_kick" || k.indexOf("st:") === 0;
      const freq = isSpecial ? 720 : isKick ? 980 : 1350;
      const dur = isSpecial ? 0.14 : isKick ? 0.095 : 0.07;
      this._playNoiseBurst(ctx, dur, freq, isSpecial ? 0.08 : 0.05);

      if (isSpecial) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    }

    playHit(kind) {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const isHeavy = kind !== "punch" && kind !== "air_punch";

      // Impacto grave (punch/thud)
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(isHeavy ? 170 : 210, now);
      thud.frequency.exponentialRampToValueAtTime(42, now + (isHeavy ? 0.14 : 0.09));
      thudGain.gain.setValueAtTime(isHeavy ? 0.16 : 0.11, now);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.15 : 0.1));
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + (isHeavy ? 0.16 : 0.11));

      // Estalo seco de contato
      this._playNoiseBurst(ctx, isHeavy ? 0.09 : 0.055, isHeavy ? 1100 : 1650, isHeavy ? 0.11 : 0.075);
    }

    playBlock() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);

      this._playNoiseBurst(ctx, 0.04, 2400, 0.05);
    }

    playRoundStart() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const notes = [293.66, 369.99];
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.09;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(notes[i], t);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      }
    }

    playFight() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const chord = [392.0, 493.88, 587.33];
      for (let i = 0; i < chord.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(chord[i], now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1400, now);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }

    // --- Efeitos dos golpes, itens e segredos ---

    /** Nota simples com envelope; base dos efeitos abaixo. */
    _tone(type, from, to, dur, vol, delay) {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const t = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _noise(dur, freq, vol) {
      const ctx = this._ensureContext();
      if (ctx) {
        this._playNoiseBurst(ctx, dur, freq, vol);
      }
    }

    _melody(notes, step, type, vol, dur) {
      for (let i = 0; i < notes.length; i++) {
        this._tone(type, notes[i], notes[i], dur, vol, i * step);
      }
    }

    playDenied() {
      this._tone("square", 180, 120, 0.09, 0.035);
    }

    playTaunt() {
      this._melody([392, 523, 440, 587], 0.07, "square", 0.028, 0.08);
    }

    playSuper() {
      this._tone("sawtooth", 90, 760, 0.55, 0.11);
      this._tone("square", 180, 1520, 0.55, 0.035);
      this._noise(0.5, 900, 0.07);
      this._tone("triangle", 1046, 1046, 0.4, 0.07, 0.5);
    }

    playBreaker() {
      this._tone("square", 1200, 160, 0.26, 0.08);
      this._noise(0.22, 2600, 0.12);
      this._melody([659, 880, 1318], 0.05, "triangle", 0.06, 0.14);
    }

    playParry() {
      this._tone("triangle", 1568, 2093, 0.18, 0.09);
      this._tone("square", 2093, 2637, 0.1, 0.03, 0.03);
      this._noise(0.05, 4200, 0.07);
    }

    playGlitch() {
      for (let i = 0; i < 6; i++) {
        this._tone("square", 200 + Math.random() * 1600, 120 + Math.random() * 900, 0.035, 0.04, i * 0.035);
      }
    }

    playHeal() {
      this._melody([523, 659, 784, 1046], 0.06, "triangle", 0.055, 0.16);
    }

    playThud(light) {
      this._tone("triangle", light ? 110 : 150, 34, light ? 0.12 : 0.22, light ? 0.1 : 0.2);
      this._noise(light ? 0.06 : 0.14, 320, light ? 0.06 : 0.14);
    }

    playCrash(light) {
      this._noise(light ? 0.05 : 0.18, 1900, light ? 0.07 : 0.13);
      if (!light) {
        this._noise(0.09, 700, 0.12);
        this._tone("square", 420, 90, 0.12, 0.04);
      }
    }

    playItem(bad) {
      this._melody(bad ? [330, 262, 196] : [784, 988, 1318], 0.06, "square", 0.035, 0.09);
    }

    playPopup() {
      this._melody([1046, 1318, 1046, 1568], 0.075, "square", 0.045, 0.09);
    }

    playFinishHim() {
      this._melody([196, 185, 174, 131], 0.17, "sawtooth", 0.075, 0.3);
      this._tone("triangle", 65, 40, 1.1, 0.16);
    }

    playRumble() {
      this._tone("sawtooth", 70, 38, 0.7, 0.09);
      this._noise(0.6, 160, 0.15);
    }

    playHorn() {
      for (let i = 0; i < 2; i++) {
        this._tone("sawtooth", 311, 308, 0.3, 0.06, i * 0.36);
        this._tone("sawtooth", 392, 388, 0.3, 0.06, i * 0.36);
      }
    }

    playBell() {
      [0, 0.75].forEach((d) => {
        this._tone("triangle", 392, 390, 1.5, 0.055, d);
        this._tone("sine", 987, 985, 1.0, 0.03, d);
      });
    }

    playSecret() {
      this._melody([523, 659, 784, 1046, 784, 1046, 1318], 0.08, "square", 0.045, 0.12);
    }

    playKO() {
      const ctx = this._ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;

      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = "sawtooth";
      boom.frequency.setValueAtTime(130, now);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      boomGain.gain.setValueAtTime(0.18, now);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(500, now);
      filter.frequency.exponentialRampToValueAtTime(80, now + 0.55);

      boom.connect(filter);
      filter.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 0.62);

      this._playNoiseBurst(ctx, 0.22, 650, 0.14);
    }
  }

  MK.AudioManager = AudioManager;
})((window.MortalKode = window.MortalKode || {}));
