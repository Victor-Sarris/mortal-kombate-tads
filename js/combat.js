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
    punch: Object.freeze(["kick", "sweep", "uppercut", "special"]),
    kick: Object.freeze(["special"])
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
    THROW_RANGE: 68.0,
    THROW_TECH_WINDOW: 0.14,
    DASH_DOUBLE_TAP_WINDOW: 0.22,
    DASH_SPEED: 460.0,
    DASH_DURATION: 0.16,
    BACKDASH_SPEED: 410.0,
    BACKDASH_DURATION: 0.18,
    BACKDASH_INVULN: 0.10,
    DASH_COOLDOWN: 0.35
  });

  function buildAttackSpec(kind, data) {
    const def = ATTACK_FRAME_DATA[kind];
    if (!def) {
      return null;
    }
    const baseDamage = data && data[def.damageKey] !== undefined ? data[def.damageKey] : 8;
    return {
      kind: kind,
      damage: Math.max(1, Math.round(baseDamage * def.damageMultiplier)),
      startup: def.startup,
      active: def.active,
      recovery: def.recovery,
      hitstop: def.hitstop,
      shake: def.shake,
      height: def.height,
      cancelable: def.cancelable,
      knockdown: def.knockdown,
      hitstun: def.hitstun,
      firesProjectile: Boolean(def.firesProjectile),
      antiAirInvuln: Boolean(def.antiAirInvuln),
      launchY: def.launchY !== undefined ? def.launchY : null,
      unblockable: Boolean(def.unblockable),
      isThrow: Boolean(def.isThrow)
    };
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

  function computeDamage(amount, isBlocked) {
    if (isBlocked) {
      return Math.round(amount * CONSTANTS.BLOCK_DAMAGE_MULTIPLIER);
    }
    return amount;
  }

  MK.Combat = Object.freeze({
    ATTACK_FRAME_DATA: ATTACK_FRAME_DATA,
    CANCEL_ROUTES: CANCEL_ROUTES,
    CONSTANTS: CONSTANTS,
    buildAttackSpec: buildAttackSpec,
    canCancelInto: canCancelInto,
    isBlockValid: isBlockValid,
    isActiveWindow: isActiveWindow,
    isAttackFinished: isAttackFinished,
    computeHitDirection: computeHitDirection,
    computeDamage: computeDamage
  });
})((window.MortalKode = window.MortalKode || {}));
