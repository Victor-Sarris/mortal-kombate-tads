(function (MK) {
  "use strict";

  /**
   * Gerenciador unificado de Tela Cheia para PC (Chrome/Edge/Firefox/Safari)
   * e Celular (Android Chrome com trava opcional em paisagem + fallback 100dvh para iOS Safari).
   */
  class FullscreenManager {
    constructor() {
      this._buttons = [];
      this._pseudoActive = false;
      this._renderer = null;
      this._boundSync = this._syncState.bind(this);
    }

    init(options) {
      const cfg = options || {};
      this._renderer = cfg.renderer || null;

      this._mountButtons();

      document.addEventListener("fullscreenchange", this._boundSync);
      document.addEventListener("webkitfullscreenchange", this._boundSync);
      window.addEventListener("orientationchange", () => {
        window.setTimeout(() => this._refit(), 120);
      });

      // Atalho clássico de arcade no PC: Alt + Enter
      window.addEventListener("keydown", (ev) => {
        if (ev.altKey && ev.code === "Enter") {
          ev.preventDefault();
          if (ev.repeat) {
            return;
          }
          this.toggle();
        }
      });

      this._syncState();
    }

    isNativeFullscreen() {
      return Boolean(
        document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.msFullscreenElement
      );
    }

    isActive() {
      return this.isNativeFullscreen() || this._pseudoActive;
    }

    async toggle() {
      if (this.isActive()) {
        await this.exit();
      } else {
        await this.enter();
      }
    }

    async enter() {
      const target = document.documentElement;
      const req =
        target.requestFullscreen ||
        target.webkitRequestFullscreen ||
        target.msRequestFullscreen;

      if (typeof req === "function") {
        try {
          await req.call(target);
          this._pseudoActive = false;
          // No celular, tenta travar em paisagem automaticamente
          if (
            document.body.classList.contains("mk-touch-active") &&
            window.screen &&
            window.screen.orientation &&
            typeof window.screen.orientation.lock === "function"
          ) {
            try {
              await window.screen.orientation.lock("landscape");
            } catch {
              // Ignora caso o navegador não permita lock de orientação
            }
          }
          this._syncState();
          return;
        } catch {
          // Cai para fallback pseudo-fullscreen (ex.: iOS Safari ou política do iframe)
        }
      }

      this._pseudoActive = true;
      document.body.classList.add("mk-pseudo-fullscreen");
      try {
        window.scrollTo(0, 1);
      } catch {
        // ignore
      }
      this._syncState();
    }

    async exit() {
      if (this.isNativeFullscreen()) {
        const exitFn =
          document.exitFullscreen ||
          document.webkitExitFullscreen ||
          document.msExitFullscreen;
        if (typeof exitFn === "function") {
          try {
            await exitFn.call(document);
          } catch {
            // ignore
          }
        }
      }
      if (
        window.screen &&
        window.screen.orientation &&
        typeof window.screen.orientation.unlock === "function"
      ) {
        try {
          window.screen.orientation.unlock();
        } catch {
          // ignore
        }
      }
      this._pseudoActive = false;
      document.body.classList.remove("mk-pseudo-fullscreen");
      this._syncState();
    }

    _refit() {
      if (this._renderer && typeof this._renderer.fitViewport === "function") {
        this._renderer.fitViewport();
      } else {
        window.dispatchEvent(new Event("resize"));
      }
    }

    _syncState() {
      const active = this.isActive();
      document.body.classList.toggle("mk-fullscreen-active", active);
      for (let i = 0; i < this._buttons.length; i++) {
        const entry = this._buttons[i];
        entry.btn.setAttribute("aria-pressed", active ? "true" : "false");
        entry.btn.classList.toggle("is-fs-active", active);
        entry.btn.textContent = active ? entry.labelOn : entry.labelOff;
      }
      this._refit();
      window.setTimeout(() => this._refit(), 120);
    }

    _registerButton(btn, labelOff, labelOn) {
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggle();
      });
      this._buttons.push({ btn, labelOff, labelOn });
    }

    _mountButtons() {
      // 1) Tela Inicial: ao lado de SFX: ON
      const welcomeTopbar = document.querySelector("#welcome-screen .welcome-topbar");
      const sfxBtn = document.getElementById("btn-sfx");
      if (welcomeTopbar && sfxBtn && !document.getElementById("btn-welcome-fs")) {
        let rightGroup = welcomeTopbar.querySelector(".welcome-topbar-actions");
        if (!rightGroup) {
          rightGroup = document.createElement("div");
          rightGroup.className = "welcome-topbar-actions";
          welcomeTopbar.insertBefore(rightGroup, sfxBtn);
          rightGroup.appendChild(sfxBtn);
        }
        const btn = document.createElement("button");
        btn.id = "btn-welcome-fs";
        btn.className = "arcade-sfx-btn";
        btn.type = "button";
        btn.title = "Alternar Tela Cheia (Alt+Enter)";
        btn.setAttribute("aria-label", "Alternar tela cheia");
        rightGroup.insertBefore(btn, sfxBtn);
        this._registerButton(btn, "TELA CHEIA", "SAIR TELA");
      }

      // 2) Seleção de Personagens: compacto na barra superior esquerda (sem sobrepor TADS)
      const csLeft = document.querySelector("#character-select-screen .cs-topbar-left");
      if (csLeft && !document.getElementById("cs-btn-fs")) {
        const btn = document.createElement("button");
        btn.id = "cs-btn-fs";
        btn.className = "cs-top-btn";
        btn.type = "button";
        btn.title = "Alternar Tela Cheia (Alt+Enter)";
        btn.setAttribute("aria-label", "Alternar tela cheia");
        csLeft.appendChild(btn);
        this._registerButton(btn, "TELA", "SAIR");
      }

      // 3) Controles mobile durante a luta: ao lado de PAUSA / OK
      const touchMeta = document.querySelector("#mk-touch-layer .mk-touch-meta");
      if (touchMeta && !document.getElementById("mk-touch-fs")) {
        const btn = document.createElement("button");
        btn.id = "mk-touch-fs";
        btn.className = "mk-touch-pill";
        btn.type = "button";
        btn.setAttribute("aria-label", "Alternar tela cheia");
        touchMeta.appendChild(btn);
        this._registerButton(btn, "TELA", "SAIR");
      }
    }
  }

  MK.FullscreenManager = new FullscreenManager();
})((window.MortalKode = window.MortalKode || {}));
