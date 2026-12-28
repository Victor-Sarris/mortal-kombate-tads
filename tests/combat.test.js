"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadGameModules } = require("./helpers");

const { MK } = loadGameModules(["js/moves.js", "js/combat.js"]);
const Combat = MK.Combat;

const SAMPLE_FIGHTER = {
  id: "sarris",
  punchDamage: 8,
  kickDamage: 12,
  specialDamage: 20
};

test("Combat.buildAttackSpec retorna dados validos para todos os golpes base", () => {
  const kinds = Object.keys(Combat.ATTACK_FRAME_DATA);
  assert.ok(kinds.length >= 6, "Deve haver golpes base definidos");

  for (const kind of kinds) {
    const spec = Combat.buildAttackSpec(kind, SAMPLE_FIGHTER);
    assert.ok(spec, `Spec ausente para ${kind}`);
    assert.equal(spec.kind, kind);
    assert.ok(spec.damage >= 1, `Dano invalido em ${kind}`);
    assert.ok(spec.startup > 0, `Startup invalido em ${kind}`);
    assert.ok(spec.active > 0, `Active invalido em ${kind}`);
    assert.ok(spec.recovery >= 0, `Recovery invalido em ${kind}`);
  }

  assert.equal(Combat.buildAttackSpec("golpe_inexistente", SAMPLE_FIGHTER), null);
});

test("Combat.isBlockValid respeita altura do golpe, direcao e agarrão", () => {
  // Defensor olhando para direita (1), golpe vindo da direita para esquerda (-1) -> frente válida
  assert.equal(Combat.isBlockValid(true, false, 1, -1, "high"), true);
  assert.equal(Combat.isBlockValid(true, true, 1, -1, "mid"), true);

  // Rasteira (low) exige defesa agachada
  assert.equal(Combat.isBlockValid(true, false, 1, -1, "low"), false);
  assert.equal(Combat.isBlockValid(true, true, 1, -1, "low"), true);

  // Golpe aéreo (overhead) exige defesa em pé
  assert.equal(Combat.isBlockValid(true, true, 1, -1, "overhead"), false);
  assert.equal(Combat.isBlockValid(true, false, 1, -1, "overhead"), true);

  // Agarrão (throw) nunca pode ser defendido
  assert.equal(Combat.isBlockValid(true, false, 1, -1, "throw"), false);
  assert.equal(Combat.isBlockValid(true, true, 1, -1, "throw"), false);

  // Sem defesa ativa ou golpe pelas costas falha
  assert.equal(Combat.isBlockValid(false, false, 1, -1, "mid"), false);
  assert.equal(Combat.isBlockValid(true, false, 1, 1, "mid"), false);
});

test("Combat.canCancelInto valida rotas de cancelamento", () => {
  assert.equal(Combat.canCancelInto("punch", "kick"), true);
  assert.equal(Combat.canCancelInto("punch", "special"), true);
  assert.equal(Combat.canCancelInto("kick", "special"), true);
  assert.equal(Combat.canCancelInto("special", "punch"), false);
  assert.equal(Combat.canCancelInto("sweep", "kick"), false);
});

test("Combat.isActiveWindow e isAttackFinished respeitam fronteiras de tempo", () => {
  assert.equal(Combat.isActiveWindow(0.05, 0.06, 0.08), false);
  assert.equal(Combat.isActiveWindow(0.06, 0.06, 0.08), true);
  assert.equal(Combat.isActiveWindow(0.139, 0.06, 0.08), true);
  assert.equal(Combat.isActiveWindow(0.14, 0.06, 0.08), false);

  assert.equal(Combat.isAttackFinished(0.29, 0.06, 0.08, 0.16), false);
  assert.equal(Combat.isAttackFinished(0.31, 0.06, 0.08, 0.16), true);
});

test("Combat.scaleDamage reduz dano em combos longos respeitando o piso", () => {
  const hit1 = Combat.scaleDamage(20, 1, false);
  const hit4 = Combat.scaleDamage(20, 4, false);
  const hit20 = Combat.scaleDamage(20, 20, false);
  const superHit20 = Combat.scaleDamage(20, 20, true);

  assert.equal(hit1, 20);
  assert.ok(hit4 < hit1, "Combo de 4 hits deve escalar para menos dano");
  assert.ok(hit20 >= 20 * Combat.CONSTANTS.COMBO_SCALING_MIN - 1e-6);
  assert.ok(superHit20 >= hit20, "Super deve ter piso de scaling maior ou igual");
});

test("Combat.computeHitDirection e computeDamage calculam direcao e chip damage", () => {
  assert.equal(Combat.computeHitDirection(100, 220, -1), 1);
  assert.equal(Combat.computeHitDirection(220, 100, 1), -1);
  assert.equal(Combat.computeHitDirection(150, 150, -1), -1);

  assert.equal(Combat.computeDamage(20, false), 20);
  assert.equal(
    Combat.computeDamage(20, true),
    Math.round(20 * Combat.CONSTANTS.BLOCK_DAMAGE_MULTIPLIER)
  );
});

test("Combat.makeHit so aplica knockdown/wallBounce no ultimo acerto de golpes multi-hit", () => {
  const multiSpec = {
    height: "mid",
    hitstun: 0.4,
    hitstop: 0.05,
    shake: 4,
    hits: 3,
    kbX: 100,
    kbY: 0,
    lastKbX: 400,
    wallBounce: true,
    knockdown: true
  };

  const midHit = Combat.makeHit(multiSpec, false);
  const lastHit = Combat.makeHit(multiSpec, true);

  assert.equal(midHit.wallBounce, false);
  assert.equal(midHit.knockdown, false);
  assert.equal(midHit.kbX, 100);

  assert.equal(lastHit.wallBounce, true);
  assert.equal(lastHit.knockdown, true);
  assert.equal(lastHit.kbX, 400);
  assert.ok(lastHit.hitstop > midHit.hitstop);
});
