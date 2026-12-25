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
   */
  const PLAYLISTS = Object.freeze({
    intro: Object.freeze({
      volume: 0.35,
      avoidRepeat: false,
      tracks: Object.freeze([
        Object.freeze({ src: "assets/sonoros/8-bit_track.mp3", weight: 70 }),
        Object.freeze({ src: "assets/sonoros/music_introduction.mp3", weight: 30 })
      ])
    }),
    battle: Object.freeze({
      volume: 0.2,
      avoidRepeat: true,
      tracks: Object.freeze([
        Object.freeze({ src: "assets/sonoros/battle1.mp3", weight: 1 }),
        Object.freeze({ src: "assets/sonoros/battle2.mp3", weight: 1 }),
        Object.freeze({ src: "assets/sonoros/asphalt-authority-batte3.mp3", weight: 1 })
      ])
    })
  });

  const FADE_OUT_MS = 350;
  const FADE_IN_MS = 500;
  const FADE_STEP_MS = 25;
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

      this._el = new Audio();
      this._el.preload = "auto";
      this._el.addEventListener("ended", () => this._playNext());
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
        this._fadeTo(0, FADE_OUT_MS, () => this._playNext());
      }
    }

    _playNext() {
      const list = PLAYLISTS[this.phase];
      if (!this.enabled || !list) {
        return;
      }
      let options = list.tracks;
      if (list.avoidRepeat && options.length > 1) {
        const last = this._lastSrc[this.phase];
        options = options.filter((track) => track.src !== last);
      }
      const track = pickTrack(options);
      if (!track) {
        return;
      }
      this._lastSrc[this.phase] = track.src;
      this.currentSrc = track.src;
      this._clearFade();
      this._el.src = track.src;
      this._el.volume = 0;
      this._resume();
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
      this._fadeTo(PLAYLISTS[this.phase].volume, FADE_IN_MS);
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
