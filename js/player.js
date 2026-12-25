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
    DASH: 8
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
    INPUT_BUFFER_WINDOW: 0.12,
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
      this.hurtDuration = MK.Combat ? MK.Combat.CONSTANTS.HURT_DURATION : 0.28;
      this.comboCount = 0;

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
        projectile_spawned: []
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
        this.specialEnergy = Math.min(
          this.maxSpecial,
          this.specialEnergy + 6.0 * delta
        );
      }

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

      if (!this.isOnFloor) {
        this.velocity.y += CONSTANTS.GRAVITY * delta;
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
        case State.KO:
          this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.KO_DECEL * delta);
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

      // Especial: tecla dedicada (E / U / Numpad0 / botão ESP) ou Soco + Chute simultâneos
      if (
        this._just("special") ||
        (this._just("punch") && this._pressed("kick")) ||
        (this._just("kick") && this._pressed("punch"))
      ) {
        return "special";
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

    _clampToArena(floor, halfW) {
      const bounds = this._getArenaBounds(floor, halfW);
      if (this.x < bounds.minX) {
        this.x = bounds.minX;
        if (this.velocity.x < 0.0) {
          this.velocity.x = 0.0;
        }
      } else if (this.x > bounds.maxX) {
        this.x = bounds.maxX;
        if (this.velocity.x > 0.0) {
          this.velocity.x = 0.0;
        }
      }
    }

    _resolvePushbox(floor, halfW) {
      const opp = this.opponent;
      if (!opp || this.state === State.KO || opp.state === State.KO) {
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

    _pressed(action) {
      return this.canControl && this.input.isActionPressed(this.inputPrefix + action);
    }

    _just(action) {
      return this.canControl && this.input.isActionJustPressedPhysics(this.inputPrefix + action);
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
      this.velocity.x = dir * this.data.walkSpeed;
      this.state = dir !== 0.0 ? State.WALK : State.IDLE;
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
      this.velocity.x = dir * this.data.walkSpeed * CONSTANTS.AIR_SPEED_FACTOR;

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
      if (this.isAirAttack) {
        // Ao tocar o chão durante ataque aéreo, encerra imediatamente (landing cancel)
        if (this.isOnFloor && this.velocity.y >= 0.0) {
          this.enterState(State.IDLE);
          return;
        }
      } else {
        this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.ATTACK_DECEL * delta);
      }

      const inActive = MK.Combat.isActiveWindow(
        this.stateTime,
        this.attackStartup,
        this.attackActive
      );
      const firesProj = Boolean(this.attackSpec && this.attackSpec.firesProjectile);
      this.swingVisible = inActive && !firesProj;

      if (firesProj) {
        if (inActive && !this.projectileFired) {
          this.projectileFired = true;
          this.hasHit = true;
          const offsetX = MK.Combat.CONSTANTS.PROJECTILE_SPAWN_OFFSET_X || 34.0;
          const offsetY = MK.Combat.CONSTANTS.PROJECTILE_SPAWN_OFFSET_Y || -12.0;
          this._emit("projectile_spawned", {
            x: this.x + this.facing * offsetX,
            y: this.y + offsetY,
            dir: this.facing,
            damage: this.attackDamage,
            spec: this.attackSpec,
            color: this.data ? this.data.color : "#ff8c2b",
            accentColor:
              this.characterMeta && this.characterMeta.accentColor
                ? this.characterMeta.accentColor
                : "#ffe047"
          });
        }
      } else if (this.attackSpec && this.attackSpec.isThrow) {
        if (inActive && !this.hasHit && this._throwCheck()) {
          this.hasHit = true;
        }
      } else if (inActive && !this.hasHit && this._hitCheck()) {
        this.hasHit = true;
      }

      // Cancelamento de combo após acertar (ex.: soco -> chute/rasteira/especial, chute -> especial)
      if (
        this.hasHit &&
        !this.isAirAttack &&
        this._bufferedAttack &&
        MK.Combat.canCancelInto(this.attackKind, this._bufferedAttack)
      ) {
        const nextKind = this._consumeBufferedAttack(false);
        if (nextKind) {
          this._updateFacing();
          this._startAttack(nextKind);
          return;
        }
      }

      if (
        MK.Combat.isAttackFinished(
          this.stateTime,
          this.attackStartup,
          this.attackActive,
          this.attackRecovery
        )
      ) {
        this.enterState(this.isAirAttack && !this.isOnFloor ? State.JUMP : State.IDLE);
      }
    }

    _enterBlock() {
      this.velocity.x = 0.0;
      this.enterState(State.BLOCK);
      this.isCrouchBlocking = this._pressed("down");
    }

    _processBlock(delta) {
      // Desacelera aos poucos para o empurrão do golpe defendido aparecer
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.BLOCK_DECEL * delta);
      this._updateFacing();
      this.isCrouchBlocking = this._pressed("down");
      if (!this._pressed("block") || !this.isOnFloor) {
        this.isCrouchBlocking = false;
        this.enterState(State.IDLE);
      }
    }

    _processHurt(delta) {
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.HURT_DECEL * delta);
      if (this.stateTime >= this.hurtDuration && this.isOnFloor) {
        this.comboCount = 0;
        this.enterState(State.IDLE);
      }
    }

    _startAttack(kind) {
      let actualKind = kind;
      if (actualKind === "special") {
        const segmentCost = this.maxSpecial / 3.0;
        if (this.specialEnergy + 0.01 >= segmentCost) {
          this.specialEnergy = Math.max(0.0, this.specialEnergy - segmentCost);
        } else {
          actualKind = "punch";
        }
      }
      const spec = MK.Combat.buildAttackSpec(actualKind, this.data);
      if (!spec) {
        return;
      }
      this.hasHit = false;
      this.projectileFired = false;
      this.isAirAttack = actualKind === "air_punch" || actualKind === "air_kick";
      if (!this.isAirAttack) {
        this.velocity.x = 0.0;
      }
      this.attackKind = actualKind;
      this.attackSpec = spec;
      this.attackDamage = spec.damage;
      this.attackStartup = spec.startup;
      this.attackActive = spec.active;
      this.attackRecovery = spec.recovery;
      this.enterState(State.ATTACK);
      this._emit("attack_started", actualKind);
    }

    getBodyRect() {
      const halfW = CONSTANTS.BODY_W / 2.0;
      const halfH = CONSTANTS.BODY_H / 2.0;
      const isLowBody =
        this.state === State.CROUCH ||
        (this.state === State.BLOCK && this.isCrouchBlocking) ||
        (this.state === State.ATTACK && this.attackKind === "sweep");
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

      if (this.attackKind === "sweep") {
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
      if (!this.canControl || !opp || opp.state === State.KO || !opp.isOnFloor) {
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
      opp.takeHit(this.attackDamage, throwDir, {
        kind: "throw",
        spec: this.attackSpec,
        attacker: this,
        impactX: opp.x,
        impactY: opp.y - 12.0
      });
      this.specialEnergy = Math.min(this.maxSpecial, this.specialEnergy + 14.0);
      return true;
    }

    _hitCheck() {
      // Sem controle = round já decidido: golpes em andamento não acertam mais
      if (!this.canControl || this.opponent === null || this.opponent.state === State.KO) {
        return false;
      }
      const swingRect = this.getSwingWorldRect();
      const oppRect = this.opponent.getBodyRect();
      if (MK.Collision.rectsIntersect(swingRect, oppRect)) {
        const dir = MK.Combat.computeHitDirection(this.x, this.opponent.x, this.facing);
        const impactX =
          (Math.max(swingRect.x, oppRect.x) +
            Math.min(swingRect.x + swingRect.w, oppRect.x + oppRect.w)) *
          0.5;
        const impactY =
          (Math.max(swingRect.y, oppRect.y) +
            Math.min(swingRect.y + swingRect.h, oppRect.y + oppRect.h)) *
          0.5;

        this.opponent.takeHit(this.attackDamage, dir, {
          kind: this.attackKind,
          spec: this.attackSpec,
          attacker: this,
          impactX: impactX,
          impactY: impactY
        });

        if (this.attackKind !== "special") {
          this.specialEnergy = Math.min(this.maxSpecial, this.specialEnergy + 12.0);
        }
        return true;
      }
      return false;
    }

    takeHit(amount, fromDir, hitInfo) {
      if (this.state === State.KO) {
        return;
      }

      const preInfo = hitInfo && typeof hitInfo === "object" ? hitInfo : {};
      const preKind = preInfo.kind || (typeof hitInfo === "string" ? hitInfo : "punch");
      const c = MK.Combat ? MK.Combat.CONSTANTS : {};

      // Invencibilidade curta no início do Recuo (Backdash) contra golpes comuns
      if (
        this.state === State.DASH &&
        this.isBackdash &&
        this.stateTime < (c.BACKDASH_INVULN || 0.10) &&
        preKind !== "throw"
      ) {
        return;
      }

      // Invencibilidade Anti-Aérea durante o startup/active do Uppercut
      if (
        this.state === State.ATTACK &&
        this.attackSpec &&
        this.attackSpec.antiAirInvuln &&
        this.stateTime < this.attackStartup + this.attackActive &&
        (preKind === "air_punch" || preKind === "air_kick")
      ) {
        return;
      }

      const info =
        hitInfo && typeof hitInfo === "object"
          ? hitInfo
          : { kind: hitInfo || "punch", spec: null, attacker: this.opponent };
      const kind = info.kind || "punch";
      const spec = info.spec || MK.Combat.buildAttackSpec(kind, this.data);
      const height = spec ? spec.height : "mid";

      const isBlocked = MK.Combat.isBlockValid(
        this.state === State.BLOCK,
        this.isCrouchBlocking,
        this.facing,
        fromDir,
        height
      );
      const dmg = MK.Combat.computeDamage(amount, isBlocked);

      const impactX = info.impactX !== undefined ? info.impactX : this.x;
      const impactY = info.impactY !== undefined ? info.impactY : this.y - 10.0;

      if (isBlocked) {
        this.velocity.x = fromDir * MK.Combat.CONSTANTS.BLOCK_KNOCKBACK_X;
        this._emit("blocked", {
          kind: kind,
          hitstop: MK.Combat.CONSTANTS.BLOCK_HITSTOP,
          shake: 2.0,
          x: impactX,
          y: impactY,
          attacker: info.attacker || this.opponent,
          defender: this
        });
      } else {
        const wasInHurt = this.state === State.HURT;
        this.comboCount = wasInHurt ? this.comboCount + 1 : 1;
        this.hurtDuration = spec ? spec.hitstun : MK.Combat.CONSTANTS.HURT_DURATION;

        if (spec && spec.launchY) {
          this.velocity.x = fromDir * (MK.Combat.CONSTANTS.HIT_KNOCKBACK_X * 0.75);
          this.velocity.y = spec.launchY;
          this.isOnFloor = false;
        } else if (!this.isOnFloor && (kind === "air_punch" || kind === "air_kick")) {
          // Air-to-air juggle
          this.velocity.x = fromDir * MK.Combat.CONSTANTS.KNOCKDOWN_X;
          this.velocity.y = MK.Combat.CONSTANTS.AIR_JUGGLE_Y || -240.0;
        } else if (spec && spec.knockdown) {
          this.velocity.x = fromDir * MK.Combat.CONSTANTS.KNOCKDOWN_X;
          this.velocity.y = MK.Combat.CONSTANTS.KNOCKDOWN_Y;
          this.isOnFloor = false;
        } else {
          this.velocity.x = fromDir * MK.Combat.CONSTANTS.HIT_KNOCKBACK_X;
          this.velocity.y = MK.Combat.CONSTANTS.HIT_KNOCKBACK_Y;
        }

        this.enterState(State.HURT);
        this._emit("hit_landed", {
          kind: kind,
          hitstop: spec ? spec.hitstop : 0.05,
          shake: spec ? spec.shake : 3.0,
          x: impactX,
          y: impactY,
          comboCount: this.comboCount,
          attacker: info.attacker || this.opponent,
          defender: this
        });
      }

      this.health = Math.max(0, this.health - dmg);
      this._emit("health_changed");

      if (this.health <= 0) {
        this.enterState(State.KO);
        this.velocity.x = fromDir * MK.Combat.CONSTANTS.KO_KNOCKBACK_X;
        this.velocity.y = MK.Combat.CONSTANTS.KO_KNOCKBACK_Y;
        this._emit("knocked_out");
      }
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
      }
      if (newState === State.IDLE || newState === State.WALK) {
        this.comboCount = 0;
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