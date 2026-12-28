"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT_DIR, loadGameModules } = require("./helpers");

const { MK } = loadGameModules([
  "js/fighterData.js",
  "js/characterRoster.js",
  "js/gameManager.js"
]);

test("Todos os arquivos JavaScript em js/ tem sintaxe valida", () => {
  const jsDir = path.join(ROOT_DIR, "js");
  const files = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).sort();
  assert.ok(files.length > 0);

  for (const file of files) {
    const code = fs.readFileSync(path.join(jsDir, file), "utf8");
    assert.doesNotThrow(() => new vm.Script(code, { filename: file }), `Erro de sintaxe em js/${file}`);
  }
});

test("Todos os sprites, retratos e previews do roster (e skins) existem em WebP", () => {
  const playable = MK.CharacterRoster.all().filter((c) => c.playable);
  const assetPaths = new Set();

  function collect(entry) {
    if (entry.portrait) assetPaths.add(entry.portrait);
    if (entry.preview) assetPaths.add(entry.preview);
    if (entry.animations) {
      for (const frames of Object.values(entry.animations)) {
        for (const frame of frames) assetPaths.add(frame);
      }
    }
  }

  for (const char of playable) {
    collect(char);
    if (Array.isArray(char.skins)) {
      for (const skin of char.skins) collect(skin);
    }
  }

  const missing = [];
  const nonWebp = [];
  for (const rel of assetPaths) {
    if (!rel.endsWith(".webp")) nonWebp.push(rel);
    const abs = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      missing.push(rel);
    }
  }

  assert.equal(missing.length, 0, `Sprites ausentes/vazios: ${missing.slice(0, 10).join(", ")}`);
  assert.equal(nonWebp.length, 0, `Sprites fora do formato WebP: ${nonWebp.slice(0, 10).join(", ")}`);
  assert.ok(assetPaths.size >= 900, `Esperado >= 900 assets no roster, encontrado ${assetPaths.size}`);
});

test("Todos os cenarios e musicas referenciados existem e nao estao vazios", () => {
  const stageImages = MK.GameManager.stages.map((s) => s.image).filter(Boolean);
  assert.ok(stageImages.length >= 4);

  for (const rel of stageImages) {
    const abs = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 0, `Cenario ausente: ${rel}`);
    assert.ok(rel.endsWith(".webp"), `Cenario deveria ser WebP: ${rel}`);
  }

  const musicSrc = fs.readFileSync(path.join(ROOT_DIR, "js/music.js"), "utf8");
  const tracks = Array.from(musicSrc.matchAll(/src:\s*"([^"]+)"/g), (m) => m[1]);
  assert.ok(tracks.length >= 5, "Esperado pelo menos 5 trilhas sonoras");

  for (const rel of tracks) {
    const abs = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 0, `Musica ausente: ${rel}`);
  }
});
