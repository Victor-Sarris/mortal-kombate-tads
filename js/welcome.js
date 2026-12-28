(function (MK) {
  "use strict";

  const CODE_TOKENS = [
    "0",
    "1",
    "01",
    "10",
    "{}",
    "=>",
    "if",
    "KO",
    "++",
    "&&",
    "0x",
    ";;",
    "<>",
    "fn",
  ];

  const PCB_PATHS = [
    [
      [26, 86],
      [86, 86],
      [116, 116],
      [164, 116],
    ],
    [
      [26, 152],
      [68, 152],
      [96, 180],
      [148, 180],
    ],
    [
      [26, 266],
      [92, 266],
      [130, 228],
      [182, 228],
    ],
    [
      [614, 86],
      [554, 86],
      [524, 116],
      [476, 116],
    ],
    [
      [614, 152],
      [572, 152],
      [544, 180],
      [492, 180],
    ],
    [
      [614, 266],
      [548, 266],
      [510, 228],
      [458, 228],
    ],
  ];

  class WelcomeScreen {
    constructor(options) {
      this.container = options.container;
      this.canvas = options.canvas;
      this.ctx = this.canvas.getContext("2d");
      this.startButton = options.startButton;
      this.sfxButton = options.sfxButton;
      this.audio = options.audio;
      this.onStart = options.onStart;

      this.width = this.canvas.width;
      this.height = this.canvas.height;
      this.ctx.imageSmoothingEnabled = false;

      this._active = false;
      this._starting = false;
      this._rafId = null;
      this._lastTime = 0;
      this._elapsed = 0;
      this._reducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      this._embers = this._createEmbers(56);
      this._streams = this._createCodeStreams();
      this._pulses = this._createPulses();

      this._boundTick = this._tick.bind(this);
      this._boundKeyDown = this._handleKeyDown.bind(this);
      this._boundStartClick = this._handleStartClick.bind(this);
      this._boundStartHover = this._handleStartHover.bind(this);
      this._boundSfxClick = this._handleSfxClick.bind(this);
    }

    _createEmbers(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(this._resetEmber({}, true));
      }
      return list;
    }

    _resetEmber(e, randomY) {
      e.x = 24 + Math.random() * (this.width - 48);
      e.y = randomY
        ? Math.random() * this.height
        : this.height + 6 + Math.random() * 24;
      e.speed = 16 + Math.random() * 44;
      e.drift = (Math.random() - 0.5) * 14;
      e.phase = Math.random() * Math.PI * 2;
      e.size = Math.random() < 0.72 ? 2 : 3;
      e.alpha = 0.45 + Math.random() * 0.55;
      e.temp = Math.random();
      return e;
    }

    _createCodeStreams() {
      const columns = [38, 60, 82, 106, 534, 556, 578, 600];
      return columns.map(function (x, i) {
        return {
          x: x,
          y: -Math.random() * 260,
          speed: 14 + (i % 3) * 6 + Math.random() * 8,
          len: 8 + (i % 4) * 2,
          seed: i * 17,
        };
      });
    }

    _createPulses() {
      return PCB_PATHS.map(function (pts, idx) {
        return {
          pts: pts,
          t: (idx * 0.27) % 1,
          speed: 0.24 + (idx % 3) * 0.08,
        };
      });
    }

    show() {
      if (this._active) {
        return;
      }
      this._active = true;
      this._starting = false;
      this.container.classList.remove("is-hidden", "is-starting");
      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("intro");
      }

      this.startButton.addEventListener("click", this._boundStartClick);
      this.startButton.addEventListener("mouseenter", this._boundStartHover);
      this.startButton.addEventListener("focus", this._boundStartHover);
      if (this.sfxButton) {
        this.sfxButton.addEventListener("click", this._boundSfxClick);
        this._syncSfxLabel();
      }
      window.addEventListener("keydown", this._boundKeyDown, true);

      this._drawFrame(0);
      if (!this._reducedMotion) {
        this._lastTime = performance.now();
        this._rafId = window.requestAnimationFrame(this._boundTick);
      }
    }

    destroy() {
      this._active = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.startButton.removeEventListener("click", this._boundStartClick);
      this.startButton.removeEventListener("mouseenter", this._boundStartHover);
      this.startButton.removeEventListener("focus", this._boundStartHover);
      if (this.sfxButton) {
        this.sfxButton.removeEventListener("click", this._boundSfxClick);
      }
      window.removeEventListener("keydown", this._boundKeyDown, true);
    }

    _handleStartHover() {
      if (this._active && !this._starting && this.audio) {
        this.audio.playHover();
      }
    }

    _handleSfxClick(event) {
      event.stopPropagation();
      if (!this.audio) {
        return;
      }
      this.audio.toggle();
      this._syncSfxLabel();
    }

    _syncSfxLabel() {
      if (!this.sfxButton || !this.audio) {
        return;
      }
      const on = this.audio.enabled;
      this.sfxButton.textContent = this.audio.getSoundLabel();
      this.sfxButton.setAttribute("aria-pressed", on ? "true" : "false");
    }

    _handleStartClick() {
      this._triggerStart();
    }

    _handleKeyDown(event) {
      if (!this._active || this._starting) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.target === this.sfxButton || MK.Extras.isOpen()) {
        return;
      }
      if (event.code === "KeyX" && !event.repeat) {
        MK.Extras.open("how");
        return;
      }
      const isStartKey =
        event.code === "Enter" ||
        event.code === "NumpadEnter" ||
        event.code === "Space";
      if (!isStartKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) {
        return;
      }
      this._triggerStart();
    }

    _triggerStart() {
      if (!this._active || this._starting) {
        return;
      }
      this._starting = true;
      if (this.audio) {
        this.audio.playStart();
      }
      this.container.classList.add("is-starting");

      const self = this;
      window.setTimeout(function () {
        self.destroy();
        self.container.classList.add("is-hidden");
        if (typeof self.onStart === "function") {
          self.onStart();
        }
      }, 480);
    }

    _tick(now) {
      if (!this._active) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.0, (now - this._lastTime) / 1000));
      this._lastTime = now;
      this._elapsed += dt;

      this._update(dt);
      this._drawFrame(this._elapsed);
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    _update(dt) {
      for (let i = 0; i < this._embers.length; i++) {
        const e = this._embers[i];
        e.y -= e.speed * dt;
        e.x += Math.sin(this._elapsed * 2.2 + e.phase) * e.drift * dt;
        if (e.y < -8 || e.x < -10 || e.x > this.width + 10) {
          this._resetEmber(e, false);
        }
      }

      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        s.y += s.speed * dt;
        if (s.y - s.len * 13 > this.height + 20) {
          s.y = -20 - Math.random() * 80;
        }
      }

      for (let i = 0; i < this._pulses.length; i++) {
        const p = this._pulses[i];
        p.t = (p.t + p.speed * dt) % 1;
      }
    }

    _drawFrame(t) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.44,
        18,
        w * 0.5,
        h * 0.48,
        355,
      );
      bg.addColorStop(0.0, "#b8110e");
      bg.addColorStop(0.38, "#6f0608");
      bg.addColorStop(0.75, "#250205");
      bg.addColorStop(1.0, "#090103");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this._drawEclipseSeal(ctx, w * 0.5, 138, t);
      this._drawCodeStreams(ctx, t);
      this._drawPcbTraces(ctx);
      this._drawEasternSilhouettes(ctx);
      this._drawBottomGlow(ctx, t);
      this._drawEmbers(ctx);
      this._drawCornerSpark(ctx, t);
    }

    _drawEclipseSeal(ctx, cx, cy, t) {
      const pulse = 0.92 + Math.sin(t * 1.8) * 0.08;
      const aura = ctx.createRadialGradient(cx, cy, 42, cx, cy, 138);
      aura.addColorStop(
        0,
        "rgba(255, 152, 32, " + (0.28 * pulse).toFixed(3) + ")",
      );
      aura.addColorStop(0.55, "rgba(180, 26, 0, 0.14)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.fillRect(Math.round(cx - 140), Math.round(cy - 140), 280, 280);

      ctx.save();
      // Anel do selo em pixel-art (passos de 2px)
      ctx.fillStyle = "rgba(255, 168, 56, 0.22)";
      const ringSteps = 96;
      for (let s = 0; s < ringSteps; s++) {
        const ang = (s / ringSteps) * Math.PI * 2;
        const px = Math.round((cx + Math.cos(ang) * 94) / 2) * 2;
        const py = Math.round((cy + Math.sin(ang) * 94) / 2) * 2;
        ctx.fillRect(px, py, 2, 2);
      }

      // Raios externos em passos de 2px
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.06;
        const maxR = i % 3 === 0 ? 110 : 102;
        ctx.fillStyle = "rgba(255, 110, 24, 0.18)";
        for (let r = 96; r <= maxR; r += 2) {
          const rx = Math.round((cx + Math.cos(a) * r) / 2) * 2;
          const ry = Math.round((cy + Math.sin(a) * r) / 2) * 2;
          ctx.fillRect(rx, ry, 2, 2);
        }
        if (i % 3 === 0) {
          const nx = Math.round((cx + Math.cos(a) * maxR) / 2) * 2;
          const ny = Math.round((cy + Math.sin(a) * maxR) / 2) * 2;
          ctx.fillStyle = "rgba(255, 190, 75, 0.34)";
          ctx.fillRect(nx - 2, ny - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    _drawCodeStreams(ctx, t) {
      ctx.save();
      ctx.font = "6px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        for (let j = 0; j < s.len; j++) {
          const yy = s.y - j * 13;
          if (yy < 30 || yy > 328) {
            continue;
          }
          const fade = (1 - j / s.len) * 0.22;
          const idx = (s.seed + j + Math.floor(t * 2)) % CODE_TOKENS.length;
          ctx.fillStyle =
            j === 0
              ? "rgba(255, 204, 102, " + (fade * 1.45).toFixed(3) + ")"
              : "rgba(235, 92, 24, " + fade.toFixed(3) + ")";
          ctx.fillText(CODE_TOKENS[idx], s.x, Math.round(yy));
        }
      }
      ctx.restore();
    }

    _drawPcbTraces(ctx) {
      ctx.save();
      ctx.lineWidth = 1.5;
      for (let i = 0; i < PCB_PATHS.length; i++) {
        const pts = PCB_PATHS[i];
        ctx.strokeStyle = "rgba(255, 128, 32, 0.16)";
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.stroke();

        const end = pts[pts.length - 1];
        ctx.fillStyle = "rgba(255, 165, 60, 0.28)";
        ctx.fillRect(end[0] - 2, end[1] - 2, 4, 4);
      }

      for (let i = 0; i < this._pulses.length; i++) {
        const p = this._pulses[i];
        const pos = this._samplePolyline(p.pts, p.t);
        ctx.fillStyle = "rgba(255, 210, 96, 0.85)";
        ctx.fillRect(Math.round(pos.x - 2), Math.round(pos.y - 2), 4, 4);
        ctx.fillStyle = "rgba(255, 110, 16, 0.35)";
        ctx.fillRect(Math.round(pos.x - 4), Math.round(pos.y - 4), 8, 8);
      }
      ctx.restore();
    }

    _samplePolyline(pts, t) {
      const segs = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dy = pts[i + 1][1] - pts[i][1];
        const d = Math.hypot(dx, dy);
        segs.push(d);
        total += d;
      }
      let target = t * total;
      for (let i = 0; i < segs.length; i++) {
        if (target <= segs[i] || i === segs.length - 1) {
          const r = segs[i] > 0 ? target / segs[i] : 0;
          return {
            x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r,
            y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r,
          };
        }
        target -= segs[i];
      }
      return { x: pts[0][0], y: pts[0][1] };
    }

    _drawEasternSilhouettes(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 1, 3, 0.68)";

      ctx.beginPath();
      ctx.moveTo(0, 360);
      ctx.lineTo(0, 240);
      ctx.lineTo(44, 240);
      ctx.lineTo(30, 224);
      ctx.lineTo(68, 224);
      ctx.lineTo(52, 206);
      ctx.lineTo(86, 206);
      ctx.lineTo(96, 184);
      ctx.lineTo(106, 206);
      ctx.lineTo(140, 206);
      ctx.lineTo(124, 224);
      ctx.lineTo(162, 224);
      ctx.lineTo(148, 240);
      ctx.lineTo(205, 300);
      ctx.lineTo(205, 360);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(640, 360);
      ctx.lineTo(640, 240);
      ctx.lineTo(596, 240);
      ctx.lineTo(610, 224);
      ctx.lineTo(572, 224);
      ctx.lineTo(588, 206);
      ctx.lineTo(554, 206);
      ctx.lineTo(544, 184);
      ctx.lineTo(534, 206);
      ctx.lineTo(500, 206);
      ctx.lineTo(516, 224);
      ctx.lineTo(478, 224);
      ctx.lineTo(492, 240);
      ctx.lineTo(435, 300);
      ctx.lineTo(435, 360);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(10, 1, 2, 0.85)";
      ctx.fillRect(0, 314, 640, 46);
      ctx.restore();
    }

    _drawBottomGlow(ctx, t) {
      const flicker =
        0.88 + Math.sin(t * 7.5) * 0.08 + Math.sin(t * 13.1) * 0.04;
      const fire = ctx.createLinearGradient(0, 355, 0, 240);
      fire.addColorStop(
        0,
        "rgba(255, 92, 12, " + (0.38 * flicker).toFixed(3) + ")",
      );
      fire.addColorStop(
        0.35,
        "rgba(200, 26, 6, " + (0.18 * flicker).toFixed(3) + ")",
      );
      fire.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fire;
      ctx.fillRect(0, 240, this.width, 120);
    }

    _drawEmbers(ctx) {
      for (let i = 0; i < this._embers.length; i++) {
        const e = this._embers[i];
        const fadeY = Math.min(1, e.y / 65);
        const a = e.alpha * fadeY;
        if (a <= 0.04) {
          continue;
        }
        if (e.temp > 0.65) {
          ctx.fillStyle = "rgba(255, 228, 120, " + a.toFixed(3) + ")";
        } else if (e.temp > 0.25) {
          ctx.fillStyle = "rgba(255, 118, 22, " + a.toFixed(3) + ")";
        } else {
          ctx.fillStyle = "rgba(218, 42, 14, " + a.toFixed(3) + ")";
        }
        ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size, e.size);
      }
    }

    _drawCornerSpark(ctx, t) {
      if (Math.sin(t * 3.7) > 0.965) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 232, 160, 0.72)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, 20);
        ctx.lineTo(31, 24);
        ctx.lineTo(27, 31);
        ctx.lineTo(39, 34);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  MK.WelcomeScreen = WelcomeScreen;
})((window.MortalKode = window.MortalKode || {}));
