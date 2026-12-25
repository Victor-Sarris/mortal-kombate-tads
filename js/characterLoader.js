(function (MK) {
  "use strict";

  const _imageCache = new Map();

  function loadImage(src) {
    if (!src || typeof src !== "string") {
      return Promise.resolve({
        ok: false,
        src: src || "",
        img: null,
        width: 0,
        height: 0
      });
    }

    if (_imageCache.has(src)) {
      return _imageCache.get(src);
    }

    const promise = new Promise(function (resolve) {
      const img = new Image();
      img.decoding = "async";

      img.onload = function () {
        resolve({
          ok: true,
          src: src,
          img: img,
          width: img.naturalWidth,
          height: img.naturalHeight
        });
      };

      img.onerror = function () {
        // Falha não fica em cache: a próxima luta tenta baixar de novo
        _imageCache.delete(src);
        resolve({
          ok: false,
          src: src,
          img: null,
          width: 0,
          height: 0
        });
      };

      img.src = src;
    });

    _imageCache.set(src, promise);
    return promise;
  }

  function pickFirstIdleFrame(entry) {
    if (
      entry &&
      entry.animations &&
      Array.isArray(entry.animations.idle) &&
      entry.animations.idle.length > 0
    ) {
      return entry.animations.idle[0];
    }
    return null;
  }

  function loadCharacterPortrait(entry) {
    if (!entry) {
      return Promise.resolve({ ok: false, src: "", img: null, width: 0, height: 0 });
    }
    const candidates = [];
    if (entry.portrait) {
      candidates.push(entry.portrait);
    }
    const idleFirst = pickFirstIdleFrame(entry);
    if (idleFirst && candidates.indexOf(idleFirst) === -1) {
      candidates.push(idleFirst);
    }
    return loadFirstAvailable(candidates);
  }

  function loadCharacterPreview(entry) {
    if (!entry) {
      return Promise.resolve({ ok: false, src: "", img: null, width: 0, height: 0 });
    }
    const candidates = [];
    if (entry.preview) {
      candidates.push(entry.preview);
    }
    const idleFirst = pickFirstIdleFrame(entry);
    if (idleFirst && candidates.indexOf(idleFirst) === -1) {
      candidates.push(idleFirst);
    }
    if (entry.portrait && candidates.indexOf(entry.portrait) === -1) {
      candidates.push(entry.portrait);
    }
    return loadFirstAvailable(candidates);
  }

  function loadFirstAvailable(paths) {
    let idx = 0;
    function next() {
      if (idx >= paths.length) {
        return Promise.resolve({
          ok: false,
          src: paths[0] || "",
          img: null,
          width: 0,
          height: 0
        });
      }
      const path = paths[idx++];
      return loadImage(path).then(function (res) {
        return res.ok ? res : next();
      });
    }
    return next();
  }

  function loadAnimationFrames(framePaths) {
    if (!Array.isArray(framePaths) || framePaths.length === 0) {
      return Promise.resolve({
        total: 0,
        loaded: 0,
        missing: 0,
        frames: []
      });
    }

    const tasks = [];
    for (let i = 0; i < framePaths.length; i++) {
      tasks.push(loadImage(framePaths[i]));
    }

    return Promise.all(tasks).then(function (results) {
      const frames = [];
      let missing = 0;
      for (let i = 0; i < results.length; i++) {
        if (results[i].ok) {
          frames.push(results[i].img);
        } else {
          missing += 1;
        }
      }
      return {
        total: framePaths.length,
        loaded: frames.length,
        missing: missing,
        frames: frames
      };
    });
  }

  function loadCharacterAssets(entry) {
    if (!entry) {
      return Promise.resolve(null);
    }

    const animDef = entry.animations && typeof entry.animations === "object"
      ? entry.animations
      : {};
    const animKeys = Object.keys(animDef);

    const portraitTask = loadCharacterPortrait(entry);
    const previewTask = loadCharacterPreview(entry);
    const animTasks = [];

    for (let i = 0; i < animKeys.length; i++) {
      const key = animKeys[i];
      animTasks.push(
        loadAnimationFrames(animDef[key]).then(function (pack) {
          return { key: key, pack: pack };
        })
      );
    }

    return Promise.all([portraitTask, previewTask, Promise.all(animTasks)]).then(
      function (values) {
        const portraitRes = values[0];
        const previewRes = values[1];
        const animResults = values[2];

        const animations = {};
        let totalDeclared = 0;
        let totalLoaded = 0;
        let totalMissing = 0;

        if (entry.portrait) {
          totalDeclared += 1;
          if (portraitRes.ok) {
            totalLoaded += 1;
          } else {
            totalMissing += 1;
          }
        }
        if (entry.preview) {
          totalDeclared += 1;
          if (previewRes.ok) {
            totalLoaded += 1;
          } else {
            totalMissing += 1;
          }
        }

        for (let i = 0; i < animResults.length; i++) {
          const item = animResults[i];
          animations[item.key] = item.pack.frames;
          totalDeclared += item.pack.total;
          totalLoaded += item.pack.loaded;
          totalMissing += item.pack.missing;
        }

        return {
          id: entry.id,
          portrait: portraitRes.ok ? portraitRes.img : null,
          portraitSrc: portraitRes.ok ? portraitRes.src : null,
          preview: previewRes.ok ? previewRes.img : null,
          previewSrc: previewRes.ok ? previewRes.src : null,
          animations: animations,
          stats: {
            totalDeclared: totalDeclared,
            totalLoaded: totalLoaded,
            totalMissing: totalMissing
          },
          ready: true
        };
      }
    );
  }

  function preloadRosterPortraits(entries, onEntryLoaded) {
    if (!Array.isArray(entries) || entries.length === 0) {
      return Promise.resolve([]);
    }
    const tasks = entries.map(function (entry) {
      return Promise.all([
        loadCharacterPortrait(entry),
        loadCharacterPreview(entry)
      ]).then(function (pair) {
        const payload = {
          entry: entry,
          portrait: pair[0],
          preview: pair[1]
        };
        if (typeof onEntryLoaded === "function") {
          onEntryLoaded(payload);
        }
        return payload;
      });
    });
    return Promise.all(tasks);
  }

  function clearCache() {
    _imageCache.clear();
  }

  MK.CharacterLoader = Object.freeze({
    loadImage: loadImage,
    loadCharacterPortrait: loadCharacterPortrait,
    loadCharacterPreview: loadCharacterPreview,
    loadAnimationFrames: loadAnimationFrames,
    loadCharacterAssets: loadCharacterAssets,
    preloadRosterPortraits: preloadRosterPortraits,
    clearCache: clearCache
  });
})((window.MortalKode = window.MortalKode || {}));
