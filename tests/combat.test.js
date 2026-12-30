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

test("Combat.computeDamage restringe chip damage apenas a especiais e supers", () => {
  const punchSpec = Combat.buildAttackSpec("punch", SAMPLE_FIGHTER);
  const kickSpec = Combat.buildAttackSpec("kick", SAMPLE_FIGHTER);
  const specialSpec = Combat.buildAttackSpec("special", SAMPLE_FIGHTER);
  const superSpec = Combat.buildAttackSpec("super", SAMPLE_FIGHTER);

  assert.equal(Combat.isChipEligible(punchSpec), false);
  assert.equal(Combat.isChipEligible(kickSpec), false);
  assert.equal(Combat.isChipEligible(specialSpec), true);
  assert.equal(Combat.isChipEligible(superSpec), true);

  assert.equal(Combat.computeDamage(12, true, punchSpec), 0);
  assert.equal(Combat.computeDamage(12, true, kickSpec), 0);
  assert.ok(Combat.computeDamage(20, true, specialSpec) > 0);
  assert.ok(Combat.computeDamage(30, true, superSpec) > 0);

  assert.ok(Combat.computeBlockstun(specialSpec) > Combat.computeBlockstun(punchSpec));
});

test("Fighter mantem blockstun ao defender, nao toma chip de golpe normal e reseta stateTime entre IDLE/WALK", () => {
  const { MK: fullMK } = loadGameModules([
    "js/collision.js",
    "js/moves.js",
    "js/combat.js",
    "js/player.js"
  ]);

  let pressed = new Set();
  const mockInput = {
    isActionPressed: (a) => pressed.has(a),
    isActionJustPressedPhysics: () => false,
    isActionJustPressedProcess: () => false
  };

  const defender = new fullMK.Fighter(mockInput);
  defender.setup({ id: "sarris", maxHealth: 100, walkSpeed: 230, jumpForce: 520, punchDamage: 8, kickDamage: 12, specialDamage: 20 }, "p1_", 1);
  defender.x = 200;
  defender.y = 252;
  defender.isOnFloor = true;
  defender.health = 2;

  // Defende soco normal com 2 HP: bloqueia, ganha blockstun e NAO sofre chip damage nem KO
  defender.enterState(fullMK.FighterState.BLOCK);
  defender.stateTime = 0.25; // fora da janela de parry
  const punchSpec = fullMK.Combat.buildAttackSpec("punch", defender.data);
  const res = defender.takeHit(8, -1, { kind: "punch", spec: punchSpec, hit: fullMK.Combat.makeHit(punchSpec, true) });
  assert.equal(res, "blocked");
  assert.equal(defender.health, 2, "Golpe normal defendido nao deve causar chip damage");
  assert.ok(defender.blockstunTimer > 0, "Deve aplicar blockstunTimer");

  // Mesmo soltando o botao de defesa, permanece em BLOCK durante o blockstun
  pressed.clear();
  defender._processBlock(0.05);
  assert.equal(defender.state, fullMK.FighterState.BLOCK);
  defender._processBlock(0.20);
  assert.equal(defender.state, fullMK.FighterState.IDLE);

  // Reset de stateTime ao alternar IDLE <-> WALK
  defender.stateTime = 5.0;
  pressed.add("p1_right");
  defender._processGround();
  assert.equal(defender.state, fullMK.FighterState.WALK);
  assert.equal(defender.stateTime, 0.0);
  defender.stateTime = 3.0;
  pressed.clear();
  defender._processGround();
  assert.equal(defender.state, fullMK.FighterState.IDLE);
  assert.equal(defender.stateTime, 0.0);
});

