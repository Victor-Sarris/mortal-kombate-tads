(function (MK) {
  "use strict";

  const TABS = Object.freeze([
    { id: "moves", label: "GOLPES" },
    { id: "how", label: "COMO JOGAR" },
    { id: "achievements", label: "CONQUISTAS" },
    { id: "records", label: "RECORDES" },
    { id: "options", label: "OPÇÕES" }
  ]);

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /** Painel de extras: lista de golpes, manual, conquistas, recordes e opções. */
  class Extras {
    constructor() {
      this.root = null;
      this.tab = "moves";
      this.charIndex = 0;
      this.audio = null;
      this.onClose = null;
      this._onKey = this._handleKey.bind(this);
    }

    mount(audio) {
      this.audio = audio || null;
      const stage = document.getElementById("stage");
      if (!stage || this.root) {
        return;
      }
      const el = document.createElement("div");
      el.id = "mk-extras";
      el.className = "mk-extras is-hidden";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Extras");
      el.innerHTML =
        '<div class="mk-extras-box">' +
        '<div class="mk-extras-tabs" role="tablist"></div>' +
        '<div class="mk-extras-body"></div>' +
        '<div class="mk-extras-foot"><span class="mk-extras-hint"></span>' +
        '<button type="button" class="mk-extras-close">FECHAR</button></div>' +
        "</div>";
      stage.appendChild(el);
      this.root = el;
      const self = this;
      const tabs = el.querySelector(".mk-extras-tabs");
      TABS.forEach(function (t) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mk-extras-tab";
        b.dataset.tab = t.id;
        b.setAttribute("role", "tab");
        b.textContent = t.label;
        b.addEventListener("click", function () {
          self.setTab(t.id);
          b.blur();
        });
        tabs.appendChild(b);
      });
      el.querySelector(".mk-extras-close").addEventListener("click", function () {
        self.close();
      });
      this._addOpenButton(document.querySelector(".welcome-topbar"), "arcade-sfx-btn", "btn-extras");
      this._addOpenButton(document.querySelector(".cs-topbar-left"), "cs-top-btn", "cs-btn-extras");
    }

    _addOpenButton(parent, className, id) {
      if (!parent) {
        return;
      }
      const self = this;
      const b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = className;
      b.textContent = "EXTRAS";
      b.setAttribute("aria-label", "Golpes, conquistas, recordes e opções (tecla X)");
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        b.blur();
        self.open();
      });
      const last = parent.lastElementChild;
      if (parent.classList.contains("welcome-topbar") && last) {
        const wrap = document.createElement("div");
        wrap.className = "welcome-topbar-actions";
        parent.appendChild(wrap);
        wrap.appendChild(b);
        wrap.appendChild(last);
      } else {
        parent.appendChild(b);
      }
    }

    isOpen() {
      return Boolean(this.root && !this.root.classList.contains("is-hidden"));
    }

    open(tab, charIndex, onClose) {
      if (!this.root) {
        return;
      }
      this.onClose = typeof onClose === "function" ? onClose : null;
      if (typeof charIndex === "number") {
        this.charIndex = charIndex;
      } else if (MK.GameManager) {
        this.charIndex = MK.GameManager.p1Index;
      }
      this.root.classList.remove("is-hidden");
      document.body.classList.add("mk-extras-open");
      window.addEventListener("keydown", this._onKey, true);
      this.setTab(tab || this.tab);
    }

    close() {
      if (!this.isOpen()) {
        return;
      }
      this.root.classList.add("is-hidden");
      document.body.classList.remove("mk-extras-open");
      window.removeEventListener("keydown", this._onKey, true);
      if (this.audio) {
        this.audio.playCancel();
      }
      const cb = this.onClose;
      this.onClose = null;
      if (cb) {
        cb();
      }
    }

    setTab(id) {
      this.tab = id;
      const tabs = this.root.querySelectorAll(".mk-extras-tab");
      for (let i = 0; i < tabs.length; i++) {
        const on = tabs[i].dataset.tab === id;
        tabs[i].classList.toggle("is-active", on);
        tabs[i].setAttribute("aria-selected", on ? "true" : "false");
      }
      if (this.audio) {
        this.audio.playMove(1);
      }
      this._render();
    }

    _handleKey(ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) {
        return;
      }
      ev.stopPropagation();
      const code = ev.code;
      if (code === "KeyM") {
        if (this.audio && !ev.repeat) {
          this.audio.toggle();
        }
        return;
      }
      if (["Tab", "Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].indexOf(code) !== -1) {
        ev.preventDefault();
      }
      const idx = TABS.findIndex((t) => t.id === this.tab);
      if ((code === "Escape" || code === "KeyX") && !ev.repeat) {
        this.close();
      } else if (code === "KeyD" || code === "ArrowRight" || code === "Tab") {
        this.setTab(TABS[(idx + 1) % TABS.length].id);
      } else if (code === "KeyA" || code === "ArrowLeft") {
        this.setTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
      } else if (code === "KeyS" || code === "ArrowDown") {
        this._scrollOrChar(1);
      } else if (code === "KeyW" || code === "ArrowUp") {
        this._scrollOrChar(-1);
      }
    }

    _scrollOrChar(step) {
      if (this.tab === "moves") {
        const n = MK.GameManager.roster.length;
        this.charIndex = (this.charIndex + step + n) % n;
        if (this.audio) {
          this.audio.playMove(1);
        }
        this._render();
      } else {
        this.root.querySelector(".mk-extras-body").scrollTop += step * 40;
      }
    }

    _render() {
      const body = this.root.querySelector(".mk-extras-body");
      const hint = this.root.querySelector(".mk-extras-hint");
      body.scrollTop = 0;
      hint.textContent = this.tab === "moves" ? "A/D: ABA · W/S: LUTADOR · ESC: FECHAR" : "A/D: ABA · W/S: ROLAR · ESC: FECHAR";
      body.innerHTML = this["_html_" + this.tab]();
      this._bind(body);
    }

    _bind(body) {
      const self = this;
      const each = function (sel, fn) {
        const list = body.querySelectorAll(sel);
        for (let i = 0; i < list.length; i++) {
          list[i].addEventListener("click", fn);
        }
      };
      each("[data-char]", function () {
        self.charIndex = Number(this.dataset.char);
        self._render();
      });
      each("[data-setting]", function () {
        const key = this.dataset.setting;
        MK.Save.setSetting(key, !MK.Save.getSetting(key));
        if (self.audio) {
          self.audio.playSelect(1);
        }
        self._render();
      });
      each("[data-reset]", function () {
        if (this.dataset.reset === "1") {
          MK.Save.reset();
          self._render();
        } else {
          this.dataset.reset = "1";
          this.textContent = "APAGAR TUDO MESMO? CLIQUE DE NOVO";
        }
      });
    }

    _html_moves() {
      const gm = MK.GameManager;
      const list = gm.characterCatalog;
      const entry = list[this.charIndex] || list[0];
      const d = MK.Moves.describe({ id: entry.id }, entry.specialName);
      const row = function (name, input, tip) {
        return (
          '<li><b>' + esc(name) + "</b><span>" + esc(input) + "</span>" + (tip ? "<i>" + esc(tip) + "</i>" : "") + "</li>"
        );
      };
      return (
        '<div class="mk-moves"><div class="mk-moves-chars">' +
        list
          .map((c, i) => {
            return (
              '<button type="button" data-char="' + i + '" class="' + (i === this.charIndex ? "is-active" : "") + '">' +
              '<img src="' + esc(c.portrait) + '" alt="" /><span>' + esc(c.name) + "</span></button>"
            );
          })
          .join("") +
        '</div><div class="mk-moves-list" style="--accent:' + esc(entry.accentColor) + '">' +
        "<h3>COMBOS DE " + esc(entry.name.toUpperCase()) + "</h3><ul>" +
        d.strings.map((s) => row(s.name, s.input)).join("") +
        "</ul><h3>ESPECIAIS (1 BARRA)</h3><ul>" +
        d.specials.map((s) => row(s.name.toUpperCase(), s.input, s.tip)).join("") +
        "</ul><h3>SUPER (3 BARRAS)</h3><ul>" +
        row(d.super.name, d.super.input, d.super.tip) +
        "</ul></div></div>"
      );
    }

    _html_how() {
      const rows = [
        ["ANDAR / PULAR / AGACHAR", "W A S D", "SETAS"],
        ["SOCO", "F", "J ou NUM1"],
        ["CHUTE", "G", "K ou NUM2"],
        ["DEFESA", "H", "L ou NUM3"],
        ["ESPECIAL (ESP)", "E", "U ou NUM0"],
        ["SUPER / QUEBRA-COMBO", "Q", "I ou NUM5"],
        ["PROVOCAR", "R", "O ou NUM4"]
      ];
      const tips = [
        ["GANCHO", "BAIXO + SOCO. Joga pra cima e pega quem pula."],
        ["RASTEIRA", "BAIXO + CHUTE. Só defende abaixado."],
        ["AGARRÃO", "SOCO + DEFESA juntos. Fura a defesa."],
        ["DASH", "Dois toques rápidos pra frente ou pra trás."],
        ["DEFESA PERFEITA", "Defenda na hora exata do golpe: não perde nada."],
        ["TRY / CATCH", "Apanhando num combo, aperte SUPER (gasta 2 barras)."],
        ["LEVANTAR RÁPIDO", "Caído, segure CIMA ou DEFESA."],
        ["FINALIZA!", "No último round, aperte SUPER quando o rival ficar tonto."],
        ["OBJETOS", "Soco quebra. Chute forte joga no rival. Podem soltar itens."],
        ["ITENS", "Cajuína: vida. Café: velocidade. Pendrive: barra. Pato: força. Bug: cuidado!"]
      ];
      return (
        '<div class="mk-how"><table><tr><th></th><th>P1</th><th>P2</th></tr>' +
        rows.map((r) => "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>").join("") +
        "</table><ul>" +
        tips.map((t) => "<li><b>" + esc(t[0]) + "</b> " + esc(t[1]) + "</li>").join("") +
        "</ul></div>"
      );
    }

    _html_achievements() {
      const S = MK.Save;
      const done = S.ACHIEVEMENTS.filter((a) => S.has(a.id)).length;
      return (
        '<p class="mk-ach-count">' + done + " DE " + S.ACHIEVEMENTS.length + '</p><ul class="mk-ach">' +
        S.ACHIEVEMENTS.map(function (a) {
          const has = S.has(a.id);
          const hidden = a.secret && !has;
          const prog = !has ? S.progress(a) : null;
          return (
            '<li class="' + (has ? "is-done" : "") + '"><span class="mk-ach-ico">' + (has ? "★" : hidden ? "?" : "☆") + "</span><b>" +
            (hidden ? "SEGREDO" : esc(a.name)) + "</b><i>" + (hidden ? "Tem algo escondido por aí..." : esc(a.desc)) + (prog ? " (" + prog + ")" : "") + "</i></li>"
          );
        }).join("") +
        "</ul>"
      );
    }

    _html_records() {
      const s = MK.Save.data.stats;
      const rows = [
        ["LUTAS", s.fights], ["VITÓRIAS", s.wins], ["MAIOR COMBO", s.bestCombo + " GOLPES"],
        ["MAIOR DANO NUM COMBO", s.bestComboDamage], ["SOBREVIVÊNCIA", s.bestSurvival + " VITÓRIAS"],
        ["ARCADE ZERADO", s.arcadeClears + "X"], ["FINALIZAÇÕES", s.fatals], ["OBJETOS QUEBRADOS", s.props], ["CAJUÍNAS", s.cajuinas]
      ];
      return '<table class="mk-records">' + rows.map((r) => "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>").join("") + "</table>";
    }

    _html_options() {
      const S = MK.Save;
      const opt = function (key, name, desc) {
        const on = S.getSetting(key);
        return (
          '<button type="button" class="mk-opt" data-setting="' + key + '" aria-pressed="' + Boolean(on) + '"><b>' + name + "</b><i>" + desc + "</i><span>" + (on ? "LIGADO" : "DESLIGADO") + "</span></button>"
        );
      };
      return (
        '<div class="mk-options">' +
        opt("items", "OBJETOS E ITENS", "Cones, caixas, cajuína... Desligue para luta séria.") +
        opt("intros", "ENTRADA DOS LUTADORES", "Animação antes do primeiro round.") +
        opt("turbo", "MODO TURBO", "A luta fica 25% mais rápida.") +
        '<button type="button" class="mk-opt is-danger" data-reset="0">APAGAR CONQUISTAS E RECORDES</button></div>'
      );
    }
  }

  MK.Extras = new Extras();
})((window.MortalKode = window.MortalKode || {}));
