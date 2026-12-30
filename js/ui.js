(function (MK) {
  "use strict";

  const BAR_W = 200.0;
  const TRAIL_HOLD_FRAMES = 18;
  const TRAIL_DECAY_PER_FRAME = 0.012;
  const HIT_FLASH_FRAMES = 6;
  const LOW_HEALTH_THRESHOLD = 0.25;

  function createFighterBarState() {
    return {
      lastRatio: 1.0,
      trailRatio: 1.0,
      holdTimer: 0,
      hitTimer: 0
    };
  }

  function createRuneSvg(won) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 7 10");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "20");
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.setAttribute("class", "win-rune-svg" + (won ? " is-won" : ""));

    const outer = "#141013";
    const body = won ? "#48b8ff" : "#3a3230";
    const glow = won ? "#b8f2ff" : "#544845";

    const rects = [
      // Runa em formato Othala/espada pixelada como na referência
      [3, 0, 1, 1, outer],
      [2, 1, 3, 1, outer],
      [1, 2, 5, 2, outer],
      [2, 4, 3, 1, outer],
      [1, 5, 5, 2, outer],
      [3, 8, 1, 2, outer],
      // Corpo da runa
      [3, 1, 1, 1, glow],
      [2, 2, 3, 2, body],
      [3, 2, 1, 1, glow],
      [3, 4, 1, 1, glow],
      [2, 5, 1, 2, body],
      [4, 5, 1, 2, body],
      [3, 8, 1, 1, glow]
    ];

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", String(r[0]));
      rect.setAttribute("y", String(r[1]));
      rect.setAttribute("width", String(r[2]));
      rect.setAttribute("height", String(r[3]));
      rect.setAttribute("fill", r[4]);
      svg.appendChild(rect);
    }

    return svg;
  }

  /** HUD em HTML/CSS sobreposto (equivalente ao CanvasLayer de src/Main.gd). */
  class HUD {
    constructor(elements) {
      this.p1Wrap = elements.p1Wrap;
      this.p2Wrap = elements.p2Wrap;
      this.p1Fill = elements.p1Fill;
      this.p2Fill = elements.p2Fill;
      this.p1Damage = elements.p1Damage;
      this.p2Damage = elements.p2Damage;
      this.p1SpecialWrap = elements.p1SpecialWrap;
      this.p2SpecialWrap = elements.p2SpecialWrap;
      this.p1Core = elements.p1Core;
      this.p2Core = elements.p2Core;
      this.p1Portrait = elements.p1Portrait;
      this.p2Portrait = elements.p2Portrait;
      this.p1Label = elements.p1Label;
      this.p2Label = elements.p2Label;
      this.p1WinsEl = elements.p1WinsEl;
      this.p2WinsEl = elements.p2WinsEl;
      this.centerLabel = elements.centerLabel;
      this.subtitleLabel = elements.subtitleLabel;

      this._p1State = createFighterBarState();
      this._p2State = createFighterBarState();
      this._lastP1Wins = -1;
      this._lastP2Wins = -1;
      this._lastP1Color = "";
      this._lastP2Color = "";
      this._lastP1Name = "";
      this._lastP2Name = "";
      this._p1SpecialCache = this._cacheSpecialBar(this.p1SpecialWrap);
      this._p2SpecialCache = this._cacheSpecialBar(this.p2SpecialWrap);
    }

    _cacheSpecialBar(wrapEl) {
      if (!wrapEl) {
        return null;
      }
      const segs = Array.prototype.slice.call(wrapEl.querySelectorAll(".special-seg"));
      const fills = segs.map(function (seg) {
        return seg.querySelector(".special-seg-fill");
      });
      return {
        wrap: wrapEl,
        segs: segs,
        fills: fills,
        lastPcts: segs.map(function () {
          return -1;
        }),
        lastFull: null
      };
    }

    update(p1, p2, p1Wins, p2Wins) {
      if (!p1 || !p2) {
        return;
      }

      const p1Ratio = p1.health / p1.data.maxHealth;
      const p2Ratio = p2.health / p2.data.maxHealth;

      this._updateBar(
        this.p1Wrap,
        this.p1Fill,
        this.p1Damage,
        this._p1State,
        p1Ratio,
        false
      );
      this._updateBar(
        this.p2Wrap,
        this.p2Fill,
        this.p2Damage,
        this._p2State,
        p2Ratio,
        true
      );

      if (this.p1Core && p1.data.color && this._lastP1Color !== p1.data.color) {
        this.p1Core.style.backgroundColor = p1.data.color;
        this._lastP1Color = p1.data.color;
      }
      if (this.p2Core && p2.data.color && this._lastP2Color !== p2.data.color) {
        this.p2Core.style.backgroundColor = p2.data.color;
        this._lastP2Color = p2.data.color;
      }

      const p1PortraitSrc =
        p1.data.portrait ||
        (p1.characterMeta && p1.characterMeta.portrait) ||
        null;
      const p2PortraitSrc =
        p2.data.portrait ||
        (p2.characterMeta && p2.characterMeta.portrait) ||
        null;
      this._updatePortrait(this.p1Portrait, p1PortraitSrc, p1.characterMeta);
      this._updatePortrait(this.p2Portrait, p2PortraitSrc, p2.characterMeta);

      this._updateSpecialBar(
        this._p1SpecialCache,
        (p1.specialEnergy || 0) / (p1.maxSpecial || 100)
      );
      this._updateSpecialBar(
        this._p2SpecialCache,
        (p2.specialEnergy || 0) / (p2.maxSpecial || 100)
      );

      if (this.p1Label && this._lastP1Name !== p1.data.displayName) {
        this.p1Label.textContent = p1.data.displayName;
        this._lastP1Name = p1.data.displayName;
      }
      if (this.p2Label && this._lastP2Name !== p2.data.displayName) {
        this.p2Label.textContent = p2.data.displayName;
        this._lastP2Name = p2.data.displayName;
      }

      const roundsToWin =
        (MK.GameManager && MK.GameManager.roundsToWin) || 2;
      if (this._lastRoundsToWin !== roundsToWin) {
        this._lastP1Wins = -1;
        this._lastP2Wins = -1;
        this._lastRoundsToWin = roundsToWin;
      }
      if (this._lastP1Wins !== p1Wins) {
        this._renderWinPips(this.p1WinsEl, p1Wins, roundsToWin, false);
        this._lastP1Wins = p1Wins;
      }
      if (this._lastP2Wins !== p2Wins) {
        this._renderWinPips(this.p2WinsEl, p2Wins, roundsToWin, true);
        this._lastP2Wins = p2Wins;
      }
    }

    /** Força redesenhar as vitórias (a quantidade de rounds muda conforme o modo). */
    resetPips() {
      this._lastP1Wins = -1;
      this._lastP2Wins = -1;
      this._lastRoundsToWin = -1;
    }

    /** Esconde as barras nas telas cheias do Arcade. */
    setBarsHidden(hidden) {
      const root = this.p1Wrap ? this.p1Wrap.parentNode : null;
      if (root) {
        root.classList.toggle("is-screen", Boolean(hidden));
      }
    }

    setCenter(text) {
      this.centerLabel.textContent = text;
    }

    setSubtitle(text) {
      this.subtitleLabel.textContent = text;
    }

    setOverlayHidden(hidden) {
      const vis = hidden ? "hidden" : "";
      if (this.centerLabel) {
        this.centerLabel.style.visibility = vis;
      }
      if (this.subtitleLabel) {
        this.subtitleLabel.style.visibility = vis;
      }
    }

    _updateBar(wrapEl, fillEl, damageEl, state, rawRatio, anchorRight) {
      const ratio = Math.max(0.0, Math.min(1.0, rawRatio));

      if (ratio < state.lastRatio - 0.0001) {
        state.holdTimer = TRAIL_HOLD_FRAMES;
        state.hitTimer = HIT_FLASH_FRAMES;
      } else if (ratio > state.lastRatio + 0.0001) {
        state.trailRatio = ratio;
        state.holdTimer = 0;
        state.hitTimer = 0;
      }
      state.lastRatio = ratio;

      if (state.trailRatio > ratio) {
        if (state.holdTimer > 0) {
          state.holdTimer -= 1;
        } else {
          state.trailRatio = Math.max(
            ratio,
            state.trailRatio - TRAIL_DECAY_PER_FRAME
          );
        }
      } else {
        state.trailRatio = ratio;
      }

      if (state.hitTimer > 0) {
        state.hitTimer -= 1;
        wrapEl.classList.add("is-hit");
      } else {
        wrapEl.classList.remove("is-hit");
      }

      if (ratio > 0.0 && ratio <= LOW_HEALTH_THRESHOLD) {
        wrapEl.classList.add("is-low");
      } else {
        wrapEl.classList.remove("is-low");
      }

      this._setBarRect(fillEl, anchorRight, ratio);
      if (damageEl) {
        this._setBarRect(damageEl, anchorRight, state.trailRatio);
      }
    }

    _setBarRect(element, anchorRight, ratio) {
      const clamped = Math.max(0.0, Math.min(1.0, ratio));
      const rawWidth = BAR_W * clamped;
      const width =
        clamped > 0.0 ? Math.max(4, Math.round(rawWidth / 2) * 2) : 0;
      element.style.width = width + "px";
      if (anchorRight) {
        element.style.left = BAR_W - width + "px";
      } else {
        element.style.left = "0px";
      }
    }

    _renderWinPips(container, wins, total, reverse) {
      if (!container) {
        return;
      }
      container.innerHTML = "";
      for (let i = 0; i < total; i++) {
        const wonIndex = reverse ? total - 1 - i : i;
        container.appendChild(createRuneSvg(wonIndex < wins));
      }
    }

    _updatePortrait(imgEl, src, meta) {
      if (!imgEl) {
        return;
      }
      imgEl.classList.toggle("is-glitch", Boolean(meta && meta.fx === "glitch"));
      if (src) {
        if (imgEl.getAttribute("src") !== src) {
          imgEl.setAttribute("src", src);
        }
        imgEl.classList.add("has-src");
      } else {
        imgEl.removeAttribute("src");
        imgEl.classList.remove("has-src");
      }
    }

    _updateSpecialBar(cache, rawRatio) {
      if (!cache || !cache.wrap) {
        return;
      }
      const ratio = Math.max(0.0, Math.min(1.0, rawRatio));
      const isFull = ratio >= 0.999;
      if (cache.lastFull !== isFull) {
        cache.wrap.classList.toggle("is-full", isFull);
        cache.lastFull = isFull;
      }
      const segs = cache.segs;
      const total = segs.length || 3;
      const scaled = ratio * total;

      for (let i = 0; i < segs.length; i++) {
        const segFill = Math.max(0.0, Math.min(1.0, scaled - i));
        const pct = Math.round(segFill * 100);
        if (cache.lastPcts[i] === pct) {
          continue;
        }
        cache.lastPcts[i] = pct;
        const fill = cache.fills[i];
        if (fill) {
          fill.style.width = pct + "%";
        }
        segs[i].classList.toggle("is-ready", segFill >= 0.999);
      }
    }
  }

  MK.HUD = HUD;
})(window.MortalKode = window.MortalKode || {});
