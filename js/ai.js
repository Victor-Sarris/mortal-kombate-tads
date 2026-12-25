(function (MK) {
  "use strict";

  const PROFILES = Object.freeze({
    easy: Object.freeze({
      label: "FÁCIL",
      thinkMin: 0.28,
      thinkMax: 0.46,
      blockChance: 0.22,
      adaptBlockHeight: 0.25,
      attackAggression: 0.42,
      specialChance: 0.20,
      comboFollowChance: 0.15,
      jumpInChance: 0.10,
      retreatChance: 0.25
    }),
    medium: Object.freeze({
      label: "MÉDIO",
      thinkMin: 0.14,
      thinkMax: 0.25,
      blockChance: 0.52,
      adaptBlockHeight: 0.65,
      attackAggression: 0.65,
      specialChance: 0.45,
      comboFollowChance: 0.45,
      jumpInChance: 0.18,
      retreatChance: 0.18
    }),
    hard: Object.freeze({
      label: "DIFÍCIL",
      thinkMin: 0.06,
      thinkMax: 0.13,
      blockChance: 0.78,
      adaptBlockHeight: 0.90,
      attackAggression: 0.84,
      specialChance: 0.68,
      comboFollowChance: 0.78,
      jumpInChance: 0.24,
      retreatChance: 0.14
    })
  });

  /**
   * Controlador de IA drop-in compatível com a interface de InputManager
   * para o Jogador 2 (prefixo "p2_").
   */
  class AIController {
    constructor(difficulty, prefix) {
      this.prefix = prefix || "p2_";
      this.setDifficulty(difficulty || "medium");

      this._pressed = new Set();
      this._justPressed = new Set();

      this._thinkTimer = 0.0;
      this._holdTimer = 0.0;
      this._currentIntent = "idle"; // idle | approach | retreat | block | crouch_block
      this._comboQueued = null;
    }

    setDifficulty(level) {
      const key = PROFILES[level] ? level : "medium";
      this.difficulty = key;
      this.profile = PROFILES[key];
    }

    clearAll() {
      this._pressed.clear();
      this._justPressed.clear();
      this._thinkTimer = 0.0;
      this._holdTimer = 0.0;
      this._currentIntent = "idle";
      this._comboQueued = null;
    }

    isActionPressed(action) {
      return this._pressed.has(action);
    }

    isActionJustPressedPhysics(action) {
      return this._justPressed.has(action);
    }

    isActionJustPressedProcess(action) {
      return this._justPressed.has(action);
    }

    endPhysicsTick() {
      this._justPressed.clear();
    }

    endProcessFrame() {}

    _hold(action) {
      this._pressed.add(this.prefix + action);
    }

    _tap(action) {
      const full = this.prefix + action;
      this._pressed.add(full);
      this._justPressed.add(full);
    }

    _nextThinkDelay() {
      const p = this.profile;
      return p.thinkMin + Math.random() * (p.thinkMax - p.thinkMin);
    }

    update(delta, self, opponent) {
      this._pressed.clear();

      if (!self || !opponent || !self.canControl) {
        this._currentIntent = "idle";
        this._comboQueued = null;
        return;
      }

      const State = MK.FighterState;
      if (self.state === State.KO || opponent.state === State.KO) {
        return;
      }

      const dx = opponent.x - self.x;
      const dist = Math.abs(dx);
      const towardAction = dx >= 0 ? "right" : "left";
      const awayAction = dx >= 0 ? "left" : "right";

      // 1. Ataque aéreo automático quando estiver pulando próximo ao oponente
      if (self.state === State.JUMP && !self.isOnFloor && dist < 92 && self.velocity.y > -80) {
        if (Math.random() < this.profile.attackAggression) {
          this._tap(Math.random() < 0.65 ? "kick" : "punch");
          return;
        }
      }

      // 2. Follow-up de combo após acertar um golpe cancelável
      if (self.state === State.ATTACK && self.hasHit && !self.isAirAttack) {
        if (this._comboQueued) {
          const next = this._comboQueued;
          this._comboQueued = null;
          if (next === "special") {
            this._tap("special");
          } else if (next === "sweep") {
            this._hold("down");
            this._tap("kick");
          } else {
            this._tap(next);
          }
          return;
        }
      }

      // 3. Reação defensiva imediata quando o oponente está atacando em alcance
      const oppAttacking = opponent.state === State.ATTACK && dist < 110;
      if (oppAttacking && this._currentIntent !== "block" && this._currentIntent !== "crouch_block") {
        if (this._thinkTimer <= 0.03 && Math.random() < this.profile.blockChance) {
          const oppLow = opponent.attackKind === "sweep";
          const oppAir = opponent.isAirAttack;
          const adapt = Math.random() < this.profile.adaptBlockHeight;

          if (adapt && oppLow) {
            this._currentIntent = "crouch_block";
          } else if (adapt && oppAir) {
            this._currentIntent = "block";
          } else {
            this._currentIntent = Math.random() < 0.3 ? "crouch_block" : "block";
          }
          this._holdTimer = 0.22 + Math.random() * 0.16;
        }
      }

      // Mantém intenção contínua enquanto o holdTimer estiver ativo
      if (this._holdTimer > 0) {
        this._holdTimer = Math.max(0, this._holdTimer - delta);
        this._applyIntent(towardAction, awayAction);
        return;
      }

      // 4. Ciclo de decisão tática baseado na dificuldade
      this._thinkTimer -= delta;
      if (this._thinkTimer > 0) {
        this._applyIntent(towardAction, awayAction);
        return;
      }
      this._thinkTimer = this._nextThinkDelay();

      const hasSpecial =
        self.specialEnergy !== undefined &&
        self.maxSpecial !== undefined &&
        self.specialEnergy >= self.maxSpecial / 3.0;

      // Anti-aéreo: se o oponente pular perto, responde com Uppercut (Baixo + Soco)
      if (!opponent.isOnFloor && dist < 82 && self.isOnFloor && Math.random() < this.profile.attackAggression * 0.65) {
        this._hold("down");
        this._tap("punch");
        return;
      }

      // Curta distância (< 86px): atacar, agarrar defesa, fazer combo, rasteira, especial ou defender
      if (dist < 86) {
        // Quebra defesa prolongada com Agarrão (Soco + Defesa)
        if (opponent.state === State.BLOCK && dist < 64 && Math.random() < this.profile.attackAggression * 0.55) {
          this._hold("block");
          this._tap("punch");
          return;
        }
        if (opponent.state === State.ATTACK && Math.random() < this.profile.blockChance) {
          this._currentIntent = opponent.attackKind === "sweep" ? "crouch_block" : "block";
          this._holdTimer = 0.24;
          this._applyIntent(towardAction, awayAction);
          return;
        }

        if (Math.random() < this.profile.attackAggression) {
          this._currentIntent = "idle";
          const roll = Math.random();
          if (hasSpecial && roll < this.profile.specialChance * 0.45) {
            this._tap("special");
          } else if (roll < 0.45) {
            this._tap("punch");
            if (Math.random() < this.profile.comboFollowChance) {
              this._comboQueued = hasSpecial && Math.random() < this.profile.specialChance
                ? "special"
                : Math.random() < 0.4
                  ? "sweep"
                  : "kick";
            }
          } else if (roll < 0.78) {
            this._tap("kick");
            if (hasSpecial && Math.random() < this.profile.comboFollowChance * 0.75) {
              this._comboQueued = "special";
            }
          } else {
            this._hold("down");
            this._tap("kick");
          }
          return;
        }

        this._currentIntent = Math.random() < this.profile.retreatChance ? "retreat" : "idle";
        this._holdTimer = 0.16;
        this._applyIntent(towardAction, awayAction);
        return;
      }

      // Média distância (86..170px): aproximar, voadora ou especial
      if (dist < 170) {
        const roll = Math.random();
        if (roll < this.profile.jumpInChance && self.isOnFloor) {
          this._hold(towardAction);
          this._tap("up");
          this._currentIntent = "approach";
          this._holdTimer = 0.25;
          return;
        }
        if (roll < this.profile.jumpInChance + this.profile.retreatChance) {
          this._currentIntent = "retreat";
          this._holdTimer = 0.18;
        } else {
          this._currentIntent = "approach";
          this._holdTimer = 0.20;
        }
        this._applyIntent(towardAction, awayAction);
        return;
      }

      // Longa distância (>= 170px): avançar na direção do jogador
      this._currentIntent = "approach";
      this._holdTimer = 0.28;
      this._applyIntent(towardAction, awayAction);
    }

    _applyIntent(towardAction, awayAction) {
      switch (this._currentIntent) {
        case "approach":
          this._hold(towardAction);
          break;
        case "retreat":
          this._hold(awayAction);
          break;
        case "block":
          this._hold("block");
          break;
        case "crouch_block":
          this._hold("down");
          this._hold("block");
          break;
        case "idle":
        default:
          break;
      }
    }
  }

  MK.AI_PROFILES = PROFILES;
  MK.AIController = AIController;
})((window.MortalKode = window.MortalKode || {}));
