(function (MK) {
  "use strict";

  /**
   * Trilha do jogo. Para adicionar músicas, coloque o .mp3 em assets/sonoros/
   * e inclua uma linha na lista da fase desejada.
   *
   * - weight: chance de ser sorteada, relativa às outras da mesma lista
   *   (70 e 30 = 70% e 30%; pesos iguais = mesma chance).
   * - volume: de 0 a 1. Na luta é menor para não encobrir os golpes.
   * - avoidRepeat: não sorteia a mesma música duas vezes seguidas.
   * - start: segundo em que a música começa (pula abertura muito baixa).
   * - loopStart / loopEnd: ao chegar em loopEnd ela volta para loopStart. São
   *   trechos iguais da própria faixa, então a volta não aparece, e o final
   *   baixinho nunca toca no meio da luta. Sem eles, a música repete inteira.
   */
  const PLAYLISTS = Object.freeze({
    intro: Object.freeze({
      volume: 0.35,
      avoidRepeat: false,
      tracks: Object.freeze([
        Object.freeze({ src: "assets/sonoros/8-bit_track.mp3", weight: 70, loopStart: 44.355, loopEnd: 120.153 }),
        Object.freeze({ src: "assets/sonoros/music_introduction.mp3", weight: 30, loopStart: 1.333, loopEnd: 161.36 })
      ])
    }),
    battle: Object.freeze({
      volume: 0.2,
      avoidRepeat: true,
      tracks: Object.freeze([
        Object.freeze({ src: "assets/sonoros/battle1.mp3", weight: 1, loopStart: 59.282, loopEnd: 135.081 }),
        Object.freeze({ src: "assets/sonoros/battle2.mp3", weight: 1, loopStart: 52.035, loopEnd: 164.035 }),
        Object.freeze({ src: "assets/sonoros/asphalt-authority-batte3.mp3", weight: 1, start: 5.0, loopStart: 45.257, loopEnd: 117.257 })
      ])
    })
  });

  const FADE_OUT_MS = 350;
  const FADE_IN_MS = 500;
  const FADE_STEP_MS = 25;
  /** O vigia confere a cada segundo se a música continua andando. */
  const WATCH_MS = 1000;
  const PAUSED_LIMIT = 2;
  const STALLED_LIMIT = 5;
  const LOADING_LIMIT = 20;
  const UNLOCK_EVENTS = Object.freeze(["pointerup", "touchend", "click", "keydown"]);

  /** Sorteia uma música respeitando os pesos. */
  function pickTrack(tracks) {
    let total = 0;
    for (let i = 0; i < tracks.length; i++) {
      total += tracks[i].weight;
    }
    let roll = Math.random() * total;
    for (let i = 0; i < tracks.length; i++) {
      roll -= tracks[i].weight;
      if (roll < 0) {
        return tracks[i];
      }
    }
    return tracks[tracks.length - 1] || null;
  }

  /**
   * Toca a trilha com um único elemento <audio>: depois de liberado pelo
   * primeiro toque/tecla, o navegador deixa trocar a música sem novo gesto.
   */
  class MusicPlayer {
    constructor() {
      this.enabled = true;
      this.phase = null;
      this.currentSrc = null;
      this._lastSrc = {};
      this._fadeTimer = null;
      this._waitingGesture = false;
      this._track = null;
      this._startAt = 0;
      /** true enquanto a música atual está saindo para dar lugar à próxima. */
      this._changing = false;
      /** Próxima música já sorteada, por fase, e as que já foram baixadas. */
      this._upcoming = {};
      this._ready = {};
      this._watch = { time: -1, still: 0, fails: 0, cooldown: 0, good: 0 };

      this._el = new Audio();
      this._el.preload = "auto";
      this._el.addEventListener("loadedmetadata", () => {
        if (this._startAt > 0 && this._canSeek(this._startAt)) {
          this._el.currentTime = this._startAt;
        }
        this._startAt = 0;
      });
      this._el.addEventListener("timeupdate", () => this._checkLoop());
      this._el.addEventListener("ended", () => this._restartTrack());
      this._el.addEventListener("error", () => {
        if (this.currentSrc) {
          console.warn("Música não carregada: " + this.currentSrc);
        }
      });

      this._boundUnlock = () => this._resume();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this._el.pause();
        } else {
          this._resume();
        }
      });
      window.setInterval(() => this._watchdog(), WATCH_MS);
    }

    /**
     * Toca a trilha da fase ("intro" ou "battle"). Se ela já estiver tocando,
     * continua a mesma música, a não ser que forceNew peça um novo sorteio.
     */
    play(phase, forceNew) {
      if (!PLAYLISTS[phase] || (this.phase === phase && !forceNew)) {
        return;
      }
      this.phase = phase;
      this._change();
    }

    setEnabled(enabled) {
      if (this.enabled === enabled) {
        return;
      }
      this.enabled = enabled;
      if (enabled) {
        this._playNext();
      } else {
        this._stop();
      }
    }

    /** Baixa o volume da música atual (se houver) e entra com a próxima. */
    _change() {
      if (!this.enabled) {
        return;
      }
      if (this._el.paused) {
        this._playNext();
      } else {
        this._changing = true;
        this._fadeTo(0, FADE_OUT_MS, () => this._playNext());
      }
    }

    _playNext() {
      if (!this.enabled || !PLAYLISTS[this.phase]) {
        return;
      }
      const track = this._upcoming[this.phase] || this._draw(this.phase);
      this._upcoming[this.phase] = null;
      if (track) {
        this._load(track, track.start || 0);
      }
    }

    /** Sorteia uma música da fase, sem repetir a última quando a lista pede. */
    _draw(phase) {
      const list = PLAYLISTS[phase];
      let options = list.tracks;
      if (list.avoidRepeat && options.length > 1) {
        const last = this._lastSrc[phase];
        options = options.filter((track) => track.src !== last);
      }
      return pickTrack(options);
    }

    _load(track, at) {
      this._track = track;
      this._lastSrc[this.phase] = track.src;
      this.currentSrc = track.src;
      this._changing = false;
      this._startAt = at;
      this._watch.time = -1;
      this._watch.still = 0;
      this._clearFade();
      this._el.src = this._ready[track.src] || track.src;
      this._el.volume = 0;
      this._resume();
    }

    /**
     * Baixa inteira a próxima música de luta enquanto a atual toca. Assim ela
     * começa na hora e não depende da internet no meio da luta.
     */
    _prepareNext() {
      if (this._upcoming.battle) {
        return;
      }
      const track = this._draw("battle");
      this._upcoming.battle = track;
      if (!track || this._ready[track.src] || typeof window.fetch !== "function") {
        return;
      }
      window
        .fetch(track.src)
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (blob && blob.size > 0) {
            this._ready[track.src] = URL.createObjectURL(blob);
          }
        })
        .catch(() => {
          // Sem download antecipado a música toca direto do servidor
        });
    }

    _canSeek(time) {
      const range = this._el.seekable;
      return range.length > 0 && range.end(range.length - 1) >= time;
    }

    /** Volta para o começo do trecho que se repete antes do final baixinho. */
    _checkLoop() {
      const track = this._track;
      if (!track || !track.loopEnd || this._changing || this._el.currentTime < track.loopEnd) {
        return;
      }
      if (this._canSeek(track.loopEnd)) {
        this._el.currentTime = track.loopStart + (this._el.currentTime - track.loopEnd);
      } else {
        // Servidor que não deixa voltar no arquivo: entra com outra música
        this._change();
      }
    }

    _restartTrack() {
      const track = this._track;
      if (track && !this._changing) {
        this._load(track, track.loopStart || track.start || 0);
      }
    }

    /**
     * Só o botão de som pode parar a música. Se ela parou por outro motivo
     * (internet, fone, aplicativo do sistema), volta de onde estava.
     */
    _watchdog() {
      const el = this._el;
      const w = this._watch;
      if (!this.enabled || !this.currentSrc || this._changing || this._waitingGesture || document.hidden) {
        w.still = 0;
        return;
      }
      if (!el.error && !el.paused && el.currentTime !== w.time) {
        w.time = el.currentTime;
        w.still = 0;
        w.good += 1;
        if (w.good > 5) {
          w.fails = 0;
        }
        return;
      }
      w.still += 1;
      w.good = 0;
      if (w.cooldown > 0) {
        w.cooldown -= 1;
        return;
      }
      const loading = el.networkState === 2;
      const limit = el.error ? 1 : el.paused ? PAUSED_LIMIT : loading ? LOADING_LIMIT : STALLED_LIMIT;
      if (w.still >= limit) {
        this._recover();
      }
    }

    _recover() {
      const el = this._el;
      const w = this._watch;
      w.fails += 1;
      w.cooldown = Math.min(15, w.fails * 2);
      w.still = 0;
      if (el.paused && !el.error) {
        this._resume();
        return;
      }
      if (w.fails === 1) {
        this._load(this._track, Math.max(w.time, 0));
        return;
      }
      // Continua falhando: prefere uma música que já está baixada
      const saved = PLAYLISTS[this.phase].tracks.filter((track) => this._ready[track.src]);
      const next = saved.length ? pickTrack(saved) : this._draw(this.phase);
      this._load(next, next.start || 0);
    }

    _resume() {
      if (!this.enabled || !this.currentSrc || document.hidden) {
        return;
      }
      const src = this.currentSrc;
      const started = this._el.play();
      if (!started || typeof started.then !== "function") {
        this._onStarted();
        return;
      }
      started.then(
        () => {
          if (this.currentSrc === src) {
            this._onStarted();
          }
        },
        (err) => {
          // Navegadores bloqueiam som antes do primeiro toque/tecla: espera por ele.
          if (err && err.name === "NotAllowedError" && this.enabled) {
            this._waitForGesture(true);
          }
        }
      );
    }

    _onStarted() {
      this._waitForGesture(false);
      if (!this.enabled || !this.currentSrc) {
        this._el.pause();
        return;
      }
      if (this._changing) {
        return;
      }
      this._fadeTo(PLAYLISTS[this.phase].volume, FADE_IN_MS);
      this._prepareNext();
    }

    _waitForGesture(wait) {
      if (this._waitingGesture === wait) {
        return;
      }
      this._waitingGesture = wait;
      const method = wait ? "addEventListener" : "removeEventListener";
      for (let i = 0; i < UNLOCK_EVENTS.length; i++) {
        window[method](UNLOCK_EVENTS[i], this._boundUnlock, true);
      }
    }

    _stop() {
      this._clearFade();
      this._waitForGesture(false);
      this._changing = false;
      this.currentSrc = null;
      this._el.pause();
    }

    _clearFade() {
      if (this._fadeTimer !== null) {
        window.clearInterval(this._fadeTimer);
        this._fadeTimer = null;
      }
    }

    _fadeTo(target, duration, onDone) {
      this._clearFade();
      const from = this._el.volume;
      const startedAt = performance.now();
      this._fadeTimer = window.setInterval(() => {
        const t = Math.min(1, (performance.now() - startedAt) / duration);
        this._el.volume = Math.max(0, Math.min(1, from + (target - from) * t));
        if (t >= 1) {
          this._clearFade();
          if (onDone) {
            onDone();
          }
        }
      }, FADE_STEP_MS);
    }
  }

  MK.MusicPlayer = MusicPlayer;
})((window.MortalKode = window.MortalKode || {}));
