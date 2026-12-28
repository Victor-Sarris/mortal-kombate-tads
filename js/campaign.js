(function (MK) {
  "use strict";

  const ARCADE_FIGHTS = 6;
  const LEVELS = Object.freeze(["easy", "easy", "medium", "medium", "hard", "hard"]);

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  /**
   * Modos com sequência de lutas: Arcade (5 rivais e o chefão BUG.EXE) e
   * Sobrevivência (uma vida só, rivais sem fim).
   */
  const Campaign = {
    active: null,

    isActive: function () {
      return Boolean(this.active);
    },

    /** Sorteia o caminho a partir do lutador escolhido pelo jogador. */
    begin: function (mode, playerIndex) {
      const total = MK.GameManager.roster.length;
      const others = [];
      for (let i = 0; i < total; i++) {
        if (i !== playerIndex) {
          others.push(i);
        }
      }
      const path = shuffle(others).slice(0, ARCADE_FIGHTS - 1);
      this.active = {
        mode: mode,
        playerIndex: playerIndex,
        path: path.map(function (i) {
          return { index: i, skin: 0, boss: false };
        }),
        pos: 0,
        continues: 0,
        health: null,
        wins: 0,
        finished: false
      };
      if (mode === "arcade") {
        this.active.path.push({ index: Math.floor(Math.random() * total), skin: 0, boss: true });
      }
      return this.current();
    },

    end: function () {
      this.active = null;
    },

    current: function () {
      const a = this.active;
      return a ? a.path[a.pos] : null;
    },

    difficulty: function () {
      const a = this.active;
      if (!a) {
        return "medium";
      }
      if (a.mode === "arcade") {
        return LEVELS[Math.min(LEVELS.length - 1, a.pos)];
      }
      return a.wins < 2 ? "easy" : a.wins < 5 ? "medium" : "hard";
    },

    /** Registra o resultado. Devolve "next", "clear", "continue" ou "over". */
    report: function (playerWon, playerHealth) {
      const a = this.active;
      if (!a) {
        return null;
      }
      if (a.mode === "survival") {
        if (!playerWon) {
          a.finished = true;
          return "over";
        }
        a.wins += 1;
        a.health = Math.min(100, playerHealth + 25);
        a.pos += 1;
        if (a.pos >= a.path.length) {
          const last = a.path[a.path.length - 1].index;
          const pool = [];
          for (let i = 0; i < MK.GameManager.roster.length; i++) {
            if (i !== last) {
              pool.push(i);
            }
          }
          a.path.push({ index: pool[Math.floor(Math.random() * pool.length)], skin: 0, boss: false });
        }
        return "next";
      }
      if (!playerWon) {
        a.continues += 1;
        return "continue";
      }
      if (a.pos >= a.path.length - 1) {
        a.finished = true;
        return "clear";
      }
      a.pos += 1;
      return "next";
    },

    /** Prepara o GameManager para a próxima luta. */
    applyNext: function () {
      const foe = this.current();
      const gm = MK.GameManager;
      gm.selectCharacter(2, foe.index, foe.skin);
      gm.bossFight = foe.boss;
      gm.cpuDifficulty = this.difficulty();
      gm.setLoadedAssets(2, null);
      return foe;
    },

    /** Tela da torre: quem já caiu, quem é o próximo. */
    drawLadder: function (ctx, t) {
      const a = this.active;
      const S = MK.Sprites;
      if (!a) {
        return;
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const g = ctx.createLinearGradient(0, 0, 0, 360);
      g.addColorStop(0, "#1a0610");
      g.addColorStop(1, "#050208");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = "rgba(255, 60, 60, 0.05)";
      for (let y = Math.floor(t * 20) % 8; y < 360; y += 8) {
        ctx.fillRect(0, y, 640, 2);
      }

      const roster = MK.GameManager.characterCatalog;
      const foe = this.current();
      const arcade = a.mode === "arcade";
      S.text(ctx, arcade ? "TORRE DO TCC" : "SOBREVIVÊNCIA", 320, 34, { size: 18, color: "#ffe066" });
      S.text(ctx, arcade ? "LUTA " + (a.pos + 1) + " DE " + a.path.length : "VITÓRIAS SEGUIDAS: " + a.wins, 320, 58, { size: 8, color: "#c9b8d9" });

      if (arcade) {
        const step = 82;
        const x0 = 320 - ((a.path.length - 1) * step) / 2;
        for (let i = 0; i < a.path.length; i++) {
          const p = a.path[i];
          const x = x0 + i * step;
          const now = i === a.pos;
          const lift = now ? Math.round(Math.sin(t * 6) * 2) - 4 : 0;
          const s = now ? 62 : 48;
          ctx.fillStyle = "#141013";
          ctx.fillRect(x - s / 2 - 4, 126 - s / 2 - 4 + lift, s + 8, s + 8);
          ctx.fillStyle = now ? "#ffd166" : i < a.pos ? "#3b3436" : "#7d6556";
          ctx.fillRect(x - s / 2 - 2, 126 - s / 2 - 2 + lift, s + 4, s + 4);
          ctx.fillStyle = "#1c0d14";
          ctx.fillRect(x - s / 2, 126 - s / 2 + lift, s, s);
          const img = this._portrait(roster[p.index]);
          if (img) {
            ctx.save();
            if (p.boss) {
              ctx.filter = "hue-rotate(210deg) contrast(1.5) brightness(0.55)";
            } else if (i < a.pos) {
              ctx.filter = "grayscale(1) brightness(0.45)";
            }
            ctx.drawImage(img, x - s / 2, 126 - s / 2 + lift, s, s);
            ctx.restore();
          }
          if (p.boss) {
            S.text(ctx, "?", x, 128 + lift, { size: 24, color: Math.floor(t * 8) % 2 ? "#7dff8b" : "#c86bff" });
          } else if (i < a.pos) {
            S.text(ctx, "X", x, 128, { size: 24, color: "#e5302f" });
          }
        }
      }

      const entry = roster[foe.index];
      const name = foe.boss ? "BUG.EXE" : entry.name.toUpperCase();
      S.text(ctx, foe.boss ? "CHEFÃO" : "PRÓXIMO RIVAL", 320, 200, { size: 8, color: foe.boss ? "#ff6b6b" : "#c9b8d9" });
      S.text(ctx, name, 320, 226, { size: 22, color: foe.boss ? "#7dff8b" : entry.accentColor, outlineWidth: 7 });
      if (!arcade) {
        const img = this._portrait(entry);
        if (img) {
          ctx.fillStyle = "#b89b86";
          ctx.fillRect(280, 92, 80, 80);
          ctx.drawImage(img, 283, 95, 74, 74);
        }
        S.text(ctx, "SUA VIDA: " + Math.round(a.health === null ? 100 : a.health), 320, 258, { size: 9, color: "#ff8a80" });
      } else {
        const moves = MK.Moves.get(foe.boss ? { isBoss: true } : { id: entry.id });
        S.text(ctx, "CUIDADO COM: " + moves.super.name, 320, 256, { size: 7, color: "#ffb38a" });
      }
      if (Math.floor(t * 2.2) % 2 === 0) {
        S.text(ctx, "ENTER: LUTAR", 320, 304, { size: 9, color: "#ffffff" });
      }
      S.text(ctx, "ESC: DESISTIR", 320, 326, { size: 6, color: "#8f82a3" });
      ctx.restore();
    },

    _images: {},

    _portrait: function (entry) {
      const key = entry.portrait;
      if (this._images[key] === undefined) {
        this._images[key] = null;
        const self = this;
        MK.CharacterLoader.loadCharacterPortrait(entry).then(function (res) {
          self._images[key] = res.ok ? res.img : null;
        });
      }
      return this._images[key];
    },

    /** Final do Arcade. */
    drawEnding: function (ctx, t, entry) {
      const S = MK.Sprites;
      const a = this.active;
      ctx.save();
      ctx.fillStyle = "#07040f";
      ctx.fillRect(0, 0, 640, 360);
      for (let i = 0; i < 46; i++) {
        const y = (i * 83 + t * (30 + (i % 5) * 16)) % 380;
        ctx.fillStyle = ["#ffd166", "#ff4d6d", "#46d870", "#3ab4ff", "#c86bff"][i % 5];
        ctx.fillRect((i * 137) % 640, y, 3, 5);
      }
      S.text(ctx, "TCC APROVADO!", 320, 44, { size: 22, color: "#ffe066", outlineWidth: 7 });
      const img = this._portrait(entry);
      if (img) {
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = "#b89b86";
        ctx.fillRect(264, 74, 112, 112);
        ctx.drawImage(img, 268, 78, 104, 104);
      }
      const lines = [
        entry.name.toUpperCase() + " ELIMINOU O BUG.EXE",
        "E ENTREGOU O PROJETO NO PRAZO.",
        a && a.continues === 0 ? "SEM USAR NENHUM CONTINUE. LENDA!" : "CONTINUES USADOS: " + (a ? a.continues : 0),
        "OBRIGADO POR JOGAR! — TURMA DE TADS, IFPI"
      ];
      lines.forEach(function (l, i) {
        if (t > 0.6 + i * 0.7) {
          S.text(ctx, l, 320, 214 + i * 22, { size: 8, color: i === 2 ? "#7dff8b" : "#fff6d6" });
        }
      });
      if (t > 3.6 && Math.floor(t * 2.2) % 2 === 0) {
        S.text(ctx, "ENTER: VOLTAR", 320, 306, { size: 9, color: "#ffffff" });
      }
      ctx.restore();
    }
  };

  MK.Campaign = Campaign;
})((window.MortalKode = window.MortalKode || {}));
