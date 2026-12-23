(function (MK) {
  "use strict";

  function createRect(x, y, w, h) {
    return { x: x, y: y, w: w, h: h };
  }

  /** Equivalente a Rect2.intersects(other) da Godot (sem include_borders). */
  function rectsIntersect(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  /**
   * Resolve movimento vertical/horizontal contra o StaticBody2D do chão
   * definido em src/Main.gd (centro em (320, 320), tamanho (1280, 40)).
   */
  function moveAndCollideFloor(body, halfW, halfH, delta, floor) {
    const prevBottom = body.y + halfH;
    body.x += body.velocity.x * delta;
    body.y += body.velocity.y * delta;

    const overlapsX = body.x + halfW > floor.left && body.x - halfW < floor.right;
    const nextBottom = body.y + halfH;

    if (
      overlapsX &&
      body.velocity.y >= 0.0 &&
      nextBottom >= floor.top &&
      prevBottom <= floor.top + 20.0
    ) {
      body.y = floor.top - halfH;
      body.velocity.y = 0.0;
      body.isOnFloor = true;
    } else {
      body.isOnFloor = false;
    }
  }

  MK.Collision = Object.freeze({
    createRect: createRect,
    rectsIntersect: rectsIntersect,
    moveAndCollideFloor: moveAndCollideFloor
  });
})(window.MortalKode = window.MortalKode || {});
