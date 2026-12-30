"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadGameModules } = require("./helpers");

function createStubGame(options) {
  const opts = options || {};
  const { MK, sandbox } = loadGameModules(["js/game.js"]);

  const rafCalls = [];
  sandbox.requestAnimationFrame = (cb) => {
    rafCalls.push(cb);
    return rafCalls.length;
  };
  sandbox.cancelAnimationFrame = () => {};

  const calls = [];
  MK.Extras = { isOpen: () => Boolean(opts.extrasOpen) };
  MK.Projectiles = { update: () => {} };
  MK.GameManager = {
    isTraining: () => false,
    getModeLabel: () => "MODO: 2P LOCAL"
  };
  MK.Campaign = { isActive: () => false };
  MK.NetworkManager = opts.net || null;

  const game = Object.create(MK.Game.prototype);
  game._running = true;
  game._lastTimestamp = 1000;
  game._hitstopTimer = opts.hitstopTimer || 0;
  game._physicsTick = 0;
  game._physicsAccum = 0;
  game.paused = Boolean(opts.paused);
  game._pauseIndex = 0;
  game.phase = MK.Phase.FIGHT;
  game.p1Wins = 1;
  game.p2Wins = 0;
  game.projectiles = [];
  game.floor = { left: -320, right: 960, top: 300 };
  game.isNetMatch = Boolean(opts.net && opts.net.isOnline && opts.net.isOnline());
  game.currentStage = { name: "Auditório" };
  game._boundTick = () => {};
  game.arena = { update: () => {} };
  game._checkPet = () => {};
  game._processPauseMenu = () => {
    calls.push("processPauseMenu");
    if (opts.onPauseMenu) {
      opts.onPauseMenu(game);
    }
  };
  game._applyNetSnapshot = (snap) => {
    calls.push(["applyNetSnapshot", snap]);
  };
  game._consumeNetFx = (fx) => {
    calls.push(["consumeNetFx", fx]);
  };
  game.hud = {
    update: (...args) => calls.push(["hud.update", args]),
    setOverlayHidden: (hidden) => calls.push(["hud.setOverlayHidden", hidden])
  };
  game.renderer = {
    render: (fighters, dt, projectiles) => {
      calls.push(["renderer.render", dt, fighters.length, projectiles.length]);
    },
    setPauseMenu: (menu) => calls.push(["renderer.setPauseMenu", menu])
  };
  game.input = {
    isActionJustPressedProcess: () => false,
    endPhysicsTick: () => calls.push("input.endPhysicsTick"),
    endProcessFrame: () => calls.push("input.endProcessFrame"),
    clearAll: () => calls.push("input.clearAll")
  };
  game.ai = opts.ai || null;
  game.p1 = { physicsProcess: () => calls.push("p1.physicsProcess") };
  game.p2 = { physicsProcess: () => calls.push("p2.physicsProcess") };
  game._isGuest = () => Boolean(opts.net && opts.net.isGuest && opts.net.isGuest());

  return { game, MK, calls, rafCalls };
}

test("hitstop limpa bordas de input local, IA e remoteInput do Host", () => {
  const aiCalls = [];
  const remoteCalls = [];
  const hostNet = {
    isOnline: () => true,
    isHost: () => true,
    isGuest: () => false,
    remoteInput: {
      endPhysicsTick: () => remoteCalls.push("remote.endPhysicsTick")
    }
  };

  const { game, calls, rafCalls } = createStubGame({
    hitstopTimer: 0.1,
    ai: { endPhysicsTick: () => aiCalls.push("ai.endPhysicsTick") },
    net: hostNet
  });

  game._tick(1016);

  assert.ok(game._hitstopTimer < 0.1, "timer de hitstop deve decrementar");
  assert.ok(calls.includes("input.endPhysicsTick"), "deve chamar input.endPhysicsTick()");
  assert.ok(calls.includes("input.endProcessFrame"), "deve chamar input.endProcessFrame()");
  assert.deepEqual(aiCalls, ["ai.endPhysicsTick"]);
  assert.deepEqual(remoteCalls, ["remote.endPhysicsTick"]);
  assert.equal(rafCalls.length, 1);
});

test("hitstop nao chama remoteInput.endPhysicsTick quando nao e Host", () => {
  const remoteCalls = [];
  const guestNet = {
    isOnline: () => true,
    isHost: () => false,
    isGuest: () => true,
    remoteInput: {
      endPhysicsTick: () => remoteCalls.push("remote.endPhysicsTick")
    }
  };

  const { game, calls } = createStubGame({
    hitstopTimer: 0.1,
    net: guestNet
  });

  game._tick(1016);

  assert.ok(calls.includes("input.endPhysicsTick"));
  assert.ok(calls.includes("input.endProcessFrame"));
  assert.deepEqual(remoteCalls, []);
});

