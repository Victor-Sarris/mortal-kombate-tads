(function (MK) {
  "use strict";

  /**
   * Comportamento de cada tipo de projétil. "pierce" é o número de acertos
   * antes de sumir; "clash" diz se ele se anula ao bater em outra energia.
   */
  const TYPES = Object.freeze({
    ball: Object.freeze({ w: 38, h: 28, speed: 380, maxLife: 2.2, clash: true }),
    fan: Object.freeze({ w: 30, h: 24, speed: 330, maxLife: 1.6, clash: true }),
    split: Object.freeze({ w: 38, h: 28, speed: 340, maxLife: 2.0, clash: true }),
    boomerang: Object.freeze({ w: 34, h: 26, speed: 430, maxLife: 2.4, clash: true, pierce: 2, gap: 0.3 }),
    pillar: Object.freeze({ w: 34, h: 104, speed: 0, maxLife: 0.82, delay: 0.34, activeFor: 0.24, ground: true }),
    quake: Object.freeze({ w: 40, h: 110, speed: 0, maxLife: 0.82, delay: 0.34, activeFor: 0.24, ground: true }),
    trap: Object.freeze({ w: 30, h: 12, speed: 0, maxLife: 6.0, delay: 0.35, activeFor: 9, ground: true }),
    rain: Object.freeze({ w: 20, h: 34, speed: 0, maxLife: 3.0 }),
    meteor: Object.freeze({ w: 60, h: 104, speed: 0, maxLife: 3.0 }),
    giant: Object.freeze({ w: 78, h: 74, speed: 175, maxLife: 4.4, pierce: 6, gap: 0.12, crushes: true })
  });

  function create(game, fighter, detail, type, over) {
    const cfg = TYPES[type];
    const dir = detail.dir || fighter.facing || 1;
    return Object.assign(
      {
        id: game._nextProjectileId++,
        type: type,
        owner: fighter,
        ownerSide: fighter === game.p2 ? 2 : 1,
        x: detail.x,
        y: detail.y,
        vx: dir * cfg.speed,
        vy: 0.0,
        dir: dir,
        w: cfg.w,
        h: cfg.h,
        damage: detail.damage,
        spec: detail.spec,
        color: detail.color || "#ff8c2b",
        accentColor: detail.accentColor || "#ffe047",
        age: 0.0,
        maxLife: cfg.maxLife,
        delay: cfg.delay || 0.0,
        hitsLeft: cfg.pierce || 1,
        nextHitAt: 0.0
      },
      over || {}
    );
  }

  /** Cria os projéteis de um golpe (alguns golpes soltam vários). */
  function spawn(game, fighter, detail) {
    const type = TYPES[detail.type] ? detail.type : "ball";
    const list = [];
    const floorY = game.floor.top;
    const opp = fighter.opponent;
    if (type === "fan") {
      [-150, -55, 30].forEach(function (vy) {
        list.push(create(game, fighter, detail, "fan", { vy: vy }));
      });
    } else if (type === "pillar") {
      const x = opp ? opp.x + opp.velocity.x * 0.12 : detail.x + detail.dir * 80;
      list.push(create(game, fighter, detail, "pillar", { x: x, y: floorY - 52 }));
    } else if (type === "quake") {
      for (let i = 0; i < 6; i++) {
        list.push(
          create(game, fighter, detail, "quake", {
            x: fighter.x + detail.dir * (62 + i * 62),
            y: floorY - 55,
            delay: 0.18 + i * 0.13,
            maxLife: 0.62 + i * 0.13
          })
        );
      }
    } else if (type === "trap") {
      // Uma armadilha por jogador: a nova substitui a antiga
      for (let i = game.projectiles.length - 1; i >= 0; i--) {
        if (game.projectiles[i].type === "trap" && game.projectiles[i].owner === fighter) {
          game.projectiles.splice(i, 1);
        }
      }
      list.push(create(game, fighter, detail, "trap", { x: fighter.x + detail.dir * 46, y: floorY - 6 }));
    } else if (type === "rain") {
      const base = opp ? opp.x : detail.x + detail.dir * 120;
      [-64, 0, 64].forEach(function (off, i) {
        list.push(create(game, fighter, detail, "rain", { x: base + off, y: -30 - i * 70, vy: 380 }));
      });
    } else if (type === "meteor") {
      const x = opp ? opp.x : detail.x + detail.dir * 120;
      list.push(create(game, fighter, detail, "meteor", { x: x, y: -90, vy: 430 }));
    } else {
      list.push(create(game, fighter, detail, type));
    }
    for (let i = 0; i < list.length; i++) {
      game.projectiles.push(list[i]);
    }
    return list;
  }

  function rectOf(p) {
    return MK.Collision.createRect(p.x - p.w * 0.5, p.y - p.h * 0.5, p.w, p.h);
  }

  function isLive(p) {
    const cfg = TYPES[p.type];
    return p.age >= p.delay && (cfg.activeFor === undefined || p.age < p.delay + cfg.activeFor);
  }

  function move(game, p, dt) {
    if (p.type === "boomerang") {
      p.vx -= p.dir * 620 * dt;
      if (p.vx * p.dir < 0 && Math.abs(p.x - p.owner.x) < 26) {
        return false;
      }
    } else if (p.type === "split" && p.age > 0.3) {
      [-78, 78].forEach(function (vy) {
        game.projectiles.push(
          Object.assign({}, p, { id: game._nextProjectileId++, type: "fan", vy: vy, age: 0.0, maxLife: 1.4, w: 30, h: 24 })
        );
      });
      game.fxSpark(p.x, p.y, "special");
      return false;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if ((p.type === "rain" || p.type === "meteor") && p.y + p.h * 0.5 >= game.floor.top) {
      game.fxGround(p.x, game.floor.top, p.type === "meteor" ? 14 : 4, p.type === "meteor" ? 26 : 9);
      return false;
    }
    if (p.type === "fan" && p.y + p.h * 0.5 > game.floor.top) {
      p.y = game.floor.top - p.h * 0.5;
      p.vy = 0;
    }
    return p.age < p.maxLife && p.x > -90 && p.x < game.world.VIEW_W + 90;
  }

  function clashAll(game) {
    const list = game.projectiles;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      if (!a || !(TYPES[a.type].clash || TYPES[a.type].crushes)) {
        continue;
      }
      for (let j = i - 1; j >= 0; j--) {
        const b = list[j];
        if (a.ownerSide === b.ownerSide || !(TYPES[b.type].clash || TYPES[b.type].crushes)) {
          continue;
        }
        if (!MK.Collision.rectsIntersect(rectOf(a), rectOf(b))) {
          continue;
        }
        game.fxClash((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
        const keepA = TYPES[a.type].crushes && !TYPES[b.type].crushes;
        const keepB = TYPES[b.type].crushes && !TYPES[a.type].crushes;
        if (!keepA) {
          list.splice(i, 1);
        }
        if (!keepB) {
          list.splice(j, 1);
        }
        return clashAll(game);
      }
    }
    return undefined;
  }

  function update(game, dt) {
    const list = game.projectiles;
    if (list.length === 0) {
      return;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].age += dt;
      if (!move(game, list[i], dt)) {
        list.splice(i, 1);
      }
    }
    clashAll(game);

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const target = p.ownerSide === 1 ? game.p2 : game.p1;
      if (!target || !isLive(p) || p.age < p.nextHitAt || target.isInvulnerable()) {
        continue;
      }
      if (p.type === "trap" && !target.isOnFloor) {
        continue;
      }
      const a = rectOf(p);
      const b = target.getBodyRect();
      if (!MK.Collision.rectsIntersect(a, b)) {
        continue;
      }
      // Round já decidido: a energia só se desfaz, sem tirar vida
      if (!game.canDamage()) {
        list.splice(i, 1);
        continue;
      }
      const overlapX = (Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) * 0.5;
      const overlapY = (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) * 0.5;
      const dir = p.vx !== 0 ? Math.sign(p.vx) : target.x >= p.owner.x ? 1 : -1;
      const spec = p.spec;
      const pierce = TYPES[p.type].pierce || 1;
      const result = target.takeHit(p.damage, dir, {
        kind: spec.kind || "special",
        spec: spec,
        hit: MK.Combat.makeHit(
          pierce > 1 && spec.lastKbX !== undefined ? Object.assign({}, spec, { hits: pierce }) : spec,
          p.hitsLeft <= 1
        ),
        attacker: p.owner,
        projectile: true,
        impactX: overlapX,
        impactY: overlapY
      });
      if (result === "reflected") {
        const prevOwner = p.owner;
        p.owner = target;
        p.ownerSide = p.ownerSide === 1 ? 2 : 1;
        if (p.vx !== 0) {
          p.dir = -p.dir;
          p.vx = -p.vx;
          p.age = 0.0;
        } else {
          const toCaster = prevOwner
            ? Math.sign(prevOwner.x - target.x) || -p.dir || 1
            : -p.dir || 1;
          p.dir = toCaster;
          if (TYPES[p.type] && TYPES[p.type].ground) {
            if (prevOwner) {
              p.x = prevOwner.x;
            }
            p.age = 0.0;
            p.delay = Math.min(p.delay || 0.0, 0.16);
          } else {
            p.vx = toCaster * 380.0;
            p.vy = 0.0;
            p.age = 0.0;
          }
        }
        continue;
      }
      if (!result) {
        continue;
      }
      p.hitsLeft -= 1;
      p.nextHitAt = p.age + (TYPES[p.type].gap || 0.1);
      if (p.hitsLeft <= 0 && !TYPES[p.type].activeFor) {
        list.splice(i, 1);
      } else if (p.hitsLeft <= 0) {
        // Raízes terminam a animação sem bater de novo; armadilha some ao disparar
        if (p.type === "trap") {
          list.splice(i, 1);
        } else {
          p.nextHitAt = Infinity;
        }
      }
    }
  }

  function pack(p) {
    return {
      o: p.ownerSide,
      k: p.type,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      d: p.dir,
      a: Math.round(p.age * 1000) / 1000,
      dl: p.delay,
      m: p.maxLife,
      bk: p.vx * p.dir < 0 ? 1 : 0
    };
  }

  function unpack(d, owner) {
    const type = TYPES[d.k] ? d.k : "ball";
    return {
      type: type,
      owner: owner,
      ownerSide: d.o === 2 ? 2 : 1,
      x: d.x,
      y: d.y,
      dir: d.d || 1,
      vx: (d.bk ? -1 : 1) * (d.d || 1),
      vy: 0,
      w: TYPES[type].w,
      h: TYPES[type].h,
      age: d.a || 0,
      delay: d.dl || 0,
      maxLife: d.m || TYPES[type].maxLife,
      color: owner && owner.data ? owner.data.color : "#ff8c2b",
      accentColor:
        owner && owner.characterMeta && owner.characterMeta.accentColor
          ? owner.characterMeta.accentColor
          : "#ffe047"
    };
  }

  // ------------------------------------------------------------------ desenho

  function drawEnergy(ctx, p, height) {
    const pack = p.owner && p.owner.assets ? p.owner.assets.animations : null;
    const frames = pack && Array.isArray(pack.projectile) ? pack.projectile : null;
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    const dir = (p.vx || p.dir) < 0 ? -1 : 1;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Rastro sutil em pixel-art atrás do projétil
    ctx.fillStyle = p.accentColor;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(px - dir * 18 - 4, py - 4, 8, 8);
    ctx.globalAlpha = 0.3;
    ctx.fillRect(px - dir * 28 - 3, py - 2, 6, 4);
    ctx.globalAlpha = 1.0;

    if (frames && frames.length > 0) {
      const img = frames[Math.floor(p.age * 10) % frames.length];
      const s = height / Math.max(1, img.naturalHeight || img.height);
      const w = Math.round((img.naturalWidth || img.width) * s);
      ctx.translate(px, py);
      if (dir < 0) {
        ctx.scale(-1, 1);
      }
      if (p.type === "boomerang") {
        ctx.rotate(p.age * 14);
      }
      ctx.drawImage(img, Math.round(-w * 0.5), Math.round(-height * 0.5), w, Math.round(height));
    } else {
      ctx.fillStyle = "#141013";
      ctx.fillRect(px - 16, py - 10, 32, 20);
      ctx.fillStyle = p.color;
      ctx.fillRect(px - 14, py - 8, 28, 16);
      ctx.fillStyle = p.accentColor;
      ctx.fillRect(px - 8, py - 4, 16, 8);
    }
    ctx.restore();
  }

  /** Raízes/estacas que sobem do chão, na cor do lutador. */
  function drawPillar(ctx, p, floorY) {
    const warn = p.age < p.delay;
    const x = Math.round(p.x);
    ctx.save();
    if (warn) {
      if (Math.floor(p.age * 24) % 2 === 0) {
        ctx.fillStyle = p.accentColor;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x - 18, floorY - 1, 36, 3);
        ctx.fillRect(x - 10, floorY - 4, 20, 3);
      }
      ctx.restore();
      return;
    }
    const t = p.age - p.delay;
    const life = p.maxLife - p.delay;
    const grow = Math.min(1, t / 0.07) * (t > life - 0.14 ? Math.max(0, (life - t) / 0.14) : 1);
    const spikes = [
      [-16, 0.55, 9],
      [-7, 0.85, 11],
      [3, 1.0, 13],
      [13, 0.7, 10]
    ];
    for (let i = 0; i < spikes.length; i++) {
      const h = Math.round((p.h * spikes[i][1] * grow) / 2) * 2;
      const w = spikes[i][2];
      const sx = x + spikes[i][0];
      for (let y = 0; y < h; y += 2) {
        const k = 1 - y / h;
        const half = Math.max(1, Math.round((w * 0.5 * Math.pow(k, 0.7)) / 1));
        const sway = Math.round(Math.sin(y * 0.12 + i * 2 + p.age * 9) * 2.4 * (1 - k));
        ctx.fillStyle = "#141013";
        ctx.fillRect(sx - half - 1 + sway, floorY - y - 2, half * 2 + 2, 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - half + sway, floorY - y - 2, half * 2, 2);
        ctx.fillStyle = p.accentColor;
        ctx.fillRect(sx - half + sway, floorY - y - 2, Math.max(1, half - 1), 2);
      }
    }
    ctx.restore();
  }

  /** Ponto de parada vermelho, igual ao da IDE. */
  function drawTrap(ctx, p, floorY) {
    const armed = p.age >= p.delay;
    const x = Math.round(p.x);
    const pulse = armed ? (Math.floor(p.age * 5) % 2 === 0 ? 1 : 0) : 0;
    const fading = p.maxLife - p.age < 1 && Math.floor(p.age * 14) % 2 === 0;
    if (fading) {
      return;
    }
    ctx.save();
    ctx.fillStyle = "#141013";
    ctx.fillRect(x - 13, floorY - 5, 26, 9);
    ctx.fillRect(x - 10, floorY - 7, 20, 13);
    ctx.fillStyle = armed ? "#c8191e" : "#6b1b1e";
    ctx.fillRect(x - 11, floorY - 4, 22, 7);
    ctx.fillRect(x - 8, floorY - 6, 16, 11);
    ctx.fillStyle = armed ? "#ff6b6b" : "#9a3a3e";
    ctx.fillRect(x - 7, floorY - 5, 8, 2);
    if (pulse) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#ff3b3b";
      ctx.fillRect(x - 17, floorY - 2, 34, 3);
    }
    ctx.restore();
  }

  function draw(ctx, p, floorY) {
    switch (p.type) {
      case "pillar":
      case "quake":
        drawPillar(ctx, p, floorY);
        break;
      case "trap":
        drawTrap(ctx, p, floorY);
        break;
      case "rain":
        MK.Sprites.draw(ctx, "macaxera", p.x, p.y + p.h * 0.5, { rot: Math.sin(p.age * 9) * 0.35 });
        break;
      case "meteor":
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        {
          const r = Math.max(10, Math.min(44, 44 * (1 - (floorY - p.y) / 420)));
          ctx.fillRect(Math.round(p.x - r), floorY, Math.round(r * 2), 4);
        }
        ctx.restore();
        MK.Sprites.draw(ctx, "macaxera", p.x, p.y + p.h * 0.5, { scale: 3, rot: 0.12 });
        break;
      case "giant":
        if (p.owner && p.owner.characterId === "james") {
          MK.Sprites.draw(ctx, "salada", p.x, p.y + 43, { rot: p.age * 5 * p.dir });
        } else {
          drawEnergy(ctx, p, 96);
        }
        break;
      case "fan":
        drawEnergy(ctx, p, 34);
        break;
      default:
        drawEnergy(ctx, p, 44);
        break;
    }
  }

  MK.Projectiles = Object.freeze({
    TYPES: TYPES,
    spawn: spawn,
    update: update,
    rectOf: rectOf,
    isLive: isLive,
    pack: pack,
    unpack: unpack,
    draw: draw
  });
})((window.MortalKode = window.MortalKode || {}));
