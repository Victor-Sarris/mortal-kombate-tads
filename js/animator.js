(function (MK) {
  "use strict";

  const TARGET_HEIGHT = 128.0;
  const DEG = Math.PI / 180;

  /**
   * Cada golpe é dividido em preparação (s), acerto (a) e recuperação (r).
   * Quadros: "punch:x" = braço mais esticado, "z" = último quadro, "x-1" = o
   * anterior ao esticado. rot, dx e dy trazem 4 valores: início, fim da
   * preparação, fim do acerto e fim da recuperação (graus / pixels).
   */
  const ATTACKS = Object.freeze({
    punch: { s: "punch:0 punch:x-1", a: "punch:x", r: "punch:x punch:z", dx: [0, 2, 5, 0] },
    kick: { s: "kick:0 kick:x-1", a: "kick:x", r: "kick:x+1 kick:z" },
    special: { s: "special:0 special:1 special:z-1", a: "special:z", r: "special:z punch:z", dx: [0, -3, 4, 0] },
    sweep: { s: "crouch:z sweep:0", a: "sweep:1", r: "sweep:2 crouch:z" },
    air_punch: { s: "jump:2", a: "hook:1", r: "hook:1 jump:z", rot: [0, 6, 16, 6] },
    air_kick: { s: "kick:x-1", a: "lowkick:1", r: "lowkick:1 jump:z", rot: [0, -4, -10, 0] },
    uppercut: { s: "crouch:z uppercut:0", a: "uppercut:1 uppercut:2", r: "uppercut:2 uppercut:2 idle:0", dy: [0, 4, -12, 0], dx: [0, 2, 6, 0] },
    throw: { s: "taunt:0 punch:x", a: "punch:x hook:0", r: "hook:0 hook:1 idle:0", rot: [0, 6, -10, 0] },
    hook: { s: "hook:0 hook:0", a: "hook:1", r: "hook:1 punch:z", rot: [-5, -8, 9, 0], dx: [0, 2, 7, 0] },
    lowkick: { s: "kick:x-1 lowkick:0", a: "lowkick:1", r: "lowkick:0 kick:z" },
    axe: { s: "kick:x-1 axe:0", a: "axe:0 kick:x lowkick:1", r: "lowkick:1 kick:z", rot: [0, -7, 7, 0], dx: [0, 0, 6, 0] },
    // --- golpes exclusivos
    rush: { s: "crouch:0 walk:0", a: "punch:x hook:0 punch:x hook:1", r: "hook:1 punch:z", rot: [6, 12, 10, 0], loop: 0.075, trail: true },
    rising: { s: "crouch:z crouch:z", a: "uppercut:1 uppercut:2 uppercut:2", r: "jump:2 jump:z", rot: [8, 10, -12, 0], trail: true },
    teleport: { s: "crouch:0 crouch:z", a: "axe:1", r: "lowkick:1 kick:z", fade: true },
    counter: { s: "block:1", a: "block:z", r: "block:0 idle:0", shield: true },
    pounce: { s: "crouch:z crouch:z", a: "jump:1 jump:2 lowkick:1 lowkick:1", r: "crouch:z idle:0", rot: [6, 10, 14, 0], trail: true },
    stomp: { s: "axe:0 axe:0 kick:x-1", a: "crouch:z", r: "crouch:z crouch:z idle:0", dy: [0, -7, 0, 0] },
    slide: { s: "crouch:z sweep:0", a: "sweep:1", r: "sweep:2 crouch:z", rot: [0, -5, -5, 0], trail: true },
    plant: { s: "crouch:z crouch:z", a: "crouch:z", r: "crouch:z idle:0", rot: [0, 9, 9, 0] },
    spinkick: { s: "crouch:z kick:x-1", a: "kick:x lowkick:0", r: "lowkick:0 jump:z", spin: 0.07, trail: true },
    throwarc: { s: "hook:0 hook:0", a: "hook:1", r: "hook:1 punch:z", rot: [-8, -12, 12, 0] },
    grabrun: { s: "walk:0 walk:1", a: "taunt:0 punch:x", r: "hook:0 hook:1 idle:0", rot: [6, 14, 12, 0], trail: true },
    raise: { s: "crouch:z taunt:1", a: "victory:up", r: "victory:up victory:up idle:0", dy: [0, 0, -4, 0] },
    charge: { s: "crouch:0 crouch:0", a: "block:z", r: "block:0 idle:0", rot: [8, 24, 24, 0], dx: [0, -4, 8, 0], trail: true },
    eat: { s: "crouch:z crouch:z", a: "crouch:z", r: "crouch:0 idle:0", nod: true },
    barrage: {
      s: "crouch:0 punch:x-1",
      a: "punch:x hook:0 kick:x hook:1 axe:0 punch:x lowkick:1 hook:0 kick:x uppercut:2",
      r: "uppercut:2 idle:0", rot: [4, 8, 2, 0], loop: 0.085, trail: true
    },
    beam: { s: "special:0 special:z-1", a: "special:z", r: "special:z punch:z", rot: [0, -4, -4, 0], shake: true },
    cross: { s: "crouch:z crouch:z", a: "walk:1", r: "crouch:z idle:0", rot: [10, 18, 18, 0], trail: true }
  });

  const FALLBACK = Object.freeze({
    sweep: "kick", lowkick: "kick", axe: "kick", uppercut: "punch", hook: "punch", taunt: "victory"
  });

  const analyzed = new WeakMap();

  /**
   * Descobre, uma vez por personagem, qual quadro tem o braço/perna mais
   * esticado e em qual comemoração os braços estão mais altos.
   */
  function analyze(assets) {
    if (analyzed.has(assets)) {
      return analyzed.get(assets);
    }
    const anims = assets.animations || {};
    const info = { punch: 4, kick: 2, up: 1, refH: 384 };
    const first = anims.idle && anims.idle[0];
    if (first) {
      info.refH = first.naturalHeight || first.height || 384;
    }
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const measure = function (img, mode) {
        const w = Math.max(1, Math.round((img.naturalWidth || img.width) / 6));
        const h = Math.max(1, Math.round((img.naturalHeight || img.height) / 6));
        canvas.width = w;
        canvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const d = ctx.getImageData(0, 0, w, h).data;
        let right = 0;
        let top = h;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 90) {
              right = Math.max(right, x);
              top = Math.min(top, y);
            }
          }
        }
        return mode === "right" ? right - w / 2 : -top;
      };
      const best = function (list, mode, fallback) {
        let idx = fallback;
        let value = -Infinity;
        (list || []).forEach(function (img, i) {
          const v = measure(img, mode);
          if (v > value + 0.5) {
            value = v;
            idx = i;
          }
        });
        return idx;
      };
      info.punch = best(anims.punch, "right", info.punch);
      info.kick = best(anims.kick, "right", info.kick);
      info.up = best(anims.victory, "up", info.up);
    } catch (_err) {
      // Canvas bloqueado (file://): ficam os quadros padrão
    }
    analyzed.set(assets, info);
    return info;
  }

  /** Resolve um quadro como "punch:x-1" para a imagem. */
  function frameOf(assets, token) {
    const anims = assets.animations || {};
    const parts = token.split(":");
    let key = parts[0];
    let ref = parts[1] || "0";
    let list = anims[key];
    if (!list || list.length === 0) {
      key = FALLBACK[key] || "idle";
      list = anims[key];
      ref = key === "victory" ? "up" : key === "idle" ? "0" : "x";
    }
    if (!list || list.length === 0) {
      return assets.preview || assets.portrait || null;
    }
    const info = analyze(assets);
    let idx;
    if (ref === "up") {
      idx = info.up;
    } else if (ref[0] === "z") {
      idx = list.length - 1 + (parseInt(ref.slice(1), 10) || 0);
    } else if (ref[0] === "x") {
      idx = (key === "punch" ? info.punch : key === "kick" ? info.kick : list.length - 1) + (parseInt(ref.slice(1), 10) || 0);
    } else {
      idx = parseInt(ref, 10) || 0;
    }
    return list[Math.max(0, Math.min(list.length - 1, idx))];
  }

  function lerp4(arr, seg, t) {
    if (!arr) {
      return 0;
    }
    return arr[seg] + (arr[seg + 1] - arr[seg]) * t;
  }

  function animNameFor(fighter) {
    const kind = fighter.attackKind;
    if (ATTACKS[kind]) {
      return kind;
    }
    const spec = fighter.attackSpec || MK.Combat.buildAttackSpec(kind, fighter.data);
    return spec && ATTACKS[spec.anim] ? spec.anim : "punch";
  }

  function attackPose(fighter, clock) {
    const name = animNameFor(fighter);
    const def = ATTACKS[name];
    const t = fighter.stateTime;
    const s = Math.max(0.001, fighter.attackStartup);
    const a = Math.max(0.001, fighter.attackActive);
    const r = Math.max(0.001, fighter.attackRecovery);
    let seg = 0;
    let k = t / s;
    let list = def.s;
    let segTime = t;
    if (t >= s + a) {
      seg = 2;
      k = (t - s - a) / r;
      list = def.r;
      segTime = t - s - a;
    } else if (t >= s) {
      seg = 1;
      k = (t - s) / a;
      list = def.a;
      segTime = t - s;
    }
    k = Math.max(0, Math.min(0.999, k));
    const tokens = list.split(" ");
    const idx =
      seg === 1 && def.loop
        ? Math.floor(segTime / def.loop) % tokens.length
        : Math.floor(k * tokens.length);
    const pose = {
      img: frameOf(fighter.assets, tokens[idx]),
      rot: lerp4(def.rot, seg, k),
      dx: lerp4(def.dx, seg, k),
      dy: lerp4(def.dy, seg, k),
      alpha: 1,
      flip: false,
      trail: Boolean(def.trail) && seg === 1,
      shield: Boolean(def.shield) && seg === 1
    };
    if (def.spin && seg === 1) {
      pose.flip = Math.floor(segTime / def.spin) % 2 === 1;
    }
    if (def.fade) {
      pose.alpha = seg === 0 ? Math.abs(k - 0.55) * 1.6 : 1;
    }
    if (def.nod && seg === 0) {
      pose.rot = 4 + Math.sin(t * 22) * 3;
    }
    if (def.shake && seg === 1) {
      pose.dx += Math.sin(clock * 90) * 1.5;
    }
    return pose;
  }

  function still(assets, token, over) {
    return Object.assign(
      { img: frameOf(assets, token), rot: 0, dx: 0, dy: 0, alpha: 1, flip: false, trail: false, shield: false },
      over || {}
    );
  }

  function looped(assets, key, fps, time) {
    const list = assets.animations[key] || [];
    const n = Math.max(1, list.length);
    return still(assets, key + ":" + (Math.floor(time * fps) % n));
  }

  function once(assets, key, fps, time) {
    const n = (assets.animations[key] || []).length;
    return still(assets, key + ":" + Math.min(Math.max(0, n - 1), Math.floor(time * fps)));
  }

  /** Voando por causa de um golpe: o corpo tomba conforme sobe e desce. */
  function tumble(fighter) {
    const vy = fighter.velocity ? fighter.velocity.y : 0;
    const k = Math.max(-1, Math.min(1, vy / 420));
    return still(fighter.assets, "hurt:3", { rot: -(46 + k * 34), dy: -6 });
  }

  function resolve(fighter, clock, victoryTime) {
    const S = MK.FighterState;
    const as = fighter.assets;
    const t = fighter.stateTime;

    if (fighter.cinePose) {
      const c = fighter.cinePose;
      return c.loop ? Object.assign(looped(as, c.loop, c.fps || 8, clock), c.over) : still(as, c.token, c.over);
    }
    if (victoryTime !== null) {
      return once(as, "victory", 8, victoryTime);
    }

    switch (fighter.state) {
      case S.WALK:
        // Andando para trás, os quadros tocam ao contrário
        if (fighter.velocity && fighter.velocity.x * fighter.facing < 0) {
          return looped(as, "walk", 10, 1000 - t);
        }
        return looped(as, "walk", 10, t);
      case S.DASH: {
        const back = fighter.dashDir !== fighter.facing;
        return still(as, back ? "jump:1" : "walk:1", { rot: back ? -13 : 15, dy: back ? -3 : 0, trail: true });
      }
      case S.CROUCH:
        return once(as, "crouch", 16, t);
      case S.JUMP: {
        const n = (as.animations.jump || []).length;
        if (n < 5 || !fighter.velocity) {
          return once(as, "jump", 10, t);
        }
        const vy = fighter.velocity.y;
        return still(as, "jump:" + (t < 0.05 ? 0 : vy < -260 ? 1 : vy < -20 ? 2 : vy < 260 ? 3 : 4));
      }
      case S.BLOCK:
        return fighter.isCrouchBlocking ? still(as, "crouch:z") : once(as, "block", 18, t);
      case S.HURT:
        return fighter.launched ? tumble(fighter) : still(as, t < 0.05 ? "hurt:1" : t < 0.24 ? "hurt:3" : "hurt:2");
      case S.DOWN:
        return still(as, "defeat:z", { dy: t < 0.1 ? -Math.sin(t * 31) * 5 : 0 });
      case S.GETUP: {
        const n = (as.animations.defeat || []).length || 5;
        const k = Math.min(0.999, t / MK.Combat.CONSTANTS.GETUP_DURATION);
        return still(as, "defeat:" + Math.max(0, n - 2 - Math.floor(k * (n - 1))));
      }
      case S.DIZZY:
        return still(as, Math.floor(clock * 3) % 2 ? "hurt:2" : "hurt:1", {
          rot: Math.sin(clock * 5) * 5,
          dx: Math.sin(clock * 5) * 3
        });
      case S.TAUNT: {
        const f = Math.floor(t * 7) % 2;
        return still(as, t < 0.1 ? "punch:1" : "taunt:" + f, { rot: f ? -2 : 0 });
      }
      case S.KO: {
        if (!fighter.isOnFloor && t < 1.2) {
          return tumble(fighter);
        }
        return still(as, "defeat:z");
      }
      case S.ATTACK:
        return attackPose(fighter, clock);
      default:
        return looped(as, "idle", 7, clock + (fighter.inputPrefix === "p2_" ? 0.31 : 0));
    }
  }

  MK.Animator = Object.freeze({
    TARGET_HEIGHT: TARGET_HEIGHT,
    DEG: DEG,
    ATTACKS: ATTACKS,
    analyze: analyze,
    frameOf: frameOf,
    resolve: resolve
  });
})((window.MortalKode = window.MortalKode || {}));