test("Projectiles.update reflete projeteis verticais/estacionarios (vx === 0) de volta ao lancador", () => {
  const { MK: fullMK } = loadGameModules([
    "js/collision.js",
    "js/moves.js",
    "js/combat.js",
    "js/projectiles.js"
  ]);

  const caster = { x: 180, y: 252, facing: 1, state: 0, getBodyRect: () => ({ x: 157, y: 204, w: 46, h: 96 }) };
  const sabrina = {
    x: 420,
    y: 252,
    facing: -1,
    state: 4,
    isInvulnerable: () => false,
    getBodyRect: () => ({ x: 397, y: 204, w: 46, h: 96 }),
    takeHit: () => "reflected"
  };
  fullMK.FighterState = { KO: 7 };
  fullMK.WORLD = { VIEW_W: 640, VIEW_H: 360 };

  const fakeGame = {
    p1: caster,
    p2: sabrina,
    world: { VIEW_W: 640, VIEW_H: 360 },
    floor: { left: -320, right: 960, top: 300 },
    _nextProjectileId: 1,
    canDamage: () => true
  };

  // 1. Pilar estacionario (ground, vx === 0) -> reposiciona sob o lancador original
  const pillar = {
    id: 1, type: "pillar", owner: caster, ownerSide: 1,
    x: 420, y: 248, vx: 0, vy: 0, dir: 1, w: 34, h: 104,
    damage: 18, spec: { kind: "sig_d" }, age: 0.4, maxLife: 0.82, delay: 0.34, hitsLeft: 1, nextHitAt: 0
  };
  // 2. Meteoro vertical (vx === 0, nao-ground) -> rebate horizontalmente em direcao ao lancador
  const meteor = {
    id: 2, type: "meteor", owner: caster, ownerSide: 1,
    x: 420, y: 230, vx: 0, vy: 220, dir: 1, w: 60, h: 104,
    damage: 20, spec: { kind: "super" }, age: 0.5, maxLife: 3.0, delay: 0, hitsLeft: 1, nextHitAt: 0
  };

  const list = [pillar, meteor];
  fakeGame.projectiles = list;
  fullMK.Projectiles.update(fakeGame, 0.016);

  assert.equal(pillar.owner, sabrina);
  assert.equal(pillar.ownerSide, 2);
  assert.equal(pillar.x, caster.x, "Pilar refletido deve reposicionar no X do lancador original");

  assert.equal(meteor.owner, sabrina);
  assert.equal(meteor.ownerSide, 2);
  assert.ok(meteor.vx < 0, "Meteoro refletido deve ganhar velocidade horizontal rumo ao lancador (esquerda)");
  assert.equal(meteor.vy, 0);
});

test("Fighter bloqueia cancelamento e kara-cancel para especial sem barra de energia", () => {
  const { MK: fullMK } = loadGameModules([
    "js/collision.js",
    "js/moves.js",
    "js/combat.js",
    "js/player.js"
  ]);

  const pressed = new Set();
  const just = new Set();
  const input1 = {
    isActionPressed: (a) => pressed.has(a),
    isActionJustPressedPhysics: (a) => just.has(a),
    isActionJustPressedProcess: (a) => just.has(a)
  };
  const input2 = {
    isActionPressed: () => false,
    isActionJustPressedPhysics: () => false,
    isActionJustPressedProcess: () => false
  };

  const data = { id: "sarris", maxHealth: 100, walkSpeed: 230, jumpForce: 520, punchDamage: 8, kickDamage: 12, specialDamage: 20 };
  const p1 = new fullMK.Fighter(input1);
  const p2 = new fullMK.Fighter(input2);
  p1.setup(data, "p1_", 1);
  p2.setup(data, "p2_", -1);
  p1.opponent = p2;
  p2.opponent = p1;
  p1.x = 200; p1.y = 252; p1.isOnFloor = true;
  p2.x = 246; p2.y = 252; p2.isOnFloor = true;
  const floor = { left: -320, right: 960, top: 300 };

  // 1. Sem energia: kara-cancel (punch -> special dentro de KARA_WINDOW) NAO reinicia o soco
  p1.specialEnergy = 0;
  pressed.add("p1_punch"); just.add("p1_punch");
  p1.physicsProcess(1 / 60, floor);
  just.clear(); pressed.clear();
  const firstAttackId = p1.attackId;

  pressed.add("p1_special"); just.add("p1_special");
  p1.physicsProcess(1 / 60, floor);
  just.clear(); pressed.clear();
  assert.equal(p1.attackId, firstAttackId, "Kara-cancel sem barra nao deve reiniciar ataque");

  // 2. Apos acertar o soco, continuar sem 1 barra: _tryCancel NAO deve virar soco infinito
  for (let i = 0; i < 6; i++) {
    p1.physicsProcess(1 / 60, floor);
  }
  assert.equal(p1.hasHit, true);
  assert.equal(p1.hasSegments(1), false);

  pressed.add("p1_special"); just.add("p1_special");
  p1.physicsProcess(1 / 60, floor);
  just.clear(); pressed.clear();
  assert.equal(p1.attackId, firstAttackId, "Cancel para especial sem barra nao deve cancelar o golpe atual");

  // 3. Com 1 barra completa: cancel para especial funciona normalmente
  p1.specialEnergy = p1.maxSpecial / 3;
  pressed.add("p1_special"); just.add("p1_special");
  p1.physicsProcess(1 / 60, floor);
  just.clear(); pressed.clear();
  assert.equal(p1.attackId, firstAttackId + 1);
  assert.equal(p1.attackKind, "special");
});

