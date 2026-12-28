(function (MK) {
  "use strict";

  /**
   * Finalizações ("FATAL ERROR"). Sem sangue: todas são piadas de TI.
   * A animação depende só do tempo, então o P2 online vê a mesma cena.
   */
  const TYPES = Object.freeze({
    delete: { duration: 4.4, title: "FATAL ERROR", sub: "LUTADOR MOVIDO PARA A LIXEIRA" },
    bsod: { duration: 5.0, title: "FATAL ERROR", sub: "REINICIE E TENTE DE NOVO" },
    bus: { duration: 4.0, title: "FATAL ERROR", sub: "PERDEU O ÔNIBUS? ELE TE ACHOU" },
    orbit: { duration: 4.2, title: "FATAL ERROR", sub: "404: LUTADOR NÃO ENCONTRADO" },
    amizade: { duration: 4.4, title: "AMIZADE!", sub: "MERGE SEM CONFLITOS" }
  });

  const T = 640;

  class Finisher {
    constructor(type, winner, loser, hooks) {
      this.type = TYPES[type] ? type : "delete";
      this.cfg = TYPES[this.type];
      this.winner = winner;
      this.loser = loser;
      this.hooks = hooks || {};
      this.t = 0;
      this.done = false;
      this._fired = {};
      this._blocks = null;
      this.lx = loser.x;
      this.ly = loser.y + 50;
      this.dir = loser.x >= winner.x ? 1 : -1;
      winner.facing = this.dir;
      loser.facing = -this.dir;
      // Abre espaço entre os dois para a cena caber
      const gap = 104;
      if (Math.abs(loser.x - winner.x) < gap) {
        winner.x = Math.max(44, Math.min(T - 44, loser.x - this.dir * gap));
        loser.x = Math.max(44, Math.min(T - 44, winner.x + this.dir * gap));
        this.lx = loser.x;
      }
      this._pose(winner, { loop: "idle", fps: 7 });
      this._pose(loser, { token: "hurt:2" });
      MK.Sprites.preload(["cursor", "lixeira_so", "onibus", "item_cajuina"]);
    }

    _pose(f, pose) {
      f.cinePose = pose;
    }

    _once(key, at, fn) {
      if (this.t >= at && !this._fired[key]) {
        this._fired[key] = true;
        fn.call(this);
      }
    }

    _fx(name, arg) {
      if (typeof this.hooks[name] === "function") {
        this.hooks[name](arg);
      }
    }

    update(dt) {
      this.t += dt;
      this["_" + this.type](dt);
      if (this.t >= this.cfg.duration) {
        this.finish();
      }
    }

    finish() {
      if (this.done) {
        return;
      }
      this.done = true;
      this.winner.cinePose = null;
      this.loser.cinePose = null;
      this.winner.cineY = 0;
      this.loser.hidden = this.type === "delete" || this.type === "bus" || this.type === "orbit";
    }

    // ---- excluir
    _delete() {
      this._once("point", 0.15, function () {
        this._pose(this.winner, { token: "taunt:0" });
      });
      this._once("menu", 0.95, function () {
        this._fx("click");
      });
      this._once("kill", 1.7, function () {
        this._fx("click");
        this._fx("shake", 5);
        this._blocks = this._explode();
        this.loser.hidden = true;
        this._pose(this.winner, { token: "victory:up" });
      });
      this._once("bin", 3.05, function () {
        this._fx("trash");
      });
    }

    /** Quebra o sprite do perdedor em blocos coloridos. */
    _explode() {
      const out = [];
      const assets = this.loser.assets;
      if (!assets) {
        return out;
      }
      const img = MK.Animator.frameOf(assets, "hurt:2");
      const h = 32;
      const w = Math.max(8, Math.round((h * (img.naturalWidth || img.width)) / (img.naturalHeight || img.height)));
      try {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data;
        for (let j = 0; j < h; j++) {
          for (let i = 0; i < w; i++) {
            const k = (j * w + i) * 4;
            if (d[k + 3] > 120) {
              const cx = (this.loser.facing < 0 ? w - 1 - i : i) - w / 2;
              out.push({ x: this.lx + cx * 4, y: this.ly - (h - j) * 4, c: "rgb(" + d[k] + "," + d[k + 1] + "," + d[k + 2] + ")", d: (j / h) * 0.55 + Math.random() * 0.25 });
            }
          }
        }
      } catch (_err) {
        // Sem leitura de pixels: o lutador apenas some
      }
      return out;
    }

    _binX() {
      return Math.max(70, Math.min(T - 70, this.lx + (this.lx > 320 ? -150 : 150)));
    }

    // ---- tela azul
    _bsod() {
      this._once("g1", 0.2, function () {
        this._pose(this.winner, { token: "taunt:0" });
        this.loser.glitch = 1;
        this._fx("glitch");
      });
      this._once("blue", 1.0, function () {
        this._fx("glitch");
        this._pose(this.winner, { token: "victory:up" });
        this._pose(this.loser, { token: "defeat:z", over: { alpha: 1 } });
        this.loser.glitch = 0;
        this.loser.blueTint = true;
      });
    }

    // ---- ônibus
    _busX() {
      return -190 + (this.t - 1.15) * 900;
    }

    _bus() {
      this._once("horn", 0.1, function () {
        this._pose(this.winner, { token: "taunt:0" });
        this._fx("horn");
      });
      this._once("turn", 0.65, function () {
        this._pose(this.loser, { token: "hurt:1", over: { rot: 6 } });
      });
      const x = this._busX() + 118;
      this._once("run", 1.0, function () {
        this._fx("engine");
      });
      if (x > this.lx && !this._fired.hit) {
        this._fired.hit = true;
        this.loser.hidden = true;
        this._fx("shake", 13);
        this._fx("ko");
        this._fx("dust", { x: this.lx, y: this.ly });
        this._pose(this.winner, { token: "victory:up" });
      }
    }

    // ---- órbita
    _orbit() {
      this._once("wind", 0.1, function () {
        this._pose(this.winner, { token: "crouch:z" });
      });
      this._once("up", 0.6, function () {
        this.winner.x = this.lx - this.dir * 44;
        this._pose(this.winner, { token: "uppercut:2" });
        this._fx("shake", 12);
        this._fx("ko");
        this._fx("dust", { x: this.lx, y: this.ly });
        this.loser.hidden = true;
      });
      this._once("star", 1.75, function () {
        this._fx("star");
        this._pose(this.winner, { token: "victory:up" });
      });
    }

    // ---- amizade
    _amizade() {
      this._once("a", 0.05, function () {
        this.loser.state = MK.FighterState.IDLE;
        this._pose(this.loser, { loop: "idle", fps: 7 });
        this._pose(this.winner, { token: "taunt:0" });
        this._fx("friend");
      });
      this._once("b", 1.7, function () {
        this._pose(this.winner, { loop: "victory", fps: 6 });
        this._pose(this.loser, { loop: "victory", fps: 6 });
      });
    }

    drawBack(ctx) {
      const t = this.t;
      if (this.type === "amizade") {
        const cols = ["#ff4d6d", "#ff8c2b", "#ffd83a", "#46d870", "#3ab4ff", "#a06bff"];
        const grow = Math.min(1, t / 1.0);
        ctx.save();
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < cols.length; i++) {
          ctx.fillStyle = cols[i];
          for (let a = 0; a < Math.PI * grow; a += 0.022) {
            const r = 210 - i * 9;
            ctx.fillRect(Math.round((320 - Math.cos(a) * r) / 3) * 3, Math.round((300 - Math.sin(a) * r) / 3) * 3, 6, 6);
          }
        }
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.fillStyle = "rgba(20, 2, 10, " + Math.min(0.62, t * 1.4) + ")";
      ctx.fillRect(-20, -20, 680, 400);
      ctx.restore();
      if (this.type === "delete" && t > 1.5) {
        const bx = this._binX();
        const pop = Math.min(1, (t - 1.5) / 0.18);
        const rattle = t > 3.05 && t < 3.6 ? Math.sin(t * 70) * 2.4 : 0;
        MK.Sprites.draw(ctx, "lixeira_so", bx + rattle, 302, { scale: 1.25 * pop });
      }
    }

    drawFront(ctx) {
      const t = this.t;
      const S = MK.Sprites;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      if (this.type === "delete") {
        this._drawDelete(ctx, t);
      } else if (this.type === "bus") {
        const x = this._busX();
        if (t > 1.0 && x < 900) {
          const bounce = Math.round(Math.sin(t * 46) * 1.5);
          S.draw(ctx, "onibus", x, 312 + bounce, { scale: 1.32 });
          ctx.fillStyle = "rgba(230, 226, 214, 0.75)";
          for (let i = 0; i < 12; i++) {
            const s = 8 + (i % 4) * 4;
            ctx.fillRect(Math.round(x - 168 - i * 15), Math.round(308 - ((i * 13) % 20)), s, s);
          }
        }
      } else if (this.type === "orbit") {
        this._drawOrbit(ctx, t);
      } else if (this.type === "amizade") {
        const mx = (this.winner.x + this.loser.x) / 2;
        if (t > 0.3 && t < 1.7) {
          const k = Math.min(1, (t - 0.3) / 0.8);
          S.draw(ctx, "item_cajuina", this.winner.x + (this.loser.x - this.winner.x) * (0.25 + k * 0.5), 262 - Math.sin(k * Math.PI) * 26, { scale: 1.4 });
        }
        for (let i = 0; i < 14; i++) {
          const q = (t * 0.7 + i * 0.21) % 1.6;
          MK.StageLife.drawHeart(ctx, mx + Math.sin(i * 2.3 + t) * (30 + i * 9), 262 - q * 92, 1 - q / 1.6, 1 + (i % 3));
        }
      }
      ctx.restore();
    }

    _drawDelete(ctx, t) {
      const S = MK.Sprites;
      const x = this.lx;
      const y = this.ly;
      // Seleção em volta do rival
      if (t > 0.5 && t < 1.75) {
        const k = Math.min(1, (t - 0.5) / 0.35);
        const w = 92 * k;
        const h = 136 * k;
        ctx.fillStyle = "rgba(58, 140, 255, 0.28)";
        ctx.fillRect(x - 46, y - 132, w, h);
        ctx.strokeStyle = "#9fd0ff";
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x - 46.5, y - 132.5, w, h);
        ctx.setLineDash([]);
      }
      const menuX = Math.min(T - 128, x + 26);
      if (t > 0.95 && t < 1.8) {
        const items = ["ABRIR", "RENOMEAR", "GIT BLAME", "EXCLUIR"];
        ctx.fillStyle = "#141013";
        ctx.fillRect(menuX - 2, y - 108, 104, 62);
        ctx.fillStyle = "#f3efe6";
        ctx.fillRect(menuX, y - 106, 100, 58);
        items.forEach(function (label, i) {
          const on = i === 3 && t > 1.35;
          if (on) {
            ctx.fillStyle = "#c8191e";
            ctx.fillRect(menuX + 2, y - 104 + i * 14, 96, 13);
          }
          S.text(ctx, label, menuX + 8, y - 97 + i * 14, { size: 7, align: "left", outline: false, color: on ? "#ffffff" : i === 3 ? "#c8191e" : "#2b2233" });
        });
      }
      // Cursor
      if (t < 2.0) {
        let cx;
        let cy;
        if (t < 0.5) {
          const k = t / 0.5;
          cx = 600 + (x - 46 - 600) * k;
          cy = 60 + (y - 132 - 60) * k;
        } else if (t < 0.95) {
          const k = Math.min(1, (t - 0.5) / 0.35);
          cx = x - 46 + 92 * k;
          cy = y - 132 + 136 * k;
        } else {
          const k = Math.min(1, (t - 0.95) / 0.4);
          cx = x + 46 + (menuX + 60 - x - 46) * k;
          cy = y + 4 + (y - 56 - y - 4) * k;
        }
        S.draw(ctx, "cursor", cx + 10, cy + 30 + (t > 1.65 && t < 1.8 ? 2 : 0));
      }
      // Blocos indo para a lixeira
      if (this._blocks) {
        const bx = this._binX();
        const q = t - 1.7;
        for (let i = 0; i < this._blocks.length; i++) {
          const b = this._blocks[i];
          const k = Math.max(0, Math.min(1, (q - b.d) / 0.75));
          if (k >= 1) {
            continue;
          }
          const e = k * k;
          const px = b.x + (bx - b.x) * e;
          const py = b.y + (242 - b.y) * e - Math.sin(k * Math.PI) * 60;
          ctx.fillStyle = b.c;
          const s = Math.max(2, Math.round(4 * (1 - k * 0.5)));
          ctx.fillRect(Math.round(px), Math.round(py), s, s);
        }
      }
    }

    _drawOrbit(ctx, t) {
      if (t < 0.6 || !this.loser.assets) {
        return;
      }
      const k = Math.min(1, (t - 0.6) / 1.1);
      const starX = this.lx + this.dir * 90 * 1;
      const x = this.lx + (starX - this.lx) * k;
      const y = this.ly - 40 - k * 250;
      if (k < 1) {
        const img = MK.Animator.frameOf(this.loser.assets, "hurt:3");
        const h = Math.max(4, 128 * Math.pow(1 - k, 1.3));
        const w = (h * (img.naturalWidth || img.width)) / (img.naturalHeight || img.height);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 17);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        for (let i = 1; i < 9; i++) {
          ctx.fillRect(Math.round(x - this.dir * i * 5), Math.round(y + i * 15), Math.max(1, 5 - i * 0.5), 9);
        }
      } else {
        const p = t - 1.7;
        const r = p < 0.5 ? 26 * Math.sin((p / 0.5) * Math.PI) : 3 + Math.sin(t * 9) * 2;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(starX - r), Math.round(y) - 1, Math.round(r * 2), 2);
        ctx.fillRect(Math.round(starX) - 1, Math.round(y - r), 2, Math.round(r * 2));
        ctx.fillStyle = "#fff3a8";
        ctx.fillRect(Math.round(starX) - 2, Math.round(y) - 2, 5, 5);
      }
    }

    /** Camada fixa por cima de tudo (títulos e tela azul). */
    drawOverlay(ctx) {
      const S = MK.Sprites;
      const t = this.t;
      if (this.type === "bsod" && t > 1.0 && t < 3.5) {
        const name = (this.loser.data.displayName || "O lutador").toUpperCase();
        const pct = Math.min(100, Math.floor(((t - 1.1) / 2.1) * 100));
        ctx.save();
        ctx.fillStyle = "#0b57c4";
        ctx.fillRect(0, 0, 640, 360);
        const o = { align: "left", outline: false, color: "#ffffff" };
        S.text(ctx, ":(", 70, 86, Object.assign({}, o, { size: 44 }));
        S.text(ctx, name + " ENCONTROU UM PROBLEMA", 70, 148, Object.assign({}, o, { size: 11 }));
        S.text(ctx, "E PRECISA SER REINICIADO.", 70, 168, Object.assign({}, o, { size: 11 }));
        S.text(ctx, Math.max(0, pct) + "% CONCLUÍDO", 70, 208, Object.assign({}, o, { size: 11 }));
        S.text(ctx, "CÓDIGO DE PARADA: COMBO_NAO_TRATADO", 70, 258, Object.assign({}, o, { size: 8 }));
        S.text(ctx, "MÓDULO COM FALHA: DEFESA.DLL", 70, 276, Object.assign({}, o, { size: 8 }));
        if (t < 1.12 || t > 3.42) {
          ctx.fillStyle = "rgba(255,255,255,0.6)";
          ctx.fillRect(0, 0, 640, 360);
        }
        ctx.restore();
        return;
      }
      const at = this.type === "bsod" ? 3.6 : this.type === "amizade" ? 0.6 : this.type === "delete" ? 3.0 : 2.1;
      if (t < at) {
        return;
      }
      const k = Math.min(1, (t - at) / 0.16);
      const friend = this.type === "amizade";
      ctx.save();
      ctx.translate(320, 118);
      ctx.scale(2.2 - 1.2 * k, 2.2 - 1.2 * k);
      S.text(ctx, this.cfg.title, 0, 0, { size: 30, alpha: k, color: friend ? "#ff8ac0" : Math.floor(t * 12) % 2 ? "#ff3b3b" : "#ffffff", outlineWidth: 9, outlineColor: friend ? "#4a1230" : "#3a0006" });
      ctx.restore();
      if (t > at + 0.35) {
        S.text(ctx, this.cfg.sub, 320, 146, { size: 9, color: "#fff6d6", outlineWidth: 5 });
      }
    }
  }

  Finisher.TYPES = TYPES;
  MK.Finisher = Finisher;
})((window.MortalKode = window.MortalKode || {}));
