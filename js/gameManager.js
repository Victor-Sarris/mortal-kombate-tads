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

  const STAGES = Object.freeze([
    Object.freeze({
      id: "estacionamento",
      name: "ESTACIONAMENTO",
      image: "assets/cenarios/estacionamento.png"
    }),
    Object.freeze({
      id: "estacionamento02",
      name: "ESTACIONAMENTO 02",
      image: "assets/cenarios/estacionamento02.png"
    }),
    Object.freeze({
      id: "biblioteca",
      name: "BIBLIOTECA",
      image: "assets/cenarios/biblioteca.png"
    }),
    Object.freeze({
      id: "igreja",
      name: "IGREJA",
      image: "assets/cenarios/igreja.png"
    }),
    Object.freeze({
      id: "random",
      name: "ALEATÓRIO",
      image: null
    })
  ]);

  const MODE_SEQUENCE = Object.freeze([
    Object.freeze({ mode: "2p", difficulty: "medium", label: "MODO: 2P LOCAL" }),
    Object.freeze({ mode: "cpu", difficulty: "easy", label: "CPU: FÁCIL" }),
    Object.freeze({ mode: "cpu", difficulty: "medium", label: "CPU: MÉDIO" }),
    Object.freeze({ mode: "cpu", difficulty: "hard", label: "CPU: DIFÍCIL" })
  ]);

  /** Singleton global (equivalente ao autoload src/GameManager.gd). */
  const GameManager = {
    roster: [],
    characterCatalog: [],
    p1Index: 0,
    p2Index: 1,
    roundsToWin: 2,
    allowMirrorMatch: true,
    gameMode: "2p",
    cpuDifficulty: "medium",
    _modeCursor: 0,
    stages: STAGES,
    stageIndex: 0,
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

    isCpuMode: function () {
      return this.gameMode === "cpu";
    },

    getCpuDifficulty: function () {
      return this.cpuDifficulty;
    },

    setGameMode: function (mode, difficulty) {
      this.gameMode = mode === "cpu" ? "cpu" : "2p";
      if (difficulty) {
        this.cpuDifficulty = difficulty;
      }
      for (let i = 0; i < MODE_SEQUENCE.length; i++) {
        const entry = MODE_SEQUENCE[i];
        if (
          entry.mode === this.gameMode &&
          (this.gameMode === "2p" || entry.difficulty === this.cpuDifficulty)
        ) {
          this._modeCursor = i;
          break;
        }
      }
      return this.getModeLabel();
    },

    cycleMode: function () {
      this._modeCursor = (this._modeCursor + 1) % MODE_SEQUENCE.length;
      const next = MODE_SEQUENCE[this._modeCursor];
      this.gameMode = next.mode;
      this.cpuDifficulty = next.difficulty;
      return next.label;
    },

    getModeLabel: function () {
      const current = MODE_SEQUENCE[this._modeCursor] || MODE_SEQUENCE[0];
      return current.label;
    },

    getStages: function () {
      return STAGES.slice();
    },

    getSelectedStage: function () {
      return STAGES[clampIndex(this.stageIndex, 0, STAGES.length - 1)] || STAGES[0];
    },

    selectStage: function (index) {
      this.stageIndex = clampIndex(index, 0, STAGES.length - 1);
      return this.getSelectedStage();
    },

    cycleStage: function (step) {
      const delta = typeof step === "number" && step !== 0 ? step : 1;
      const len = STAGES.length;
      this.stageIndex = ((this.stageIndex + delta) % len + len) % len;
      return this.getSelectedStage();
    },

    getStageLabel: function () {
      return "ARENA: " + this.getSelectedStage().name;
    },

    resolveStageForMatch: function () {
      const selected = this.getSelectedStage();
      if (selected.id !== "random" && selected.image) {
        return selected;
      }
      const playableStages = STAGES.filter(function (s) {
        return s.id !== "random" && Boolean(s.image);
      });
      return playableStages[Math.floor(Math.random() * playableStages.length)] || STAGES[0];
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
        p2Assets: this.loadedAssets.p2,
        gameMode: this.gameMode,
        cpuDifficulty: this.cpuDifficulty,
        stage: this.getSelectedStage()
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
