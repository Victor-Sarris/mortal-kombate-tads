(function (MK) {
  "use strict";

  const ATTACK_FRAME_DATA = Object.freeze({
    punch: Object.freeze({
      damageKey: "punchDamage",
      startup: 0.06,
      active: 0.06,
      recovery: 0.14
    }),
    kick: Object.freeze({
      damageKey: "kickDamage",
      startup: 0.10,
      active: 0.08,
      recovery: 0.22
    }),
    special: Object.freeze({
      damageKey: "specialDamage",
      startup: 0.14,
      active: 0.12,
      recovery: 0.30
    })
  });

  const CONSTANTS = Object.freeze({
    BLOCK_DAMAGE_MULTIPLIER: 0.25,
    BLOCK_KNOCKBACK_X: 120.0,
    HIT_KNOCKBACK_X: 200.0,
    HIT_KNOCKBACK_Y: -160.0,
    KO_KNOCKBACK_X: 260.0,
    KO_KNOCKBACK_Y: -260.0,
    HURT_DURATION: 0.28
  });

  function buildAttackSpec(kind, data) {
    const def = ATTACK_FRAME_DATA[kind];
    if (!def) {
      return null;
    }
    return {
      kind: kind,
      damage: data[def.damageKey],
      startup: def.startup,
      active: def.active,
      recovery: def.recovery
    };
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
    CONSTANTS: CONSTANTS,
    buildAttackSpec: buildAttackSpec,
    isActiveWindow: isActiveWindow,
    isAttackFinished: isAttackFinished,
    computeHitDirection: computeHitDirection,
    computeDamage: computeDamage
  });
})(window.MortalKode = window.MortalKode || {});
