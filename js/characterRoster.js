(function (MK) {
  "use strict";

  const LAYOUT_CONFIG = Object.freeze({
    columns: 4,
    minSlots: 12,
    zoneLabel: "SELEÇÃO DE LUTADORES · TADS ARENA",
  });

  /**
   * Gera a lista de caminhos de frames numerados (01.webp, 02.webp, ...).
   * @param {string} characterId Pasta do personagem em assets/personagens/
   * @param {string} animName Nome da subpasta da animação
   * @param {number} count Quantidade de frames
   * @returns {string[]}
   */
  function buildFrames(characterId, animName, count) {
    const frames = [];
    for (let i = 1; i <= count; i++) {
      const num = String(i).padStart(2, "0");
      frames.push(
        "assets/personagens/" +
          characterId +
          "/" +
          animName +
          "/" +
          num +
          ".webp",
      );
    }
    return frames;
  }

  /**
   * Quadros dos golpes novos (gancho, rasteira, chute baixo, machado, cruzado
   * e provocação). Personagem sem essas pastas usa soco e chute no lugar.
   */
  const MOVE_FRAMES = Object.freeze({
    uppercut: 3,
    hook: 2,
    taunt: 2,
    lowkick: 2,
    axe: 2,
    sweep: 3,
  });

  function buildMoveFrames(characterId) {
    const out = {};
    Object.keys(MOVE_FRAMES).forEach(function (key) {
      out[key] = buildFrames(characterId, key, MOVE_FRAMES[key]);
    });
    return out;
  }

  /**
   * Personagens principais já com sprites reais em assets/personagens/.
   */
  const BASE_CHARACTERS = [
    {
      id: "sarris",
      code: "01",
      name: "Sarrís",
      portrait: "assets/personagens/sarris/portrait.webp",
      preview: "assets/personagens/sarris/preview.webp",
      description:
        "Lutador equilibrado com golpes rápidos e forte pressão de curta distância.",
      color: "#e74c3c",
      accentColor: "#ff7675",
      specialName: "Golpe Sarrís",
      stats: {
        maxHealth: 100,
        walkSpeed: 230.0,
        jumpForce: 520.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("sarris", "idle", 5),
        walk: buildFrames("sarris", "walk", 6),
        jump: buildFrames("sarris", "jump", 5),
        crouch: buildFrames("sarris", "crouch", 5),
        punch: buildFrames("sarris", "punch", 6),
        kick: buildFrames("sarris", "kick", 5),
        special: buildFrames("sarris", "special", 5),
        block: buildFrames("sarris", "block", 4),
        hurt: buildFrames("sarris", "hurt", 5),
        victory: buildFrames("sarris", "victory", 5),
        defeat: buildFrames("sarris", "defeat", 5),
        projectile: buildFrames("sarris", "projectile", 1),
        ...buildMoveFrames("sarris"),
      },
      skinName: "Original",
      skins: [
        {
          id: "mascarado",
          name: "Mascarado",
          portrait: "assets/personagens/sarris/skins/mascarado/portrait.webp",
          preview: "assets/personagens/sarris/skins/mascarado/preview.webp",
          description:
            "Máscara vermelha, mochila e uma rajada azul.",
          color: "#d3202f",
          accentColor: "#ff7a7a",
          specialName: "Rajada Azul",
          animations: {
            idle: buildFrames("sarris/skins/mascarado", "idle", 5),
            walk: buildFrames("sarris/skins/mascarado", "walk", 6),
            jump: buildFrames("sarris/skins/mascarado", "jump", 5),
            crouch: buildFrames("sarris/skins/mascarado", "crouch", 5),
            punch: buildFrames("sarris/skins/mascarado", "punch", 6),
            kick: buildFrames("sarris/skins/mascarado", "kick", 5),
            special: buildFrames("sarris/skins/mascarado", "special", 5),
            block: buildFrames("sarris/skins/mascarado", "block", 4),
            hurt: buildFrames("sarris/skins/mascarado", "hurt", 5),
            victory: buildFrames("sarris/skins/mascarado", "victory", 5),
            defeat: buildFrames("sarris/skins/mascarado", "defeat", 5),
            projectile: buildFrames("sarris/skins/mascarado", "projectile", 1),
            ...buildMoveFrames("sarris/skins/mascarado"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "sabrina",
      code: "02",
      name: "Sabrina",
      portrait: "assets/personagens/sabrina/portrait.webp",
      preview: "assets/personagens/sabrina/preview.webp",
      description:
        "De óculos e moletom rosa, dispara flechas sombrias.",
      color: "#e0327a",
      accentColor: "#ff8ac0",
      specialName: "Flecha Sombria",
      stats: {
        maxHealth: 100,
        walkSpeed: 240.0,
        jumpForce: 530.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("sabrina", "idle", 4),
        walk: buildFrames("sabrina", "walk", 6),
        jump: buildFrames("sabrina", "jump", 5),
        crouch: buildFrames("sabrina", "crouch", 5),
        punch: buildFrames("sabrina", "punch", 6),
        kick: buildFrames("sabrina", "kick", 5),
        special: buildFrames("sabrina", "special", 4),
        block: buildFrames("sabrina", "block", 4),
        hurt: buildFrames("sabrina", "hurt", 5),
        victory: buildFrames("sabrina", "victory", 5),
        defeat: buildFrames("sabrina", "defeat", 5),
        projectile: buildFrames("sabrina", "projectile", 2),
        ...buildMoveFrames("sabrina"),
      },
      skinName: "Original",
      skins: [
        {
          id: "sombria",
          name: "Sombria",
          portrait: "assets/personagens/sabrina/skins/sombria/portrait.webp",
          preview: "assets/personagens/sabrina/skins/sombria/preview.webp",
          description:
            "Ágil e precisa, combina mobilidade aérea com ataques sombrios velozes.",
          color: "#9b59b6",
          accentColor: "#d291ff",
          specialName: "Golpe Sombrio",
          animations: {
            idle: buildFrames("sabrina/skins/sombria", "idle", 4),
            walk: buildFrames("sabrina/skins/sombria", "walk", 6),
            jump: buildFrames("sabrina/skins/sombria", "jump", 5),
            crouch: buildFrames("sabrina/skins/sombria", "crouch", 5),
            punch: buildFrames("sabrina/skins/sombria", "punch", 6),
            kick: buildFrames("sabrina/skins/sombria", "kick", 5),
            special: buildFrames("sabrina/skins/sombria", "special", 4),
            block: buildFrames("sabrina/skins/sombria", "block", 4),
            hurt: buildFrames("sabrina/skins/sombria", "hurt", 5),
            victory: buildFrames("sabrina/skins/sombria", "victory", 5),
            defeat: buildFrames("sabrina/skins/sombria", "defeat", 5),
            projectile: buildFrames("sabrina/skins/sombria", "projectile", 2),
            ...buildMoveFrames("sabrina/skins/sombria"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "isac",
      code: "03",
      name: "Isac",
      portrait: "assets/personagens/isac/portrait.webp",
      preview: "assets/personagens/isac/preview.webp",
      description:
        "Estrategista ágil de estilo imprevisível, combina golpes rápidos com rajadas de energia azul-ciano.",
      color: "#00a8cc",
      accentColor: "#67e8f9",
      specialName: "Golpe da Raposa",
      stats: {
        maxHealth: 100,
        walkSpeed: 240.0,
        jumpForce: 530.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("isac", "idle", 4),
        walk: buildFrames("isac", "walk", 6),
        jump: buildFrames("isac", "jump", 5),
        crouch: buildFrames("isac", "crouch", 5),
        punch: buildFrames("isac", "punch", 6),
        kick: buildFrames("isac", "kick", 5),
        special: buildFrames("isac", "special", 4),
        block: buildFrames("isac", "block", 4),
        hurt: buildFrames("isac", "hurt", 5),
        victory: buildFrames("isac", "victory", 5),
        defeat: buildFrames("isac", "defeat", 5),
        projectile: buildFrames("isac", "projectile", 2),
        ...buildMoveFrames("isac"),
      },
      skinName: "Original",
      skins: [
        {
          id: "fantasma",
          name: "Fantasma",
          portrait: "assets/personagens/isac/skins/fantasma/portrait.webp",
          preview: "assets/personagens/isac/skins/fantasma/preview.webp",
          description:
            "Ninja felino de fogo azul, com gatinhos fantasma.",
          color: "#2fb4cc",
          accentColor: "#9af2ff",
          specialName: "Sopro Fantasma",
          animations: {
            idle: buildFrames("isac/skins/fantasma", "idle", 4),
            walk: buildFrames("isac/skins/fantasma", "walk", 6),
            jump: buildFrames("isac/skins/fantasma", "jump", 5),
            crouch: buildFrames("isac/skins/fantasma", "crouch", 5),
            punch: buildFrames("isac/skins/fantasma", "punch", 6),
            kick: buildFrames("isac/skins/fantasma", "kick", 5),
            special: buildFrames("isac/skins/fantasma", "special", 4),
            block: buildFrames("isac/skins/fantasma", "block", 4),
            hurt: buildFrames("isac/skins/fantasma", "hurt", 5),
            victory: buildFrames("isac/skins/fantasma", "victory", 5),
            defeat: buildFrames("isac/skins/fantasma", "defeat", 5),
            projectile: buildFrames("isac/skins/fantasma", "projectile", 2),
            ...buildMoveFrames("isac/skins/fantasma"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "jamily",
      code: "04",
      name: "Jamily",
      portrait: "assets/personagens/jamily/portrait.webp",
      preview: "assets/personagens/jamily/preview.webp",
      description:
        "Veloz e certeira, mistura chutes altos com rajadas de energia verde.",
      color: "#6b8e23",
      accentColor: "#b5e550",
      specialName: "Rajada Verde",
      stats: {
        maxHealth: 100,
        walkSpeed: 240.0,
        jumpForce: 530.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("jamily", "idle", 4),
        walk: buildFrames("jamily", "walk", 6),
        jump: buildFrames("jamily", "jump", 5),
        crouch: buildFrames("jamily", "crouch", 5),
        punch: buildFrames("jamily", "punch", 6),
        kick: buildFrames("jamily", "kick", 5),
        special: buildFrames("jamily", "special", 4),
        block: buildFrames("jamily", "block", 4),
        hurt: buildFrames("jamily", "hurt", 5),
        victory: buildFrames("jamily", "victory", 5),
        defeat: buildFrames("jamily", "defeat", 5),
        projectile: buildFrames("jamily", "projectile", 2),
        ...buildMoveFrames("jamily"),
      },
      skinName: "Original",
      skins: [
        {
          id: "beatriz",
          name: "Escarlate",
          portrait: "assets/personagens/jamily/skins/beatriz/portrait.webp",
          preview: "assets/personagens/jamily/skins/beatriz/preview.webp",
          description: "Mascarada e veloz, luta com energia escarlate.",
          color: "#a3182b",
          accentColor: "#ff5a63",
          specialName: "Rajada Escarlate",
          animations: {
            idle: buildFrames("jamily/skins/beatriz", "idle", 4),
            walk: buildFrames("jamily/skins/beatriz", "walk", 6),
            jump: buildFrames("jamily/skins/beatriz", "jump", 5),
            crouch: buildFrames("jamily/skins/beatriz", "crouch", 5),
            punch: buildFrames("jamily/skins/beatriz", "punch", 6),
            kick: buildFrames("jamily/skins/beatriz", "kick", 5),
            special: buildFrames("jamily/skins/beatriz", "special", 4),
            block: buildFrames("jamily/skins/beatriz", "block", 4),
            hurt: buildFrames("jamily/skins/beatriz", "hurt", 5),
            victory: buildFrames("jamily/skins/beatriz", "victory", 5),
            defeat: buildFrames("jamily/skins/beatriz", "defeat", 5),
            projectile: buildFrames("jamily/skins/beatriz", "projectile", 2),
            ...buildMoveFrames("jamily/skins/beatriz"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "izaque",
      code: "05",
      name: "Izaque",
      portrait: "assets/personagens/izaque/portrait.webp",
      preview: "assets/personagens/izaque/preview.webp",
      description:
        "Calmo e técnico, segura a guarda e responde com energia azul.",
      color: "#2e86de",
      accentColor: "#74b9ff",
      specialName: "Loop Nerd",
      stats: {
        maxHealth: 100,
        walkSpeed: 230.0,
        jumpForce: 520.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("izaque", "idle", 4),
        walk: buildFrames("izaque", "walk", 6),
        jump: buildFrames("izaque", "jump", 5),
        crouch: buildFrames("izaque", "crouch", 5),
        punch: buildFrames("izaque", "punch", 6),
        kick: buildFrames("izaque", "kick", 5),
        special: buildFrames("izaque", "special", 4),
        block: buildFrames("izaque", "block", 4),
        hurt: buildFrames("izaque", "hurt", 5),
        victory: buildFrames("izaque", "victory", 5),
        defeat: buildFrames("izaque", "defeat", 5),
        projectile: buildFrames("izaque", "projectile", 2),
        ...buildMoveFrames("izaque"),
      },
      skinName: "Original",
      skins: [
        {
          id: "kitsune",
          name: "Kitsune",
          portrait: "assets/personagens/izaque/skins/kitsune/portrait.webp",
          preview: "assets/personagens/izaque/skins/kitsune/preview.webp",
          description:
            "Moletom, katana e máscara de raposa.",
          color: "#b08a3e",
          accentColor: "#ffd28a",
          specialName: "Fogo da Raposa",
          animations: {
            idle: buildFrames("izaque/skins/kitsune", "idle", 4),
            walk: buildFrames("izaque/skins/kitsune", "walk", 6),
            jump: buildFrames("izaque/skins/kitsune", "jump", 5),
            crouch: buildFrames("izaque/skins/kitsune", "crouch", 5),
            punch: buildFrames("izaque/skins/kitsune", "punch", 6),
            kick: buildFrames("izaque/skins/kitsune", "kick", 5),
            special: buildFrames("izaque/skins/kitsune", "special", 4),
            block: buildFrames("izaque/skins/kitsune", "block", 4),
            hurt: buildFrames("izaque/skins/kitsune", "hurt", 5),
            victory: buildFrames("izaque/skins/kitsune", "victory", 5),
            defeat: buildFrames("izaque/skins/kitsune", "defeat", 5),
            projectile: buildFrames("izaque/skins/kitsune", "projectile", 2),
            ...buildMoveFrames("izaque/skins/kitsune"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "yasmim",
      code: "06",
      name: "Yasmim",
      portrait: "assets/personagens/yasmim/portrait.webp",
      preview: "assets/personagens/yasmim/preview.webp",
      description:
        "De jeans e tênis, dispara rajadas de energia vermelha.",
      color: "#c8642d",
      accentColor: "#ffa366",
      specialName: "Rajada Rubra",
      stats: {
        maxHealth: 100,
        walkSpeed: 235.0,
        jumpForce: 525.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("yasmim", "idle", 4),
        walk: buildFrames("yasmim", "walk", 6),
        jump: buildFrames("yasmim", "jump", 5),
        crouch: buildFrames("yasmim", "crouch", 5),
        punch: buildFrames("yasmim", "punch", 6),
        kick: buildFrames("yasmim", "kick", 5),
        special: buildFrames("yasmim", "special", 4),
        block: buildFrames("yasmim", "block", 4),
        hurt: buildFrames("yasmim", "hurt", 5),
        victory: buildFrames("yasmim", "victory", 5),
        defeat: buildFrames("yasmim", "defeat", 5),
        projectile: buildFrames("yasmim", "projectile", 2),
        ...buildMoveFrames("yasmim"),
      },
      skinName: "Original",
      skins: [
        {
          id: "karate",
          name: "Karatê",
          portrait: "assets/personagens/yasmim/skins/karate/portrait.webp",
          preview: "assets/personagens/yasmim/skins/karate/preview.webp",
          description:
            "Faixa preta de óculos, une chutes precisos a rajadas de energia vermelha.",
          color: "#c0392b",
          accentColor: "#ff6b5e",
          specialName: "Rajada Rubra",
          animations: {
            idle: buildFrames("yasmim/skins/karate", "idle", 4),
            walk: buildFrames("yasmim/skins/karate", "walk", 6),
            jump: buildFrames("yasmim/skins/karate", "jump", 5),
            crouch: buildFrames("yasmim/skins/karate", "crouch", 5),
            punch: buildFrames("yasmim/skins/karate", "punch", 6),
            kick: buildFrames("yasmim/skins/karate", "kick", 5),
            special: buildFrames("yasmim/skins/karate", "special", 4),
            block: buildFrames("yasmim/skins/karate", "block", 4),
            hurt: buildFrames("yasmim/skins/karate", "hurt", 5),
            victory: buildFrames("yasmim/skins/karate", "victory", 5),
            defeat: buildFrames("yasmim/skins/karate", "defeat", 5),
            projectile: buildFrames("yasmim/skins/karate", "projectile", 2),
            ...buildMoveFrames("yasmim/skins/karate"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "pedrolucas",
      code: "07",
      name: "Pedro Lucas",
      portrait: "assets/personagens/pedro_lucas/portrait.webp",
      preview: "assets/personagens/pedro_lucas/preview.webp",
      description:
        "De suéter e crachá, manda a Macaxera em chamas.",
      color: "#5f7c8a",
      accentColor: "#b8d4e3",
      specialName: "Macaxera",
      stats: {
        maxHealth: 100,
        walkSpeed: 235.0,
        jumpForce: 525.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("pedro_lucas", "idle", 4),
        walk: buildFrames("pedro_lucas", "walk", 6),
        jump: buildFrames("pedro_lucas", "jump", 5),
        crouch: buildFrames("pedro_lucas", "crouch", 5),
        punch: buildFrames("pedro_lucas", "punch", 6),
        kick: buildFrames("pedro_lucas", "kick", 5),
        special: buildFrames("pedro_lucas", "special", 4),
        block: buildFrames("pedro_lucas", "block", 4),
        hurt: buildFrames("pedro_lucas", "hurt", 5),
        victory: buildFrames("pedro_lucas", "victory", 5),
        defeat: buildFrames("pedro_lucas", "defeat", 5),
        projectile: buildFrames("pedro_lucas", "projectile", 2),
        ...buildMoveFrames("pedro_lucas"),
      },
      skinName: "Original",
      skins: [
        {
          id: "kimono",
          name: "Kimono",
          portrait: "assets/personagens/pedro_lucas/skins/kimono/portrait.webp",
          preview: "assets/personagens/pedro_lucas/skins/kimono/preview.webp",
          description:
            "Lutador de kimono laranja e óculos escuros, combina pressão ofensiva com a rajada flamejante Macaxera.",
          color: "#e67e22",
          accentColor: "#ffb142",
          specialName: "Macaxera",
          animations: {
            idle: buildFrames("pedro_lucas/skins/kimono", "idle", 4),
            walk: buildFrames("pedro_lucas/skins/kimono", "walk", 6),
            jump: buildFrames("pedro_lucas/skins/kimono", "jump", 5),
            crouch: buildFrames("pedro_lucas/skins/kimono", "crouch", 5),
            punch: buildFrames("pedro_lucas/skins/kimono", "punch", 6),
            kick: buildFrames("pedro_lucas/skins/kimono", "kick", 5),
            special: buildFrames("pedro_lucas/skins/kimono", "special", 4),
            block: buildFrames("pedro_lucas/skins/kimono", "block", 4),
            hurt: buildFrames("pedro_lucas/skins/kimono", "hurt", 5),
            victory: buildFrames("pedro_lucas/skins/kimono", "victory", 5),
            defeat: buildFrames("pedro_lucas/skins/kimono", "defeat", 5),
            projectile: buildFrames("pedro_lucas/skins/kimono", "projectile", 2),
            ...buildMoveFrames("pedro_lucas/skins/kimono"),
          },
        },
        {
          id: "macaxera",
          name: "Macaxera",
          portrait: "assets/personagens/pedro_lucas/skins/macaxera/portrait.webp",
          preview: "assets/personagens/pedro_lucas/skins/macaxera/preview.webp",
          description:
            "Peixe, frango ou lenda? Fuma e cospe fogo.",
          color: "#d9705a",
          accentColor: "#ffb39e",
          specialName: "Macaxera",
          animations: {
            idle: buildFrames("pedro_lucas/skins/macaxera", "idle", 4),
            walk: buildFrames("pedro_lucas/skins/macaxera", "walk", 6),
            jump: buildFrames("pedro_lucas/skins/macaxera", "jump", 5),
            crouch: buildFrames("pedro_lucas/skins/macaxera", "crouch", 5),
            punch: buildFrames("pedro_lucas/skins/macaxera", "punch", 6),
            kick: buildFrames("pedro_lucas/skins/macaxera", "kick", 5),
            special: buildFrames("pedro_lucas/skins/macaxera", "special", 4),
            block: buildFrames("pedro_lucas/skins/macaxera", "block", 4),
            hurt: buildFrames("pedro_lucas/skins/macaxera", "hurt", 5),
            victory: buildFrames("pedro_lucas/skins/macaxera", "victory", 5),
            defeat: buildFrames("pedro_lucas/skins/macaxera", "defeat", 5),
            projectile: buildFrames("pedro_lucas/skins/macaxera", "projectile", 2),
            ...buildMoveFrames("pedro_lucas/skins/macaxera"),
          },
        },
      ],
      playable: true,
    },
    {
      id: "james",
      code: "08",
      name: "James",
      portrait: "assets/personagens/james/portrait.webp",
      preview: "assets/personagens/james/preview.webp",
      description:
        "De bermuda e chinelo, arremessa uma salada em chamas.",
      color: "#e8622a",
      accentColor: "#ffb347",
      specialName: "Salada Flamejante",
      stats: {
        maxHealth: 100,
        walkSpeed: 235.0,
        jumpForce: 525.0,
        punchDamage: 8,
        kickDamage: 12,
        specialDamage: 20,
      },
      animations: {
        idle: buildFrames("james", "idle", 4),
        walk: buildFrames("james", "walk", 6),
        jump: buildFrames("james", "jump", 5),
        crouch: buildFrames("james", "crouch", 5),
        punch: buildFrames("james", "punch", 6),
        kick: buildFrames("james", "kick", 5),
        special: buildFrames("james", "special", 4),
        block: buildFrames("james", "block", 4),
        hurt: buildFrames("james", "hurt", 5),
        victory: buildFrames("james", "victory", 5),
        defeat: buildFrames("james", "defeat", 5),
        projectile: buildFrames("james", "projectile", 2),
        ...buildMoveFrames("james"),
      },
      skinName: "Original",
      skins: [
        {
          id: "dourado",
          name: "Dourado",
          portrait: "assets/personagens/james/skins/dourado/portrait.webp",
          preview: "assets/personagens/james/skins/dourado/preview.webp",
          description:
            "Calmo de polo branca, guarda a energia dourada para o golpe certo.",
          color: "#e0a020",
          accentColor: "#ffd166",
          specialName: "Golpe Dourado",
          animations: {
            idle: buildFrames("james/skins/dourado", "idle", 4),
            walk: buildFrames("james/skins/dourado", "walk", 6),
            jump: buildFrames("james/skins/dourado", "jump", 5),
            crouch: buildFrames("james/skins/dourado", "crouch", 5),
            punch: buildFrames("james/skins/dourado", "punch", 6),
            kick: buildFrames("james/skins/dourado", "kick", 5),
            special: buildFrames("james/skins/dourado", "special", 4),
            block: buildFrames("james/skins/dourado", "block", 4),
            hurt: buildFrames("james/skins/dourado", "hurt", 5),
            victory: buildFrames("james/skins/dourado", "victory", 5),
            defeat: buildFrames("james/skins/dourado", "defeat", 5),
            projectile: buildFrames("james/skins/dourado", "projectile", 2),
            ...buildMoveFrames("james/skins/dourado"),
          },
        },
      ],
      playable: true,
    },
  ];

  /**
   * Adicione novos personagens aqui seguindo o guia em assets/personagens/README.md.
   * Eles preencherão automaticamente os próximos slots reservados na grade.
   */
  const ADDITIONAL_CHARACTERS = [
    // Exemplo:
    // {
    //   id: "personagem_03",
    //   code: "03",
    //   name: "NOME DO PERSONAGEM",
    //   portrait: "assets/personagens/personagem_03/portrait.webp",
    //   preview: "assets/personagens/personagem_03/preview.webp",
    //   description: "Breve descrição do estilo ou características do lutador.",
    //   color: "#3498db",
    //   accentColor: "#74b9ff",
    //   specialName: "Nome do Especial",
    //   stats: {
    //     maxHealth: 100,
    //     walkSpeed: 225.0,
    //     jumpForce: 520.0,
    //     punchDamage: 8,
    //     kickDamage: 12,
    //     specialDamage: 20
    //   },
    //   animations: {
    //     idle: buildFrames("personagem_03", "idle", 4),
    //     walk: buildFrames("personagem_03", "walk", 6),
    //     jump: [],
    //     crouch: [],
    //     punch: [],
    //     kick: [],
    //     special: [],
    //     block: [],
    //     hurt: [],
    //     victory: [],
    //     defeat: []
    //   },
    //   skinName: "Original", // rótulo do visual padrão (opcional)
    //   skins: [              // visuais extras (opcional); só muda a aparência
    //     {
    //       id: "nome_da_skin",
    //       name: "NOME DA SKIN",
    //       portrait: "assets/personagens/personagem_03/skins/nome_da_skin/portrait.webp",
    //       preview: "assets/personagens/personagem_03/skins/nome_da_skin/preview.webp",
    //       animations: {
    //         idle: buildFrames("personagem_03/skins/nome_da_skin", "idle", 4)
    //       }
    //     }
    //   ],
    //   playable: true
    // }
  ];

  const ANIMATION_KEYS = Object.freeze([
    "idle",
    "walk",
    "jump",
    "crouch",
    "punch",
    "kick",
    "special",
    "block",
    "hurt",
    "victory",
    "defeat",
    "projectile",
  ]);

  /** Animações opcionais: não são herdadas pela skin, para não misturar roupas. */
  const EXTRA_KEYS = Object.freeze(Object.keys(MOVE_FRAMES));

  function addExtraFrames(target, anims) {
    EXTRA_KEYS.forEach(function (key) {
      if (Array.isArray(anims[key]) && anims[key].length > 0) {
        target[key] = anims[key].slice();
      }
    });
    return target;
  }

  /**
   * Monta uma skin a partir do personagem base. A skin troca só a aparência
   * (imagens, cores e textos): os atributos de luta são sempre os do base.
   * O que a skin não declarar é herdado dele.
   */
  function normalizeSkin(raw, base, skinIndex) {
    const anims = raw.animations || {};
    const animations = {};
    for (let i = 0; i < ANIMATION_KEYS.length; i++) {
      const key = ANIMATION_KEYS[i];
      animations[key] =
        Array.isArray(anims[key]) && anims[key].length > 0
          ? anims[key].slice()
          : base.animations[key];
    }
    addExtraFrames(animations, anims);
    return Object.freeze(
      Object.assign({}, base, {
        skinIndex: skinIndex,
        skinId: raw.id || "skin_" + (skinIndex + 1),
        skinName: raw.name || "Skin " + (skinIndex + 1),
        portrait: raw.portrait || base.portrait,
        preview: raw.preview || base.preview,
        description: raw.description || base.description,
        color: raw.color || base.color,
        accentColor: raw.accentColor || raw.color || base.accentColor,
        specialName: raw.specialName || base.specialName,
        animations: Object.freeze(animations),
      }),
    );
  }

  function normalizeEntry(raw, index) {
    const code = raw.code
      ? String(raw.code)
      : String(index + 1).padStart(2, "0");
    const stats = raw.stats || {};
    const anims = raw.animations || {};

    const skins = [];
    const entry = {
      rosterIndex: index,
      id: raw.id || "personagem_" + code,
      code: code,
      name: raw.name || "Lutador " + code,
      portrait: raw.portrait || "",
      preview: raw.preview || "",
      description: raw.description || "",
      color: raw.color || "#9b59b6",
      accentColor: raw.accentColor || raw.color || "#d291ff",
      specialName: raw.specialName || "Especial",
      stats: Object.freeze({
        maxHealth: stats.maxHealth !== undefined ? stats.maxHealth : 100,
        walkSpeed: stats.walkSpeed !== undefined ? stats.walkSpeed : 220.0,
        jumpForce: stats.jumpForce !== undefined ? stats.jumpForce : 520.0,
        punchDamage: stats.punchDamage !== undefined ? stats.punchDamage : 8,
        kickDamage: stats.kickDamage !== undefined ? stats.kickDamage : 12,
        specialDamage:
          stats.specialDamage !== undefined ? stats.specialDamage : 20,
      }),
      animations: Object.freeze(addExtraFrames({
        idle: Array.isArray(anims.idle) ? anims.idle.slice() : [],
        walk: Array.isArray(anims.walk) ? anims.walk.slice() : [],
        jump: Array.isArray(anims.jump) ? anims.jump.slice() : [],
        crouch: Array.isArray(anims.crouch) ? anims.crouch.slice() : [],
        punch: Array.isArray(anims.punch) ? anims.punch.slice() : [],
        kick: Array.isArray(anims.kick) ? anims.kick.slice() : [],
        special: Array.isArray(anims.special) ? anims.special.slice() : [],
        block: Array.isArray(anims.block) ? anims.block.slice() : [],
        hurt: Array.isArray(anims.hurt) ? anims.hurt.slice() : [],
        victory: Array.isArray(anims.victory) ? anims.victory.slice() : [],
        defeat: Array.isArray(anims.defeat) ? anims.defeat.slice() : [],
        projectile: Array.isArray(anims.projectile) ? anims.projectile.slice() : [],
      }, anims)),
      playable: raw.playable !== false,
      skinIndex: 0,
      skinId: "original",
      skinName: raw.skinName || "Original",
      skins: skins,
    };

    // skins[0] é sempre o visual padrão; as demais vêm de raw.skins, na ordem.
    skins.push(entry);
    const extras = Array.isArray(raw.skins) ? raw.skins : [];
    for (let i = 0; i < extras.length; i++) {
      skins.push(normalizeSkin(extras[i] || {}, entry, i + 1));
    }
    // Skin secreta: o mesmo visual com defeito de vídeo (liberada no jogo)
    skins.push(
      Object.freeze(
        Object.assign({}, entry, {
          skinIndex: skins.length,
          skinId: "glitch",
          skinName: "Glitch",
          fx: "glitch",
          unlock: "glitch",
          color: "#8a2be2",
          accentColor: "#7dff8b",
        }),
      ),
    );
    Object.freeze(skins);
    return Object.freeze(entry);
  }

  function buildCatalog() {
    const merged = BASE_CHARACTERS.concat(ADDITIONAL_CHARACTERS);
    return merged.map(normalizeEntry);
  }

  const CATALOG = Object.freeze(buildCatalog());

  function all() {
    return CATALOG.slice();
  }

  function getById(id) {
    for (let i = 0; i < CATALOG.length; i++) {
      if (CATALOG[i].id === id) {
        return CATALOG[i];
      }
    }
    return null;
  }

  /** Skins disponíveis do personagem (a posição 0 é o visual padrão). */
  function getSkins(entry) {
    return entry && Array.isArray(entry.skins) ? entry.skins : [];
  }

  /** Skins que o jogador já pode usar (as secretas só depois de liberadas). */
  function getUnlockedSkins(entry) {
    return getSkins(entry).filter(function (skin) {
      return !skin.unlock || Boolean(MK.Save && MK.Save.isUnlocked(skin.unlock));
    });
  }

  /** Devolve o personagem já vestido com a skin; índice inválido cai no padrão. */
  function getSkin(entry, skinIndex) {
    return getSkins(entry)[skinIndex | 0] || entry || null;
  }

  function toFighterDataList() {
    return CATALOG.map(function (entry) {
      const data = new MK.FighterData({
        displayName: entry.name,
        color: entry.color,
        maxHealth: entry.stats.maxHealth,
        walkSpeed: entry.stats.walkSpeed,
        jumpForce: entry.stats.jumpForce,
        punchDamage: entry.stats.punchDamage,
        kickDamage: entry.stats.kickDamage,
        specialName: entry.specialName,
        specialDamage: entry.stats.specialDamage,
      });
      data.id = entry.id;
      return data;
    });
  }

  function getGridSlots() {
    const columns = LAYOUT_CONFIG.columns;
    const totalSlots = Math.max(
      LAYOUT_CONFIG.minSlots,
      Math.ceil(CATALOG.length / columns) * columns,
    );
    const rows = Math.ceil(totalSlots / columns);
    const slots = [];

    for (let i = 0; i < totalSlots; i++) {
      if (i < CATALOG.length) {
        slots.push({
          slotIndex: i,
          code: CATALOG[i].code,
          isReserved: false,
          placeholderId: null,
          character: CATALOG[i],
        });
      } else {
        const code = String(i + 1).padStart(2, "0");
        slots.push({
          slotIndex: i,
          code: code,
          isReserved: true,
          placeholderId: "personagem_" + code,
          character: null,
        });
      }
    }

    return {
      columns: columns,
      rows: rows,
      slots: slots,
    };
  }

  MK.CharacterRoster = Object.freeze({
    LAYOUT_CONFIG: LAYOUT_CONFIG,
    buildFrames: buildFrames,
    all: all,
    getById: getById,
    getSkins: getSkins,
    getUnlockedSkins: getUnlockedSkins,
    getSkin: getSkin,
    toFighterDataList: toFighterDataList,
    getGridSlots: getGridSlots,
  });
})((window.MortalKode = window.MortalKode || {}));
