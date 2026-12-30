(function (MK) {
  "use strict";

  const AXIS_DEADZONE = 0.45;
  const TRIGGER_THRESHOLD = 0.5;
  const MENU_REPEAT_DELAY_MS = 320;
  const MENU_REPEAT_INTERVAL_MS = 110;

  /**
   * Mapeamento padrão (Standard Gamepad: Xbox, PlayStation, Switch Pro, genéricos).
   * Índices conforme especificação W3C Gamepad API.
   */
  const BTN = Object.freeze({
    A: 0,       // A (Xbox) / X (PS)
    B: 1,       // B (Xbox) / Círculo (PS)
    X: 2,       // X (Xbox) / Quadrado (PS)
    Y: 3,       // Y (Xbox) / Triângulo (PS)
    LB: 4,      // LB / L1
    RB: 5,      // RB / R1
    LT: 6,      // LT / L2
    RT: 7,      // RT / R2
    BACK: 8,    // Back / Select / Share
    START: 9,   // Start / Options
    UP: 12,
    DOWN: 13,
    LEFT: 14,
    RIGHT: 15
  });

  const PLAYER_CODES = Object.freeze([
    Object.freeze({
      left: "KeyA",
      right: "KeyD",
      up: "KeyW",
      down: "KeyS",
      punch: "KeyF",
      kick: "KeyG",
      block: "KeyH",
      special: "KeyE",
      superMove: "KeyQ",
      taunt: "KeyR"
    }),
    Object.freeze({
      left: "ArrowLeft",
      right: "ArrowRight",
      up: "ArrowUp",
      down: "ArrowDown",
      punch: "KeyJ",
      kick: "KeyK",
      block: "KeyL",
      special: "KeyU",
      superMove: "KeyI",
      taunt: "KeyO"
    })
  ]);

  const DIR_KEYS = Object.freeze(["left", "right", "up", "down"]);

  function isButtonDown(pad, index) {
    if (!pad || !pad.buttons || index < 0 || index >= pad.buttons.length) {
      return false;
    }
    const b = pad.buttons[index];
    if (typeof b === "number") {
      return b > TRIGGER_THRESHOLD;
    }
    return Boolean(b && (b.pressed || b.value > TRIGGER_THRESHOLD));
  }

  function readAxis(pad, index) {
    if (!pad || !pad.axes || index < 0 || index >= pad.axes.length) {
      return 0;
    }
    return Number(pad.axes[index]) || 0;
  }

  function isScreenVisible(id) {
    const el = document.getElementById(id);
    if (!el || el.hidden || el.classList.contains("is-hidden")) {
      return false;
    }
    return true;
  }

  function shortenPadName(rawId) {
    const clean = String(rawId || "GAMEPAD")
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
    if (!clean) {
      return "GAMEPAD";
    }
    return clean.length > 22 ? clean.slice(0, 22).trim() : clean;
  }

  function emitKeyDown(code, isRepeat) {
    if (!code || typeof KeyboardEvent !== "function") {
      return;
    }
    const ev = new KeyboardEvent("keydown", {
      code: code,
      key: code,
      repeat: Boolean(isRepeat),
      bubbles: true,
      cancelable: true
    });
    window.dispatchEvent(ev);
  }

  /**
   * Gerenciador plug-and-play de controles (Gamepad API) para P1 e P2.
   * Funciona em paralelo com teclado e touch sem interferir nos dois.
   */
  class GamepadManager {
    constructor() {
      this.input = null;
      this._mounted = false;
      this._rafId = null;
      this._slots = [null, null]; // gamepad.index atribuído a [P1, P2]
      this._slotVirtualCodes = [new Set(), new Set()];
      this._codeRefCounts = new Map();
      this._menuPrevButtons = [new Set(), new Set()];
      this._menuRepeatTimers = [new Map(), new Map()];
      this._lastContext = null;

      this._boundTick = this._tick.bind(this);
      this._boundConnected = this._handleConnected.bind(this);
      this._boundDisconnected = this._handleDisconnected.bind(this);
      this._boundReleaseAll = this.releaseAll.bind(this);
      this._boundVisibility = this._handleVisibility.bind(this);
    }

    init(inputManager) {
      this.input = inputManager || null;
      if (this._mounted) {
        return;
      }
      if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
        return;
      }
      this._mounted = true;

      window.addEventListener("gamepadconnected", this._boundConnected);
      window.addEventListener("gamepaddisconnected", this._boundDisconnected);
      window.addEventListener("blur", this._boundReleaseAll);
      document.addEventListener("visibilitychange", this._boundVisibility);

      this._scanExistingPads();
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    destroy() {
      if (!this._mounted) {
        return;
      }
      this.releaseAll();
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      window.removeEventListener("gamepadconnected", this._boundConnected);
      window.removeEventListener("gamepaddisconnected", this._boundDisconnected);
      window.removeEventListener("blur", this._boundReleaseAll);
      document.removeEventListener("visibilitychange", this._boundVisibility);
      this._mounted = false;
    }

    getConnectedSlots() {
      return [this._slots[0] !== null, this._slots[1] !== null];
    }

    releaseAll() {
      for (let slot = 0; slot < 2; slot++) {
        this._syncSlotVirtualCodes(slot, new Set());
        this._menuPrevButtons[slot].clear();
        this._menuRepeatTimers[slot].clear();
      }
    }

    _handleVisibility() {
      if (document.hidden) {
        this.releaseAll();
      }
    }

    _notify(slot, titleSuffix, text) {
      if (MK.Toasts && typeof MK.Toasts.show === "function") {
        MK.Toasts.show({
          title: "CONTROLE P" + (slot + 1) + (titleSuffix ? " · " + titleSuffix : ""),
          text: text,
          quiet: true
        });
      }
    }

    _assignSlot(pad, silent) {
      if (!pad || typeof pad.index !== "number") {
        return -1;
      }
      const existing = this._slots.indexOf(pad.index);
      if (existing !== -1) {
        return existing;
      }
      const freeSlot = this._slots.indexOf(null);
      if (freeSlot === -1) {
        return -1;
      }
      this._slots[freeSlot] = pad.index;
      if (!silent) {
        this._notify(freeSlot, "CONECTADO", shortenPadName(pad.id));
      }
      return freeSlot;
    }

    _scanExistingPads() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      if (!pads) {
        return;
      }
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected !== false) {
          this._assignSlot(pads[i], true);
        }
      }
    }

    _handleConnected(event) {
      if (event && event.gamepad) {
        this._assignSlot(event.gamepad, false);
      }
    }

    _handleDisconnected(event) {
      const pad = event && event.gamepad;
      if (!pad) {
        return;
      }
      const slot = this._slots.indexOf(pad.index);
      if (slot === -1) {
        return;
      }
      this._syncSlotVirtualCodes(slot, new Set());
      this._menuPrevButtons[slot].clear();
      this._menuRepeatTimers[slot].clear();
      this._slots[slot] = null;
      this._notify(slot, "DESCONECTADO", "USANDO TECLADO");
    }

    _getContext() {
      if (MK.Extras && typeof MK.Extras.isOpen === "function" && MK.Extras.isOpen()) {
        return "extras";
      }
      if (isScreenVisible("welcome-screen")) {
        return "welcome";
      }
      if (isScreenVisible("main-menu-screen")) {
        return "mainmenu";
      }
      if (isScreenVisible("match-rules-screen")) {
        return "rules";
      }
      if (isScreenVisible("stage-select-screen")) {
        return "stageselect";
      }
      if (isScreenVisible("character-select-screen")) {
        return "select";
      }
      const game = window.mortalKodeGame;
      if (game) {
        if (game.paused) {
          return "pause";
        }
        if (MK.Phase && game.phase === MK.Phase.MATCH_OVER) {
          return "match_over";
        }
      }
      return "fight";
    }

    _readState(pad) {
      const axX = readAxis(pad, 0);
      const axY = readAxis(pad, 1);
      return {
        left: isButtonDown(pad, BTN.LEFT) || axX < -AXIS_DEADZONE,
        right: isButtonDown(pad, BTN.RIGHT) || axX > AXIS_DEADZONE,
        up: isButtonDown(pad, BTN.UP) || axY < -AXIS_DEADZONE,
        down: isButtonDown(pad, BTN.DOWN) || axY > AXIS_DEADZONE,
        a: isButtonDown(pad, BTN.A),
        b: isButtonDown(pad, BTN.B),
        x: isButtonDown(pad, BTN.X),
        y: isButtonDown(pad, BTN.Y),
        lb: isButtonDown(pad, BTN.LB),
        rb: isButtonDown(pad, BTN.RB),
        lt: isButtonDown(pad, BTN.LT),
        rt: isButtonDown(pad, BTN.RT),
        back: isButtonDown(pad, BTN.BACK),
        start: isButtonDown(pad, BTN.START)
      };
    }

    _setRefCode(code, pressed) {
      if (!this.input || typeof this.input.setVirtualCode !== "function") {
        return;
      }
      const prev = this._codeRefCounts.get(code) || 0;
      if (pressed) {
        this._codeRefCounts.set(code, prev + 1);
        if (prev === 0) {
          this.input.setVirtualCode(code, true);
        }
      } else if (prev > 0) {
        const next = prev - 1;
        if (next === 0) {
          this._codeRefCounts.delete(code);
          this.input.setVirtualCode(code, false);
        } else {
          this._codeRefCounts.set(code, next);
        }
      }
    }

    _syncSlotVirtualCodes(slot, nextCodes) {
      const prevCodes = this._slotVirtualCodes[slot];
      prevCodes.forEach((code) => {
        if (!nextCodes.has(code)) {
          this._setRefCode(code, false);
        }
      });
      nextCodes.forEach((code) => {
        if (!prevCodes.has(code)) {
          this._setRefCode(code, true);
        }
      });
      this._slotVirtualCodes[slot] = nextCodes;
    }

    _buildVirtualCodesForContext(slot, state, context) {
      const map = PLAYER_CODES[slot];
      const codes = new Set();

      if (context === "pause") {
        if (state.up) codes.add(map.up);
        if (state.down) codes.add(map.down);
        if (state.a || state.x) codes.add("Enter");
        if (state.b || state.start) codes.add("Escape");
        return codes;
      }

      if (context === "match_over") {
        if (state.a || state.start) codes.add("Enter");
        if (state.b || state.back) codes.add("Escape");
        return codes;
      }

      // Combate ativo ("fight")
      if (state.left) codes.add(map.left);
      if (state.right) codes.add(map.right);
      if (state.up) codes.add(map.up);
      if (state.down) codes.add(map.down);

      if (state.x) codes.add(map.punch);
      if (state.a) codes.add(map.kick);
      if (state.b || state.rb) codes.add(map.block);
      if (state.y) codes.add(map.special);

      // LB / L1: atalho de Agarrão (Soco + Defesa simultâneos)
      if (state.lb) {
        codes.add(map.punch);
        codes.add(map.block);
      }

      if (state.rt) codes.add(map.superMove);
      if (state.lt) codes.add(map.taunt);
      if (state.start) codes.add("Escape");
      return codes;
    }

    _buildMenuActions(slot, state, context) {
      const map = PLAYER_CODES[slot];
      const active = new Map(); // actionKey -> { code, repeatable }

      if (context === "welcome") {
        if (state.a || state.start) {
          active.set("start", { code: "Enter", repeatable: false });
        }
        if (state.back) {
          active.set("how", { code: "KeyX", repeatable: false });
        }
        return active;
      }

      if (context === "extras") {
        if (state.left) active.set("left", { code: "ArrowLeft", repeatable: true });
        if (state.right) active.set("right", { code: "ArrowRight", repeatable: true });
        if (state.up) active.set("up", { code: "ArrowUp", repeatable: true });
        if (state.down) active.set("down", { code: "ArrowDown", repeatable: true });
        if (state.b || state.back || state.start) {
          active.set("close", { code: "Escape", repeatable: false });
        }
        return active;
      }

      if (context === "mainmenu" || context === "rules" || context === "stageselect") {
        if (state.up) active.set("up", { code: "ArrowUp", repeatable: true });
        if (state.down) active.set("down", { code: "ArrowDown", repeatable: true });
        if (context === "rules" || context === "stageselect") {
          if (state.left) active.set("left", { code: "ArrowLeft", repeatable: true });
          if (state.right) active.set("right", { code: "ArrowRight", repeatable: true });
        }
        if (state.a || state.start) {
          active.set("confirm", { code: "Enter", repeatable: false });
        }
        if (state.b || state.back) {
          active.set("back", { code: "Escape", repeatable: false });
        }
        return active;
      }

      // Seleção de personagens ("select")
      for (let i = 0; i < DIR_KEYS.length; i++) {
        const dir = DIR_KEYS[i];
        if (state[dir]) {
          active.set(dir, { code: map[dir], repeatable: true });
        }
      }
      if (state.a || state.x) {
        active.set("confirm", { code: map.punch, repeatable: false });
      }
      if (state.y) {
        active.set("skin", { code: map.kick, repeatable: false });
      }
      if (state.b) {
        active.set("cancel", { code: map.block, repeatable: false });
      }
      if (state.start) {
        active.set("fight", { code: "Enter", repeatable: false });
      }
      if (state.back) {
        active.set("back", { code: "Escape", repeatable: false });
      }
      if (state.rb || state.rt) {
        active.set("stage", { code: "KeyC", repeatable: false });
      }
      return active;
    }

    _processMenuSlot(slot, state, context, now) {
      const prevSet = this._menuPrevButtons[slot];
      const timers = this._menuRepeatTimers[slot];
      const active = this._buildMenuActions(slot, state, context);

      // Limpa ações soltas
      prevSet.forEach((key) => {
        if (!active.has(key)) {
          prevSet.delete(key);
          timers.delete(key);
        }
      });

      // Dispara borda de subida e auto-repeat suave em direcionais
      active.forEach((info, key) => {
        if (!prevSet.has(key)) {
          prevSet.add(key);
          if (info.repeatable) {
            timers.set(key, now + MENU_REPEAT_DELAY_MS);
          }
          emitKeyDown(info.code, false);
        } else if (info.repeatable) {
          const nextAt = timers.get(key) || Infinity;
          if (now >= nextAt) {
            timers.set(key, now + MENU_REPEAT_INTERVAL_MS);
            emitKeyDown(info.code, true);
          }
        }
      });
    }

    _tick(now) {
      if (!this._mounted) {
        return;
      }

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      // Detecta controles que já estavam plugados antes do evento gamepadconnected
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected !== false && this._slots.indexOf(p.index) === -1) {
            this._assignSlot(p, false);
          }
        }
      }

      const context = this._getContext();
      const isMenuContext =
        context === "welcome" ||
        context === "mainmenu" ||
        context === "rules" ||
        context === "stageselect" ||
        context === "select" ||
        context === "extras";

      if (this._lastContext !== null && this._lastContext !== context) {
        // Evita vazar botões segurados na transição de tela
        for (let s = 0; s < 2; s++) {
          this._syncSlotVirtualCodes(s, new Set());
        }
      }
      this._lastContext = context;

      for (let slot = 0; slot < 2; slot++) {
        const padIndex = this._slots[slot];
        const pad = padIndex !== null && pads ? pads[padIndex] : null;
        if (!pad || pad.connected === false) {
          this._syncSlotVirtualCodes(slot, new Set());
          this._menuPrevButtons[slot].clear();
          this._menuRepeatTimers[slot].clear();
          continue;
        }

        const state = this._readState(pad);
        if (isMenuContext) {
          this._syncSlotVirtualCodes(slot, new Set());
          this._processMenuSlot(slot, state, context, now);
        } else {
          this._menuPrevButtons[slot].clear();
          this._menuRepeatTimers[slot].clear();
          const codes = this._buildVirtualCodesForContext(slot, state, context);
          this._syncSlotVirtualCodes(slot, codes);
        }
      }

      this._rafId = window.requestAnimationFrame(this._boundTick);
    }
  }

  MK.GamepadManager = new GamepadManager();
  MK.GamepadManagerClass = GamepadManager;
})((window.MortalKode = window.MortalKode || {}));
