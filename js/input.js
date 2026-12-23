(function (MK) {
  "use strict";

  /**
   * Emula o InputMap da Godot com códigos físicos (KeyboardEvent.code) e
   * filas independentes de borda de subida para physics (_physics_process)
   * e renderização (_process).
   */
  class InputManager {
    constructor() {
      this._actionToCode = new Map();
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

    registerAction(action, physicalCode) {
      this._actionToCode.set(action, physicalCode);
      if (!this._codeToActions.has(physicalCode)) {
        this._codeToActions.set(physicalCode, []);
      }
      const list = this._codeToActions.get(physicalCode);
      if (list.indexOf(action) === -1) {
        list.push(action);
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

    isActionPressed(action) {
      const code = this._actionToCode.get(action);
      return code !== undefined && this._pressedCodes.has(code);
    }

    isActionJustPressedPhysics(action) {
      const code = this._actionToCode.get(action);
      return code !== undefined && this._physicsJustPressed.has(code);
    }

    isActionJustPressedProcess(action) {
      const code = this._actionToCode.get(action);
      return code !== undefined && this._processJustPressed.has(code);
    }

    endPhysicsTick() {
      this._physicsJustPressed.clear();
    }

    endProcessFrame() {
      this._processJustPressed.clear();
    }

    _handleKeyDown(event) {
      const code = event.code;
      if (!this._codeToActions.has(code)) {
        return;
      }

      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (
          code === "ArrowUp" ||
          code === "ArrowDown" ||
          code === "ArrowLeft" ||
          code === "ArrowRight" ||
          code === "Enter"
        ) {
          event.preventDefault();
        }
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
})(window.MortalKode = window.MortalKode || {});
