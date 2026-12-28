(function (MK) {
  "use strict";

  /**
   * Emula o InputMap da Godot com códigos físicos (KeyboardEvent.code),
   * suporte a múltiplas teclas por ação e filas independentes de borda de
   * subida para physics (_physics_process) e renderização (_process).
   */
  class InputManager {
    constructor() {
      this._actionToCodes = new Map();
      this._codeToActions = new Map();
      this._pressedCodes = new Set();
      this._physicsJustPressed = new Set();
      this._processJustPressed = new Set();
      this._attached = false;

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onClear = this.clearAll.bind(this);
      this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    }

    registerAction(action, physicalCodes) {
      const codes = Array.isArray(physicalCodes) ? physicalCodes : [physicalCodes];
      if (!this._actionToCodes.has(action)) {
        this._actionToCodes.set(action, []);
      }
      const actionList = this._actionToCodes.get(action);

      for (let i = 0; i < codes.length; i++) {
        const code = codes[i];
        if (!code) {
          continue;
        }
        if (actionList.indexOf(code) === -1) {
          actionList.push(code);
        }
        if (!this._codeToActions.has(code)) {
          this._codeToActions.set(code, []);
        }
        const boundActions = this._codeToActions.get(code);
        if (boundActions.indexOf(action) === -1) {
          boundActions.push(action);
        }
      }
    }

    attach() {
      if (this._attached) {
        return;
      }
      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onClear);
      document.addEventListener("visibilitychange", this._onVisibilityChange);
      this._attached = true;
    }

    detach() {
      if (!this._attached) {
        return;
      }
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      window.removeEventListener("blur", this._onClear);
      document.removeEventListener("visibilitychange", this._onVisibilityChange);
      this._attached = false;
    }

    clearAll() {
      this._pressedCodes.clear();
      this._physicsJustPressed.clear();
      this._processJustPressed.clear();
    }

    _hasAnyCodeIn(action, set) {
      const codes = this._actionToCodes.get(action);
      if (!codes) {
        return false;
      }
      for (let i = 0; i < codes.length; i++) {
        if (set.has(codes[i])) {
          return true;
        }
      }
      return false;
    }

    isActionPressed(action) {
      return this._hasAnyCodeIn(action, this._pressedCodes);
    }

    isActionJustPressedPhysics(action) {
      return this._hasAnyCodeIn(action, this._physicsJustPressed);
    }

    isActionJustPressedProcess(action) {
      return this._hasAnyCodeIn(action, this._processJustPressed);
    }

    endPhysicsTick() {
      this._physicsJustPressed.clear();
    }

    endProcessFrame() {
      this._processJustPressed.clear();
    }

    setVirtualCode(code, pressed) {
      if (!code || !this._codeToActions.has(code)) {
        return;
      }
      if (pressed) {
        if (!this._pressedCodes.has(code)) {
          this._pressedCodes.add(code);
          this._physicsJustPressed.add(code);
          this._processJustPressed.add(code);
        }
      } else {
        this._pressedCodes.delete(code);
      }
    }

    _handleKeyDown(event) {
      const target = event.target;
      const tag = target && target.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (target && target.isContentEditable)
      ) {
        return;
      }

      const code = event.code;
      if (!this._codeToActions.has(code)) {
        return;
      }

      // Atalhos do navegador e Alt+Enter (tela cheia) não são comandos da luta
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Enter" ||
        code === "NumpadEnter"
      ) {
        event.preventDefault();
      }

      if (event.repeat || this._pressedCodes.has(code)) {
        return;
      }

      this._pressedCodes.add(code);
      this._physicsJustPressed.add(code);
      this._processJustPressed.add(code);
    }

    _handleKeyUp(event) {
      this._pressedCodes.delete(event.code);
    }

    _handleVisibilityChange() {
      if (document.hidden) {
        this.clearAll();
      }
    }
  }

  MK.InputManager = InputManager;
})((window.MortalKode = window.MortalKode || {}));
