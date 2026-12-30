(function (MK) {
  "use strict";

  const State = Object.freeze({
    IDLE: 0,
    WALK: 1,
    CROUCH: 2,
    JUMP: 3,
    ATTACK: 4,
    BLOCK: 5,
    HURT: 6,
    KO: 7,
    DASH: 8,
    DOWN: 9,
    GETUP: 10,
    DIZZY: 11,
    TAUNT: 12
  });

  const CONSTANTS = Object.freeze({
    GRAVITY: 1400.0,
    BODY_W: 46.0,
    BODY_H: 96.0,
    PUSHBOX_WIDTH_RATIO: 0.85,
    ATTACK_REACH: 46.0,
    SWEEP_REACH: 54.0,
    AIR_REACH: 54.0,
    SWING_OFFSET_Y: -20.0,
    SWING_HEIGHT: 30.0,
    CROUCH_HEIGHT_RATIO: 0.6,
    AIR_SPEED_FACTOR: 0.85,
    ATTACK_DECEL: 1500.0,
    HURT_DECEL: 900.0,
    KO_DECEL: 2000.0,
    BLOCK_DECEL: 600.0,
    ARENA_MARGIN: 40.0,
    AIR_HURT_DECEL: 160.0,
    INPUT_BUFFER_WINDOW: 0.16,
    HURT_COLOR_LERP: 0.6,
    BLOCK_DARKEN: 0.35,
    KO_DARKEN: 0.55
  });

  function moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) {
      return target;
    }
    return current + Math.sign(target - current) * maxDelta;
  }

  /** Lutador com máquina de estados, combos, buffer de entrada, golpes aéreos e rasteira. */
  class Fighter {
    constructor(inputManager) {
      this.input = inputManager;

      this.data = null;
      this.inputPrefix = "p1_";
      this.facing = 1;
      this.opponent = null;

      this.x = 0.0;
      this.y = 0.0;
      this.velocity = { x: 0.0, y: 0.0 };
      this.isOnFloor = false;

      this.state = State.IDLE;
      this.stateTime = 0.0;
      this.health = 100;
      this.maxSpecial = 100.0;
      this.specialEnergy = 100.0;
      this.canControl = true;

      this.isCrouchBlocking = false;
      this.blockstunTimer = 0.0;
      this._pushbackAttacker = null;
      this.hurtDuration = MK.Combat ? MK.Combat.CONSTANTS.HURT_DURATION : 0.28;
      this.comboCount = 0;
      this.comboDamage = 0;

      // Queda e malabarismo: launched = está no ar por causa de um golpe
      this.launched = false;
      this.wallBounce = false;
      this.groundBounce = false;
      this.juggle = 0;
      this.untouchable = false;
      this.invulnTimer = 0.0;
      this.stunTimer = 0.0;
      this.hitBySuper = false;
      /** Quando true, o golpe que zeraria a vida deixa o lutador tonto (FINALIZA!). */
      this.finishable = false;
      this.immortal = false;

      // Efeitos dos itens da arena (segundos restantes)
      this.speedTimer = 0.0;
      this.powerTimer = 0.0;
      this.bugTimer = 0.0;
      this.healsLeft = 2;
      this.idleTime = 0.0;
      this.hidden = false;
      this.cinePose = null;
      this.cineY = 0;

      this.chain = "";
      this.attackId = 0;
      this.hitIndex = 0;
      this.nextHitAt = 0.0;
      this.armorLeft = 0;
      this.motionStarted = false;
      this.passThrough = false;

      this.attackKind = null;
      this.attackSpec = null;
      this.attackDamage = 0;
      this.attackStartup = 0.0;
      this.attackActive = 0.0;
      this.attackRecovery = 0.0;
      this.isAirAttack = false;
      this.hasHit = false;
      this.projectileFired = false;
      this.swingVisible = false;

      this._bufferedAttack = null;
      this._bufferTimer = 0.0;

      this.dashDir = 0;
      this.isBackdash = false;
      this.dashDuration = 0.0;
      this.dashCooldown = 0.0;
      this._lastDirTap = 0;
      this._lastDirTapTimer = 0.0;

      this._listeners = {
        knocked_out: [],
        health_changed: [],
        attack_started: [],
        hit_landed: [],
        blocked: [],
        projectile_spawned: [],
        special_event: []
      };
    }

    setup(data, prefix, facing) {
      this.data = data;
      this.inputPrefix = prefix;
      this.facing = facing;
      this.health = data.maxHealth;
    }

    on(signalName, callback) {
      if (this._listeners[signalName]) {
        this._listeners[signalName].push(callback);
      }
    }

    _emit(signalName, detail) {
      const callbacks = this._listeners[signalName];
      if (!callbacks) {
        return;
      }
      for (let i = 0; i < callbacks.length; i++) {
        callbacks[i](this, detail);
      }
    }

    physicsProcess(delta, floor) {
      this.stateTime += delta;
      if (this.canControl && this.state !== State.KO) {
        this._gainEnergy(MK.Combat.CONSTANTS.ENERGY_REGEN * delta);
      }
      this.invulnTimer = Math.max(0.0, this.invulnTimer - delta);
      this.speedTimer = Math.max(0.0, this.speedTimer - delta);
      this.powerTimer = Math.max(0.0, this.powerTimer - delta);
      this.bugTimer = Math.max(0.0, this.bugTimer - delta);
      this.idleTime = this.state === State.IDLE && this.canControl ? this.idleTime + delta : 0.0;

      if (this.dashCooldown > 0.0) {
        this.dashCooldown = Math.max(0.0, this.dashCooldown - delta);
      }
      if (this._lastDirTapTimer > 0.0) {
        this._lastDirTapTimer = Math.max(0.0, this._lastDirTapTimer - delta);
        if (this._lastDirTapTimer <= 0.0) {
          this._lastDirTap = 0;
        }
      }

      this._updateInputBuffer(delta);

      this._tryBreaker();

      if (!this.isOnFloor) {
        const floats =
          this.state === State.ATTACK && this.attackSpec && this.attackSpec.floatGravity && this.motionStarted;
        this.velocity.y += CONSTANTS.GRAVITY * (floats ? this.attackSpec.floatGravity : 1.0) * delta;
      }

      switch (this.state) {
        case State.IDLE:
        case State.WALK:
          this._processGround();
          break;
        case State.CROUCH:
          this._processCrouch();
          break;
        case State.JUMP:
          this._processJump();
          break;
        case State.ATTACK:
          this._processAttack(delta);
          break;
        case State.BLOCK:
          this._processBlock(delta);
          break;
        case State.HURT:
          this._processHurt(delta);
          break;
        case State.DASH:
          this._processDash(delta);
          break;
        case State.DOWN:
          this._processDown(delta);
          break;
        case State.GETUP:
          if (this.stateTime >= MK.Combat.CONSTANTS.GETUP_DURATION) {
            this.enterState(State.IDLE);
            this.invulnTimer = 0.14;
          }
          break;
        case State.DIZZY:
          this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.HURT_DECEL * delta);
          this.stunTimer -= delta;
          if (this.stunTimer <= 0.0) {
            this.enterState(State.IDLE);
          }
          break;
        case State.TAUNT:
          this.velocity.x = 0.0;
          if (this.stateTime >= MK.Combat.CONSTANTS.TAUNT_DURATION) {
            this._gainEnergy(12.0);
            this.enterState(State.IDLE);
          }
          break;
        case State.KO:
          if (this.isOnFloor) {
            this.launched = false;
            this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.KO_DECEL * delta);
          }
          break;
        default:
          break;
      }

      const halfW = CONSTANTS.BODY_W / 2.0;
      const halfH = CONSTANTS.BODY_H / 2.0;

      MK.Collision.moveAndCollideFloor(this, halfW, halfH, delta, floor);
      this._clampToArena(floor, halfW);
      this._resolvePushbox(floor, halfW);
    }

    _gainEnergy(amount) {
      this.specialEnergy = Math.max(0.0, Math.min(this.maxSpecial, this.specialEnergy + amount));
    }

    hasSegments(count) {
      return this.specialEnergy + 0.01 >= (this.maxSpecial / 3.0) * count;
    }

    /** TRY/CATCH: apanhando num combo, SUPER gasta 2 barras e empurra o rival. */
    _tryBreaker() {
      if (
        this.state !== State.HURT ||
        this.comboCount < 2 ||
        this.hitBySuper ||
        !this._just("super") ||
        !this.hasSegments(2)
      ) {
        return;
      }
      this._gainEnergy((-this.maxSpecial / 3.0) * 2.0);
      this.enterState(this.isOnFloor ? State.IDLE : State.JUMP);
      this.velocity.y = Math.min(0.0, this.velocity.y);
      this.invulnTimer = 0.55;
      this._bufferedAttack = null;
      const opp = this.opponent;
      if (opp && opp.state !== State.KO) {
        const dir = opp.x >= this.x ? 1 : -1;
        opp.enterState(State.HURT);
        opp.hurtDuration = 0.42;
        opp.velocity.x = dir * 460.0;
        opp.velocity.y = -150.0;
      }
      this._emit("special_event", { type: "breaker", x: this.x, y: this.y - 12.0 });
    }

    /** Golpes não pegam em quem está no chão, levantando ou no fim de um combo longo. */
    isInvulnerable() {
      return (
        this.invulnTimer > 0.0 ||
        this.untouchable ||
        this.hidden ||
        this.state === State.KO ||
        this.state === State.DOWN ||
        this.state === State.GETUP
      );
    }

    _updateInputBuffer(delta) {
      if (this._bufferTimer > 0.0) {
        this._bufferTimer = Math.max(0.0, this._bufferTimer - delta);
        if (this._bufferTimer <= 0.0) {
          this._bufferedAttack = null;
        }
      }

      if (!this.canControl || this.state === State.KO) {
        return;
      }

      const requested = this._readAttackInput();
      if (requested) {
        this._bufferedAttack = requested;
        this._bufferTimer = CONSTANTS.INPUT_BUFFER_WINDOW;
      }
    }

    _readAttackInput() {
      // _just cobre o toque rápido em que "baixo" já foi solto antes deste passo (ex.: no hitstop)
      const down = this._pressed("down") || this._just("down");
      if (!this.isOnFloor) {
        if (this._just("kick")) {
          return "air_kick";
        }
        if (this._just("punch")) {
          return "air_punch";
        }
        return null;
      }

      if (this._just("super")) {
        if (this.state !== State.HURT) {
          if (this.hasSegments(3)) {
            return "super";
          }
          this._emit("special_event", { type: "denied" });
        }
        return null;
      }

      // Especial: tecla dedicada (E / U / Numpad0 / botão ESP) ou Soco + Chute simultâneos.
      // Com frente ou baixo segurado, sai o golpe exclusivo do personagem.
      if (
        this._just("special") ||
        (this._just("punch") && this._pressed("kick")) ||
        (this._just("kick") && this._pressed("punch"))
      ) {
        if (down) {
          return "sig_d";
        }
        return this._pressed(this.facing > 0 ? "right" : "left") ? "sig_f" : "special";
      }

      // Agarrão (Throw): Soco + Defesa simultâneos
      if (
        (this._just("punch") && this._pressed("block")) ||
        (this._just("block") && this._pressed("punch"))
      ) {
        return "throw";
      }

      // Agachado: Baixo + Soco = Uppercut (anti-aéreo), Baixo + Chute = Rasteira
      if (down && this._just("punch")) {
        return "uppercut";
      }
      if (down && this._just("kick")) {
        return "sweep";
      }
      if (this._just("punch")) {
        return "punch";
      }
      if (this._just("kick")) {
        return "kick";
      }
      if (this._just("taunt")) {
        return "taunt";
      }
      return null;
    }

    _consumeBufferedAttack(allowAerial) {
      if (!this._bufferedAttack) {
        return null;
      }
      const kind = this._bufferedAttack;
      const isAerial = kind === "air_punch" || kind === "air_kick";
      if (isAerial !== Boolean(allowAerial)) {
        return null;
      }
      this._bufferedAttack = null;
      this._bufferTimer = 0.0;
      return kind;
    }

    _getArenaBounds(floor, halfW) {
      const viewW = MK.WORLD && MK.WORLD.VIEW_W ? MK.WORLD.VIEW_W : 640.0;
      // O sprite é mais largo que o corpo: a margem evita que ele seja cortado na borda da tela
      const margin = Math.max(halfW, CONSTANTS.ARENA_MARGIN);
      const minX = Math.max(floor.left + halfW, margin);
      const maxX = Math.min(floor.right - halfW, viewW - margin);
      return { minX: minX, maxX: maxX };
    }

    _transferCornerPushback(pushOut, speed) {
      const attacker = this._pushbackAttacker;
      this._pushbackAttacker = null;
      if (
        !attacker ||
        attacker === this ||
        speed <= 0.0 ||
        !attacker.isOnFloor ||
        attacker.launched ||
        attacker.state === State.KO ||
        attacker.state === State.HURT ||
        attacker.state === State.DOWN ||
        (this.state !== State.BLOCK && (this.state !== State.HURT || this.launched))
      ) {
        return;
      }
      const dx = attacker.x - this.x;
      if (Math.abs(dx) >= 1.0 && Math.sign(dx) !== pushOut) {
        return;
      }
      if (attacker.velocity.x * pushOut < speed) {
        attacker.velocity.x = pushOut * speed;
      }
    }

    _clampToArena(floor, halfW) {
      const bounds = this._getArenaBounds(floor, halfW);
      this._arenaBounds = bounds;
      if (this.wallBounce && this.state === State.HURT && (this.x <= bounds.minX || this.x >= bounds.maxX)) {
        const c = MK.Combat.CONSTANTS;
        const side = this.x <= bounds.minX ? -1 : 1;
        this.wallBounce = false;
        this._pushbackAttacker = null;
        this.x = side < 0 ? bounds.minX : bounds.maxX;
        this.velocity.x = -side * c.WALL_BOUNCE_X;
        this.velocity.y = c.WALL_BOUNCE_Y;
        this.isOnFloor = false;
        this._emit("special_event", { type: "wall", x: this.x + side * 24.0, y: this.y - 20.0, side: side });
        return;
      }
      if (this.x < bounds.minX) {
        this.x = bounds.minX;
        if (this.velocity.x < 0.0) {
          this._transferCornerPushback(1, -this.velocity.x);
          this.velocity.x = 0.0;
        }
      } else if (this.x > bounds.maxX) {
        this.x = bounds.maxX;
        if (this.velocity.x > 0.0) {
          this._transferCornerPushback(-1, this.velocity.x);
          this.velocity.x = 0.0;
        }
      }
    }

    _resolvePushbox(floor, halfW) {
      const opp = this.opponent;
      if (
        !opp ||
        this.passThrough ||
        opp.passThrough ||
        this.state === State.KO ||
        opp.state === State.KO ||
        this.state === State.DOWN ||
        opp.state === State.DOWN ||
        this.hidden ||
        opp.hidden
      ) {
        return;
      }

      const myRect = this.getBodyRect();
      const oppRect = opp.getBodyRect();
      const overlapsY = myRect.y < oppRect.y + oppRect.h && myRect.y + myRect.h > oppRect.y;
      if (!overlapsY) {
        return;
      }

      const minDist = CONSTANTS.BODY_W * CONSTANTS.PUSHBOX_WIDTH_RATIO;
      const dx = this.x - opp.x;
      const absDx = Math.abs(dx);
      if (absDx >= minDist) {
        return;
      }

      const overlap = minDist - absDx;
      const pushDir = dx > 0 ? 1 : dx < 0 ? -1 : -this.facing;
      const bounds = this._getArenaBounds(floor, halfW);

      const halfPush = overlap * 0.5;
      this.x += pushDir * halfPush;
      opp.x -= pushDir * halfPush;

      if (opp.x < bounds.minX) {
        const extra = bounds.minX - opp.x;
        opp.x = bounds.minX;
        this.x += extra;
      } else if (opp.x > bounds.maxX) {
        const extra = opp.x - bounds.maxX;
        opp.x = bounds.maxX;
        this.x -= extra;
      }

      this._clampToArena(floor, halfW);
      opp._clampToArena(floor, halfW);
    }

    /** O item BUG inverte esquerda e direita por alguns segundos. */
    _mapAction(action) {
      if (this.bugTimer > 0.0) {
        if (action === "left") {
          return "right";
        }
        if (action === "right") {
          return "left";
        }
      }
      return action;
    }

    _pressed(action) {
      return this.canControl && this.input.isActionPressed(this.inputPrefix + this._mapAction(action));
    }

    _just(action) {
      return (
        this.canControl &&
        this.input.isActionJustPressedPhysics(this.inputPrefix + this._mapAction(action))
      );
    }

    _walkSpeed() {
      return this.data.walkSpeed * (this.speedTimer > 0.0 ? MK.Combat.CONSTANTS.SPEED_BUFF : 1.0);
    }

    _processGround() {
      this._updateFacing();

      const buffered = this._consumeBufferedAttack(false);
      if (buffered) {
        this._startAttack(buffered);
        return;
      }
      if (this._pressed("block")) {
        this._enterBlock();
        return;
      }
      if (this._just("up")) {
        this.velocity.y = -this.data.jumpForce;
        this.enterState(State.JUMP);
        return;
      }
      if (this._pressed("down")) {
        this.enterState(State.CROUCH);
        return;
      }

      // Toque duplo rápido na esquerda/direita ativa Avanço (Dash) ou Recuo (Backdash)
      const tapDir = this._just("right") ? 1 : this._just("left") ? -1 : 0;
      if (tapDir !== 0) {
        const win = MK.Combat ? MK.Combat.CONSTANTS.DASH_DOUBLE_TAP_WINDOW : 0.22;
        if (this._lastDirTap === tapDir && this._lastDirTapTimer > 0.0 && this.dashCooldown <= 0.0) {
          this._lastDirTap = 0;
          this._lastDirTapTimer = 0.0;
          this._startDash(tapDir);
          return;
        }
        this._lastDirTap = tapDir;
        this._lastDirTapTimer = win;
      }

      let dir = 0.0;
      if (this._pressed("left")) {
        dir -= 1.0;
      }
      if (this._pressed("right")) {
        dir += 1.0;
      }
      this.velocity.x = dir * this._walkSpeed();
      const nextState = dir !== 0.0 ? State.WALK : State.IDLE;
      if (this.state !== nextState) {
        this.enterState(nextState);
      }
    }

    _startDash(dir) {
      const c = MK.Combat ? MK.Combat.CONSTANTS : {};
      this.dashDir = dir >= 0 ? 1 : -1;
      this.isBackdash = this.dashDir !== this.facing;
      this.dashDuration = this.isBackdash
        ? (c.BACKDASH_DURATION || 0.18)
        : (c.DASH_DURATION || 0.16);
      this.dashCooldown = c.DASH_COOLDOWN || 0.35;
      const speed = this.isBackdash
        ? (c.BACKDASH_SPEED || 410.0)
        : (c.DASH_SPEED || 460.0);
      this.velocity.x = this.dashDir * speed;
      this.enterState(State.DASH);
    }

    _processDash() {
      const c = MK.Combat ? MK.Combat.CONSTANTS : {};
      const speed = this.isBackdash
        ? (c.BACKDASH_SPEED || 410.0)
        : (c.DASH_SPEED || 460.0);
      this.velocity.x = this.dashDir * speed;

      // Avanço para frente pode ser cancelado em ataque ou defesa após 60ms
      if (!this.isBackdash && this.stateTime >= 0.06) {
        const buffered = this._consumeBufferedAttack(false);
        if (buffered) {
          this._updateFacing();
          this._startAttack(buffered);
          return;
        }
        if (this._pressed("block")) {
          this._enterBlock();
          return;
        }
      }

      if (this.stateTime >= this.dashDuration) {
        this.velocity.x = 0.0;
        this.enterState(State.IDLE);
      }
    }

    _processCrouch() {
      this.velocity.x = 0.0;
      this._updateFacing();

      const buffered = this._consumeBufferedAttack(false);
      if (buffered) {
        this._startAttack(buffered);
        return;
      }
      if (this._pressed("block")) {
        this._enterBlock();
        return;
      }
      if (!this._pressed("down")) {
        this.enterState(State.IDLE);
      }
    }

    _processJump() {
      let dir = 0.0;
      if (this._pressed("left")) {
        dir -= 1.0;
      }
      if (this._pressed("right")) {
        dir += 1.0;
      }
      this.velocity.x = dir * this._walkSpeed() * CONSTANTS.AIR_SPEED_FACTOR;

      const aerial = this._consumeBufferedAttack(true);
      if (aerial && !this.isOnFloor) {
        this._startAttack(aerial);
        return;
      }

      if (this.isOnFloor && this.velocity.y >= 0.0) {
        this.enterState(State.IDLE);
      }
    }

    _processAttack(delta) {
      const spec = this.attackSpec;
      const t = this.stateTime;
      const inActive = MK.Combat.isActiveWindow(t, this.attackStartup, this.attackActive);

      if (this.isAirAttack) {
        // Ao tocar o chão durante ataque aéreo, encerra imediatamente (landing cancel)
        if (this.isOnFloor && this.velocity.y >= 0.0) {
          this.enterState(State.IDLE);
          return;
        }
      } else if (this._tryKaraCancel(t)) {
        return;
      } else {
        this._applyAttackMotion(spec, t, inActive, delta);
      }

      this.swingVisible =
        inActive && !spec.firesProjectile && spec.behavior !== "heal" && spec.behavior !== "counter";

      if (spec.behavior === "teleport" && !this.motionStarted && t >= this.attackStartup * 0.55) {
        this._teleportBehind();
      }

      if (inActive) {
        if (spec.firesProjectile) {
          this._fireProjectile(spec);
        } else if (spec.isThrow) {
          if (!this.hasHit && this._throwCheck()) {
            this.hasHit = true;
          }
        } else if (spec.behavior === "heal") {
          this._applyHeal(spec);
        } else if (spec.behavior === "cross") {
          this._processCross(spec, t);
        } else if (spec.behavior !== "counter") {
          this._strike(spec, t);
        }
      }

      if (this._tryCancel()) {
        return;
      }

      if (
        MK.Combat.isAttackFinished(
          this.stateTime,
          this.attackStartup,
          this.attackActive,
          this.attackRecovery
        )
      ) {
        this.enterState(this.isOnFloor ? State.IDLE : State.JUMP);
      }
    }

    _canAffordAttack(kind) {
      if (kind === "special" || kind === "sig_f" || kind === "sig_d") {
        return this.hasSegments(1);
      }
      if (kind === "super") {
        return this.hasSegments(3);
      }
      return true;
    }

    /** Dois botões quase juntos: o soco que já começou vira agarrão ou especial. */
    _tryKaraCancel(t) {
      const next = this._bufferedAttack;
      if (
        t > MK.Combat.CONSTANTS.KARA_WINDOW ||
        this.chain.length > 1 ||
        (this.attackKind !== "punch" && this.attackKind !== "kick") ||
        (next !== "throw" && next !== "special" && next !== "sig_f" && next !== "sig_d") ||
        !this._canAffordAttack(next)
      ) {
        return false;
      }
      this._consumeBufferedAttack(false);
      this._startAttack(next);
      return true;
    }

    _applyAttackMotion(spec, t, inActive, delta) {
      if (spec.step && t < this.attackStartup) {
        this.velocity.x = this.facing * spec.step;
        return;
      }
      if (spec.behavior !== "cross" && (spec.motionX || spec.motionY) && t >= this.attackStartup) {
        if (!this.motionStarted) {
          this.motionStarted = true;
          if (spec.motionY) {
            this.velocity.y = spec.motionY;
            this.isOnFloor = false;
          }
        }
        // Golpe aéreo que pousa antes da hora vai direto para a recuperação
        if (spec.air && this.isOnFloor && this.velocity.y >= 0.0 && t > this.attackStartup + 0.05) {
          this.stateTime = Math.max(t, this.attackStartup + this.attackActive);
          this.velocity.x = 0.0;
          return;
        }
        const stopped = this.hasHit && spec.hits === 1;
        if (inActive && !stopped) {
          this.velocity.x = this.facing * spec.motionX;
          return;
        }
        if (!this.isOnFloor) {
          return;
        }
      }
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.ATTACK_DECEL * delta);
    }

    _strike(spec, t) {
      if (this.hitIndex >= spec.hits || t < this.nextHitAt) {
        return;
      }
      const isLast =
        this.hitIndex === spec.hits - 1 ||
        t + (spec.hitGap || 0.0) > this.attackStartup + this.attackActive;
      const result = this._hitCheck(MK.Combat.makeHit(spec, isLast));
      if (!result) {
        return;
      }
      this.hitIndex = isLast ? spec.hits : this.hitIndex + 1;
      this.nextHitAt = t + (spec.hitGap || 0.0);
      if (result === "parry") {
        this.hitIndex = spec.hits;
      } else {
        this.hasHit = true;
      }
    }

    _fireProjectile(spec) {
      if (this.projectileFired) {
        return;
      }
      this.projectileFired = true;
      this.hasHit = true;
      const c = MK.Combat.CONSTANTS;
      this._emit("projectile_spawned", {
        type: spec.projectile || "ball",
        x: this.x + this.facing * c.PROJECTILE_SPAWN_OFFSET_X,
        y: this.y + c.PROJECTILE_SPAWN_OFFSET_Y,
        dir: this.facing,
        damage: this.attackDamage,
        spec: spec,
        color: this.data ? this.data.color : "#ff8c2b",
        accentColor:
          this.characterMeta && this.characterMeta.accentColor
            ? this.characterMeta.accentColor
            : "#ffe047"
      });
    }

    _applyHeal(spec) {
      if (this.hasHit) {
        return;
      }
      this.hasHit = true;
      if (this.healsLeft <= 0) {
        this._emit("special_event", { type: "denied" });
        return;
      }
      this.healsLeft -= 1;
      this.health = Math.min(this.data.maxHealth, this.health + spec.heal);
      this._emit("health_changed");
      this._emit("special_event", { type: "heal", x: this.x, y: this.y - 20.0, amount: spec.heal });
    }

    _teleportBehind() {
      const opp = this.opponent;
      this.motionStarted = true;
      if (!opp) {
        return;
      }
      const fromX = this.x;
      const margin = CONSTANTS.ARENA_MARGIN;
      const viewW = MK.WORLD ? MK.WORLD.VIEW_W : 640.0;
      let target = opp.x - opp.facing * 52.0;
      if (target < margin || target > viewW - margin) {
        target = opp.x + opp.facing * 52.0;
      }
      this.x = target;
      this.facing = opp.x >= this.x ? 1 : -1;
      this._emit("special_event", { type: "teleport", x: fromX, y: this.y, toX: this.x });
    }

    /** Super que cruza o rival de um lado para o outro. */
    _processCross(spec, t) {
      const opp = this.opponent;
      this.passThrough = true;
      this.velocity.x = this.facing * spec.motionX;
      if (!opp || !this.canControl) {
        return;
      }
      const near = Math.abs(opp.x - this.x) < 44.0 && Math.abs(opp.y - this.y) < 96.0;
      if (near && this.hitIndex < spec.hits && t >= this.nextHitAt && !opp.isInvulnerable()) {
        const isLast = this.hitIndex === spec.hits - 1;
        const result = opp.takeHit(this.attackDamage, this.facing, {
          kind: this.attackKind,
          spec: spec,
          hit: MK.Combat.makeHit(spec, isLast),
          attacker: this,
          impactX: opp.x,
          impactY: opp.y - 14.0
        });
        if (result) {
          this.hasHit = true;
          this.hitIndex += 1;
          this.nextHitAt = t + spec.hitGap;
        }
      }
      const margin = CONSTANTS.ARENA_MARGIN + 1.0;
      const viewW = MK.WORLD ? MK.WORLD.VIEW_W : 640.0;
      const passed = this.facing * (this.x - opp.x) > 84.0;
      const atWall = this.facing > 0 ? this.x >= viewW - margin : this.x <= margin;
      if (passed || atWall) {
        this.facing = -this.facing;
      }
      if (this.hitIndex >= spec.hits) {
        this.stateTime = this.attackStartup + this.attackActive;
        this.passThrough = false;
        this.velocity.x = this.facing * 160.0;
      }
    }

    /** Encadeia o próximo golpe depois de acertar (combos do personagem e cancelamentos). */
    _tryCancel() {
      if (!this.hasHit || !this._bufferedAttack) {
        return false;
      }
      const family = this.attackSpec.family || this.attackKind;
      if (this.isAirAttack) {
        if (!MK.Combat.canCancelInto(family, this._bufferedAttack)) {
          return false;
        }
        this._startAttack(this._consumeBufferedAttack(true));
        return true;
      }
      if (!this.isOnFloor) {
        return false;
      }
      const letter = MK.Moves.LETTER_BY_KIND[this._bufferedAttack];
      const step =
        letter && this.chain && !this.attackSpec.ender
          ? MK.Moves.nextStep(this.data, this.chain, letter)
          : null;
      if (
        !step &&
        (!MK.Combat.canCancelInto(family, this._bufferedAttack) ||
          !this._canAffordAttack(this._bufferedAttack))
      ) {
        return false;
      }
      const next = this._consumeBufferedAttack(false);
      if (!next) {
        return false;
      }
      this._updateFacing();
      this._startAttack(step ? step.kind : next, this.chain + (letter || "*"));
      if (step && step.ender) {
        this._emit("special_event", { type: "string", name: step.name, x: this.x, y: this.y - 60.0 });
      }
      return true;
    }

    _enterBlock() {
      this.velocity.x = 0.0;
      this.enterState(State.BLOCK);
      this.isCrouchBlocking = this._pressed("down");
    }

    _processBlock(delta) {
      // Desacelera aos poucos para o empurrão do golpe defendido aparecer
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.BLOCK_DECEL * delta);
      if (this.blockstunTimer > 0.0) {
        this.blockstunTimer = Math.max(0.0, this.blockstunTimer - delta);
      }
      this._updateFacing();
      this.isCrouchBlocking = this._pressed("down");
      if (!this.isOnFloor) {
        this.blockstunTimer = 0.0;
        this.isCrouchBlocking = false;
        this.enterState(State.IDLE);
        return;
      }
      if (this.blockstunTimer <= 0.0 && !this._pressed("block")) {
        this.isCrouchBlocking = false;
        this.enterState(State.IDLE);
      }
    }

    _processHurt(delta) {
      const decel = this.launched ? CONSTANTS.AIR_HURT_DECEL : CONSTANTS.HURT_DECEL;
      this.velocity.x = moveToward(this.velocity.x, 0.0, decel * delta);
      if (!this.isOnFloor) {
        return;
      }
      if (this.launched) {
        if (this.stateTime < 0.04) {
          return;
        }
        if (this.groundBounce) {
          this.groundBounce = false;
          this.velocity.y = MK.Combat.CONSTANTS.GROUND_BOUNCE_Y;
          this.isOnFloor = false;
          this._emit("special_event", { type: "ground", x: this.x, y: this.y + 46.0 });
          return;
        }
        this._emit("special_event", { type: "fall", x: this.x, y: this.y + 46.0 });
        this.enterState(State.DOWN);
        return;
      }
      if (this.stateTime >= this.hurtDuration) {
        this.enterState(State.IDLE);
      }
    }

    /** Caído: levanta sozinho, ou mais rápido segurando cima ou defesa. */
    _processDown(delta) {
      const c = MK.Combat.CONSTANTS;
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.HURT_DECEL * delta);
      const quick = this._pressed("up") || this._pressed("block");
      if (this.stateTime >= (quick ? c.DOWN_QUICK_DURATION : c.DOWN_DURATION)) {
        this.enterState(State.GETUP);
      }
    }

    _startAttack(kind, chain) {
      if (kind === "taunt") {
        this.velocity.x = 0.0;
        this.enterState(State.TAUNT);
        this._emit("special_event", { type: "taunt", x: this.x, y: this.y - 74.0 });
        return;
      }
      let actualKind = kind;
      if (kind === "special" || kind === "sig_f" || kind === "sig_d") {
        if (this.hasSegments(1)) {
          this._gainEnergy(-this.maxSpecial / 3.0);
        } else {
          this._emit("special_event", { type: "denied" });
          actualKind = "punch";
        }
      } else if (kind === "super") {
        this.specialEnergy = 0.0;
      }
      const spec = MK.Combat.buildAttackSpec(actualKind, this.data);
      if (!spec) {
        return;
      }
      this.hasHit = false;
      this.projectileFired = false;
      this.hitIndex = 0;
      this.nextHitAt = 0.0;
      this.motionStarted = false;
      this.armorLeft = spec.armor || 0;
      this.attackId += 1;
      this.isAirAttack = actualKind === "air_punch" || actualKind === "air_kick";
      if (!this.isAirAttack) {
        this.velocity.x = 0.0;
      }
      this.attackKind = actualKind;
      this.attackSpec = spec;
      this.attackDamage = Math.max(
        1,
        Math.round(spec.damage * (this.powerTimer > 0.0 ? MK.Combat.CONSTANTS.POWER_BUFF : 1.0))
      );
      this.attackStartup = spec.startup;
      this.attackActive = spec.active;
      this.attackRecovery = spec.recovery;
      this.enterState(State.ATTACK);
      this.chain = chain || MK.Moves.LETTER_BY_KIND[actualKind] || "";
      if (spec.invuln) {
        this.invulnTimer = Math.max(this.invulnTimer, spec.invuln);
      }
      this._emit("attack_started", actualKind);
      if (actualKind === "super") {
        this._emit("special_event", { type: "super", name: spec.name, x: this.x, y: this.y });
      }
    }

    getBodyRect() {
      const halfW = CONSTANTS.BODY_W / 2.0;
      const halfH = CONSTANTS.BODY_H / 2.0;
      const isLowBody =
        this.state === State.CROUCH ||
        this.state === State.DOWN ||
        (this.state === State.BLOCK && this.isCrouchBlocking) ||
        (this.state === State.ATTACK &&
          (this.attackKind === "sweep" || Boolean(this.attackSpec && this.attackSpec.lowBody)));
      const bodyH = isLowBody
        ? CONSTANTS.BODY_H * CONSTANTS.CROUCH_HEIGHT_RATIO
        : CONSTANTS.BODY_H;
      const bodyY = this.y + halfH - bodyH;

      return MK.Collision.createRect(this.x - halfW, bodyY, CONSTANTS.BODY_W, bodyH);
    }

    getSwingWorldRect() {
      const halfW = CONSTANTS.BODY_W / 2.0;
      const halfH = CONSTANTS.BODY_H / 2.0;

      let reach = CONSTANTS.ATTACK_REACH;
      let y = this.y + CONSTANTS.SWING_OFFSET_Y;
      let h = CONSTANTS.SWING_HEIGHT;

      const spec = this.attackSpec;
      if (spec && (spec.reach || spec.boxH)) {
        reach = spec.reach || reach;
        h = spec.boxH || h;
        y = spec.boxY !== undefined ? this.y + spec.boxY : y;
      } else if (spec && spec.ender && spec.letter === "U") {
        reach = 50.0;
        h = 72.0;
        y = this.y - 56.0;
      } else if (this.attackKind === "sweep" || (spec && spec.letter === "S")) {
        reach = CONSTANTS.SWEEP_REACH;
        h = 24.0;
        y = this.y + halfH - h;
      } else if (this.attackKind === "uppercut") {
        reach = 46.0;
        h = 68.0;
        y = this.y - 54.0;
      } else if (this.attackKind === "throw") {
        reach = MK.Combat ? MK.Combat.CONSTANTS.THROW_RANGE * 0.65 : 44.0;
        h = 44.0;
        y = this.y - 24.0;
      } else if (this.isAirAttack) {
        reach = CONSTANTS.AIR_REACH;
        h = 36.0;
        y = this.y - 2.0;
      }

      const sx = this.facing > 0 ? this.x + halfW : this.x - halfW - reach;
      return MK.Collision.createRect(sx, y, reach, h);
    }

    _throwCheck() {
      const opp = this.opponent;
      if (
        !this.canControl ||
        !opp ||
        !opp.isOnFloor ||
        opp.isInvulnerable() ||
        opp.state === State.HURT
      ) {
        return false;
      }
      const c = MK.Combat ? MK.Combat.CONSTANTS : {};
      const maxRange = c.THROW_RANGE || 68.0;
      const dist = Math.abs(opp.x - this.x);
      if (dist > maxRange) {
        return false;
      }
      // Verifica se o oponente está na frente (ou muito colado)
      const dx = opp.x - this.x;
      if (Math.abs(dx) > 10.0 && Math.sign(dx) !== this.facing) {
        return false;
      }

      // Throw Tech: se o oponente também tentou agarrar na janela de escape
      const techWin = c.THROW_TECH_WINDOW || 0.14;
      const oppTech =
        (opp.state === State.ATTACK && opp.attackKind === "throw" && opp.stateTime <= techWin) ||
        (opp._bufferedAttack === "throw");
      if (oppTech) {
        const pushDir = this.facing;
        this.velocity.x = -pushDir * 170.0;
        opp.velocity.x = pushDir * 170.0;
        this.enterState(State.IDLE);
        opp.enterState(State.IDLE);
        const mx = (this.x + opp.x) * 0.5;
        const my = this.y - 12.0;
        this._emit("blocked", {
          kind: "tech",
          hitstop: 0.05,
          shake: 3.0,
          x: mx,
          y: my,
          attacker: this,
          defender: opp
        });
        return true;
      }

      // Executa o agarrão: arremessa o oponente para o lado oposto (troca de lado)
      const throwDir = -this.facing;
      opp.x = this.x + throwDir * 44.0;
      const limits = this._arenaBounds;
      if (limits && (opp.x < limits.minX || opp.x > limits.maxX)) {
        // No canto da arena não cabe ninguém atrás: quem arremessa dá um passo para dentro
        opp.x = opp.x < limits.minX ? limits.minX : limits.maxX;
        this.x = opp.x - throwDir * 44.0;
      }
      opp.takeHit(this.attackDamage, throwDir, {
        kind: "throw",
        spec: this.attackSpec,
        attacker: this,
        impactX: opp.x,
        impactY: opp.y - 12.0
      });
      this._gainEnergy(14.0);
      return true;
    }

    /** Devolve "hit", "blocked", "parry" ou false quando não encostou em nada. */
    _hitCheck(hit) {
      const opp = this.opponent;
      // Sem controle = round já decidido: golpes em andamento não acertam mais
      if (!this.canControl || opp === null || opp.isInvulnerable()) {
        return false;
      }
      const isThrow = hit && hit.height === "throw";
      if (isThrow && (!opp.isOnFloor || opp.launched)) {
        return false;
      }
      const swingRect = this.getSwingWorldRect();
      const oppRect = opp.getBodyRect();
      if (!MK.Collision.rectsIntersect(swingRect, oppRect)) {
        return false;
      }
      const dir = MK.Combat.computeHitDirection(this.x, opp.x, this.facing);
      const impactX =
        (Math.max(swingRect.x, oppRect.x) +
          Math.min(swingRect.x + swingRect.w, oppRect.x + oppRect.w)) *
        0.5;
      const impactY =
        (Math.max(swingRect.y, oppRect.y) +
          Math.min(swingRect.y + swingRect.h, oppRect.y + oppRect.h)) *
        0.5;

      const result = opp.takeHit(this.attackDamage, dir, {
        kind: this.attackKind,
        spec: this.attackSpec,
        hit: hit,
        attacker: this,
        impactX: impactX,
        impactY: impactY
      });
      if (result && this.attackSpec && !this.attackSpec.superMove) {
        this._gainEnergy(MK.Combat.CONSTANTS.ENERGY_ON_HIT / this.attackSpec.hits);
      }
      return result;
    }

    /**
     * Recebe um golpe. Devolve "hit", "blocked", "parry" (defesa perfeita),
     * "reflected" (firewall contra energia) ou false se o golpe não pegou.
     */
    takeHit(amount, fromDir, hitInfo) {
      if (this.state === State.KO || this.isInvulnerable()) {
        return false;
      }

      const c = MK.Combat.CONSTANTS;
      const info =
        hitInfo && typeof hitInfo === "object"
          ? hitInfo
          : { kind: hitInfo || "punch", spec: null, attacker: this.opponent };
      const kind = info.kind || "punch";
      const spec = info.spec || MK.Combat.buildAttackSpec(kind, this.data);
      const hit = info.hit || MK.Combat.makeHit(spec, true);
      const isSuper = Boolean(spec.superMove);
      const isThrow = hit.height === "throw";
      const attacker = info.attacker || this.opponent;

      // Invencibilidade curta no início do Recuo (Backdash) contra golpes comuns
      if (
        this.state === State.DASH &&
        this.isBackdash &&
        this.stateTime < c.BACKDASH_INVULN &&
        !isThrow
      ) {
        return false;
      }

      // Invencibilidade Anti-Aérea durante o startup/active do Uppercut
      if (
        this.state === State.ATTACK &&
        this.attackSpec &&
        this.attackSpec.antiAirInvuln &&
        this.stateTime < this.attackStartup + this.attackActive &&
        (kind === "air_punch" || kind === "air_kick")
      ) {
        return false;
      }

      // FIREWALL: devolve o golpe corpo a corpo e reflete energia
      if (
        this.state === State.ATTACK &&
        this.attackSpec &&
        this.attackSpec.behavior === "counter" &&
        !isThrow &&
        MK.Combat.isActiveWindow(this.stateTime, this.attackStartup, this.attackActive)
      ) {
        this.stateTime = this.attackStartup + this.attackActive;
        this.invulnTimer = 0.3;
        this._emit("special_event", { type: "counter", x: this.x + this.facing * 26.0, y: this.y - 14.0 });
        if (info.projectile) {
          return "reflected";
        }
        const counterSpec = this.attackSpec;
        const back = attacker.x >= this.x ? 1 : -1;
        this.facing = back;
        attacker.takeHit(this.attackDamage, back, {
          kind: "sig_d",
          spec: counterSpec,
          attacker: this,
          impactX: attacker.x,
          impactY: attacker.y - 12.0
        });
        return false;
      }

      const impactX = info.impactX !== undefined ? info.impactX : this.x;
      const impactY = info.impactY !== undefined ? info.impactY : this.y - 10.0;

      const isBlocked = MK.Combat.isBlockValid(
        this.state === State.BLOCK,
        this.isCrouchBlocking,
        this.facing,
        fromDir,
        hit.height
      );

      if (isBlocked && this.stateTime <= c.PERFECT_BLOCK_WINDOW && !isSuper) {
        // Defesa perfeita: apertou na hora exata, não perde nada e desequilibra o rival
        this._gainEnergy(14.0);
        if (attacker && !info.projectile) {
          attacker.velocity.x = -fromDir * 230.0;
          attacker.attackRecovery += 0.14;
        }
        this._emit("special_event", { type: "parry", x: impactX, y: impactY });
        return "parry";
      }

      if (isBlocked) {
        const blockSpec = spec || { kind: kind };
        const chipDmg = MK.Combat.computeDamage(amount, true, blockSpec);
        this.blockstunTimer = Math.max(
          this.blockstunTimer || 0.0,
          MK.Combat.computeBlockstun(blockSpec)
        );
        this.velocity.x = fromDir * c.BLOCK_KNOCKBACK_X;
        this._pushbackAttacker = !info.projectile && !isThrow && attacker && attacker !== this ? attacker : null;
        this._emit("blocked", {
          kind: kind,
          damage: chipDmg,
          hitstop: c.BLOCK_HITSTOP,
          shake: 2.0,
          x: impactX,
          y: impactY,
          projectile: Boolean(info.projectile),
          attacker: attacker,
          defender: this
        });
        if (chipDmg > 0) {
          this._loseHealth(chipDmg, fromDir);
        }
        return "blocked";
      }

      const inCombo = this.state === State.HURT || this.state === State.DIZZY;
      const comboHits = inCombo ? this.comboCount + 1 : 1;
      const dmg = Math.max(1, Math.round(MK.Combat.scaleDamage(amount, comboHits, isSuper)));

      // Armadura: aguenta o golpe sem ser interrompido
      if (this.state === State.ATTACK && this.armorLeft > 0 && !isThrow && !isSuper) {
        this.armorLeft -= 1;
        this._emit("special_event", { type: "armor", x: impactX, y: impactY });
        this._loseHealth(Math.max(1, Math.round(dmg * 0.5)), fromDir);
        return "hit";
      }

      const comboDamage = (inCombo ? this.comboDamage : 0) + dmg;
      // O pulinho de um golpe comum não conta como estar no ar
      const wasLaunched = this.launched || (!this.isOnFloor && this.state !== State.HURT);
      const juggle = this.launched ? this.juggle + 1 : 0;
      let launch = hit.launchY || (hit.knockdown ? c.KNOCKDOWN_Y : 0.0);
      if (!launch && wasLaunched && this.state !== State.BLOCK) {
        launch = hit.kbY && hit.kbY < c.AIR_JUGGLE_Y ? hit.kbY : c.AIR_JUGGLE_Y;
      }
      launch *= Math.max(0.45, 1.0 - c.JUGGLE_DECAY * juggle);

      if (hit.stun && !wasLaunched) {
        this.enterState(State.DIZZY);
        this.stunTimer = hit.stun;
        this.velocity.x = 0.0;
      } else {
        this.enterState(State.HURT);
        this.hurtDuration = hit.hitstun || c.HURT_DURATION;
        if (launch) {
          this.launched = true;
          this.juggle = juggle;
          this.wallBounce = hit.wallBounce && juggle < 3;
          this.groundBounce = hit.groundBounce && juggle < 3;
          this.untouchable = juggle >= c.JUGGLE_LIMIT;
          const kb = hit.kbX !== undefined ? hit.kbX : hit.launchY ? c.HIT_KNOCKBACK_X * 0.75 : c.KNOCKDOWN_X;
          this.velocity.x = fromDir * kb;
          this.velocity.y = launch;
          this.isOnFloor = false;
        } else {
          this.velocity.x = fromDir * (hit.kbX !== undefined ? hit.kbX : c.HIT_KNOCKBACK_X);
          this.velocity.y = hit.kbY !== undefined ? hit.kbY : c.HIT_KNOCKBACK_Y;
          this._pushbackAttacker = !info.projectile && !isThrow && attacker && attacker !== this ? attacker : null;
        }
      }
      this.hitBySuper = isSuper;
      this.comboCount = comboHits;
      this.comboDamage = comboDamage;
      this._gainEnergy(c.ENERGY_ON_HURT / (spec.hits || 1));

      this._emit("hit_landed", {
        kind: kind,
        family: spec.family,
        height: hit.height,
        hitstop: hit.hitstop || 0.05,
        shake: hit.shake || 3.0,
        x: impactX,
        y: impactY,
        damage: dmg,
        comboCount: this.comboCount,
        comboDamage: this.comboDamage,
        projectile: Boolean(info.projectile),
        attacker: attacker,
        defender: this
      });
      this._loseHealth(dmg, fromDir);
      return "hit";
    }

    _loseHealth(dmg, fromDir) {
      // No treino ninguém é nocauteado
      this.health = Math.max(this.immortal ? 1 : 0, this.health - dmg);
      this._emit("health_changed");
      if (this.health > 0) {
        return;
      }
      if (this.finishable) {
        // Último round: fica tonto à espera da finalização
        this.finishable = false;
        this.enterState(State.DIZZY);
        this.stunTimer = Infinity;
        this.velocity.x = fromDir * 60.0;
        this.velocity.y = 0.0;
        this._emit("special_event", { type: "finish_him" });
        return;
      }
      this.enterState(State.KO);
      this.launched = true;
      this.velocity.x = fromDir * MK.Combat.CONSTANTS.KO_KNOCKBACK_X;
      this.velocity.y = MK.Combat.CONSTANTS.KO_KNOCKBACK_Y;
      this.isOnFloor = false;
      this._emit("knocked_out");
    }

    enterState(newState) {
      this.state = newState;
      this.stateTime = 0.0;
      if (newState !== State.BLOCK) {
        this.isCrouchBlocking = false;
      }
      if (newState !== State.ATTACK) {
        this.swingVisible = false;
        this.attackKind = null;
        this.attackSpec = null;
        this.isAirAttack = false;
        this.projectileFired = false;
        this.chain = "";
        this.armorLeft = 0;
        this.passThrough = false;
      }
      if (newState !== State.HURT && newState !== State.KO) {
        this.launched = false;
        this.wallBounce = false;
        this.groundBounce = false;
        this.untouchable = false;
        this.juggle = 0;
      }
      if (newState !== State.HURT && newState !== State.DIZZY) {
        this.comboCount = 0;
        this.comboDamage = 0;
        this.hitBySuper = false;
      }
      if (newState !== State.BLOCK && newState !== State.HURT) {
        this._pushbackAttacker = null;
      }
    }

    _updateFacing() {
      if (this.opponent === null) {
        return;
      }
      this.facing = this.opponent.x >= this.x ? 1 : -1;
    }

    getVisualState() {
      const halfW = CONSTANTS.BODY_W / 2.0;
      const body = this.getBodyRect();

      let bodyColor = this.data ? this.data.color : "#ffffff";
      if (this.data) {
        if (this.state === State.HURT) {
          bodyColor = MK.ColorUtils.lerpColorToWhite(this.data.color, CONSTANTS.HURT_COLOR_LERP);
        } else if (this.state === State.BLOCK) {
          bodyColor = MK.ColorUtils.darkenColor(this.data.color, CONSTANTS.BLOCK_DARKEN);
        } else if (this.state === State.KO) {
          bodyColor = MK.ColorUtils.darkenColor(this.data.color, CONSTANTS.KO_DARKEN);
        }
      }

      const faceX = this.facing > 0 ? this.x + (halfW - 12.0) : this.x + (-halfW + 2.0);
      const faceY = body.y + 12.0;
      const swing = this.getSwingWorldRect();

      return {
        body: { x: body.x, y: body.y, w: body.w, h: body.h },
        bodyColor: bodyColor,
        face: { x: faceX, y: faceY, w: 10.0, h: 10.0 },
        swing: { x: swing.x, y: swing.y, w: swing.w, h: swing.h },
        swingVisible: this.swingVisible
      };
    }
  }

  MK.FighterState = State;
  MK.FIGHTER_CONSTANTS = CONSTANTS;
  MK.Fighter = Fighter;
})((window.MortalKode = window.MortalKode || {}));