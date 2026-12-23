(function (MK) {
  "use strict";

  const PALETTE = Object.freeze({
    BACKGROUND: "#1a1a2e",
    FLOOR: "#3a2f2a",
    FACE: "rgba(0, 0, 0, 0.5)",
    SWING: "rgba(255, 255, 255, 0.85)"
  });

  /**
   * Renderizador Canvas 2D (640x360 lógico) replicando stretch/mode="viewport"
   * e a ordem de z_index da Godot (-10 fundo, -5 chão, 1 corpo, 2 rosto/golpe).
   */
  class Renderer {
    constructor(canvas, stageElement, worldConstants) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.stage = stageElement;
      this.world = worldConstants;

      this.canvas.width = worldConstants.VIEW_W;
      this.canvas.height = worldConstants.VIEW_H;
      this.ctx.imageSmoothingEnabled = false;
    }

    fitViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw / this.world.VIEW_W, vh / this.world.VIEW_H);
      this.stage.style.transform = "scale(" + scale + ")";
    }

    render(fighters) {
      const ctx = this.ctx;

      // z_index = -10 (fundo)
      ctx.fillStyle = PALETTE.BACKGROUND;
      ctx.fillRect(0, 0, this.world.VIEW_W, this.world.VIEW_H);

      // z_index = -5 (chão visual: altura 60px a partir de FLOOR_Y)
      ctx.fillStyle = PALETTE.FLOOR;
      ctx.fillRect(
        0,
        this.world.FLOOR_Y,
        this.world.VIEW_W,
        this.world.VIEW_H - this.world.FLOOR_Y
      );

      const visuals = [];
      for (let i = 0; i < fighters.length; i++) {
        visuals.push(fighters[i].getVisualState());
      }

      // z_index = 1 (corpos de todos os lutadores)
      for (let i = 0; i < visuals.length; i++) {
        const v = visuals[i];
        ctx.fillStyle = v.bodyColor;
        ctx.fillRect(v.body.x, v.body.y, v.body.w, v.body.h);
      }

      // z_index = 2 (indicador de direção e golpe ativo)
      for (let i = 0; i < visuals.length; i++) {
        const v = visuals[i];
        ctx.fillStyle = PALETTE.FACE;
        ctx.fillRect(v.face.x, v.face.y, v.face.w, v.face.h);

        if (v.swingVisible) {
          ctx.fillStyle = PALETTE.SWING;
          ctx.fillRect(v.swing.x, v.swing.y, v.swing.w, v.swing.h);
        }
      }
    }
  }

  MK.Renderer = Renderer;
})(window.MortalKode = window.MortalKode || {});
