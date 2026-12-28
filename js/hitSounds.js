(function (MK) {
  "use strict";

  /**
   * Sons de impacto do jogo, no estilo "digitalizado" dos fliperamas dos anos
   * 90. Cada som é desenhado uma vez na memória (sem arquivos) e depois só é
   * tocado. Para mudar um som, mexa na receita dele em RECIPES:
   *
   * - noise: estalo. from/to = agudo no começo e no fim (Hz); dur em segundos.
   * - body: pancada. from/to = tom no começo e no fim; drive = "sujeira".
   * - at: atraso da camada em segundos. vol: força da camada.
   * - level: volume final do som (0 a 1).
   */
  const RATE = 22050;
  const VARIATIONS = 3;
  /** Volume geral das pancadas em relação aos outros sons do jogo (0 a 1). */
  const MASTER = 0.62;

  const RECIPES = Object.freeze({
    punch: {
      level: 0.6,
      noise: [{ from: 2600, to: 800, dur: 0.075, vol: 2.4 }, { from: 5200, to: 3000, dur: 0.014, vol: 1.2 }],
      body: [{ from: 420, to: 130, dur: 0.075, vol: 0.8, drive: 2.6 }]
    },
    hook: {
      level: 0.66,
      noise: [{ from: 2200, to: 620, dur: 0.1, vol: 2.4 }, { from: 4800, to: 2600, dur: 0.016, vol: 1.2 }],
      body: [{ from: 380, to: 95, dur: 0.1, vol: 0.9, drive: 3.0 }]
    },
    kick: {
      level: 0.7,
      noise: [{ from: 1600, to: 460, dur: 0.12, vol: 2.4 }, { from: 3800, to: 1800, dur: 0.018, vol: 1.2 }],
      body: [{ from: 320, to: 70, dur: 0.13, vol: 1.0, drive: 3.2 }]
    },
    sweep: {
      level: 0.66,
      noise: [{ from: 3400, to: 900, dur: 0.09, vol: 2.2 }, { from: 1100, to: 320, dur: 0.12, vol: 1.3, at: 0.028 }],
      body: [{ from: 260, to: 80, dur: 0.11, vol: 0.7, drive: 2.4 }]
    },
    upper: {
      level: 0.78,
      noise: [{ from: 3000, to: 520, dur: 0.13, vol: 2.2 }, { from: 1800, to: 600, dur: 0.14, vol: 2.2, at: 0.026, crunch: 1 }],
      body: [{ from: 460, to: 75, dur: 0.17, vol: 1.1, drive: 3.8 }]
    },
    heavy: {
      level: 0.84,
      noise: [{ from: 2500, to: 420, dur: 0.17, vol: 2.4 }, { from: 1600, to: 500, dur: 0.18, vol: 2.3, at: 0.024, crunch: 1 }],
      body: [{ from: 400, to: 50, dur: 0.2, vol: 1.2, drive: 4.2 }]
    },
    slam: {
      level: 0.82,
      noise: [{ from: 1500, to: 260, dur: 0.22, vol: 2.5 }, { from: 3000, to: 900, dur: 0.05, vol: 1.4 }],
      body: [{ from: 260, to: 44, dur: 0.23, vol: 1.3, drive: 4.0 }]
    },
    energy: {
      level: 0.78,
      noise: [{ from: 4400, to: 600, dur: 0.2, vol: 1.8 }],
      body: [
        { from: 1700, to: 140, dur: 0.17, vol: 0.55, drive: 4.0, wobble: 90 },
        { from: 340, to: 58, dur: 0.18, vol: 1.0, drive: 3.4 }
      ]
    },
    super: {
      level: 0.74,
      noise: [{ from: 5000, to: 800, dur: 0.12, vol: 2.2 }, { from: 1700, to: 600, dur: 0.11, vol: 1.8, at: 0.014, crunch: 1 }],
      body: [
        { from: 2000, to: 240, dur: 0.1, vol: 0.45, drive: 4.0, wobble: 130 },
        { from: 380, to: 70, dur: 0.14, vol: 1.0, drive: 3.6 }
      ]
    },
    block: {
      level: 0.42,
      noise: [{ from: 4600, to: 2400, dur: 0.035, vol: 1.8 }],
      body: [
        { from: 840, to: 700, dur: 0.07, vol: 0.6, drive: 1.6 },
        { from: 1390, to: 1240, dur: 0.05, vol: 0.4, drive: 1.4 },
        { from: 260, to: 150, dur: 0.06, vol: 0.6, drive: 2.0 }
      ]
    },
    fall: {
      level: 0.62,
      noise: [{ from: 800, to: 200, dur: 0.17, vol: 2.6 }, { from: 2100, to: 700, dur: 0.05, vol: 0.9 }],
      body: [{ from: 230, to: 52, dur: 0.16, vol: 1.1, drive: 3.2 }]
    },
    ko: {
      level: 0.95,
      noise: [
        { from: 3000, to: 240, dur: 0.42, vol: 2.4 },
        { from: 1600, to: 420, dur: 0.26, vol: 2.4, at: 0.03, crunch: 1 }
      ],
      body: [{ from: 420, to: 38, dur: 0.42, vol: 1.4, drive: 4.6 }]
    }
  });

  function vary(value, amount) {
    return value * (1 + (Math.random() * 2 - 1) * amount);
  }

  /** Ruído filtrado que desce do agudo para o grave: o estalo do contato. */
  function addNoise(out, layer) {
    const start = Math.floor((layer.at || 0) * RATE);
    const from = vary(layer.from, 0.12);
    const to = vary(layer.to, 0.12);
    const dur = vary(layer.dur, 0.1);
    let s1 = 0;
    let s2 = 0;
    let grain = 1;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / RATE;
      const k = Math.min(1, t / dur);
      const g = Math.tan((Math.PI * from * Math.pow(to / from, k)) / RATE);
      const a1 = 1 / (1 + g * (g + 0.9));
      const v3 = Math.random() * 2 - 1 - s2;
      const band = a1 * s1 + g * a1 * v3;
      const low = s2 + g * band;
      s1 = 2 * band - s1;
      s2 = 2 * low - s2;
      if (layer.crunch && (i - start) % 150 === 0) {
        // Falhas rápidas no volume dão a sensação de algo quebrando
        grain = Math.random() < 0.45 ? 0.08 : 1.25;
      }
      out[i] += band * layer.vol * grain * Math.min(1, t / 0.0006) * Math.exp((-4.6 * t) / dur);
    }
  }

  /** Tom grave que despenca e satura: o peso da pancada. */
  function addBody(out, layer) {
    const start = Math.floor((layer.at || 0) * RATE);
    const from = vary(layer.from, 0.07);
    const to = vary(layer.to, 0.07);
    const dur = vary(layer.dur, 0.08);
    const norm = Math.tanh(layer.drive);
    let phase = 0;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / RATE;
      let f = to + (from - to) * Math.exp((-9 * t) / dur);
      if (layer.wobble) {
        f *= 1 + 0.35 * Math.sin(2 * Math.PI * layer.wobble * t);
      }
      phase += (2 * Math.PI * f) / RATE;
      const env = Math.min(1, t / 0.0008) * Math.exp((-4.8 * t) / dur);
      out[i] += (Math.tanh(Math.sin(phase) * layer.drive * (0.3 + 0.7 * env)) / norm) * env * layer.vol;
    }
  }

  /** Desenha um som e devolve as amostras (-1 a 1). */
  function render(name) {
    const recipe = RECIPES[name] || RECIPES.punch;
    let length = 0;
    recipe.noise.concat(recipe.body).forEach(function (l) {
      length = Math.max(length, (l.at || 0) + l.dur * 1.25);
    });
    const out = new Float32Array(Math.ceil(length * RATE));
    recipe.noise.forEach(function (l) {
      addNoise(out, l);
    });
    recipe.body.forEach(function (l) {
      addBody(out, l);
    });
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh(out[i] * 1.7);
      peak = Math.max(peak, Math.abs(out[i]));
    }
    const tail = Math.min(out.length, Math.floor(0.012 * RATE));
    for (let i = 0; i < out.length; i++) {
      const fade = Math.min(1, (out.length - i) / tail);
      // 8 bits, como as placas de som da época
      out[i] = (Math.round((out[i] / peak) * fade * 127) / 127) * recipe.level;
    }
    return out;
  }

  /** Escolhe o som de um golpe que acertou. */
  function pick(info) {
    const kind = String((info && info.kind) || "punch");
    const family = (info && info.family) || "";
    if (kind === "super") {
      return "super";
    }
    if (kind === "special" || kind.indexOf("sig_") === 0) {
      return "energy";
    }
    if (kind === "throw") {
      return "slam";
    }
    if (kind === "uppercut") {
      return "upper";
    }
    if (kind === "sweep") {
      return "sweep";
    }
    if (kind === "kick" || kind === "air_kick") {
      return "kick";
    }
    if (kind.indexOf("st:") === 0) {
      return family === "ender" ? "heavy" : family === "kick" ? "kick" : "hook";
    }
    return "punch";
  }

  /** Guarda os sons prontos para um contexto de áudio e toca sob demanda. */
  class HitSounds {
    constructor(ctx, output) {
      this.ctx = ctx;
      this.output = output;
      this.bank = {};
      this.last = {};
    }

    _buffers(name) {
      if (!this.bank[name]) {
        const list = [];
        for (let i = 0; i < VARIATIONS; i++) {
          const data = render(name);
          const buffer = this.ctx.createBuffer(1, data.length, RATE);
          buffer.getChannelData(0).set(data);
          list.push(buffer);
        }
        this.bank[name] = list;
      }
      return this.bank[name];
    }

    /** Deixa tudo pronto antes da luta, para o primeiro golpe não atrasar. */
    warm() {
      Object.keys(RECIPES).forEach((name) => this._buffers(name));
    }

    /** @param {number} [pitch] 1 = normal; maior = mais agudo. */
    play(name, pitch, volume) {
      const list = this._buffers(name);
      // Nunca repete a mesma variação duas vezes seguidas
      const n = ((this.last[name] | 0) + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
      this.last[name] = n;
      const src = this.ctx.createBufferSource();
      src.buffer = list[n];
      src.playbackRate.value = vary(pitch || 1, 0.04);
      const gain = this.ctx.createGain();
      gain.gain.value = MASTER * (volume === undefined ? 1 : volume);
      src.connect(gain);
      gain.connect(this.output);
      src.start();
    }
  }

  HitSounds.pick = pick;
  HitSounds.render = render;
  HitSounds.RATE = RATE;
  HitSounds.NAMES = Object.freeze(Object.keys(RECIPES));
  MK.HitSounds = HitSounds;
})((window.MortalKode = window.MortalKode || {}));
