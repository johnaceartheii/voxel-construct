/* Player AABB collision and movement. No THREE.js or DOM dependency. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var PLAYER_HEIGHT = 1.8;
  var PLAYER_RADIUS = 0.3;
  var EYE_HEIGHT = 1.62;
  var GRAVITY = 24;
  var JUMP_SPEED = 8;
  var WALK_SPEED = 4.5;
  var FLY_SPEED = 10;

  function solidAt(world, x, y, z) {
    return VC.isSolid(world.getBlock(x, y, z));
  }

  function collidesBox(world, px, py, pz, radius, height) {
    var eps = 1e-9;
    var minX = Math.floor(px - radius);
    var maxX = Math.floor(px + radius - eps);
    var minY = Math.floor(py + eps);
    var maxY = Math.floor(py + height - eps);
    var minZ = Math.floor(pz - radius);
    var maxZ = Math.floor(pz + radius - eps);
    for (var x = minX; x <= maxX; x++)
      for (var y = minY; y <= maxY; y++)
        for (var z = minZ; z <= maxZ; z++)
          if (solidAt(world, x, y, z)) return true;
    return false;
  }

  function collides(world, px, py, pz) {
    return collidesBox(world, px, py, pz, PLAYER_RADIUS, PLAYER_HEIGHT);
  }

  function clampToWorld(p) {
    var lo = PLAYER_RADIUS, hiX = VC.SX - PLAYER_RADIUS, hiZ = VC.SZ - PLAYER_RADIUS;
    p.x = Math.max(lo, Math.min(hiX, p.x));
    p.z = Math.max(lo, Math.min(hiZ, p.z));
  }

  function moveHorizontal(world, p, axis, amount, canStep) {
    if (amount === 0) return;
    var old = p[axis];
    p[axis] += amount;
    clampToWorld(p);
    if (!collides(world, p.x, p.y, p.z)) return;
    if (canStep &&
        !collides(world, p.x, p.y + 1, p.z) &&
        !collides(world, old, p.y + 1, p.z)) {
      p.y += 1;
      return;
    }
    p[axis] = old;
    if (axis === 'x') p.vx = 0; else p.vz = 0;
  }

  function moveVertical(world, p, dt) {
    var dy = p.vy * dt;
    var steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.4));
    var step = dy / steps;
    for (var i = 0; i < steps; i++) {
      p.y += step;
      if (!collides(world, p.x, p.y, p.z)) continue;
      if (step < 0) {
        p.y = Math.ceil(p.y - 1e-9);
        p.onGround = true;
      } else {
        p.y -= step;
      }
      p.vy = 0;
      return;
    }
  }

  // p: {x,y,z,vx,vy,vz,onGround,yaw}
  // input: {forward, strafe, jump, down, sneaking, flying, inWater}
  function movePlayer(world, p, dt, input) {
    var speed = input.flying ? FLY_SPEED : (input.inWater ? 3 : (input.sneaking ? 1.5 : WALK_SPEED));
    var sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    var mx = -sin * input.forward + cos * input.strafe;
    var mz = -cos * input.forward - sin * input.strafe;
    var len = Math.sqrt(mx * mx + mz * mz);
    if (len > 0) { mx /= len; mz /= len; }
    p.vx = mx * speed;
    p.vz = mz * speed;

    var wasOnGround = p.onGround;
    if (input.flying) {
      p.vy = (input.jump ? 1 : 0) * speed - (input.down ? 1 : 0) * speed;
      p.onGround = false;
    } else if (input.inWater) {
      p.vy -= 6 * dt;
      if (p.vy < -2) p.vy = -2;
      if (input.jump) p.vy = 3.5;
      p.onGround = false;
    } else {
      p.vy -= GRAVITY * dt;
      if (p.vy < -30) p.vy = -30;
      if (input.jump && wasOnGround) {
        p.vy = JUMP_SPEED;
        p.onGround = false;
      }
    }

    if (!input.flying && !input.inWater) p.onGround = false;
    moveHorizontal(world, p, 'x', p.vx * dt, wasOnGround && !input.inWater && !input.flying);
    moveHorizontal(world, p, 'z', p.vz * dt, wasOnGround && !input.inWater && !input.flying);
    moveVertical(world, p, dt);
  }

  function fallDamage(peakY, landingY) {
    var dist = peakY - landingY;
    return dist > 3 ? Math.floor(dist - 3) : 0;
  }

  VC.Physics = {
    collides: collides,
    collidesBox: collidesBox,
    movePlayer: movePlayer,
    fallDamage: fallDamage,
    PLAYER_HEIGHT: PLAYER_HEIGHT,
    PLAYER_RADIUS: PLAYER_RADIUS,
    EYE_HEIGHT: EYE_HEIGHT
  };
})();