test("_physicsStep alterna prioridade de porta entre P1 e P2 a cada tick", () => {
  const { game, calls } = createStubGame();

  game._physicsStep(1 / 60);
  game._physicsStep(1 / 60);
  game._physicsStep(1 / 60);
  game._physicsStep(1 / 60);

  assert.deepEqual(calls, [
    "p1.physicsProcess",
    "p2.physicsProcess",
    "p2.physicsProcess",
    "p1.physicsProcess",
    "p1.physicsProcess",
    "p2.physicsProcess",
    "p2.physicsProcess",
    "p1.physicsProcess"
  ]);
});

test("pausa do Guest mantem snapshots, FX, HUD e animacao ativos", () => {
  const snapshot = { phase: 1, t: 90 };
  const pendingFx = [{ type: "hit" }];
  const guestNet = {
    isOnline: () => true,
    isHost: () => false,
    isGuest: () => true,
    consumeLatestState: () => snapshot,
    consumePendingFx: () => pendingFx
  };

  const { game, calls, rafCalls } = createStubGame({
    paused: true,
    net: guestNet
  });

  game._tick(1020);

  assert.ok(calls.includes("processPauseMenu"));
  assert.ok(calls.includes("input.endPhysicsTick"));
  assert.ok(calls.includes("input.endProcessFrame"));
  assert.deepEqual(
    calls.find((c) => Array.isArray(c) && c[0] === "applyNetSnapshot"),
    ["applyNetSnapshot", snapshot]
  );
  assert.deepEqual(
    calls.find((c) => Array.isArray(c) && c[0] === "consumeNetFx"),
    ["consumeNetFx", pendingFx]
  );
  assert.deepEqual(
    calls.find((c) => Array.isArray(c) && c[0] === "hud.update"),
    ["hud.update", [game.p1, game.p2, 1, 0]]
  );
  const renderCall = calls.find((c) => Array.isArray(c) && c[0] === "renderer.render");
  assert.ok(renderCall && renderCall[1] > 0, "Guest deve renderizar com frameDt > 0");
  assert.equal(rafCalls.length, 1);
});

test("pausa local ou Host congela render (dt=0) e nao consome snapshots", () => {
  let consumed = false;
  const hostNet = {
    isOnline: () => true,
    isHost: () => true,
    isGuest: () => false,
    consumeLatestState: () => {
      consumed = true;
      return { phase: 1 };
    },
    consumePendingFx: () => {
      consumed = true;
      return [];
    }
  };

  const { game, calls } = createStubGame({
    paused: true,
    net: hostNet
  });

  game._tick(1020);

  assert.equal(consumed, false);
  const renderCall = calls.find((c) => Array.isArray(c) && c[0] === "renderer.render");
  assert.ok(renderCall && renderCall[1] === 0, "Host/local deve renderizar com dt = 0 na pausa");
});

test("sair da sala durante pausa do Guest encerra o loop sem consumir snapshot", () => {
  let consumed = false;
  const guestNet = {
    isOnline: () => true,
    isHost: () => false,
    isGuest: () => true,
    consumeLatestState: () => {
      consumed = true;
      return { phase: 1 };
    },
    consumePendingFx: () => []
  };

  const { game, calls, rafCalls } = createStubGame({
    paused: true,
    net: guestNet,
    onPauseMenu: (g) => {
      g._running = false;
    }
  });

  game._tick(1020);

  assert.equal(consumed, false);
  assert.ok(calls.includes("input.endPhysicsTick"));
  assert.ok(calls.includes("input.endProcessFrame"));
  assert.equal(rafCalls.length, 0);
});

test("_syncPauseOverlay exibe rotulo ao vivo apenas para Guest online", () => {
  const guest = createStubGame({
    paused: true,
    net: { isOnline: () => true, isHost: () => false, isGuest: () => true }
  });
  guest.game._syncPauseOverlay();
  const guestMenu = guest.calls.find((c) => Array.isArray(c) && c[0] === "renderer.setPauseMenu")[1];
  assert.equal(guestMenu.modeLabel, "ONLINE 1V1 · LUTA AO VIVO");

  const host = createStubGame({
    paused: true,
    net: { isOnline: () => true, isHost: () => true, isGuest: () => false }
  });
  host.game._syncPauseOverlay();
  const hostMenu = host.calls.find((c) => Array.isArray(c) && c[0] === "renderer.setPauseMenu")[1];
  assert.equal(hostMenu.modeLabel, "MODO: ONLINE 1V1");
});

