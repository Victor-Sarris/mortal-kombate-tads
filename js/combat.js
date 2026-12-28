(function (MK) {
  "use strict";

  const ATTACK_FRAME_DATA = Object.freeze({
    punch: Object.freeze({
      damageKey: "punchDamage",
      damageMultiplier: 1.0,
      startup: 0.06,
      active: 0.06,
      recovery: 0.14,
      hitstop: 0.045,
      shake: 2.5,
      height: "high",
      cancelable: true,
      knockdown: false,
      hitstun: 0.28
    }),
    kick: Object.freeze({
      damageKey: "kickDamage",
      damageMultiplier: 1.0,
      startup: 0.10,
      active: 0.08,
      recovery: 0.22,
      hitstop: 0.065,
      shake: 4.5,
      height: "mid",
      cancelable: true,
      knockdown: false,
      hitstun: 0.32
    }),
    special: Object.freeze({
      damageKey: "specialDamage",
      damageMultiplier: 1.0,
      startup: 0.14,
      active: 0.12,
      recovery: 0.30,
      hitstop: 0.095,
      shake: 7.5,
      height: "mid",
      cancelable: false,
      knockdown: true,
      hitstun: 0.38,
      firesProjectile: true
    }),
    sweep: Object.freeze({
      damageKey: "kickDamage",
      damageMultiplier: 0.9,
      startup: 0.09,
      active: 0.09,
      recovery: 0.26,
      hitstop: 0.065,
      shake: 5.0,
      height: "low",
      cancelable: false,
      knockdown: true,
      hitstun: 0.36
    }),
    air_punch: Object.freeze({
      damageKey: "punchDamage",
      damageMultiplier: 1.0,
      startup: 0.05,
      active: 0.10,
      recovery: 0.12,
      hitstop: 0.05,
      shake: 3.0,
      height: "overhead",
      cancelable: false,
      knockdown: false,
      hitstun: 0.30
    }),
    air_kick: Object.freeze({
      damageKey: "kickDamage",
      damageMultiplier: 1.0,
      startup: 0.07,
      active: 0.12,
      recovery: 0.14,
      hitstop: 0.065,
      shake: 5.0,
      height: "overhead",
      cancelable: false,
      knockdown: false,
      hitstun: 0.34
    }),
    uppercut: Object.freeze({
      damageKey: "punchDamage",
      damageMultiplier: 1.5,
      startup: 0.07,
      active: 0.10,
      recovery: 0.28,
      hitstop: 0.085,
      shake: 6.5,
      height: "mid",
      cancelable: false,
      knockdown: true,
      hitstun: 0.42,
      antiAirInvuln: true,
      launchY: -360.0
    }),
    throw: Object.freeze({
      damageKey: "punchDamage",
      damageMultiplier: 1.5,
      startup: 0.06,
      active: 0.08,
      recovery: 0.26,
      hitstop: 0.08,
      shake: 6.0,
      height: "throw",
      cancelable: false,
      knockdown: true,
      hitstun: 0.40,
      unblockable: true,
      isThrow: true
    })
  });

  const CANCEL_ROUTES = Object.freeze({
    punch: Object.freeze(["kick", "sweep", "uppercut", "special", "sig_f", "sig_d", "super"]),
    kick: Object.freeze(["special", "sig_f", "sig_d", "super"]),
    sweep: Object.freeze(["super"]),
    uppercut: Object.freeze(["super"]),
    air_punch: Object.freeze(["air_kick"]),
    ender: Object.freeze(["special", "sig_f", "sig_d", "super"]),
    special: Object.freeze(["super"]),
    sig: Object.freeze(["super"])
  });

  const CONSTANTS = Object.freeze({
    BLOCK_DAMAGE_MULTIPLIER: 0.25,
    BLOCK_KNOCKBACK_X: 120.0,
    HIT_KNOCKBACK_X: 200.0,
    HIT_KNOCKBACK_Y: -160.0,
    KNOCKDOWN_X: 230.0,
    KNOCKDOWN_Y: -220.0,
    KO_KNOCKBACK_X: 260.0,
    KO_KNOCKBACK_Y: -260.0,
    HURT_DURATION: 0.28,
    BLOCK_HITSTOP: 0.04,
    KO_HITSTOP: 0.14,
    KO_SHAKE: 10.0,
    PROJECTILE_SPEED: 380.0,
    PROJECTILE_WIDTH: 38.0,
    PROJECTILE_HEIGHT: 28.0,
    PROJECTILE_MAX_LIFE: 2.2,
    PROJECTILE_SPAWN_OFFSET_X: 34.0,
    PROJECTILE_SPAWN_OFFSET_Y: -12.0,
    UPPERCUT_LAUNCH_Y: -360.0,
    AIR_JUGGLE_Y: -240.0,
    JUGGLE_LIMIT: 7,
    JUGGLE_DECAY: 0.11,
    COMBO_SCALING: 0.09,
    COMBO_SCALING_MIN: 0.35,
    SUPER_SCALING_MIN: 0.55,
    WALL_BOUNCE_X: 170.0,
    WALL_BOUNCE_Y: -250.0,
    GROUND_BOUNCE_Y: -290.0,
    DOWN_DURATION: 0.42,
    DOWN_QUICK_DURATION: 0.16,
    GETUP_DURATION: 0.28,
    PERFECT_BLOCK_WINDOW: 0.1,
    KARA_WINDOW: 0.05,
    TAUNT_DURATION: 0.95,
    ENERGY_REGEN: 7.0,
    ENERGY_ON_HIT: 9.0,
    ENERGY_ON_HURT: 5.0,
    POWER_BUFF: 1.25,
    SPEED_BUFF: 1.3,
    THROW_RANGE: 68.0,
    THROW_TECH_WINDOW: 0.14,
    DASH_DOUBLE_TAP_WINDOW: 0.22,
    DASH_SPEED: 460.0,
    DASH_DURATION: 0.16,
    BACKDASH_SPEED: 410.0,
    BACKDASH_DURATION: 0.18,
    BACKDASH_INVULN: 0.10,
    DASH_COOLDOWN: 0.35,
    BLOCKSTUN_LIGHT: 0.14,
    BLOCKSTUN_HEAVY: 0.20
  });

  function buildAttackSpec(kind, data) {
    const def = ATTACK_FRAME_DATA[kind] || (MK.Moves ? MK.Moves.getDef(kind, data) : null);
    if (!def) {
      return null;
    }
    const baseDamage = data && data[def.damageKey] !== undefined ? data[def.damageKey] : 8;
    const damage =
      def.damage !== undefined
        ? def.damage
        : Math.max(1, Math.round(baseDamage * def.damageMultiplier));
    return Object.assign({}, def, {
      kind: kind,
      family: def.family || kind,
      damage: damage,
      hits: def.hits || 1,
      firesProjectile: Boolean(def.firesProjectile) || def.behavior === "projectile",
      launchY: def.launchY !== undefined ? def.launchY : null
    });
  }

  /**
   * Efeito do golpe em quem apanha. Em golpes de vários acertos, só o último
   * (isLast) derruba ou joga na parede; os outros seguram o rival no lugar.
   */
  function makeHit(spec, isLast) {
    const multi = spec.hits > 1;
    const last = !multi || isLast;
    return {
      height: spec.height,
      hitstun: spec.hitstun,
      hitstop: last && multi ? spec.hitstop + 0.06 : spec.hitstop,
      shake: last && multi ? spec.shake + 4 : spec.shake,
      kbX: last && spec.lastKbX !== undefined ? spec.lastKbX : spec.kbX,
      kbY: spec.kbY,
      launchY: last && spec.lastLaunchY !== undefined ? spec.lastLaunchY : last ? spec.launchY : null,
      knockdown: last && Boolean(spec.knockdown),
      wallBounce: last && Boolean(spec.wallBounce),
      groundBounce: last && Boolean(spec.groundBounce),
      stun: spec.stun || 0
    };
  }

  /** Quanto maior o combo, menos dano cada golpe seguinte tira. */
  function scaleDamage(amount, comboHits, isSuper) {
    const min = isSuper ? CONSTANTS.SUPER_SCALING_MIN : CONSTANTS.COMBO_SCALING_MIN;
    return amount * Math.max(min, 1.0 - CONSTANTS.COMBO_SCALING * Math.max(0, comboHits - 1));
  }

  function canCancelInto(fromKind, toKind) {
    const allowed = CANCEL_ROUTES[fromKind];
    return Array.isArray(allowed) && allowed.indexOf(toKind) !== -1;
  }

  /**
   * Valida defesa direcional + altura do golpe:
   * - "low" (rasteira) exige defesa agachada (Defesa + Baixo)
   * - "overhead" (voadora / soco aéreo) exige defesa em pé
   * - "high" e "mid" podem ser bloqueados em pé ou agachado
   */
  function isBlockValid(isBlocking, isCrouchBlocking, defenderFacing, fromDir, attackHeight) {
    if (attackHeight === "throw") {
      return false;
    }
    if (!isBlocking || defenderFacing !== -fromDir) {
      return false;
    }
    if (attackHeight === "low") {
      return Boolean(isCrouchBlocking);
    }
    if (attackHeight === "overhead") {
      return !isCrouchBlocking;
    }
    return true;
  }

  function isActiveWindow(stateTime, startup, active) {
    return stateTime >= startup && stateTime < startup + active;
  }

  function isAttackFinished(stateTime, startup, active, recovery) {
    return stateTime >= startup + active + recovery;
  }

  function computeHitDirection(attackerX, opponentX, attackerFacing) {
    const diff = opponentX - attackerX;
    if (diff > 0) {
      return 1;
    }
    if (diff < 0) {
      return -1;
    }
    return attackerFacing;
  }

  /** Apenas golpes especiais e supers causam dano reduzido (chip damage) na defesa. */
  function isChipEligible(spec) {
    if (!spec || typeof spec !== "object") {
      return false;
    }
    const kind = spec.kind || "";
    const family = spec.family || "";
    return (
      kind === "special" ||
      kind === "sig_f" ||
      kind === "sig_d" ||
      kind === "super" ||
      family === "special" ||
      family === "sig" ||
      family === "super"
    );
  }

  function computeBlockstun(spec) {
    if (!spec || typeof spec !== "object") {
      return CONSTANTS.BLOCKSTUN_LIGHT;
    }
    if (
      isChipEligible(spec) ||
      spec.knockdown ||
      spec.kind === "kick" ||
      spec.kind === "sweep" ||
      spec.kind === "uppercut"
    ) {
      return CONSTANTS.BLOCKSTUN_HEAVY;
    }
    return CONSTANTS.BLOCKSTUN_LIGHT;
  }

  function computeDamage(amount, isBlocked, spec) {
    if (isBlocked) {
      if (spec !== undefined && !isChipEligible(spec)) {
        return 0;
      }
      return Math.round(amount * CONSTANTS.BLOCK_DAMAGE_MULTIPLIER);
    }
    return amount;
  }

  MK.Combat = Object.freeze({
    ATTACK_FRAME_DATA: ATTACK_FRAME_DATA,
    CANCEL_ROUTES: CANCEL_ROUTES,
    CONSTANTS: CONSTANTS,
    buildAttackSpec: buildAttackSpec,
    makeHit: makeHit,
    scaleDamage: scaleDamage,
    canCancelInto: canCancelInto,
    isBlockValid: isBlockValid,
    isActiveWindow: isActiveWindow,
    isAttackFinished: isAttackFinished,
    computeHitDirection: computeHitDirection,
    isChipEligible: isChipEligible,
    computeBlockstun: computeBlockstun,
    computeDamage: computeDamage
  });
})((window.MortalKode = window.MortalKode || {}));
