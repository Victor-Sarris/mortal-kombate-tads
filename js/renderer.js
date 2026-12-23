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

  /**
   * Renderizador Canvas 2D (640x360 lógico) com suporte a cenário em imagem,
   * sprites animados por estado de combate e fallback automático para retângulos.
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

    render(fighters) {
      const ctx = this.ctx;
      const nowSec = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000.0;
      this._animClock = nowSec;

      this._drawBackground(ctx);

      if (!Array.isArray(fighters) || fighters.length === 0) {
        return;
      }

      // Garante carregamento sob demanda caso assets não tenham sido pré-carregados
      for (let i = 0; i < fighters.length; i++) {
        this._ensureFighterAssets(fighters[i]);
      }

      // 1. Sombras no chão
      for (let i = 0; i < fighters.length; i++) {
        this._drawGroundShadow(ctx, fighters[i]);
      }

      // 2. Lutadores (sprite animado ou fallback retangular)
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

        // Sombra suave na base para dar contraste aos lutadores no piso
        const grad = ctx.createLinearGradient(0, this.world.FLOOR_Y - 24, 0, h);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0.35)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, this.world.FLOOR_Y - 24, w, h - (this.world.FLOOR_Y - 24));
        return;
      }

      // Fallback sólido (protótipo original)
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
      if (fighter.attackKind) {
        return fighter.attackKind;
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

      // Sincroniza quadros de ataque proporcionalmente com startup + active + recovery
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
      const isCrouching = State && fighter.state === State.CROUCH;

      const targetH =
        SPRITE_CONFIG.TARGET_HEIGHT * (isCrouching ? SPRITE_CONFIG.CROUCH_SCALE_Y : 1.0);
      const drawH = Math.round(targetH);
      const drawW = Math.round(drawH * (natW / natH));

      const feetX = Math.round(fighter.x);
      const feetY = Math.round(fighter.y + bodyH * 0.5 + SPRITE_CONFIG.FEET_OFFSET_Y);

      ctx.save();
      ctx.translate(feetX, feetY);

      if (fighter.facing < 0) {
        ctx.scale(-1, 1);
      }

      // Feedback visual breve de dano (pisca levemente nos primeiros instantes do HURT)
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