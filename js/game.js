(function (MK) {
  "use strict";

  const Phase = Object.freeze({
    INTRO: 0,
    FIGHT: 1,
    ROUND_OVER: 2,
    MATCH_OVER: 3,
    /** Entrada dos lutadores antes do 1º round. */
    ENTRANCE: 4,
    /** Rival tonto esperando a finalização. */
    FINISH: 5,
    /** Animação de finalização. */
    FATAL: 6,
    /** Telas do Arcade e da Sobrevivência. */
    LADDER: 7,
    CONTINUE: 8,
    ENDING: 9
  });

  const ENTRANCES = Object.freeze({
    sarris: "dash", sabrina: "teleport", isac: "drop", jamily: "walk",
    izaque: "teleport", yasmim: "drop", pedrolucas: "dash", james: "walk"
  });
  const ENTRANCE_TIME = 3.1;
  const FINISH_TIME = 6.0;
  const SUPER_FREEZE = 0.78;
  const DUMMY_LABELS = Object.freeze({ idle: "PARADO", block: "DEFENDE", crouch: "AGACHA", jump: "PULA", cpu: "CPU" });

  const WORLD = Object.freeze({
    VIEW_W: 640.0,
    VIEW_H: 360.0,
    FLOOR_Y: 300.0,
    FLOOR_LEFT: -320.0,
    FLOOR_RIGHT: 960.0,
    P1_X: 200.0,
    P2_X: 440.0,
    FIXED_DT: 1.0 / 60.0,
    MAX_FRAME_DT: 0.1,
    ROUND_TIME: 99.0
  });

  /** Controlador principal da cena, rounds, hitstop, VFX e modo 1P vs CPU. */
  class Game {
    constructor(inputManager, renderer, hud, options) {
      const cfg = options || {};
      this.input = inputManager;
      this.renderer = renderer;
      this.hud = hud;
      this.audio = cfg.audio || null;
      this.onBackToSelect =
        typeof cfg.onBackToSelect === "function" ? cfg.onBackToSelect : null;
      this.onBackToMenu =
        typeof cfg.onBackToMenu === "function" ? cfg.onBackToMenu : null;

      this.floor = Object.freeze({
        left: WORLD.FLOOR_LEFT,
        right: WORLD.FLOOR_RIGHT,
        top: WORLD.FLOOR_Y
      });

      this.p1 = null;
      this.p2 = null;
      this.ai = null;
      this.projectiles = [];
      this._nextProjectileId = 1;
      this.currentStage = null;
      this.world = WORLD;
      this.arena = new MK.ArenaObjects(this);
      this.life = new MK.StageLife();
      this.finisher = null;
      /** Congelamento do super: { side, name, t, duration }. */
      this.cine = null;
      this._slowmo = { time: 0.0, scale: 1.0 };
      this.finishWinner = null;
      this.training = { dummy: "idle", hitboxes: false, last: 0, combo: 0, total: 0, idle: 0.0, frameAdv: null };
      this._matchStats = null;
      if (this.renderer) {
        this.renderer.scene = this;
      }

      this.p1Wins = 0;
      this.p2Wins = 0;
      this.roundNum = 0;
      this.phase = Phase.INTRO;
      this.phaseTime = 0.0;
      this._fightCuePlayed = false;
      this._hitstopTimer = 0.0;
      this._physicsTick = 0;
      this.projectiles = [];
      this.roundTimer = WORLD.ROUND_TIME;
      this.paused = false;
      this._pauseIndex = 0;
      this._running = false;
      this.isNetMatch = false;
      this.paused = false;
      this._syncPauseOverlay();
      this._rafId = null;
      this._lastTimestamp = 0;
      this._physicsAccum = 0.0;
      this._boundTick = this._tick.bind(this);

      this._buildFighters();
    }

    _buildFighters() {
      const net = MK.NetworkManager;
      const isOnline = Boolean(net && net.isOnline());
      const useCpu =
        !isOnline &&
        MK.GameManager &&
        (MK.GameManager.isCpuMode() || MK.GameManager.isTraining());

      this.ai = useCpu
        ? new MK.AIController(MK.GameManager.getCpuDifficulty(), "p2_")
        : null;

      if (this.ai && MK.GameManager.isTraining()) {
        this.ai.setDummy(this.training.dummy);
      }

      const p2InputSource =
        isOnline && net.isHost()
          ? net.remoteInput
          : this.ai || this.input;

      this.p1 = this._spawn(
        MK.GameManager.p1Data(),
        "p1_",
        1,
        WORLD.P1_X,
        MK.GameManager.getSelectedCharacter(1),
        MK.GameManager.getLoadedAssets(1),
        this.input
      );
      this.p2 = this._spawn(
        MK.GameManager.p2Data(),
        "p2_",
        -1,
        WORLD.P2_X,
        MK.GameManager.getSelectedCharacter(2),
        MK.GameManager.getLoadedAssets(2),
        p2InputSource
      );
      this.p1.opponent = this.p2;
      this.p2.opponent = this.p1;

      const onKO = this._onKnockedOut.bind(this);
      const onAttack = this._onAttackStarted.bind(this);
      const onHit = this._onHitLanded.bind(this);
      const onBlock = this._onBlocked.bind(this);
      const onProjectile = this._onProjectileSpawned.bind(this);

      const onEvent = this._onSpecialEvent.bind(this);

      const fighters = [this.p1, this.p2];
      for (let i = 0; i < fighters.length; i++) {
        fighters[i].on("special_event", onEvent);
        fighters[i].specialEnergy = fighters[i].maxSpecial / 3.0;
        fighters[i].immortal = !isOnline && MK.GameManager.isTraining();
        fighters[i].on("knocked_out", onKO);
        fighters[i].on("attack_started", onAttack);
        fighters[i].on("hit_landed", onHit);
        fighters[i].on("blocked", onBlock);
        fighters[i].on("projectile_spawned", onProjectile);
      }
      this.projectiles = [];
    }

    _spawn(data, prefix, facing, x, meta, assets, inputSource) {
      const f = new MK.Fighter(inputSource || this.input);
      f.setup(data, prefix, facing);
      f.characterId = meta ? meta.id : data && data.id ? data.id : null;
      f.characterMeta = meta || null;
      f.assets = assets || null;
      f.x = x;
      f.y = WORLD.FLOOR_Y - MK.FIGHTER_CONSTANTS.BODY_H / 2.0 - 1.0;
      return f;
    }

    reloadFighters() {
      this._buildFighters();
    }

    start() {
      if (this._running) {
        this.stop();
      }
      const gm = MK.GameManager;
      const campaign = MK.Campaign;
      if (!gm.isCampaignMode()) {
        campaign.end();
      }
      if (typeof gm.applyMatchSettings === "function") {
        gm.applyMatchSettings();
      } else {
        gm.roundsToWin = gm.isSurvival() ? 1 : 2;
      }
      this.finisher = null;
      this.cine = null;
      this._slowmo.time = 0.0;
      this.hud.resetPips();
      this.isNetMatch = Boolean(MK.NetworkManager && MK.NetworkManager.isOnline());
      this.p1Wins = 0;
      this.p2Wins = 0;
      this.roundNum = 0;
      this._physicsAccum = 0.0;
      this._hitstopTimer = 0.0;
      this.paused = false;
      this._pauseIndex = 0;
      this._syncPauseOverlay();
      if (
        MK.GameManager &&
        typeof MK.GameManager.resolveStageForMatch === "function"
      ) {
        this.currentStage = MK.GameManager.resolveStageForMatch();
        if (
          this.currentStage &&
          this.currentStage.image &&
          this.renderer &&
          typeof this.renderer.setStageBackground === "function"
        ) {
          this.renderer.setStageBackground(this.currentStage.image);
        }
      }
      this._buildFighters();
      this._matchStats = { parries: 0, tookDamage: false };
      MK.Sprites.preload(MK.ArenaObjects.IMAGES);
      this.arena.enabled =
        typeof gm.getMatchRule === "function"
          ? gm.getMatchRule("items")
          : MK.Save.getSetting("items") !== false;
      const stageId = this.currentStage ? this.currentStage.id : "";
      this.life.setStage(stageId, MK.StageLife.pickEnvironment(stageId));
      this._gatherCrowd();
      if (stageId === "servidores" && !this._isGuest()) {
        MK.Save.award("erro_404");
      }
      if (gm.isSurvival() && campaign.isActive() && campaign.active.health !== null) {
        this.p1.health = campaign.active.health;
      }
      if (this._isGuest()) {
        this.phase = Phase.INTRO;
        this.phaseTime = 0.0;
      } else if (
        this.isNetMatch ||
        gm.isTraining() ||
        (typeof gm.getMatchRule === "function"
          ? !gm.getMatchRule("intros")
          : MK.Save.getSetting("intros") === false)
      ) {
        this._startRound();
      } else {
        this._startEntrance();
      }
      this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);
      this.renderer.fitViewport();
      this.renderer.render([this.p1, this.p2], 0, this.projectiles);

      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("battle", true);
        this.audio.warmUp();
      }

      this._running = true;
      this._lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    isRunning() {
      return this._running;
    }

    /** true com a luta rolando na tela (sem pausa e fora da torre e do final). */
    isFighting() {
      const menus = [Phase.LADDER, Phase.CONTINUE, Phase.ENDING];
      return this._running && !this.paused && menus.indexOf(this.phase) === -1;
    }

    stop() {
      this._running = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.finisher = null;
      this.cine = null;
      if (this.hud) {
        this.hud.setOverlayHidden(false);
      }
    }

    canDamage() {
      return this.phase === Phase.FIGHT || this.phase === Phase.FINISH;
    }

    _slowDown(scale, seconds) {
      this._slowmo.scale = scale;
      this._slowmo.time = Math.max(this._slowmo.time, seconds);
    }

    /** Dois personagens fora da luta assistem do fundo do cenário. */
    _gatherCrowd() {
      const busy = [this.p1.characterId, this.p2.characterId];
      const free = MK.GameManager.characterCatalog.filter(function (c) {
        return busy.indexOf(c.id) === -1;
      });
      const pick = [];
      while (pick.length < 2 && free.length > 0) {
        pick.push(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
      }
      this.life.setCrowd(pick);
    }

    _tick(now) {
      if (!this._running) {
        return;
      }
      const rawDt = (now - this._lastTimestamp) / 1000.0;
      this._lastTimestamp = now;
      const frameDt = Math.max(0.0, Math.min(rawDt, WORLD.MAX_FRAME_DT));

      // Permite abrir/fechar o menu de pausa com ESC durante INTRO ou FIGHT
      if (
        (this.phase === Phase.INTRO || this.phase === Phase.FIGHT || this._isGuest()) &&
        !this.cine &&
        !MK.Extras.isOpen() &&
        this.input.isActionJustPressedProcess("back")
      ) {
        this._togglePause();
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        this.renderer.render([this.p1, this.p2], 0, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      // Torre, continue e final do Arcade ocupam a tela inteira
      if (this.phase >= Phase.LADDER) {
        this._processCampaignScreen(frameDt);
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        if (this._running) {
          this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
          this._rafId = window.requestAnimationFrame(this._boundTick);
        }
        return;
      }

      if (this.paused) {
        if (!MK.Extras.isOpen()) {
          this._processPauseMenu();
        }
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        if (!this._running) {
          return;
        }
        const netPaused = MK.NetworkManager;
        const guestLive = Boolean(netPaused && netPaused.isGuest());
        if (guestLive) {
          const snap = netPaused.consumeLatestState();
          if (snap) {
            this._applyNetSnapshot(snap);
          }
          this._consumeNetFx(netPaused.consumePendingFx());
          this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);
        }
        this.renderer.render([this.p1, this.p2], guestLive ? frameDt : 0, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      if (this._hitstopTimer > 0.0) {
        this._hitstopTimer = Math.max(0.0, this._hitstopTimer - frameDt);
        this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
        this.input.endPhysicsTick();
        if (this.ai && typeof this.ai.endPhysicsTick === "function") {
          this.ai.endPhysicsTick();
        }
        const netHitstop = MK.NetworkManager;
        if (
          netHitstop &&
          netHitstop.isHost() &&
          netHitstop.remoteInput &&
          typeof netHitstop.remoteInput.endPhysicsTick === "function"
        ) {
          netHitstop.remoteInput.endPhysicsTick();
        }
        this.input.endProcessFrame();
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      this.life.update(frameDt);
      this._tickCine(frameDt);

      const net = MK.NetworkManager;
      if (net && net.isGuest()) {
        this._tickFinisher(frameDt);
        net.sendLocalGuestInput(this.input);
        const snap = net.consumeLatestState();
        if (snap) {
          this._applyNetSnapshot(snap);
        }
        this._consumeNetFx(net.consumePendingFx());
        this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);
        this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      if (this.cine) {
        this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      let gameDt = frameDt;
      if (this._slowmo.time > 0.0) {
        this._slowmo.time -= frameDt;
        gameDt *= this._slowmo.scale;
      } else if (MK.Save.getSetting("turbo") && !this.isNetMatch) {
        gameDt *= 1.25;
      }

      this._physicsAccum += gameDt;
      while (this._physicsAccum >= WORLD.FIXED_DT) {
        this._physicsStep(WORLD.FIXED_DT);
        this.input.endPhysicsTick();
        if (this.ai) {
          this.ai.endPhysicsTick();
        }
        if (net && net.isHost()) {
          net.remoteInput.endPhysicsTick();
        }
        this._physicsAccum -= WORLD.FIXED_DT;
        if (this.cine) {
          this._physicsAccum = 0.0;
          break;
        }
      }

      this._process(gameDt);
      if (!this._running) {
        return;
      }
      if (net && net.isHost()) {
        net.sendState(this._serializeNetSnapshot());
      }
      this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
      this.input.endProcessFrame();

      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    _physicsStep(dt) {
      if (this.phase === Phase.ENTRANCE || this.phase === Phase.FATAL) {
        return;
      }
      if (this.phase === Phase.FINISH) {
        this._checkFinishInput();
        if (this.phase !== Phase.FINISH) {
          return;
        }
      }
      if (this.ai) {
        if (this.phase === Phase.FINISH) {
          this.ai.clearAll();
        } else {
          this.ai.update(dt, this.p2, this.p1, this);
        }
      }
      const p1First = (this._physicsTick & 1) === 0;
      this._physicsTick = (this._physicsTick + 1) | 0;
      if (p1First) {
        this.p1.physicsProcess(dt, this.floor);
        this.p2.physicsProcess(dt, this.floor);
      } else {
        this.p2.physicsProcess(dt, this.floor);
        this.p1.physicsProcess(dt, this.floor);
      }
      MK.Projectiles.update(this, dt);
      this.arena.update(dt);
      this._checkPet(this.p1);
      this._checkPet(this.p2);
      if (MK.GameManager.isTraining() && !this.isNetMatch) {
        this._updateTraining(dt);
      }
    }

    /** Agachar do lado do caramelo faz carinho nele. */
    _checkPet(f) {
      if (f.state !== MK.FighterState.CROUCH || f.stateTime < 0.45 || !this.life.tryPet(f)) {
        return;
      }
      this._present({ type: "pet", x: f.x, y: f.y, side: this._sideOf(f) });
      if (this._isLocalHuman(f)) {
        MK.Save.award("caramelo");
      }
    }

    _tickCine(dt) {
      if (!this.cine) {
        return;
      }
      this.cine.t += dt;
      if (this.cine.t >= this.cine.duration) {
        this.cine = null;
        this._lastTimestamp = performance.now();
      }
    }

    _tickFinisher(dt) {
      if (!this.finisher) {
        return;
      }
      this.finisher.update(dt);
      if (this.finisher.done && this._isGuest()) {
        this.finisher = null;
        this.hud.setBarsHidden(false);
      }
    }

    _process(delta) {
      this.phaseTime += delta;
      this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);

      switch (this.phase) {
        case Phase.ENTRANCE:
          this._processEntrance(delta);
          break;

        case Phase.FINISH:
          if (this.phaseTime > FINISH_TIME) {
            const loser = this.finishWinner === this.p1 ? this.p2 : this.p1;
            loser._loseHealth(1, -loser.facing);
          }
          break;

        case Phase.FATAL:
          this._tickFinisher(delta);
          if (this.finisher && this.finisher.done) {
            this._endFinisher();
          }
          break;

        case Phase.INTRO:
          if (this.phaseTime < 1.0) {
            this.hud.setCenter("ROUND " + this.roundNum);
            this.hud.setSubtitle(
              this.roundNum === 1 && this.currentStage
                ? "ARENA: " + this.currentStage.name
                : ""
            );
          } else if (this.phaseTime < 1.7) {
            this.hud.setCenter("FIGHT!");
            if (!this._fightCuePlayed) {
              this._fightCuePlayed = true;
              this._sendNetFx("fight");
              if (this.audio && typeof this.audio.playFight === "function") {
                this.audio.playFight();
              }
            }
          } else {
            this.hud.setCenter("");
            this.hud.setSubtitle("");
            this._setControl(true);
            this.phase = Phase.FIGHT;
            this.phaseTime = 0.0;
          }
          break;

        case Phase.FIGHT:
          if ((!MK.GameManager.isTraining() || this.isNetMatch) && Number.isFinite(this.roundTimer)) {
            this.roundTimer = Math.max(0.0, this.roundTimer - delta);
          }
          if (this.renderer && typeof this.renderer.setRoundTimer === "function") {
            this.renderer.setRoundTimer(this.roundTimer);
          }
          if (Number.isFinite(this.roundTimer) && this.roundTimer <= 0.0) {
            this._onTimeOver();
          }
          break;

        case Phase.ROUND_OVER:
          if (this.phaseTime > 2.2) {
            if (
              this.p1Wins >= MK.GameManager.roundsToWin ||
              this.p2Wins >= MK.GameManager.roundsToWin
            ) {
              this._startMatchOver();
            } else {
              this._startRound();
            }
          }
          break;

        case Phase.MATCH_OVER:
          if (MK.Campaign.isActive()) {
            if (this.phaseTime > 2.0 || (this.phaseTime > 0.5 && this.input.isActionJustPressedProcess("restart"))) {
              this._advanceCampaign();
            }
            break;
          }
          this.hud.setSubtitle(
            this.onBackToSelect
              ? "ENTER: reiniciar  ·  ESC: personagens"
              : "Pressione ENTER para reiniciar"
          );
          if (this.input.isActionJustPressedProcess("restart")) {
            this._restartMatch();
          } else if (
            this.onBackToSelect &&
            this.input.isActionJustPressedProcess("back")
          ) {
            this._leaveToSelect();
          }
          break;

        default:
          break;
      }
    }

    _getConfiguredRoundTime() {
      const gm = MK.GameManager;
      const limit = gm && typeof gm.getRoundTime === "function" ? gm.getRoundTime() : WORLD.ROUND_TIME;
      return limit <= 0 ? Infinity : limit;
    }

    _startRound() {
      this.roundNum += 1;
      this._fightCuePlayed = false;
      this._hitstopTimer = 0.0;
      this._roundDamaged = { p1: false, p2: false };
      this.projectiles = [];
      this.roundTimer = this._getConfiguredRoundTime();
      this.paused = false;
      this._syncPauseOverlay();
      if (this.renderer && typeof this.renderer.setRoundTimer === "function") {
        this.renderer.setRoundTimer(this.roundTimer);
      }
      if (this.ai) {
        this.ai.clearAll();
      }
      if (this.renderer && typeof this.renderer.clearVfx === "function") {
        this.renderer.clearVfx();
      }
      this.finisher = null;
      this.finishWinner = null;
      this.arena.reset(this.currentStage ? this.currentStage.id : "");
      this._resetFighter(this.p1, WORLD.P1_X);
      this._resetFighter(this.p2, WORLD.P2_X);
      const canFinish = !MK.GameManager.isTraining() && !MK.GameManager.isSurvival();
      const last = MK.GameManager.roundsToWin - 1;
      this.p1.finishable = canFinish && this.p2Wins >= last;
      this.p2.finishable = canFinish && this.p1Wins >= last;
      this._setControl(false);
      this.hud.setCenter("ROUND " + this.roundNum);
      this.hud.setSubtitle("");
      this.phase = Phase.INTRO;
      this.phaseTime = 0.0;
      if (this.audio && typeof this.audio.playRoundStart === "function") {
        this.audio.playRoundStart();
      }
      this._sendNetFx("round");
      if (this.life.ringBell() && this.audio) {
        this.audio.playBell();
      }
    }

    _resetFighter(f, x) {
      // Na Sobrevivência a vida do P1 vem da luta anterior
      const carried =
        f === this.p1 && MK.GameManager.isSurvival() && MK.Campaign.isActive() ? MK.Campaign.active.health : null;
      f.health = carried !== null ? carried : f.data.maxHealth;
      // A energia que sobrou passa para o próximo round (mínimo de 1 barra)
      f.specialEnergy = Math.max(f.maxSpecial / 3.0, f.specialEnergy);
      f.healsLeft = 2;
      f.invulnTimer = 0.0;
      f.speedTimer = 0.0;
      f.powerTimer = 0.0;
      f.bugTimer = 0.0;
      f.stunTimer = 0.0;
      f.hidden = false;
      f.cinePose = null;
      f.cineY = 0;
      f.glitch = 0;
      f.blueTint = false;
      f._bufferedAttack = null;
      f.x = x;
      f.y = WORLD.FLOOR_Y - MK.FIGHTER_CONSTANTS.BODY_H / 2.0 - 1.0;
      f.velocity.x = 0.0;
      f.velocity.y = 0.0;
      f.isOnFloor = false;
      f.facing = f === this.p1 ? 1 : -1;
      f.enterState(MK.FighterState.IDLE);
    }

    _setControl(enabled) {
      this.p1.canControl = enabled;
      this.p2.canControl = enabled;
    }

    _onAttackStarted(_fighter, kind) {
      if (this.audio && typeof this.audio.playSwing === "function") {
        this.audio.playSwing(kind);
      }
      this._sendNetFx("swing", 0, 0, { kind: kind });
    }

    _onProjectileSpawned(fighter, detail) {
      const list = MK.Projectiles.spawn(this, fighter, detail);
      const first = list[0];
      if (detail.type === "ball" || detail.type === "fan" || detail.type === "split" || detail.type === "boomerang" || detail.type === "giant") {
        this.fxSpark(first.x, first.y, "special");
      } else if (this.audio) {
        this.audio.playRumble();
      }
    }

    fxSpark(x, y, kind) {
      this.renderer.spawnHitSpark(x, y, kind);
      this._sendNetFx("spark", x, y, { spark: kind });
    }

    fxClash(x, y) {
      this.renderer.spawnHitSpark(x, y, "special");
      this.renderer.triggerShake(4.0);
      if (this.audio) {
        this.audio.playBlock();
      }
      this._sendNetFx("spark", x, y, { shake: 4.0, block: 1 });
    }

    fxGround(x, y, shake, count) {
      this._present({ type: "ground", x: x, y: y, shake: shake, count: count });
    }

    fxProp(x, y, color, mode) {
      this._present({ type: "prop", x: x, y: y, color: color, mode: mode });
    }

    _onHitLanded(_fighter, detail) {
      const info = detail && typeof detail === "object" ? detail : { kind: detail || "punch" };
      const sound = MK.HitSounds.pick(info);
      if (this.audio && typeof this.audio.playHit === "function") {
        this.audio.playHit(sound, info.comboCount);
      }
      this._hitstopTimer = Math.max(this._hitstopTimer, info.hitstop || 0.05);
      this._trackCombo(info);

      if (this.renderer) {
        if (typeof this.renderer.triggerShake === "function") {
          this.renderer.triggerShake(info.shake || 3.0);
        }
        if (typeof this.renderer.spawnHitSpark === "function" && info.x !== undefined) {
          this.renderer.spawnHitSpark(info.x, info.y, this._sparkFor(info));
        }
        if (typeof this.renderer.showCombo === "function" && info.comboCount >= 2) {
          const attackerSide = info.attacker === this.p2 ? 2 : 1;
          this.renderer.showCombo(attackerSide, info.comboCount, info.comboDamage);
        }
      }
      this.life.onHeavy((info.shake || 0) >= 7 ? 2 : (info.shake || 0) >= 4 ? 1 : 0.4);
      this._sendNetFx("hit", info.x, info.y, {
        kind: info.kind,
        snd: sound,
        spark: this._sparkFor(info),
        dmg: info.comboDamage | 0,
        shake: info.shake || 3.0,
        combo: info.comboCount | 0,
        side: info.attacker === this.p2 ? 2 : 1
      });
    }

    _onBlocked(fighter, detail) {
      const info = detail && typeof detail === "object" ? detail : {};
      if (MK.GameManager.isTraining() && !this.isNetMatch && info.kind !== "tech") {
        this.training.frameAdv = this._computeFrameAdvantage(info, true);
        this.training.idle = 0.0;
      }
      if (fighter && !info.perfect && (info.damage > 0 || fighter.health < fighter.data.maxHealth)) {
        if (this._roundDamaged) {
          this._roundDamaged[fighter === this.p1 ? "p1" : "p2"] = true;
        }
        if (this._isLocalHuman(fighter) && this._matchStats) {
          this._matchStats.tookDamage = true;
        }
      }
      if (this.audio && typeof this.audio.playBlock === "function") {
        this.audio.playBlock();
      }
      this._hitstopTimer = Math.max(this._hitstopTimer, info.hitstop || 0.04);

      if (this.renderer) {
        if (typeof this.renderer.triggerShake === "function") {
          this.renderer.triggerShake(info.shake || 2.0);
        }
        if (typeof this.renderer.spawnHitSpark === "function" && info.x !== undefined) {
          this.renderer.spawnHitSpark(info.x, info.y, "block");
        }
      }
      this._sendNetFx("block", info.x, info.y, { shake: info.shake || 2.0 });
    }

    _sparkFor(info) {
      return info.family === "sig" || info.family === "super" || info.kind === "special" ? "special" : "hit";
    }

    /** Lutador controlado por uma pessoa neste computador. */
    _isLocalHuman(f) {
      return !this._isGuest() && (f === this.p1 || (!this.ai && !this.isNetMatch));
    }

    /** Calcula vantagem/desvantagem em frames (60 FPS) entre stun do defensor e recuperação do atacante. */
    _computeFrameAdvantage(info, isBlock) {
      if (!info || info.projectile || info.kind === "tech") {
        return null;
      }
      const attacker = info.attacker;
      const defender = info.defender;
      const S = MK.FighterState;
      if (!attacker || !defender || attacker.state !== S.ATTACK) {
        return null;
      }
      let defenderRem = 0.0;
      if (isBlock) {
        defenderRem = Math.max(0.0, defender.blockstunTimer || 0.0);
      } else if (defender.state === S.HURT && !defender.launched) {
        defenderRem = Math.max(0.0, defender.hurtDuration || 0.0);
      } else if (defender.state === S.DIZZY) {
        defenderRem = Number.isFinite(defender.stunTimer) ? Math.max(0.0, defender.stunTimer) : 0.0;
      } else {
        return null;
      }
      const totalAttack =
        (attacker.attackStartup || 0.0) +
        (attacker.attackActive || 0.0) +
        (attacker.attackRecovery || 0.0);
      const attackerRem = Math.max(0.0, totalAttack - (attacker.stateTime || 0.0));
      return Math.round((defenderRem - attackerRem) / WORLD.FIXED_DT);
    }

    /** Recordes, conquistas e o "COMPILOU!" que aparece de vez em quando. */
    _trackCombo(info) {
      const training = MK.GameManager.isTraining() && !this.isNetMatch;
      if (training) {
        const t = this.training;
        t.last = info.damage | 0;
        t.combo = info.comboCount | 0;
        t.total = info.comboDamage | 0;
        t.frameAdv = this._computeFrameAdvantage(info, false);
        t.idle = 0.0;
      }
      if (info.defender && this._roundDamaged) {
        this._roundDamaged[info.defender === this.p1 ? "p1" : "p2"] = true;
      }
      if (info.defender && this._isLocalHuman(info.defender) && this._matchStats) {
        this._matchStats.tookDamage = true;
      }
      const launcher = info.kind === "uppercut" || (info.height === "mid" && info.family === "ender" && info.shake === 7);
      if (launcher && !training && Math.random() < 0.12) {
        this._present({ type: "compilou", pick: Math.floor(Math.random() * MK.GameManager.roster.length) });
      }
      if (!info.attacker || !this._isLocalHuman(info.attacker) || training) {
        return;
      }
      MK.Save.best("bestCombo", info.comboCount | 0);
      MK.Save.best("bestComboDamage", info.comboDamage | 0);
      if (info.comboCount >= 10) {
        MK.Save.award("stack_overflow");
      }
      if (info.comboDamage >= 45) {
        MK.Save.award("dev_senior");
      }
    }

    // ------------------------------------------------------ eventos especiais

    _sideOf(f) {
      return f === this.p2 ? 2 : 1;
    }

    _onSpecialEvent(f, d) {
      const ev = Object.assign({}, d, { side: this._sideOf(f) });
      const human = this._isLocalHuman(f);
      switch (d.type) {
        case "taunt":
          ev.pick = Math.floor(Math.random() * MK.Moves.get(f.data).taunts.length);
          break;
        case "super":
          this.cine = { side: ev.side, name: d.name, t: 0.0, duration: SUPER_FREEZE };
          break;
        case "breaker":
          if (human) {
            MK.Save.award("try_catch");
          }
          break;
        case "parry":
          this._hitstopTimer = Math.max(this._hitstopTimer, 0.09);
          if (human && this._matchStats) {
            this._matchStats.parries += 1;
            if (this._matchStats.parries >= 3) {
              MK.Save.award("debugger");
            }
          }
          break;
        case "finish_him":
          this._startFinish(f);
          break;
        default:
          break;
      }
      this._present(ev);
    }

    /** Mostra som e efeito de um evento aqui e no P2 online. */
    _present(ev) {
      this._sendNetFx("ev", ev.x || 0, ev.y || 0, ev);
      this._show(ev);
    }

    _show(ev) {
      const r = this.renderer;
      const a = this.audio;
      const f = ev.side === 2 ? this.p2 : this.p1;
      switch (ev.type) {
        case "denied":
          a.playDenied();
          break;
        case "string":
          r.showMoveName(ev.side, ev.name);
          break;
        case "taunt": {
          const lines = MK.Moves.get(f.data).taunts;
          r.showBubble(f, lines[ev.pick % lines.length], 1.7);
          a.playTaunt();
          break;
        }
        case "super":
          if (this._isGuest()) {
            this.cine = { side: ev.side, name: ev.name, t: 0.0, duration: SUPER_FREEZE };
          }
          a.playSuper();
          r.triggerShake(6);
          break;
        case "breaker":
          r.spawnRing(ev.x, ev.y, 90, "#7ef9ff");
          r.spawnHitSpark(ev.x, ev.y, "block");
          r.triggerShake(10);
          r.flash("#7ef9ff", 0.16);
          r.showMoveName(ev.side, "TRY / CATCH!");
          a.playBreaker();
          break;
        case "parry":
          r.spawnRing(ev.x, ev.y, 44, "#ffffff");
          r.spawnHitSpark(ev.x, ev.y, "block");
          r.showMoveName(ev.side, "DEFESA PERFEITA!");
          a.playParry();
          break;
        case "counter":
          r.spawnRing(ev.x, ev.y, 60, "#7ef9ff");
          r.showMoveName(ev.side, "FIREWALL!");
          a.playParry();
          break;
        case "armor":
          r.spawnHitSpark(ev.x, ev.y, "block");
          a.playBlock();
          break;
        case "teleport":
          r.spawnHitSpark(ev.x, ev.y, "special");
          r.spawnHitSpark(ev.toX, ev.y, "special");
          a.playGlitch();
          break;
        case "heal":
          r.spawnText("+" + ev.amount, ev.x, ev.y - 40, "#7dff8b");
          r.spawnHearts(ev.x, ev.y);
          a.playHeal();
          break;
        case "wall":
          r.spawnDust(ev.x, ev.y, 12, ev.side);
          r.triggerShake(10);
          this.life.onHeavy(2);
          a.playThud();
          break;
        case "ground":
          r.spawnDust(ev.x, ev.y, ev.count || 14);
          r.triggerShake(ev.shake || 8);
          this.life.onHeavy(2);
          a.playThud();
          break;
        case "fall":
          r.spawnDust(ev.x, ev.y, 7);
          a.playThud(true);
          break;
        case "prop":
          r.spawnDebris(ev.x, ev.y, ev.color, ev.mode === "hit" ? 5 : 18);
          if (ev.mode === "boom") {
            r.spawnHitSpark(ev.x, ev.y, "special");
            r.triggerShake(7);
          }
          a.playCrash(ev.mode === "hit");
          break;
        case "item":
          r.spawnText(ev.label, ev.x, ev.y - 70, ev.color);
          r.spawnRing(ev.x, ev.y - 20, 30, ev.color);
          a.playItem(ev.item === "bug");
          break;
        case "pet":
          a.playItem(false);
          r.showBubble(f, "Bom garoto!", 1.6);
          break;
        case "compilou":
          r.showPopup(MK.GameManager.characterCatalog[ev.pick]);
          a.playPopup();
          break;
        case "finish_him":
          r.flash("#ff2e4c", 0.3);
          a.playFinishHim();
          break;
        case "finisher":
          this._playFinisher(ev.finisher, ev.side);
          break;
        case "perfect":
          r.showMoveName(ev.side, "SEM BUGS! PERFEITO");
          break;
        default:
          break;
      }
    }

    onPropBroken(side) {
      if (this._isLocalHuman(side === 2 ? this.p2 : this.p1)) {
        MK.Save.add("props");
      }
    }

    onItemPicked(type, f, info) {
      this._present({ type: "item", item: type, x: f.x, y: f.y, label: info.label, color: info.color, side: this._sideOf(f) });
      if (type === "cajuina" && this._isLocalHuman(f)) {
        MK.Save.add("cajuinas");
      }
    }

    // ------------------------------------------------------ entrada em cena

    _startEntrance() {
      this.phase = Phase.ENTRANCE;
      this.phaseTime = 0.0;
      this._setControl(false);
      this.arena.reset(this.currentStage ? this.currentStage.id : "");
      this.renderer.clearVfx();
      this.renderer.setRoundTimer(this._getConfiguredRoundTime());
      this.hud.setCenter("");
      this.hud.setSubtitle("");
      this._resetFighter(this.p1, WORLD.P1_X);
      this._resetFighter(this.p2, WORLD.P2_X);
      this._entrance = { spoken: {} };
      this._processEntrance(0.0);
    }

    _processEntrance(_delta) {
      const skip =
        ["restart", "p1_punch", "p1_kick", "p2_punch", "p2_kick"].some((k) => this.input.isActionJustPressedProcess(k)) &&
        this.phaseTime > 0.15;
      if (skip || this.phaseTime >= ENTRANCE_TIME) {
        [this.p1, this.p2].forEach(function (f) {
          f.cinePose = null;
          f.cineY = 0;
        });
        this.renderer.clearBubbles();
        this._startRound();
        return;
      }
      this._animateEntrance(this.p1, this.phaseTime, WORLD.P1_X, 1);
      this._animateEntrance(this.p2, this.phaseTime - 1.25, WORLD.P2_X, 2);
    }

    _animateEntrance(f, t, homeX, side) {
      const from = side === 1 ? -70 : WORLD.VIEW_W + 70;
      const style = f.data.isBoss ? "teleport" : ENTRANCES[f.characterId] || "walk";
      const dur = style === "walk" ? 1.1 : style === "dash" ? 0.5 : 0.62;
      f.y = WORLD.FLOOR_Y - MK.FIGHTER_CONSTANTS.BODY_H / 2.0;
      f.isOnFloor = true;
      f.cineY = 0;
      f.hidden = t < 0;
      if (t < 0) {
        return;
      }
      const k = Math.min(1, t / dur);
      if (k < 1) {
        if (style === "drop") {
          f.x = homeX;
          f.cineY = -300 * (1 - k * k);
          f.cinePose = { token: k < 0.75 ? "jump:2" : "jump:z" };
        } else if (style === "teleport") {
          f.x = homeX;
          f.cinePose = { token: "crouch:z", over: { alpha: Math.floor(t * 30) % 2 ? k : k * 0.4 } };
          f.glitch = 1 - k;
        } else {
          f.x = from + (homeX - from) * k;
          f.cinePose = style === "dash" ? { token: "walk:1", over: { rot: 15, trail: true } } : { loop: "walk", fps: 10 };
          f.dashDir = f.facing;
        }
        return;
      }
      f.x = homeX;
      f.glitch = 0;
      if (!this._entrance.spoken[side]) {
        this._entrance.spoken[side] = true;
        const twin =
          side === 2 &&
          f.characterId === this.p1.characterId &&
          f.characterMeta.skinIndex === this.p1.characterMeta.skinIndex &&
          !f.data.isBoss;
        const lines = MK.Moves.get(f.data).intro;
        this.renderer.showBubble(f, twin ? "ERRO: objeto duplicado!" : lines[Math.floor(Math.random() * lines.length)], 1.5);
        if (style === "drop") {
          this._show({ type: "ground", x: f.x, y: WORLD.FLOOR_Y, shake: 6, count: 12 });
        } else if (style === "teleport") {
          this._show({ type: "teleport", x: f.x, y: f.y, toX: f.x });
        } else {
          this.renderer.spawnDust(f.x, WORLD.FLOOR_Y, 5);
        }
      }
      f.cinePose = t < dur + 0.55 ? { token: "taunt:" + (Math.floor(t * 7) % 2) } : { loop: "idle", fps: 7 };
    }

    // ------------------------------------------------------ finalização

    _startFinish(loser) {
      const winner = loser === this.p1 ? this.p2 : this.p1;
      this.finishWinner = winner;
      this._finishWanted = null;
      this.phase = Phase.FINISH;
      this.phaseTime = 0.0;
      this.projectiles = [];
      winner.enterState(winner.isOnFloor ? MK.FighterState.IDLE : MK.FighterState.JUMP);
      winner._bufferedAttack = null;
      loser.canControl = false;
      loser.invulnTimer = 0.6;
      this._slowDown(0.35, 0.6);
      this.hud.setCenter("FINALIZA!");
      this.hud.setSubtitle(this._isLocalHuman(winner) || this.isNetMatch ? "SUPER: FATAL ERROR" : "");
    }

    _checkFinishInput() {
      const w = this.finishWinner;
      if (!w) {
        return;
      }
      const isCpu = !!this.ai && w === this.p2;
      // Apertou um pouco antes da hora (ou no ar): o comando fica guardado
      if (!isCpu && !this._finishWanted) {
        if (w.input.isActionJustPressedPhysics(w.inputPrefix + "super")) {
          this._finishWanted = MK.Moves.get(w.data).finisher;
        } else if (w.input.isActionJustPressedPhysics(w.inputPrefix + "taunt")) {
          this._finishWanted = "amizade";
        }
      }
      if (this.phaseTime < 0.45 || !w.isOnFloor) {
        return;
      }
      if (isCpu) {
        if (this.phaseTime > 1.5) {
          const roll = Math.random();
          this._startFinisher(roll < 0.07 ? "amizade" : MK.Moves.get(w.data).finisher);
        }
        return;
      }
      if (this._finishWanted) {
        this._startFinisher(this._finishWanted);
      }
    }

    _startFinisher(type) {
      const w = this.finishWinner;
      this.phase = Phase.FATAL;
      this.phaseTime = 0.0;
      this._setControl(false);
      this.hud.setCenter("");
      this.hud.setSubtitle("");
      if (this._isLocalHuman(w)) {
        if (type === "amizade") {
          MK.Save.award("amizade");
        } else {
          MK.Save.award("fatal_error");
          MK.Save.add("fatals");
        }
      }
      this._present({ type: "finisher", finisher: type, side: this._sideOf(w) });
    }

    _playFinisher(type, side) {
      const winner = side === 2 ? this.p2 : this.p1;
      const loser = side === 2 ? this.p1 : this.p2;
      const r = this.renderer;
      const a = this.audio;
      this.finisher = new MK.Finisher(type, winner, loser, {
        shake: (n) => r.triggerShake(n),
        dust: (p) => r.spawnDust(p.x, p.y, 20),
        ko: () => a.playKO(),
        click: () => a.playSelect(1),
        trash: () => a.playCrash(),
        glitch: () => a.playGlitch(),
        horn: () => a.playHorn(),
        engine: () => a.playRumble(),
        star: () => a.playItem(false),
        friend: () => a.playHeal()
      });
      this.life.celebrate();
      this.hud.setBarsHidden(true);
    }

    _endFinisher() {
      const winner = this.finishWinner;
      const loser = winner === this.p1 ? this.p2 : this.p1;
      this.hud.setBarsHidden(false);
      const friend = this.finisher.type === "amizade";
      this.finisher = null;
      if (friend) {
        winner.cinePose = { loop: "victory", fps: 6 };
        loser.cinePose = { loop: "victory", fps: 6 };
      } else {
        loser.enterState(MK.FighterState.KO);
        loser.stateTime = 2.0;
      }
      this._awardRound(winner, loser);
      this.phase = Phase.ROUND_OVER;
      this.phaseTime = 1.4;
    }

    _awardRound(winner, loser) {
      if (winner === this.p1) {
        this.p1Wins += 1;
      } else {
        this.p2Wins += 1;
      }
      const sideKey = winner === this.p1 ? "p1" : "p2";
      const tookDamageInRound = Boolean(this._roundDamaged && this._roundDamaged[sideKey]);
      const isPerfect = winner.health >= winner.data.maxHealth && !tookDamageInRound;
      if (isPerfect && !MK.Campaign.isActive()) {
        this._present({ type: "perfect", side: this._sideOf(winner) });
      }
      if (isPerfect && this._isLocalHuman(winner)) {
        MK.Save.award("sem_bugs");
      }
      void loser;
    }

    // ------------------------------------------------------ treino

    _updateTraining(dt) {
      const t = this.training;
      const S = MK.FighterState;
      this.p1.specialEnergy = this.p1.maxSpecial;
      this.p2.specialEnergy = this.p2.maxSpecial;
      this.p1.healsLeft = 2;
      this.renderer.debugHitboxes = t.hitboxes;
      const busy = [this.p1, this.p2].some(function (f) {
        return f.state === S.HURT || f.state === S.DOWN || f.state === S.DIZZY;
      });
      t.idle = busy ? 0.0 : t.idle + dt;
      if (t.idle > 0.9) {
        this.p1.health = this.p1.data.maxHealth;
        this.p2.health = this.p2.data.maxHealth;
      }
    }

    // ------------------------------------------------------ arcade e sobrevivência

    _advanceCampaign() {
      const c = MK.Campaign;
      const won = this.p1Wins > this.p2Wins;
      const result = c.report(won, this.p1.health);
      if (c.active.mode === "survival") {
        MK.Save.best("bestSurvival", c.active.wins);
        if (c.active.wins >= 5) {
          MK.Save.award("maratonista");
        }
      }
      this.hud.setCenter("");
      this.hud.setSubtitle("");
      this.hud.setBarsHidden(true);
      this.phaseTime = 0.0;
      this.input.clearAll();
      if (result === "next") {
        this._openLadder();
      } else if (result === "clear") {
        MK.Save.add("arcadeClears");
        MK.Save.award("tcc");
        MK.Save.unlock("glitch", "SKIN GLITCH PARA TODOS");
        MK.Save.unlock("sala404", "ARENA: SALA 404");
        this.phase = Phase.ENDING;
        this.audio.playMatchReady();
        this.audio.playMusic("intro", true);
      } else {
        this.phase = Phase.CONTINUE;
        this._continueOver = result === "over";
        this.audio.playCancel();
      }
    }

    /** Tela da torre; enquanto isso os sprites do próximo rival carregam. */
    _openLadder() {
      this.phase = Phase.LADDER;
      this.phaseTime = 0.0;
      this.hud.setBarsHidden(true);
      this.hud.setCenter("");
      this.hud.setSubtitle("");
      const gm = MK.GameManager;
      const foe = MK.Campaign.applyNext();
      gm.selectStageById(foe.boss ? "servidores" : "random");
      this._nextReady = false;
      const self = this;
      const token = (this._ladderToken = (this._ladderToken || 0) + 1);
      MK.CharacterLoader.loadCharacterAssets(gm.selectedCharacters.p2).then(function (pack) {
        if (token === self._ladderToken) {
          gm.setLoadedAssets(2, pack);
          self._nextReady = true;
        }
      });
    }

    openCampaign() {
      this._stageBefore = MK.GameManager.stageIndex;
      this.start();
      this._openLadder();
    }

    _processCampaignScreen(dt) {
      this.phaseTime += dt;
      const input = this.input;
      const ok =
        this.phaseTime > 0.4 &&
        (input.isActionJustPressedProcess("restart") || input.isActionJustPressedProcess("p1_punch"));
      const back = this.phaseTime > 0.3 && input.isActionJustPressedProcess("back");
      if (this.phase === Phase.LADDER) {
        if (back) {
          this._leaveToSelect();
        } else if (ok && this._nextReady) {
          this.audio.playMatchReady();
          this.hud.setBarsHidden(false);
          this.start();
        }
      } else if (this.phase === Phase.ENDING) {
        if ((ok && this.phaseTime > 2.5) || back) {
          this._leaveToSelect();
        }
      } else if (this._continueOver) {
        if ((ok && this.phaseTime > 1.0) || back) {
          this._leaveToSelect();
        }
      } else if (ok) {
        this.audio.playSelect(1);
        this._openLadder();
      } else if (back || this.phaseTime > 10.9) {
        this._leaveToSelect();
      }
    }

    /** Desenho das telas cheias (chamado pelo renderer). */
    drawScreen(ctx) {
      const c = MK.Campaign;
      const S = MK.Sprites;
      if (this.phase === Phase.LADDER) {
        c.drawLadder(ctx, this.phaseTime);
        return;
      }
      if (this.phase === Phase.ENDING) {
        c.drawEnding(ctx, this.phaseTime, MK.GameManager.getSelectedCharacter(1));
        return;
      }
      ctx.save();
      ctx.fillStyle = "#0a0308";
      ctx.fillRect(0, 0, 640, 360);
      if (this._continueOver) {
        const wins = c.active ? c.active.wins : 0;
        S.text(ctx, "FIM DO EXPEDIENTE", 320, 110, { size: 20, color: "#ff6b6b", outlineWidth: 7 });
        S.text(ctx, wins + (wins === 1 ? " VITÓRIA" : " VITÓRIAS"), 320, 172, { size: 16, color: "#ffe066" });
        S.text(ctx, "RECORDE: " + MK.Save.data.stats.bestSurvival, 320, 206, { size: 9, color: "#c9b8d9" });
        S.text(ctx, "ENTER: VOLTAR", 320, 292, { size: 9 });
      } else {
        S.text(ctx, "CONTINUE?", 320, 104, { size: 24, color: "#ffe066", outlineWidth: 7 });
        S.text(ctx, String(Math.max(0, 10 - Math.floor(this.phaseTime))), 320, 178, { size: 54, color: "#ff6b6b", outlineWidth: 10 });
        S.text(ctx, "ENTER: TENTAR DE NOVO", 320, 264, { size: 9 });
        S.text(ctx, "ESC: DESISTIR", 320, 288, { size: 7, color: "#8f82a3" });
      }
      ctx.restore();
    }

    _isGuest() {
      return Boolean(MK.NetworkManager && MK.NetworkManager.isGuest());
    }

    /** No online, repassa ao P2 os sons e efeitos que só o host calcula. */
    _sendNetFx(kind, x, y, extra) {
      const net = MK.NetworkManager;
      if (net && net.isHost()) {
        net.sendFx(kind, x, y, extra);
      }
    }

    _leaveToSelect() {
      const net = MK.NetworkManager;
      this.stop();
      this.input.clearAll();
      this.renderer.debugHitboxes = false;
      this.hud.setBarsHidden(false);
      if (MK.Campaign.isActive()) {
        MK.GameManager.stageIndex = this._stageBefore | 0;
      }
      MK.Campaign.end();
      this._ladderToken = (this._ladderToken || 0) + 1;
      MK.GameManager.bossFight = false;
      if (net && net.isHost()) {
        net.sendBackToSelect();
      }
      if (this.onBackToSelect) {
        this.onBackToSelect();
      }
    }

    _leaveToMenu() {
      const net = MK.NetworkManager;
      this.stop();
      this.input.clearAll();
      this.renderer.debugHitboxes = false;
      this.hud.setBarsHidden(false);
      if (MK.Campaign.isActive()) {
        MK.GameManager.stageIndex = this._stageBefore | 0;
      }
      MK.Campaign.end();
      this._ladderToken = (this._ladderToken || 0) + 1;
      MK.GameManager.bossFight = false;
      if (net && net.isOnline()) {
        net.disconnect(false);
      }
      if (this.onBackToMenu) {
        this.onBackToMenu();
      } else if (this.onBackToSelect) {
        this.onBackToSelect();
      }
    }

    /** Itens do menu de pausa: [ação, texto]. */
    _getPauseEntries() {
      const list = [["resume", "CONTINUAR"], ["moves", "LISTA DE GOLPES"]];
      const gm = MK.GameManager;
      if (this._isGuest()) {
        list.push(["leave", "SAIR DA SALA"]);
      } else if (MK.Campaign.isActive()) {
        list.push(["select", "DESISTIR"]);
        if (this.onBackToMenu) {
          list.push(["menu", "MENU PRINCIPAL"]);
        }
      } else {
        if (gm.isTraining() && !this.isNetMatch) {
          list.push(["dummy", "BONECO: " + DUMMY_LABELS[this.training.dummy]]);
          list.push(["boxes", "ÁREAS DE GOLPE: " + (this.training.hitboxes ? "SIM" : "NÃO")]);
        } else {
          list.push(["restart", "REINICIAR LUTA"]);
        }
        list.push(["select", "TROCAR PERSONAGENS"]);
        if (this.onBackToMenu) {
          list.push(["menu", "MENU PRINCIPAL"]);
        }
      }
      if (this.audio) {
        list.splice(2, 0, ["sound", this.audio.getSoundLabel()]);
      }
      return list;
    }

    _getPauseOptions() {
      return this._getPauseEntries().map(function (e) {
        return e[1];
      });
    }

    _togglePause() {
      this.paused = !this.paused;
      this._pauseIndex = 0;
      this._physicsAccum = 0.0;
      this.input.clearAll();
      if (this.ai) {
        this.ai.clearAll();
      }
      if (this._isGuest()) {
        // Solta as teclas do P2 no host; senão o boneco segue andando com o menu aberto
        MK.NetworkManager.sendLocalGuestInput(this.input);
      }
      if (this.audio) {
        if (this.paused && typeof this.audio.playCancel === "function") {
          this.audio.playCancel();
        } else if (!this.paused && typeof this.audio.playHover === "function") {
          this.audio.playHover();
        }
      }
      this._syncPauseOverlay();
    }

    _syncPauseOverlay() {
      if (this.hud && typeof this.hud.setOverlayHidden === "function") {
        this.hud.setOverlayHidden(this.paused);
      }
      if (!this.renderer || typeof this.renderer.setPauseMenu !== "function") {
        return;
      }
      if (!this.paused) {
        this.renderer.setPauseMenu(null);
        return;
      }
      const modeLabel = MK.NetworkManager && MK.NetworkManager.isOnline()
        ? (this._isGuest() ? "ONLINE 1V1 · LUTA AO VIVO" : "MODO: ONLINE 1V1")
        : MK.GameManager && typeof MK.GameManager.getModeLabel === "function"
          ? MK.GameManager.getModeLabel()
          : "MODO: 2P LOCAL";
      this.renderer.setPauseMenu({
        visible: true,
        selectedIndex: this._pauseIndex,
        options: this._getPauseOptions(),
        modeLabel: modeLabel,
        stageName: this.currentStage ? this.currentStage.name : ""
      });
    }

    _processPauseMenu() {
      const moveUp =
        this.input.isActionJustPressedProcess("p1_up") ||
        this.input.isActionJustPressedProcess("p2_up");
      const moveDown =
        this.input.isActionJustPressedProcess("p1_down") ||
        this.input.isActionJustPressedProcess("p2_down");
      const confirm =
        this.input.isActionJustPressedProcess("restart") ||
        this.input.isActionJustPressedProcess("p1_punch") ||
        this.input.isActionJustPressedProcess("p2_punch");

      const len = this._getPauseOptions().length;
      if (moveUp) {
        this._pauseIndex = (this._pauseIndex - 1 + len) % len;
        if (this.audio && typeof this.audio.playMove === "function") {
          this.audio.playMove(1);
        }
        this._syncPauseOverlay();
      } else if (moveDown) {
        this._pauseIndex = (this._pauseIndex + 1) % len;
        if (this.audio && typeof this.audio.playMove === "function") {
          this.audio.playMove(1);
        }
        this._syncPauseOverlay();
      } else if (confirm) {
        if (this.audio && typeof this.audio.playSelect === "function") {
          this.audio.playSelect(1);
        }
        this._executePauseOption(this._pauseIndex);
      }
    }

    _executePauseOption(index) {
      const entry = this._getPauseEntries()[index];
      const resume = () => {
        this.paused = false;
        this.input.clearAll();
        this._syncPauseOverlay();
      };
      switch (entry ? entry[0] : "") {
        case "resume":
          resume();
          break;
        case "moves": {
          const mine = this._isGuest() ? MK.GameManager.p2Index : MK.GameManager.p1Index;
          MK.Extras.open("moves", mine, () => this.input.clearAll());
          break;
        }
        case "sound":
          this.audio.toggle();
          this._syncPauseOverlay();
          break;
        case "restart":
          resume();
          this._restartMatch();
          break;
        case "dummy": {
          const order = Object.keys(DUMMY_LABELS);
          this.training.dummy = order[(order.indexOf(this.training.dummy) + 1) % order.length];
          this.ai.setDummy(this.training.dummy);
          this._syncPauseOverlay();
          break;
        }
        case "boxes":
          this.training.hitboxes = !this.training.hitboxes;
          this.renderer.debugHitboxes = this.training.hitboxes;
          this._syncPauseOverlay();
          break;
        case "leave":
          MK.NetworkManager.disconnect(false);
          this._leaveToSelect();
          break;
        case "select":
          this._leaveToSelect();
          break;
        case "menu":
          this._leaveToMenu();
          break;
        default:
          break;
      }
    }

    _onTimeOver() {
      if (this.phase !== Phase.FIGHT) {
        return;
      }
      const p1Pct = this.p1.health / this.p1.data.maxHealth;
      const p2Pct = this.p2.health / this.p2.data.maxHealth;

      if (this.audio && typeof this.audio.playKO === "function") {
        this.audio.playKO();
      }
      this._sendNetFx("ko");
      this.hud.setCenter("TIME OVER");

      if (p1Pct > p2Pct) {
        this.p1Wins += 1;
        this.hud.setSubtitle(this.p1.data.displayName + " vence por tempo");
      } else if (p2Pct > p1Pct) {
        this.p2Wins += 1;
        this.hud.setSubtitle(this.p2.data.displayName + " vence por tempo");
      } else {
        this.hud.setSubtitle("EMPATE — PRÓXIMO ROUND");
      }

      this._setControl(false);
      this.phase = Phase.ROUND_OVER;
      this.phaseTime = 0.0;
    }

    _onKnockedOut(fighter) {
      if (!this.canDamage()) {
        return;
      }
      const winner = fighter === this.p1 ? this.p2 : this.p1;
      this._awardRound(winner, fighter);
      this._slowDown(0.28, 0.75);
      this.renderer.focusOn((this.p1.x + this.p2.x) * 0.5, 210, 1.22, 1.1);
      this.life.celebrate();
      if (this.audio && typeof this.audio.playKO === "function") {
        this.audio.playKO();
      }
      this._hitstopTimer = Math.max(this._hitstopTimer, MK.Combat.CONSTANTS.KO_HITSTOP);
      if (this.renderer) {
        if (typeof this.renderer.triggerShake === "function") {
          this.renderer.triggerShake(MK.Combat.CONSTANTS.KO_SHAKE);
        }
        if (typeof this.renderer.spawnHitSpark === "function") {
          this.renderer.spawnHitSpark(fighter.x, fighter.y - 10, "special");
        }
      }
      this._sendNetFx("ko", fighter.x, fighter.y - 10, { shake: MK.Combat.CONSTANTS.KO_SHAKE });
      this.hud.setCenter("K.O.");
      this.hud.setSubtitle(winner.data.displayName + " vence o round");
      this._setControl(false);
      this.phase = Phase.ROUND_OVER;
      this.phaseTime = 0.0;
    }

    _startMatchOver() {
      const champ = this.p1Wins > this.p2Wins ? this.p1 : this.p2;
      this._recordMatch(champ);
      const lines = MK.Moves.get(champ.data).taunts;
      this._present({ type: "taunt", side: this._sideOf(champ), pick: Math.floor(Math.random() * lines.length) });
      this.hud.setCenter(champ.data.displayName + " VENCE!");
      this.hud.setSubtitle(
        this.onBackToSelect
          ? "ENTER: reiniciar  ·  ESC: personagens"
          : "Pressione ENTER para reiniciar"
      );
      this.phase = Phase.MATCH_OVER;
      this.phaseTime = 0.0;
    }

    _recordMatch(champ) {
      if (this._isGuest() || MK.GameManager.isTraining()) {
        return;
      }
      MK.Save.add("fights");
      if (this._isLocalHuman(champ)) {
        MK.Save.add("wins");
        MK.Save.award("primeiro_commit");
        if (champ === this.p1) {
          MK.Save.addWinner(champ.characterId);
        }
      }
    }

    _packFighterState(f) {
      return {
        x: Math.round(f.x * 10) / 10,
        y: Math.round(f.y * 10) / 10,
        f: f.facing,
        s: f.state,
        st: Math.round(f.stateTime * 1000) / 1000,
        h: Math.round(f.health * 10) / 10,
        sp: Math.round(f.specialEnergy * 10) / 10,
        cc: f.comboCount | 0,
        ak: f.attackKind || null,
        sw: f.swingVisible ? 1 : 0,
        air: f.isAirAttack ? 1 : 0,
        cb: f.isCrouchBlocking ? 1 : 0,
        fl: f.isOnFloor ? 1 : 0,
        dd: f.dashDir | 0,
        vx: Math.round(f.velocity.x),
        vy: Math.round(f.velocity.y),
        fg:
          (f.launched ? 1 : 0) |
          (f.hidden ? 2 : 0) |
          (f.speedTimer > 0 ? 4 : 0) |
          (f.powerTimer > 0 ? 8 : 0) |
          (f.bugTimer > 0 ? 16 : 0) |
          (f.invulnTimer > 0 ? 32 : 0)
      };
    }

    _applyFighterState(f, d, forceSnap) {
      if (!f || !d) return;
      const dx = d.x - f.x;
      const dy = d.y - f.y;
      const isThrow = d.ak === "throw" || f.attackKind === "throw";
      const shouldSnap =
        Boolean(forceSnap) ||
        !Number.isFinite(f.x) ||
        !Number.isFinite(f.y) ||
        Math.abs(dx) > 90.0 ||
        Math.abs(dy) > 90.0 ||
        f.facing !== d.f ||
        isThrow ||
        (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5);
      if (shouldSnap) {
        f.x = d.x;
        f.y = d.y;
      } else {
        f.x += dx * 0.45;
        f.y += dy * 0.45;
      }
      f.facing = d.f;
      f.state = d.s;
      f.stateTime = d.st;
      f.health = d.h;
      f.specialEnergy = d.sp;
      f.comboCount = d.cc;
      if (f.attackKind !== d.ak) {
        // Sem os tempos do golpe a animação do P2 online ficava parada no 1º quadro
        const spec = d.ak ? MK.Combat.buildAttackSpec(d.ak, f.data) : null;
        f.attackSpec = spec;
        f.attackStartup = spec ? spec.startup : 0.0;
        f.attackActive = spec ? spec.active : 0.0;
        f.attackRecovery = spec ? spec.recovery : 0.0;
      }
      f.attackKind = d.ak;
      f.swingVisible = Boolean(d.sw);
      f.isAirAttack = Boolean(d.air);
      f.isCrouchBlocking = Boolean(d.cb);
      f.isOnFloor = Boolean(d.fl);
      f.dashDir = d.dd | 0;
      f.velocity.x = d.vx || 0;
      f.velocity.y = d.vy || 0;
      const flags = d.fg | 0;
      f.launched = (flags & 1) !== 0;
      if (!this.finisher) {
        f.hidden = (flags & 2) !== 0;
        f.cinePose = null;
      }
      f.speedTimer = flags & 4 ? 1 : 0;
      f.powerTimer = flags & 8 ? 1 : 0;
      f.bugTimer = flags & 16 ? 1 : 0;
      f.invulnTimer = flags & 32 ? 1 : 0;
    }

    _serializeNetSnapshot() {
      return {
        p1: this._packFighterState(this.p1),
        p2: this._packFighterState(this.p2),
        w1: this.p1Wins,
        w2: this.p2Wins,
        rn: this.roundNum,
        ph: this.phase,
        rt: Number.isFinite(this.roundTimer) ? Math.round(this.roundTimer * 10) / 10 : -1,
        ct: this.hud && this.hud.centerLabel ? this.hud.centerLabel.textContent : "",
        sb: this.hud && this.hud.subtitleLabel ? this.hud.subtitleLabel.textContent : "",
        en: [this.life.env.time, this.life.env.weather],
        ar: this.arena.pack(),
        pr: this.projectiles.map(MK.Projectiles.pack)
      };
    }

    _applyNetSnapshot(snap) {
      const nextRound = snap.rn | 0;
      const nextPhase = snap.ph | 0;
      const isThrowFrame =
        Boolean(snap.p1 && snap.p1.ak === "throw") ||
        Boolean(snap.p2 && snap.p2.ak === "throw");
      const forceSnap =
        this.roundNum !== nextRound ||
        this.phase !== nextPhase ||
        isThrowFrame;
      this._applyFighterState(this.p1, snap.p1, forceSnap);
      this._applyFighterState(this.p2, snap.p2, forceSnap);
      this.p1Wins = snap.w1 | 0;
      this.p2Wins = snap.w2 | 0;
      this.roundNum = nextRound;
      this.phase = nextPhase;
      this.roundTimer =
        snap.rt === -1
          ? Infinity
          : typeof snap.rt === "number"
            ? snap.rt
            : this.roundTimer;
      if (this.renderer && typeof this.renderer.setRoundTimer === "function") {
        this.renderer.setRoundTimer(this.roundTimer);
      }
      const p1Ref = this.p1;
      const p2Ref = this.p2;
      this.projectiles = (snap.pr || []).map(function (pr) {
        return MK.Projectiles.unpack(pr, pr.o === 2 ? p2Ref : p1Ref);
      });
      this.arena.unpack(snap.ar);
      if (snap.en && (snap.en[0] !== this.life.env.time || snap.en[1] !== this.life.env.weather)) {
        this.life.setStage(this.currentStage ? this.currentStage.id : "", { time: snap.en[0], weather: snap.en[1] });
      }
      if (this.hud) {
        if (typeof snap.ct === "string") this.hud.setCenter(snap.ct);
        if (this.phase === Phase.MATCH_OVER) {
          this.hud.setSubtitle("AGUARDANDO O PLAYER 1  ·  ESC: menu");
        } else if (typeof snap.sb === "string") {
          this.hud.setSubtitle(snap.sb);
        }
      }
    }

    _consumeNetFx(events) {
      const r = this.renderer;
      const a = this.audio;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        const extra = ev.extra || {};
        if (extra.shake && ev.kind !== "ev") {
          r.triggerShake(extra.shake);
        }
        switch (ev.kind) {
          case "hit":
            r.spawnHitSpark(ev.x, ev.y, extra.spark || "hit");
            r.showCombo(extra.side, extra.combo | 0, extra.dmg | 0);
            this.life.onHeavy(extra.shake >= 7 ? 2 : 0.6);
            if (a) a.playHit(extra.snd || MK.HitSounds.pick(extra), extra.combo);
            break;
          case "block":
            r.spawnHitSpark(ev.x, ev.y, "block");
            if (a) a.playBlock();
            break;
          case "spark":
            r.spawnHitSpark(ev.x, ev.y, extra.spark || "special");
            if (a && extra.block) a.playBlock();
            break;
          case "ev":
            this._show(extra);
            break;
          case "swing":
            if (a) a.playSwing(extra.kind);
            break;
          case "ko":
            if (extra.shake) r.spawnHitSpark(ev.x, ev.y, "special");
            if (a) a.playKO();
            break;
          case "round":
            r.clearVfx();
            if (a) a.playRoundStart();
            break;
          case "fight":
            if (a) a.playFight();
            break;
          default:
            break;
        }
      }
    }

    _restartMatch() {
      this.p1Wins = 0;
      this.p2Wins = 0;
      this.roundNum = 0;
      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("battle", true);
      }
      this._startRound();
    }
  }

  MK.Phase = Phase;
  MK.WORLD = WORLD;
  MK.Game = Game;
})((window.MortalKode = window.MortalKode || {}));
