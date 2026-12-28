(function (MK) {
  "use strict";

  /** Imagens avulsas da arena (objetos, itens, bichos), carregadas sob demanda. */
  const BASE = "assets/objetos/";
  const cache = new Map();

  /** Devolve a imagem pronta para desenhar ou null enquanto ela carrega. */
  function get(name) {
    let entry = cache.get(name);
    if (!entry) {
      entry = { img: null };
      cache.set(name, entry);
      if (MK.CharacterLoader) {
        const slot = entry;
        MK.CharacterLoader.loadImage(BASE + name + ".png").then(function (res) {
          if (res.ok) {
            slot.img = res.img;
          } else {
            cache.delete(name);
          }
        });
      }
    }
    return entry.img;
  }

  /** Desenha com a base (pés) em x,y. opts: flip, scale, rot, alpha. */
  function draw(ctx, name, x, y, opts) {
    const img = get(name);
    if (!img) {
      return false;
    }
    const o = opts || {};
    const scale = o.scale || 1;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.alpha !== undefined) {
      ctx.globalAlpha *= o.alpha;
    }
    ctx.translate(Math.round(x), Math.round(y));
    if (o.flip) {
      ctx.scale(-1, 1);
    }
    if (o.rot) {
      ctx.translate(0, -h * 0.5);
      ctx.rotate(o.rot);
      ctx.translate(0, h * 0.5);
    }
    ctx.drawImage(img, Math.round(-w * 0.5), Math.round(-h), Math.round(w), Math.round(h));
    ctx.restore();
    return true;
  }

  function preload(names) {
    names.forEach(get);
  }

  /** Texto pixelado com contorno, no padrão da HUD. */
  function text(ctx, str, x, y, opts) {
    const o = opts || {};
    ctx.save();
    ctx.font = (o.size || 8) + "px 'Press Start 2P', 'Courier New', monospace";
    ctx.textAlign = o.align || "center";
    ctx.textBaseline = "middle";
    if (o.alpha !== undefined) {
      ctx.globalAlpha *= Math.max(0, o.alpha);
    }
    if (o.outline !== false) {
      ctx.lineJoin = "round";
      ctx.lineWidth = o.outlineWidth || 4;
      ctx.strokeStyle = o.outlineColor || "#141013";
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff6d6";
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  MK.Sprites = Object.freeze({ get: get, draw: draw, preload: preload, text: text });
})((window.MortalKode = window.MortalKode || {}));
