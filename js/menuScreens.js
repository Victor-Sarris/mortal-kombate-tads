(function (MK) {
  "use strict";

  const MAIN_MENU_ITEMS = Object.freeze([
    {
      id: "2p",
      label: "2P LOCAL",
      badge: "1V1",
      tag: "MESMO TECLADO OU 2 CONTROLES",
      desc: "Duelo clássico entre dois jogadores no mesmo dispositivo. Configure rounds, tempo e modo turbo antes de escolher os lutadores.",
      nextStep: "REGRAS -> LUTADORES"
    },
    {
      id: "cpu",
      label: "VS CPU",
      badge: "1P",
      tag: "COMBATE CONTRA IA",
      desc: "Enfrente a inteligência artificial escolhendo nível de dificuldade, número de rounds e tempo do combate.",
      nextStep: "DIFICULDADE -> LUTADORES"
    },
    {
      id: "arcade",
      label: "ARCADE",
      badge: "TORRE",
      tag: "CAMPANHA CLÁSSICA",
      desc: "Suba a torre do IFPI enfrentando rivais cada vez mais difíceis até o chefe final BUG.EXE.",
      nextStep: "DIFICULDADE -> LUTADORES"
    },
    {
      id: "survival",
      label: "SOBREVIVÊNCIA",
      badge: "1 ROUND",
      tag: "RESISTÊNCIA CONTÍNUA",
      desc: "Vença o máximo de lutas seguidas em 1 round carregando a vida restante de um combate para o próximo.",
      nextStep: "DIFICULDADE -> LUTADORES"
    },
    {
      id: "online",
      label: "ONLINE 1V1",
      badge: "WSS",
      tag: "MULTIPLAYER EM TEMPO REAL",
      desc: "Crie uma sala com código de 4 caracteres ou entre na sala de um amigo pelo servidor WebSocket (Fly.io).",
      nextStep: "LOBBY -> LUTADORES"
    },
    {
      id: "training",
      label: "TREINO",
      badge: "LAB",
      tag: "HITBOXES & FRAME ADVANTAGE",
      desc: "Pratique combos, veja áreas de golpe e analise vantagem em frames (on hit e on block) com barra infinita.",
      nextStep: "DIRETO PARA LUTADORES"
    },
    {
      id: "extras",
      label: "EXTRAS",
      badge: "GOLPES",
      tag: "MANUAL, CONQUISTAS E RECORDES",
      desc: "Consulte a lista completa de combos e especiais, acompanhe suas conquistas e veja seus melhores recordes.",
      nextStep: "PAINEL DE EXTRAS"
    },
    {
      id: "options",
      label: "OPÇÕES",
      badge: "CONFIG",
      tag: "PREFERÊNCIAS DO JOGO",
      desc: "Ajuste itens na arena, intros de entrada, modo turbo e gerenciamento de dados salvos.",
      nextStep: "PAINEL DE OPÇÕES"
    }
  ]);

  const DIFF_ORDER = Object.freeze(["easy", "medium", "hard"]);
  const DIFF_LABELS = Object.freeze({ easy: "FÁCIL", medium: "MÉDIO", hard: "DIFÍCIL" });
  const ROUNDS_ORDER = Object.freeze([1, 2, 3]);
  const ROUNDS_LABELS = Object.freeze({
    1: "MD1 (1 VITÓRIA)",
    2: "MD3 (2 VITÓRIAS)",
    3: "MD5 (3 VITÓRIAS)"
  });
  const TIME_ORDER = Object.freeze([60, 99, 0]);
  const TIME_LABELS = Object.freeze({
    60: "60 SEGUNDOS",
    99: "99 SEGUNDOS",
    0: "∞ INFINITO"
  });

  const MODE_TITLES = Object.freeze({
    "2p": "2P LOCAL",
    cpu: "VS CPU",
    arcade: "MODO ARCADE",
    survival: "SOBREVIVÊNCIA"
  });

  function formatCurrentRulesSummary() {
    const save = MK.Save;
    const rounds = save ? Number(save.getSetting("roundsToWin")) || 2 : 2;
    const time = save ? Number(save.getSetting("roundTime")) : 99;
    const turbo = save && Boolean(save.getSetting("turbo"));
    const md = rounds === 1 ? "MD1" : rounds === 3 ? "MD5" : "MD3";
    const tLabel = time === 0 ? "∞" : (time === 60 ? "60S" : "99S");
    return md + " · " + tLabel + (turbo ? " · TURBO" : "");
  }

  /** Menu Principal vertical estilo arcade (entre Welcome e Regras/Seleção). */
  class MainMenuScreen {
    constructor(options) {
      const cfg = options || {};
      this.stage = cfg.stage || document.getElementById("stage");
      this.audio = cfg.audio || null;
      this.onSelectMode = typeof cfg.onSelectMode === "function" ? cfg.onSelectMode : null;
      this.onBack = typeof cfg.onBack === "function" ? cfg.onBack : null;

      this._active = false;
      this._selectedIndex = 0;
      this._itemEls = [];
      this._boundKeyDown = this._handleKeyDown.bind(this);

      this.container = this._mount();
    }

    _mount() {
      if (!this.stage) {
        return null;
      }
      let root = document.getElementById("main-menu-screen");
      if (!root) {
        root = document.createElement("section");
        root.id = "main-menu-screen";
        root.className = "mk-screen is-hidden";
        root.setAttribute("aria-label", "Menu Principal");
        this.stage.appendChild(root);
      }
      root.innerHTML =
        '<div class="mk-screen-top">' +
        '  <button type="button" class="mk-screen-btn" id="mm-btn-back">ESC: INÍCIO</button>' +
        '  <div class="mk-screen-title-wrap">' +
        '    <span class="mk-screen-kicker">MORTAL-KODE · TADS EDITION</span>' +
        '    <h2 class="mk-screen-title">MENU PRINCIPAL</h2>' +
        "  </div>" +
        '  <button type="button" class="mk-screen-btn" id="mm-btn-sfx">SOM: LIGADO</button>' +
        "</div>" +
        '<div class="mk-menu-body">' +
        '  <div class="mk-menu-list" id="mm-list" role="menu"></div>' +
        '  <aside class="mk-menu-preview" id="mm-preview">' +
        '    <div>' +
        '      <span class="mk-preview-tag" id="mm-preview-tag"></span>' +
        '      <h3 class="mk-preview-title" id="mm-preview-title"></h3>' +
        '      <p class="mk-preview-desc" id="mm-preview-desc"></p>' +
        "    </div>" +
        '    <div class="mk-preview-meta">' +
        '      <div class="mk-preview-meta-row"><span>FLUXO</span><span class="mk-preview-meta-val" id="mm-preview-flow"></span></div>' +
        '      <div class="mk-preview-meta-row"><span>REGRAS ATUAIS</span><span class="mk-preview-meta-val" id="mm-preview-rules"></span></div>' +
        "    </div>" +
        "  </aside>" +
        "</div>" +
        '<div class="mk-screen-foot">' +
        '  <span>↑↓ NAVEGAR · ENTER CONFIRMAR</span>' +
        '  <span>ESC VOLTAR · M SOM</span>' +
        "</div>";

      this.backBtn = root.querySelector("#mm-btn-back");
      this.sfxBtn = root.querySelector("#mm-btn-sfx");
      this.listEl = root.querySelector("#mm-list");
      this.previewTag = root.querySelector("#mm-preview-tag");
      this.previewTitle = root.querySelector("#mm-preview-title");
      this.previewDesc = root.querySelector("#mm-preview-desc");
      this.previewFlow = root.querySelector("#mm-preview-flow");
      this.previewRules = root.querySelector("#mm-preview-rules");

      const self = this;
      this.backBtn.addEventListener("click", function () {
        self._triggerBack();
      });
      this.sfxBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (self.audio) {
          self.audio.toggle();
          self.syncSfxLabel();
        }
      });

      this._itemEls = MAIN_MENU_ITEMS.map(function (item, idx) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mk-menu-item";
        btn.dataset.mode = item.id;
        btn.setAttribute("role", "menuitem");
        btn.innerHTML =
          '<span class="mk-menu-item-label"><span class="mk-menu-arrow">▶</span><span>' +
          item.label +
          '</span></span><span class="mk-menu-badge">' +
          item.badge +
          "</span>";
        btn.addEventListener("mouseenter", function () {
          if (self._selectedIndex !== idx) {
            self._selectedIndex = idx;
            self._renderSelection(true);
          }
        });
        btn.addEventListener("click", function () {
          self._selectedIndex = idx;
          self._renderSelection(false);
          self._confirmCurrent();
        });
        self.listEl.appendChild(btn);
        return btn;
      });

      return root;
    }

    isActive() {
      return this._active;
    }

    show() {
      if (!this.container) {
        return;
      }
      this._active = true;
      this.container.classList.remove("is-hidden", "is-entering");
      void this.container.offsetWidth;
      this.container.classList.add("is-entering");
      this.syncSfxLabel();
      this._renderSelection(false);
      window.addEventListener("keydown", this._boundKeyDown, true);
      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("select");
      }
    }

    hide() {
      this._active = false;
      window.removeEventListener("keydown", this._boundKeyDown, true);
      if (this.container) {
        this.container.classList.add("is-hidden");
        this.container.classList.remove("is-entering");
      }
    }

    syncSfxLabel() {
      if (!this.sfxBtn || !this.audio) {
        return;
      }
      this.sfxBtn.textContent = this.audio.getSoundLabel();
    }

    _renderSelection(playSound) {
      const item = MAIN_MENU_ITEMS[this._selectedIndex] || MAIN_MENU_ITEMS[0];
      for (let i = 0; i < this._itemEls.length; i++) {
        this._itemEls[i].classList.toggle("is-selected", i === this._selectedIndex);
      }
      if (this.previewTag) this.previewTag.textContent = item.tag;
      if (this.previewTitle) this.previewTitle.textContent = item.label;
      if (this.previewDesc) this.previewDesc.textContent = item.desc;
      if (this.previewFlow) this.previewFlow.textContent = item.nextStep;
      if (this.previewRules) {
        this.previewRules.textContent =
          item.id === "online"
            ? "FLY.IO · WSS · 60HZ"
            : item.id === "training"
              ? "VIDA/BARRA ∞ · FRAME ADV"
              : formatCurrentRulesSummary();
      }
      if (playSound && this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(1);
      }
    }

    _confirmCurrent() {
      const item = MAIN_MENU_ITEMS[this._selectedIndex] || MAIN_MENU_ITEMS[0];
      if (this.audio && typeof this.audio.playSelect === "function") {
        this.audio.playSelect(1);
      }
      if (this.onSelectMode) {
        this.onSelectMode(item.id);
      }
    }

    _triggerBack() {
      if (this.audio && typeof this.audio.playCancel === "function") {
        this.audio.playCancel();
      }
      this.hide();
      if (this.onBack) {
        this.onBack();
      }
    }

    _handleKeyDown(ev) {
      if (!this._active || ev.ctrlKey || ev.metaKey || ev.altKey) {
        return;
      }
      if (
        (MK.Extras && MK.Extras.isOpen()) ||
        (MK.NetworkManager && MK.NetworkManager.isModalOpen && MK.NetworkManager.isModalOpen())
      ) {
        return;
      }
      const code = ev.code;
      const len = MAIN_MENU_ITEMS.length;
      if (code === "ArrowUp" || code === "KeyW") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex - 1 + len) % len;
        this._renderSelection(true);
      } else if (code === "ArrowDown" || code === "KeyS") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex + 1) % len;
        this._renderSelection(true);
      } else if (code === "Enter" || code === "NumpadEnter" || code === "Space" || code === "KeyF" || code === "KeyJ") {
        ev.preventDefault();
        if (!ev.repeat) {
          this._confirmCurrent();
        }
      } else if (code === "Escape") {
        ev.preventDefault();
        if (!ev.repeat) {
          this._triggerBack();
        }
      }
    }
  }

  /** Tela de Dificuldade e Regras de Partida (MD1/MD3/MD5, Tempo 60/99/∞, Turbo, Itens, Intros). */
  class MatchRulesScreen {
    constructor(options) {
      const cfg = options || {};
      this.stage = cfg.stage || document.getElementById("stage");
      this.audio = cfg.audio || null;
      this.onContinue = typeof cfg.onContinue === "function" ? cfg.onContinue : null;
      this.onBack = typeof cfg.onBack === "function" ? cfg.onBack : null;

      this._active = false;
      this._mode = "2p";
      this._selectedIndex = 0;
      this._rows = [];
      this._boundKeyDown = this._handleKeyDown.bind(this);

      this.container = this._mount();
    }

    _mount() {
      if (!this.stage) {
        return null;
      }
      let root = document.getElementById("match-rules-screen");
      if (!root) {
        root = document.createElement("section");
        root.id = "match-rules-screen";
        root.className = "mk-screen is-hidden";
        root.setAttribute("aria-label", "Regras da Partida");
        this.stage.appendChild(root);
      }
      root.innerHTML =
        '<div class="mk-screen-top">' +
        '  <button type="button" class="mk-screen-btn" id="mr-btn-back">ESC: MENU</button>' +
        '  <div class="mk-screen-title-wrap">' +
        '    <span class="mk-screen-kicker" id="mr-kicker">CONFIGURAR PARTIDA</span>' +
        '    <h2 class="mk-screen-title" id="mr-title">REGRAS DA LUTA</h2>' +
        "  </div>" +
        '  <button type="button" class="mk-screen-btn" id="mr-btn-sfx">SOM: LIGADO</button>' +
        "</div>" +
        '<div class="mk-rules-body" id="mr-body"></div>' +
        '<div class="mk-screen-foot">' +
        '  <span>↑↓ OPÇÃO · ←→ ALTERAR · ENTER CONTINUAR</span>' +
        '  <span>ESC VOLTAR AO MENU</span>' +
        "</div>";

      this.backBtn = root.querySelector("#mr-btn-back");
      this.sfxBtn = root.querySelector("#mr-btn-sfx");
      this.kickerEl = root.querySelector("#mr-kicker");
      this.titleEl = root.querySelector("#mr-title");
      this.bodyEl = root.querySelector("#mr-body");

      const self = this;
      this.backBtn.addEventListener("click", function () {
        self._triggerBack();
      });
      this.sfxBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (self.audio) {
          self.audio.toggle();
          self.syncSfxLabel();
        }
      });

      return root;
    }

    isActive() {
      return this._active;
    }

    show(mode) {
      if (!this.container) {
        return;
      }
      this._mode = mode || (MK.GameManager ? MK.GameManager.gameMode : "2p");
      this._active = true;
      this._selectedIndex = 0;
      if (this.kickerEl) {
        this.kickerEl.textContent = (MODE_TITLES[this._mode] || "PARTIDA") + " · CONFIGURAÇÃO";
      }
      if (this.titleEl) {
        this.titleEl.textContent = this._mode === "2p" ? "REGRAS DA PARTIDA" : "DIFICULDADE & REGRAS";
      }
      this.container.classList.remove("is-hidden", "is-entering");
      void this.container.offsetWidth;
      this.container.classList.add("is-entering");
      this.syncSfxLabel();
      this._renderRows();
      window.addEventListener("keydown", this._boundKeyDown, true);
    }

    hide() {
      this._active = false;
      window.removeEventListener("keydown", this._boundKeyDown, true);
      if (this.container) {
        this.container.classList.add("is-hidden");
        this.container.classList.remove("is-entering");
      }
    }

    syncSfxLabel() {
      if (!this.sfxBtn || !this.audio) {
        return;
      }
      this.sfxBtn.textContent = this.audio.getSoundLabel();
    }

    _buildRowDefs() {
      const gm = MK.GameManager;
      const save = MK.Save;
      const rows = [];

      if (this._mode === "cpu" || this._mode === "arcade" || this._mode === "survival") {
        rows.push({
          id: "difficulty",
          label: "DIFICULDADE CPU",
          getValue: function () {
            const d = gm ? gm.cpuDifficulty : "medium";
            return DIFF_LABELS[d] || "MÉDIO";
          },
          step: function (dir) {
            if (!gm) return;
            const cur = DIFF_ORDER.indexOf(gm.cpuDifficulty);
            const next = DIFF_ORDER[((cur < 0 ? 1 : cur) + dir + DIFF_ORDER.length) % DIFF_ORDER.length];
            gm.setGameMode(gm.gameMode, next);
          }
        });
      }

      if (this._mode !== "survival") {
        rows.push({
          id: "rounds",
          label: "ROUNDS",
          getValue: function () {
            const r = save ? Number(save.getSetting("roundsToWin")) || 2 : 2;
            return ROUNDS_LABELS[r] || ROUNDS_LABELS[2];
          },
          step: function (dir) {
            if (!save) return;
            const curVal = Number(save.getSetting("roundsToWin")) || 2;
            const cur = ROUNDS_ORDER.indexOf(curVal);
            const next = ROUNDS_ORDER[((cur < 0 ? 1 : cur) + dir + ROUNDS_ORDER.length) % ROUNDS_ORDER.length];
            save.setSetting("roundsToWin", next);
            if (gm && typeof gm.applyMatchSettings === "function") {
              gm.applyMatchSettings();
            }
          }
        });
      }

      rows.push({
        id: "time",
        label: "TEMPO DO ROUND",
        getValue: function () {
          const t = save ? Number(save.getSetting("roundTime")) : 99;
          return TIME_LABELS[t] !== undefined ? TIME_LABELS[t] : TIME_LABELS[99];
        },
        step: function (dir) {
          if (!save) return;
          const curVal = Number(save.getSetting("roundTime"));
          const cur = TIME_ORDER.indexOf(curVal);
          const next = TIME_ORDER[((cur < 0 ? 1 : cur) + dir + TIME_ORDER.length) % TIME_ORDER.length];
          save.setSetting("roundTime", next);
          if (gm && typeof gm.applyMatchSettings === "function") {
            gm.applyMatchSettings();
          }
        }
      });

      rows.push({
        id: "turbo",
        label: "MODO TURBO",
        getValue: function () {
          return save && save.getSetting("turbo") ? "LIGADO (+25%)" : "DESLIGADO";
        },
        step: function () {
          if (!save) return;
          save.setSetting("turbo", !save.getSetting("turbo"));
        }
      });

      rows.push({
        id: "items",
        label: "ITENS NA ARENA",
        getValue: function () {
          return !save || save.getSetting("items") !== false ? "LIGADO" : "DESLIGADO";
        },
        step: function () {
          if (!save) return;
          save.setSetting("items", save.getSetting("items") === false);
        }
      });

      rows.push({
        id: "intros",
        label: "INTROS DE LUTA",
        getValue: function () {
          return !save || save.getSetting("intros") !== false ? "LIGADO" : "DESLIGADO";
        },
        step: function () {
          if (!save) return;
          save.setSetting("intros", save.getSetting("intros") === false);
        }
      });

      rows.push({ id: "continue", isCta: true, label: "CONTINUAR → ESCOLHER LUTADORES" });
      return rows;
    }

    _renderRows() {
      if (!this.bodyEl) {
        return;
      }
      this._rows = this._buildRowDefs();
      if (this._selectedIndex >= this._rows.length) {
        this._selectedIndex = this._rows.length - 1;
      }
      this.bodyEl.innerHTML = "";
      const self = this;

      this._rows.forEach(function (row, idx) {
        if (row.isCta) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "mk-rule-cta" + (idx === self._selectedIndex ? " is-selected" : "");
          btn.textContent = row.label;
          btn.addEventListener("mouseenter", function () {
            if (self._selectedIndex !== idx) {
              self._selectedIndex = idx;
              self._highlightSelected(true);
            }
          });
          btn.addEventListener("click", function () {
            self._triggerContinue();
          });
          self.bodyEl.appendChild(btn);
          row._el = btn;
          return;
        }

        const wrap = document.createElement("div");
        wrap.className = "mk-rule-row" + (idx === self._selectedIndex ? " is-selected" : "");
        wrap.innerHTML =
          '<span class="mk-rule-label">' +
          row.label +
          "</span>" +
          '<div class="mk-rule-controls">' +
          '  <button type="button" class="mk-rule-step" data-dir="-1" aria-label="Anterior">◀</button>' +
          '  <span class="mk-rule-value">' +
          row.getValue() +
          "</span>" +
          '  <button type="button" class="mk-rule-step" data-dir="1" aria-label="Próximo">▶</button>' +
          "</div>";

        const valEl = wrap.querySelector(".mk-rule-value");
        row._el = wrap;
        row._valEl = valEl;

        wrap.addEventListener("mouseenter", function () {
          if (self._selectedIndex !== idx) {
            self._selectedIndex = idx;
            self._highlightSelected(true);
          }
        });
        wrap.addEventListener("click", function (ev) {
          const stepBtn = ev.target && ev.target.closest ? ev.target.closest(".mk-rule-step") : null;
          const dir = stepBtn ? parseInt(stepBtn.dataset.dir, 10) || 1 : 1;
          self._selectedIndex = idx;
          self._stepRow(row, dir);
        });
        self.bodyEl.appendChild(wrap);
      });
    }

    _highlightSelected(playSound) {
      for (let i = 0; i < this._rows.length; i++) {
        if (this._rows[i]._el) {
          this._rows[i]._el.classList.toggle("is-selected", i === this._selectedIndex);
        }
      }
      if (playSound && this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(1);
      }
    }

    _stepRow(row, dir) {
      if (!row || typeof row.step !== "function") {
        return;
      }
      row.step(dir);
      if (row._valEl) {
        row._valEl.textContent = row.getValue();
      }
      this._highlightSelected(false);
      if (this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(1);
      }
    }

    _triggerContinue() {
      if (MK.GameManager && typeof MK.GameManager.applyMatchSettings === "function") {
        MK.GameManager.applyMatchSettings();
      }
      if (this.audio && typeof this.audio.playSelect === "function") {
        this.audio.playSelect(1);
      }
      this.hide();
      if (this.onContinue) {
        this.onContinue(this._mode);
      }
    }

    _triggerBack() {
      if (this.audio && typeof this.audio.playCancel === "function") {
        this.audio.playCancel();
      }
      this.hide();
      if (this.onBack) {
        this.onBack();
      }
    }

    _handleKeyDown(ev) {
      if (!this._active || ev.ctrlKey || ev.metaKey || ev.altKey) {
        return;
      }
      if (MK.Extras && MK.Extras.isOpen()) {
        return;
      }
      const code = ev.code;
      const len = this._rows.length;
      const current = this._rows[this._selectedIndex];
      if (code === "ArrowUp" || code === "KeyW") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex - 1 + len) % len;
        this._highlightSelected(true);
      } else if (code === "ArrowDown" || code === "KeyS") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex + 1) % len;
        this._highlightSelected(true);
      } else if (code === "ArrowLeft" || code === "KeyA") {
        ev.preventDefault();
        if (current && !current.isCta) {
          this._stepRow(current, -1);
        }
      } else if (code === "ArrowRight" || code === "KeyD") {
        ev.preventDefault();
        if (current && !current.isCta) {
          this._stepRow(current, 1);
        }
      } else if (code === "Enter" || code === "NumpadEnter" || code === "Space" || code === "KeyF" || code === "KeyJ") {
        ev.preventDefault();
        if (!ev.repeat) {
          if (current && current.isCta) {
            this._triggerContinue();
          } else {
            this._triggerContinue();
          }
        }
      } else if (code === "Escape") {
        ev.preventDefault();
        if (!ev.repeat) {
          this._triggerBack();
        }
      }
    }
  }

  const STAGE_DESCRIPTIONS = Object.freeze({
    estacionamento: "ASFALTO DO CAMPUS · CLÁSSICO DOS DUELOS PÓS-AULA.",
    estacionamento02: "SETOR NOTURNO · LUZES ALTAS E ESPAÇO ABERTO.",
    biblioteca: "SILÊNCIO QUEBRADO · ESTANTES E CLIMA TENSO.",
    igreja: "VITRAIS ANTIGOS · ARENA DE ALTA PRESSÃO.",
    servidores: "SALA 404 · RACKS EM CURTO-CIRCUITO DO CHEFE.",
    random: "SORTEIA AUTOMATICAMENTE UMA ARENA DESBLOQUEADA."
  });

  function triggerScreenTransition(el) {
    if (!el || !el.classList) {
      return;
    }
    el.classList.remove("mk-transition-in");
    void el.offsetWidth;
    el.classList.add("mk-transition-in");
  }

  /**
   * Tela dedicada de Escolha de Arena em tela cheia após travar os lutadores.
   */
  class StageSelectScreen {
    constructor(options) {
      this.stage = options.stage;
      this.audio = options.audio || null;
      this.onConfirm = options.onConfirm || null;
      this.onBack = options.onBack || null;

      this._active = false;
      this._transitioning = false;
      this._sessionToken = 0;
      this._selectedIndex = 0;
      this._stages = [];
      this._cards = [];
      this._preloadPromise = null;

      this._boundKeyDown = this._handleKeyDown.bind(this);
      this._mount();
    }

    _mount() {
      const root = document.createElement("section");
      root.id = "stage-select-screen";
      root.className = "mk-screen mk-stage-screen is-hidden";
      root.setAttribute("aria-label", "Escolha de Arena");

      root.innerHTML =
        '<header class="mk-screen-top">' +
        '  <button type="button" class="mk-screen-btn" id="ss-btn-back">← LUTADORES</button>' +
        '  <div class="mk-screen-title-wrap">' +
        '    <span class="mk-screen-kicker" id="ss-kicker">COMBATE PRONTO</span>' +
        '    <h2 class="mk-screen-title">ESCOLHA DE ARENA</h2>' +
        "  </div>" +
        '  <button type="button" class="mk-screen-btn" id="ss-btn-sfx">SOM: ON</button>' +
        "</header>" +
        '<div class="mk-stage-body">' +
        '  <div class="mk-stage-hero" id="ss-hero">' +
        '    <div class="mk-stage-hero-bg" id="ss-hero-bg"></div>' +
        '    <div class="mk-stage-hero-shade"></div>' +
        '    <div class="mk-stage-random-mark" aria-hidden="true">?</div>' +
        '    <div class="mk-stage-hero-top">' +
        '      <span class="mk-stage-matchup" id="ss-matchup">P1 VS P2</span>' +
        '      <span class="mk-stage-rules-pill" id="ss-rules-pill">MD3 · 99s</span>' +
        "    </div>" +
        '    <div class="mk-stage-hero-bottom">' +
        '      <div class="mk-stage-hero-info">' +
        '        <h3 class="mk-stage-name" id="ss-name">ESTACIONAMENTO</h3>' +
        '        <p class="mk-stage-desc" id="ss-desc"></p>' +
        "      </div>" +
        '      <span class="mk-stage-lock-badge" id="ss-lock-badge">BLOQUEADA</span>' +
        '      <button type="button" class="mk-stage-confirm-btn" id="ss-btn-confirm">LUTAR ▶</button>' +
        "    </div>" +
        "  </div>" +
        '  <div class="mk-stage-strip" id="ss-strip" role="listbox" aria-label="Arenas disponíveis"></div>' +
        "</div>" +
        '<div class="mk-stage-vs" id="ss-vs" aria-live="polite">' +
        '  <div class="mk-stage-vs-fighters">' +
        '    <span id="ss-vs-p1">P1</span>' +
        '    <span class="mk-stage-vs-badge">VS</span>' +
        '    <span id="ss-vs-p2">P2</span>' +
        "  </div>" +
        '  <div class="mk-stage-vs-arena" id="ss-vs-arena">ARENA</div>' +
        "</div>" +
        '<footer class="mk-screen-foot">' +
        "  <span>◀ ▶ ESCOLHER ARENA · ENTER CONFIRMAR</span>" +
        "  <span>ESC VOLTAR AOS LUTADORES</span>" +
        "</footer>";

      this.container = root;
      this.kickerEl = root.querySelector("#ss-kicker");
      this.sfxBtn = root.querySelector("#ss-btn-sfx");
      this.backBtn = root.querySelector("#ss-btn-back");
      this.heroEl = root.querySelector("#ss-hero");
      this.heroBgEl = root.querySelector("#ss-hero-bg");
      this.matchupEl = root.querySelector("#ss-matchup");
      this.rulesPillEl = root.querySelector("#ss-rules-pill");
      this.nameEl = root.querySelector("#ss-name");
      this.descEl = root.querySelector("#ss-desc");
      this.lockBadgeEl = root.querySelector("#ss-lock-badge");
      this.confirmBtn = root.querySelector("#ss-btn-confirm");
      this.stripEl = root.querySelector("#ss-strip");
      this.vsEl = root.querySelector("#ss-vs");
      this.vsP1El = root.querySelector("#ss-vs-p1");
      this.vsP2El = root.querySelector("#ss-vs-p2");
      this.vsArenaEl = root.querySelector("#ss-vs-arena");

      const self = this;
      this.backBtn.addEventListener("click", function () {
        self._triggerBack();
      });
      this.sfxBtn.addEventListener("click", function () {
        if (self.audio && typeof self.audio.toggle === "function") {
          self.audio.toggle();
        }
        self.syncSfxLabel();
      });
      this.confirmBtn.addEventListener("click", function () {
        self._confirmStage();
      });

      if (this.stage) {
        this.stage.appendChild(root);
      }
    }

    isActive() {
      return this._active;
    }

    isTransitioning() {
      return this._active && this._transitioning;
    }

    syncSfxLabel() {
      if (!this.sfxBtn) return;
      const muted = Boolean(this.audio && this.audio.muted);
      this.sfxBtn.textContent = muted ? "SOM: OFF" : "SOM: ON";
    }

    _isStageUnlocked(stage) {
      if (!stage || !stage.unlock) {
        return true;
      }
      return Boolean(MK.Save && typeof MK.Save.isUnlocked === "function" && MK.Save.isUnlocked(stage.unlock));
    }

    _buildRulesSummary() {
      const gm = MK.GameManager;
      if (!gm) return "";
      if (typeof gm.isTraining === "function" && gm.isTraining()) {
        return "MODO TREINO · TEMPO ∞";
      }
      const rounds = gm.roundsToWin === 1 ? "MD1" : gm.roundsToWin === 3 ? "MD5" : "MD3";
      const rt = typeof gm.getRoundTime === "function" ? gm.getRoundTime() : 99;
      const timeLabel = rt === 0 ? "∞" : rt + "s";
      const itemsOn = !MK.Save || MK.Save.getSetting("items") !== false;
      return rounds + " · " + timeLabel + " · ITENS " + (itemsOn ? "ON" : "OFF");
    }

    show(options) {
      const opts = options || {};
      const gm = MK.GameManager;
      this._active = true;
      this._transitioning = false;
      this._sessionToken += 1;
      this._preloadPromise = opts.preloadPromise || null;

      this._stages = gm && typeof gm.getStages === "function" ? gm.getStages() : [];
      const currentIdx = gm ? gm.stageIndex | 0 : 0;
      this._selectedIndex =
        currentIdx >= 0 && currentIdx < this._stages.length ? currentIdx : 0;

      const isOnline = Boolean(MK.NetworkManager && MK.NetworkManager.isOnline());
      if (this.kickerEl) {
        this.kickerEl.textContent = isOnline
          ? "ONLINE 1V1 · HOST ESCOLHE A ARENA"
          : (gm && typeof gm.getModeLabel === "function" ? gm.getModeLabel() : "COMBATE PRONTO");
      }

      const p1 = gm && typeof gm.getSelectedCharacter === "function" ? gm.getSelectedCharacter(1) : null;
      const p2 = gm && typeof gm.getSelectedCharacter === "function" ? gm.getSelectedCharacter(2) : null;
      const p1Name = p1 ? p1.name : "P1";
      const p2Name = p2 ? p2.name : "P2";
      if (this.matchupEl) {
        this.matchupEl.textContent = p1Name + " VS " + p2Name;
      }
      if (this.rulesPillEl) {
        this.rulesPillEl.textContent = this._buildRulesSummary();
      }
      if (this.vsEl) {
        this.vsEl.classList.remove("is-visible");
      }

      this._renderStrip();
      this._renderHero();
      this.syncSfxLabel();

      this.container.classList.remove("is-hidden");
      this.container.classList.remove("is-entering");
      void this.container.offsetWidth;
      this.container.classList.add("is-entering");

      window.addEventListener("keydown", this._boundKeyDown, true);
    }

    hide() {
      this._active = false;
      this._transitioning = false;
      this._sessionToken += 1;
      this.container.classList.add("is-hidden");
      this.container.classList.remove("is-entering");
      if (this.vsEl) {
        this.vsEl.classList.remove("is-visible");
      }
      window.removeEventListener("keydown", this._boundKeyDown, true);
    }

    _renderStrip() {
      if (!this.stripEl) return;
      this.stripEl.innerHTML = "";
      this._cards = [];
      const self = this;

      this._stages.forEach(function (st, idx) {
        const unlocked = self._isStageUnlocked(st);
        const isRandom = st.id === "random";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "mk-stage-card" +
          (idx === self._selectedIndex ? " is-selected" : "") +
          (isRandom ? " is-random" : "") +
          (!unlocked ? " is-locked" : "");
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", idx === self._selectedIndex ? "true" : "false");

        const bgStyle = st.image ? ' style="background-image:url(\'' + st.image + '\')"' : "";
        const glyph = isRandom ? "?" : !unlocked ? "🔒" : "";
        btn.innerHTML =
          '<div class="mk-stage-card-bg"' + bgStyle + "></div>" +
          (glyph ? '<span class="mk-stage-card-glyph" aria-hidden="true">' + glyph + "</span>" : "") +
          '<span class="mk-stage-card-label">' + st.name + "</span>";

        btn.addEventListener("mouseenter", function () {
          if (!self._transitioning && self._selectedIndex !== idx) {
            self._selectedIndex = idx;
            self._updateSelection(true);
          }
        });
        btn.addEventListener("click", function () {
          if (self._transitioning) return;
          if (self._selectedIndex !== idx) {
            self._selectedIndex = idx;
            self._updateSelection(true);
          } else {
            self._confirmStage();
          }
        });

        self.stripEl.appendChild(btn);
        self._cards.push(btn);
      });
    }

    _updateSelection(playSound) {
      for (let i = 0; i < this._cards.length; i++) {
        const selected = i === this._selectedIndex;
        this._cards[i].classList.toggle("is-selected", selected);
        this._cards[i].setAttribute("aria-selected", selected ? "true" : "false");
      }
      this._renderHero();
      if (playSound && this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(1);
      }
    }

    _renderHero() {
      const st = this._stages[this._selectedIndex] || this._stages[0];
      if (!st) return;
      const unlocked = this._isStageUnlocked(st);
      const isRandom = st.id === "random";

      if (this.heroEl) {
        this.heroEl.classList.toggle("is-random", isRandom);
        this.heroEl.classList.toggle("is-locked", !unlocked);
      }
      if (this.heroBgEl) {
        this.heroBgEl.style.backgroundImage = st.image ? "url('" + st.image + "')" : "";
      }
      if (this.nameEl) {
        this.nameEl.textContent = st.name;
      }
      if (this.descEl) {
        this.descEl.textContent = !unlocked
          ? "ARENA SECRETA · VENÇA O MODO ARCADE PARA DESBLOQUEAR."
          : (STAGE_DESCRIPTIONS[st.id] || "ARENA OFICIAL DO TORNEIO MORTAL-KODE.");
      }
      if (this.confirmBtn) {
        this.confirmBtn.disabled = !unlocked;
      }
    }

    _resolveSelectedStageIndex() {
      const st = this._stages[this._selectedIndex];
      if (!st) return 0;
      if (st.id !== "random") {
        return this._selectedIndex;
      }
      const candidates = [];
      for (let i = 0; i < this._stages.length; i++) {
        if (this._stages[i].id !== "random" && this._isStageUnlocked(this._stages[i])) {
          candidates.push(i);
        }
      }
      if (candidates.length === 0) {
        return 0;
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    _confirmStage() {
      if (this._transitioning || !this._active) {
        return;
      }
      const chosen = this._stages[this._selectedIndex];
      if (!chosen || !this._isStageUnlocked(chosen)) {
        if (this.audio && typeof this.audio.playError === "function") {
          this.audio.playError();
        }
        return;
      }

      this._transitioning = true;
      const resolvedIndex = this._resolveSelectedStageIndex();
      const resolvedStage = this._stages[resolvedIndex] || chosen;

      if (MK.GameManager && typeof MK.GameManager.selectStage === "function") {
        MK.GameManager.selectStage(resolvedIndex);
      }

      if (this.audio && typeof this.audio.playMatchReady === "function") {
        this.audio.playMatchReady();
      } else if (this.audio && typeof this.audio.playSelect === "function") {
        this.audio.playSelect(1);
      }

      const gm = MK.GameManager;
      const p1 = gm && typeof gm.getSelectedCharacter === "function" ? gm.getSelectedCharacter(1) : null;
      const p2 = gm && typeof gm.getSelectedCharacter === "function" ? gm.getSelectedCharacter(2) : null;
      if (this.vsP1El) {
        this.vsP1El.textContent = p1 ? p1.name : "P1";
        this.vsP1El.style.color = p1 && p1.accentColor ? p1.accentColor : "#ffd97d";
      }
      if (this.vsP2El) {
        this.vsP2El.textContent = p2 ? p2.name : "P2";
        this.vsP2El.style.color = p2 && p2.accentColor ? p2.accentColor : "#7ef9ff";
      }
      if (this.vsArenaEl) {
        this.vsArenaEl.textContent =
          chosen.id === "random"
            ? "ALEATÓRIO → " + resolvedStage.name
            : "ARENA: " + resolvedStage.name;
      }
      if (this.vsEl) {
        this.vsEl.classList.add("is-visible");
      }

      const reducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const vsDelayMs = reducedMotion ? 120 : 820;

      const loadPromise =
        this._preloadPromise ||
        (MK.CharacterLoader && p1 && p2
          ? Promise.all([
              MK.CharacterLoader.loadCharacterAssets(p1),
              MK.CharacterLoader.loadCharacterAssets(p2)
            ]).then(function (packs) {
              if (gm && typeof gm.setLoadedAssets === "function") {
                gm.setLoadedAssets(1, packs[0]);
                gm.setLoadedAssets(2, packs[1]);
              }
            })
          : Promise.resolve());

      const delayPromise = new Promise(function (resolve) {
        window.setTimeout(resolve, vsDelayMs);
      });

      const self = this;
      const token = this._sessionToken;
      Promise.all([loadPromise, delayPromise])
        .catch(function () {
          // fallback: entra na luta mesmo se algum asset falhar
        })
        .then(function () {
          if (token !== self._sessionToken) {
            return;
          }
          self.hide();
          if (self.onConfirm) {
            self.onConfirm(resolvedIndex);
          }
        });
    }

    _triggerBack() {
      if (this._transitioning) {
        return;
      }
      if (this.audio && typeof this.audio.playCancel === "function") {
        this.audio.playCancel();
      }
      this.hide();
      if (this.onBack) {
        this.onBack();
      }
    }

    _handleKeyDown(ev) {
      if (!this._active || this._transitioning || ev.ctrlKey || ev.metaKey || ev.altKey) {
        return;
      }
      if (MK.Extras && MK.Extras.isOpen()) {
        return;
      }
      const len = this._stages.length;
      if (len === 0) return;
      const code = ev.code;

      if (code === "ArrowLeft" || code === "KeyA" || code === "ArrowUp" || code === "KeyW") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex - 1 + len) % len;
        this._updateSelection(true);
      } else if (code === "ArrowRight" || code === "KeyD" || code === "ArrowDown" || code === "KeyS") {
        ev.preventDefault();
        this._selectedIndex = (this._selectedIndex + 1) % len;
        this._updateSelection(true);
      } else if (code === "Enter" || code === "NumpadEnter" || code === "Space" || code === "KeyF" || code === "KeyJ") {
        ev.preventDefault();
        if (!ev.repeat) {
          this._confirmStage();
        }
      } else if (code === "Escape") {
        ev.preventDefault();
        if (!ev.repeat) {
          this._triggerBack();
        }
      }
    }
  }

  MK.MAIN_MENU_ITEMS = MAIN_MENU_ITEMS;
  MK.triggerScreenTransition = triggerScreenTransition;
  MK.MainMenuScreen = MainMenuScreen;
  MK.MatchRulesScreen = MatchRulesScreen;
  MK.StageSelectScreen = StageSelectScreen;
})((window.MortalKode = window.MortalKode || {}));
