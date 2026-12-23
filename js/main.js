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
      subtitleLabel: document.getElementById("subtitle-label"),
    });

    const game = new MK.Game(input, renderer, hud);
    const audio = new MK.AudioManager();

    window.addEventListener("resize", function () {
      renderer.fitViewport();
    });
    renderer.fitViewport();

    const welcomeElement = document.getElementById("welcome-screen");
    if (welcomeElement && MK.WelcomeScreen) {
      const welcome = new MK.WelcomeScreen({
        container: welcomeElement,
        canvas: document.getElementById("welcome-canvas"),
        startButton: document.getElementById("btn-press-start"),
        sfxButton: document.getElementById("btn-sfx"),
        audio: audio,
        onStart: function () {
          input.clearAll();
          game.start();
        },
      });
      welcome.show();
      window.mortalKodeWelcome = welcome;
    } else {
      game.start();
    }

    window.mortalKodeGame = game;
    window.mortalKodeAudio = audio;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})((window.MortalKode = window.MortalKode || {}));
