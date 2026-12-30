(function (MK) {
  "use strict";

  const CODE_TOKENS = [
    "01",
    "10",
    "{}",
    "=>",
    "KO",
    "++",
    "<>",
    "0x",
    "if",
    "fn",
    "::"
  ];

  const PCB_PATHS = [
    [
      [20, 74],
      [62, 74],
      [82, 94],
      [118, 94]
    ],
    [
      [20, 266],
      [70, 266],
      [96, 240],
      [140, 240]
    ],
    [
      [620, 74],
      [578, 74],
      [558, 94],
      [522, 94]
    ],
    [
      [620, 266],
      [570, 266],
      [544, 240],
      [500, 240]
    ]
  ];

  function createPortraitPlaceholderSvg(color) {
    return (
      '<svg class="cs-silhouette-bust" viewBox="0 0 60 66" aria-hidden="true">' +
      '<path d="M30 8 C22 8 17 14 17 22 C17 28 20 33 24 35 L14 40 C9 43 6 49 6 58 L6 66 L54 66 L54 58 C54 49 51 43 46 40 L36 35 C40 33 43 28 43 22 C43 14 38 8 30 8 Z" fill="rgba(8,8,12,0.9)" stroke="' + color + '" stroke-width="1.4" stroke-opacity="0.72"/>' +
      '<path d="M21 23 L27 25 L21 26 Z M39 23 L33 25 L39 26 Z" fill="' + color + '" fill-opacity="0.88"/>' +
      '<path d="M18 44 L30 52 L42 44" fill="none" stroke="' + color + '" stroke-width="1.3" stroke-opacity="0.45"/>' +
      "</svg>"
    );
  }

  function createStandingPlaceholderSvg(color, uid) {
    const gradId = "cs-st-" + uid;
    return (
      '<svg class="cs-silhouette-body" viewBox="0 0 96 112" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="' + gradId + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#1b1b24"/>' +
      '<stop offset="55%" stop-color="#09090d"/>' +
      '<stop offset="100%" stop-color="#030305"/>' +
      "</linearGradient>" +
      "</defs>" +
      '<ellipse cx="48" cy="103" rx="28" ry="6" fill="rgba(0,0,0,0.68)"/>' +
      '<path d="M48 11 C40 11 36 16 36 23 C36 28 38 32 41 34 L31 38 L22 52 L17 69 L26 71 L32 56 L34 67 L29 101 L41 101 L46 76 L50 76 L56 101 L68 101 L63 67 L65 55 L74 63 L80 57 L68 41 L55 34 C58 32 60 28 60 23 C60 16 56 11 48 11 Z" fill="url(#' + gradId + ')" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-opacity="0.82"/>' +
      '<path d="M42 22 L47 24 L42 25 Z M55 22 L50 24 L55 25 Z" fill="' + color + '"/>' +
      '<path d="M35 42 L48 53 L60 42" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-opacity="0.5"/>' +
      '<path d="M36 65 L60 65" fill="none" stroke="' + color + '" stroke-width="2" stroke-opacity="0.65"/>' +
      "</svg>"
    );
  }

  function createReservedIconSvg() {
    return (
      '<svg class="cs-reserved-svg" viewBox="0 0 40 44" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect x="7" y="6" width="26" height="32" fill="none" stroke="rgba(214,162,74,0.34)" stroke-width="2" stroke-dasharray="4 2"/>' +
      '<g fill="rgba(214,162,74,0.52)">' +
      '<rect x="16" y="13" width="8" height="2"/>' +
      '<rect x="14" y="15" width="2" height="3"/>' +
      '<rect x="24" y="15" width="2" height="5"/>' +
      '<rect x="22" y="20" width="2" height="2"/>' +
      '<rect x="19" y="22" width="3" height="2"/>' +
      '<rect x="19" y="24" width="2" height="3"/>' +
      '<rect x="19" y="29" width="2" height="2"/>' +
      "</g>" +
      "</svg>"
    );
  }

  function hexToRgba(hex, alpha) {
    if (MK.ColorUtils && typeof MK.ColorUtils.hexToRgb === "function") {
      const rgb = MK.ColorUtils.hexToRgb(hex);
      return "rgba(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ", " + alpha + ")";
    }
    return "rgba(180, 120, 60, " + alpha + ")";
  }

  function clampPct(value) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  class CharacterSelectScreen {
    constructor(options) {
      this.container = options.container;
      this.canvas = options.canvas;
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
      this.gridEl = options.gridEl;
      this.zoneEl = options.zoneEl;
      this.backButton = options.backButton;
      this.sfxButton = options.sfxButton;
      this.vsOverlay = options.vsOverlay;
      this.vsP1Name = options.vsP1Name;
      this.vsP2Name = options.vsP2Name;
      this.p1StatusEl = options.p1StatusEl;
      this.p2StatusEl = options.p2StatusEl;
      this.p1Panel = options.p1Panel;
      this.p2Panel = options.p2Panel;

      this.audio = options.audio || null;
      this.onConfirm = typeof options.onConfirm === "function" ? options.onConfirm : null;
      this.onBack = typeof options.onBack === "function" ? options.onBack : null;
      this.skipVsOnConfirm = typeof options.skipVsOnConfirm === "function" ? options.skipVsOnConfirm : null;

      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = false;
      }

      this.width = this.canvas ? this.canvas.width : 640;
      this.height = this.canvas ? this.canvas.height : 360;

      this._gridData = null;
      this._slotButtons = [];
      this._loadedPortraits = new Map();
      this._loadedPreviews = new Map();
      // Skin escolhida por jogador, lembrada para cada personagem (id -> índice)
      this._skinChoice = { 1: new Map(), 2: new Map() };

      this._p1Slot = 0;
      this._p2Slot = 1;
      this._p1Locked = false;
      this._p2Locked = false;

      this._sessionToken = 0;
      this._active = false;
      this._transitioning = false;
      this._rafId = null;
      this._lastTime = 0;
      this._elapsed = 0;
      this._statusTimers = { 1: null, 2: null };
      this._reducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      this._embers = this._createEmbers(34);
      this._streams = this._createStreams();
      this._pulses = PCB_PATHS.map(function (pts, idx) {
        return { pts: pts, t: (idx * 0.25) % 1, speed: 0.2 + (idx % 2) * 0.08 };
      });

      this._boundTick = this._tick.bind(this);
      this._boundKeyDown = this._handleKeyDown.bind(this);
      this._boundBackClick = this._handleBackClick.bind(this);
      this._boundSfxClick = this._handleSfxClick.bind(this);
      this._boundModeClick = this._handleModeClick.bind(this);
      this.modeButton = null;
      this._boundStageClick = this._handleStageClick.bind(this);
      this.stageButton = null;
    }

    _createEmbers(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(this._resetEmber({}, true));
      }
      return list;
    }

    _resetEmber(e, randomY) {
      e.x = 24 + Math.random() * (this.width - 48);
      e.y = randomY ? Math.random() * this.height : this.height + 6 + Math.random() * 20;
      e.speed = 12 + Math.random() * 30;
      e.drift = (Math.random() - 0.5) * 12;
      e.phase = Math.random() * Math.PI * 2;
      e.size = Math.random() < 0.72 ? 2 : 3;
      e.alpha = 0.25 + Math.random() * 0.45;
      e.temp = Math.random();
      return e;
    }

    _createStreams() {
      const cols = [34, 58, 178, 462, 582, 606];
      return cols.map(function (x, i) {
        return {
          x: x,
          y: -Math.random() * 240,
          speed: 11 + (i % 3) * 5,
          len: 6 + (i % 3) * 2,
          seed: i * 11
        };
      });
    }

    /** Redesenha a seleção (ex.: depois de liberar um segredo). */
    refresh() {
      this._syncStageLabel();
      this._buildGrid();
      this._renderSelection();
    }

    show() {
      if (this._active) {
        return;
      }
      MK.GameManager.bossFight = false;
      this._active = true;
      this._transitioning = false;
      this._p1Locked = false;
      this._p2Locked = false;

      this._buildGrid();
      this._initDefaultCursors();

      this.container.classList.remove("is-hidden", "is-starting", "is-vs-ready");
      if (typeof MK.triggerScreenTransition === "function") {
        MK.triggerScreenTransition(this.container);
      }
      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("intro");
      }
      if (this.vsOverlay) {
        this.vsOverlay.classList.remove("is-visible");
      }

      if (this.backButton) {
        this.backButton.addEventListener("click", this._boundBackClick);
      }
      if (this.sfxButton) {
        this.sfxButton.addEventListener("click", this._boundSfxClick);
        this._syncSfxLabel();
      }
      window.addEventListener("keydown", this._boundKeyDown, true);

      this._renderSelection();
      this._preloadAssets();

      this._drawFrame(0);
      if (this.ctx && !this._reducedMotion) {
        this._lastTime = performance.now();
        this._rafId = window.requestAnimationFrame(this._boundTick);
      }
    }

    isTransitioning() {
      return this._active && this._transitioning;
    }

    hide() {
      this.destroy();
      this.container.classList.add("is-hidden");
      this.container.classList.remove("is-starting", "is-vs-ready");
      if (this.vsOverlay) {
        this.vsOverlay.classList.remove("is-visible");
      }
    }

    destroy() {
      this._active = false;
      this._sessionToken += 1;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (this._statusTimers[1]) {
        window.clearTimeout(this._statusTimers[1]);
        this._statusTimers[1] = null;
        this.p1StatusEl.classList.remove("is-error");
      }
      if (this._statusTimers[2]) {
        window.clearTimeout(this._statusTimers[2]);
        this._statusTimers[2] = null;
        this.p2StatusEl.classList.remove("is-error");
      }
      if (this.backButton) {
        this.backButton.removeEventListener("click", this._boundBackClick);
      }
      if (this.sfxButton) {
        this.sfxButton.removeEventListener("click", this._boundSfxClick);
      }
      if (this.modeButton) {
        this.modeButton.removeEventListener("click", this._boundModeClick);
      }
      if (this.stageButton) {
        this.stageButton.removeEventListener("click", this._boundStageClick);
      }
      if (this.zoneEl) {
        this.zoneEl.removeEventListener("click", this._boundStageClick);
      }
      window.removeEventListener("keydown", this._boundKeyDown, true);
    }

    _buildGrid() {
      if (!this.gridEl || !MK.CharacterRoster) {
        return;
      }
      this._gridData = MK.CharacterRoster.getGridSlots();
      const cols = this._gridData.columns;
      const rows = this._gridData.rows;

      this.gridEl.style.setProperty("--cs-cols", String(cols));
      this.gridEl.style.setProperty("--cs-rows", String(rows));
      this.gridEl.innerHTML = "";
      this._slotButtons = [];

      const slotHeight = rows <= 3 ? 58 : Math.max(34, Math.floor((182 - (rows - 1) * 4) / rows));
      this.gridEl.style.setProperty("--cs-cell-h", slotHeight + "px");

      const self = this;
      for (let i = 0; i < this._gridData.slots.length; i++) {
        const slot = this._gridData.slots[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = slot.isReserved ? "cs-slot is-reserved" : "cs-slot is-active";
        btn.dataset.slotIndex = String(slot.slotIndex);
        btn.setAttribute("role", "gridcell");

        if (slot.isReserved) {
          btn.disabled = true;
          btn.setAttribute("aria-disabled", "true");
          btn.tabIndex = -1;
          btn.setAttribute("aria-label", "Slot " + slot.code + " em breve");
          btn.innerHTML =
            '<div class="cs-slot-art">' +
            createReservedIconSvg() +
            "</div>" +
            '<span class="cs-slot-code">' + slot.code + "</span>" +
            '<span class="cs-slot-tag">VAZIO</span>' +
            '<span class="cs-cursor-badge cs-badge-p1" aria-hidden="true">1</span>' +
            '<span class="cs-cursor-badge cs-badge-p2" aria-hidden="true">2</span>';
        } else {
          const ch = slot.character;
          btn.style.setProperty("--fighter-color", ch.color);
          btn.style.setProperty("--fighter-accent", ch.accentColor);
          btn.setAttribute("aria-label", ch.name + " (" + ch.id + ")");
          btn.innerHTML =
            '<div class="cs-slot-bg" aria-hidden="true" style="background: radial-gradient(circle at 50% 42%, ' + hexToRgba(ch.color, 0.44) + ' 0%, #090609 86%);"></div>' +
            '<div class="cs-slot-art">' +
            createPortraitPlaceholderSvg(ch.color) +
            '<img class="cs-slot-img" alt="' + ch.name + '" decoding="async" />' +
            "</div>" +
            '<span class="cs-slot-code">' + ch.code + "</span>" +
            (MK.CharacterRoster.getUnlockedSkins(ch).length > 1
              ? '<span class="cs-slot-skins" aria-hidden="true">' + MK.CharacterRoster.getUnlockedSkins(ch).length + " SKINS</span>"
              : "") +
            '<span class="cs-slot-mini-name">' + ch.name + "</span>" +
            '<span class="cs-slot-flash" aria-hidden="true"></span>' +
            '<span class="cs-cursor-badge cs-badge-p1" aria-hidden="true">1</span>' +
            '<span class="cs-cursor-badge cs-badge-p2" aria-hidden="true">2</span>';
        }

        btn.addEventListener("click", function () {
          self._handleSlotClick(slot.slotIndex);
        });
        btn.addEventListener("contextmenu", function (evt) {
          evt.preventDefault();
          self._handleSlotRightClick(slot.slotIndex);
        });

        this.gridEl.appendChild(btn);
        this._slotButtons.push(btn);
      }
    }

    _initDefaultCursors() {
      const total = this._gridData ? this._gridData.slots.length : 1;
      const p1 = Math.max(0, Math.min(MK.GameManager.p1Index || 0, total - 1));
      const p2Default = total > 1 ? 1 : 0;
      const p2 = Math.max(0, Math.min(MK.GameManager.p2Index !== undefined ? MK.GameManager.p2Index : p2Default, total - 1));
      this._p1Slot = p1;
      this._p2Slot = p2;
    }

    _preloadAssets() {
      if (!MK.CharacterLoader || !MK.CharacterRoster) {
        return;
      }
      const entries = [];
      MK.CharacterRoster.all().forEach(function (ch) {
        MK.CharacterRoster.getSkins(ch).forEach(function (skin) {
          entries.push(skin);
        });
      });
      const self = this;

      MK.CharacterLoader.preloadRosterPortraits(entries, function (payload) {
        if (!payload || !payload.entry) {
          return;
        }
        const id = self._assetKey(payload.entry);
        if (payload.portrait && payload.portrait.ok) {
          self._loadedPortraits.set(id, payload.portrait.src);
          self._syncSlotPortraits();
        }
        if (payload.preview && payload.preview.ok) {
          self._loadedPreviews.set(id, payload.preview.src);
        }
        if (self._active) {
          self._updateSidePanel(1);
          self._updateSidePanel(2);
        }
      });
    }

    _assetKey(entry) {
      return entry.id + ":" + entry.skinIndex;
    }

    /** Personagem sob o cursor do jogador, já com a skin escolhida (ou null). */
    _getPlayerEntry(playerNum) {
      const slot = this._gridData
        ? this._gridData.slots[playerNum === 1 ? this._p1Slot : this._p2Slot]
        : null;
      if (!slot || slot.isReserved) {
        return null;
      }
      return MK.CharacterRoster.getSkin(
        slot.character,
        this._skinChoice[playerNum].get(slot.character.id)
      );
    }

    /** Troca a skin do personagem sob o cursor (step: 1 próxima, -1 anterior). */
    _cycleSkin(playerNum, step) {
      const localP = this._getOnlineLocalPlayer();
      if (localP && playerNum !== localP) {
        return;
      }
      const isLocked = playerNum === 1 ? this._p1Locked : this._p2Locked;
      if (!this._active || this._transitioning || isLocked || !this._gridData) {
        return;
      }
      const entry = this._getPlayerEntry(playerNum);
      const unlocked = entry ? MK.CharacterRoster.getUnlockedSkins(entry) : [];
      const count = unlocked.length;
      if (count < 2) {
        this._pulseError(
          playerNum,
          playerNum === 1 ? this._p1Slot : this._p2Slot,
          entry ? "SÓ TEM UMA SKIN" : "SLOT RESERVADO"
        );
        return;
      }
      this._skinChoice[playerNum].set(
        entry.id,
        unlocked[
          (unlocked.findIndex(function (s) {
            return s.skinIndex === entry.skinIndex;
          }) + step + count) % count
        ].skinIndex
      );
      if (this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(playerNum);
      }
      this._renderSelection();
      this._pulseSkinSwap(playerNum);
      this._broadcastOnlineSelection(playerNum);
    }

    _pulseSkinSwap(playerNum) {
      const panel = playerNum === 1 ? this.p1Panel : this.p2Panel;
      const stage = panel ? panel.querySelector(".cs-preview-stage") : null;
      if (!stage) {
        return;
      }
      stage.classList.remove("is-skin-swap");
      void stage.offsetWidth;
      stage.classList.add("is-skin-swap");
    }

    /** O retrato da grade acompanha a skin de quem está com o cursor nele (P1 tem prioridade). */
    _syncSlotPortraits() {
      if (!this._gridData) {
        return;
      }
      for (let i = 0; i < this._gridData.slots.length; i++) {
        const slot = this._gridData.slots[i];
        const btn = this._slotButtons[i];
        if (slot.isReserved || !btn) {
          continue;
        }
        const entry =
          i === this._p1Slot
            ? this._getPlayerEntry(1)
            : i === this._p2Slot
              ? this._getPlayerEntry(2)
              : slot.character;
        const src =
          this._loadedPortraits.get(this._assetKey(entry)) ||
          this._loadedPortraits.get(this._assetKey(slot.character));
        if (!src) {
          continue;
        }
        const img = btn.querySelector(".cs-slot-img");
        if (img && img.getAttribute("src") !== src) {
          img.src = src;
        }
        btn.classList.add("has-portrait");
      }
    }

    /** Seletor de skin do painel lateral; só aparece se o personagem tiver mais de uma. */
    _updateSkinRow(panel, playerNum, entry, isLocked) {
      let row = panel.querySelector(".cs-skin-row");
      if (!row) {
        const stats = panel.querySelector(".cs-stats-list");
        if (!stats || !stats.parentNode) {
          return;
        }
        row = document.createElement("div");
        row.className = "cs-skin-row";
        row.innerHTML =
          '<button type="button" class="cs-skin-btn" data-step="-1" aria-label="Skin anterior">&#9664;</button>' +
          '<span class="cs-skin-label" aria-live="polite"></span>' +
          '<button type="button" class="cs-skin-btn" data-step="1" aria-label="Próxima skin">&#9654;</button>';
        const self = this;
        const buttons = row.querySelectorAll(".cs-skin-btn");
        for (let i = 0; i < buttons.length; i++) {
          buttons[i].addEventListener("click", function (event) {
            event.stopPropagation();
            self._cycleSkin(playerNum, Number(this.dataset.step));
            this.blur();
          });
        }
        row.querySelector(".cs-skin-label").addEventListener("click", function () {
          self._cycleSkin(playerNum, 1);
        });
        stats.parentNode.insertBefore(row, stats.nextSibling);
      }
      const unlocked = entry ? MK.CharacterRoster.getUnlockedSkins(entry) : [];
      const hasSkins = unlocked.length > 1;
      row.classList.toggle("is-hidden", !hasSkins);
      if (!hasSkins) {
        return;
      }
      row.classList.toggle("is-locked", isLocked);
      row.style.setProperty("--skin-accent", entry.accentColor);
      row.querySelector(".cs-skin-label").textContent =
        "SKIN " +
        (unlocked.findIndex(function (s) {
          return s.skinIndex === entry.skinIndex;
        }) + 1) +
        "/" + unlocked.length + " · " + entry.skinName;
    }

    _handleSfxClick(event) {
      event.stopPropagation();
      if (!this.audio) {
        return;
      }
      this.audio.toggle();
      this._syncSfxLabel();
    }

    _ensureModeButton() {
      if (this.modeButton || !this.container) {
        return;
      }
      let btn = this.container.querySelector("#cs-btn-mode");
      if (!btn) {
        const actions = this.container.querySelector(".cs-topbar-actions");
        if (!actions) {
          return;
        }
        btn = document.createElement("button");
        btn.id = "cs-btn-mode";
        btn.className = "cs-top-btn";
        btn.type = "button";
        btn.setAttribute("aria-label", "Alternar modo de jogo entre 2P Local e 1P contra CPU");
        actions.insertBefore(btn, this.sfxButton || actions.firstChild);
      }
      this.modeButton = btn;
    }

    _handleModeClick() {
      if (!MK.GameManager || typeof MK.GameManager.cycleMode !== "function") {
        return;
      }
      MK.GameManager.cycleMode();
      if (this.audio && typeof this.audio.playSelect === "function") {
        this.audio.playSelect(1);
      }
      this._syncModeLabel();
      this._renderSelection();
    }

    _syncModeLabel() {
      if (!this.modeButton || !MK.GameManager || typeof MK.GameManager.getModeLabel !== "function") {
        return;
      }
      const isCpu = typeof MK.GameManager.isCpuMode === "function" && MK.GameManager.isCpuMode();
      this.modeButton.textContent = MK.GameManager.getModeLabel();
      this.modeButton.setAttribute("aria-pressed", isCpu ? "true" : "false");
    }

    _arrangeTopbar() {
      if (!this.container) {
        return;
      }
      const topbar = this.container.querySelector(".cs-topbar");
      const credits = topbar ? topbar.querySelector(".arcade-credits") : null;
      const backBtn = this.container.querySelector("#cs-btn-back");
      if (!topbar || !credits || !backBtn) {
        return;
      }
      let leftGroup = topbar.querySelector(".cs-topbar-left");
      if (!leftGroup) {
        leftGroup = document.createElement("div");
        leftGroup.className = "cs-topbar-left";
        topbar.insertBefore(leftGroup, credits);
        leftGroup.appendChild(credits);
      }
      if (backBtn.parentNode !== leftGroup) {
        leftGroup.appendChild(backBtn);
      }
    }

    _ensureStageButton() {
      this._arrangeTopbar();
      if (this.stageButton || !this.container) {
        return;
      }
      let btn = this.container.querySelector("#cs-btn-stage");
      if (!btn) {
        const actions = this.container.querySelector(".cs-topbar-actions");
        if (!actions) {
          return;
        }
        btn = document.createElement("button");
        btn.id = "cs-btn-stage";
        btn.className = "cs-top-btn";
        btn.type = "button";
        btn.setAttribute("aria-label", "Trocar cenário da arena (atalho: tecla C)");
        actions.insertBefore(btn, this.modeButton || this.sfxButton || actions.firstChild);
      }
      this.stageButton = btn;
    }

    _handleStageClick() {
      if (!MK.GameManager || typeof MK.GameManager.cycleStage !== "function") {
        return;
      }
      MK.GameManager.cycleStage(1);
      if (this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(1);
      }
      this._syncStageLabel();
      this._renderSelection();
    }

    _syncStageLabel() {
      if (!this.stageButton || !MK.GameManager || typeof MK.GameManager.getStageLabel !== "function") {
        return;
      }
      this.stageButton.textContent = MK.GameManager.getStageLabel();
    }

    _autoPickCpuOpponent() {
      if (!this._gridData) {
        return;
      }
      const playableSlots = this._gridData.slots.filter(function (s) {
        return !s.isReserved && s.character && s.character.playable;
      });
      if (playableSlots.length === 0) {
        return;
      }
      // Arcade e Sobrevivência: o caminho de rivais é sorteado agora
      if (MK.GameManager.isCampaignMode()) {
        const foe = MK.Campaign.begin(MK.GameManager.gameMode, this._gridData.slots[this._p1Slot].character.rosterIndex);
        this._skinChoice[2].clear();
        this._p2Slot = foe.index;
        this._confirmPlayer(2);
        return;
      }
      let chosen = this._gridData.slots[this._p2Slot];
      if (!chosen || chosen.isReserved || chosen.slotIndex === this._p1Slot) {
        const others = playableSlots.filter(function (s) {
          return s.slotIndex !== this._p1Slot;
        }, this);
        const pool = others.length > 0 ? others : playableSlots;
        chosen = pool[Math.floor(Math.random() * pool.length)];
      }
      this._p2Slot = chosen.slotIndex;
      this._confirmPlayer(2);
    }

    _syncSfxLabel() {
      if (!this.sfxButton || !this.audio) {
        return;
      }
      const on = this.audio.enabled;
      this.sfxButton.textContent = this.audio.getSoundLabel();
      this.sfxButton.setAttribute("aria-pressed", on ? "true" : "false");
    }

    _handleBackClick(event) {
      event.stopPropagation();
      this._triggerBack();
    }

    _handleSlotClick(slotIndex) {
      if (!this._active || this._transitioning || !this._gridData) {
        return;
      }
      const clickedSlot = this._gridData.slots[slotIndex];
      if (!clickedSlot || clickedSlot.isReserved) {
        return;
      }
      const localP = this._getOnlineLocalPlayer();
      let targetPlayer;
      if (localP) {
        const locked = localP === 1 ? this._p1Locked : this._p2Locked;
        targetPlayer = locked ? 0 : localP;
      } else {
        targetPlayer = !this._p1Locked ? 1 : !this._p2Locked ? 2 : 0;
      }
      if (targetPlayer === 0) {
        return;
      }
      const currentSlot = targetPlayer === 1 ? this._p1Slot : this._p2Slot;
      if (currentSlot === slotIndex) {
        this._confirmPlayer(targetPlayer);
      } else {
        this._setPlayerSlot(targetPlayer, slotIndex);
      }
    }

    _handleSlotRightClick(slotIndex) {
      if (!this._active || this._transitioning || !this._gridData) {
        return;
      }
      const clickedSlot = this._gridData.slots[slotIndex];
      if (!clickedSlot || clickedSlot.isReserved) {
        return;
      }
      const localP = this._getOnlineLocalPlayer();
      if (localP) {
        this._handleSlotClick(slotIndex);
        return;
      }
      if (this._p2Locked) {
        return;
      }
      if (this._p2Slot === slotIndex) {
        this._confirmPlayer(2);
      } else {
        this._setPlayerSlot(2, slotIndex);
      }
    }

    _handleKeyDown(event) {
      if (!this._active || this._transitioning) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      // Com a janela ONLINE aberta, as teclas são dela; ESC apenas a fecha
      const net = MK.NetworkManager;
      if (net && net.isModalOpen()) {
        if (event.code === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          net.hideModal();
        }
        return;
      }
      if (MK.Extras.isOpen()) {
        return;
      }
      if (event.code === "KeyX" && !event.repeat) {
        event.preventDefault();
        const entry = this._getPlayerEntry(1);
        MK.Extras.open("moves", entry ? entry.rosterIndex : 0);
        return;
      }
      // Não captura letras digitadas em campos de texto (ex.: código da sala online)
      const tag = event.target && event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") {
        return;
      }
      const code = event.code;

      // Tecla segurada só repete o movimento do cursor; confirmar, voltar etc. pedem novo toque
      if (event.repeat && !/^(Key[WASD]|Arrow)/.test(code)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (
        (event.target === this.sfxButton || event.target === this.backButton || event.target === this.modeButton || event.target === this.stageButton) &&
        (code === "Enter" || code === "Space")
      ) {
        return;
      }

      const localP = this._getOnlineLocalPlayer();
      const p1Target = localP || 1;
      const p2Target = localP ? (localP === 2 ? 2 : 0) : 2;

      let handled = true;
      switch (code) {
        case "KeyA":
          this._movePlayer(p1Target, -1, 0);
          break;
        case "KeyD":
          this._movePlayer(p1Target, 1, 0);
          break;
        case "KeyW":
          this._movePlayer(p1Target, 0, -1);
          break;
        case "KeyS":
          this._movePlayer(p1Target, 0, 1);
          break;
        case "KeyF":
        case "Space":
          this._confirmPlayer(p1Target);
          break;
        case "KeyG":
          this._cycleSkin(p1Target, 1);
          break;
        case "KeyH":
          this._cancelPlayer(p1Target);
          break;

        case "ArrowLeft":
          if (p2Target) this._movePlayer(p2Target, -1, 0);
          break;
        case "ArrowRight":
          if (p2Target) this._movePlayer(p2Target, 1, 0);
          break;
        case "ArrowUp":
          if (p2Target) this._movePlayer(p2Target, 0, -1);
          break;
        case "ArrowDown":
          if (p2Target) this._movePlayer(p2Target, 0, 1);
          break;
        case "Numpad1":
        case "KeyJ":
          if (p2Target) this._confirmPlayer(p2Target);
          break;
        case "Numpad2":
        case "KeyK":
          if (p2Target) this._cycleSkin(p2Target, 1);
          break;
        case "Numpad3":
        case "KeyL":
          if (p2Target) this._cancelPlayer(p2Target);
          break;

        case "Enter":
        case "NumpadEnter":
          if (localP) {
            this._confirmPlayer(localP);
          } else if (!this._p1Locked) {
            this._confirmPlayer(1);
          } else if (!this._p2Locked) {
            this._confirmPlayer(2);
          }
          break;

        case "Escape":
          if (localP) {
            const locked = localP === 1 ? this._p1Locked : this._p2Locked;
            if (locked) {
              this._cancelPlayer(localP);
            } else {
              this._triggerBack();
            }
          } else if (this._p2Locked) {
            this._cancelPlayer(2);
          } else if (this._p1Locked) {
            this._cancelPlayer(1);
          } else {
            this._triggerBack();
          }
          break;

        default:
          handled = false;
          break;
      }

      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    _movePlayer(playerNum, dx, dy) {
      const isLocked = playerNum === 1 ? this._p1Locked : this._p2Locked;
      if (isLocked || !this._gridData) {
        return;
      }
      const cols = this._gridData.columns;
      const rows = this._gridData.rows;
      const current = playerNum === 1 ? this._p1Slot : this._p2Slot;
      let col = current % cols;
      let row = Math.floor(current / cols);

      col = (col + dx + cols) % cols;
      row = (row + dy + rows) % rows;
      const next = row * cols + col;

      this._setPlayerSlot(playerNum, next);
    }

    _getOnlineLocalPlayer() {
      const net = MK.NetworkManager;
      if (!net || !net.isOnline()) {
        return 0;
      }
      if (net.isHost()) {
        return 1;
      }
      if (net.isGuest()) {
        return 2;
      }
      return 0;
    }

    _broadcastOnlineSelection(playerNum) {
      const localP = this._getOnlineLocalPlayer();
      if (!localP || playerNum !== localP) {
        return;
      }
      const net = MK.NetworkManager;
      if (!net || typeof net.sendSelectSync !== "function") {
        return;
      }
      const slotIndex = playerNum === 1 ? this._p1Slot : this._p2Slot;
      const entry = this._getPlayerEntry(playerNum);
      const skinIndex = entry ? entry.skinIndex | 0 : 0;
      const locked = playerNum === 1 ? this._p1Locked : this._p2Locked;
      net.sendSelectSync({
        slotIndex: slotIndex,
        skinIndex: skinIndex,
        locked: locked
      });
    }

    syncLocalSelectionToPeer() {
      const localP = this._getOnlineLocalPlayer();
      if (!localP || !this._gridData) {
        return;
      }
      this._broadcastOnlineSelection(localP);
    }

    applyRemoteSelection(msg) {
      if (!msg || !this._gridData) {
        return;
      }
      const localP = this._getOnlineLocalPlayer();
      if (!localP) {
        return;
      }
      const remoteP = msg.role === 1 ? 1 : 2;
      if (remoteP === localP) {
        return;
      }
      const maxSlot = this._gridData.slots.length - 1;
      const slotIndex = Math.max(0, Math.min(maxSlot, msg.slotIndex | 0));
      const slot = this._gridData.slots[slotIndex];
      if (!slot) {
        return;
      }

      if (remoteP === 1) {
        this._p1Slot = slotIndex;
      } else {
        this._p2Slot = slotIndex;
      }

      if (!slot.isReserved && slot.character) {
        this._skinChoice[remoteP].set(slot.character.id, msg.skinIndex | 0);
      }

      const nextLocked = Boolean(msg.locked) && !slot.isReserved && Boolean(slot.character && slot.character.playable);
      const prevLocked = remoteP === 1 ? this._p1Locked : this._p2Locked;
      if (remoteP === 1) {
        this._p1Locked = nextLocked;
      } else {
        this._p2Locked = nextLocked;
      }

      if (nextLocked) {
        const entry = this._getPlayerEntry(remoteP);
        if (entry) {
          MK.GameManager.selectCharacter(remoteP, entry.rosterIndex, entry.skinIndex);
        }
        if (!prevLocked) {
          if (this.audio && typeof this.audio.playSelect === "function") {
            this.audio.playSelect(remoteP);
          }
          this._pulseConfirm(slotIndex);
        }
      }

      this._renderSelection();

      // Apenas o Host dispara o início da partida quando ambos confirmaram
      if (localP === 1 && this._p1Locked && this._p2Locked && !this._transitioning) {
        this._finalizeSelection();
      }
    }

    _setPlayerSlot(playerNum, slotIndex) {
      if (!this._gridData || slotIndex < 0 || slotIndex >= this._gridData.slots.length) {
        return;
      }
      const localP = this._getOnlineLocalPlayer();
      if (localP && playerNum !== localP) {
        return;
      }
      if (playerNum === 1) {
        if (this._p1Slot === slotIndex) {
          return;
        }
        this._p1Slot = slotIndex;
      } else {
        if (this._p2Slot === slotIndex) {
          return;
        }
        this._p2Slot = slotIndex;
      }

      if (this.audio && typeof this.audio.playMove === "function") {
        this.audio.playMove(playerNum);
      }
      this._renderSelection();
      this._broadcastOnlineSelection(playerNum);
    }

    _confirmPlayer(playerNum) {
      const localP = this._getOnlineLocalPlayer();
      if (localP && playerNum !== localP) {
        return;
      }
      const isLocked = playerNum === 1 ? this._p1Locked : this._p2Locked;
      if (isLocked || !this._gridData) {
        return;
      }
      const slotIndex = playerNum === 1 ? this._p1Slot : this._p2Slot;
      const slot = this._gridData.slots[slotIndex];

      if (!slot || slot.isReserved || !slot.character.playable) {
        this._pulseError(playerNum, slotIndex, "SLOT RESERVADO");
        return;
      }

      const otherLocked = playerNum === 1 ? this._p2Locked : this._p1Locked;
      const otherSlot = playerNum === 1 ? this._p2Slot : this._p1Slot;
      if (
        !MK.GameManager.allowMirrorMatch &&
        otherLocked &&
        otherSlot === slotIndex
      ) {
        this._pulseError(playerNum, slotIndex, "JÁ SELECIONADO");
        return;
      }

      if (playerNum === 1) {
        this._p1Locked = true;
      } else {
        this._p2Locked = true;
      }

      const entry = this._getPlayerEntry(playerNum);
      MK.GameManager.selectCharacter(playerNum, entry.rosterIndex, entry.skinIndex);

      if (this.audio && typeof this.audio.playSelect === "function") {
        this.audio.playSelect(playerNum);
      }

      this._pulseConfirm(slotIndex);
      this._renderSelection();
      this._broadcastOnlineSelection(playerNum);

      // No modo online o Guest trava sua escolha e aguarda o Host iniciar a luta
      if (localP === 2) {
        return;
      }

      if (
        playerNum === 1 &&
        !this._p2Locked &&
        MK.GameManager &&
        typeof MK.GameManager.isCpuMode === "function" &&
        MK.GameManager.isCpuMode()
      ) {
        this._autoPickCpuOpponent();
        return;
      }

      if (this._p1Locked && this._p2Locked) {
        this._finalizeSelection();
      }
    }

    _cancelPlayer(playerNum) {
      const localP = this._getOnlineLocalPlayer();
      if (localP && playerNum !== localP) {
        return;
      }
      if (playerNum === 1 && this._p1Locked) {
        this._p1Locked = false;
      } else if (playerNum === 2 && this._p2Locked) {
        this._p2Locked = false;
      } else {
        return;
      }
      if (this.audio && typeof this.audio.playCancel === "function") {
        this.audio.playCancel();
      }
      this._renderSelection();
      this._broadcastOnlineSelection(playerNum);
    }

    _pulseConfirm(slotIndex) {
      const btn = this._slotButtons[slotIndex];
      if (!btn) {
        return;
      }
      btn.classList.remove("is-confirming");
      void btn.offsetWidth;
      btn.classList.add("is-confirming");
    }

    _pulseError(playerNum, slotIndex, message) {
      if (this.audio && typeof this.audio.playError === "function") {
        this.audio.playError();
      }
      const btn = this._slotButtons[slotIndex];
      if (btn) {
        btn.classList.remove("is-shake");
        void btn.offsetWidth;
        btn.classList.add("is-shake");
      }
      const statusEl = playerNum === 1 ? this.p1StatusEl : this.p2StatusEl;
      if (statusEl) {
        if (this._statusTimers[playerNum]) {
          window.clearTimeout(this._statusTimers[playerNum]);
        }
        statusEl.textContent = "PLAYER " + playerNum + ": " + message;
        statusEl.classList.add("is-error");
        const self = this;
        this._statusTimers[playerNum] = window.setTimeout(function () {
          statusEl.classList.remove("is-error");
          self._updateStatusBars();
          self._statusTimers[playerNum] = null;
        }, 700);
      }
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

    _finalizeSelection() {
      this._transitioning = true;
      const p1Entry = this._getPlayerEntry(1);
      const p2Entry = this._getPlayerEntry(2);

      MK.GameManager.selectCharacter(1, p1Entry.rosterIndex, p1Entry.skinIndex);
      MK.GameManager.selectCharacter(2, p2Entry.rosterIndex, p2Entry.skinIndex);

      if (this.skipVsOnConfirm && this.skipVsOnConfirm()) {
        const preloadPromise = MK.CharacterLoader
          ? Promise.all([
              MK.CharacterLoader.loadCharacterAssets(p1Entry),
              MK.CharacterLoader.loadCharacterAssets(p2Entry)
            ]).then(function (assetsPair) {
              MK.GameManager.setLoadedAssets(1, assetsPair[0]);
              MK.GameManager.setLoadedAssets(2, assetsPair[1]);
              return assetsPair;
            })
          : Promise.resolve([null, null]);
        this.hide();
        if (this.onConfirm) {
          this.onConfirm({
            p1: p1Entry,
            p2: p2Entry,
            preloadPromise: preloadPromise
          });
        }
        return;
      }

      if (this.audio && typeof this.audio.playMatchReady === "function") {
        this.audio.playMatchReady();
      }

      if (this.vsP1Name) {
        this.vsP1Name.textContent = p1Entry.name;
        this.vsP1Name.style.color = p1Entry.accentColor;
      }
      if (this.vsP2Name) {
        this.vsP2Name.textContent = p2Entry.name;
        this.vsP2Name.style.color = p2Entry.accentColor;
      }
      if (this.zoneEl) {
        this.zoneEl.textContent = "COMBATE CONFIRMADO!";
      }
      if (this.vsOverlay) {
        this.vsOverlay.classList.add("is-visible");
      }
      this.container.classList.add("is-vs-ready");

      const assetPromise = MK.CharacterLoader
        ? Promise.all([
            MK.CharacterLoader.loadCharacterAssets(p1Entry),
            MK.CharacterLoader.loadCharacterAssets(p2Entry)
          ])
        : Promise.resolve([null, null]);

      const delayPromise = new Promise(function (resolve) {
        window.setTimeout(resolve, 920);
      });

      const self = this;
      const token = this._sessionToken;
      Promise.all([assetPromise, delayPromise]).then(function (values) {
        if (token !== self._sessionToken) {
          return;
        }
        const assetsPair = values[0];
        MK.GameManager.setLoadedAssets(1, assetsPair[0]);
        MK.GameManager.setLoadedAssets(2, assetsPair[1]);

        self.container.classList.add("is-starting");
        window.setTimeout(function () {
          if (token !== self._sessionToken) {
            return;
          }
          self.hide();
          if (self.onConfirm) {
            self.onConfirm({
              p1: p1Entry,
              p2: p2Entry,
              p1Assets: assetsPair[0],
              p2Assets: assetsPair[1]
            });
          }
        }, 380);
      });
    }

    _renderSelection() {
      if (!this._gridData) {
        return;
      }
      for (let i = 0; i < this._slotButtons.length; i++) {
        const btn = this._slotButtons[i];
        const isP1 = i === this._p1Slot;
        const isP2 = i === this._p2Slot;
        btn.classList.toggle("is-p1", isP1);
        btn.classList.toggle("is-p2", isP2);
        btn.classList.toggle("is-p1-locked", isP1 && this._p1Locked);
        btn.classList.toggle("is-p2-locked", isP2 && this._p2Locked);
      }

      this._syncSlotPortraits();
      this._updateSidePanel(1);
      this._updateSidePanel(2);
      this._updateStatusBars();
      this._updateZoneBanner();
    }

    _updateSidePanel(playerNum) {
      const panel = playerNum === 1 ? this.p1Panel : this.p2Panel;
      if (!panel || !this._gridData) {
        return;
      }
      const slotIdx = playerNum === 1 ? this._p1Slot : this._p2Slot;
      const isLocked = playerNum === 1 ? this._p1Locked : this._p2Locked;
      const slot = this._gridData.slots[slotIdx];

      panel.classList.toggle("is-locked", isLocked);
      panel.classList.toggle("is-reserved-preview", slot.isReserved);

      const ch = this._getPlayerEntry(playerNum);
      this._updateSkinRow(panel, playerNum, ch, isLocked);

      const badge = panel.querySelector(".cs-panel-state");
      const artWrap = panel.querySelector(".cs-preview-art");
      const nameEl = panel.querySelector(".cs-info-name");
      const idEl = panel.querySelector(".cs-info-id");
      const specialEl = panel.querySelector(".cs-info-special");
      const descEl = panel.querySelector(".cs-info-desc");
      const hintEl = panel.querySelector(".cs-preview-hint");
      const glowEl = panel.querySelector(".cs-preview-glow");

      const hpBar = panel.querySelector('[data-stat="hp"]');
      const velBar = panel.querySelector('[data-stat="vel"]');
      const dmgBar = panel.querySelector('[data-stat="dmg"]');
      const hpVal = panel.querySelector('[data-stat-val="hp"]');
      const velVal = panel.querySelector('[data-stat-val="vel"]');
      const dmgVal = panel.querySelector('[data-stat-val="dmg"]');

      if (slot.isReserved) {
        if (badge) {
          badge.textContent = "RESERVADO";
        }
        if (glowEl) {
          glowEl.style.background = "radial-gradient(ellipse at 50% 48%, rgba(122, 91, 43, 0.28) 0%, rgba(0, 0, 0, 0) 68%)";
        }
        if (artWrap) {
          artWrap.innerHTML = createReservedIconSvg();
          artWrap.classList.remove("has-real-img");
        }
        if (hintEl) {
          hintEl.textContent = "EM BREVE";
          hintEl.classList.remove("is-hidden");
        }
        if (nameEl) {
          nameEl.textContent = "SLOT " + slot.code;
        }
        if (idEl) {
          idEl.textContent = "reservado";
        }
        if (specialEl) {
          specialEl.textContent = "ESP: ---";
        }
        if (descEl) {
          descEl.textContent = "Lutador em breve.";
        }
        this._setStatBar(hpBar, hpVal, 0, "--");
        this._setStatBar(velBar, velVal, 0, "--");
        this._setStatBar(dmgBar, dmgVal, 0, "--");
        return;
      }

      const assetKey = this._assetKey(ch);
      const previewSrc =
        this._loadedPreviews.get(assetKey) || this._loadedPortraits.get(assetKey) || null;

      if (badge) {
        badge.textContent = isLocked ? "PRONTO ✓" : "ATIVO";
      }
      if (glowEl) {
        glowEl.style.background = "radial-gradient(ellipse at 50% 48%, " + hexToRgba(ch.color, 0.44) + " 0%, rgba(0, 0, 0, 0) 68%)";
      }
      if (artWrap) {
        if (previewSrc) {
          const existingImg = artWrap.querySelector("img.cs-preview-img");
          if (!existingImg || existingImg.getAttribute("src") !== previewSrc) {
            artWrap.innerHTML =
              '<img class="cs-preview-img" src="' + previewSrc + '" alt="' + ch.name + '" />';
          }
          artWrap.classList.add("has-real-img");
          artWrap.classList.toggle("is-glitch", ch.fx === "glitch");
        } else {
          artWrap.innerHTML = createStandingPlaceholderSvg(
            ch.color,
            "p" + playerNum + "-" + ch.id
          );
          artWrap.classList.remove("has-real-img");
        }
      }
      if (hintEl) {
        if (previewSrc) {
          hintEl.classList.add("is-hidden");
        } else {
          hintEl.textContent = "SEM SPRITE · " + ch.code;
          hintEl.classList.remove("is-hidden");
        }
      }
      if (nameEl) {
        nameEl.textContent = ch.name;
      }
      if (idEl) {
        idEl.textContent = ch.id;
      }
      if (specialEl) {
        specialEl.textContent = "ESP: " + ch.specialName;
      }
      if (descEl) {
        descEl.textContent = ch.description;
      }

      const dmgSum =
        ch.stats.punchDamage + ch.stats.kickDamage + ch.stats.specialDamage;
      this._setStatBar(hpBar, hpVal, clampPct((ch.stats.maxHealth / 150) * 100), String(ch.stats.maxHealth));
      this._setStatBar(velBar, velVal, clampPct((ch.stats.walkSpeed / 300) * 100), String(Math.round(ch.stats.walkSpeed)));
      this._setStatBar(dmgBar, dmgVal, clampPct((dmgSum / 60) * 100), String(ch.stats.specialDamage));
    }

    _setStatBar(fillEl, valEl, pct, label) {
      if (fillEl) {
        fillEl.style.width = pct + "%";
      }
      if (valEl) {
        valEl.textContent = label;
      }
    }

    _updateStatusBars() {
      if (!this._gridData) {
        return;
      }
      const readyName = (playerNum) => {
        const entry = this._getPlayerEntry(playerNum);
        return entry.name + (entry.skinIndex > 0 ? " · " + entry.skinName : "");
      };

      if (this.p1StatusEl && !this.p1StatusEl.classList.contains("is-error")) {
        this.p1StatusEl.textContent = this._p1Locked
          ? "PLAYER 1: READY! — " + readyName(1)
          : "PLAYER 1: SELECT YOUR FIGHTER";
        this.p1StatusEl.classList.toggle("is-ready", this._p1Locked);
      }

      const isCpuMode =
        MK.GameManager &&
        typeof MK.GameManager.isCpuMode === "function" &&
        MK.GameManager.isCpuMode();

      if (this.p2StatusEl && !this.p2StatusEl.classList.contains("is-error")) {
        if (isCpuMode) {
          this.p2StatusEl.textContent = this._p2Locked
            ? "CPU: READY! — " + readyName(2)
            : "CPU: ADVERSÁRIO AUTOMÁTICO";
        } else {
          this.p2StatusEl.textContent = this._p2Locked
            ? "PLAYER 2: READY! — " + readyName(2)
            : "PLAYER 2: SELECT YOUR FIGHTER";
        }
        this.p2StatusEl.classList.toggle("is-ready", this._p2Locked);
      }

      const controlsHint = this.container
        ? this.container.querySelector(".cs-controls-hint")
        : null;
      if (controlsHint) {
        controlsHint.textContent = isCpuMode
          ? "P1: [WASD] · [F] OK · [G] SKIN · [H] DESF.  |  CPU: AUTOMÁTICO  |  [X] GOLPES · [TAB] MODO"
          : "P1: [WASD] · [F] OK · [G] SKIN · [H] DESF.  |  P2: [SETAS] · [NUM1/J] OK · [NUM2/K] SKIN · [NUM3/L] DESF.  |  [X] GOLPES · [TAB] MODO";
      }
    }

    _ensureZoneElements() {
      if (!this.zoneEl) {
        return null;
      }
      let thumb = this.zoneEl.querySelector(".cs-zone-thumb");
      let textEl = this.zoneEl.querySelector(".cs-zone-text");
      let hintEl = this.zoneEl.querySelector(".cs-zone-hint");
      if (!thumb || !textEl || !hintEl) {
        this.zoneEl.textContent = "";
        thumb = document.createElement("span");
        thumb.className = "cs-zone-thumb";
        textEl = document.createElement("span");
        textEl.className = "cs-zone-text";
        hintEl = document.createElement("span");
        hintEl.className = "cs-zone-hint";
        hintEl.textContent = "C";
        hintEl.title = "Pressione C ou clique para trocar cenário";
        this.zoneEl.appendChild(thumb);
        this.zoneEl.appendChild(textEl);
        this.zoneEl.appendChild(hintEl);
      }
      return { thumb: thumb, textEl: textEl, hintEl: hintEl };
    }

    _updateZoneBanner() {
      if (!this.zoneEl || this._transitioning) {
        return;
      }
      const els = this._ensureZoneElements();
      if (!els) {
        return;
      }
      const stage =
        MK.GameManager && typeof MK.GameManager.getSelectedStage === "function"
          ? MK.GameManager.getSelectedStage()
          : null;
      const stageName = stage ? stage.name : null;
      const stageImg = stage ? stage.image : null;
      const isRandom = stage && stage.id === "random";

      if (isRandom || !stageImg) {
        let randEl = els.thumb.querySelector(".cs-zone-thumb-random");
        if (!randEl) {
          els.thumb.innerHTML = "";
          randEl = document.createElement("span");
          randEl.className = "cs-zone-thumb-random";
          randEl.textContent = "?";
          els.thumb.appendChild(randEl);
        }
      } else {
        let imgEl = els.thumb.querySelector("img");
        if (!imgEl) {
          els.thumb.innerHTML = "";
          imgEl = document.createElement("img");
          imgEl.alt = stageName || "Arena";
          els.thumb.appendChild(imgEl);
        }
        if (imgEl.getAttribute("src") !== stageImg) {
          imgEl.setAttribute("src", stageImg);
        }
        if (imgEl.getAttribute("alt") !== (stageName || "Arena")) {
          imgEl.setAttribute("alt", stageName || "Arena");
        }
      }

      const baseLabel = stageName
        ? "KOMBAT ZONE: " + stageName
        : MK.CharacterRoster
          ? MK.CharacterRoster.LAYOUT_CONFIG.zoneLabel
          : "KOMBAT ZONE: LAB-TADS";
      const sameSlot = this._p1Slot === this._p2Slot;
      const slot = this._gridData ? this._gridData.slots[this._p1Slot] : null;
      if (sameSlot && slot && !slot.isReserved) {
        els.textEl.textContent = baseLabel + " · MIRROR";
      } else {
        els.textEl.textContent = baseLabel;
      }
      els.hintEl.style.display = "none";
    }

    _tick(now) {
      if (!this._active || !this.ctx) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.0, (now - this._lastTime) / 1000));
      this._lastTime = now;
      this._elapsed += dt;

      this._updateBackdrop(dt);
      this._drawFrame(this._elapsed);
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    _updateBackdrop(dt) {
      for (let i = 0; i < this._embers.length; i++) {
        const e = this._embers[i];
        e.y -= e.speed * dt;
        e.x += Math.sin(this._elapsed * 2.0 + e.phase) * e.drift * dt;
        if (e.y < -8 || e.x < -10 || e.x > this.width + 10) {
          this._resetEmber(e, false);
        }
      }
      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        s.y += s.speed * dt;
        if (s.y - s.len * 13 > this.height + 20) {
          s.y = -20 - Math.random() * 60;
        }
      }
      for (let i = 0; i < this._pulses.length; i++) {
        const p = this._pulses[i];
        p.t = (p.t + p.speed * dt) % 1;
      }
    }

    _drawFrame(t) {
      if (!this.ctx) {
        return;
      }
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.42,
        24,
        w * 0.5,
        h * 0.48,
        380
      );
      bg.addColorStop(0.0, "#750d0c");
      bg.addColorStop(0.38, "#3e0508");
      bg.addColorStop(0.75, "#190205");
      bg.addColorStop(1.0, "#080103");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = "rgba(255, 160, 50, 0.055)";
      ctx.lineWidth = 1;
      for (let x = 20; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 20; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.font = "6px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        for (let j = 0; j < s.len; j++) {
          const yy = s.y - j * 13;
          if (yy < 26 || yy > 334) {
            continue;
          }
          const fade = (1 - j / s.len) * 0.14;
          const idx = (s.seed + j + Math.floor(t * 2)) % CODE_TOKENS.length;
          ctx.fillStyle =
            j === 0
              ? "rgba(255, 208, 108, " + (fade * 1.4).toFixed(3) + ")"
              : "rgba(220, 82, 24, " + fade.toFixed(3) + ")";
          ctx.fillText(CODE_TOKENS[idx], s.x, Math.round(yy));
        }
      }
      ctx.restore();

      ctx.save();
      ctx.lineWidth = 1.25;
      for (let i = 0; i < PCB_PATHS.length; i++) {
        const pts = PCB_PATHS[i];
        ctx.strokeStyle = "rgba(255, 132, 34, 0.14)";
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.stroke();
      }
      for (let i = 0; i < this._pulses.length; i++) {
        const p = this._pulses[i];
        const pos = this._samplePolyline(p.pts, p.t);
        ctx.fillStyle = "rgba(255, 212, 98, 0.72)";
        ctx.fillRect(Math.round(pos.x - 1.5), Math.round(pos.y - 1.5), 3, 3);
      }
      ctx.restore();

      const fire = ctx.createLinearGradient(0, h, 0, 238);
      const flick = 0.88 + Math.sin(t * 6.5) * 0.08;
      fire.addColorStop(0, "rgba(218, 52, 8, " + (0.28 * flick).toFixed(3) + ")");
      fire.addColorStop(0.5, "rgba(120, 14, 6, 0.10)");
      fire.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fire;
      ctx.fillRect(0, 238, w, h - 238);

      for (let i = 0; i < this._embers.length; i++) {
        const e = this._embers[i];
        const a = e.alpha * Math.min(1, e.y / 65);
        if (a <= 0.04) {
          continue;
        }
        if (e.temp > 0.65) {
          ctx.fillStyle = "rgba(255, 226, 120, " + a.toFixed(3) + ")";
        } else if (e.temp > 0.28) {
          ctx.fillStyle = "rgba(255, 118, 22, " + a.toFixed(3) + ")";
        } else {
          ctx.fillStyle = "rgba(218, 42, 14, " + a.toFixed(3) + ")";
        }
        ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size, e.size);
      }
    }

    _samplePolyline(pts, t) {
      const segs = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segs.push(d);
        total += d;
      }
      let target = t * total;
      for (let i = 0; i < segs.length; i++) {
        if (target <= segs[i] || i === segs.length - 1) {
          const r = segs[i] > 0 ? target / segs[i] : 0;
          return {
            x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r,
            y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r
          };
        }
        target -= segs[i];
      }
      return { x: pts[0][0], y: pts[0][1] };
    }
  }

  MK.CharacterSelectScreen = CharacterSelectScreen;
})((window.MortalKode = window.MortalKode || {}));
