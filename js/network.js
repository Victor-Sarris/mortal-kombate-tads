(function (MK) {
  "use strict";

  const STORAGE_KEY_URL = "mk_online_server_url";
  const LOCAL_SERVER_URL = "ws://localhost:3001";
  const PROD_SERVER_URL = "wss://mortal-kode-ws.fly.dev";
  const STATE_SEND_INTERVAL_MS = 16;
  const COLD_START_RETRY_DELAY_MS = 1500;
  const MAX_HANDSHAKE_RETRIES = 1;

  function isLocalHost() {
    try {
      const host = window.location && window.location.hostname;
      return !host || host === "localhost" || host === "127.0.0.1" || host === "::1";
    } catch {
      return true;
    }
  }

  function isHttpsPage() {
    try {
      return Boolean(window.location && window.location.protocol === "https:");
    } catch {
      return false;
    }
  }

  function getDefaultServerUrl() {
    return isLocalHost() ? LOCAL_SERVER_URL : PROD_SERVER_URL;
  }

  const MASK = Object.freeze({
    LEFT: 1 << 0,
    RIGHT: 1 << 1,
    UP: 1 << 2,
    DOWN: 1 << 3,
    PUNCH: 1 << 4,
    KICK: 1 << 5,
    BLOCK: 1 << 6,
    SPECIAL: 1 << 7,
    SUPER: 1 << 8,
    TAUNT: 1 << 9
  });

  const ACTION_BITS = Object.freeze({
    left: MASK.LEFT,
    right: MASK.RIGHT,
    up: MASK.UP,
    down: MASK.DOWN,
    punch: MASK.PUNCH,
    kick: MASK.KICK,
    block: MASK.BLOCK,
    special: MASK.SPECIAL,
    super: MASK.SUPER,
    taunt: MASK.TAUNT
  });

  /**
   * Emula a interface de InputManager/AIController para controlar o P2 no Host
   * a partir do bitmask recebido do Guest via WebSocket.
   */
  class RemoteInputController {
    constructor(prefix) {
      this.prefix = prefix || "p2_";
      this._mask = 0;
      this._justPressedPhysics = 0;
      this._justPressedProcess = 0;
    }

    setMask(newMask) {
      const m = newMask | 0;
      const rising = m & ~this._mask;
      this._mask = m;
      this._justPressedPhysics |= rising;
      this._justPressedProcess |= rising;
    }

    clear() {
      this._mask = 0;
      this._justPressedPhysics = 0;
      this._justPressedProcess = 0;
    }

    _bitForAction(action) {
      if (typeof action !== "string" || action.indexOf(this.prefix) !== 0) {
        return 0;
      }
      const key = action.slice(this.prefix.length);
      return ACTION_BITS[key] || 0;
    }

    isActionPressed(action) {
      const bit = this._bitForAction(action);
      return bit !== 0 && (this._mask & bit) !== 0;
    }

    isActionJustPressedPhysics(action) {
      const bit = this._bitForAction(action);
      return bit !== 0 && (this._justPressedPhysics & bit) !== 0;
    }

    isActionJustPressedProcess(action) {
      const bit = this._bitForAction(action);
      return bit !== 0 && (this._justPressedProcess & bit) !== 0;
    }

    endPhysicsTick() {
      this._justPressedPhysics = 0;
    }

    endProcessFrame() {
      this._justPressedProcess = 0;
    }
  }

  function encodeLocalGuestMask(input) {
    if (!input) {
      return 0;
    }
    let mask = 0;
    // Guest pode jogar tanto em WASD+F/G/H quanto em Setas+J/K/L (Numpad 1/2/3)
    if (input.isActionPressed("p1_left") || input.isActionPressed("p2_left")) mask |= MASK.LEFT;
    if (input.isActionPressed("p1_right") || input.isActionPressed("p2_right")) mask |= MASK.RIGHT;
    if (input.isActionPressed("p1_up") || input.isActionPressed("p2_up")) mask |= MASK.UP;
    if (input.isActionPressed("p1_down") || input.isActionPressed("p2_down")) mask |= MASK.DOWN;
    if (input.isActionPressed("p1_punch") || input.isActionPressed("p2_punch")) mask |= MASK.PUNCH;
    if (input.isActionPressed("p1_kick") || input.isActionPressed("p2_kick")) mask |= MASK.KICK;
    if (input.isActionPressed("p1_block") || input.isActionPressed("p2_block")) mask |= MASK.BLOCK;
    if (input.isActionPressed("p1_special") || input.isActionPressed("p2_special")) mask |= MASK.SPECIAL;
    if (input.isActionPressed("p1_super") || input.isActionPressed("p2_super")) mask |= MASK.SUPER;
    if (input.isActionPressed("p1_taunt") || input.isActionPressed("p2_taunt")) mask |= MASK.TAUNT;
    return mask;
  }

  class NetworkManager {
    constructor() {
      this.ws = null;
      this.role = 0; // 0 = offline, 1 = host (P1), 2 = guest (P2)
      this.roomCode = null;
      this.peerConnected = false;
      this.pingMs = null;
      this.remoteInput = new RemoteInputController("p2_");

      this._lastGuestMask = -1;
      this._lastGuestSendAt = 0;
      this._lastStateSendAt = 0;
      this._latestState = null;
      this._pendingFx = [];
      this._pingTimer = null;
      this._retryTimer = null;
      this._connectToken = 0;

      this.onStartMatch = null;
      this.onBackToSelect = null;
      this.onPeerLeft = null;
      this.onSelectSync = null;
      this.onRoomReady = null;

      this._ui = null;
      this._hudBadge = null;
    }

    getDefaultServerUrl() {
      return getDefaultServerUrl();
    }

    getServerUrl() {
      const fallback = getDefaultServerUrl();
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY_URL);
        if (!saved) {
          return fallback;
        }
        // Em HTTPS (ex.: GitHub Pages), o navegador bloqueia ws:// (Mixed Content)
        if (isHttpsPage() && /^ws:\/\//i.test(saved)) {
          return fallback;
        }
        return saved;
      } catch {
        return fallback;
      }
    }

    setServerUrl(url) {
      const clean = String(url || "").trim() || getDefaultServerUrl();
      try {
        window.localStorage.setItem(STORAGE_KEY_URL, clean);
      } catch {
        // ignore storage errors
      }
      return clean;
    }

    isOnline() {
      return this.role !== 0 && this.peerConnected && this.ws && this.ws.readyState === WebSocket.OPEN;
    }

    isHost() {
      return this.role === 1 && this.isOnline();
    }

    isGuest() {
      return this.role === 2 && this.isOnline();
    }

    _send(payload) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(payload));
      }
    }

    _clearRetryTimer() {
      if (this._retryTimer !== null) {
        window.clearTimeout(this._retryTimer);
        this._retryTimer = null;
      }
    }

    connectAndRun(serverUrl, onOpen, _attempt) {
      const url = this.setServerUrl(serverUrl);
      const attempt = _attempt | 0;
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this._connectedUrl === url) {
        onOpen();
        return;
      }
      this.disconnect(true);
      const token = ++this._connectToken;
      const isRemote = /^wss:\/\//i.test(url);
      this._setStatus(
        attempt > 0
          ? "SERVIDOR ACORDANDO... TENTANDO NOVAMENTE..."
          : isRemote
            ? "CONECTANDO... A PRIMEIRA PARTIDA PODE LEVAR ALGUNS SEGUNDOS."
            : "CONECTANDO AO SERVIDOR...",
        ""
      );
      let opened = false;
      let retrying = false;
      const scheduleRetry = () => {
        if (opened || retrying || !isRemote || attempt >= MAX_HANDSHAKE_RETRIES) {
          return false;
        }
        retrying = true;
        this._setStatus("SERVIDOR ACORDANDO... TENTANDO NOVAMENTE...", "");
        this._clearRetryTimer();
        this._retryTimer = window.setTimeout(() => {
          this._retryTimer = null;
          if (this._connectToken !== token) {
            return;
          }
          this.connectAndRun(url, onOpen, attempt + 1);
        }, COLD_START_RETRY_DELAY_MS);
        return true;
      };
      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        this._connectedUrl = url;

        // Eventos atrasados de uma conexão já trocada não podem mexer na atual
        ws.addEventListener("open", () => {
          if (this.ws !== ws) {
            return;
          }
          opened = true;
          this._clearRetryTimer();
          this._startPingLoop();
          onOpen();
        });

        ws.addEventListener("message", (ev) => {
          if (this.ws !== ws) {
            return;
          }
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }
          this._handleMessage(msg);
        });

        ws.addEventListener("error", () => {
          if (this.ws !== ws) {
            return;
          }
          if (scheduleRetry()) {
            return;
          }
          const hint = isRemote
            ? " VERIFIQUE A CONEXÃO E TENTE NOVAMENTE."
            : " RODE: cd server && npm start";
          this._setStatus("ERRO AO CONECTAR EM " + url + "." + hint, "is-error");
        });

        ws.addEventListener("close", () => {
          if (this.ws !== ws) {
            return;
          }
          if (!opened && scheduleRetry()) {
            return;
          }
          if (retrying) {
            return;
          }
          const wasOnline = this.role !== 0;
          this._stopPingLoop();
          this.role = 0;
          this.roomCode = null;
          this.peerConnected = false;
          this.pingMs = null;
          this.remoteInput.clear();
          this._refreshUi();
          if (wasOnline) {
            this._setStatus("DESCONECTADO DO SERVIDOR.", "is-error");
            if (typeof this.onPeerLeft === "function") {
              this.onPeerLeft({});
            }
          }
        });
      } catch (err) {
        this._setStatus("URL INVÁLIDA: " + url, "is-error");
      }
    }

    createRoom(serverUrl) {
      this.connectAndRun(serverUrl || this.getServerUrl(), () => {
        this._send({ type: "create_room" });
      });
    }

    joinRoom(code, serverUrl) {
      const clean = String(code || "").trim().toUpperCase();
      if (clean.length < 3) {
        this._setStatus("DIGITE O CÓDIGO DA SALA (4 CARACTERES).", "is-error");
        return;
      }
      this.connectAndRun(serverUrl || this.getServerUrl(), () => {
        this._send({ type: "join_room", code: clean });
      });
    }

    disconnect(silent) {
      this._connectToken += 1;
      this._clearRetryTimer();
      this._stopPingLoop();
      if (this.ws) {
        try {
          if (this.ws.readyState === WebSocket.OPEN) {
            this._send({ type: "leave_room" });
          }
          this.ws.close();
        } catch {
          // ignore
        }
        this.ws = null;
      }
      this.role = 0;
      this.roomCode = null;
      this.peerConnected = false;
      this.pingMs = null;
      this._latestState = null;
      this._pendingFx = [];
      this._lastGuestMask = -1;
      this.remoteInput.clear();
      this._refreshUi();
      if (!silent) {
        this._setStatus("MODO OFFLINE (LOCAL).", "");
      }
    }

    _startPingLoop() {
      this._stopPingLoop();
      this._pingTimer = window.setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this._send({ type: "ping", t: performance.now() });
        }
      }, 2000);
      this._send({ type: "ping", t: performance.now() });
    }

    _stopPingLoop() {
      if (this._pingTimer !== null) {
        window.clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
    }

    _handleMessage(msg) {
      if (!msg || typeof msg.type !== "string") {
        return;
      }
      switch (msg.type) {
        case "pong":
          if (typeof msg.t === "number") {
            this.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
            this._updateHudBadge();
          }
          break;

        case "room_created":
          this.role = 1;
          this.roomCode = msg.code;
          this.peerConnected = false;
          this.remoteInput.clear();
          this._refreshUi();
          this._setStatus("SALA " + msg.code + " CRIADA! AGUARDANDO JOGADOR 2...", "");
          break;

        case "room_ready":
          this.role = msg.role;
          this.roomCode = msg.code;
          this.peerConnected = true;
          this.remoteInput.clear();
          this._latestState = null;
          this._pendingFx = [];
          this._refreshUi();
          if (this.role === 1) {
            this._setStatus("P2 CONECTADO! FECHE E ESCOLHA SEU LUTADOR.", "is-ready");
          } else {
            this._setStatus("CONECTADO COMO P2! FECHE E ESCOLHA SEU LUTADOR E SKIN.", "is-ready");
          }
          if (typeof this.onRoomReady === "function") {
            this.onRoomReady(msg);
          }
          break;

        case "peer_left":
          this.peerConnected = false;
          this.remoteInput.clear();
          if (this.role === 2) {
            // Sem o host a sala deixa de existir no servidor
            this.role = 0;
            this.roomCode = null;
          }
          this._refreshUi();
          this._setStatus(msg.reason || "ADVERSÁRIO SAIU DA SALA.", "is-error");
          if (typeof this.onPeerLeft === "function") {
            this.onPeerLeft(msg);
          }
          break;

        case "error":
          this._setStatus(msg.message || "ERRO NA SALA.", "is-error");
          break;

        case "input":
          if (this.role === 1) {
            this.remoteInput.setMask(msg.mask | 0);
          }
          break;

        case "state":
          if (this.role === 2) {
            this._latestState = msg;
          }
          break;

        case "fx":
          if (this.role === 2) {
            this._pendingFx.push(msg);
          }
          break;

        case "select_sync":
          if (typeof this.onSelectSync === "function") {
            this.onSelectSync(msg);
          }
          break;

        case "start_match":
          if (this.role === 2 && typeof this.onStartMatch === "function") {
            this.hideModal();
            this._latestState = null;
            this._pendingFx = [];
            this.onStartMatch(msg);
          }
          break;

        case "back_to_select":
          if (typeof this.onBackToSelect === "function") {
            this.onBackToSelect(msg);
          }
          break;
      }
    }

    sendSelectSync(payload) {
      if (!this.isOnline() || !payload) {
        return;
      }
      this._send({
        type: "select_sync",
        role: this.role,
        slotIndex: payload.slotIndex | 0,
        skinIndex: payload.skinIndex | 0,
        locked: Boolean(payload.locked)
      });
    }

    sendStartMatch(payload) {
      if (!this.isHost()) {
        return;
      }
      const r = Number(payload.roundsToWin);
      const t = Number(payload.roundTime);
      this._send({
        type: "start_match",
        p1Index: payload.p1Index | 0,
        p2Index: payload.p2Index | 0,
        p1Skin: payload.p1Skin | 0,
        p2Skin: payload.p2Skin | 0,
        stageIndex: payload.stageIndex | 0,
        roundsToWin: r === 1 || r === 2 || r === 3 ? r : 2,
        roundTime: t === 0 || t === 60 || t === 99 ? t : 99,
        items: payload.items !== false,
        intros: payload.intros !== false
      });
    }

    sendBackToSelect() {
      if (!this.isOnline()) {
        return;
      }
      this._send({ type: "back_to_select" });
    }

    sendState(snapshot) {
      if (!this.isHost()) {
        return;
      }
      const now = performance.now();
      if (now - this._lastStateSendAt < STATE_SEND_INTERVAL_MS) {
        return;
      }
      this._lastStateSendAt = now;
      snapshot.type = "state";
      this._send(snapshot);
    }

    sendFx(kind, x, y, extra) {
      if (!this.isHost()) {
        return;
      }
      this._send({
        type: "fx",
        kind: kind,
        x: Math.round(x || 0),
        y: Math.round(y || 0),
        extra: extra || null
      });
    }

    sendLocalGuestInput(inputManager) {
      if (!this.isGuest()) {
        return;
      }
      const mask = encodeLocalGuestMask(inputManager);
      const now = performance.now();
      if (mask !== this._lastGuestMask || now - this._lastGuestSendAt > 120) {
        this._lastGuestMask = mask;
        this._lastGuestSendAt = now;
        this._send({ type: "input", mask: mask });
      }
    }

    consumeLatestState() {
      const s = this._latestState;
      this._latestState = null;
      return s;
    }

    consumePendingFx() {
      if (this._pendingFx.length === 0) {
        return [];
      }
      const list = this._pendingFx;
      this._pendingFx = [];
      return list;
    }

    mountUi() {
      const stage = document.getElementById("stage");
      const selectScreen = document.getElementById("character-select-screen");
      if (!stage || !selectScreen || this._ui) {
        return;
      }

      // Botão ONLINE na barra superior esquerda da seleção (junto de CREDITS e ESC: VOLTAR)
      const topbar = selectScreen.querySelector(".cs-topbar");
      let topbarLeft = topbar ? topbar.querySelector(".cs-topbar-left") : null;
      if (topbar && !topbarLeft) {
        const credits = topbar.querySelector(".arcade-credits");
        const backBtn = selectScreen.querySelector("#cs-btn-back");
        topbarLeft = document.createElement("div");
        topbarLeft.className = "cs-topbar-left";
        if (credits) {
          topbar.insertBefore(topbarLeft, credits);
          topbarLeft.appendChild(credits);
        } else {
          topbar.insertBefore(topbarLeft, topbar.firstChild);
        }
        if (backBtn) {
          topbarLeft.appendChild(backBtn);
        }
      }
      const onlineBtn = document.createElement("button");
      onlineBtn.id = "cs-btn-online";
      onlineBtn.className = "cs-top-btn";
      onlineBtn.type = "button";
      onlineBtn.textContent = "ONLINE";
      onlineBtn.title = "Multiplayer Online (WebSocket)";
      onlineBtn.addEventListener("click", () => this.showModal());
      if (topbarLeft) {
        topbarLeft.appendChild(onlineBtn);
      }

      // Badge discreto de sala e ping durante a luta
      const hudBadge = document.createElement("div");
      hudBadge.id = "mk-online-hud-badge";
      hudBadge.className = "mk-online-hud-badge is-hidden";
      stage.appendChild(hudBadge);
      this._hudBadge = hudBadge;

      // Modal pixel-art de lobby Online
      const backdrop = document.createElement("div");
      backdrop.id = "mk-online-modal";
      backdrop.className = "mk-online-backdrop is-hidden";
      backdrop.innerHTML =
        '<div class="mk-online-modal" role="dialog" aria-label="Multiplayer Online">' +
        '  <div class="mk-online-head">' +
        '    <h2 class="mk-online-title">ONLINE 1V1 (WS)</h2>' +
        '    <button type="button" class="mk-online-close" id="mk-online-close">FECHAR</button>' +
        "  </div>" +
        '  <div class="mk-online-field">' +
        '    <label class="mk-online-label" for="mk-online-url">SERVIDOR WEBSOCKET</label>' +
        '    <input id="mk-online-url" class="mk-online-input" type="text" autocomplete="off" />' +
        "  </div>" +
        '  <div class="mk-online-row">' +
        '    <button type="button" class="mk-online-btn is-primary" id="mk-online-create">CRIAR SALA (P1)</button>' +
        '    <button type="button" class="mk-online-btn is-danger" id="mk-online-leave">DESCONECTAR</button>' +
        "  </div>" +
        '  <div class="mk-online-row">' +
        '    <input id="mk-online-code" class="mk-online-input mk-online-code-input" type="text" maxlength="6" placeholder="CÓDIGO" autocomplete="off" />' +
        '    <button type="button" class="mk-online-btn" id="mk-online-join">ENTRAR (P2)</button>' +
        "  </div>" +
        '  <div class="mk-online-room-box is-hidden" id="mk-online-room-box">' +
        '    <span class="mk-online-label">SALA ATIVA</span>' +
        '    <span class="mk-online-room-code" id="mk-online-room-code">----</span>' +
        "  </div>" +
        '  <div class="mk-online-status" id="mk-online-status">MODO OFFLINE. CRIE UMA SALA (P1) OU ENTRE COM O CÓDIGO (P2).</div>' +
        "</div>";

      stage.appendChild(backdrop);

      const urlInput = backdrop.querySelector("#mk-online-url");
      const codeInput = backdrop.querySelector("#mk-online-code");
      const closeBtn = backdrop.querySelector("#mk-online-close");
      const createBtn = backdrop.querySelector("#mk-online-create");
      const joinBtn = backdrop.querySelector("#mk-online-join");
      const leaveBtn = backdrop.querySelector("#mk-online-leave");
      const roomBox = backdrop.querySelector("#mk-online-room-box");
      const roomCodeEl = backdrop.querySelector("#mk-online-room-code");
      const statusEl = backdrop.querySelector("#mk-online-status");

      urlInput.value = this.getServerUrl();

      // Impede teclas digitadas nos inputs de dispararem atalhos da seleção
      [urlInput, codeInput].forEach((inp) => {
        inp.addEventListener("keydown", (ev) => ev.stopPropagation());
      });

      closeBtn.addEventListener("click", () => this.hideModal());
      createBtn.addEventListener("click", () => this.createRoom(urlInput.value));
      joinBtn.addEventListener("click", () => this.joinRoom(codeInput.value, urlInput.value));
      leaveBtn.addEventListener("click", () => this.disconnect(false));

      this._ui = {
        onlineBtn,
        backdrop,
        urlInput,
        codeInput,
        roomBox,
        roomCodeEl,
        statusEl
      };
      this._refreshUi();
    }

    showModal() {
      if (!this._ui) {
        return;
      }
      this._ui.backdrop.classList.remove("is-hidden");
      this._refreshUi();
    }

    hideModal() {
      if (!this._ui) {
        return;
      }
      this._ui.backdrop.classList.add("is-hidden");
    }

    isModalOpen() {
      return Boolean(this._ui && !this._ui.backdrop.classList.contains("is-hidden"));
    }

    _setStatus(text, cls) {
      if (!this._ui) {
        return;
      }
      this._ui.statusEl.textContent = text;
      this._ui.statusEl.className = "mk-online-status" + (cls ? " " + cls : "");
    }

    _refreshUi() {
      if (!this._ui) {
        return;
      }
      if (this.roomCode) {
        this._ui.roomBox.classList.remove("is-hidden");
        this._ui.roomCodeEl.textContent = this.roomCode;
        this._ui.onlineBtn.classList.add("is-online-active");
        this._ui.onlineBtn.textContent =
          "ONLINE: " + this.roomCode + (this.peerConnected ? " (2/2)" : " (1/2)");
      } else {
        this._ui.roomBox.classList.add("is-hidden");
        this._ui.onlineBtn.classList.remove("is-online-active");
        this._ui.onlineBtn.textContent = "ONLINE";
      }
      this._updateHudBadge();
    }

    _updateHudBadge() {
      if (!this._hudBadge) {
        return;
      }
      if (!this.isOnline()) {
        this._hudBadge.classList.add("is-hidden");
        return;
      }
      const roleLabel = this.role === 1 ? "P1 HOST" : "P2 GUEST";
      const pingText = this.pingMs !== null ? " · PING " + this.pingMs + "MS" : "";
      this._hudBadge.textContent = "SALA " + this.roomCode + " · " + roleLabel + pingText;
      this._hudBadge.classList.remove("is-hidden");
    }
  }

  MK.RemoteInputController = RemoteInputController;
  MK.NetworkManager = new NetworkManager();
})((window.MortalKode = window.MortalKode || {}));
