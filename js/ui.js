(function (MK) {
  "use strict";

  const BAR_W = 256.0;
  const P1_BAR_X = 20.0;
  const P2_BAR_X = 640.0 - 20.0 - BAR_W;

  /** HUD em HTML/CSS sobreposto (equivalente ao CanvasLayer de src/Main.gd). */
  class HUD {
    constructor(elements) {
      this.p1Fill = elements.p1Fill;
      this.p2Fill = elements.p2Fill;
      this.p1Label = elements.p1Label;
      this.p2Label = elements.p2Label;
      this.centerLabel = elements.centerLabel;
      this.subtitleLabel = elements.subtitleLabel;
    }

    update(p1, p2, p1Wins, p2Wins) {
      if (!p1 || !p2) {
        return;
      }
      this._setFill(this.p1Fill, P1_BAR_X, false, p1.health / p1.data.maxHealth);
      this._setFill(this.p2Fill, P2_BAR_X, true, p2.health / p2.data.maxHealth);
      this.p1Label.textContent = p1.data.displayName + "   [" + p1Wins + "]";
      this.p2Label.textContent = "[" + p2Wins + "]   " + p2.data.displayName;
    }

    setCenter(text) {
      this.centerLabel.textContent = text;
    }

    setSubtitle(text) {
      this.subtitleLabel.textContent = text;
    }

    _setFill(element, originX, anchorRight, ratio) {
      const clamped = Math.max(0.0, Math.min(1.0, ratio));
      const width = BAR_W * clamped;
      element.style.width = width + "px";
      if (anchorRight) {
        element.style.left = (originX + BAR_W * (1.0 - clamped)) + "px";
      } else {
        element.style.left = originX + "px";
      }
    }
  }

  MK.HUD = HUD;
})(window.MortalKode = window.MortalKode || {});
