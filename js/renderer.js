(function (MK) {
  "use strict";

  const DEFAULT_STAGE_BG = "assets/cenarios/estacionamento.png";

  const PALETTE = Object.freeze({
    BACKGROUND: "#1a1a2e",
    FLOOR: "#3a2f2a",
    FACE: "rgba(0, 0, 0, 0.5)",
    SWING: "rgba(255, 255, 255, 0.85)",
    SHADOW: "rgba(0, 0, 0, 0.42)"
  });

  const SPRITE_CONFIG = Object.freeze({
    TARGET_HEIGHT: 128.0,
    CROUCH_SCALE_Y: 0.92,
    FEET_OFFSET_Y: 2.0,
    FPS: Object.freeze({
      idle: 7,
      walk: 10,
      jump: 10,
      crouch: 12,
      block: 12,
      hurt: 14,
      defeat: 10,
      victory: 8
    }),
    LOOPING: Object.freeze({
      idle: true,
      walk: true
    })
  });

  const SPARK_COLORS = Object.freeze({
    hit: ["#fff7b2", "#ffcc33", "#ff6b35", "#ff2e4c"],
    special: ["#ffffff", "#7ef9ff", "#d291ff", "#ff4fd8"],
    block: ["#ffffff", "#bfe9ff", "#5cc8ff"]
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

    showCombo(playerNum, count) {
      if (count < 2) {
        return;
      }
      const side = playerNum === 2 ? 2 : 1;
      this._comboBanners[side] = {
        count: count,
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
    }

    setRoundTimer(seconds) {
      this._roundTimer = typeof seconds === "number" ? Math.max(0, Math.ceil(seconds)) : null;
    }

    setPauseMenu(state) {
      this._pauseMenu = state && state.visible ? state : null;
    }

    render(fighters, delta) {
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

      this._updateVfx(dt);

      const shakeX =
        this._shakeMagnitude > 0.2
          ? Math.round((Math.random() * 2 - 1) * this._shakeMagnitude)
          : 0;
      const shakeY =
        this._shakeMagnitude > 0.2
          ? Math.round((Math.random() * 2 - 1) * this._shakeMagnitude * 0.7)
          : 0;

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }

      this._drawBackground(ctx);

      if (Array.isArray(fighters) && fighters.length > 0) {
        for (let i = 0; i < fighters.length; i++) {
          this._ensureFighterAssets(fighters[i]);
        }

        for (let i = 0; i < fighters.length; i++) {
          this._drawGroundShadow(ctx, fighters[i]);
        }

        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < fighters.length; i++) {
          const fighter = fighters[i];
          const frame = this._selectSpriteFrame(fighter);
          if (frame) {
            this._drawSpriteFighter(ctx, fighter, frame);
          } else {
            this._drawFallbackFighter(ctx, fighter);
          }

          if (this.debugHitboxes) {
            this._drawDebugBoxes(ctx, fighter);
          }
        }
      }

      this._drawParticlesAndRings(ctx);
      ctx.restore();

      // HUD de canvas fixa (sem screen shake): timer, combos e menu de pausa
      this._drawRoundTimer(ctx);
      this._drawComboBanners(ctx);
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
        p.vy += 320.0 * dt;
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

    _drawParticlesAndRings(ctx) {
      for (let i = 0; i < this._rings.length; i++) {
        const r = this._rings[i];
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.round(r.x), Math.round(r.y), r.radius, 0, Math.PI * 2);
        ctx.stroke();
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

        ctx.font = "900 22px 'Courier New', monospace";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#12060d";
        ctx.strokeText(String(b.count) + " HITS!", 0, 0);
        ctx.fillStyle = b.count >= 4 ? "#ff4fd8" : b.count >= 3 ? "#ff8c2b" : "#ffe047";
        ctx.fillText(String(b.count) + " HITS!", 0, 0);

        ctx.font = "700 9px 'Courier New', monospace";
        ctx.strokeStyle = "#12060d";
        ctx.lineWidth = 3;
        ctx.strokeText("COMBO", 0, 16);
        ctx.fillStyle = "#ffffff";
        ctx.fillText("COMBO", 0, 16);
        ctx.restore();
      }
    }

    _drawRoundTimer(ctx) {
      if (this._roundTimer === null) {
        return;
      }
      const cx = this.world.VIEW_W * 0.5;
      const boxW = 46;
      const boxH = 26;
      const x = Math.round(cx - boxW * 0.5);
      const y = 12;
      const lowTime = this._roundTimer <= 10;
      const pulse = lowTime && Math.floor(this._animClock * 6) % 2 === 0;
      const text = String(this._roundTimer).padStart(2, "0");

      ctx.save();
      ctx.fillStyle = "rgba(10, 6, 18, 0.84)";
      ctx.fillRect(x, y, boxW, boxH);

      ctx.lineWidth = 2;
      ctx.strokeStyle = lowTime ? (pulse ? "#ff3b30" : "#ff8c2b") : "#d9a441";
      ctx.strokeRect(x + 1, y + 1, boxW - 2, boxH - 2);

      ctx.font = "900 17px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = lowTime ? (pulse ? "#ff5252" : "#ffd166") : "#fff4d6";
      ctx.fillText(text, cx, y + boxH * 0.5 + 1);
      ctx.restore();
    }

    _drawPauseMenu(ctx) {
      const menu = this._pauseMenu;
      if (!menu || !menu.visible) {
        return;
      }
      const w = this.world.VIEW_W;
      const h = this.world.VIEW_H;
      const cx = w * 0.5;
      const boxW = 280;
      const boxH = 186;
      const bx = Math.round(cx - boxW * 0.5);
      const by = Math.round(h * 0.5 - boxH * 0.5);

      ctx.save();
      ctx.fillStyle = "rgba(7, 4, 14, 0.74)";
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "rgba(18, 11, 28, 0.96)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#d9a441";
      ctx.strokeRect(bx + 1, by + 1, boxW - 2, boxH - 2);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.font = "900 22px 'Courier New', monospace";
      ctx.fillStyle = "#ffe066";
      ctx.fillText("PAUSADO", cx, by + 28);

      const meta = [menu.modeLabel, menu.stageName ? "ARENA: " + menu.stageName : ""]
        .filter(Boolean)
        .join("  ·  ");
      if (meta) {
        ctx.font = "700 9px 'Courier New', monospace";
        ctx.fillStyle = "#c9b8d9";
        ctx.fillText(meta, cx, by + 48);
      }

      const options = menu.options || [];
      for (let i = 0; i < options.length; i++) {
        const oy = by + 80 + i * 28;
        const selected = i === menu.selectedIndex;
        if (selected) {
          ctx.fillStyle = "rgba(217, 164, 65, 0.22)";
          ctx.fillRect(bx + 24, oy - 11, boxW - 48, 22);
          ctx.strokeStyle = "#ffe066";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx + 24, oy - 11, boxW - 48, 22);
        }
        ctx.font = selected ? "900 13px 'Courier New', monospace" : "700 12px 'Courier New', monospace";
        ctx.fillStyle = selected ? "#fff6d6" : "#a99bb8";
        ctx.fillText((selected ? "▸ " : "") + options[i], cx, oy);
      }

      ctx.font = "700 8px 'Courier New', monospace";
      ctx.fillStyle = "#8f82a3";
      ctx.fillText("W/S ou ↑/↓: navegar  ·  ENTER: confirmar  ·  ESC: voltar", cx, by + boxH - 14);
      ctx.restore();
    }

    _drawBackground(ctx) {
      const w = this.world.VIEW_W;
      const h = this.world.VIEW_H;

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

        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

        const grad = ctx.createLinearGradient(0, this.world.FLOOR_Y - 24, 0, h);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0.35)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, this.world.FLOOR_Y - 24, w, h - (this.world.FLOOR_Y - 24));
        return;
      }

      ctx.fillStyle = PALETTE.BACKGROUND;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = PALETTE.FLOOR;
      ctx.fillRect(0, this.world.FLOOR_Y, w, h - this.world.FLOOR_Y);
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

    _resolveAnimationKey(fighter) {
      const State = MK.FighterState;
      if (!State) {
        return "idle";
      }

      if (
        fighter.opponent &&
        fighter.opponent.state === State.KO &&
        fighter.state !== State.KO
      ) {
        return "victory";
      }

      switch (fighter.state) {
        case State.WALK:
          return "walk";
        case State.CROUCH:
          return "crouch";
        case State.JUMP:
          return "jump";
        case State.BLOCK:
          return "block";
        case State.HURT:
          return "hurt";
        case State.KO:
          return "defeat";
        case State.ATTACK:
          return this._resolveAttackKey(fighter);
        case State.IDLE:
        default:
          return "idle";
      }
    }

    _resolveAttackKey(fighter) {
      const kind = fighter.attackKind;
      if (kind === "sweep" || kind === "air_kick") {
        return "kick";
      }
      if (kind === "air_punch") {
        return "punch";
      }
      if (kind) {
        return kind;
      }
      if (fighter.attackStartup >= 0.12) {
        return "special";
      }
      if (fighter.attackStartup >= 0.08) {
        return "kick";
      }
      return "punch";
    }

    _selectSpriteFrame(fighter) {
      if (!fighter || !fighter.assets) {
        return null;
      }

      const anims = fighter.assets.animations || {};
      const key = this._resolveAnimationKey(fighter);
      let frames = anims[key];

      if (!Array.isArray(frames) || frames.length === 0) {
        frames = anims.idle;
      }
      if (!Array.isArray(frames) || frames.length === 0) {
        return fighter.assets.preview || fighter.assets.portrait || null;
      }
      if (frames.length === 1) {
        return frames[0];
      }

      const State = MK.FighterState;

      if (State && fighter.state === State.ATTACK) {
        const totalDur =
          (fighter.attackStartup || 0) +
          (fighter.attackActive || 0) +
          (fighter.attackRecovery || 0);
        const progress = totalDur > 0 ? Math.min(0.999, Math.max(0, fighter.stateTime / totalDur)) : 0;
        const idx = Math.floor(progress * frames.length);
        return frames[Math.min(frames.length - 1, idx)];
      }

      const fps = SPRITE_CONFIG.FPS[key] || 8;
      const isLooping = Boolean(SPRITE_CONFIG.LOOPING[key]);

      if (isLooping) {
        const elapsed = key === "idle" ? this._animClock : fighter.stateTime;
        const idx = Math.floor(elapsed * fps) % frames.length;
        return frames[idx];
      }

      const idx = Math.min(frames.length - 1, Math.floor(fighter.stateTime * fps));
      return frames[idx];
    }

    _drawGroundShadow(ctx, fighter) {
      const bodyH = MK.FIGHTER_CONSTANTS ? MK.FIGHTER_CONSTANTS.BODY_H : 96.0;
      const feetY = fighter.y + bodyH * 0.5;
      const heightAboveFloor = Math.max(0, this.world.FLOOR_Y - feetY);
      const airFactor = Math.max(0.45, 1.0 - heightAboveFloor / 220.0);

      const radiusX = 28.0 * airFactor;
      const radiusY = 6.5 * airFactor;

      ctx.save();
      ctx.fillStyle = PALETTE.SHADOW;
      ctx.beginPath();
      ctx.ellipse(fighter.x, this.world.FLOOR_Y + 2.0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSpriteFighter(ctx, fighter, img) {
      const natW = img.naturalWidth || img.width || 100;
      const natH = img.naturalHeight || img.height || 150;

      const State = MK.FighterState;
      const bodyH = MK.FIGHTER_CONSTANTS ? MK.FIGHTER_CONSTANTS.BODY_H : 96.0;
      const isLow =
        State &&
        (fighter.state === State.CROUCH ||
          (fighter.state === State.BLOCK && fighter.isCrouchBlocking) ||
          (fighter.state === State.ATTACK && fighter.attackKind === "sweep"));

      const targetH =
        SPRITE_CONFIG.TARGET_HEIGHT * (isLow ? SPRITE_CONFIG.CROUCH_SCALE_Y : 1.0);
      const drawH = Math.round(targetH);
      const drawW = Math.round(drawH * (natW / natH));

      const feetX = Math.round(fighter.x);
      const feetY = Math.round(fighter.y + bodyH * 0.5 + SPRITE_CONFIG.FEET_OFFSET_Y);

      ctx.save();
      ctx.translate(feetX, feetY);

      if (fighter.facing < 0) {
        ctx.scale(-1, 1);
      }

      if (State && fighter.state === State.HURT && Math.floor(fighter.stateTime * 24) % 2 === 0) {
        ctx.globalAlpha = 0.72;
      }

      ctx.drawImage(img, -Math.round(drawW * 0.5), -drawH, drawW, drawH);
      ctx.restore();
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

  MK.Renderer = Renderer;
})((window.MortalKode = window.MortalKode || {}));