test("_applyNetSnapshot interpola jitter curto e faz snap em salto >90px, troca de round, facing ou throw", () => {
  const { game, MK } = createStubGame();
  game._applyNetSnapshot = MK.Game.prototype._applyNetSnapshot;
  MK.Combat = { buildAttackSpec: () => null };
  MK.Projectiles = { unpack: (p) => p };
  game.life = { env: { time: "day", weather: "clear" }, setStage: () => {} };
  game.arena = { unpack: () => {} };
  game.roundNum = 1;
  game.phase = MK.Phase.FIGHT;
  game.finisher = null;

  const makeFighter = (x, y, facing) => ({
    x, y, facing, state: 0, stateTime: 0, health: 100, specialEnergy: 100,
    comboCount: 0, attackKind: null, velocity: { x: 0, y: 0 }, data: {}
  });
  game.p1 = makeFighter(200, 252, 1);
  game.p2 = makeFighter(300, 252, -1);

  const pack = (x, y, facing, ak = null) => ({
    x, y, f: facing, s: 0, st: 0, h: 100, sp: 100, cc: 0, ak, sw: 0, air: 0, cb: 0, fl: 1, dd: 0, vx: 0, vy: 0, fg: 0
  });

  // 1. Delta curto (20 px) -> interpola (200 + 20 * 0.45 = 209)
  game._applyNetSnapshot({
    p1: pack(220, 252, 1), p2: pack(300, 252, -1), w1: 0, w2: 0, rn: 1, ph: MK.Phase.FIGHT, rt: 90, pr: []
  });
  assert.equal(game.p1.x, 209);

  // 2. Teleporte / salto grande (|dx| > 90 px) -> snap imediato
  game._applyNetSnapshot({
    p1: pack(420, 252, 1), p2: pack(300, 252, -1), w1: 0, w2: 0, rn: 1, ph: MK.Phase.FIGHT, rt: 89, pr: []
  });
  assert.equal(game.p1.x, 420);

  // 3. Troca de lado (facing flip) mesmo com delta curto -> snap imediato
  game._applyNetSnapshot({
    p1: pack(400, 252, -1), p2: pack(320, 252, 1), w1: 0, w2: 0, rn: 1, ph: MK.Phase.FIGHT, rt: 88, pr: []
  });
  assert.equal(game.p1.x, 400);
  assert.equal(game.p2.x, 320);

  // 4. Agarrao (throw) faz snap imediato em ambos os lutadores
  game._applyNetSnapshot({
    p1: pack(380, 252, -1, "throw"), p2: pack(350, 252, 1), w1: 0, w2: 0, rn: 1, ph: MK.Phase.FIGHT, rt: 87, pr: []
  });
  assert.equal(game.p1.x, 380);
  assert.equal(game.p2.x, 350);

  // 5. Mudanca de roundNum faz snap imediato
  game._applyNetSnapshot({
    p1: pack(340, 252, -1), p2: pack(390, 252, 1), w1: 1, w2: 0, rn: 2, ph: MK.Phase.FIGHT, rt: 99, pr: []
  });
  assert.equal(game.p1.x, 340);
  assert.equal(game.p2.x, 390);
});

test("Treino calcula frame advantage correto em acerto, defesa e ignora projetil/launch", () => {
  const { game, MK } = createStubGame();
  MK.FighterState = { ATTACK: 4, HURT: 6, DIZZY: 11, BLOCK: 5 };
  MK.GameManager.isTraining = () => true;
  game.isNetMatch = false;
  game.training = { dummy: "idle", hitboxes: false, last: 0, combo: 0, total: 0, idle: 1.5, frameAdv: null };
  game.audio = null;
  game._sendNetFx = () => {};
  game._hitstopTimer = 0;

  const attacker = {
    state: 4,
    attackStartup: 0.06,
    attackActive: 0.06,
    attackRecovery: 0.14,
    stateTime: 0.06
  };
  const defenderHit = {
    state: 6,
    launched: false,
    hurtDuration: 0.28
  };
  assert.equal(
    game._computeFrameAdvantage({ attacker, defender: defenderHit, projectile: false }, false),
    5
  );

  const defenderBlock = {
    state: 5,
    blockstunTimer: 0.14,
    health: 100,
    data: { maxHealth: 100 }
  };
  assert.equal(
    game._computeFrameAdvantage({ attacker, defender: defenderBlock, projectile: false }, true),
    -4
  );

  game._onBlocked(defenderBlock, {
    kind: "punch",
    damage: 0,
    attacker,
    defender: defenderBlock,
    projectile: false
  });
  assert.equal(game.training.frameAdv, -4);
  assert.equal(game.training.idle, 0.0);

  assert.equal(
    game._computeFrameAdvantage({ attacker, defender: defenderHit, projectile: true }, false),
    null
  );
});