test("Corner pushback transfere recuo ao atacante no canto em defesa/acerto no chao, mas nao em projetil ou launch", () => {
  const { MK: fullMK } = loadGameModules([
    "js/collision.js",
    "js/moves.js",
    "js/combat.js",
    "js/player.js"
  ]);

  const floor = { left: -320, right: 960, top: 300 };
  const data = { id: "sarris", maxHealth: 100, walkSpeed: 230, jumpForce: 520, punchDamage: 8, kickDamage: 12, specialDamage: 20 };
  const noopInput = {
    isActionPressed: () => false,
    isActionJustPressedPhysics: () => false,
    isActionJustPressedProcess: () => false
  };
  const blockInput = {
    isActionPressed: (a) => a.endsWith("_block"),
    isActionJustPressedPhysics: () => false,
    isActionJustPressedProcess: () => false
  };

  // 1. Canto esquerdo: defensor bloqueia no canto -> atacante (a direita) e empurrado para +X
  const attackerL = new fullMK.Fighter(noopInput);
  const defenderL = new fullMK.Fighter(blockInput);
  attackerL.setup(data, "p1_", -1);
  defenderL.setup(data, "p2_", 1);
  attackerL.opponent = defenderL;
  defenderL.opponent = attackerL;
  defenderL.x = 40; defenderL.y = 252; defenderL.isOnFloor = true;
  attackerL.x = 88; attackerL.y = 252; attackerL.isOnFloor = true;
  defenderL.enterState(fullMK.FighterState.BLOCK);
  defenderL.stateTime = 0.25;
  attackerL.enterState(fullMK.FighterState.ATTACK);
  const punchSpec = fullMK.Combat.buildAttackSpec("punch", data);
  const resBlock = defenderL.takeHit(8, -1, { kind: "punch", spec: punchSpec, hit: fullMK.Combat.makeHit(punchSpec, true), attacker: attackerL });
  assert.equal(resBlock, "blocked");
  defenderL.physicsProcess(1 / 60, floor);
  assert.equal(defenderL.x, 40);
  assert.ok(attackerL.velocity.x > 0, "Atacante deve ser empurrado para longe do canto esquerdo");
  assert.equal(defenderL._pushbackAttacker, null);

  // 2. Canto direito: defensor leva golpe no chao -> atacante (a esquerda) e empurrado para -X
  const attackerR = new fullMK.Fighter(noopInput);
  const defenderR = new fullMK.Fighter(noopInput);
  attackerR.setup(data, "p1_", 1);
  defenderR.setup(data, "p2_", -1);
  attackerR.opponent = defenderR;
  defenderR.opponent = attackerR;
  defenderR.x = 600; defenderR.y = 252; defenderR.isOnFloor = true;
  attackerR.x = 552; attackerR.y = 252; attackerR.isOnFloor = true;
  attackerR.enterState(fullMK.FighterState.ATTACK);
  const resHit = defenderR.takeHit(8, 1, { kind: "punch", spec: punchSpec, hit: fullMK.Combat.makeHit(punchSpec, true), attacker: attackerR });
  assert.equal(resHit, "hit");
  defenderR.physicsProcess(1 / 60, floor);
  assert.equal(defenderR.x, 600);
  assert.ok(attackerR.velocity.x < 0, "Atacante deve ser empurrado para longe do canto direito");

  // 3. Projetil no canto NAO transfere recuo ao atacante
  attackerR.velocity.x = 0;
  defenderR.enterState(fullMK.FighterState.BLOCK);
  defenderR.stateTime = 0.25;
  const specSpec = fullMK.Combat.buildAttackSpec("special", data);
  defenderR.takeHit(20, 1, { kind: "special", spec: specSpec, projectile: true, attacker: attackerR });
  defenderR.physicsProcess(1 / 60, floor);
  assert.equal(attackerR.velocity.x, 0, "Projetil nao deve empurrar atacante no canto");

  // 4. Launch (uppercut) no canto NAO transfere recuo ao atacante
  attackerR.velocity.x = 0;
  defenderR.enterState(fullMK.FighterState.IDLE);
  defenderR.isOnFloor = true;
  const upSpec = fullMK.Combat.buildAttackSpec("uppercut", data);
  defenderR.takeHit(12, 1, { kind: "uppercut", spec: upSpec, hit: fullMK.Combat.makeHit(upSpec, true), attacker: attackerR });
  defenderR.physicsProcess(1 / 60, floor);
  assert.equal(attackerR.velocity.x, 0, "Uppercut/launch nao deve empurrar atacante no canto");
});
