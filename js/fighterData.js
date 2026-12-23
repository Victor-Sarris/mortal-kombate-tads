(function (MK) {
  "use strict";

  function hexToRgb(hex) {
    const clean = String(hex).replace("#", "").trim();
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToCss(rgb) {
    const r = Math.max(0, Math.min(255, Math.round(rgb.r)));
    const g = Math.max(0, Math.min(255, Math.round(rgb.g)));
    const b = Math.max(0, Math.min(255, Math.round(rgb.b)));
    return "rgb(" + r + ", " + g + ", " + b + ")";
  }

  /** Replica Color.lerp(Color.WHITE, weight) da Godot. */
  function lerpColorToWhite(hex, weight) {
    const rgb = hexToRgb(hex);
    return rgbToCss({
      r: rgb.r + (255 - rgb.r) * weight,
      g: rgb.g + (255 - rgb.g) * weight,
      b: rgb.b + (255 - rgb.b) * weight
    });
  }

  /** Replica Color.darkened(amount) da Godot. */
  function darkenColor(hex, amount) {
    const factor = 1.0 - amount;
    const rgb = hexToRgb(hex);
    return rgbToCss({
      r: rgb.r * factor,
      g: rgb.g * factor,
      b: rgb.b * factor
    });
  }

  /** Ficha de lutador (equivalente a src/FighterData.gd). */
  class FighterData {
    constructor(options) {
      const cfg = options || {};
      this.displayName = cfg.displayName !== undefined ? cfg.displayName : "Lutador";
      this.color = cfg.color !== undefined ? cfg.color : "#ffffff";
      this.portrait = cfg.portrait !== undefined ? cfg.portrait : "";
      this.maxHealth = cfg.maxHealth !== undefined ? cfg.maxHealth : 100;
      this.walkSpeed = cfg.walkSpeed !== undefined ? cfg.walkSpeed : 220.0;
      this.jumpForce = cfg.jumpForce !== undefined ? cfg.jumpForce : 520.0;
      this.punchDamage = cfg.punchDamage !== undefined ? cfg.punchDamage : 8;
      this.kickDamage = cfg.kickDamage !== undefined ? cfg.kickDamage : 12;
      this.specialName = cfg.specialName !== undefined ? cfg.specialName : "Especial";
      this.specialDamage = cfg.specialDamage !== undefined ? cfg.specialDamage : 18;
    }
  }

  MK.ColorUtils = Object.freeze({
    hexToRgb: hexToRgb,
    rgbToCss: rgbToCss,
    lerpColorToWhite: lerpColorToWhite,
    darkenColor: darkenColor
  });
  MK.FighterData = FighterData;
})(window.MortalKode = window.MortalKode || {});