test("Regras de partida: MD1/MD3/MD5, tempo 60/99/infinito e MENU PRINCIPAL na pausa", () => {
  const { MK, sandbox } = loadGameModules([
    "js/save.js",
    "js/gameManager.js",
    "js/menuScreens.js",
    "js/game.js"
  ]);
  const store = new Map();
  sandbox.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  assert.equal(MK.MAIN_MENU_ITEMS.length, 8);
  assert.equal(typeof MK.MainMenuScreen, "function");
  assert.equal(typeof MK.MatchRulesScreen, "function");

  // Padrao: MD3 (2 vitorias) e 99s
  MK.GameManager.setGameMode("2p");
  MK.GameManager.applyMatchSettings();
  assert.equal(MK.GameManager.roundsToWin, 2);
  assert.equal(MK.GameManager.getRoundTime(), 99);

  // MD5 (3 vitorias) e tempo infinito (0)
  MK.Save.setSetting("roundsToWin", 3);
  MK.Save.setSetting("roundTime", 0);
  MK.GameManager.applyMatchSettings();
  assert.equal(MK.GameManager.roundsToWin, 3);
  assert.equal(MK.GameManager.getRoundTime(), 0);

  // Sobrevivencia mantem 1 round mesmo se usuario salvou MD5
  MK.GameManager.setGameMode("survival");
  MK.GameManager.applyMatchSettings();
  assert.equal(MK.GameManager.roundsToWin, 1);

  // Game._getConfiguredRoundTime retorna Infinity quando roundTime = 0 e nao dispara time over
  const game = Object.create(MK.Game.prototype);
  game.isNetMatch = false;
  assert.equal(game._getConfiguredRoundTime(), Infinity);

  let menuCalled = false;
  game.onBackToMenu = () => { menuCalled = true; };
  game._isGuest = () => false;
  game.audio = null;
  MK.Campaign = { isActive: () => false, end: () => {} };
  const entries = game._getPauseEntries();
  assert.ok(entries.some((e) => e[0] === "menu" && e[1] === "MENU PRINCIPAL"));

  game.stop = () => {};
  game.input = { clearAll: () => {} };
  game.renderer = { debugHitboxes: true };
  game.hud = { setBarsHidden: () => {} };
  game._leaveToMenu();
  assert.equal(menuCalled, true);
});

test("StageSelectScreen e regras online (override temporario sem sobrescrever save local)", () => {
  const { MK, sandbox } = loadGameModules([
    "js/save.js",
    "js/gameManager.js",
    "js/menuScreens.js"
  ]);
  const store = new Map();
  sandbox.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  assert.equal(typeof MK.StageSelectScreen, "function");
  assert.equal(typeof MK.triggerScreenTransition, "function");

  // Save local tem MD3 (2), 99s, items=true e intros=true
  MK.Save.setSetting("roundsToWin", 2);
  MK.Save.setSetting("roundTime", 99);
  MK.Save.setSetting("items", true);
  MK.Save.setSetting("intros", true);

  // Simula Guest online recebendo regras do Host (MD5, 60s, items=false, intros=false)
  let online = true;
  MK.NetworkManager = { isOnline: () => online };
  MK.GameManager.setOnlineMatchRules({
    roundsToWin: 3,
    roundTime: 60,
    items: false,
    intros: false
  });
  assert.equal(MK.GameManager.roundsToWin, 3);
  assert.equal(MK.GameManager.getRoundTime(), 60);
  assert.equal(MK.GameManager.getMatchRule("items"), false);
  assert.equal(MK.GameManager.getMatchRule("intros"), false);

  // Save local do Guest permanece intacto
  assert.equal(MK.Save.getSetting("roundsToWin"), 2);
  assert.equal(MK.Save.getSetting("roundTime"), 99);
  assert.equal(MK.Save.getSetting("items"), true);

  // Ao voltar ao offline, override e limpo automaticamente
  online = false;
  MK.GameManager.applyMatchSettings();
  assert.equal(MK.GameManager.roundsToWin, 2);
  assert.equal(MK.GameManager.getRoundTime(), 99);
  assert.equal(MK.GameManager.getMatchRule("items"), true);
});
