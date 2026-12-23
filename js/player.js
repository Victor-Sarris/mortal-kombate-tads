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
    KO: 7
  });

  const CONSTANTS = Object.freeze({
    GRAVITY: 1400.0,
    BODY_W: 46.0,
    BODY_H: 96.0,
    ATTACK_REACH: 46.0,
    SWING_OFFSET_Y: -20.0,
    SWING_HEIGHT: 30.0,
    CROUCH_HEIGHT_RATIO: 0.6,
    AIR_SPEED_FACTOR: 0.85,
    ATTACK_DECEL: 1500.0,
    HURT_DECEL: 900.0,
    KO_DECEL: 2000.0,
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

  /** Lutador com máquina de estados (equivalente a src/Fighter.gd). */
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

      this.attackDamage = 0;
      this.attackStartup = 0.0;
      this.attackActive = 0.0;
      this.attackRecovery = 0.0;
      this.hasHit = false;
      this.swingVisible = false;

      this._listeners = {
        knocked_out: [],
        health_changed: []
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

    _emit(signalName) {
      const callbacks = this._listeners[signalName];
      if (!callbacks) {
        return;
      }
      for (let i = 0; i < callbacks.length; i++) {
        callbacks[i](this);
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
          this._processBlock();
          break;
        case State.HURT:
          this._processHurt(delta);
          break;
        case State.KO:
          this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.KO_DECEL * delta);
          break;
        default:
          break;
      }

      MK.Collision.moveAndCollideFloor(
        this,
        CONSTANTS.BODY_W / 2.0,
        CONSTANTS.BODY_H / 2.0,
        delta,
        floor
      );
    }

    _pressed(action) {
      return this.canControl && this.input.isActionPressed(this.inputPrefix + action);
    }

    _just(action) {
      return this.canControl && this.input.isActionJustPressedPhysics(this.inputPrefix + action);
    }

    _processGround() {
      this._updateFacing();

      if (this._pressed("down") && this._just("punch")) {
        this._startAttack("special");
        return;
      }
      if (this._just("punch")) {
        this._startAttack("punch");
        return;
      }
      if (this._just("kick")) {
        this._startAttack("kick");
        return;
      }
      if (this._pressed("block")) {
        this.enterState(State.BLOCK);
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

    _processCrouch() {
      this.velocity.x = 0.0;
      this._updateFacing();

      if (this._pressed("down") && this._just("punch")) {
        this._startAttack("special");
        return;
      }
      if (this._just("punch")) {
        this._startAttack("punch");
        return;
      }
      if (this._just("kick")) {
        this._startAttack("kick");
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
      if (this.isOnFloor && this.velocity.y >= 0.0) {
        this.enterState(State.IDLE);
      }
    }

    _processAttack(delta) {
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.ATTACK_DECEL * delta);
      const inActive = MK.Combat.isActiveWindow(
        this.stateTime,
        this.attackStartup,
        this.attackActive
      );
      this.swingVisible = inActive;

      if (inActive && !this.hasHit && this._hitCheck()) {
        this.hasHit = true;
      }
      if (
        MK.Combat.isAttackFinished(
          this.stateTime,
          this.attackStartup,
          this.attackActive,
          this.attackRecovery
        )
      ) {
        this.enterState(State.IDLE);
      }
    }

    _processBlock() {
      this.velocity.x = 0.0;
      this._updateFacing();
      if (!this._pressed("block") || !this.isOnFloor) {
        this.enterState(State.IDLE);
      }
    }

    _processHurt(delta) {
      this.velocity.x = moveToward(this.velocity.x, 0.0, CONSTANTS.HURT_DECEL * delta);
      if (this.stateTime >= MK.Combat.CONSTANTS.HURT_DURATION && this.isOnFloor) {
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
      this.velocity.x = 0.0;
      this.attackKind = actualKind;
      this.attackDamage = spec.damage;
      this.attackStartup = spec.startup;
      this.attackActive = spec.active;
      this.attackRecovery = spec.recovery;
      this.enterState(State.ATTACK);
    }

    getBodyRect() {
      return MK.Collision.createRect(
        this.x - CONSTANTS.BODY_W / 2.0,
        this.y - CONSTANTS.BODY_H / 2.0,
        CONSTANTS.BODY_W,
        CONSTANTS.BODY_H
      );
    }

    getSwingWorldRect() {
      const sx =
        this.facing > 0
          ? this.x + CONSTANTS.BODY_W / 2.0
          : this.x - CONSTANTS.BODY_W / 2.0 - CONSTANTS.ATTACK_REACH;
      return MK.Collision.createRect(
        sx,
        this.y + CONSTANTS.SWING_OFFSET_Y,
        CONSTANTS.ATTACK_REACH,
        CONSTANTS.SWING_HEIGHT
      );
    }

    _hitCheck() {
      if (this.opponent === null || this.opponent.state === State.KO) {
        return false;
      }
      if (MK.Collision.rectsIntersect(this.getSwingWorldRect(), this.opponent.getBodyRect())) {
        const dir = MK.Combat.computeHitDirection(this.x, this.opponent.x, this.facing);
        this.opponent.takeHit(this.attackDamage, dir);
        if (this.attackKind !== "special") {
          this.specialEnergy = Math.min(this.maxSpecial, this.specialEnergy + 12.0);
        }
        return true;
      }
      return false;
    }

    takeHit(amount, fromDir) {
      if (this.state === State.KO) {
        return;
      }
      const isBlocked = this.state === State.BLOCK && this.facing === -fromDir;
      const dmg = MK.Combat.computeDamage(amount, isBlocked);

      if (isBlocked) {
        this.velocity.x = fromDir * MK.Combat.CONSTANTS.BLOCK_KNOCKBACK_X;
      } else {
        this.velocity.x = fromDir * MK.Combat.CONSTANTS.HIT_KNOCKBACK_X;
        this.velocity.y = MK.Combat.CONSTANTS.HIT_KNOCKBACK_Y;
        this.enterState(State.HURT);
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
      if (newState !== State.ATTACK) {
        this.swingVisible = false;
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
      const halfH = CONSTANTS.BODY_H / 2.0;

      let bodyH = CONSTANTS.BODY_H;
      let bodyY = this.y - halfH;
      if (this.state === State.CROUCH) {
        bodyH = CONSTANTS.BODY_H * CONSTANTS.CROUCH_HEIGHT_RATIO;
        bodyY = this.y + halfH - bodyH;
      }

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
      const faceY = this.y - halfH + 12.0;

      const swingX = this.facing > 0 ? this.x + halfW : this.x - halfW - CONSTANTS.ATTACK_REACH;
      const swingY = this.y + CONSTANTS.SWING_OFFSET_Y;

      return {
        body: { x: this.x - halfW, y: bodyY, w: CONSTANTS.BODY_W, h: bodyH },
        bodyColor: bodyColor,
        face: { x: faceX, y: faceY, w: 10.0, h: 10.0 },
        swing: { x: swingX, y: swingY, w: CONSTANTS.ATTACK_REACH, h: CONSTANTS.SWING_HEIGHT },
        swingVisible: this.swingVisible
      };
    }
  }

  MK.FighterState = State;
  MK.FIGHTER_CONSTANTS = CONSTANTS;
  MK.Fighter = Fighter;
})(window.MortalKode = window.MortalKode || {});
