(function (MK) {
  "use strict";

  /**
   * Tudo que se mexe no cenário: nuvens, pássaros, folhas, bichos, torcida,
   * chuva, luzes e hora do dia. É só enfeite: não interfere na luta.
   */
  const STAGES = Object.freeze({
    estacionamento: {
      outdoor: true, ground: 264, crowd: [172, 572], lamps: [], windows: [[181, 218, 22, 7], [214, 218, 24, 7], [247, 217, 31, 13], [295, 217, 32, 14], [335, 216, 36, 15], [433, 216, 41, 16], [481, 216, 30, 16], [541, 218, 23, 7]], critters: true
    },
    estacionamento02: {
      outdoor: true, ground: 270, crowd: [212, 470], lamps: [[96, 52], [122, 52], [526, 84]], windows: [[2, 158, 10, 12], [19, 158, 9, 12], [36, 156, 10, 12], [87, 151, 11, 13], [105, 150, 11, 13], [123, 150, 12, 12], [142, 148, 12, 13]], critters: true
    },
    biblioteca: { outdoor: false, ground: 258, crowd: [208, 446], lamps: [[236, 36], [494, 36], [285, 88], [448, 88]], dust: true, critters: false },
    igreja: {
      outdoor: true, ground: 262, crowd: [232, 456], lamps: [[122, 128], [142, 128]], windows: [[334, 148, 7, 7], [315, 196, 5, 5], [335, 196, 5, 5], [357, 196, 5, 5], [398, 202, 5, 5], [333, 171, 9, 4], [332, 213, 11, 4], [354, 213, 11, 4]], bell: [337, 152], critters: true
    },
    servidores: { outdoor: false, ground: 258, crowd: [], leds: true, critters: false }
  });

  const LED_COLORS = Object.freeze(["#46ff82", "#5affa0", "#5ac8ff", "#ffc846", "#ff505a", "#be6eff"]);
  const LEDS = [[156,174,3,1],[634,274,5,2],[485,181,4,1],[574,281,4,2],[91,283,3,1],[502,103,2,1],[547,198,4,1],[75,142,2,2],[153,209,3,1],[149,99,0,1],[535,261,4,1],[571,218,3,2],[494,190,2,1],[457,235,3,1],[78,103,0,2],[561,186,4,2],[569,146,0,2],[109,143,4,1],[146,197,0,1],[577,110,4,2],[157,194,0,1],[143,224,3,1],[149,168,2,1],[532,230,4,1],[181,120,2,1],[501,265,3,1],[477,199,0,1],[136,207,5,1],[566,146,3,2],[61,220,5,2],[176,189,0,1],[104,120,5,1],[504,170,4,1],[463,195,3,1],[15,220,2,2],[161,102,4,1],[497,256,3,1],[489,120,2,1],[490,214,0,1],[542,197,5,1],[563,156,3,2],[98,261,3,1],[556,133,4,2],[563,226,3,2],[182,179,0,1],[181,193,3,1],[493,215,0,1],[460,203,4,1],[182,154,2,1],[493,105,4,1],[148,197,5,1],[575,261,2,2],[142,144,0,1],[453,146,0,1],[567,243,5,2],[186,129,0,1],[139,236,3,1],[178,203,5,1],[463,171,5,1],[183,232,0,1],[154,175,5,1],[546,184,3,1],[93,170,0,1],[485,107,0,1],[84,190,2,2],[477,180,0,1],[111,198,0,1],[66,312,3,2],[92,189,4,1],[112,240,4,1],[536,94,5,1],[12,347,2,2],[146,123,4,1],[8,235,0,2],[154,93,0,1],[182,168,3,1],[480,102,5,1],[462,119,4,1],[457,120,0,1],[495,159,4,1],[495,119,3,1],[184,218,5,1],[456,120,0,1],[135,257,5,1],[538,245,5,1],[99,143,3,1],[555,271,0,1],[90,119,0,1],[157,174,4,1],[581,221,5,2]];

  const TIMES = Object.freeze({
    day: { label: "", tint: null },
    sunset: { label: "FIM DE TARDE", tint: "rgba(255, 140, 66, 0.34)", mode: "multiply", glow: "rgba(255, 120, 40, 0.16)" },
    night: { label: "NOITE", tint: "rgb(74, 84, 158)", mode: "multiply", lamps: true }
  });

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }

  function pickEnvironment(stageId, now) {
    const cfg = STAGES[stageId];
    if (!cfg || !cfg.outdoor) {
      return { time: "day", weather: "clear" };
    }
    const r = Math.random();
    const time = r < 0.46 ? "day" : r < 0.72 ? "sunset" : "night";
    const d = now || new Date();
    // Neve em Floriano: só mesmo na véspera e no dia de Natal
    if (d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25)) {
      return { time: time, weather: "snow" };
    }
    return { time: time, weather: Math.random() < 0.18 ? "rain" : "clear" };
  }

  /** Enfeite da época: bandeirinhas em junho, pisca-pisca em dezembro. */
  function season(now) {
    const m = (now || new Date()).getMonth();
    return m === 5 ? "junina" : m === 11 ? "natal" : null;
  }

  const CROWD_HEIGHT = 46;

  /** Versão pequena e escurecida do sprite, feita uma vez só (barata de desenhar). */
  function shrinkForCrowd(img) {
    const c = document.createElement("canvas");
    c.height = CROWD_HEIGHT;
    c.width = Math.max(1, Math.round((CROWD_HEIGHT * img.naturalWidth) / img.naturalHeight));
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-atop";
    x.fillStyle = "rgba(30, 24, 52, 0.26)";
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  class StageLife {
    constructor() {
      this.stageId = null;
      this.cfg = STAGES.estacionamento;
      this.env = { time: "day", weather: "clear" };
      this.season = season();
      this.clock = 0;
      this.crowd = [];
      this._reset();
    }

    _reset() {
      this.birds = [];
      this.pigeons = [];
      this.leaves = [];
      this.drops = [];
      this.critter = null;
      this.cheer = 0;
      this.hearts = [];
      this._birdTimer = rnd(1, 4);
      this._critterTimer = rnd(9, 22);
      this._ring = 0;
      this._flicker = 0;
    }

    setStage(stageId, env) {
      this.stageId = stageId;
      this.cfg = STAGES[stageId] || { outdoor: false, ground: 262, crowd: [], lamps: [], critters: false };
      this.env = env || { time: "day", weather: "clear" };
      this.season = season();
      this.clock = 0;
      this._reset();
      if (this.cfg.outdoor && this.env.weather !== "rain") {
        const n = stageId === "igreja" ? 6 : 3;
        for (let i = 0; i < n; i++) {
          this.pigeons.push({ x: rnd(180, 470), y: this.cfg.ground + rnd(-6, 4), dir: Math.random() < 0.5 ? 1 : -1, fly: 0, t: rnd(0, 9) });
        }
      }
      MK.Sprites.preload(["pombo1", "pombo2", "pombo3"]);
    }

    /** Personagens que não estão lutando assistem do fundo. */
    setCrowd(entries) {
      this.crowd = [];
      const spots = this.cfg.crowd || [];
      const self = this;
      entries.slice(0, spots.length).forEach(function (entry, i) {
        const person = { x: spots[i], assets: null, dir: spots[i] < 320 ? 1 : -1, phase: Math.random() * 9 };
        self.crowd.push(person);
        const light = { idle: entry.animations.idle, victory: entry.animations.victory };
        Promise.all([
          MK.CharacterLoader.loadAnimationFrames(light.idle),
          MK.CharacterLoader.loadAnimationFrames(light.victory)
        ]).then(function (packs) {
          if (packs[0].frames.length && packs[1].frames.length) {
            person.assets = {
              idle: packs[0].frames.map(shrinkForCrowd),
              victory: packs[1].frames.map(shrinkForCrowd)
            };
          }
        });
      });
    }

    /** Golpe forte: assusta os pombos e balança a torcida. */
    onHeavy(power) {
      const p = power || 1;
      if (p >= 2) {
        this.cheer = Math.max(this.cheer, 1.4);
      }
      this.pigeons.forEach(function (b) {
        if (!b.fly && Math.random() < 0.3 * p) {
          b.fly = 0.01;
          b.vx = rnd(60, 130) * (Math.random() < 0.5 ? -1 : 1);
        }
      });
      if (this.cfg.dust) {
        this._flicker = 0.35;
      }
    }

    ringBell() {
      this._ring = this.cfg.bell ? 2.4 : 0;
      return Boolean(this.cfg.bell);
    }

    celebrate() {
      this.cheer = 4;
    }

    /** Solta um bicho atravessando o fundo. */
    sendCritter(type) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.critter = {
        type: type || (Math.random() < 0.72 ? "caramelo" : "bode"),
        x: dir > 0 ? -40 : 680, dir: dir, wait: 0, t: 0, petted: false, stopAt: rnd(200, 440), stopped: false
      };
    }

    /** Agachar perto do caramelo faz carinho nele. Devolve true na hora do carinho. */
    tryPet(fighter) {
      const c = this.critter;
      if (!c || c.type !== "caramelo" || c.petted || Math.abs(c.x - fighter.x) > 46) {
        return false;
      }
      c.petted = true;
      c.stopped = true;
      c.wait = 2.2;
      for (let i = 0; i < 7; i++) {
        this.hearts.push({ x: c.x + rnd(-16, 16), y: this.cfg.ground + 6 - rnd(16, 34), t: -i * 0.12 });
      }
      return true;
    }

    update(dt) {
      this.clock += dt;
      this.cheer = Math.max(0, this.cheer - dt);
      this._ring = Math.max(0, this._ring - dt);
      this._flicker = Math.max(0, this._flicker - dt);

      if (this.cfg.outdoor) {
        this._birdTimer -= dt;
        if (this._birdTimer <= 0 && this.env.time !== "night" && this.env.weather === "clear") {
          this._birdTimer = rnd(5, 12);
          const dir = Math.random() < 0.5 ? 1 : -1;
          const y = rnd(66, 120);
          for (let i = 0; i < 1 + Math.floor(Math.random() * 4); i++) {
            this.birds.push({ x: (dir > 0 ? -10 : 650) - dir * i * 14, y: y + (i % 2) * 7, dir: dir, s: rnd(34, 46) });
          }
        }
        if (this.leaves.length < 7 && Math.random() < dt * 0.7) {
          this.leaves.push({ x: rnd(0, 660), y: rnd(150, 200), vx: rnd(-24, -8), vy: rnd(12, 22), t: rnd(0, 6), c: Math.random() < 0.5 ? "#4fae34" : "#d9a441" });
        }
      }
      this._move(this.birds, dt, function (b) {
        b.x += b.dir * b.s * dt;
        return b.x > -80 && b.x < 720;
      });
      const ground = this.cfg.ground;
      this._move(this.leaves, dt, function (l) {
        l.t += dt;
        l.x += (l.vx + Math.sin(l.t * 2.4) * 18) * dt;
        l.y += l.vy * dt;
        return l.y < ground + 60 && l.x > -20;
      });
      this._move(this.pigeons, dt, function (b) {
        b.t += dt;
        if (b.fly) {
          b.fly += dt;
          b.x += b.vx * dt;
          b.y -= (70 + b.fly * 60) * dt;
          return b.y > -20;
        }
        if (Math.sin(b.t * 0.9) > 0.94) {
          b.x += b.dir * 9 * dt;
        }
        return true;
      });
      this._move(this.hearts, dt, function (h) {
        h.t += dt;
        return h.t < 1.3;
      });
      this._updateCritter(dt);
      this._updateWeather(dt);
    }

    _move(list, dt, fn) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (!fn(list[i])) {
          list.splice(i, 1);
        }
      }
    }

    _updateCritter(dt) {
      if (!this.cfg.critters) {
        return;
      }
      if (!this.critter) {
        this._critterTimer -= dt;
        if (this._critterTimer <= 0) {
          this._critterTimer = rnd(24, 46);
          this.sendCritter();
        }
        return;
      }
      const c = this.critter;
      c.t += dt;
      if (c.wait > 0) {
        c.wait -= dt;
        return;
      }
      c.x += c.dir * (c.type === "bode" ? 74 : 46) * dt;
      if (!c.stopped && c.type === "caramelo" && (c.x - c.stopAt) * c.dir > 0) {
        c.stopped = true;
        c.wait = 3.4;
      }
      if (c.x < -60 || c.x > 700) {
        this.critter = null;
      }
    }

    _updateWeather(dt) {
      if (this.env.weather === "clear") {
        return;
      }
      const snow = this.env.weather === "snow";
      const max = snow ? 80 : 110;
      while (this.drops.length < max) {
        this.drops.push({ x: rnd(-40, 700), y: this.clock < 0.5 ? rnd(-20, 360) : rnd(-60, -5), s: snow ? rnd(24, 52) : rnd(420, 560), f: rnd(210, 345), t: rnd(0, 6) });
      }
      this._move(this.drops, dt, function (d) {
        d.t += dt;
        d.y += d.s * dt;
        d.x += snow ? Math.sin(d.t * 1.6) * 12 * dt : -d.s * 0.22 * dt;
        return d.y < d.f;
      });
    }

    // ---------------------------------------------------------------- desenho

    /** Atrás dos lutadores. */
    drawBack(ctx) {
      const c = this.cfg;
      const clock = this.clock;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const up = Math.floor(clock * 7 + i) % 2;
        ctx.fillStyle = "#1b2140";
        ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y), 2, 2);
        ctx.fillRect(Math.round(b.x) - 4, Math.round(b.y) + (up ? -2 : 1), 3, 1);
        ctx.fillRect(Math.round(b.x) + 1, Math.round(b.y) + (up ? -2 : 1), 3, 1);
      }

      if (c.leds) {
        for (let i = 0; i < LEDS.length; i++) {
          const l = LEDS[i];
          if (Math.sin(clock * (1.5 + (i % 7) * 0.9) + i * 1.7) > -0.1) {
            ctx.fillStyle = LED_COLORS[l[2]];
            ctx.fillRect(l[0], l[1], l[3], l[3]);
          }
        }
        // Linha de erro correndo no telão
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = "#7ef9ff";
        ctx.fillRect(280, 160 + (Math.floor(clock * 9) % 14), 80, 1);
        ctx.globalAlpha = 1;
      }

      this._drawSeason(ctx, clock);
      this._drawCrowd(ctx, clock);

      for (let i = 0; i < this.pigeons.length; i++) {
        const b = this.pigeons[i];
        const frame = b.fly ? (Math.floor(clock * 14 + i) % 2 ? "pombo2" : "pombo3") : "pombo1";
        const peck = !b.fly && Math.sin(b.t * 2.1) > 0.8 ? 1 : 0;
        MK.Sprites.draw(ctx, frame, b.x, b.y + peck, { flip: b.fly ? b.vx < 0 : b.dir < 0 });
      }

      const a = this.critter;
      if (a) {
        const walking = a.wait <= 0;
        const n = walking ? (Math.floor(a.t * 8) % 4) + 1 : 1;
        MK.Sprites.draw(ctx, a.type + n, a.x, c.ground + 6 + (walking ? 0 : Math.round(Math.sin(clock * 9))), { flip: a.dir < 0 });
      }
      for (let i = 0; i < this.hearts.length; i++) {
        const h = this.hearts[i];
        if (h.t > 0) {
          MK.StageLife.drawHeart(ctx, h.x + Math.sin(h.t * 5) * 3, h.y - h.t * 26, 1 - h.t / 1.3);
        }
      }

      if (this._ring > 0 && c.bell) {
        ctx.globalAlpha = Math.min(1, this._ring);
        ctx.fillStyle = "#ffe89a";
        const r = Math.round((2.4 - this._ring) * 34) % 40;
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          ctx.fillRect(Math.round(c.bell[0] + Math.cos(ang) * (8 + r)), Math.round(c.bell[1] + Math.sin(ang) * (8 + r)), 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    _drawCrowd(ctx, clock) {
      for (let i = 0; i < this.crowd.length; i++) {
        const p = this.crowd[i];
        if (!p.assets) {
          continue;
        }
        const list = this.cheer > 0 ? p.assets.victory : p.assets.idle;
        const img = list[Math.floor((clock + p.phase) * (this.cheer > 0 ? 6 : 5)) % list.length];
        const hop = this.cheer > 0 ? -Math.abs(Math.round(Math.sin(clock * 10 + i) * 4)) : 0;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(Math.round(p.x - 10), this.cfg.ground - 1, 20, 2);
        ctx.translate(Math.round(p.x), this.cfg.ground + 1 + hop);
        if (p.dir < 0) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, Math.round(-img.width / 2), -img.height);
        ctx.restore();
      }
    }

    _drawSeason(ctx, clock) {
      if (!this.season || !this.cfg.outdoor) {
        return;
      }
      const flags = ["#e5302f", "#ffd166", "#2f9e41", "#3a78c9", "#ff8ac0"];
      for (let row = 0; row < 2; row++) {
        const y0 = 84 + row * 15;
        for (let x = 0; x <= 640; x += 8) {
          const k = ((x + row * 60) % 160) / 160;
          const y = Math.round(y0 + Math.sin(k * Math.PI) * 13 + Math.sin(clock * 1.6 + x * 0.02) * 1.5);
          ctx.fillStyle = "#2b2233";
          ctx.fillRect(x, y, 8, 1);
          const idx = Math.floor(x / 16 + row * 2) % flags.length;
          if (x % 16 !== 0) {
            continue;
          }
          if (this.season === "junina") {
            ctx.fillStyle = flags[idx];
            ctx.fillRect(x - 4, y + 1, 9, 6);
            ctx.fillRect(x - 4, y + 7, 3, 3);
            ctx.fillRect(x + 2, y + 7, 3, 3);
          } else {
            const on = (Math.floor(clock * 2.4) + Math.floor(x / 16)) % 2 === 0;
            ctx.fillStyle = "#1c2a1f";
            ctx.fillRect(x - 1, y, 3, 2);
            ctx.globalAlpha = on ? 1 : 0.35;
            ctx.fillStyle = flags[idx];
            ctx.fillRect(x - 2, y + 2, 5, 5);
            if (on) {
              ctx.globalAlpha = 0.25;
              ctx.fillRect(x - 5, y - 1, 11, 11);
            }
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    /** Sobre a cena: hora do dia, luzes, folhas, chuva. */
    drawFront(ctx) {
      const w = 640;
      const h = 360;
      const clock = this.clock;
      const time = TIMES[this.env.time] || TIMES.day;
      ctx.save();
      for (let i = 0; i < this.leaves.length; i++) {
        const l = this.leaves[i];
        ctx.fillStyle = l.c;
        const flat = Math.sin(l.t * 6) > 0;
        ctx.fillRect(Math.round(l.x), Math.round(l.y), flat ? 4 : 2, flat ? 2 : 3);
      }

      if (time.glow) {
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = time.glow;
        ctx.fillRect(-20, -20, w + 40, h + 40);
        ctx.globalCompositeOperation = "source-over";
      }
      if (this.env.weather === "rain") {
        ctx.fillStyle = "rgba(20, 28, 58, 0.24)";
        ctx.fillRect(-20, -20, w + 40, h + 40);
        ctx.fillStyle = "rgba(190, 216, 255, 0.62)";
        for (let i = 0; i < this.drops.length; i++) {
          const d = this.drops[i];
          ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 7);
          if (d.f - d.y < 14) {
            ctx.fillRect(Math.round(d.x) - 2, Math.round(d.f), 5, 1);
          }
        }
      } else if (this.env.weather === "snow") {
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < this.drops.length; i++) {
          const s = i % 3 === 0 ? 3 : 2;
          ctx.fillRect(Math.round(this.drops[i].x), Math.round(this.drops[i].y), s, s);
        }
      }
      if (this.cfg.dust) {
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        for (let i = 0; i < 22; i++) {
          const x = (i * 71 + clock * (4 + (i % 5))) % 660;
          const y = 90 + ((i * 47 + Math.sin(clock * 0.5 + i) * 14) % 190);
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
        if (this._flicker > 0 && Math.floor(clock * 26) % 2 === 0) {
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(-20, -20, w + 40, h + 40);
        }
      }
      ctx.restore();
    }

    /** Tinta da hora do dia, aplicada só no cenário (os lutadores continuam nítidos). */
    drawTint(ctx) {
      const time = TIMES[this.env.time] || TIMES.day;
      if (!time.tint) {
        return;
      }
      ctx.save();
      ctx.globalCompositeOperation = time.mode;
      ctx.fillStyle = time.tint;
      ctx.fillRect(-20, -20, 680, 400);
      if (time.lamps) {
        ctx.globalCompositeOperation = "lighter";
        const lamps = this.cfg.lamps || [];
        for (let i = 0; i < lamps.length; i++) {
          const g = ctx.createRadialGradient(lamps[i][0], lamps[i][1], 2, lamps[i][0], lamps[i][1], 96);
          g.addColorStop(0, "rgba(255, 226, 150, 0.85)");
          g.addColorStop(0.12, "rgba(255, 206, 110, 0.4)");
          g.addColorStop(1, "rgba(255, 180, 80, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(lamps[i][0] - 96, lamps[i][1] - 96, 192, 192);
        }
        ctx.fillStyle = "rgba(255, 196, 96, 0.55)";
        (this.cfg.windows || []).forEach(function (p) {
          ctx.fillRect(p[0], p[1], p[2], p[3]);
        });
        // Estrelas
        ctx.fillStyle = "rgba(220, 230, 255, 0.8)";
        for (let i = 0; i < 34; i++) {
          if (Math.sin(this.clock * 1.3 + i * 2.1) > -0.5) {
            ctx.fillRect((i * 97) % 640, 4 + ((i * 53) % 70), 1, 1);
          }
        }
      }
      ctx.restore();
    }
  }

  StageLife.drawHeart = function (ctx, x, y, alpha, scale) {
    const rows = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
    const s = scale || 1;
    ctx.save();
    ctx.globalAlpha *= Math.max(0, alpha);
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < 7; c++) {
        if (rows[r][c] === "1") {
          ctx.fillStyle = r === 1 && c === 1 ? "#ffd0dc" : "#ff4d6d";
          ctx.fillRect(Math.round(x + (c - 3.5) * s), Math.round(y + r * s), Math.ceil(s), Math.ceil(s));
        }
      }
    }
    ctx.restore();
  };
  StageLife.pickEnvironment = pickEnvironment;
  StageLife.TIMES = TIMES;
  MK.StageLife = StageLife;
})((window.MortalKode = window.MortalKode || {}));
