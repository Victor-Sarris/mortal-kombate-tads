"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadGameModules } = require("./helpers");

const { MK } = loadGameModules([
  "js/fighterData.js",
  "js/characterRoster.js",
  "js/moves.js",
  "js/combat.js",
  "js/animator.js"
]);

const VALID_HEIGHTS = new Set(["high", "mid", "low", "overhead", "throw"]);

test("Todo lutador jogavel possui moveset completo e frame data valido", () => {
  const playable = MK.CharacterRoster.all().filter((c) => c.playable);
  assert.ok(playable.length >= 8, "Esperado pelo menos 8 lutadores jogaveis");

  for (const char of playable) {
    const data = Object.assign({ id: char.id }, char.stats);
    const set = MK.Moves.get(data);
    assert.ok(set, `Moveset ausente para ${char.id}`);
    assert.ok(Array.isArray(set.strings) && set.strings.length > 0, `Combos ausentes para ${char.id}`);

    // Verifica especiais exclusivos (sig_f, sig_d) e super
    for (const kind of ["sig_f", "sig_d", "super"]) {
      const spec = MK.Combat.buildAttackSpec(kind, data);
      assert.ok(spec, `Golpe ${kind} ausente em ${char.id}`);
      assert.ok(spec.startup > 0, `${char.id}.${kind} startup invalido`);
      assert.ok(spec.active > 0, `${char.id}.${kind} active invalido`);
      assert.ok(spec.recovery >= 0, `${char.id}.${kind} recovery invalido`);
      if (spec.behavior !== "heal" && spec.behavior !== "buff") {
        assert.ok(spec.damage > 0, `${char.id}.${kind} dano invalido`);
      }
      if (spec.height) {
        assert.ok(VALID_HEIGHTS.has(spec.height), `${char.id}.${kind} altura invalida: ${spec.height}`);
      }
    }

    // Verifica todos os passos de cada combo string (formato "st:<indice>:<pos>")
    for (let cIdx = 0; cIdx < set.strings.length; cIdx++) {
      const combo = set.strings[cIdx];
      assert.ok(combo.seq && combo.seq.length >= 2, `Sequencia invalida em ${char.id}`);
      for (let pos = 1; pos < combo.seq.length; pos++) {
        const kind = `st:${cIdx}:${pos}`;
        const spec = MK.Combat.buildAttackSpec(kind, data);
        assert.ok(spec, `Step ${kind} invalido em ${char.id}`);
        assert.ok(spec.startup > 0 && spec.active > 0, `Frame data invalido em ${char.id} ${kind}`);
      }
    }

    // Verifica lista legivel para o painel de golpes
    const described = MK.Moves.describe(data, char.specialName);
    assert.equal(described.strings.length, set.strings.length);
    assert.equal(described.specials.length, 3);
    assert.ok(described.super && described.super.name);
  }
});

test("Moves.nextStep resolve continuacoes e finalizadores de combo corretamente", () => {
  const sarrisData = { id: "sarris", punchDamage: 8, kickDamage: 12, specialDamage: 20 };
  const set = MK.Moves.get(sarrisData);
  const firstCombo = set.strings[0];

  // 1 golpe sozinho ainda nao forma string (seq.length < 2)
  assert.equal(MK.Moves.nextStep(sarrisData, "", firstCombo.seq[0]), null);

  let chain = firstCombo.seq[0];
  for (let i = 1; i < firstCombo.seq.length; i++) {
    const letter = firstCombo.seq[i];
    const next = MK.Moves.nextStep(sarrisData, chain, letter);
    assert.ok(next, `Passo ${i + 1} (${letter}) deveria continuar o combo ${firstCombo.seq}`);
    assert.equal(next.ender, i === firstCombo.seq.length - 1);
    if (next.ender) {
      assert.equal(next.name, firstCombo.name);
    }
    chain += letter;
  }
});

test("Todas as animacoes de combos, especiais e supers existem em Animator.ATTACKS", () => {
  const ATTACKS = MK.Animator.ATTACKS;
  const fighters = MK.CharacterRoster.all()
    .filter((c) => c.playable)
    .map((c) => Object.assign({ id: c.id }, c.stats));
  fighters.push({ id: "boss", isBoss: true, punchDamage: 8, kickDamage: 12, specialDamage: 20 });

  for (const data of fighters) {
    const set = MK.Moves.get(data);
    for (let cIdx = 0; cIdx < set.strings.length; cIdx++) {
      const combo = set.strings[cIdx];
      for (let pos = 0; pos < combo.seq.length; pos++) {
        const kind = `st:${cIdx}:${pos}`;
        const spec = MK.Combat.buildAttackSpec(kind, data);
        assert.ok(
          spec && ATTACKS[spec.anim],
          `Animacao "${spec && spec.anim}" ausente em Animator.ATTACKS para ${data.id} (${combo.name} ${kind})`
        );
      }
    }
    for (const kind of ["sig_f", "sig_d", "super"]) {
      const spec = MK.Combat.buildAttackSpec(kind, data);
      assert.ok(
        spec && ATTACKS[spec.anim],
        `Animacao "${spec && spec.anim}" ausente em Animator.ATTACKS para ${data.id} (${kind})`
      );
    }
  }
});
