(function (MK) {
  "use strict";

  const KEY = "mk_save_v1";

  const ACHIEVEMENTS = Object.freeze([
    { id: "primeiro_commit", name: "PRIMEIRO COMMIT", desc: "Vença sua primeira luta" },
    { id: "sem_bugs", name: "SEM BUGS", desc: "Vença um round sem perder vida" },
    { id: "stack_overflow", name: "STACK OVERFLOW", desc: "Faça um combo de 10 golpes" },
    { id: "dev_senior", name: "DEV SÊNIOR", desc: "Tire 45 de vida num combo só" },
    { id: "fatal_error", name: "FATAL ERROR", desc: "Finalize um rival" },
    { id: "amizade", name: "MERGE SEM CONFLITOS", desc: "Na hora do FINALIZA, escolha a paz", secret: true },
    { id: "try_catch", name: "TRY / CATCH", desc: "Escape de um combo no meio" },
    { id: "debugger", name: "DEBUGGER", desc: "3 defesas perfeitas numa luta" },
    { id: "quebra_tudo", name: "QUEBROU O BUILD", desc: "Quebre 25 objetos", goal: 25, stat: "props" },
    { id: "cajuina", name: "SABOR DO PIAUÍ", desc: "Beba 10 cajuínas", goal: 10, stat: "cajuinas" },
    { id: "caramelo", name: "MELHOR AMIGO", desc: "Faça carinho no caramelo", secret: true },
    { id: "root", name: "ACESSO ROOT", desc: "Digite o código clássico", secret: true },
    { id: "erro_404", name: "ERRO 404", desc: "Ache a arena que não existe", secret: true },
    { id: "tcc", name: "TCC APROVADO", desc: "Zere o modo Arcade" },
    { id: "maratonista", name: "HORAS EXTRAS", desc: "5 vitórias seguidas na Sobrevivência" },
    { id: "full_stack", name: "FULL STACK", desc: "Vença com os 8 lutadores", goal: 8, stat: "winners" }
  ]);

  function fresh() {
    return {
      achievements: {},
      unlocks: {},
      stats: { fights: 0, wins: 0, props: 0, cajuinas: 0, bestCombo: 0, bestComboDamage: 0, bestSurvival: 0, arcadeClears: 0, fatals: 0 },
      winners: {},
      settings: { items: true, intros: true, turbo: false, roundsToWin: 2, roundTime: 99 }
    };
  }

  function load() {
    const base = fresh();
    try {
      const raw = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (raw && typeof raw === "object") {
        Object.keys(base).forEach(function (k) {
          if (raw[k] && typeof raw[k] === "object") {
            Object.assign(base[k], raw[k]);
          }
        });
      }
    } catch (_err) {
      // Navegação privada ou dado corrompido: começa do zero
    }
    return base;
  }

  const data = load();

  function persist() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (_err) {
      // Sem armazenamento: o progresso vale só até fechar a página
    }
  }

  const Save = {
    data: data,
    ACHIEVEMENTS: ACHIEVEMENTS,
    /** Chamado com { title, text } quando algo é liberado. */
    onToast: null,

    _toast: function (title, text) {
      if (typeof this.onToast === "function") {
        this.onToast({ title: title, text: text });
      }
    },

    award: function (id) {
      if (data.achievements[id]) {
        return false;
      }
      const a = ACHIEVEMENTS.filter(function (x) {
        return x.id === id;
      })[0];
      if (!a) {
        return false;
      }
      data.achievements[id] = Date.now();
      persist();
      this._toast("CONQUISTA!", a.name);
      return true;
    },

    has: function (id) {
      return Boolean(data.achievements[id]);
    },

    isUnlocked: function (key) {
      return Boolean(data.unlocks[key]);
    },

    unlock: function (key, label) {
      if (data.unlocks[key]) {
        return false;
      }
      data.unlocks[key] = true;
      persist();
      this._toast("LIBERADO!", label || key.toUpperCase());
      return true;
    },

    add: function (stat, amount) {
      data.stats[stat] = (data.stats[stat] || 0) + (amount === undefined ? 1 : amount);
      this._checkGoals();
      persist();
      return data.stats[stat];
    },

    best: function (stat, value) {
      if (value > (data.stats[stat] || 0)) {
        data.stats[stat] = value;
        persist();
        return true;
      }
      return false;
    },

    addWinner: function (characterId) {
      if (characterId) {
        data.winners[characterId] = (data.winners[characterId] || 0) + 1;
      }
      this._checkGoals();
      persist();
    },

    progress: function (a) {
      if (!a.goal) {
        return null;
      }
      const v = a.stat === "winners" ? Object.keys(data.winners).length : data.stats[a.stat] || 0;
      return Math.min(a.goal, v) + "/" + a.goal;
    },

    _checkGoals: function () {
      const self = this;
      ACHIEVEMENTS.forEach(function (a) {
        if (!a.goal || data.achievements[a.id]) {
          return;
        }
        const v = a.stat === "winners" ? Object.keys(data.winners).length : data.stats[a.stat] || 0;
        if (v >= a.goal) {
          self.award(a.id);
        }
      });
    },

    getSetting: function (key) {
      return data.settings[key];
    },

    setSetting: function (key, value) {
      data.settings[key] = value;
      persist();
    },

    /** Apaga conquistas, recordes e segredos (as opções ficam). */
    reset: function () {
      const clean = fresh();
      ["achievements", "unlocks", "stats", "winners"].forEach(function (k) {
        data[k] = clean[k];
      });
      persist();
    }
  };

  MK.Save = Save;
})((window.MortalKode = window.MortalKode || {}));
