(function (MK) {
  "use strict";

  function clampIndex(value, min, max) {
    if (max < min) {
      return min;
    }
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Mapeamento fiel a src/GameManager.gd (_setup_inputs) com teclas
   * alternativas (J / K / L) para o Jogador 2 em teclados sem Numpad.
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
    p2_punch: Object.freeze(["Numpad1", "KeyJ"]),
    p2_kick: Object.freeze(["Numpad2", "KeyK"]),
    p2_block: Object.freeze(["Numpad3", "KeyL"]),

    restart: "Enter",
    back: "Escape"
  });

  /** Singleton global (equivalente ao autoload src/GameManager.gd). */
  const GameManager = {
    roster: [],
    characterCatalog: [],
    p1Index: 0,
    p2Index: 1,
    roundsToWin: 2,
    allowMirrorMatch: true,
    inputMap: INPUT_MAP,
    selectedCharacters: {
      p1: null,
      p2: null
    },
    loadedAssets: {
      p1: null,
      p2: null
    },

    init: function (inputManager) {
      if (MK.CharacterRoster) {
        this.characterCatalog = MK.CharacterRoster.all();
        this.roster = MK.CharacterRoster.toFighterDataList();
      } else {
        this.characterCatalog = [];
        this.roster = MK.Roster.all();
      }

      this.p1Index = clampIndex(this.p1Index, 0, this.roster.length - 1);
      this.p2Index = clampIndex(this.p2Index, 0, this.roster.length - 1);
      this.selectedCharacters.p1 = this.characterCatalog[this.p1Index] || null;
      this.selectedCharacters.p2 = this.characterCatalog[this.p2Index] || null;

      const keys = Object.keys(INPUT_MAP);
      for (let i = 0; i < keys.length; i++) {
        const action = keys[i];
        inputManager.registerAction(action, INPUT_MAP[action]);
      }
    },

    selectCharacter: function (playerNum, index) {
      if (this.roster.length === 0) {
        return null;
      }
      const clamped = clampIndex(index, 0, this.roster.length - 1);
      const entry = this.characterCatalog[clamped] || null;

      if (playerNum === 1) {
        this.p1Index = clamped;
        this.selectedCharacters.p1 = entry;
      } else if (playerNum === 2) {
        this.p2Index = clamped;
        this.selectedCharacters.p2 = entry;
      }

      return entry;
    },

    getSelectedCharacter: function (playerNum) {
      return playerNum === 2 ? this.selectedCharacters.p2 : this.selectedCharacters.p1;
    },

    setLoadedAssets: function (playerNum, assetPack) {
      if (playerNum === 1) {
        this.loadedAssets.p1 = assetPack || null;
      } else if (playerNum === 2) {
        this.loadedAssets.p2 = assetPack || null;
      }
    },

    getLoadedAssets: function (playerNum) {
      return playerNum === 2 ? this.loadedAssets.p2 : this.loadedAssets.p1;
    },

    getSelectionState: function () {
      return {
        p1Index: this.p1Index,
        p2Index: this.p2Index,
        p1: this.selectedCharacters.p1,
        p2: this.selectedCharacters.p2,
        p1Data: this.p1Data(),
        p2Data: this.p2Data(),
        p1Assets: this.loadedAssets.p1,
        p2Assets: this.loadedAssets.p2
      };
    },

    p1Data: function () {
      return this.roster[clampIndex(this.p1Index, 0, this.roster.length - 1)];
    },

    p2Data: function () {
      return this.roster[clampIndex(this.p2Index, 0, this.roster.length - 1)];
    }
  };

  MK.GameManager = GameManager;
})((window.MortalKode = window.MortalKode || {}));
