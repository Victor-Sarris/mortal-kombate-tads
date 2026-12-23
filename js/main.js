(function (MK) {
  "use strict";

  function bootstrap() {
    const input = new MK.InputManager();
    MK.GameManager.init(input);
    input.attach();

    const canvas = document.getElementById("game-canvas");
    const stage = document.getElementById("stage");
    const renderer = new MK.Renderer(canvas, stage, MK.WORLD);

    const hud = new MK.HUD({
      p1Fill: document.getElementById("p1-bar-fill"),
      p2Fill: document.getElementById("p2-bar-fill"),
      p1Label: document.getElementById("p1-label"),
      p2Label: document.getElementById("p2-label"),
      centerLabel: document.getElementById("center-label"),
      subtitleLabel: document.getElementById("subtitle-label")
    });

    const game = new MK.Game(input, renderer, hud);

    window.addEventListener("resize", function () {
      renderer.fitViewport();
    });

    game.start();
    window.mortalKodeGame = game;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window.MortalKode = window.MortalKode || {});
