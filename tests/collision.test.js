"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadGameModules } = require("./helpers");

const { MK } = loadGameModules(["js/collision.js"]);
const Collision = MK.Collision;

test("Collision.rectsIntersect detecta sobreposicao e ignora borda tangente", () => {
  const a = Collision.createRect(10, 10, 40, 40);
  const overlapping = Collision.createRect(30, 25, 40, 40);
  const touchingEdge = Collision.createRect(50, 10, 40, 40);
  const farAway = Collision.createRect(200, 200, 20, 20);

  assert.equal(Collision.rectsIntersect(a, overlapping), true);
  assert.equal(Collision.rectsIntersect(a, touchingEdge), false);
  assert.equal(Collision.rectsIntersect(a, farAway), false);
});

test("Collision.moveAndCollideFloor aterrissa lutador ao cruzar o chao", () => {
  const floor = { left: -320, right: 960, top: 300 };
  const body = { x: 200, y: 248, velocity: { x: 60, y: 120 }, isOnFloor: false };

  Collision.moveAndCollideFloor(body, 23, 48, 0.1, floor);

  assert.equal(body.isOnFloor, true);
  assert.equal(body.y, floor.top - 48);
  assert.equal(body.velocity.y, 0);
  assert.equal(body.x, 206);
});

test("Collision.moveAndCollideFloor mantem isOnFloor=false durante pulo para cima", () => {
  const floor = { left: -320, right: 960, top: 300 };
  const body = { x: 200, y: 252, velocity: { x: 0, y: -500 }, isOnFloor: true };

  Collision.moveAndCollideFloor(body, 23, 48, 0.05, floor);

  assert.equal(body.isOnFloor, false);
  assert.equal(body.y, 227);
  assert.equal(body.velocity.y, -500);
});

test("Collision.moveAndCollideFloor nao prende corpo fora dos limites horizontais do chao", () => {
  const floor = { left: 0, right: 100, top: 300 };
  const body = { x: 250, y: 250, velocity: { x: 0, y: 100 }, isOnFloor: false };

  Collision.moveAndCollideFloor(body, 20, 48, 0.1, floor);

  assert.equal(body.isOnFloor, false);
  assert.equal(body.y, 260);
});
