(function (MK) {
  "use strict";

  function mkPixelArrow(dir) {
    const cls = dir === "left" ? "mk-px-arrow is-left" : "mk-px-arrow";
    const rects =
      dir === "left"
        ? '<rect x="3" y="0" width="1" height="1" />' +
          '<rect x="2" y="1" width="2" height="1" />' +
          '<rect x="1" y="2" width="7" height="1" />' +
          '<rect x="0" y="3" width="8" height="1" />' +
          '<rect x="1" y="4" width="7" height="1" />' +
          '<rect x="2" y="5" width="2" height="1" />' +
          '<rect x="3" y="6" width="1" height="1" />'
        : '<rect x="4" y="0" width="1" height="1" />' +
          '<rect x="4" y="1" width="2" height="1" />' +
          '<rect x="0" y="2" width="7" height="1" />' +
          '<rect x="0" y="3" width="8" height="1" />' +
          '<rect x="0" y="4" width="7" height="1" />' +
          '<rect x="4" y="5" width="2" height="1" />' +
          '<rect x="4" y="6" width="1" height="1" />';
    return (
      '<svg class="' + cls + '" viewBox="0 0 9 8" width="9" height="8" shape-rendering="crispEdges" aria-hidden="true">' +
      '<g transform="translate(1,1)" fill="#000000">' + rects + "</g>" +
      '<g fill="currentColor">' + rects + "</g>" +
      "</svg>"
    );
  }

  function mkPixelChevron(dir) {
    const cls = dir === "left" ? "mk-px-arrow mk-px-chevron is-left" : "mk-px-arrow mk-px-chevron";
    const rects =
      dir === "left"
        ? '<rect x="3" y="0" width="1" height="7" />' +
          '<rect x="2" y="1" width="1" height="5" />' +
          '<rect x="1" y="2" width="1" height="3" />' +
          '<rect x="0" y="3" width="1" height="1" />'
        : '<rect x="0" y="0" width="1" height="7" />' +
          '<rect x="1" y="1" width="1" height="5" />' +
          '<rect x="2" y="2" width="1" height="3" />' +
          '<rect x="3" y="3" width="1" height="1" />';
    return (
      '<svg class="' + cls + '" viewBox="0 0 5 8" width="5" height="8" shape-rendering="crispEdges" aria-hidden="true">' +
      '<g transform="translate(1,1)" fill="#000000">' + rects + "</g>" +
      '<g fill="currentColor">' + rects + "</g>" +
      "</svg>"
    );
  }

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

  const BACKDROP_CODE_TOKENS = Object.freeze([
    "0",
    "1",
    "01",
    "10",
    "{}",
    "=>",
    "if",
    "KO",
    "++",
    "&&",
    "0x",
    ";;",
    "<>",
    "fn"
  ]);

  const BACKDROP_PCB_PATHS = Object.freeze([
    [
      [24, 78],
      [74, 78],
      [98, 102],
      [138, 102]
    ],
    [
      [24, 272],
      [82, 272],
      [112, 242],
      [152, 242]
    ],
    [
      [616, 78],
      [566, 78],
      [542, 102],
      [502, 102]
    ],
    [
      [616, 272],
      [558, 272],
      [528, 242],
      [488, 242]
    ]
  ]);

  const ARCADE_FRAME_SVG =
    '<svg class="mk-arcade-frame" viewBox="0 0 640 360" width="640" height="360" shape-rendering="crispEdges" aria-hidden="true">' +
    // Contorno externo escuro (#141013)
    '<rect x="4" y="4" width="632" height="2" fill="#141013"/>' +
    '<rect x="4" y="354" width="632" height="2" fill="#141013"/>' +
    '<rect x="4" y="6" width="2" height="348" fill="#141013"/>' +
    '<rect x="634" y="6" width="2" height="348" fill="#141013"/>' +
    // Moldura pedra/bronze biselada (topo/esquerda claros, base/direita sombreados)
    '<rect x="6" y="6" width="628" height="2" fill="#b89b86"/>' +
    '<rect x="6" y="8" width="628" height="2" fill="#7d6556"/>' +
    '<rect x="6" y="6" width="2" height="348" fill="#b89b86"/>' +
    '<rect x="8" y="8" width="2" height="344" fill="#7d6556"/>' +
    '<rect x="6" y="352" width="628" height="2" fill="#42332a"/>' +
    '<rect x="8" y="350" width="624" height="2" fill="#6b5649"/>' +
    '<rect x="632" y="6" width="2" height="348" fill="#42332a"/>' +
    '<rect x="630" y="8" width="2" height="344" fill="#6b5649"/>' +
    // Contorno interno escuro (#141013)
    '<rect x="10" y="10" width="620" height="2" fill="#141013"/>' +
    '<rect x="10" y="348" width="620" height="2" fill="#141013"/>' +
    '<rect x="10" y="12" width="2" height="336" fill="#141013"/>' +
    '<rect x="628" y="12" width="2" height="336" fill="#141013"/>' +
    // Cantoneira superior esquerda + rebite
    '<rect x="2" y="2" width="16" height="16" fill="#141013"/>' +
    '<rect x="4" y="4" width="12" height="12" fill="#7d6556"/>' +
    '<rect x="4" y="4" width="12" height="2" fill="#b89b86"/>' +
    '<rect x="4" y="4" width="2" height="12" fill="#b89b86"/>' +
    '<rect x="4" y="14" width="12" height="2" fill="#42332a"/>' +
    '<rect x="14" y="4" width="2" height="12" fill="#6b5649"/>' +
    '<rect x="8" y="8" width="4" height="4" fill="#ffe259"/>' +
    '<rect x="10" y="10" width="2" height="2" fill="#c84b11"/>' +
    // Cantoneira superior direita + rebite
    '<rect x="622" y="2" width="16" height="16" fill="#141013"/>' +
    '<rect x="624" y="4" width="12" height="12" fill="#7d6556"/>' +
    '<rect x="624" y="4" width="12" height="2" fill="#b89b86"/>' +
    '<rect x="624" y="4" width="2" height="12" fill="#b89b86"/>' +
    '<rect x="624" y="14" width="12" height="2" fill="#42332a"/>' +
    '<rect x="634" y="4" width="2" height="12" fill="#6b5649"/>' +
    '<rect x="628" y="8" width="4" height="4" fill="#ffe259"/>' +
    '<rect x="630" y="10" width="2" height="2" fill="#c84b11"/>' +
    // Cantoneira inferior esquerda + rebite
    '<rect x="2" y="342" width="16" height="16" fill="#141013"/>' +
    '<rect x="4" y="344" width="12" height="12" fill="#7d6556"/>' +
    '<rect x="4" y="344" width="12" height="2" fill="#b89b86"/>' +
    '<rect x="4" y="344" width="2" height="12" fill="#b89b86"/>' +
    '<rect x="4" y="354" width="12" height="2" fill="#42332a"/>' +
    '<rect x="14" y="344" width="2" height="12" fill="#6b5649"/>' +
    '<rect x="8" y="348" width="4" height="4" fill="#ffe259"/>' +
    '<rect x="10" y="350" width="2" height="2" fill="#c84b11"/>' +
    // Cantoneira inferior direita + rebite
    '<rect x="622" y="342" width="16" height="16" fill="#141013"/>' +
    '<rect x="624" y="344" width="12" height="12" fill="#7d6556"/>' +
    '<rect x="624" y="344" width="12" height="2" fill="#b89b86"/>' +
    '<rect x="624" y="344" width="2" height="12" fill="#b89b86"/>' +
    '<rect x="624" y="354" width="12" height="2" fill="#42332a"/>' +
    '<rect x="634" y="344" width="2" height="12" fill="#6b5649"/>' +
    '<rect x="628" y="348" width="4" height="4" fill="#ffe259"/>' +
    '<rect x="630" y="350" width="2" height="2" fill="#c84b11"/>' +
    // Rebites decorativos nos pontos médios das bordas
    '<rect x="316" y="6" width="8" height="4" fill="#42332a"/>' +
    '<rect x="318" y="6" width="4" height="2" fill="#ffe259"/>' +
    '<rect x="316" y="350" width="8" height="4" fill="#42332a"/>' +
    '<rect x="318" y="350" width="4" height="2" fill="#ffe259"/>' +
    '<rect x="6" y="176" width="4" height="8" fill="#42332a"/>' +
    '<rect x="6" y="178" width="2" height="4" fill="#ffe259"/>' +
    '<rect x="630" y="176" width="4" height="8" fill="#42332a"/>' +
    '<rect x="632" y="178" width="2" height="4" fill="#ffe259"/>' +
    "</svg>";

  const SCREEN_BACKDROP_LAYERS =
    '<canvas class="mk-screen-canvas" width="640" height="360" aria-hidden="true"></canvas>' +
    '<div class="mk-screen-scanlines" aria-hidden="true"></div>' +
    '<div class="mk-screen-vignette" aria-hidden="true"></div>' +
    ARCADE_FRAME_SVG;

  /**
   * Fundo pixel-art animado 16-bit (gradiente carmesim-fogo, grade quente,
   * trilhas PCB, código caindo, fogo cintilante na base e brasas 2-3px).
   * Roda apenas enquanto a tela está ativa e é seguro em Node/vm sem canvas.
   */
  class ArcadeBackdrop {
    constructor(canvas) {
      this.canvas = canvas || null;
      this.ctx = null;
      this.width = (canvas && canvas.width) || 640;
      this.height = (canvas && canvas.height) || 360;

      if (this.canvas && typeof this.canvas.getContext === "function") {
        try {
          this.ctx = this.canvas.getContext("2d");
          if (this.ctx) {
            this.ctx.imageSmoothingEnabled = false;
          }
        } catch (_err) {
          this.ctx = null;
        }
      }

      this._active = false;
      this._rafId = null;
      this._lastTime = 0;
      this._elapsed = 0;
      this._reducedMotion = Boolean(
        typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );

      this._embers = this._createEmbers(38);
      this._streams = this._createStreams();
      this._pulses = this._createPulses();
      this._boundTick = this._tick.bind(this);
    }

    _createEmbers(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(this._resetEmber({}, true));
      }
      return list;
    }

    _resetEmber(e, randomY) {
      e.x = 20 + Math.random() * (this.width - 40);
      e.y = randomY
        ? Math.random() * this.height
        : this.height + 6 + Math.random() * 24;
      e.speed = 16 + Math.random() * 38;
      e.drift = (Math.random() - 0.5) * 12;
      e.phase = Math.random() * Math.PI * 2;
      e.size = Math.random() < 0.72 ? 2 : 3;
      e.alpha = 0.42 + Math.random() * 0.52;
      e.temp = Math.random();
      return e;
    }

    _createStreams() {
      const cols = [28, 52, 76, 564, 588, 612];
      return cols.map(function (x, i) {
        return {
          x: x,
          y: -Math.random() * 240,
          speed: 14 + (i % 3) * 6 + Math.random() * 6,
          len: 7 + (i % 3) * 2,
          seed: i * 19
        };
      });
    }

    _createPulses() {
      return BACKDROP_PCB_PATHS.map(function (pts, idx) {
        return {
          pts: pts,
          t: (idx * 0.29) % 1,
          speed: 0.22 + (idx % 3) * 0.07
        };
      });
    }

    start() {
      if (!this.ctx) {
        return;
      }
      if (this._active) {
        return;
      }
      this._active = true;
      this._drawFrame(this._elapsed);
      if (
        !this._reducedMotion &&
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
      ) {
        this._lastTime =
          typeof performance !== "undefined" && typeof performance.now === "function"
            ? performance.now()
            : Date.now();
        this._rafId = window.requestAnimationFrame(this._boundTick);
      }
    }

    stop() {
      this._active = false;
      if (
        this._rafId !== null &&
        typeof window !== "undefined" &&
        typeof window.cancelAnimationFrame === "function"
      ) {
        window.cancelAnimationFrame(this._rafId);
      }
      this._rafId = null;
    }

    _tick(now) {
      if (!this._active || !this.ctx) {
        return;
      }
      const ts = typeof now === "number" ? now : Date.now();
      const dt = Math.min(0.05, Math.max(0.0, (ts - this._lastTime) / 1000));
      this._lastTime = ts;
      this._elapsed += dt;

      this._update(dt);
      this._drawFrame(this._elapsed);
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    _update(dt) {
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
      const ctx = this.ctx;
      if (!ctx) {
        return;
      }
      const w = this.width;
      const h = this.height;

      // Gradiente radial carmesim-fogo (padrão Welcome / Seleção)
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

      // Grade sutil quente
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

      // Streams sutis de código caindo nas laterais
      ctx.save();
      ctx.font = "6px 'Press Start 2P', monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        for (let j = 0; j < s.len; j++) {
          const yy = s.y - j * 13;
          if (yy < 22 || yy > 338) {
            continue;
          }
          const fade = (1 - j / s.len) * 0.14;
          const idx = (s.seed + j + Math.floor(t * 2)) % BACKDROP_CODE_TOKENS.length;
          ctx.fillStyle =
            j === 0
              ? "rgba(255, 208, 108, " + (fade * 1.45).toFixed(3) + ")"
              : "rgba(220, 82, 24, " + fade.toFixed(3) + ")";
          ctx.fillText(BACKDROP_CODE_TOKENS[idx], s.x, Math.round(yy));
        }
      }
      ctx.restore();

      // Trilhas sutis de PCB + pulsos dourados
      ctx.save();
      ctx.lineWidth = 1.25;
      for (let i = 0; i < BACKDROP_PCB_PATHS.length; i++) {
        const pts = BACKDROP_PCB_PATHS[i];
        ctx.strokeStyle = "rgba(255, 132, 34, 0.14)";
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.stroke();
        const end = pts[pts.length - 1];
        ctx.fillStyle = "rgba(255, 168, 60, 0.24)";
        ctx.fillRect(end[0] - 2, end[1] - 2, 4, 4);
      }
      for (let i = 0; i < this._pulses.length; i++) {
        const p = this._pulses[i];
        const pos = this._samplePolyline(p.pts, p.t);
        ctx.fillStyle = "rgba(255, 212, 98, 0.72)";
        ctx.fillRect(Math.round(pos.x - 1.5), Math.round(pos.y - 1.5), 3, 3);
      }
      ctx.restore();

      // Fogo cintilante na base
      const fire = ctx.createLinearGradient(0, h, 0, 236);
      const flick = 0.88 + Math.sin(t * 6.5) * 0.08 + Math.sin(t * 11.7) * 0.04;
      fire.addColorStop(0, "rgba(235, 62, 10, " + (0.32 * flick).toFixed(3) + ")");
      fire.addColorStop(0.45, "rgba(140, 18, 6, " + (0.13 * flick).toFixed(3) + ")");
      fire.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fire;
      ctx.fillRect(0, 236, w, h - 236);

      // Brasas quadradas de 2-3px subindo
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
      this._backdrop = null;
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
        SCREEN_BACKDROP_LAYERS +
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

      this._backdrop = new ArcadeBackdrop(root.querySelector(".mk-screen-canvas"));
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
          '<span class="mk-menu-item-label"><span class="mk-menu-arrow">' + mkPixelChevron("right") + '</span><span>' +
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
      if (this._backdrop) {
        this._backdrop.start();
      }
      window.addEventListener("keydown", this._boundKeyDown, true);
      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("select");
      }
    }

    hide() {
      this._active = false;
      if (this._backdrop) {
        this._backdrop.stop();
      }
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
      this._backdrop = null;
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
        SCREEN_BACKDROP_LAYERS +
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
        '  <span>' + mkPixelArrow("left") + mkPixelArrow("right") + ' ALTERAR · ENTER CONTINUAR</span>' +
        '  <span>ESC VOLTAR AO MENU</span>' +
        "</div>";

      this._backdrop = new ArcadeBackdrop(root.querySelector(".mk-screen-canvas"));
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
      if (this._backdrop) {
        this._backdrop.start();
      }
      window.addEventListener("keydown", this._boundKeyDown, true);
    }

    hide() {
      this._active = false;
      if (this._backdrop) {
        this._backdrop.stop();
      }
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

      rows.push({
        id: "continue",
        isCta: true,
        html: "<span>CONTINUAR</span>" + mkPixelArrow("right") + "<span>ESCOLHER LUTADORES</span>",
        label: "CONTINUAR -> ESCOLHER LUTADORES"
      });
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
          btn.innerHTML = row.html || row.label;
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
          '  <button type="button" class="mk-rule-step" data-dir="-1" aria-label="Anterior">' + mkPixelChevron("left") + '</button>' +
          '  <span class="mk-rule-value">' +
          row.getValue() +
          "</span>" +
          '  <button type="button" class="mk-rule-step" data-dir="1" aria-label="Próximo">' + mkPixelChevron("right") + '</button>' +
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
      this._backdrop = null;

      this._boundKeyDown = this._handleKeyDown.bind(this);
      this._mount();
    }

    _mount() {
      const root = document.createElement("section");
      root.id = "stage-select-screen";
      root.className = "mk-screen mk-stage-screen is-hidden";
      root.setAttribute("aria-label", "Escolha de Arena");

      root.innerHTML =
        SCREEN_BACKDROP_LAYERS +
        '<header class="mk-screen-top">' +
        '  <button type="button" class="mk-screen-btn" id="ss-btn-back">' + mkPixelArrow("left") + '<span>LUTADORES</span></button>' +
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
        '      <button type="button" class="mk-stage-confirm-btn" id="ss-btn-confirm"><span>LUTAR</span>' + mkPixelChevron("right") + '</button>' +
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
        '  <span>' + mkPixelChevron("left") + mkPixelChevron("right") + ' ESCOLHER ARENA · ENTER CONFIRMAR</span>' +
        "  <span>ESC VOLTAR AOS LUTADORES</span>" +
        "</footer>";

      this.container = root;
      this._backdrop = new ArcadeBackdrop(root.querySelector(".mk-screen-canvas"));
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

      if (this._backdrop) {
        this._backdrop.start();
      }
      window.addEventListener("keydown", this._boundKeyDown, true);
    }

    hide() {
      this._active = false;
      this._transitioning = false;
      this._sessionToken += 1;
      if (this._backdrop) {
        this._backdrop.stop();
      }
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
        if (chosen.id === "random") {
          this.vsArenaEl.innerHTML = "<span>ALEATÓRIO</span>" + mkPixelArrow("right") + "<span>" + resolvedStage.name + "</span>";
        } else {
          this.vsArenaEl.textContent = "ARENA: " + resolvedStage.name;
        }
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
