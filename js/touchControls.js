(function (MK) {
  "use strict";

  function isTouchEnvironment() {
    if (window.location && window.location.search.indexOf("touch=1") !== -1) {
      return true;
    }
    const coarse =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches;
    const hasTouch =
      "ontouchstart" in window ||
      (navigator && navigator.maxTouchPoints > 0);
    return Boolean(coarse || hasTouch);
  }

  class TouchControls {
    constructor() {
      this.input = null;
      this._mounted = false;
      this._activePointers = new Map(); // pointerId -> { btn, codes }
      this._codeRefCounts = new Map(); // code -> number of active buttons holding it
      this._layer = null;
      this._rotateHint = null;
      this._observer = null;
    }

    init(inputManager) {
      this.input = inputManager;
      if (this._mounted) {
        return;
      }
      this._mounted = true;

      if (isTouchEnvironment()) {
        document.body.classList.add("mk-touch-active");
      }

      // Ativa automaticamente no primeiro toque caso o navegador não tenha reportado coarse antes
      window.addEventListener(
        "touchstart",
        () => {
          document.body.classList.add("mk-touch-active");
        },
        { once: true, passive: true }
      );

      this._buildDom();
      this._bindBattleVisibility();
    }

    _buildDom() {
      const rotateHint = document.createElement("div");
      rotateHint.id = "mk-rotate-hint";
      rotateHint.className = "mk-rotate-hint";
      rotateHint.textContent = "GIRE O CELULAR PARA JOGAR MELHOR";
      document.body.appendChild(rotateHint);
      this._rotateHint = rotateHint;

      const layer = document.createElement("div");
      layer.id = "mk-touch-layer";
      layer.className = "mk-touch-layer";
      layer.setAttribute("aria-label", "Controles virtuais de toque");
      layer.innerHTML =
        '<div class="mk-touch-dpad" id="mk-touch-dpad">' +
        '  <button type="button" class="mk-dpad-btn mk-dpad-up" data-codes="KeyW" aria-label="Pular">&#9650;</button>' +
        '  <button type="button" class="mk-dpad-btn mk-dpad-left" data-codes="KeyA" aria-label="Esquerda">&#9664;</button>' +
        '  <div class="mk-dpad-center" aria-hidden="true"></div>' +
        '  <button type="button" class="mk-dpad-btn mk-dpad-right" data-codes="KeyD" aria-label="Direita">&#9654;</button>' +
        '  <button type="button" class="mk-dpad-btn mk-dpad-down" data-codes="KeyS" aria-label="Agachar">&#9660;</button>' +
        "</div>" +
        '<div class="mk-touch-meta">' +
        '  <button type="button" class="mk-touch-pill" data-codes="Escape" aria-label="Pausar">PAUSA</button>' +
        '  <button type="button" class="mk-touch-pill" data-codes="Enter" aria-label="Confirmar ou reiniciar">OK</button>' +
        "</div>" +
        '<div class="mk-touch-actions" id="mk-touch-actions">' +
        '  <button type="button" class="mk-act-btn mk-act-punch" data-codes="KeyF" aria-label="Soco">SOCO</button>' +
        '  <button type="button" class="mk-act-btn mk-act-kick" data-codes="KeyG" aria-label="Chute">CHUTE</button>' +
        '  <button type="button" class="mk-act-btn mk-act-block" data-codes="KeyH" aria-label="Defesa">DEF</button>' +
        '  <button type="button" class="mk-act-btn mk-act-special" data-codes="KeyE" aria-label="Golpe Especial">ESP</button>' +
        '  <button type="button" class="mk-act-btn mk-act-super" data-codes="KeyQ" aria-label="Super ou quebra-combo">SUPER</button>' +
        '  <button type="button" class="mk-act-btn mk-act-taunt" data-codes="KeyR" aria-label="Provocar">PROV</button>' +
        "</div>";

      document.body.appendChild(layer);
      this._layer = layer;

      const buttons = layer.querySelectorAll("button[data-codes]");
      for (let i = 0; i < buttons.length; i++) {
        this._bindButton(buttons[i]);
      }

      // Libera todos os botões virtuais se a aba perder foco
      window.addEventListener("blur", () => this.releaseAll());
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.releaseAll();
        }
      });
    }

    _bindButton(btn) {
      const codes = btn.getAttribute("data-codes").split(",").filter(Boolean);

      const press = (ev) => {
        ev.preventDefault();
        if (this._activePointers.has(ev.pointerId)) {
          return;
        }
        if (typeof btn.setPointerCapture === "function") {
          try {
            btn.setPointerCapture(ev.pointerId);
          } catch {
            // ignore
          }
        }
        this._activePointers.set(ev.pointerId, { btn, codes });
        btn.classList.add("is-pressed");
        for (let i = 0; i < codes.length; i++) {
          this._incCode(codes[i]);
        }
      };

      const release = (ev) => {
        ev.preventDefault();
        const entry = this._activePointers.get(ev.pointerId);
        if (!entry) {
          return;
        }
        this._activePointers.delete(ev.pointerId);
        entry.btn.classList.remove("is-pressed");
        for (let i = 0; i < entry.codes.length; i++) {
          this._decCode(entry.codes[i]);
        }
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", release);
      btn.addEventListener("contextmenu", (ev) => ev.preventDefault());
    }

    _incCode(code) {
      const prev = this._codeRefCounts.get(code) || 0;
      this._codeRefCounts.set(code, prev + 1);
      if (prev === 0 && this.input && typeof this.input.setVirtualCode === "function") {
        this.input.setVirtualCode(code, true);
      }
    }

    _decCode(code) {
      const prev = this._codeRefCounts.get(code) || 0;
      const next = Math.max(0, prev - 1);
      this._codeRefCounts.set(code, next);
      if (next === 0 && this.input && typeof this.input.setVirtualCode === "function") {
        this.input.setVirtualCode(code, false);
      }
    }

    releaseAll() {
      this._activePointers.forEach((entry) => {
        entry.btn.classList.remove("is-pressed");
      });
      this._activePointers.clear();
      this._codeRefCounts.forEach((count, code) => {
        if (count > 0 && this.input && typeof this.input.setVirtualCode === "function") {
          this.input.setVirtualCode(code, false);
        }
      });
      this._codeRefCounts.clear();
    }

    _syncBattleVisibility() {
      const welcome = document.getElementById("welcome-screen");
      const select = document.getElementById("character-select-screen");
      const welcomeHidden = !welcome || welcome.classList.contains("is-hidden");
      const selectHidden = !select || select.classList.contains("is-hidden");
      const inBattle = welcomeHidden && selectHidden;
      document.body.classList.toggle("mk-in-battle", inBattle);
      if (!inBattle) {
        this.releaseAll();
      }
    }

    _bindBattleVisibility() {
      this._syncBattleVisibility();
      const welcome = document.getElementById("welcome-screen");
      const select = document.getElementById("character-select-screen");
      if (typeof MutationObserver === "function") {
        this._observer = new MutationObserver(() => this._syncBattleVisibility());
        if (welcome) {
          this._observer.observe(welcome, { attributes: true, attributeFilter: ["class"] });
        }
        if (select) {
          this._observer.observe(select, { attributes: true, attributeFilter: ["class"] });
        }
      }
    }
  }

  MK.TouchControls = new TouchControls();
})((window.MortalKode = window.MortalKode || {}));
