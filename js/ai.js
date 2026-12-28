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
      retreatChance: 0.25,
      stringChance: 0.12,
      signatureChance: 0.10,
      superChance: 0.12,
      breakerChance: 0.0,
      tauntChance: 0.10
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
      retreatChance: 0.18,
      stringChance: 0.42,
      signatureChance: 0.26,
      superChance: 0.35,
      breakerChance: 0.10,
      tauntChance: 0.06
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
      retreatChance: 0.14,
      stringChance: 0.72,
      signatureChance: 0.36,
      superChance: 0.60,
      breakerChance: 0.28,
      tauntChance: 0.03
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
      /** Letras que faltam do combo escolhido (ver js/moves.js). */
      this._plan = "";
      this._planAttack = -1;
      this._seenCombo = 0;
      this.dummy = null;
      this._clock = 0.0;
    }

    /** No treino a CPU vira boneco: parado, defendendo, agachado, pulando ou lutando. */
    setDummy(mode) {
      this.dummy = mode === "cpu" ? null : mode;
    }

    _updateDummy(delta, self) {
      this._clock += delta;
      if (this.dummy === "block") {
        this._hold("block");
      } else if (this.dummy === "crouch") {
        this._hold("down");
      } else if (this.dummy === "jump" && self.isOnFloor && self.state === MK.FighterState.IDLE && self.stateTime > 0.35) {
        this._tap("up");
      }
    }

    _tapLetter(letter) {
      if (letter === "U" || letter === "S") {
        this._hold("down");
      }
      this._tap(letter === "P" || letter === "U" ? "punch" : "kick");
    }

    _signature(kind, toward) {
      this._hold(kind === "sig_f" ? toward : "down");
      this._tap("special");
    }

    /** Decide se vale usar um golpe exclusivo ou o super nesta distância. */
    _trySignature(self, opponent, dist, toward) {
      const S = MK.FighterState;
      const p = this.profile;
      const moves = MK.Moves.get(self.data);
      if (self.hasSegments(3) && dist < 260 && opponent.isOnFloor && Math.random() < p.superChance * 0.35) {
        this._tap("super");
        return true;
      }
      if (!self.hasSegments(1) || Math.random() > p.signatureChance) {
        return false;
      }
      const f = moves.forward.type;
      const d = moves.down.type;
      if (d === "heal" && self.health < self.data.maxHealth * 0.55 && self.healsLeft > 0 && (dist > 190 || opponent.state === S.DOWN)) {
        this._signature("sig_d", toward);
        return true;
      }
      if (d === "counter" && opponent.state === S.ATTACK && dist < 100) {
        this._signature("sig_d", toward);
        return true;
      }
      if (d === "rising" && !opponent.isOnFloor && dist < 70) {
        this._signature("sig_d", toward);
        return true;
      }
      if (["pillar", "rain", "fan", "boomerang", "trap"].indexOf(d) !== -1 && dist > 120 && Math.random() < 0.55) {
        this._signature("sig_d", toward);
        return true;
      }
      const range = { rush: 190, teleport: 420, pounce: 210, split: 400, slide: 190, spin: 170, grab: 170, charge: 200 };
      if (dist > 60 && dist < (range[f] || 160)) {
        this._signature("sig_f", toward);
        return true;
      }
      return false;
    }

    /** Vai atrás de item bom; foge do BUG. */
    _wantedItem(game, self) {
      if (!game || !game.arena) {
        return null;
      }
      const items = game.arena.items.filter(function (it) {
        return !it.fall && it.type !== "bug" && (it.type !== "cajuina" || self.health < self.data.maxHealth);
      });
      return items.length > 0 ? items[0] : null;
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

    update(delta, self, opponent, game) {
      this._pressed.clear();

      if (!self || !opponent || !self.canControl) {
        this._currentIntent = "idle";
        this._comboQueued = null;
        this._plan = "";
        return;
      }
      if (this.dummy) {
        this._updateDummy(delta, self);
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

      // 0. Apanhando em combo: tenta o TRY/CATCH (uma chance a cada golpe)
      if (self.state === State.HURT) {
        this._plan = "";
        if (self.comboCount !== this._seenCombo) {
          this._seenCombo = self.comboCount;
          if (self.comboCount >= 3 && self.hasSegments(2) && Math.random() < this.profile.breakerChance) {
            this._tap("super");
          }
        }
        return;
      }
      this._seenCombo = 0;

      // 1. Ataque aéreo automático quando estiver pulando próximo ao oponente
      if (self.state === State.JUMP && !self.isOnFloor && dist < 92 && self.velocity.y > -80) {
        if (Math.random() < this.profile.attackAggression) {
          this._tap(Math.random() < 0.65 ? "kick" : "punch");
          return;
        }
      }

      // 2. Follow-up de combo após acertar um golpe cancelável
      if (self.state === State.ATTACK && self.hasHit && !self.isAirAttack) {
        if (this._plan && self.attackId !== this._planAttack) {
          this._planAttack = self.attackId;
          const letter = this._plan[0];
          this._plan = this._plan.slice(1);
          this._tapLetter(letter);
          if (!this._plan && self.hasSegments(1) && Math.random() < this.profile.specialChance) {
            this._comboQueued = self.hasSegments(3) && Math.random() < this.profile.superChance ? "super" : "special";
          }
          return;
        }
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

      this._plan = "";
      if (opponent.state === State.DOWN || opponent.state === State.GETUP) {
        // Rival caído: provoca de longe ou recua para não tomar o contra-ataque
        if (dist > 110 && Math.random() < this.profile.tauntChance) {
          this._tap("taunt");
          return;
        }
        this._currentIntent = dist < 70 ? "retreat" : "idle";
        this._holdTimer = 0.14;
        this._applyIntent(towardAction, awayAction);
        return;
      }
      const item = this._wantedItem(game, self);
      if (item && Math.abs(item.x - self.x) < 230 && dist > 74 && Math.random() < 0.7) {
        this._hold(item.x > self.x ? "right" : "left");
        this._currentIntent = item.x > self.x === dx >= 0 ? "approach" : "retreat";
        this._holdTimer = 0.14;
        return;
      }
      if (this._trySignature(self, opponent, dist, towardAction)) {
        return;
      }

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
          if (Math.random() < this.profile.stringChance) {
            const strings = MK.Moves.get(self.data).strings;
            const seq = strings[Math.floor(Math.random() * strings.length)].seq;
            this._plan = seq.slice(1);
            this._planAttack = -1;
            this._tapLetter(seq[0]);
          } else if (hasSpecial && roll < this.profile.specialChance * 0.45) {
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
