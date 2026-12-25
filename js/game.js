(function (MK) {
  "use strict";

  const Phase = Object.freeze({
    INTRO: 0,
    FIGHT: 1,
    ROUND_OVER: 2,
    MATCH_OVER: 3
  });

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
      this.p1Wins = 0;
      this.p2Wins = 0;
      this.roundNum = 0;
      this.phase = Phase.INTRO;
      this.phaseTime = 0.0;
      this._fightCuePlayed = false;
      this._hitstopTimer = 0.0;
      this.projectiles = [];
      this.roundTimer = WORLD.ROUND_TIME;
      this.paused = false;
      this._pauseIndex = 0;
      this._pauseOptions = Object.freeze([
        "CONTINUAR",
        "REINICIAR LUTA",
        "TROCAR PERSONAGENS"
      ]);

      this._guestPauseOptions = Object.freeze(["CONTINUAR", "SAIR DA SALA"]);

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
        typeof MK.GameManager.isCpuMode === "function" &&
        MK.GameManager.isCpuMode() &&
        typeof MK.AIController === "function";

      this.ai = useCpu
        ? new MK.AIController(MK.GameManager.getCpuDifficulty(), "p2_")
        : null;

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

      const fighters = [this.p1, this.p2];
      for (let i = 0; i < fighters.length; i++) {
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
      this._startRound();
      this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);
      this.renderer.fitViewport();
      this.renderer.render([this.p1, this.p2], 0, this.projectiles);

      if (this.audio && typeof this.audio.playMusic === "function") {
        this.audio.playMusic("battle", true);
      }

      this._running = true;
      this._lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._boundTick);
    }

    isRunning() {
      return this._running;
    }

    stop() {
      this._running = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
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
        this.input.isActionJustPressedProcess("back")
      ) {
        this._togglePause();
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        this.renderer.render([this.p1, this.p2], 0, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      if (this.paused) {
        this._processPauseMenu();
        this.input.endPhysicsTick();
        this.input.endProcessFrame();
        if (!this._running) {
          return;
        }
        this.renderer.render([this.p1, this.p2], 0, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      if (this._hitstopTimer > 0.0) {
        this._hitstopTimer = Math.max(0.0, this._hitstopTimer - frameDt);
        this.renderer.render([this.p1, this.p2], frameDt, this.projectiles);
        this._rafId = window.requestAnimationFrame(this._boundTick);
        return;
      }

      const net = MK.NetworkManager;
      if (net && net.isGuest()) {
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

      this._physicsAccum += frameDt;
      while (this._physicsAccum >= WORLD.FIXED_DT) {
        if (this.ai) {
          this.ai.update(WORLD.FIXED_DT, this.p2, this.p1);
        }
        this.p1.physicsProcess(WORLD.FIXED_DT, this.floor);
        this.p2.physicsProcess(WORLD.FIXED_DT, this.floor);
        this._updateProjectiles(WORLD.FIXED_DT);
        this.input.endPhysicsTick();
        if (this.ai) {
          this.ai.endPhysicsTick();
        }
        if (net && net.isHost()) {
          net.remoteInput.endPhysicsTick();
        }
        this._physicsAccum -= WORLD.FIXED_DT;
      }

      this._process(frameDt);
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

    _process(delta) {
      this.phaseTime += delta;
      this.hud.update(this.p1, this.p2, this.p1Wins, this.p2Wins);

      switch (this.phase) {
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
          this.roundTimer = Math.max(0.0, this.roundTimer - delta);
          if (this.renderer && typeof this.renderer.setRoundTimer === "function") {
            this.renderer.setRoundTimer(this.roundTimer);
          }
          if (this.roundTimer <= 0.0) {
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

    _startRound() {
      this.roundNum += 1;
      this._fightCuePlayed = false;
      this._hitstopTimer = 0.0;
      this.projectiles = [];
      this.roundTimer = WORLD.ROUND_TIME;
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
      this._resetFighter(this.p1, WORLD.P1_X);
      this._resetFighter(this.p2, WORLD.P2_X);
      this._setControl(false);
      this.hud.setCenter("ROUND " + this.roundNum);
      this.hud.setSubtitle("");
      this.phase = Phase.INTRO;
      this.phaseTime = 0.0;
      if (this.audio && typeof this.audio.playRoundStart === "function") {
        this.audio.playRoundStart();
      }
      this._sendNetFx("round");
    }

    _resetFighter(f, x) {
      f.health = f.data.maxHealth;
      f.specialEnergy = f.maxSpecial;
      f.comboCount = 0;
      f.x = x;
      f.y = WORLD.FLOOR_Y - MK.FIGHTER_CONSTANTS.BODY_H / 2.0 - 1.0;
      f.velocity.x = 0.0;
      f.velocity.y = 0.0;
      f.isOnFloor = false;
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
      const c = MK.Combat ? MK.Combat.CONSTANTS : {};
      const speed = c.PROJECTILE_SPEED || 380.0;
      const w = c.PROJECTILE_WIDTH || 38.0;
      const h = c.PROJECTILE_HEIGHT || 28.0;
      const maxLife = c.PROJECTILE_MAX_LIFE || 2.2;
      const dir = detail && detail.dir ? detail.dir : fighter.facing || 1;

      this.projectiles.push({
        id: this._nextProjectileId++,
        owner: fighter,
        ownerSide: fighter === this.p2 ? 2 : 1,
        x: detail && typeof detail.x === "number" ? detail.x : fighter.x + dir * 34.0,
        y: detail && typeof detail.y === "number" ? detail.y : fighter.y - 12.0,
        vx: dir * speed,
        dir: dir,
        w: w,
        h: h,
        damage: detail && typeof detail.damage === "number" ? detail.damage : fighter.data.specialDamage,
        spec: detail ? detail.spec : null,
        color: detail && detail.color ? detail.color : "#ff8c2b",
        accentColor: detail && detail.accentColor ? detail.accentColor : "#ffe047",
        age: 0.0,
        maxLife: maxLife
      });

      const spawned = this.projectiles[this.projectiles.length - 1];
      if (this.renderer && typeof this.renderer.spawnHitSpark === "function") {
        this.renderer.spawnHitSpark(spawned.x, spawned.y, "special");
      }
      this._sendNetFx("spark", spawned.x, spawned.y);
    }

    _updateProjectiles(dt) {
      if (!this.projectiles || this.projectiles.length === 0) {
        return;
      }

      // 1. Move e remove projéteis expirados ou fora da arena
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        proj.x += proj.vx * dt;
        proj.age += dt;
        if (
          proj.age >= proj.maxLife ||
          proj.x < -80.0 ||
          proj.x > WORLD.VIEW_W + 80.0
        ) {
          this.projectiles.splice(i, 1);
        }
      }

      // 2. Choque entre projéteis opostos (anulam-se com faísca)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const a = this.projectiles[i];
        if (!a) continue;
        const rectA = MK.Collision.createRect(a.x - a.w * 0.5, a.y - a.h * 0.5, a.w, a.h);
        for (let j = i - 1; j >= 0; j--) {
          const b = this.projectiles[j];
          if (!b || a.ownerSide === b.ownerSide) continue;
          const rectB = MK.Collision.createRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h);
          if (MK.Collision.rectsIntersect(rectA, rectB)) {
            const cx = (a.x + b.x) * 0.5;
            const cy = (a.y + b.y) * 0.5;
            if (this.renderer) {
              if (typeof this.renderer.spawnHitSpark === "function") {
                this.renderer.spawnHitSpark(cx, cy, "special");
              }
              if (typeof this.renderer.triggerShake === "function") {
                this.renderer.triggerShake(4.0);
              }
            }
            if (this.audio && typeof this.audio.playBlock === "function") {
              this.audio.playBlock();
            }
            this._sendNetFx("spark", cx, cy, { shake: 4.0, block: 1 });
            this.projectiles.splice(i, 1);
            this.projectiles.splice(j, 1);
            i -= 1;
            break;
          }
        }
      }

      // 3. Colisão projétil vs lutador adversário
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        const target = proj.ownerSide === 1 ? this.p2 : this.p1;
        if (!target || target.state === MK.FighterState.KO) {
          continue;
        }
        const projRect = MK.Collision.createRect(
          proj.x - proj.w * 0.5,
          proj.y - proj.h * 0.5,
          proj.w,
          proj.h
        );
        const oppRect = target.getBodyRect();
        if (MK.Collision.rectsIntersect(projRect, oppRect)) {
          const impactX =
            (Math.max(projRect.x, oppRect.x) +
              Math.min(projRect.x + projRect.w, oppRect.x + oppRect.w)) *
            0.5;
          const impactY =
            (Math.max(projRect.y, oppRect.y) +
              Math.min(projRect.y + projRect.h, oppRect.y + oppRect.h)) *
            0.5;
          // Round já decidido: a energia só se desfaz, sem tirar vida
          if (this.phase !== Phase.FIGHT) {
            this.projectiles.splice(i, 1);
            continue;
          }
          target.takeHit(proj.damage, proj.dir, {
            kind: "special",
            spec: proj.spec,
            attacker: proj.owner,
            impactX: impactX,
            impactY: impactY
          });
          this.projectiles.splice(i, 1);
        }
      }
    }

    _onHitLanded(_fighter, detail) {
      const info = detail && typeof detail === "object" ? detail : { kind: detail || "punch" };
      if (this.audio && typeof this.audio.playHit === "function") {
        this.audio.playHit(info.kind);
      }
      this._hitstopTimer = Math.max(this._hitstopTimer, info.hitstop || 0.05);

      if (this.renderer) {
        if (typeof this.renderer.triggerShake === "function") {
          this.renderer.triggerShake(info.shake || 3.0);
        }
        if (typeof this.renderer.spawnHitSpark === "function" && info.x !== undefined) {
          this.renderer.spawnHitSpark(info.x, info.y, info.kind === "special" ? "special" : "hit");
        }
        if (typeof this.renderer.showCombo === "function" && info.comboCount >= 2) {
          const attackerSide = info.attacker === this.p2 ? 2 : 1;
          this.renderer.showCombo(attackerSide, info.comboCount);
        }
      }
      this._sendNetFx("hit", info.x, info.y, {
        kind: info.kind,
        shake: info.shake || 3.0,
        combo: info.comboCount | 0,
        side: info.attacker === this.p2 ? 2 : 1
      });
    }

    _onBlocked(_fighter, detail) {
      const info = detail && typeof detail === "object" ? detail : {};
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
      if (net && net.isHost()) {
        net.sendBackToSelect();
      }
      if (this.onBackToSelect) {
        this.onBackToSelect();
      }
    }

    _getPauseOptions() {
      return this._isGuest() ? this._guestPauseOptions : this._pauseOptions;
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
        ? "MODO: ONLINE 1V1"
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
      if (index === 0) {
        this.paused = false;
        this.input.clearAll();
        this._syncPauseOverlay();
      } else if (this._isGuest()) {
        MK.NetworkManager.disconnect(false);
        this._leaveToSelect();
      } else if (index === 1) {
        this.paused = false;
        this.input.clearAll();
        this._syncPauseOverlay();
        this._restartMatch();
      } else if (index === 2) {
        this._leaveToSelect();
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
      if (this.phase !== Phase.FIGHT) {
        return;
      }
      let winner;
      if (fighter === this.p1) {
        this.p2Wins += 1;
        winner = this.p2;
      } else {
        this.p1Wins += 1;
        winner = this.p1;
      }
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
      this.hud.setCenter(champ.data.displayName + " VENCE!");
      this.hud.setSubtitle(
        this.onBackToSelect
          ? "ENTER: reiniciar  ·  ESC: personagens"
          : "Pressione ENTER para reiniciar"
      );
      this.phase = Phase.MATCH_OVER;
      this.phaseTime = 0.0;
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
        dd: f.dashDir | 0
      };
    }

    _applyFighterState(f, d) {
      if (!f || !d) return;
      f.x = d.x;
      f.y = d.y;
      f.facing = d.f;
      f.state = d.s;
      f.stateTime = d.st;
      f.health = d.h;
      f.specialEnergy = d.sp;
      f.comboCount = d.cc;
      if (f.attackKind !== d.ak) {
        // Sem os tempos do golpe a animação do P2 online ficava parada no 1º quadro
        const spec = d.ak ? MK.Combat.buildAttackSpec(d.ak, f.data) : null;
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
    }

    _serializeNetSnapshot() {
      return {
        p1: this._packFighterState(this.p1),
        p2: this._packFighterState(this.p2),
        w1: this.p1Wins,
        w2: this.p2Wins,
        rn: this.roundNum,
        ph: this.phase,
        rt: Math.round(this.roundTimer * 10) / 10,
        ct: this.hud && this.hud.centerLabel ? this.hud.centerLabel.textContent : "",
        sb: this.hud && this.hud.subtitleLabel ? this.hud.subtitleLabel.textContent : "",
        pr: (this.projectiles || []).map(function (pr) {
          return {
            o: pr.ownerSide,
            x: Math.round(pr.x * 10) / 10,
            y: Math.round(pr.y * 10) / 10,
            d: pr.dir,
            a: Math.round(pr.age * 1000) / 1000
          };
        })
      };
    }

    _applyNetSnapshot(snap) {
      this._applyFighterState(this.p1, snap.p1);
      this._applyFighterState(this.p2, snap.p2);
      this.p1Wins = snap.w1 | 0;
      this.p2Wins = snap.w2 | 0;
      this.roundNum = snap.rn | 0;
      this.phase = snap.ph | 0;
      this.roundTimer = typeof snap.rt === "number" ? snap.rt : this.roundTimer;
      if (this.renderer && typeof this.renderer.setRoundTimer === "function") {
        this.renderer.setRoundTimer(this.roundTimer);
      }
      if (Array.isArray(snap.pr)) {
        const p1Ref = this.p1;
        const p2Ref = this.p2;
        this.projectiles = snap.pr.map(function (pr) {
          const owner = pr.o === 2 ? p2Ref : p1Ref;
          return {
            owner: owner,
            ownerSide: pr.o === 2 ? 2 : 1,
            x: pr.x,
            y: pr.y,
            dir: pr.d || 1,
            w: 38.0,
            h: 28.0,
            age: pr.a || 0,
            color: owner && owner.data ? owner.data.color : "#ff8c2b",
            accentColor:
              owner && owner.characterMeta && owner.characterMeta.accentColor
                ? owner.characterMeta.accentColor
                : "#ffe047"
          };
        });
      } else {
        this.projectiles = [];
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
        if (extra.shake) {
          r.triggerShake(extra.shake);
        }
        switch (ev.kind) {
          case "hit":
            r.spawnHitSpark(ev.x, ev.y, extra.kind === "special" ? "special" : "hit");
            r.showCombo(extra.side, extra.combo | 0);
            if (a) a.playHit(extra.kind);
            break;
          case "block":
            r.spawnHitSpark(ev.x, ev.y, "block");
            if (a) a.playBlock();
            break;
          case "spark":
            r.spawnHitSpark(ev.x, ev.y, "special");
            if (a && extra.block) a.playBlock();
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
