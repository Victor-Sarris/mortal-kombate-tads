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
    p1_special: "KeyE",
    p1_super: "KeyQ",
    p1_taunt: "KeyR",

    p2_left: "ArrowLeft",
    p2_right: "ArrowRight",
    p2_up: "ArrowUp",
    p2_down: "ArrowDown",
    p2_punch: Object.freeze(["Numpad1", "KeyJ"]),
    p2_kick: Object.freeze(["Numpad2", "KeyK"]),
    p2_block: Object.freeze(["Numpad3", "KeyL"]),
    p2_special: Object.freeze(["Numpad0", "KeyU"]),
    p2_super: Object.freeze(["Numpad5", "KeyI"]),
    p2_taunt: Object.freeze(["Numpad4", "KeyO"]),

    restart: Object.freeze(["Enter", "NumpadEnter"]),
    back: "Escape"
  });

  const STAGES = Object.freeze([
    Object.freeze({
      id: "estacionamento",
      name: "ESTACIONAMENTO",
      image: "assets/cenarios/estacionamento.webp"
    }),
    Object.freeze({
      id: "estacionamento02",
      name: "ESTACIONAMENTO 02",
      image: "assets/cenarios/estacionamento02.webp"
    }),
    Object.freeze({
      id: "biblioteca",
      name: "BIBLIOTECA",
      image: "assets/cenarios/biblioteca.webp"
    }),
    Object.freeze({
      id: "igreja",
      name: "IGREJA",
      image: "assets/cenarios/igreja.webp"
    }),
    Object.freeze({
      id: "servidores",
      name: "SALA 404",
      image: "assets/cenarios/servidores.webp",
      unlock: "sala404"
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
    Object.freeze({ mode: "cpu", difficulty: "hard", label: "CPU: DIFÍCIL" }),
    Object.freeze({ mode: "arcade", difficulty: "easy", label: "MODO: ARCADE" }),
    Object.freeze({ mode: "survival", difficulty: "easy", label: "SOBREVIVÊNCIA" }),
    Object.freeze({ mode: "training", difficulty: "medium", label: "MODO: TREINO" })
  ]);

  const MODES = Object.freeze(["2p", "cpu", "arcade", "survival", "training"]);

  function stageUnlocked(stage) {
    return !stage.unlock || Boolean(MK.Save && MK.Save.isUnlocked(stage.unlock));
  }

  /** Singleton global (equivalente ao autoload src/GameManager.gd). */
  const GameManager = {
    roster: [],
    characterCatalog: [],
    p1Index: 0,
    p2Index: 1,
    p1Skin: 0,
    p2Skin: 0,
    roundsToWin: 2,
    roundTime: 99,
    onlineRulesOverride: null,
    /** Verdadeiro na última luta do Arcade: o P2 vira o BUG.EXE. */
    bossFight: false,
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
      this.applyMatchSettings();

      const keys = Object.keys(INPUT_MAP);
      for (let i = 0; i < keys.length; i++) {
        const action = keys[i];
        inputManager.registerAction(action, INPUT_MAP[action]);
      }
    },

    setOnlineMatchRules: function (rules) {
      if (!rules || typeof rules !== "object") {
        this.onlineRulesOverride = null;
        this.applyMatchSettings();
        return;
      }
      const r = Number(rules.roundsToWin);
      const t = Number(rules.roundTime);
      this.onlineRulesOverride = {
        roundsToWin: r === 1 || r === 2 || r === 3 ? r : 2,
        roundTime: t === 0 || t === 60 || t === 99 ? t : 99,
        items: rules.items !== false,
        intros: rules.intros !== false
      };
      this.applyMatchSettings();
    },

    getMatchRule: function (key) {
      if (!this._isOffline() && this.onlineRulesOverride && typeof this.onlineRulesOverride[key] === "boolean") {
        return this.onlineRulesOverride[key];
      }
      return !MK.Save || typeof MK.Save.getSetting !== "function" || MK.Save.getSetting(key) !== false;
    },

    applyMatchSettings: function () {
      if (!this._isOffline() && this.onlineRulesOverride) {
        this.roundsToWin = this.onlineRulesOverride.roundsToWin;
        this.roundTime = this.onlineRulesOverride.roundTime;
        return;
      }
      if (this._isOffline()) {
        this.onlineRulesOverride = null;
      }
      const savedRounds = MK.Save && typeof MK.Save.getSetting === "function"
        ? Number(MK.Save.getSetting("roundsToWin"))
        : 2;
      const savedTime = MK.Save && typeof MK.Save.getSetting === "function"
        ? Number(MK.Save.getSetting("roundTime"))
        : 99;
      const validRounds = savedRounds === 1 || savedRounds === 2 || savedRounds === 3 ? savedRounds : 2;
      const validTime = savedTime === 0 || savedTime === 60 || savedTime === 99 ? savedTime : 99;
      this.roundsToWin = this.isSurvival() ? 1 : validRounds;
      this.roundTime = validTime;
    },

    getRoundTime: function () {
      return this.roundTime === 0 || this.roundTime === 60 || this.roundTime === 99
        ? this.roundTime
        : 99;
    },

    /** Modos em que o P2 é controlado pelo computador e escolhido sozinho. */
    isCpuMode: function () {
      return this.gameMode === "cpu" || this.isCampaignMode();
    },

    _isOffline: function () {
      return !(MK.NetworkManager && MK.NetworkManager.isOnline());
    },

    isCampaignMode: function () {
      return this._isOffline() && (this.gameMode === "arcade" || this.gameMode === "survival");
    },

    isSurvival: function () {
      return this._isOffline() && this.gameMode === "survival";
    },

    isTraining: function () {
      return this._isOffline() && this.gameMode === "training";
    },

    getCpuDifficulty: function () {
      return this.cpuDifficulty;
    },

    setGameMode: function (mode, difficulty) {
      this.gameMode = MODES.indexOf(mode) !== -1 ? mode : "2p";
      if (difficulty) {
        this.cpuDifficulty = difficulty;
      }
      for (let i = 0; i < MODE_SEQUENCE.length; i++) {
        const entry = MODE_SEQUENCE[i];
        if (
          entry.mode === this.gameMode &&
          (this.gameMode !== "cpu" || entry.difficulty === this.cpuDifficulty)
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
      do {
        this.stageIndex = ((this.stageIndex + delta) % len + len) % len;
      } while (!stageUnlocked(STAGES[this.stageIndex]));
      return this.getSelectedStage();
    },

    selectStageById: function (id) {
      for (let i = 0; i < STAGES.length; i++) {
        if (STAGES[i].id === id) {
          return this.selectStage(i);
        }
      }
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
        return s.id !== "random" && Boolean(s.image) && stageUnlocked(s);
      });
      return playableStages[Math.floor(Math.random() * playableStages.length)] || STAGES[0];
    },

    selectCharacter: function (playerNum, index, skinIndex) {
      if (this.roster.length === 0) {
        return null;
      }
      const clamped = clampIndex(index, 0, this.roster.length - 1);
      const base = this.characterCatalog[clamped] || null;
      const entry =
        base && MK.CharacterRoster
          ? MK.CharacterRoster.getSkin(base, skinIndex)
          : base;
      const skin = entry ? entry.skinIndex | 0 : 0;

      if (playerNum === 1) {
        this.p1Index = clamped;
        this.p1Skin = skin;
        this.selectedCharacters.p1 = entry;
      } else if (playerNum === 2) {
        this.p2Index = clamped;
        this.p2Skin = skin;
        this.selectedCharacters.p2 = entry;
      }

      return entry;
    },

    getSelectedCharacter: function (playerNum) {
      const entry = playerNum === 2 ? this.selectedCharacters.p2 : this.selectedCharacters.p1;
      if (playerNum === 2 && this.bossFight && entry) {
        return Object.assign({}, entry, { name: "BUG.EXE", fx: "glitch", color: "#8a2be2", accentColor: "#7dff8b" });
      }
      return entry;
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
        p1Skin: this.p1Skin,
        p2Skin: this.p2Skin,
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

    /** Ficha do lutador com a cor e o especial da skin escolhida (atributos iguais). */
    _dataWithSkin: function (index, entry) {
      const data = this.roster[clampIndex(index, 0, this.roster.length - 1)];
      if (!data || !entry || !entry.skinIndex) {
        return data;
      }
      return Object.assign(Object.create(Object.getPrototypeOf(data)), data, {
        color: entry.color,
        specialName: entry.specialName
      });
    },

    p1Data: function () {
      return this._dataWithSkin(this.p1Index, this.selectedCharacters.p1);
    },

    p2Data: function () {
      const data = this._dataWithSkin(this.p2Index, this.selectedCharacters.p2);
      if (this.bossFight && data) {
        return Object.assign(Object.create(Object.getPrototypeOf(data)), data, {
          isBoss: true,
          displayName: "BUG.EXE",
          color: "#8a2be2",
          maxHealth: 125,
          walkSpeed: data.walkSpeed + 15
        });
      }
      return data;
    }
  };

  MK.GameManager = GameManager;
})((window.MortalKode = window.MortalKode || {}));
