(function (MK) {
  "use strict";

  const KONAMI = Object.freeze([
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA"
  ]);
  const NOT_FOUND = Object.freeze(["Digit4", "Digit0", "Digit4"]);
  const SUDO = Object.freeze(["KeyS", "KeyU", "KeyD", "KeyO"]);

  /** Avisos rápidos (conquista, liberado, segredo) em qualquer tela. */
  const Toasts = {
    root: null,
    queue: [],
    busy: false,

    show: function (toast) {
      this.queue.push(toast);
      this._next();
    },

    _next: function () {
      if (this.busy || this.queue.length === 0) {
        return;
      }
      if (!this.root) {
        const stage = document.getElementById("stage");
        if (!stage) {
          return;
        }
        this.root = document.createElement("div");
        this.root.className = "mk-toast";
        this.root.setAttribute("role", "status");
        stage.appendChild(this.root);
      }
      const t = this.queue.shift();
      const self = this;
      this.busy = true;
      this.root.textContent = "";
      const title = document.createElement("b");
      title.textContent = t.title;
      const text = document.createElement("span");
      text.textContent = t.text;
      this.root.appendChild(title);
      this.root.appendChild(text);
      this.root.classList.add("is-visible");
      if (this.audio && !t.quiet) {
        this.audio.playSecret();
      }
      window.setTimeout(function () {
        self.root.classList.remove("is-visible");
        window.setTimeout(function () {
          self.busy = false;
          self._next();
        }, 260);
      }, 2300);
    }
  };

  /** Códigos secretos digitados na tela inicial e na seleção. */
  const Secrets = {
    init: function (ctx) {
      this.ctx = ctx;
      this.buffer = [];
      Toasts.audio = ctx.audio;
      MK.Save.onToast = function (t) {
        Toasts.show(t);
      };
      const self = this;
      window.addEventListener(
        "keydown",
        function (ev) {
          const tag = ev.target && ev.target.tagName;
          if (ev.repeat || tag === "INPUT" || tag === "TEXTAREA" || ctx.game.isRunning()) {
            return;
          }
          self._push(ev.code);
        },
        true
      );
      // No celular: 7 toques no emblema TADS valem o código clássico
      const emblem = document.querySelector(".welcome-emblem-tads");
      let taps = 0;
      if (emblem) {
        emblem.style.pointerEvents = "auto";
        emblem.addEventListener("click", function () {
          taps += 1;
          if (taps === 7) {
            taps = 0;
            self.root();
          }
        });
      }
      this._greetDevs();
    },

    _push: function (code) {
      this.buffer.push(code);
      if (this.buffer.length > KONAMI.length) {
        this.buffer.shift();
      }
      if (this._ends(KONAMI)) {
        this.root();
      } else if (this._ends(NOT_FOUND)) {
        this.notFound();
      } else if (this._ends(SUDO)) {
        const on = !MK.Save.getSetting("turbo");
        MK.Save.setSetting("turbo", on);
        Toasts.show({ title: "$ SUDO", text: on ? "MODO TURBO LIGADO" : "MODO TURBO DESLIGADO" });
      } else {
        return;
      }
      this.buffer = [];
    },

    _ends: function (seq) {
      const b = this.buffer;
      if (b.length < seq.length) {
        return false;
      }
      for (let i = 0; i < seq.length; i++) {
        if (b[b.length - seq.length + i] !== seq[i]) {
          return false;
        }
      }
      return true;
    },

    root: function () {
      MK.Save.award("root");
      const fresh = MK.Save.unlock("glitch", "SKIN GLITCH PARA TODOS");
      MK.Save.unlock("sala404", "ARENA: SALA 404");
      if (!fresh) {
        Toasts.show({ title: "ROOT", text: "VOCÊ JÁ TEM ACESSO TOTAL" });
      }
      this._refresh();
    },

    notFound: function () {
      if (!MK.Save.unlock("sala404", "ARENA: SALA 404")) {
        Toasts.show({ title: "404", text: "ARENA ENCONTRADA" });
      }
      MK.GameManager.selectStageById("servidores");
      this._refresh();
    },

    _refresh: function () {
      const cs = this.ctx.select;
      if (cs && cs._active) {
        cs.refresh();
      }
    },

    /** Recado para quem abre o console do navegador. */
    _greetDevs: function () {
      const game = this.ctx.game;
      const css = "color:#ffe259;background:#1a1216;padding:2px 6px;font-weight:bold";
      console.log("%cMORTAL-KODE </>%c procurando bug? Digite mk.help()", css, "color:inherit");
      window.mk = Object.freeze({
        help: function () {
          console.log(
            "mk.caramelo()  chama o caramelo\nmk.bode()      chama o bode\nmk.chuva()     faz chover\nmk.noite()     anoitece\nmk.neve()      neva em Floriano"
          );
          return "Dica: tem um código clássico na tela inicial...";
        },
        caramelo: function () {
          game.life.sendCritter("caramelo");
          return "au au";
        },
        bode: function () {
          game.life.sendCritter("bode");
          return "béééé";
        },
        chuva: function () {
          game.life.env = { time: game.life.env.time, weather: "rain" };
          return "pega o guarda-chuva";
        },
        noite: function () {
          game.life.env = { time: "night", weather: game.life.env.weather };
          return "boa noite";
        },
        neve: function () {
          game.life.env = { time: game.life.env.time, weather: "snow" };
          return "isso nunca aconteceu";
        }
      });
    }
  };

  MK.Toasts = Toasts;
  MK.Secrets = Secrets;
})((window.MortalKode = window.MortalKode || {}));
