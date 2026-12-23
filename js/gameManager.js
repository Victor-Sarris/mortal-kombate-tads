(function (MK) {
  "use strict";

  function clampIndex(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Mapeamento fiel a src/GameManager.gd (_setup_inputs).
   * Sem teclado numérico? Altere p2_punch, p2_kick e p2_block abaixo.
   */
  const INPUT_MAP = Object.freeze({
    p1_left: "KeyA",
    p1_right: "KeyD",
    p1_up: "KeyW",
    p1_down: "KeyS",
    p1_punch: "KeyF",
    p1_kick: "KeyG",
    p1_block: "KeyH",

    p2_left: "ArrowLeft",
    p2_right: "ArrowRight",
    p2_up: "ArrowUp",
    p2_down: "ArrowDown",
    p2_punch: "Numpad1",
    p2_kick: "Numpad2",
    p2_block: "Numpad3",

    restart: "Enter"
  });

  /** Singleton global (equivalente ao autoload src/GameManager.gd). */
  const GameManager = {
    roster: [],
    p1Index: 0,
    p2Index: 1,
    roundsToWin: 2,
    inputMap: INPUT_MAP,

    init: function (inputManager) {
      this.roster = MK.Roster.all();
      const keys = Object.keys(INPUT_MAP);
      for (let i = 0; i < keys.length; i++) {
        const action = keys[i];
        inputManager.registerAction(action, INPUT_MAP[action]);
      }
    },

    p1Data: function () {
      return this.roster[clampIndex(this.p1Index, 0, this.roster.length - 1)];
    },

    p2Data: function () {
      return this.roster[clampIndex(this.p2Index, 0, this.roster.length - 1)];
    }
  };

  MK.GameManager = GameManager;
})(window.MortalKode = window.MortalKode || {});
