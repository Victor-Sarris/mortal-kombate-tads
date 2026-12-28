(function (MK) {
  "use strict";

  /** Objetos de cada cenário: [tipo, posição x]. */
  const LAYOUT = Object.freeze({
    estacionamento: [["cone", 118], ["caixote", 322], ["cone", 528]],
    estacionamento02: [["lixeira", 112], ["vaso", 330], ["cone", 522]],
    biblioteca: [["livros", 128], ["extintor", 318], ["livros", 508]],
    igreja: [["caixa_som", 116], ["isopor", 326], ["vaso", 524]],
    servidores: [["gabinete", 118], ["monitor", 322], ["extintor", 522]]
  });

  const TYPES = Object.freeze({
    cone: { hp: 2, w: 28, h: 36, color: "#ff8a2b", light: true },
    caixote: { hp: 2, w: 38, h: 36, color: "#c98b48" },
    lixeira: { hp: 2, w: 30, h: 40, color: "#38a552" },
    vaso: { hp: 1, w: 30, h: 46, color: "#d06a3c" },
    livros: { hp: 2, w: 36, h: 30, color: "#3a78c9", light: true },
    extintor: { hp: 1, w: 20, h: 42, color: "#e5302f", smoke: true },
    caixa_som: { hp: 2, w: 30, h: 44, color: "#5a5566", boom: true },
    isopor: { hp: 1, w: 40, h: 30, color: "#e6edf5", drop: "cajuina" },
    gabinete: { hp: 2, w: 24, h: 42, color: "#4a4658", boom: true },
    monitor: { hp: 1, w: 38, h: 36, color: "#d9d2ba", boom: true }
  });

  const ITEMS = Object.freeze({
    cajuina: { label: "+15 DE VIDA", color: "#f2a92e", weight: 26 },
    cafe: { label: "VELOCIDADE!", color: "#ffffff", weight: 22 },
    pendrive: { label: "+1 BARRA", color: "#7ef9ff", weight: 22 },
    pato: { label: "FORÇA DE PATO!", color: "#ffd83a", weight: 18 },
    bug: { label: "BUG! CONTROLES INVERTIDOS", color: "#c86bff", weight: 12 }
  });

  const ITEM_LIFE = 9.0;
  const HEAVY = /^(kick|sweep|uppercut|air_kick|sig_|super|st:)/;

  function pickItem() {
    const keys = Object.keys(ITEMS);
    let total = 0;
    keys.forEach(function (k) {
      total += ITEMS[k].weight;
    });
    let roll = Math.random() * total;
    for (let i = 0; i < keys.length; i++) {
      roll -= ITEMS[keys[i]].weight;
      if (roll < 0) {
        return keys[i];
      }
    }
    return keys[0];
  }

  /**
   * Objetos quebráveis e itens da arena. Soco racha; golpe forte arremessa o
   * objeto no rival. Ao quebrar, pode soltar um item. A simulação roda só no
   * host; o P2 online recebe a lista pronta.
   */
  class ArenaObjects {
    constructor(game) {
      this.game = game;
      this.enabled = true;
      this.props = [];
      this.items = [];
      this.smokes = [];
      this._dropTimer = 0;
      this._seen = { 1: -1, 2: -1 };
    }

    reset(stageId) {
      this.items = [];
      this.smokes = [];
      this._seen = { 1: -1, 2: -1 };
      this._dropTimer = 13 + Math.random() * 6;
      const layout = this.enabled ? LAYOUT[stageId] || [] : [];
      const floorY = this.game.floor.top;
      this.props = layout.map(function (e, i) {
        return { id: i, type: e[0], x: e[1], y: floorY, vx: 0, vy: 0, rot: 0, hp: TYPES[e[0]].hp, by: 0, shake: 0 };
      });
    }

    update(dt) {
      const game = this.game;
      if (!this.enabled) {
        return;
      }
      if (game.phase === MK.Phase.FIGHT) {
        this._dropTimer -= dt;
        if (this._dropTimer <= 0 && this.items.length < 2) {
          this._dropTimer = 17 + Math.random() * 8;
          this.spawnItem(pickItem(), 90 + Math.random() * 460, -20);
        }
        this._checkAttacks(game.p1, 1);
        this._checkAttacks(game.p2, 2);
        this._checkProjectiles();
      }
      this._moveProps(dt);
      this._moveItems(dt);
      for (let i = this.smokes.length - 1; i >= 0; i--) {
        this.smokes[i].t += dt;
        if (this.smokes[i].t > 2.6) {
          this.smokes.splice(i, 1);
        }
      }
    }

    spawnItem(type, x, y) {
      this.items.push({ type: type, x: Math.max(50, Math.min(590, x)), y: y, vy: y < 0 ? 60 : -210, age: 0, fall: y < 0 });
    }

    _rect(p) {
      const t = TYPES[p.type];
      return MK.Collision.createRect(p.x - t.w * 0.5, p.y - t.h, t.w, t.h);
    }

    _checkAttacks(f, side) {
      // Se o golpe já pegou no rival, o objeto fica de fora
      if (!f.swingVisible || f.hasHit || this._seen[side] === f.attackId) {
        return;
      }
      const swing = f.getSwingWorldRect();
      // Raio e rajadas longas não varrem a arena toda de uma vez
      swing.w = Math.min(swing.w, 110);
      if (f.facing < 0) {
        const full = f.getSwingWorldRect();
        swing.x = full.x + full.w - swing.w;
      }
      for (let i = 0; i < this.props.length; i++) {
        const p = this.props[i];
        if (p.by || !MK.Collision.rectsIntersect(swing, this._rect(p))) {
          continue;
        }
        this._seen[side] = f.attackId;
        this._hitProp(p, f, side, HEAVY.test(f.attackKind || ""));
        return;
      }
    }

    _checkProjectiles() {
      const list = this.game.projectiles;
      for (let i = list.length - 1; i >= 0; i--) {
        const pr = list[i];
        if (!MK.Projectiles.isLive(pr) || pr.type === "trap" || pr.usedProp) {
          continue;
        }
        for (let k = 0; k < this.props.length; k++) {
          if (this.props[k].by || !MK.Collision.rectsIntersect(MK.Projectiles.rectOf(pr), this._rect(this.props[k]))) {
            continue;
          }
          pr.usedProp = true;
          this.props[k].hp = 0;
          this._break(k, pr.ownerSide);
          return;
        }
      }
    }

    _hitProp(p, f, side, heavy) {
      p.hp -= 1;
      p.shake = 0.25;
      this.game.fxProp(p.x, p.y - TYPES[p.type].h * 0.5, TYPES[p.type].color, "hit");
      if (heavy) {
        // Golpe forte arremessa o objeto no rival
        p.by = side;
        p.vx = f.facing * (TYPES[p.type].light ? 440 : 370);
        p.vy = -190;
        p.hp = 0;
      } else if (p.hp <= 0) {
        this._break(this.props.indexOf(p), side);
      }
    }

    _moveProps(dt) {
      const game = this.game;
      const floorY = game.floor.top;
      for (let i = this.props.length - 1; i >= 0; i--) {
        const p = this.props[i];
        p.shake = Math.max(0, p.shake - dt);
        if (!p.by) {
          continue;
        }
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += Math.sign(p.vx) * 11 * dt;
        const target = p.by === 1 ? game.p2 : game.p1;
        if (game.canDamage() && !target.isInvulnerable() && MK.Collision.rectsIntersect(this._rect(p), target.getBodyRect())) {
          const dir = Math.sign(p.vx) || 1;
          target.takeHit(9, dir, {
            kind: "prop",
            spec: { kind: "prop", family: "prop", hits: 1, height: "mid", hitstun: 0.45, hitstop: 0.09, shake: 6, launchY: -210, kbX: 170 },
            attacker: p.by === 1 ? game.p1 : game.p2,
            projectile: true,
            impactX: p.x,
            impactY: p.y - TYPES[p.type].h * 0.5
          });
          this._break(i, p.by);
          continue;
        }
        if (p.y >= floorY || p.x < 14 || p.x > 626) {
          p.y = Math.min(p.y, floorY);
          this._break(i, p.by);
        }
      }
    }

    _break(index, side) {
      const p = this.props[index];
      if (!p) {
        return;
      }
      const t = TYPES[p.type];
      const game = this.game;
      this.props.splice(index, 1);
      game.fxProp(p.x, p.y - t.h * 0.5, t.color, t.boom ? "boom" : "break");
      if (t.smoke) {
        this.smokes.push({ x: p.x, t: 0 });
      }
      game.onPropBroken(side);
      if (t.drop || Math.random() < 0.6) {
        this.spawnItem(t.drop || pickItem(), p.x, p.y - 20);
      }
    }

    _moveItems(dt) {
      const game = this.game;
      const floorY = game.floor.top;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.age += dt;
        if (it.fall && it.y < floorY) {
          it.y += 62 * dt; // desce de paraquedas
        } else if (it.y < floorY || it.vy < 0) {
          it.vy += 700 * dt;
          it.y += it.vy * dt;
        }
        if (it.y >= floorY) {
          it.y = floorY;
          it.vy = 0;
          it.fall = false;
        }
        if (it.age > ITEM_LIFE + (it.fall ? 6 : 0)) {
          this.items.splice(i, 1);
          continue;
        }
        if (game.phase !== MK.Phase.FIGHT || it.age < 0.35) {
          continue;
        }
        const box = MK.Collision.createRect(it.x - 11, it.y - 24, 22, 24);
        const f = [game.p1, game.p2].filter(function (q) {
          return (
            q.state !== MK.FighterState.KO &&
            q.state !== MK.FighterState.HURT &&
            q.state !== MK.FighterState.DOWN &&
            MK.Collision.rectsIntersect(box, q.getBodyRect())
          );
        })[0];
        if (f) {
          this.items.splice(i, 1);
          this._apply(it.type, f);
        }
      }
    }

    _apply(type, f) {
      if (type === "cajuina") {
        f.health = Math.min(f.data.maxHealth, f.health + 15);
      } else if (type === "cafe") {
        f.speedTimer = 7;
      } else if (type === "pendrive") {
        f._gainEnergy(f.maxSpecial / 3);
      } else if (type === "pato") {
        f.powerTimer = 8;
      } else if (type === "bug") {
        f.bugTimer = 3.5;
      }
      this.game.onItemPicked(type, f, ITEMS[type]);
    }

    pack() {
      return {
        p: this.props.map(function (p) {
          return [p.type, Math.round(p.x), Math.round(p.y), Math.round(p.rot * 100) / 100, p.shake > 0 ? 1 : 0];
        }),
        i: this.items.map(function (it) {
          return [it.type, Math.round(it.x), Math.round(it.y), Math.round(it.age * 10) / 10, it.fall ? 1 : 0];
        }),
        s: this.smokes.map(function (s) {
          return [Math.round(s.x), Math.round(s.t * 100) / 100];
        })
      };
    }

    unpack(d) {
      if (!d) {
        return;
      }
      this.props = d.p.map(function (a) {
        return { type: a[0], x: a[1], y: a[2], rot: a[3], shake: a[4] ? 0.1 : 0 };
      });
      this.items = d.i.map(function (a) {
        return { type: a[0], x: a[1], y: a[2], age: a[3], fall: Boolean(a[4]) };
      });
      this.smokes = d.s.map(function (a) {
        return { x: a[0], t: a[1] };
      });
    }

    draw(ctx, clock) {
      for (let i = 0; i < this.props.length; i++) {
        const p = this.props[i];
        const t = TYPES[p.type];
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.32)";
        ctx.fillRect(Math.round(p.x - t.w * 0.5), this.game.floor.top - 1, t.w, 4);
        ctx.restore();
        const jitter = p.shake > 0 ? Math.round(Math.sin(clock * 90) * 2) : 0;
        MK.Sprites.draw(ctx, p.type, p.x + jitter, p.y + 2, { rot: p.rot });
      }
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const left = ITEM_LIFE - it.age;
        if (left < 2 && !it.fall && Math.floor(clock * 12) % 2 === 0) {
          continue;
        }
        const bob = it.fall ? Math.sin(clock * 3) * 5 : Math.round(Math.sin(clock * 5 + it.x) * 2) - 3;
        const x = it.x + (it.fall ? bob : 0);
        const y = it.y + (it.fall ? 0 : bob);
        if (it.fall) {
          ctx.save();
          ctx.fillStyle = "#141013";
          ctx.fillRect(Math.round(x - 17), Math.round(y - 50), 34, 12);
          ctx.fillStyle = "#38a552";
          ctx.fillRect(Math.round(x - 15), Math.round(y - 52), 30, 10);
          ctx.fillStyle = "#fff6d6";
          ctx.fillRect(Math.round(x - 5), Math.round(y - 52), 10, 10);
          ctx.strokeStyle = "#141013";
          ctx.beginPath();
          ctx.moveTo(x - 14, y - 40);
          ctx.lineTo(x, y - 20);
          ctx.lineTo(x + 14, y - 40);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = 0.35 + Math.sin(clock * 6) * 0.12;
          ctx.fillStyle = ITEMS[it.type].color;
          ctx.fillRect(Math.round(x - 12), this.game.floor.top, 24, 3);
          ctx.restore();
        }
        MK.Sprites.draw(ctx, "item_" + it.type, x, y);
      }
    }

    /** Fumaça do extintor, na frente dos lutadores. */
    drawFront(ctx, clock) {
      for (let i = 0; i < this.smokes.length; i++) {
        const s = this.smokes[i];
        const a = Math.max(0, 1 - s.t / 2.6);
        ctx.save();
        for (let k = 0; k < 16; k++) {
          const ang = k * 2.4;
          const r = Math.min(1, s.t * 2.4) * (18 + (k % 5) * 15);
          const size = 14 + (k % 4) * 6;
          const x = Math.round((s.x + Math.cos(ang) * r) / 2) * 2;
          const y = Math.round((this.game.floor.top - 34 + Math.sin(ang) * r * 0.55 - s.t * 9) / 2) * 2;
          ctx.globalAlpha = a * 0.5;
          ctx.fillStyle = k % 3 === 0 ? "#cfd8e6" : "#f4f8ff";
          ctx.fillRect(x - size * 0.5, y - size * 0.35, size, size * 0.7);
          ctx.fillRect(x - size * 0.35, y - size * 0.5, size * 0.7, size);
        }
        ctx.restore();
      }
      void clock;
    }
  }

  /** Imagens usadas na luta, baixadas antes dela começar. */
  ArenaObjects.IMAGES = Object.keys(TYPES)
    .concat(Object.keys(ITEMS).map(function (k) { return "item_" + k; }))
    .concat(["macaxera", "salada", "caramelo1", "caramelo2", "caramelo3", "caramelo4", "bode1", "bode2", "bode3", "bode4"]);
  ArenaObjects.TYPES = TYPES;
  ArenaObjects.ITEMS = ITEMS;
  ArenaObjects.LAYOUT = LAYOUT;
  MK.ArenaObjects = ArenaObjects;
})((window.MortalKode = window.MortalKode || {}));
