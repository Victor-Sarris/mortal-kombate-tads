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
      p1Wrap: document.getElementById("p1-bar-wrap"),
      p2Wrap: document.getElementById("p2-bar-wrap"),
      p1Fill: document.getElementById("p1-bar-fill"),
      p2Fill: document.getElementById("p2-bar-fill"),
      p1Damage: document.getElementById("p1-bar-damage"),
      p2Damage: document.getElementById("p2-bar-damage"),
      p1SpecialWrap: document.getElementById("p1-special-wrap"),
      p2SpecialWrap: document.getElementById("p2-special-wrap"),
      p1Core: document.getElementById("p1-medallion-core"),
      p2Core: document.getElementById("p2-medallion-core"),
      p1Portrait: document.getElementById("p1-portrait"),
      p2Portrait: document.getElementById("p2-portrait"),
      p1Label: document.getElementById("p1-label"),
      p2Label: document.getElementById("p2-label"),
      p1WinsEl: document.getElementById("p1-wins"),
      p2WinsEl: document.getElementById("p2-wins"),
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
