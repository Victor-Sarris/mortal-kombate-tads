(function (MK) {
  "use strict";

  const LAYOUT_CONFIG = Object.freeze({
    columns: 4,
    minSlots: 12,
    zoneLabel: "SELEÇÃO DE LUTADORES · TADS ARENA",
  });

  /**
   * Gera a lista de caminhos de frames numerados (01.png, 02.png, ...).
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
          ".png",
      );
    }
    return frames;
  }

  /**
   * Personagens principais já com sprites reais em assets/personagens/.
   */
  const BASE_CHARACTERS = [
    {
      id: "sarris",
      code: "01",
      name: "Sarrís",
      portrait: "assets/personagens/sarris/portrait.png",
      preview: "assets/personagens/sarris/preview.png",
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
      },
      playable: true,
    },
    {
      id: "sabrina",
      code: "02",
      name: "Sabrina",
      portrait: "assets/personagens/sabrina/portrait.png",
      preview: "assets/personagens/sabrina/preview.png",
      description:
        "Ágil e precisa, combina mobilidade aérea com ataques sombrios velozes.",
      color: "#9b59b6",
      accentColor: "#d291ff",
      specialName: "Golpe Sombrio",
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
      },
      playable: true,
    },
    {
      id: "isac",
      code: "03",
      name: "Isac",
      portrait: "assets/personagens/isac/portrait.png",
      preview: "assets/personagens/isac/preview.png",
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
      },
      playable: true,
    },
    {
      id: "jamily",
      code: "04",
      name: "Jamily",
      portrait: "assets/personagens/jamily/portrait.png",
      preview: "assets/personagens/jamily/preview.png",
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
      },
      skinName: "Original",
      skins: [
        {
          id: "beatriz",
          name: "Escarlate",
          portrait: "assets/personagens/jamily/skins/beatriz/portrait.png",
          preview: "assets/personagens/jamily/skins/beatriz/preview.png",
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
          },
        },
      ],
      playable: true,
    },
    {
      id: "izaque",
      code: "05",
      name: "Izaque",
      portrait: "assets/personagens/izaque/portrait.png",
      preview: "assets/personagens/izaque/preview.png",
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
      },
      playable: true,
    },
    {
      id: "yasmim",
      code: "06",
      name: "Yasmim",
      portrait: "assets/personagens/yasmim/portrait.png",
      preview: "assets/personagens/yasmim/preview.png",
      description:
        "Faixa preta de óculos, une chutes precisos a rajadas de energia vermelha.",
      color: "#c0392b",
      accentColor: "#ff6b5e",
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
      },
      playable: true,
    },
    {
      id: "pedrolucas",
      code: "07",
      name: "Pedro Lucas",
      portrait: "assets/personagens/pedro_lucas/portrait.png",
      preview: "assets/personagens/pedro_lucas/preview.png",
      description:
        "Lutador de kimono laranja e óculos escuros, combina pressão ofensiva com a rajada flamejante Macaxera.",
      color: "#e67e22",
      accentColor: "#ffb142",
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
      },
      playable: true,
    },
    {
      id: "james",
      code: "08",
      name: "James",
      portrait: "assets/personagens/james/portrait.png",
      preview: "assets/personagens/james/preview.png",
      description:
        "Calmo de polo branca, guarda a energia dourada para o golpe certo.",
      color: "#e0a020",
      accentColor: "#ffd166",
      specialName: "Golpe Dourado",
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
      },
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
    //   portrait: "assets/personagens/personagem_03/portrait.png",
    //   preview: "assets/personagens/personagem_03/preview.png",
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
    //       portrait: "assets/personagens/personagem_03/skins/nome_da_skin/portrait.png",
    //       preview: "assets/personagens/personagem_03/skins/nome_da_skin/preview.png",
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
  ]);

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
      animations: Object.freeze({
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
      }),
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
    getSkin: getSkin,
    toFighterDataList: toFighterDataList,
    getGridSlots: getGridSlots,
  });
})((window.MortalKode = window.MortalKode || {}));
