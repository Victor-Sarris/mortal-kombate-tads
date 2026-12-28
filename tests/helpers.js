"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Carrega módulos do jogo em um contexto isolado (mesmo padrão window.MortalKode).
 * @param {string[]} relPaths Caminhos relativos à raiz do repositório.
 * @returns {{ MK: object, sandbox: object }}
 */
function loadGameModules(relPaths) {
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const relPath of relPaths) {
    const absPath = path.join(ROOT_DIR, relPath);
    const code = fs.readFileSync(absPath, "utf8");
    vm.runInContext(code, sandbox, { filename: relPath });
  }

  return {
    MK: sandbox.MortalKode || {},
    sandbox
  };
}

module.exports = {
  ROOT_DIR,
  loadGameModules
};
