(function (MK) {
  "use strict";

  function bootstrap() {
    const input = new MK.InputManager();
    MK.GameManager.init(input);
    input.attach();
    if (MK.TouchControls && typeof MK.TouchControls.init === "function") {
      MK.TouchControls.init(input);
    }
    if (MK.GamepadManager && typeof MK.GamepadManager.init === "function") {
      MK.GamepadManager.init(input);
    }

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

    const audio = new MK.AudioManager();
    const welcomeElement = document.getElementById("welcome-screen");
    const selectElement = document.getElementById("character-select-screen");

    let welcome = null;
    let mainMenu = null;
    let matchRules = null;
    let characterSelect = null;
    let stageSelect = null;

    const MODES_WITH_RULES = { "2p": true, cpu: true, arcade: true, survival: true };

    const shouldUseStageSelect = function () {
      if (!stageSelect) {
        return false;
      }
      if (MK.Campaign && MK.Campaign.isActive()) {
        return false;
      }
      if (MK.NetworkManager && MK.NetworkManager.isGuest()) {
        return false;
      }
      return true;
    };

    const launchMatchWithSync = function () {
      input.clearAll();
      if (typeof MK.triggerScreenTransition === "function") {
        MK.triggerScreenTransition(canvas);
      }
      game.start();
      if (MK.NetworkManager && MK.NetworkManager.isHost()) {
        MK.NetworkManager.sendStartMatch({
          p1Index: MK.GameManager.p1Index,
          p2Index: MK.GameManager.p2Index,
          p1Skin: MK.GameManager.p1Skin,
          p2Skin: MK.GameManager.p2Skin,
          stageIndex: MK.GameManager.getStages().indexOf(game.currentStage),
          roundsToWin: MK.GameManager.roundsToWin,
          roundTime: MK.GameManager.getRoundTime(),
          items: MK.Save ? MK.Save.getSetting("items") !== false : true,
          intros: MK.Save ? MK.Save.getSetting("intros") !== false : true
        });
      }
    };

    const showMainMenu = function () {
      input.clearAll();
      if (MK.GameManager && typeof MK.GameManager.setOnlineMatchRules === "function") {
        MK.GameManager.setOnlineMatchRules(null);
      }
      if (matchRules) matchRules.hide();
      if (stageSelect) stageSelect.hide();
      if (characterSelect) characterSelect.hide();
      if (mainMenu) {
        mainMenu.show();
      } else if (characterSelect) {
        characterSelect.show();
      } else if (welcome) {
        welcome.show();
      }
    };

    const game = new MK.Game(input, renderer, hud, {
      audio: audio,
      onBackToSelect: function () {
        input.clearAll();
        if (stageSelect) stageSelect.hide();
        if (characterSelect) {
          characterSelect.show();
        } else {
          showMainMenu();
        }
      },
      onBackToMenu: function () {
        showMainMenu();
      }
    });

    if (MK.MainMenuScreen) {
      mainMenu = new MK.MainMenuScreen({
        stage: stage,
        audio: audio,
        onSelectMode: function (modeId) {
          input.clearAll();
          if (modeId === "extras") {
            MK.Extras.open("moves");
            return;
          }
          if (modeId === "options") {
            MK.Extras.open("options");
            return;
          }
          if (modeId === "online") {
            if (MK.NetworkManager && typeof MK.NetworkManager.showModal === "function") {
              MK.NetworkManager.showModal();
            }
            return;
          }
          MK.GameManager.setGameMode(modeId);
          mainMenu.hide();
          if (MODES_WITH_RULES[modeId] && matchRules) {
            matchRules.show(modeId);
          } else if (characterSelect) {
            characterSelect.show();
          } else {
            game.start();
          }
        },
        onBack: function () {
          input.clearAll();
          if (welcome) {
            welcome.show();
            if (typeof MK.triggerScreenTransition === "function") {
              MK.triggerScreenTransition(welcomeElement);
            }
          }
        }
      });
      window.mortalKodeMainMenu = mainMenu;
    }

    if (MK.MatchRulesScreen) {
      matchRules = new MK.MatchRulesScreen({
        stage: stage,
        audio: audio,
        onContinue: function () {
          input.clearAll();
          if (characterSelect) {
            characterSelect.show();
          } else {
            game.start();
          }
        },
        onBack: function () {
          showMainMenu();
        }
      });
      window.mortalKodeMatchRules = matchRules;
    }

    if (MK.StageSelectScreen) {
      stageSelect = new MK.StageSelectScreen({
        stage: stage,
        audio: audio,
        onConfirm: function () {
          launchMatchWithSync();
        },
        onBack: function () {
          input.clearAll();
          if (characterSelect) {
            characterSelect.show();
          } else {
            showMainMenu();
          }
        }
      });
      window.mortalKodeStageSelect = stageSelect;
    }

    if (selectElement && MK.CharacterSelectScreen) {
      characterSelect = new MK.CharacterSelectScreen({
        container: selectElement,
        canvas: document.getElementById("character-select-canvas"),
        gridEl: document.getElementById("cs-grid"),
        zoneEl: document.getElementById("cs-zone-banner"),
        backButton: document.getElementById("cs-btn-back"),
        sfxButton: document.getElementById("cs-btn-sfx"),
        vsOverlay: document.getElementById("cs-vs-overlay"),
        vsP1Name: document.getElementById("cs-vs-p1-name"),
        vsP2Name: document.getElementById("cs-vs-p2-name"),
        p1StatusEl: document.getElementById("cs-p1-status"),
        p2StatusEl: document.getElementById("cs-p2-status"),
        p1Panel: document.getElementById("cs-p1-panel"),
        p2Panel: document.getElementById("cs-p2-panel"),
        audio: audio,
        skipVsOnConfirm: shouldUseStageSelect,
        onConfirm: function (data) {
          input.clearAll();
          if (MK.NetworkManager && MK.NetworkManager.isGuest()) {
            characterSelect.show();
            return;
          }
          if (MK.Campaign.isActive()) {
            if (typeof MK.triggerScreenTransition === "function") {
              MK.triggerScreenTransition(canvas);
            }
            game.openCampaign();
            return;
          }
          if (shouldUseStageSelect()) {
            stageSelect.show({ preloadPromise: data && data.preloadPromise });
            return;
          }
          launchMatchWithSync();
        },
        onBack: function () {
          input.clearAll();
          const isOnline = Boolean(MK.NetworkManager && MK.NetworkManager.isOnline());
          const mode = MK.GameManager ? MK.GameManager.gameMode : "2p";
          if (!isOnline && MODES_WITH_RULES[mode] && matchRules) {
            matchRules.show(mode);
          } else if (mainMenu) {
            mainMenu.show();
          } else if (welcome) {
            welcome.show();
          }
        }
      });
      window.mortalKodeCharacterSelect = characterSelect;
    }

    window.addEventListener("resize", function () {
      renderer.fitViewport();
    });
    renderer.fitViewport();

    if (welcomeElement && MK.WelcomeScreen) {
      welcome = new MK.WelcomeScreen({
        container: welcomeElement,
        canvas: document.getElementById("welcome-canvas"),
        startButton: document.getElementById("btn-press-start"),
        sfxButton: document.getElementById("btn-sfx"),
        audio: audio,
        onStart: function () {
          input.clearAll();
          if (mainMenu) {
            mainMenu.show();
          } else if (characterSelect) {
            characterSelect.show();
          } else {
            game.start();
          }
        }
      });
      welcome.show();
      window.mortalKodeWelcome = welcome;
    } else if (mainMenu) {
      mainMenu.show();
    } else if (characterSelect) {
      characterSelect.show();
    } else {
      game.start();
    }

    if (MK.NetworkManager) {
      MK.NetworkManager.mountUi();
      MK.NetworkManager.onRoomReady = function () {
        if (mainMenu && mainMenu.isActive()) {
          mainMenu.hide();
        }
        if (matchRules && matchRules.isActive()) {
          matchRules.hide();
        }
        if (stageSelect && stageSelect.isActive()) {
          stageSelect.hide();
        }
        if (characterSelect && !characterSelect._active) {
          MK.NetworkManager.hideModal();
          characterSelect.show();
        }
        if (characterSelect && typeof characterSelect.syncLocalSelectionToPeer === "function") {
          characterSelect.syncLocalSelectionToPeer();
        }
      };
      MK.NetworkManager.onSelectSync = function (msg) {
        if (characterSelect && typeof characterSelect.applyRemoteSelection === "function") {
          characterSelect.applyRemoteSelection(msg);
        }
      };
      let startToken = 0;
      MK.NetworkManager.onStartMatch = function (payload) {
        const token = ++startToken;
        MK.GameManager.selectCharacter(1, payload.p1Index, payload.p1Skin);
        MK.GameManager.selectCharacter(2, payload.p2Index, payload.p2Skin);
        // Descarta sprites de uma luta anterior: o renderer carrega os da skin recebida.
        MK.GameManager.setLoadedAssets(1, null);
        MK.GameManager.setLoadedAssets(2, null);
        MK.GameManager.selectStage(payload.stageIndex);
        if (typeof MK.GameManager.setOnlineMatchRules === "function") {
          MK.GameManager.setOnlineMatchRules(payload);
        }

        const startGuestBattle = function () {
          if (token !== startToken || !MK.NetworkManager.isGuest()) {
            return;
          }
          input.clearAll();
          if (welcome) {
            welcome.destroy();
            welcomeElement.classList.add("is-hidden");
          }
          if (mainMenu) {
            mainMenu.hide();
          }
          if (matchRules) {
            matchRules.hide();
          }
          if (stageSelect) {
            stageSelect.hide();
          }
          if (characterSelect) {
            characterSelect.hide();
          }
          if (typeof MK.triggerScreenTransition === "function") {
            MK.triggerScreenTransition(canvas);
          }
          game.start();
        };

        if (MK.CharacterLoader) {
          const p1Meta = MK.GameManager.getSelectedCharacter(1);
          const p2Meta = MK.GameManager.getSelectedCharacter(2);
          Promise.all([
            p1Meta ? MK.CharacterLoader.loadCharacterAssets(p1Meta) : Promise.resolve(null),
            p2Meta ? MK.CharacterLoader.loadCharacterAssets(p2Meta) : Promise.resolve(null)
          ]).then(function (packs) {
            MK.GameManager.setLoadedAssets(1, packs[0]);
            MK.GameManager.setLoadedAssets(2, packs[1]);
            startGuestBattle();
          }).catch(startGuestBattle);
        } else {
          startGuestBattle();
        }
      };

      const returnToSelect = function () {
        startToken += 1;
        game.stop();
        input.clearAll();
        if (MK.GameManager && typeof MK.GameManager.setOnlineMatchRules === "function") {
          MK.GameManager.setOnlineMatchRules(null);
        }
        if (stageSelect) {
          stageSelect.hide();
        }
        if (characterSelect) {
          characterSelect.show();
        }
      };
      MK.NetworkManager.onBackToSelect = returnToSelect;

      // Adversário (ou servidor) caiu no meio da luta: volta à seleção mostrando o motivo
      MK.NetworkManager.onPeerLeft = function () {
        startToken += 1;
        if (MK.GameManager && typeof MK.GameManager.setOnlineMatchRules === "function") {
          MK.GameManager.setOnlineMatchRules(null);
        }
        if (game.isNetMatch && game.isRunning()) {
          returnToSelect();
          MK.NetworkManager.showModal();
        } else if (stageSelect && stageSelect.isActive()) {
          stageSelect.hide();
          if (characterSelect) characterSelect.show();
          MK.NetworkManager.showModal();
        } else if (characterSelect && characterSelect.isTransitioning()) {
          characterSelect.hide();
          characterSelect.show();
          MK.NetworkManager.showModal();
        }
      };
    }

    audio.onSoundChange = function () {
      if (welcome) {
        welcome._syncSfxLabel();
      }
      if (mainMenu) {
        mainMenu.syncSfxLabel();
      }
      if (matchRules) {
        matchRules.syncSfxLabel();
      }
      if (stageSelect) {
        stageSelect.syncSfxLabel();
      }
      if (characterSelect) {
        characterSelect._syncSfxLabel();
      }
    };

    // M alterna o som. Durante a luta só vale com o jogo pausado: a tecla fica
    // colada no J/K/L do P2 e um esbarrão desligava a música no meio do round.
    let warnedAboutSound = false;
    window.addEventListener("keydown", function (event) {
      const tag = event.target && event.target.tagName;
      if (
        event.code !== "KeyM" ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        tag === "INPUT" ||
        tag === "TEXTAREA"
      ) {
        return;
      }
      if (game.isFighting()) {
        if (!warnedAboutSound) {
          warnedAboutSound = true;
          MK.Toasts.show({ title: "SOM", text: "PAUSE COM ESC PARA MUDAR", quiet: true });
        }
        return;
      }
      audio.toggle();
    });

    MK.Extras.mount(audio);
    MK.Secrets.init({ audio: audio, game: game, select: characterSelect });

    if (MK.FullscreenManager && typeof MK.FullscreenManager.init === "function") {
      MK.FullscreenManager.init({ renderer: renderer });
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