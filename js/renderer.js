(function (MK) {
  "use strict";

  const DEFAULT_STAGE_BG = "assets/cenarios/estacionamento.webp";

  const PALETTE = Object.freeze({
    BACKGROUND: "#0b090d",
    FLOOR: "#241c1a",
    FACE: "rgba(0, 0, 0, 0.52)",
    SWING: "rgba(255, 242, 178, 0.88)",
    SHADOW: "rgba(0, 0, 0, 0.54)"
  });

  const FEET_OFFSET_Y = 2.0;

  const SPARK_COLORS = Object.freeze({
    hit: ["#fff2b2", "#ffcf54", "#ff6a26", "#c92626"],
    special: ["#ffffff", "#53f3ff", "#f2b45b", "#ff6a26"],
    block: ["#ffffff", "#9cfaff", "#53f3ff"]
  });

  const tintCache = new WeakMap();

  /** Silhueta do sprite pintada de uma cor só (para rastros e defeitos de vídeo). */
  function tinted(img, color, w, h) {
    let byColor = tintCache.get(img);
    if (!byColor) {
      byColor = {};
      tintCache.set(img, byColor);
    }
    const key = color + w + "x" + h;
    if (!byColor[key]) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, w);
      c.height = Math.max(1, h);
      const x = c.getContext("2d");
      x.imageSmoothingEnabled = false;
      x.drawImage(img, 0, 0, w, h);
      x.globalCompositeOperation = "source-atop";
      x.fillStyle = color;
      x.fillRect(0, 0, w, h);
      byColor[key] = c;
    }
    return byColor[key];
  }

  /** Arcos de movimento dos golpes: centro, raio e ângulos (graus, olhando para a direita). */
  const SWOOSH = Object.freeze({
    uppercut: { x: 18, y: -70, r: 46, from: 70, to: -80 },
    hook: { x: 12, y: -78, r: 44, from: -70, to: 40 },
    axe: { x: 8, y: -60, r: 66, from: -70, to: 30 },
    sweep: { x: 0, y: -20, r: 72, from: 40, to: -10 },
    lowkick: { x: 6, y: -52, r: 64, from: -20, to: 45 },
    spinkick: { x: 0, y: -58, r: 66, from: -30, to: 200 },
    rising: { x: 16, y: -70, r: 52, from: 90, to: -95 },
    teleport: { x: 8, y: -60, r: 62, from: -80, to: 40 }
  });

  /**
   * Renderizador Canvas 2D (640x360 lógico) com cenário, sprites animados,
   * screen shake, partículas de impacto e contador de combos estilo arcade.
   */
  class Renderer {
    constructor(canvas, stageElement, worldConstants, options) {
      const cfg = options || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.stage = stageElement;
      this.world = worldConstants;

      this.canvas.width = worldConstants.VIEW_W;
      this.canvas.height = worldConstants.VIEW_H;
      this.ctx.imageSmoothingEnabled = false;

      this.debugHitboxes = Boolean(cfg.debugHitboxes);
      this._bgImage = null;
      this._bgReady = false;
      this._pendingLoads = new WeakSet();
      this._victoryStart = new WeakMap();
      this._animClock = 0;
      this._lastRenderTime = 0;

      // VFX: screen shake, faíscas de impacto, anéis e banners de combo
      this._shakeMagnitude = 0.0;
      this._particles = [];
      this._rings = [];
      this._comboBanners = {
        1: null,
        2: null
      };
      this._roundTimer = null;
      this._pauseMenu = null;

      /** O Game: dá acesso ao cenário vivo, objetos, finalização e cenas. */
      this.scene = null;
      this._cam = { x: 320, y: 180, z: 1, tx: 320, ty: 180, tz: 1, hold: 0 };
      this._texts = [];
      this._moveNames = { 1: null, 2: null };
      this._bubbles = [];
      this._flash = null;
      this._popup = null;
      this._ghosts = new WeakMap();

      this.setStageBackground(cfg.stageBackground || DEFAULT_STAGE_BG);
    }

    setStageBackground(src) {
      this._bgImage = null;
      this._bgReady = false;

      if (!src || typeof Image === "undefined") {
        return;
      }

      const self = this;
      const img = new Image();
      img.decoding = "async";
      img.onload = function () {
        self._bgImage = img;
        self._bgReady = true;
      };
      img.onerror = function () {
        self._bgImage = null;
        self._bgReady = false;
      };
      img.src = src;
    }

    fitViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw / this.world.VIEW_W, vh / this.world.VIEW_H);
      this.stage.style.transform = "scale(" + scale + ")";
    }

    triggerShake(intensity) {
      this._shakeMagnitude = Math.max(this._shakeMagnitude, Number(intensity) || 0);
    }

    spawnHitSpark(x, y, type) {
      const mode = SPARK_COLORS[type] ? type : "hit";
      const colors = SPARK_COLORS[mode];
      const count = mode === "special" ? 16 : mode === "block" ? 8 : 11;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = (mode === "special" ? 140 : 95) + Math.random() * 110;
        const life = 0.16 + Math.random() * 0.14;
        this._particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 25,
          size: mode === "special" ? 4 : 3,
          color: colors[i % colors.length],
          life: life,
          maxLife: life
        });
      }

      this._rings.push({
        x: x,
        y: y,
        radius: 6,
        maxRadius: mode === "special" ? 36 : mode === "block" ? 20 : 26,
        color: colors[0],
        life: 0.18,
        maxLife: 0.18
      });
    }

    spawnRing(x, y, maxRadius, color) {
      this._rings.push({ x: x, y: y, radius: 6, maxRadius: maxRadius, color: color, life: 0.32, maxLife: 0.32 });
    }

    /** Poeira no chão; side empurra para longe da parede. */
    spawnDust(x, y, count, side) {
      for (let i = 0; i < count; i++) {
        const life = 0.25 + Math.random() * 0.3;
        this._particles.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y - Math.random() * 5,
          vx: side ? -side * (30 + Math.random() * 120) : (Math.random() - 0.5) * 190,
          vy: -20 - Math.random() * 60,
          g: 60,
          size: 5 + Math.random() * 4,
          color: ["#e6dfd0", "#c9bfae", "#a89c8b"][i % 3],
          life: life,
          maxLife: life
        });
      }
    }

    spawnDebris(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const life = 0.4 + Math.random() * 0.45;
        const ang = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 190;
        this._particles.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 110,
          g: 620,
          size: 3 + Math.random() * 4,
          color: i % 4 === 0 ? "#141013" : i % 3 === 0 ? "#fff6d6" : color,
          life: life,
          maxLife: life
        });
      }
    }

    spawnHearts(x, y) {
      for (let i = 0; i < 9; i++) {
        const life = 0.5 + Math.random() * 0.5;
        this._particles.push({
          x: x + (Math.random() - 0.5) * 40, y: y + 20 - Math.random() * 50, vx: 0, vy: -50 - Math.random() * 40,
          g: 0, size: 3, color: i % 2 ? "#7dff8b" : "#d8ffdd", life: life, maxLife: life
        });
      }
    }

    spawnText(text, x, y, color) {
      this._texts.push({ text: text, x: x, y: y, color: color || "#ffffff", t: 0 });
    }

    /** Nome do combo ou do golpe, do lado de quem acertou. */
    showMoveName(side, text) {
      this._moveNames[side === 2 ? 2 : 1] = { text: text, t: 0 };
    }

    showBubble(fighter, text, seconds) {
      this._bubbles = this._bubbles.filter(function (b) {
        return b.fighter !== fighter;
      });
      this._bubbles.push({ fighter: fighter, text: text, left: seconds, t: 0 });
    }

    clearBubbles() {
      this._bubbles = [];
    }

    flash(color, seconds) {
      this._flash = { color: color, left: seconds, total: seconds };
    }

    /** Rosto de alguém da turma que aparece no canto gritando. */
    showPopup(entry) {
      this._popup = { entry: entry, t: 0, img: null };
      const popup = this._popup;
      MK.CharacterLoader.loadCharacterPortrait(entry).then(function (res) {
        popup.img = res.ok ? res.img : null;
      });
    }

    /** Aproxima a câmera por alguns segundos. */
    focusOn(x, y, zoom, seconds) {
      Object.assign(this._cam, { tx: x, ty: y, tz: zoom, hold: seconds });
    }

    _updateCamera(dt) {
      const c = this._cam;
      const cine = this.scene && this.scene.cine;
      if (cine) {
        const f = cine.side === 2 ? this.scene.p2 : this.scene.p1;
        Object.assign(c, { tx: f.x, ty: f.y - 34, tz: 1.22, hold: 0.05 });
      }
      if (c.hold > 0) {
        c.hold -= dt;
      } else {
        c.tx = 320;
        c.ty = 180;
        c.tz = 1;
      }
      const k = Math.min(1, dt * 9);
      c.x += (c.tx - c.x) * k;
      c.y += (c.ty - c.y) * k;
      c.z += (c.tz - c.z) * k;
      if (c.z < 1.004 && c.tz === 1) {
        c.x = 320;
        c.y = 180;
        c.z = 1;
      }
    }

    _applyCamera(ctx) {
      const c = this._cam;
      if (c.z === 1) {
        return;
      }
      const hw = 320 / c.z;
      const hh = 180 / c.z;
      const x = Math.max(hw, Math.min(640 - hw, c.x));
      const y = Math.max(hh, Math.min(360 - hh, c.y));
      ctx.translate(320, 180);
      ctx.scale(c.z, c.z);
      ctx.translate(-x, -y);
    }

    showCombo(playerNum, count, damage) {
      if (count < 2) {
        return;
      }
      const side = playerNum === 2 ? 2 : 1;
      this._comboBanners[side] = {
        count: count,
        damage: damage | 0,
        timer: 1.35,
        maxTimer: 1.35,
        pop: 0.16
      };
    }

    clearVfx() {
      this._shakeMagnitude = 0.0;
      this._particles.length = 0;
      this._rings.length = 0;
      this._comboBanners[1] = null;
      this._comboBanners[2] = null;
      this._moveNames[1] = null;
      this._moveNames[2] = null;
      this._texts.length = 0;
      this._bubbles.length = 0;
      this._flash = null;
    }

    setRoundTimer(seconds) {
      if (seconds === Infinity || (typeof seconds === "number" && seconds < 0)) {
        this._roundTimer = Infinity;
        return;
      }
      this._roundTimer = typeof seconds === "number" ? Math.max(0, Math.ceil(seconds)) : null;
    }

    setPauseMenu(state) {
      this._pauseMenu = state && state.visible ? state : null;
    }

    render(fighters, delta, projectiles) {
      const ctx = this.ctx;
      const nowSec = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000.0;
      const dt =
        typeof delta === "number" && delta >= 0
          ? Math.min(delta, 0.1)
          : this._lastRenderTime > 0
            ? Math.min(Math.max(0, nowSec - this._lastRenderTime), 0.1)
            : 1 / 60;
      this._lastRenderTime = nowSec;
      this._animClock = nowSec;

      const scene = this.scene;
      if (scene && scene.phase >= MK.Phase.LADDER) {
        scene.drawScreen(ctx);
        return;
      }

      this._updateVfx(dt);
      this._updateCamera(dt);

      const shakeX =
        this._shakeMagnitude > 0.2
          ? Math.round((Math.random() * 2 - 1) * this._shakeMagnitude)
          : 0;
      const shakeY =
        this._shakeMagnitude > 0.2
          ? Math.round((Math.random() * 2 - 1) * this._shakeMagnitude * 0.7)
          : 0;
      const life = scene ? scene.life : null;
      const arena = scene ? scene.arena : null;
      const finisher = scene ? scene.finisher : null;

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }
      this._applyCamera(ctx);

      this._drawBackground(ctx);
      if (life) {
        life.drawTint(ctx);
        life.drawBack(ctx);
      }
      if (finisher) {
        finisher.drawBack(ctx);
      }
      if (arena && !finisher) {
        arena.draw(ctx, this._animClock);
      }

      if (Array.isArray(fighters) && fighters.length > 0) {
        for (let i = 0; i < fighters.length; i++) {
          this._ensureFighterAssets(fighters[i]);
        }
        for (let i = 0; i < fighters.length; i++) {
          this._drawGroundShadow(ctx, fighters[i]);
        }
        ctx.imageSmoothingEnabled = false;
        // Quem está atacando fica na frente
        const order = fighters.slice().sort(function (a, b) {
          return (a.state === MK.FighterState.ATTACK ? 1 : 0) - (b.state === MK.FighterState.ATTACK ? 1 : 0);
        });
        for (let i = 0; i < order.length; i++) {
          this._drawFighter(ctx, order[i]);
          if (this.debugHitboxes) {
            this._drawDebugBoxes(ctx, order[i]);
          }
        }
      }

      this._drawProjectiles(ctx, projectiles);
      if (arena && !finisher) {
        arena.drawFront(ctx, this._animClock);
      }
      this._drawParticlesAndRings(ctx);
      if (life) {
        life.drawFront(ctx);
      }
      if (scene && scene.cine) {
        this._drawSuperSpotlight(ctx, scene);
      }
      if (finisher) {
        finisher.drawFront(ctx);
      }
      this._drawTexts(ctx);
      this._drawBubbles(ctx);
      ctx.restore();

      // HUD de canvas fixa (sem screen shake): timer, combos e menu de pausa
      if (this._flash) {
        ctx.save();
        ctx.globalAlpha = 0.6 * (this._flash.left / this._flash.total);
        ctx.fillStyle = this._flash.color;
        ctx.fillRect(0, 0, 640, 360);
        ctx.restore();
      }
      if (scene && scene.cine) {
        this._drawSuperCutIn(ctx, scene);
      }
      if (!finisher && (!scene || scene.phase !== MK.Phase.ENTRANCE)) {
        this._drawRoundTimer(ctx);
      }
      this._drawComboBanners(ctx);
      this._drawMoveNames(ctx);
      this._drawPopup(ctx);
      if (scene && MK.GameManager.isTraining()) {
        this._drawTraining(ctx, scene.training);
      }
      if (finisher) {
        finisher.drawOverlay(ctx);
      }
      this._drawPauseMenu(ctx);
    }

    _updateVfx(dt) {
      if (this._shakeMagnitude > 0) {
        this._shakeMagnitude = Math.max(0, this._shakeMagnitude - dt * 36.0);
      }

      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this._particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.g === undefined ? 320.0 : p.g) * dt;
      }

      for (let i = this._rings.length - 1; i >= 0; i--) {
        const r = this._rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this._rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.radius = 6 + (r.maxRadius - 6) * t;
      }

      const age = function (list, field, max) {
        for (let i = list.length - 1; i >= 0; i--) {
          list[i][field] += dt;
          if (list[i][field] > max) {
            list.splice(i, 1);
          }
        }
      };
      age(this._texts, "t", 1.1);
      for (let i = this._bubbles.length - 1; i >= 0; i--) {
        const b = this._bubbles[i];
        b.t += dt;
        b.left -= dt;
        if (b.left <= 0) {
          this._bubbles.splice(i, 1);
        }
      }
      if (this._flash) {
        this._flash.left -= dt;
        if (this._flash.left <= 0) {
          this._flash = null;
        }
      }
      if (this._popup) {
        this._popup.t += dt;
        if (this._popup.t > 1.5) {
          this._popup = null;
        }
      }
      for (let side = 1; side <= 2; side++) {
        const n = this._moveNames[side];
        if (n) {
          n.t += dt;
          if (n.t > 1.5) {
            this._moveNames[side] = null;
          }
        }
      }

      for (let side = 1; side <= 2; side++) {
        const b = this._comboBanners[side];
        if (!b) {
          continue;
        }
        b.timer -= dt;
        if (b.pop > 0) {
          b.pop = Math.max(0, b.pop - dt);
        }
        if (b.timer <= 0) {
          this._comboBanners[side] = null;
        }
      }
    }

    _drawPixelRing(ctx, cx, cy, radius, color) {
      const p = 2;
      const rad = Math.max(p * 2, Math.round(radius / p) * p);
      const steps = Math.max(12, Math.round((Math.PI * 2 * rad) / (p * 2.2)));
      ctx.fillStyle = color;
      for (let s = 0; s < steps; s++) {
        const a = (Math.PI * 2 * s) / steps;
        const px = Math.round((cx + Math.cos(a) * rad) / p) * p;
        const py = Math.round((cy + Math.sin(a) * rad) / p) * p;
        ctx.fillRect(px, py, p, p);
      }
    }

    _drawProjectiles(ctx, projectiles) {
      if (!Array.isArray(projectiles)) {
        return;
      }
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        MK.Projectiles.draw(ctx, p, this.world.FLOOR_Y);
        if (this.debugHitboxes && MK.Projectiles.isLive(p)) {
          const r = MK.Projectiles.rectOf(p);
          ctx.strokeStyle = "#00ffea";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(r.x, r.y, r.w, r.h);
        }
      }
    }

    // ------------------------------------------------ textos, balões e cenas

    _drawTexts(ctx) {
      for (let i = 0; i < this._texts.length; i++) {
        const t = this._texts[i];
        MK.Sprites.text(ctx, t.text, Math.max(70, Math.min(570, t.x)), t.y - t.t * 26, {
          size: 8, color: t.color, alpha: Math.min(1, (1.1 - t.t) / 0.35)
        });
      }
    }

    _drawBubble(ctx, x, y, text, alpha) {
      ctx.save();
      ctx.font = "7px 'Press Start 2P', 'Courier New', monospace";
      const w = Math.ceil(ctx.measureText(text).width / 2) * 2 + 14;
      const bx = Math.round(Math.max(6, Math.min(634 - w, x - w / 2)));
      const by = Math.round(y - 22);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#141013";
      ctx.fillRect(bx + 2, by - 2, w - 4, 22);
      ctx.fillRect(bx - 2, by + 2, w + 4, 14);
      ctx.fillRect(bx, by, w, 18);
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(bx + 2, by, w - 4, 18);
      ctx.fillRect(bx, by + 2, w, 14);
      const tail = Math.round(Math.max(bx + 8, Math.min(bx + w - 12, x)));
      ctx.fillStyle = "#141013";
      ctx.fillRect(tail - 2, by + 18, 10, 4);
      ctx.fillRect(tail, by + 22, 6, 4);
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(tail, by + 16, 6, 5);
      ctx.fillRect(tail + 1, by + 20, 3, 4);
      ctx.fillStyle = "#2b1a20";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + 7, by + 10);
      ctx.restore();
    }

    _drawBubbles(ctx) {
      for (let i = 0; i < this._bubbles.length; i++) {
        const b = this._bubbles[i];
        if (b.fighter.hidden) {
          continue;
        }
        const pop = b.t < 0.08 ? 5 : 0;
        this._drawBubble(ctx, b.fighter.x, b.fighter.y - 84 + pop, b.text, Math.min(1, b.left / 0.15));
      }
    }

    _drawMoveNames(ctx) {
      for (let side = 1; side <= 2; side++) {
        const n = this._moveNames[side];
        if (!n) {
          continue;
        }
        const slide = Math.max(0, 1 - n.t / 0.1) * 60;
        const x = side === 1 ? 14 - slide : 626 + slide;
        MK.Sprites.text(ctx, n.text, x, 138, {
          size: 9, align: side === 1 ? "left" : "right", color: Math.floor(n.t * 14) % 2 && n.t < 0.5 ? "#ffffff" : "#7ef9ff",
          alpha: Math.min(1, (1.5 - n.t) / 0.3), outlineWidth: 5
        });
      }
    }

    _drawPopup(ctx) {
      const p = this._popup;
      if (!p || !p.img) {
        return;
      }
      const k = p.t < 0.14 ? p.t / 0.14 : p.t > 1.3 ? Math.max(0, (1.5 - p.t) / 0.2) : 1;
      const x = 640 - 92 * k;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#141013";
      ctx.fillRect(Math.round(x) - 3, 263, 98, 97);
      ctx.fillStyle = "#b89b86";
      ctx.fillRect(Math.round(x) - 1, 265, 96, 95);
      ctx.drawImage(p.img, Math.round(x), 266, 92, 94);
      ctx.restore();
      MK.Sprites.text(ctx, "COMPILOU!", Math.round(x) - 8, 330, { size: 11, align: "right", color: "#ffe066", alpha: k, outlineWidth: 6 });
    }

    _drawTraining(ctx, t) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 6, 14, 0.72)";
      ctx.fillRect(142, 338, 356, 18);
      ctx.restore();
      let advText = "--";
      let advColor = "#7ef9ff";
      if (typeof t.frameAdv === "number" && Number.isFinite(t.frameAdv)) {
        advText = (t.frameAdv > 0 ? "+" : "") + t.frameAdv + "F";
        advColor = t.frameAdv > 0 ? "#55ff88" : t.frameAdv < 0 ? "#ff6b6b" : "#ffe066";
      }
      MK.Sprites.text(
        ctx,
        "GOLPE " + t.last + " · COMBO " + t.combo + " · DANO " + t.total,
        152,
        348,
        { size: 7, align: "left", color: "#7ef9ff", outline: false }
      );
      MK.Sprites.text(ctx, "ADV " + advText, 488, 348, {
        size: 7,
        align: "right",
        color: advColor,
        outline: false
      });
    }

    /** Escurece tudo menos quem soltou o super. */
    _drawSuperSpotlight(ctx, scene) {
      const f = scene.cine.side === 2 ? scene.p2 : scene.p1;
      const k = Math.min(1, scene.cine.t / 0.12);
      const accent = (f.characterMeta && f.characterMeta.accentColor) || "#ffe047";
      ctx.save();
      ctx.fillStyle = "rgba(6, 2, 14, " + 0.74 * k + ")";
      ctx.fillRect(-60, -60, 760, 480);
      ctx.fillStyle = accent;
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2 + scene.cine.t * 1.4;
        const r = 60 + ((i * 37 + scene.cine.t * 520) % 210);
        ctx.globalAlpha = 0.5 * (1 - r / 280);
        ctx.fillRect(Math.round(f.x + Math.cos(a) * r), Math.round(f.y - 6 + Math.sin(a) * r), 4, 4);
      }
      ctx.restore();
      this._drawFighter(ctx, f);
    }

    /** Faixa com o rosto do lutador e o nome do super. */
    _drawSuperCutIn(ctx, scene) {
      const c = scene.cine;
      const f = c.side === 2 ? scene.p2 : scene.p1;
      const meta = f.characterMeta || {};
      const left = c.side !== 2;
      const enter = Math.min(1, c.t / 0.14);
      const exit = Math.max(0, (c.t - (c.duration - 0.12)) / 0.12);
      const k = enter * (1 - exit);
      const accent = meta.accentColor || "#ffe047";
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const y = 120;
      const h = Math.round(84 * k);
      ctx.fillStyle = "#141013";
      ctx.fillRect(0, y - h / 2 - 3, 640, h + 6);
      ctx.fillStyle = meta.color || "#7d6556";
      ctx.fillRect(0, y - h / 2, 640, h);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = accent;
      for (let i = 0; i < 16; i++) {
        const sx = (((i * 97 + (left ? 1 : -1) * c.t * 1500) % 760) + 760) % 760 - 80;
        ctx.fillRect(Math.round(sx), Math.round(y - h / 2 + ((i * 29) % Math.max(1, h))), 74, 3);
      }
      ctx.globalAlpha = 1;
      const img = f.assets && (f.assets.portrait || f.assets.preview);
      const px = left ? -120 + 140 * enter : 640 - 20 * enter - 92 + (1 - enter) * 120;
      if (img && h > 20) {
        ctx.beginPath();
        ctx.rect(0, y - h / 2, 640, h);
        ctx.clip();
        ctx.save();
        ctx.translate(Math.round(px + (left ? 0 : 92)), y - 58);
        if (!left) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, 0, 0, 116, 116);
        ctx.restore();
      }
      ctx.restore();
      if (enter >= 1 && exit === 0) {
        const tx = left ? 390 : 250;
        MK.Sprites.text(ctx, c.name, tx, y - 6, { size: c.name.length > 18 ? 15 : 18, color: "#ffffff", outlineWidth: 7 });
        MK.Sprites.text(ctx, String(f.data.displayName).toUpperCase(), tx, y + 20, { size: 8, color: accent, outlineWidth: 5 });
      }
    }

    _drawParticlesAndRings(ctx) {
      for (let i = 0; i < this._rings.length; i++) {
        const r = this._rings[i];
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        this._drawPixelRing(ctx, Math.round(r.x), Math.round(r.y), r.radius, r.color);
        ctx.restore();
      }

      for (let i = 0; i < this._particles.length; i++) {
        const p = this._particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        const s = Math.max(2, Math.round(p.size * alpha + 1));
        ctx.fillRect(Math.round(p.x - s * 0.5), Math.round(p.y - s * 0.5), s, s);
        ctx.restore();
      }
    }

    _drawComboBanners(ctx) {
      for (let side = 1; side <= 2; side++) {
        const b = this._comboBanners[side];
        if (!b) {
          continue;
        }

        const alpha = Math.min(1, b.timer / 0.3);
        const popScale = 1 + (b.pop / 0.16) * 0.28;
        const x = side === 1 ? 82 : this.world.VIEW_W - 82;
        const y = 96;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.scale(popScale, popScale);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.font = "14px 'Press Start 2P', 'Courier New', monospace";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#0b090d";
        ctx.strokeText(String(b.count) + " HITS!", 0, 0);
        ctx.fillStyle = b.count >= 4 ? "#53f3ff" : b.count >= 3 ? "#ff6a26" : "#f2b45b";
        ctx.fillText(String(b.count) + " HITS!", 0, 0);

        ctx.font = "7px 'Press Start 2P', 'Courier New', monospace";
        ctx.strokeStyle = "#0b090d";
        ctx.lineWidth = 3;
        const label = b.damage > 0 ? "DANO " + b.damage : "COMBO";
        ctx.strokeText(label, 0, 16);
        ctx.fillStyle = "#f7ebd7";
        ctx.fillText(label, 0, 16);
        ctx.restore();
      }
    }

    _drawPixelDigit(ctx, digit, x, y, scale, topColor, mainColor, shadowColor) {
      const GLYPHS = {
        "0": ["01110", "11011", "11011", "11011", "11011", "11011", "01110"],
        "1": ["00110", "01110", "00110", "00110", "00110", "00110", "01111"],
        "2": ["01110", "11011", "00011", "00110", "01100", "11000", "11111"],
        "3": ["11110", "00011", "00011", "01110", "00011", "00011", "11110"],
        "4": ["00110", "01110", "11010", "11010", "11111", "00010", "00010"],
        "5": ["11111", "11000", "11110", "00011", "00011", "11011", "01110"],
        "6": ["01110", "11000", "11110", "11011", "11011", "11011", "01110"],
        "7": ["11111", "00011", "00110", "00110", "01100", "01100", "01100"],
        "8": ["01110", "11011", "11011", "01110", "11011", "11011", "01110"],
        "9": ["01110", "11011", "11011", "01111", "00011", "00011", "01110"]
      };
      const rows = GLYPHS[digit];
      if (!rows) {
        return;
      }
      // Sombra pixelada escura (+scale em X e Y)
      ctx.fillStyle = shadowColor;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r][c] === "1") {
            ctx.fillRect(x + c * scale + scale, y + r * scale + scale, scale, scale);
          }
        }
      }
      // Corpo do dígito com brilho superior em 2 tons
      for (let r = 0; r < rows.length; r++) {
        ctx.fillStyle = r < 2 ? topColor : mainColor;
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r][c] === "1") {
            ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
          }
        }
      }
    }

    _drawRoundTimer(ctx) {
      if (this._roundTimer === null) {
        return;
      }
      const p = 2; // Unidade de pixel-art (mesma escala 2x da HUD)
      const cx = Math.round(this.world.VIEW_W * 0.5);
      const w = 52; // 26 * 2px
      const h = 32; // 16 * 2px
      const x = Math.round(cx - w * 0.5);
      const y = 14;
      const infinite = this._roundTimer === Infinity;
      const lowTime = !infinite && this._roundTimer <= 10;
      const pulse = lowTime && Math.floor(this._animClock * 6) % 2 === 0;
      const text = infinite ? "∞" : String(this._roundTimer).padStart(2, "0");

      const outline = "#0b090d";
      const frameHi = lowTime && pulse ? "#ffb38a" : "#f2b45b";
      const frameMid = lowTime && pulse ? "#ff6a26" : "#8e6742";
      const frameSide = lowTime && pulse ? "#7a2114" : "#6b4b32";
      const frameDark = lowTime && pulse ? "#4f1a14" : "#4a3425";
      const innerBg = lowTime && pulse ? "#2b0c12" : "#16111a";
      const innerTop = lowTime && pulse ? "#1a060a" : "#0b090d";

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. Contorno externo chanfrado em pixel-art (#141013)
      ctx.fillStyle = outline;
      ctx.fillRect(x + 2 * p, y, w - 4 * p, h);
      ctx.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
      ctx.fillRect(x, y + 2 * p, w, h - 4 * p);
      // Detalhe ornamental superior e inferior central
      ctx.fillRect(cx - 5 * p, y - p, 10 * p, p);
      ctx.fillRect(cx - 4 * p, y + h, 8 * p, p);

      // 2. Corpo bronze/pedra da moldura (paleta idêntica às barras de vida)
      ctx.fillStyle = frameMid;
      ctx.fillRect(x + 2 * p, y + p, w - 4 * p, h - 2 * p);
      ctx.fillRect(x + p, y + 2 * p, w - 2 * p, h - 4 * p);

      // Bisel claro (topo e esquerda)
      ctx.fillStyle = frameHi;
      ctx.fillRect(x + 2 * p, y + p, w - 4 * p, p);
      ctx.fillRect(x + p, y + 2 * p, p, h - 5 * p);
      ctx.fillRect(cx - 4 * p, y, 8 * p, p);

      // Bisel escuro (base e direita)
      ctx.fillStyle = frameSide;
      ctx.fillRect(x + w - 2 * p, y + 2 * p, p, h - 4 * p);
      ctx.fillStyle = frameDark;
      ctx.fillRect(x + 2 * p, y + h - 2 * p, w - 4 * p, p);
      ctx.fillRect(cx - 3 * p, y + h - p, 6 * p, p);

      // Rebites nos 4 cantos
      ctx.fillStyle = frameDark;
      ctx.fillRect(x + 2 * p, y + 2 * p, p, p);
      ctx.fillRect(x + w - 3 * p, y + 2 * p, p, p);
      ctx.fillRect(x + 2 * p, y + h - 3 * p, p, p);
      ctx.fillRect(x + w - 3 * p, y + h - 3 * p, p, p);

      // 3. Visor interno recuado com contorno preto
      const ix = x + 3 * p;
      const iy = y + 3 * p;
      const iw = w - 6 * p;
      const ih = h - 6 * p;
      ctx.fillStyle = outline;
      ctx.fillRect(ix - p, iy - p, iw + 2 * p, ih + 2 * p);
      ctx.fillStyle = innerBg;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = innerTop;
      ctx.fillRect(ix, iy, iw, p);
      ctx.fillStyle = lowTime ? (pulse ? "#ff5252" : "#b84a1e") : "#36262e";
      ctx.fillRect(ix, iy + ih - p, iw, p);

      // 4. Dígitos pixel-art 5x7 em escala 2x (10x14px cada) ou símbolo ∞
      const digitScale = 2;
      const topColor = lowTime ? (pulse ? "#ffe3e3" : "#fff0b3") : "#fff8dc";
      const mainColor = lowTime ? (pulse ? "#ff4d4d" : "#ffb703") : "#f2c14e";

      if (infinite) {
        const infRows = [
          "01110001110",
          "11011011011",
          "11001110011",
          "11011011011",
          "01110001110"
        ];
        const infW = infRows[0].length * digitScale;
        const infH = infRows.length * digitScale;
        const infX = Math.round(cx - infW * 0.5);
        const infY = Math.round(iy + (ih - infH) * 0.5);
        ctx.fillStyle = "#141013";
        for (let r = 0; r < infRows.length; r++) {
          for (let c = 0; c < infRows[r].length; c++) {
            if (infRows[r][c] === "1") {
              ctx.fillRect(infX + c * digitScale + digitScale, infY + r * digitScale + digitScale, digitScale, digitScale);
            }
          }
        }
        for (let r = 0; r < infRows.length; r++) {
          ctx.fillStyle = r < 2 ? topColor : mainColor;
          for (let c = 0; c < infRows[r].length; c++) {
            if (infRows[r][c] === "1") {
              ctx.fillRect(infX + c * digitScale, infY + r * digitScale, digitScale, digitScale);
            }
          }
        }
        ctx.restore();
        return;
      }

      const digitW = 5 * digitScale;
      const digitH = 7 * digitScale;
      const gap = 4;
      const totalW = digitW * text.length + gap * (text.length - 1);
      const startX = Math.round(cx - totalW * 0.5);
      const startY = Math.round(iy + (ih - digitH) * 0.5);

      for (let i = 0; i < text.length; i++) {
        this._drawPixelDigit(
          ctx,
          text[i],
          startX + i * (digitW + gap),
          startY,
          digitScale,
          topColor,
          mainColor,
          "#09050a"
        );
      }

      ctx.restore();
    }

    _drawPauseMenu(ctx) {
      const menu = this._pauseMenu;
      if (!menu || !menu.visible) {
        return;
      }
      const p = 2;
      const w = this.world.VIEW_W;
      const h = this.world.VIEW_H;
      const cx = Math.round(w * 0.5);
      const boxW = 328;
      const count = (menu.options || []).length;
      const rowH = count >= 6 ? 21 : 24;
      const boxH = 92 + count * rowH;
      const bx = Math.round(cx - boxW * 0.5);
      // Mantém a caixa abaixo da HUD HTML (barras, retratos e runas ocupam até y=78)
      const by = Math.max(82, Math.min(h - boxH - 8, Math.round(h * 0.5 - boxH * 0.5 + 24)));

      const outline = "#0b090d";
      const frameHi = "#f2b45b";
      const frameMid = "#8e6742";
      const frameSide = "#6b4b32";
      const frameDark = "#4a3425";

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "rgba(11, 9, 13, 0.82)";
      ctx.fillRect(0, 0, w, h);

      // Moldura externa chanfrada pixel-art (Forja & Silício)
      ctx.fillStyle = outline;
      ctx.fillRect(bx + 2 * p, by, boxW - 4 * p, boxH);
      ctx.fillRect(bx + p, by + p, boxW - 2 * p, boxH - 2 * p);
      ctx.fillRect(bx, by + 2 * p, boxW, boxH - 4 * p);

      ctx.fillStyle = frameMid;
      ctx.fillRect(bx + 2 * p, by + p, boxW - 4 * p, boxH - 2 * p);
      ctx.fillRect(bx + p, by + 2 * p, boxW - 2 * p, boxH - 4 * p);

      ctx.fillStyle = frameHi;
      ctx.fillRect(bx + 2 * p, by + p, boxW - 4 * p, p);
      ctx.fillRect(bx + p, by + 2 * p, p, boxH - 5 * p);

      ctx.fillStyle = frameSide;
      ctx.fillRect(bx + boxW - 2 * p, by + 2 * p, p, boxH - 4 * p);
      ctx.fillStyle = frameDark;
      ctx.fillRect(bx + 2 * p, by + boxH - 2 * p, boxW - 4 * p, p);

      // Rebites nos 4 cantos
      ctx.fillStyle = frameDark;
      ctx.fillRect(bx + 2 * p, by + 2 * p, p, p);
      ctx.fillRect(bx + boxW - 3 * p, by + 2 * p, p, p);
      ctx.fillRect(bx + 2 * p, by + boxH - 3 * p, p, p);
      ctx.fillRect(bx + boxW - 3 * p, by + boxH - 3 * p, p, p);

      // Painel interno recuado
      const ix = bx + 4 * p;
      const iy = by + 4 * p;
      const iw = boxW - 8 * p;
      const ih = boxH - 8 * p;
      ctx.fillStyle = outline;
      ctx.fillRect(ix - p, iy - p, iw + 2 * p, ih + 2 * p);
      ctx.fillStyle = "#16111a";
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = "#0b090d";
      ctx.fillRect(ix, iy, iw, p);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.font = "13px 'Press Start 2P', 'Courier New', monospace";
      ctx.fillStyle = "#0b090d";
      ctx.fillText("PAUSADO", cx + 2, by + 26 + 2);
      ctx.fillStyle = "#f2b45b";
      ctx.fillText("PAUSADO", cx, by + 26);

      const meta = [menu.modeLabel, menu.stageName ? "ARENA: " + menu.stageName : ""]
        .filter(Boolean)
        .join(" · ");
      if (meta) {
        ctx.font = "6px 'Press Start 2P', 'Courier New', monospace";
        ctx.fillStyle = "#53f3ff";
        ctx.fillText(meta, cx, by + 45);
      }

      const options = menu.options || [];
      for (let i = 0; i < options.length; i++) {
        const oy = by + 72 + i * rowH;
        const selected = i === menu.selectedIndex;
        if (selected) {
          const sx = bx + 26;
          const sw = boxW - 52;
          ctx.fillStyle = outline;
          ctx.fillRect(sx - 2, oy - 10, sw + 4, 20);
          ctx.fillStyle = "#f2b45b";
          ctx.fillRect(sx, oy - 8, sw, 16);
          ctx.fillStyle = "#7a2114";
          ctx.fillRect(sx + 2, oy - 6, sw - 4, 12);
        }
        ctx.font = count >= 6 ? "8px 'Press Start 2P', 'Courier New', monospace" : "9px 'Press Start 2P', 'Courier New', monospace";
        ctx.fillStyle = selected ? "#fff6dc" : "#b8a38b";
        ctx.fillText((selected ? "> " : "") + options[i], cx, oy);
      }

      ctx.font = "5.5px 'Press Start 2P', 'Courier New', monospace";
      ctx.fillStyle = "#b8a38b";
      ctx.fillText("W/S: NAVEGAR · ENTER: OK · ESC: VOLTAR", cx, by + boxH - 16);
      ctx.restore();
    }

    _drawBackground(ctx, parallaxX) {
      const w = this.world.VIEW_W;
      const h = this.world.VIEW_H;
      const shiftX = typeof parallaxX === "number" ? Math.max(-6, Math.min(6, parallaxX)) : 0;

      if (this._bgReady && this._bgImage && this._bgImage.naturalWidth > 0) {
        const img = this._bgImage;
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = w / h;

        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;

        if (imgRatio > canvasRatio) {
          sw = img.naturalHeight * canvasRatio;
          sx = (img.naturalWidth - sw) * 0.5;
        } else {
          sh = img.naturalWidth / canvasRatio;
          sy = (img.naturalHeight - sh) * 0.5;
        }

        ctx.imageSmoothingEnabled = false;
        // Overscan horizontal de 16px evita bordas vazias durante o parallax sutil
        ctx.drawImage(img, sx, sy, sw, sh, -8 + shiftX, 0, w + 16, h);

        const grad = ctx.createLinearGradient(0, this.world.FLOOR_Y - 24, 0, h);
        grad.addColorStop(0, "rgba(11, 9, 13, 0)");
        grad.addColorStop(1, "rgba(11, 9, 13, 0.38)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, this.world.FLOOR_Y - 24, w, h - (this.world.FLOOR_Y - 24));
        return;
      }

      ctx.fillStyle = PALETTE.BACKGROUND;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = PALETTE.FLOOR;
      ctx.fillRect(0, this.world.FLOOR_Y, w, h - this.world.FLOOR_Y);
    }

    _drawStageVignette(ctx) {
      const w = this.world.VIEW_W;
      const h = this.world.VIEW_H;
      if (typeof ctx.createRadialGradient !== "function") {
        return;
      }
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.66);
      vig.addColorStop(0, "rgba(11, 9, 13, 0)");
      vig.addColorStop(1, "rgba(11, 9, 13, 0.36)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    _ensureFighterAssets(fighter) {
      if (
        !fighter ||
        fighter.assets ||
        !fighter.characterMeta ||
        !MK.CharacterLoader ||
        this._pendingLoads.has(fighter)
      ) {
        return;
      }
      this._pendingLoads.add(fighter);
      MK.CharacterLoader.loadCharacterAssets(fighter.characterMeta).then(function (pack) {
        if (pack && !fighter.assets) {
          fighter.assets = pack;
        }
      });
    }

    /** Tempo de comemoração do vencedor, ou null se a luta segue. */
    _victoryTime(fighter) {
      const S = MK.FighterState;
      const won = fighter.opponent && fighter.opponent.state === S.KO && fighter.state !== S.KO && fighter.isOnFloor;
      if (!won) {
        this._victoryStart.delete(fighter);
        return null;
      }
      // Relógio próprio: o do lutador zera quando o golpe final termina
      if (!this._victoryStart.has(fighter)) {
        this._victoryStart.set(fighter, this._animClock);
      }
      return this._animClock - this._victoryStart.get(fighter);
    }

    _drawGroundShadow(ctx, fighter) {
      if (fighter.hidden) {
        return;
      }
      const bodyH = MK.FIGHTER_CONSTANTS ? MK.FIGHTER_CONSTANTS.BODY_H : 96.0;
      const feetY = fighter.y + bodyH * 0.5 + (fighter.cineY || 0);
      const heightAboveFloor = Math.max(0, this.world.FLOOR_Y - feetY);
      const airFactor = Math.max(0.45, 1.0 - heightAboveFloor / 220.0);

      const radiusX = 28.0 * airFactor;
      const radiusY = 6.5 * airFactor;

      const p = 2;
      const S = MK.FighterState;
      const isGroundedFall =
        S &&
        ((fighter.state === S.KO && fighter.isOnFloor) ||
          fighter.state === S.DOWN ||
          fighter.state === S.GETUP);
      let shadowBaseX = fighter.x;
      if (isGroundedFall && fighter.assets && MK.Animator) {
        const defeatFrames =
          fighter.assets.animations && fighter.assets.animations.defeat;
        const lastDefeat =
          Array.isArray(defeatFrames) && defeatFrames.length > 0
            ? defeatFrames[defeatFrames.length - 1]
            : null;
        if (lastDefeat) {
          const refH = MK.Animator.analyze(fighter.assets).refH;
          if (refH > 0) {
            const natW = lastDefeat.naturalWidth || lastDefeat.width || 0;
            if (natW > 0) {
              const drawW = Math.round(natW * (MK.Animator.TARGET_HEIGHT / refH));
              shadowBaseX = clampKoRenderX(shadowBaseX, drawW, this.world.VIEW_W);
            }
          }
        }
      }
      const sx = Math.round(shadowBaseX / p) * p;
      const sy = Math.round((this.world.FLOOR_Y + 2.0) / p) * p;
      const rw = Math.max(p * 4, Math.round(radiusX / p) * p);
      ctx.save();
      ctx.fillStyle = PALETTE.SHADOW;
      ctx.fillRect(sx - rw, sy - p, rw * 2, p * 2);
      ctx.fillRect(sx - rw + p * 2, sy - p * 2, (rw - p * 2) * 2, p);
      ctx.fillRect(sx - rw + p * 2, sy + p, (rw - p * 2) * 2, p);
      ctx.restore();
    }

    _drawFighter(ctx, fighter) {
      if (fighter.hidden) {
        return;
      }
      if (!fighter.assets) {
        this._drawFallbackFighter(ctx, fighter);
        return;
      }
      const S = MK.FighterState;
      const clock = this._animClock;
      const pose = MK.Animator.resolve(fighter, clock, this._victoryTime(fighter));
      const img = pose.img;
      if (!img) {
        this._drawFallbackFighter(ctx, fighter);
        return;
      }
      const meta = fighter.characterMeta || {};
      const accent = meta.accentColor || "#ffe047";
      const bodyH = MK.FIGHTER_CONSTANTS.BODY_H;
      // Uma escala só para todos os quadros: ninguém encolhe em golpe nenhum
      const scale = MK.Animator.TARGET_HEIGHT / MK.Animator.analyze(fighter.assets).refH;
      const natH = img.naturalHeight || img.height;
      const natW = img.naturalWidth || img.width;
      const drawH = Math.round(natH * scale);
      const drawW = Math.round(natW * scale);
      const flip = fighter.facing < 0 !== pose.flip;
      const dir = fighter.facing < 0 ? -1 : 1;
      let feetX = Math.round(fighter.x + pose.dx * dir);
      const isGroundedFall =
        (fighter.state === S.KO && fighter.isOnFloor) ||
        fighter.state === S.DOWN ||
        fighter.state === S.GETUP;
      if (isGroundedFall) {
        feetX = clampKoRenderX(feetX, drawW, this.world.VIEW_W);
      }
      const feetY = Math.round(fighter.y + bodyH * 0.5 + FEET_OFFSET_Y + pose.dy + (fighter.cineY || 0));
      const rot = pose.rot * MK.Animator.DEG;

      this._drawGhosts(ctx, fighter, pose.trail ? { img: img, x: feetX, y: feetY, w: drawW, h: drawH, flip: flip, rot: rot } : null, accent);

      ctx.save();
      ctx.translate(feetX, feetY);
      if (flip) {
        ctx.scale(-1, 1);
      }
      if (rot) {
        // Gira pelo centro do corpo, não pelos pés
        ctx.translate(0, -56);
        ctx.rotate(rot * (pose.flip ? -1 : 1));
        ctx.translate(0, 56);
      }
      let alpha = pose.alpha;
      if (fighter.state === S.HURT && Math.floor(fighter.stateTime * 24) % 2 === 0) {
        alpha *= 0.72;
      } else if (fighter.invulnTimer > 0 && fighter.state !== S.ATTACK && Math.floor(clock * 22) % 2 === 0) {
        alpha *= 0.6;
      }
      ctx.globalAlpha = alpha;
      const left = -Math.round(drawW * 0.5);
      const glitch = Math.max(fighter.glitch || 0, meta.fx === "glitch" ? 0.35 : 0);
      if (glitch > 0) {
        this._drawGlitched(ctx, img, left, -drawH, drawW, drawH, glitch, clock);
      } else {
        ctx.drawImage(img, left, -drawH, drawW, drawH);
      }
      if (fighter.blueTint) {
        ctx.globalAlpha = 0.55;
        ctx.drawImage(tinted(img, "#1f6fff", drawW, drawH), left, -drawH);
      }
      if (fighter.powerTimer > 0 || (fighter.attackSpec && fighter.attackSpec.superMove)) {
        ctx.globalAlpha = 0.06 + Math.abs(Math.sin(clock * 16)) * 0.2;
        ctx.drawImage(tinted(img, fighter.powerTimer > 0 ? "#ffd83a" : accent, drawW, drawH), left, -drawH);
      }
      ctx.restore();

      this._drawAttackFx(ctx, fighter, pose, accent, dir);
      this._drawStatus(ctx, fighter, feetX, feetY, clock);
    }

    /** Rastro: cópias coloridas das últimas posições do lutador. */
    _drawGhosts(ctx, fighter, current, accent) {
      let list = this._ghosts.get(fighter);
      if (!list) {
        list = [];
        this._ghosts.set(fighter, list);
      }
      const now = this._animClock;
      while (list.length > 0 && now - list[0].t > 0.17) {
        list.shift();
      }
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        ctx.save();
        ctx.globalAlpha = 0.42 * (1 - (now - g.t) / 0.17);
        ctx.translate(g.x, g.y);
        if (g.flip) {
          ctx.scale(-1, 1);
        }
        if (g.rot) {
          ctx.translate(0, -56);
          ctx.rotate(g.rot);
          ctx.translate(0, 56);
        }
        ctx.drawImage(tinted(g.img, accent, g.w, g.h), -Math.round(g.w * 0.5), -g.h);
        ctx.restore();
      }
      if (current && (list.length === 0 || now - list[list.length - 1].t > 0.032)) {
        list.push(Object.assign({ t: now }, current));
      }
    }

    /** Defeito de vídeo: cores separadas e fatias fora do lugar. */
    _drawGlitched(ctx, img, x, y, w, h, amount, clock) {
      const base = ctx.globalAlpha;
      const step = Math.floor(clock * 14);
      const off = 2 + Math.round(amount * 4);
      ctx.globalAlpha = base * 0.55;
      ctx.drawImage(tinted(img, "#7dff8b", w, h), x - off, y);
      ctx.drawImage(tinted(img, "#c800ff", w, h), x + off, y);
      ctx.globalAlpha = base;
      const slices = 9;
      const nH = img.naturalHeight || img.height;
      const nW = img.naturalWidth || img.width;
      for (let i = 0; i < slices; i++) {
        const noise = Math.sin(step * 12.9 + i * 78.2) * 43758.5;
        const r = noise - Math.floor(noise);
        const dx = r > 1 - amount * 0.55 ? Math.round((r - 0.5) * 34 * amount) : 0;
        const y0 = Math.round((h * i) / slices);
        const y1 = Math.round((h * (i + 1)) / slices);
        ctx.drawImage(img, 0, (nH * y0) / h, nW, (nH * (y1 - y0)) / h, x + dx, y + y0, w, y1 - y0);
      }
      ctx.globalAlpha = base * 0.2;
      ctx.drawImage(tinted(img, "#5a1fd6", w, h), x, y);
      ctx.globalAlpha = base;
    }

    _drawAttackFx(ctx, f, pose, accent, dir) {
      if (pose.shield) {
        const x = Math.round(f.x + dir * 24);
        ctx.save();
        for (let i = 0; i < 9; i++) {
          const yy = Math.round(f.y - 58 + i * 12);
          const bend = Math.round(Math.sin((i / 8) * Math.PI) * 13);
          ctx.globalAlpha = 0.45 + Math.abs(Math.sin(this._animClock * 18 + i)) * 0.5;
          ctx.fillStyle = i % 2 ? "#ffffff" : "#7ef9ff";
          ctx.fillRect(x + dir * bend - 3, yy, 6, 9);
        }
        ctx.restore();
      }
      if (f.state !== MK.FighterState.ATTACK || !f.swingVisible) {
        return;
      }
      const spec = f.attackSpec;
      const name = spec && spec.anim ? spec.anim : f.attackKind;
      if (spec && spec.beam) {
        this._drawBeam(ctx, f, accent, dir);
        return;
      }
      const w = SWOOSH[name];
      if (!w) {
        return;
      }
      const k = Math.min(1, (f.stateTime - f.attackStartup) / Math.max(0.05, Math.min(0.16, f.attackActive)));
      const cycle = name === "spinkick" ? ((f.stateTime - f.attackStartup) / 0.16) % 1 : k;
      ctx.save();
      const steps = 15;
      for (let i = 0; i < steps; i++) {
        const q = i / (steps - 1);
        if (q > cycle + 0.12) {
          break;
        }
        const ang = (w.from + (w.to - w.from) * q) * MK.Animator.DEG;
        const size = 2 + Math.round(q * 5);
        ctx.globalAlpha = 0.25 + q * 0.6;
        ctx.fillStyle = i % 3 === 2 ? "#ffffff" : accent;
        ctx.fillRect(
          Math.round((f.x + dir * (w.x + Math.cos(ang) * w.r)) / 2) * 2 - size / 2,
          Math.round((f.y + 48 + w.y + Math.sin(ang) * w.r) / 2) * 2 - size / 2,
          size,
          size
        );
      }
      ctx.restore();
    }

    _drawBeam(ctx, f, accent, dir) {
      const y = Math.round(f.y - 14);
      const x0 = f.x + dir * 40;
      const t = this._animClock;
      const pulse = Math.sin(t * 60) * 3;
      const layers = [
        [40, "#141013", 0.5],
        [34, (f.data && f.data.color) || accent, 0.85],
        [22, accent, 0.95],
        [10, "#ffffff", 1]
      ];
      ctx.save();
      for (let i = 0; i < layers.length; i++) {
        const h = Math.max(4, layers[i][0] + pulse);
        ctx.globalAlpha = layers[i][2];
        ctx.fillStyle = layers[i][1];
        const w = 660;
        ctx.fillRect(dir > 0 ? x0 : x0 - w, Math.round(y - h / 2), w, Math.round(h));
      }
      ctx.globalAlpha = 0.9;
      const code = f.characterId === "izaque" ? "while(true){ i++ } " : "' OR 1=1; -- ";
      ctx.font = "8px 'Press Start 2P', 'Courier New', monospace";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "#2b1a20";
      const shift = (t * 420) % 150;
      for (let i = -1; i < 6; i++) {
        const tx = x0 + dir * (i * 150 + shift);
        if ((tx - x0) * dir > 14) {
          ctx.fillText(code, Math.round(dir > 0 ? tx : tx - 130), y + 1);
        }
      }
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + t * 14;
        ctx.fillRect(Math.round(x0 + Math.cos(a) * 20), Math.round(y + Math.sin(a) * 20), 5, 5);
      }
      ctx.restore();
    }

    /** Estrelas de tonto, itens ativos e "zzz" de quem largou o controle. */
    _drawStatus(ctx, f, x, y, clock) {
      const S = MK.FighterState;
      if (f.state === S.DIZZY && !f.cinePose) {
        for (let i = 0; i < 5; i++) {
          const a = clock * 5 + (i * Math.PI * 2) / 5;
          const sx = Math.round(x + Math.cos(a) * 24);
          const sy = Math.round(y - 112 + Math.sin(a) * 6);
          ctx.fillStyle = i % 2 ? "#ffe066" : "#ffffff";
          ctx.fillRect(sx - 1, sy - 3, 3, 7);
          ctx.fillRect(sx - 3, sy - 1, 7, 3);
        }
      }
      const icons = [];
      if (f.speedTimer > 0) icons.push("item_cafe");
      if (f.powerTimer > 0) icons.push("item_pato");
      if (f.bugTimer > 0) icons.push("item_bug");
      for (let i = 0; i < icons.length; i++) {
        MK.Sprites.draw(ctx, icons[i], x + (i - (icons.length - 1) / 2) * 24, y - 128 + Math.round(Math.sin(clock * 6 + i) * 2), { scale: 0.75 });
      }
      if (f.idleTime > 9) {
        for (let i = 0; i < 3; i++) {
          const k = (clock * 0.6 + i * 0.33) % 1;
          MK.Sprites.text(ctx, "Z", x + 14 + k * 20, y - 112 - k * 28, { size: 6 + i * 2, alpha: 1 - k, color: "#cfe6ff" });
        }
      }
    }

    _drawFallbackFighter(ctx, fighter) {
      const v = fighter.getVisualState();

      ctx.fillStyle = v.bodyColor;
      ctx.fillRect(v.body.x, v.body.y, v.body.w, v.body.h);

      ctx.fillStyle = PALETTE.FACE;
      ctx.fillRect(v.face.x, v.face.y, v.face.w, v.face.h);

      if (v.swingVisible) {
        ctx.fillStyle = PALETTE.SWING;
        ctx.fillRect(v.swing.x, v.swing.y, v.swing.w, v.swing.h);
      }
    }

    _drawDebugBoxes(ctx, fighter) {
      const body = fighter.getBodyRect();
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#00ff88";
      ctx.strokeRect(body.x, body.y, body.w, body.h);

      if (fighter.swingVisible) {
        const swing = fighter.getSwingWorldRect();
        ctx.strokeStyle = "#ff3b30";
        ctx.strokeRect(swing.x, swing.y, swing.w, swing.h);
      }
      ctx.restore();
    }
  }

  const KO_EDGE_PAD = 4;

  function clampKoRenderX(x, drawW, viewW, pad) {
    const margin = typeof pad === "number" ? pad : KO_EDGE_PAD;
    const halfW = Math.round(drawW * 0.5);
    const minX = halfW + margin;
    const maxX = viewW - halfW - margin;
    if (minX > maxX) {
      return Math.round(viewW * 0.5);
    }
    return Math.max(minX, Math.min(maxX, x));
  }

  Renderer.clampKoRenderX = clampKoRenderX;
  MK.Renderer = Renderer;
})((window.MortalKode = window.MortalKode || {}));