(function (MK) {
  "use strict";

  /**
   * Golpes exclusivos de cada lutador. Para dar golpes a um personagem novo,
   * inclua uma entrada em MOVES com o mesmo id do characterRoster.js; sem
   * entrada, ele usa DEFAULT_MOVES.
   *
   * Letras dos combos: P = soco, K = chute, U = baixo+soco, S = baixo+chute.
   * O último golpe de cada combo é o finalizador (ender) descrito em "end".
   */
  const LETTER_BY_KIND = Object.freeze({
    punch: "P",
    kick: "K",
    uppercut: "U",
    sweep: "S"
  });

  /** Golpes do meio do combo: rápidos, fracos e que mantêm o rival perto. */
  const STEP = Object.freeze({
    P: Object.freeze({
      damageKey: "punchDamage", damageMultiplier: 0.6, startup: 0.055, active: 0.07, recovery: 0.19,
      hitstop: 0.05, shake: 2.5, height: "high", hitstun: 0.4, kbX: 70, kbY: 0, step: 150, family: "punch"
    }),
    K: Object.freeze({
      damageKey: "kickDamage", damageMultiplier: 0.42, startup: 0.08, active: 0.08, recovery: 0.2,
      hitstop: 0.06, shake: 3.5, height: "mid", hitstun: 0.44, kbX: 80, kbY: 0, step: 160, family: "kick"
    }),
    U: Object.freeze({
      damageKey: "punchDamage", damageMultiplier: 0.7, startup: 0.07, active: 0.08, recovery: 0.2,
      hitstop: 0.06, shake: 4, height: "mid", hitstun: 0.44, kbX: 60, kbY: 0, step: 140, family: "punch"
    }),
    S: Object.freeze({
      damageKey: "kickDamage", damageMultiplier: 0.42, startup: 0.08, active: 0.08, recovery: 0.2,
      hitstop: 0.06, shake: 3.5, height: "low", hitstun: 0.44, kbX: 60, kbY: 0, step: 150, family: "kick"
    })
  });
  const STEP_ANIM = Object.freeze({
    P: Object.freeze(["punch", "hook"]),
    K: Object.freeze(["lowkick", "kick"]),
    U: Object.freeze(["uppercut", "uppercut"]),
    S: Object.freeze(["sweep", "sweep"])
  });

  /** Finalizadores de combo: o que acontece com quem leva o último golpe. */
  const ENDERS = Object.freeze({
    launch: Object.freeze({
      startup: 0.08, active: 0.1, recovery: 0.2, hitstop: 0.1, shake: 7, height: "mid", hitstun: 0.6,
      launchY: -455, kbX: 55, damageMultiplier: 0.9, step: 150, family: "ender"
    }),
    wall: Object.freeze({
      startup: 0.1, active: 0.09, recovery: 0.26, hitstop: 0.11, shake: 8, height: "mid", hitstun: 0.6,
      launchY: -190, kbX: 520, wallBounce: true, damageMultiplier: 0.85, step: 190, family: "ender"
    }),
    slam: Object.freeze({
      startup: 0.11, active: 0.09, recovery: 0.28, hitstop: 0.12, shake: 9, height: "overhead", hitstun: 0.6,
      launchY: -60, kbX: 90, groundBounce: true, damageMultiplier: 0.9, step: 170, family: "ender"
    }),
    trip: Object.freeze({
      startup: 0.09, active: 0.1, recovery: 0.24, hitstop: 0.09, shake: 6, height: "low", hitstun: 0.5,
      launchY: -230, kbX: 150, damageMultiplier: 0.85, step: 190, family: "ender"
    }),
    stun: Object.freeze({
      startup: 0.1, active: 0.08, recovery: 0.16, hitstop: 0.12, shake: 6, height: "mid", hitstun: 0.95,
      kbX: 60, kbY: 0, damageMultiplier: 0.8, step: 160, family: "ender"
    }),
    multi: Object.freeze({
      startup: 0.08, active: 0.3, recovery: 0.24, hitstop: 0.045, shake: 4, height: "mid", hitstun: 0.44,
      hits: 3, hitGap: 0.1, damageMultiplier: 0.42, kbX: 90, kbY: 0, step: 140, lastLaunchY: -240, lastKbX: 260, family: "ender"
    })
  });
  const ENDER_ANIM = Object.freeze({
    P: "hook",
    K: "axe",
    U: "uppercut",
    S: "sweep"
  });

  function str(seq, name, end, anim) {
    return Object.freeze({ seq: seq, name: name, end: end, anim: anim || null });
  }

  /** Base comum de cada família de especial; a ficha do lutador só muda o que precisa. */
  const SIG = Object.freeze({
    rush: {
      behavior: "strike", anim: "rush", startup: 0.15, active: 0.36, recovery: 0.24, hits: 3, hitGap: 0.11,
      damageMultiplier: 0.34, hitstop: 0.05, shake: 4, height: "mid", hitstun: 0.42, kbX: 250, kbY: 0,
      lastKbX: 480, lastLaunchY: -200, wallBounce: true, motionX: 330, reach: 50
    },
    rising: {
      behavior: "strike", anim: "rising", startup: 0.07, active: 0.34, recovery: 0.2, hits: 3, hitGap: 0.09,
      damageMultiplier: 0.36, hitstop: 0.05, shake: 5, height: "mid", hitstun: 0.44, kbX: 60, kbY: -330,
      lastKbX: 120, lastLaunchY: -330, motionX: 80, motionY: -470, reach: 44, boxH: 84, boxY: -66, invuln: 0.16, air: true
    },
    teleport: {
      behavior: "teleport", anim: "teleport", startup: 0.27, active: 0.1, recovery: 0.26,
      damageMultiplier: 0.8, hitstop: 0.09, shake: 6, height: "mid", hitstun: 0.5, launchY: -300, kbX: 120, invuln: 0.24
    },
    counter: {
      behavior: "counter", anim: "counter", startup: 0.04, active: 0.52, recovery: 0.26,
      damageMultiplier: 0.95, hitstop: 0.12, shake: 8, height: "mid", hitstun: 0.6, launchY: -340, kbX: 260
    },
    pounce: {
      behavior: "strike", anim: "pounce", startup: 0.12, active: 0.5, recovery: 0.16, damageMultiplier: 0.9,
      hitstop: 0.09, shake: 6, height: "overhead", hitstun: 0.5, launchY: -200, kbX: 200, groundBounce: true,
      motionX: 350, motionY: -330, reach: 48, boxH: 58, boxY: -22, air: true
    },
    fan: {
      behavior: "projectile", projectile: "fan", anim: "special", startup: 0.16, active: 0.1, recovery: 0.32,
      damageMultiplier: 0.42, hitstop: 0.06, shake: 4, height: "mid", hitstun: 0.42, launchY: -190, kbX: 130
    },
    split: {
      behavior: "projectile", projectile: "split", anim: "special", startup: 0.15, active: 0.1, recovery: 0.3,
      damageMultiplier: 0.65, hitstop: 0.06, shake: 4, height: "mid", hitstun: 0.44, kbX: 150, kbY: -120
    },
    pillar: {
      behavior: "projectile", projectile: "pillar", anim: "stomp", startup: 0.2, active: 0.1, recovery: 0.32,
      damageMultiplier: 0.85, hitstop: 0.09, shake: 7, height: "mid", hitstun: 0.6, launchY: -430, kbX: 30
    },
    slide: {
      behavior: "strike", anim: "slide", startup: 0.09, active: 0.32, recovery: 0.2, damageMultiplier: 0.75,
      hitstop: 0.08, shake: 5, height: "low", hitstun: 0.5, launchY: -240, kbX: 140, motionX: 410,
      reach: 56, boxH: 26, boxY: 22, lowBody: true
    },
    trap: {
      behavior: "projectile", projectile: "trap", anim: "plant", startup: 0.16, active: 0.08, recovery: 0.18,
      damageMultiplier: 0.3, hitstop: 0.12, shake: 4, height: "mid", hitstun: 0.3, stun: 1.15, kbX: 0, kbY: 0
    },
    spin: {
      behavior: "strike", anim: "spinkick", startup: 0.12, active: 0.48, recovery: 0.2, hits: 4, hitGap: 0.11,
      damageMultiplier: 0.28, hitstop: 0.045, shake: 4, height: "mid", hitstun: 0.42, kbX: 215, kbY: -70,
      lastKbX: 300, lastLaunchY: -260, motionX: 235, motionY: -150, floatGravity: 0.35, reach: 52, boxH: 46, boxY: -26, air: true
    },
    boomerang: {
      behavior: "projectile", projectile: "boomerang", anim: "throwarc", startup: 0.14, active: 0.1, recovery: 0.24,
      damageMultiplier: 0.5, hitstop: 0.06, shake: 4, height: "mid", hitstun: 0.44, kbX: 110, kbY: -110
    },
    grab: {
      behavior: "strike", anim: "grabrun", startup: 0.18, active: 0.3, recovery: 0.34, damageMultiplier: 0.95,
      hitstop: 0.12, shake: 9, height: "throw", hitstun: 0.7, launchY: -300, kbX: -210, groundBounce: true,
      motionX: 330, reach: 34, unblockable: true
    },
    rain: {
      behavior: "projectile", projectile: "rain", anim: "raise", startup: 0.18, active: 0.1, recovery: 0.36,
      damageMultiplier: 0.6, hitstop: 0.06, shake: 5, height: "overhead", hitstun: 0.44, kbX: 60, kbY: -150
    },
    charge: {
      behavior: "strike", anim: "charge", startup: 0.16, active: 0.36, recovery: 0.28, damageMultiplier: 0.9,
      hitstop: 0.12, shake: 9, height: "mid", hitstun: 0.6, launchY: -210, kbX: 520, wallBounce: true,
      motionX: 320, reach: 40, boxH: 60, boxY: -34, armor: 1
    },
    heal: {
      behavior: "heal", anim: "eat", startup: 0.5, active: 0.06, recovery: 0.2, heal: 14, damageMultiplier: 0,
      hitstop: 0, shake: 0, height: "mid", hitstun: 0
    }
  });

  /** Supers gastam a barra cheia. */
  const SUPER = Object.freeze({
    barrage: {
      behavior: "strike", anim: "barrage", startup: 0.08, active: 0.86, recovery: 0.36, hits: 9, hitGap: 0.085,
      damage: 5, hitstop: 0.035, shake: 5, height: "mid", hitstun: 0.5, kbX: 120, kbY: 0, motionX: 170,
      lastKbX: 540, lastLaunchY: -300, wallBounce: true, reach: 74, boxH: 70, boxY: -44, invuln: 0.14, superMove: true
    },
    beam: {
      behavior: "strike", anim: "beam", startup: 0.12, active: 0.8, recovery: 0.4, hits: 8, hitGap: 0.095,
      damage: 5, hitstop: 0.03, shake: 5, height: "mid", hitstun: 0.5, kbX: 60, kbY: 0,
      lastKbX: 420, lastLaunchY: -300, reach: 620, boxH: 44, boxY: -36, invuln: 0.14, superMove: true, beam: true
    },
    cross: {
      behavior: "cross", anim: "cross", startup: 0.08, active: 1.5, recovery: 0.34, hits: 6, hitGap: 0.12,
      damage: 7, hitstop: 0.05, shake: 6, height: "mid", hitstun: 0.55, kbX: 0, kbY: -40, motionX: 860,
      lastKbX: 340, lastLaunchY: -360, invuln: 1.6, superMove: true
    },
    giant: {
      behavior: "projectile", projectile: "giant", anim: "special", startup: 0.14, active: 0.12, recovery: 0.44,
      damage: 6, hitstop: 0.04, shake: 6, height: "mid", hitstun: 0.5, kbX: 175, kbY: 0,
      lastKbX: 420, lastLaunchY: -320, invuln: 0.2, superMove: true
    },
    quake: {
      behavior: "projectile", projectile: "quake", anim: "stomp", startup: 0.16, active: 0.1, recovery: 0.6,
      damage: 7, hitstop: 0.07, shake: 9, height: "mid", hitstun: 0.6, launchY: -240, kbX: 430, invuln: 0.22, superMove: true
    },
    meteor: {
      behavior: "projectile", projectile: "meteor", anim: "raise", startup: 0.18, active: 0.1, recovery: 0.6,
      damage: 32, hitstop: 0.16, shake: 14, height: "mid", hitstun: 0.8, launchY: -380, kbX: 150, groundBounce: true,
      invuln: 0.22, superMove: true
    }
  });

  function move(type, name, tip, over) {
    return Object.freeze(
      Object.assign({}, SIG[type] || SUPER[type], over || {}, { type: type, name: name, tip: tip })
    );
  }

  const MOVES = Object.freeze({
    sarris: {
      strings: [
        str("PPK", "HELLO WORLD", "wall"),
        str("PKU", "STACK OVERFLOW", "launch"),
        str("KKPPK", "COMMIT E PUSH", "slam")
      ],
      forward: move("rush", "COMMIT DIRETO", "Avança com 3 socos e joga na parede"),
      down: move("rising", "ESCALADA", "Gancho que sobe e tira o rival do chão"),
      super: move("barrage", "DEPLOY EM PRODUÇÃO", "Rajada de 9 golpes"),
      finisher: "delete",
      intro: ["Compilou de primeira?", "Hoje tem deploy!"],
      taunts: ["Na minha máquina funciona!", "Cadê o teste?", "Pode dar push!"]
    },
    sabrina: {
      strings: [
        str("PKK", "SELECT TUDO", "multi", "spinkick"),
        str("PPU", "DROP TABLE", "launch"),
        str("KPKP", "INNER JOIN", "wall")
      ],
      forward: move("teleport", "ALT + TAB", "Some e reaparece atrás do rival"),
      down: move("counter", "FIREWALL", "Devolve o golpe e reflete energia"),
      super: move("beam", "INJEÇÃO DE SQL", "Raio que atravessa a tela"),
      finisher: "bsod",
      intro: ["Sua consulta falhou.", "Backup em dia?"],
      taunts: ["WHERE você tava?", "Zero linhas afetadas.", "Atualiza a página!"]
    },
    isac: {
      strings: [
        str("KPK", "GIT CLONE", "wall"),
        str("KKU", "SALTO DA RAPOSA", "launch"),
        str("PPKPK", "HOTFIX DE SEXTA", "multi", "spinkick")
      ],
      forward: move("pounce", "BOTE DA RAPOSA", "Pula em cima; só dá pra defender em pé"),
      down: move("fan", "TRÊS CAUDAS", "Solta três energias em leque"),
      super: move("cross", "RAPOSA EM CHAMAS", "Cruza o rival seis vezes"),
      finisher: "delete",
      intro: ["Abrindo mais uma aba...", "Segura essa branch!"],
      taunts: ["Rápido demais pra você!", "Perdeu o rastro?", "Mais uma aba!"]
    },
    jamily: {
      strings: [
        str("PKP", "IF / ELSE", "stun"),
        str("PPS", "RAIZ QUADRADA", "trip"),
        str("KKPU", "TRONCO E FOLHAS", "launch")
      ],
      forward: move("split", "FORK", "A energia se divide em duas"),
      down: move("pillar", "RAIZ DO SISTEMA", "Raízes sobem embaixo do rival"),
      super: move("quake", "FORÇA BRUTA", "Raízes varrem o chão inteiro"),
      finisher: "orbit",
      intro: ["Cresceu, apareceu.", "Vou podar esse código!"],
      taunts: ["Plantou, colheu!", "Tá verde ainda!", "Respira e tenta de novo."]
    },
    izaque: {
      strings: [
        str("PPPPK", "LOOP WHILE", "wall"),
        str("KKK", "DO / WHILE", "multi", "spinkick"),
        str("PKU", "BREAK;", "launch")
      ],
      forward: move("slide", "SCROLL INFINITO", "Desliza no chão; defenda abaixado"),
      down: move("trap", "BREAKPOINT", "Armadilha que trava quem pisa"),
      super: move("beam", "LOOP INFINITO", "Raio que não para de bater"),
      finisher: "bsod",
      intro: ["i = 0;", "Já li a documentação."],
      taunts: ["Faltou ponto e vírgula!", "Erro na linha 42.", "RTFM!"]
    },
    yasmim: {
      strings: [
        str("KKS", "SALTO DE LINHA", "trip"),
        str("PPK", "RECURSÃO", "multi", "spinkick"),
        str("PKKU", "BRASA VIVA", "launch")
      ],
      forward: move("spin", "CHUTE RECURSIVO", "Gira no ar acertando 4 vezes"),
      down: move("boomerang", "CALLBACK", "Vai, volta e acerta de novo"),
      super: move("barrage", "SOBRECARGA RUBRA", "Rajada de 9 golpes"),
      finisher: "orbit",
      intro: ["Esquentou, hein?", "Pode vir!"],
      taunts: ["Chama a próxima!", "Tá frio aí?", "De novo, de novo!"]
    },
    pedrolucas: {
      strings: [
        str("PPS", "TOMBO NO TERMINAL", "trip"),
        str("KPU", "RAIZ FORTE", "launch"),
        str("PKPK", "MANDIOCA FRITA", "slam")
      ],
      forward: move("grab", "ARROCHO", "Corre e agarra; não dá pra defender"),
      down: move("rain", "CHUVA DE MACAXERA", "Três macaxeras caem do céu"),
      super: move("meteor", "MACAXERA SUPREMA", "Uma macaxera gigante cai no rival"),
      finisher: "bus",
      intro: ["Bora, que o ônibus passa!", "Pull request aberto!"],
      taunts: ["Aprovado sem revisão!", "Tá cru ainda!", "Vai de macaxera?"]
    },
    james: {
      strings: [
        str("PPU", "PRATO DO DIA", "launch"),
        str("KKP", "BANDEJÃO", "stun"),
        str("PKKP", "MOLHO ESPECIAL", "slam")
      ],
      forward: move("charge", "FURA-FILA", "Trombada que aguenta um golpe"),
      down: move("heal", "MARMITA", "Recupera vida (2 vezes por round)"),
      super: move("giant", "RODÍZIO COMPLETO", "Uma salada flamejante gigante"),
      finisher: "bus",
      intro: ["Tá servido?", "Hora do almoço!"],
      taunts: ["Quer repetir?", "Faltou tempero!", "Próximo da fila!"]
    }
  });

  const DEFAULT_MOVES = {
    strings: [
      str("PPK", "TRÊS TEMPOS", "wall"),
      str("PKU", "SOBE E DESCE", "launch"),
      str("KKP", "SEQUÊNCIA", "stun")
    ],
    forward: move("rush", "INVESTIDA", "Avança com 3 socos"),
    down: move("rising", "ASCENSÃO", "Gancho que sobe"),
    super: move("barrage", "SUPER RAJADA", "Rajada de 9 golpes"),
    finisher: "delete",
    intro: ["Bora!"],
    taunts: ["É só isso?"]
  };

  /** O chefão mistura golpes de vários lutadores. */
  const BOSS_MOVES = {
    strings: [
      str("PPK", "NULL POINTER", "wall"),
      str("PKU", "MEMORY LEAK", "launch"),
      str("KKPPK", "RACE CONDITION", "multi", "spinkick")
    ],
    forward: move("teleport", "BUG INTERMITENTE", "Some e reaparece atrás"),
    down: move("pillar", "SEGMENTATION FAULT", "Erro que sobe do chão"),
    super: move("cross", "KERNEL PANIC", "Cruza o rival seis vezes"),
    finisher: "bsod",
    intro: ["ERRO: herói não encontrado."],
    taunts: ["Não reproduzível.", "É uma feature.", "Fechado: não corrige."]
  };

  function get(data) {
    if (data && data.isBoss) {
      return BOSS_MOVES;
    }
    return (data && MOVES[data.id]) || DEFAULT_MOVES;
  }

  /**
   * Procura a continuação do combo. Devolve { kind, name, ender } ou null.
   * O kind "st:1:2" quer dizer: combo 1, golpe da posição 2.
   */
  function nextStep(data, chain, letter) {
    const seq = chain + letter;
    if (seq.length < 2) {
      return null;
    }
    const strings = get(data).strings;
    for (let i = 0; i < strings.length; i++) {
      if (strings[i].seq.indexOf(seq) === 0) {
        const ender = strings[i].seq.length === seq.length;
        return {
          kind: "st:" + i + ":" + (seq.length - 1),
          name: ender ? strings[i].name : null,
          ender: ender
        };
      }
    }
    return null;
  }

  function stringDef(kind, data) {
    const parts = kind.split(":");
    const s = get(data).strings[parts[1] | 0];
    if (!s) {
      return null;
    }
    const pos = parts[2] | 0;
    const letter = s.seq[pos];
    if (pos === s.seq.length - 1) {
      return Object.assign({}, ENDERS[s.end], {
        damageKey: STEP[letter].damageKey,
        anim: s.anim || ENDER_ANIM[letter],
        letter: letter,
        name: s.name,
        ender: true
      });
    }
    return Object.assign({}, STEP[letter], { anim: STEP_ANIM[letter][pos % 2], letter: letter });
  }

  /** Dados de um golpe exclusivo pelo kind usado no motor; null se não for exclusivo. */
  function getDef(kind, data) {
    if (typeof kind !== "string") {
      return null;
    }
    if (kind.indexOf("st:") === 0) {
      return stringDef(kind, data);
    }
    const set = get(data);
    let def = null;
    if (kind === "sig_f") {
      def = set.forward;
    } else if (kind === "sig_d") {
      def = set.down;
    } else if (kind === "super") {
      def = set.super;
    }
    if (!def) {
      return null;
    }
    return Object.assign({ damageKey: "specialDamage", family: kind === "super" ? "super" : "sig" }, def);
  }

  const LETTER_LABEL = Object.freeze({ P: "SOCO", K: "CHUTE", U: "↓SOCO", S: "↓CHUTE" });

  function describeSequence(seq) {
    return seq
      .split("")
      .map(function (l) {
        return LETTER_LABEL[l];
      })
      .join(" › ");
  }

  /** Lista de golpes pronta para mostrar na tela. */
  function describe(data, specialName) {
    const set = get(data);
    return {
      strings: set.strings.map(function (s) {
        return { name: s.name, input: describeSequence(s.seq), seq: s.seq };
      }),
      specials: [
        { name: specialName || "ESPECIAL", input: "ESP", tip: "Energia que cruza a tela" },
        { name: set.forward.name, input: "FRENTE + ESP", tip: set.forward.tip },
        { name: set.down.name, input: "BAIXO + ESP", tip: set.down.tip }
      ],
      super: { name: set.super.name, input: "SUPER", tip: set.super.tip }
    };
  }

  MK.Moves = Object.freeze({
    MOVES: MOVES,
    BOSS_MOVES: BOSS_MOVES,
    LETTER_BY_KIND: LETTER_BY_KIND,
    get: get,
    getDef: getDef,
    nextStep: nextStep,
    describe: describe
  });
})((window.MortalKode = window.MortalKode || {}));
