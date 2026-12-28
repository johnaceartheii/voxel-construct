(function () {
  'use strict';

  var BLOCK = 50;
  var WORLD_RADIUS = 10;
  var WORLD_MIN = -WORLD_RADIUS;
  var WORLD_MAX = WORLD_RADIUS - 1;
  var MAX_BUILD_HEIGHT = 24;
  var SEA_LEVEL = 3;
  var SAVE_KEY = 'voxel-construct.world.v2';

  var PLAYER_HEIGHT = 1.8;
  var PLAYER_RADIUS = 0.3;
  var EYE_HEIGHT = 1.62;
  var GRAVITY = 24;
  var JUMP_SPEED = 8;
  var WALK_SPEED = 4.5;
  var REACH = 6;
  var MOUSE_SENS = 0.0022;
  var PITCH_LIMIT = Math.PI / 2 - 0.01;

  var TYPE = { GRASS: 0, DIRT: 1, WOOD: 2, LEAVES: 3, WATER: 4, STONE: 5, SAND: 6, BRICK: 7 };

  function imageFace(src) {
    return new voxelcss.ImageFace(src);
  }

  function textureMesh(top, bottom, side) {
    return new voxelcss.Mesh({
      top: imageFace(top),
      bottom: imageFace(bottom || top),
      front: imageFace(side || top),
      back: imageFace(side || top),
      left: imageFace(side || top),
      right: imageFace(side || top)
    });
  }

  function colorMesh(hex) {
    return new voxelcss.Mesh(new voxelcss.ColorFace(hex));
  }

  var BLOCKS = [
    { name: 'Grass',  mesh: textureMesh('res/grass/top.png', 'res/grass/bottom.png', 'res/grass/side.png'), icon: 'res/grass/top.png' },
    { name: 'Dirt',   mesh: textureMesh('res/dirt/main.png'),  icon: 'res/dirt/main.png' },
    { name: 'Wood',   mesh: textureMesh('res/tree/rings.png', null, 'res/tree/bark.png'), icon: 'res/tree/bark.png' },
    { name: 'Leaves', mesh: textureMesh('res/tree/leaves.png'), icon: 'res/tree/leaves.png' },
    { name: 'Water',  mesh: textureMesh('res/water/main.png'), icon: 'res/water/main.png' },
    { name: 'Stone',  mesh: colorMesh('#8f8f8f'), color: '#8f8f8f' },
    { name: 'Sand',   mesh: colorMesh('#e6d8a8'), color: '#e6d8a8' },
    { name: 'Brick',  mesh: colorMesh('#9c4a3c'), color: '#9c4a3c' }
  ];

  function isSolid(type) {
    return type !== TYPE.WATER;
  }

  // ---------- seeded noise ----------

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function makeNoise2D(rand) {
    var perm = [];
    var i;
    for (i = 0; i < 256; i++) perm.push(i);
    for (i = 255; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    }
    function hash(ix, iz) {
      return perm[(perm[ix & 255] + (iz & 255)) & 255] / 255;
    }
    function smooth(t) { return t * t * (3 - 2 * t); }
    return function (x, z) {
      var x0 = Math.floor(x), z0 = Math.floor(z);
      var fx = smooth(x - x0), fz = smooth(z - z0);
      var v00 = hash(x0, z0), v10 = hash(x0 + 1, z0);
      var v01 = hash(x0, z0 + 1), v11 = hash(x0 + 1, z0 + 1);
      return v00 + (v10 - v00) * fx + (v01 - v00) * fz + (v00 - v10 - v01 + v11) * fx * fz;
    };
  }

  function fbm(noise, x, z, octaves) {
    var sum = 0, amp = 1, freq = 1, norm = 0;
    for (var i = 0; i < octaves; i++) {
      sum += noise(x * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }

  // ---------- procedural terrain ----------

  function generateWorld(seed) {
    var rand = mulberry32(seed);
    var noise = makeNoise2D(rand);
    var data = [];
    var heights = {};
    var trees = [];
    var x, y, z;

    function set(bx, by, bz, type) {
      if (bx < WORLD_MIN || bx > WORLD_MAX || bz < WORLD_MIN || bz > WORLD_MAX) return;
      if (by < 0 || by > MAX_BUILD_HEIGHT) return;
      data.push([bx, by, bz, type]);
    }

    for (x = WORLD_MIN; x <= WORLD_MAX; x++) {
      for (z = WORLD_MIN; z <= WORLD_MAX; z++) {
        var n = fbm(noise, x * 0.15, z * 0.15, 4);
        var h = Math.max(1, Math.min(5, 1 + Math.floor(n * 5)));
        heights[x + ',' + z] = h;
        var topType = h <= SEA_LEVEL ? TYPE.SAND : TYPE.GRASS;
        for (y = 0; y < h; y++) {
          var type = y === h - 1 ? topType : (y >= h - 4 ? TYPE.DIRT : TYPE.STONE);
          set(x, y, z, type);
        }
        for (y = h; y < SEA_LEVEL; y++) {
          set(x, y, z, TYPE.WATER);
        }
      }
    }

    for (x = WORLD_MIN + 2; x <= WORLD_MAX - 2; x++) {
      for (z = WORLD_MIN + 2; z <= WORLD_MAX - 2; z++) {
        var th = heights[x + ',' + z];
        if (th <= SEA_LEVEL || rand() > 0.05) continue;
        var tooClose = trees.some(function (t) {
          return Math.max(Math.abs(t[0] - x), Math.abs(t[1] - z)) < 4;
        });
        if (tooClose) continue;
        trees.push([x, z]);
        var trunkH = 3 + Math.floor(rand() * 2);
        var base = th;
        for (var i = 0; i < trunkH; i++) set(x, base + i, z, TYPE.WOOD);
        var leafBase = base + trunkH - 2;
        for (var dy = 0; dy <= 2; dy++) {
          var radius = dy === 2 ? 1 : 2;
          for (var dx = -radius; dx <= radius; dx++) {
            for (var dz = -radius; dz <= radius; dz++) {
              if (Math.abs(dx) === radius && Math.abs(dz) === radius) continue;
              var lx = x + dx, lz = z + dz, ly = leafBase + dy;
              var existing = data.some(function (b) { return b[0] === lx && b[1] === ly && b[2] === lz; });
              if (!existing) set(lx, ly, lz, TYPE.LEAVES);
            }
          }
        }
      }
    }

    return { v: 2, seed: seed, blocks: data };
  }

  // ---------- state ----------

  var scene;
  var lightSource;
  var gameEl;
  var mode = 'orbit';
  var seed = 0;
  var blocks = new Map();
  var selected = 0;
  var rafId = null;
  var lastTime = 0;
  var keys = { w: false, a: false, s: false, d: false, space: false };
  var player = { x: 0.5, y: 12, z: 0.5, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0, initialized: false };

  function blockKey(x, y, z) { return x + ',' + y + ',' + z; }
  function getBlock(x, y, z) { return blocks.get(blockKey(x, y, z)); }

  function neighborExists(x, y, z) {
    if (y < 0) return true;
    if (x < WORLD_MIN || x > WORLD_MAX || z < WORLD_MIN || z > WORLD_MAX) return false;
    return !!getBlock(x, y, z);
  }

  function isExposed(x, y, z) {
    return !neighborExists(x, y + 1, z) || !neighborExists(x, y - 1, z) ||
           !neighborExists(x + 1, y, z) || !neighborExists(x - 1, y, z) ||
           !neighborExists(x, y, z + 1) || !neighborExists(x, y, z - 1);
  }

  function renderBlock(b) {
    if (b.voxel || !isExposed(b.x, b.y, b.z)) return;
    b.voxel = new voxelcss.Voxel(
      (b.x + 0.5) * BLOCK, (b.y + 0.5) * BLOCK, (b.z + 0.5) * BLOCK, BLOCK,
      { mesh: BLOCKS[b.type].mesh }
    );
    b.voxel.getDomElement()._block = b;
    b.voxel.addToScene(scene);
    if (scene.getLightSources().length === 0) {
      b.voxel.updateLightSource([lightSource]);
    }
  }

  function unrenderBlock(b) {
    if (!b.voxel) return;
    b.voxel.removeFromScene();
    b.voxel = null;
  }

  function refreshAround(x, y, z) {
    var offsets = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (var i = 0; i < offsets.length; i++) {
      var b = getBlock(x + offsets[i][0], y + offsets[i][1], z + offsets[i][2]);
      if (!b) continue;
      if (isExposed(b.x, b.y, b.z)) renderBlock(b);
      else unrenderBlock(b);
    }
  }

  function placeBlock(x, y, z, type) {
    if (x < WORLD_MIN || x > WORLD_MAX || z < WORLD_MIN || z > WORLD_MAX) return false;
    if (y < 0 || y > MAX_BUILD_HEIGHT || getBlock(x, y, z)) return false;
    var b = { x: x, y: y, z: z, type: type, voxel: null };
    blocks.set(blockKey(x, y, z), b);
    renderBlock(b);
    refreshAround(x, y, z);
    saveWorld();
    updateCount();
    return true;
  }

  function removeBlock(x, y, z) {
    var b = getBlock(x, y, z);
    if (!b) return false;
    blocks.delete(blockKey(x, y, z));
    unrenderBlock(b);
    refreshAround(x, y, z);
    saveWorld();
    updateCount();
    return true;
  }

  function updateCount() {
    document.getElementById('block-count').textContent = String(blocks.size);
  }

  // ---------- persistence ----------

  function saveWorld() {
    var data = [];
    blocks.forEach(function (b) { data.push([b.x, b.y, b.z, b.type]); });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, seed: seed, blocks: data }));
  }

  function loadWorld() {
    var raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.v === 2 && Array.isArray(parsed.blocks)) return parsed;
    } catch (e) { /* corrupt save */ }
    return null;
  }

  function rebuildWorld(data) {
    blocks.forEach(function (b) { unrenderBlock(b); });
    blocks.clear();
    data.blocks.forEach(function (arr) {
      var b = { x: arr[0], y: arr[1], z: arr[2], type: arr[3], voxel: null };
      blocks.set(blockKey(b.x, b.y, b.z), b);
    });
    seed = data.seed;
    blocks.forEach(renderBlock);
    saveWorld();
    updateCount();
  }

  // ---------- raycasting (Amanatides & Woo DDA) ----------

  function raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    var x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    var stepX = dx > 0 ? 1 : (dx < 0 ? -1 : 0);
    var stepY = dy > 0 ? 1 : (dy < 0 ? -1 : 0);
    var stepZ = dz > 0 ? 1 : (dz < 0 ? -1 : 0);
    var tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
    var tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
    var tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity;
    var tMaxX = stepX > 0 ? (x + 1 - ox) / dx : (stepX < 0 ? (ox - x) / -dx : Infinity);
    var tMaxY = stepY > 0 ? (y + 1 - oy) / dy : (stepY < 0 ? (oy - y) / -dy : Infinity);
    var tMaxZ = stepZ > 0 ? (z + 1 - oz) / dz : (stepZ < 0 ? (oz - z) / -dz : Infinity);
    var nx = 0, ny = 0, nz = 0, t = 0;

    while (t <= maxDist) {
      var b = getBlock(x, y, z);
      if (b) return { x: x, y: y, z: z, nx: nx, ny: ny, nz: nz, block: b };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  }

  // ---------- first-person camera math ----------

  function rotateX(v, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: v.x, y: c * v.y - s * v.z, z: s * v.y + c * v.z };
  }
  function rotateY(v, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: c * v.x + s * v.z, y: v.y, z: -s * v.x + c * v.z };
  }
  function rotateZ(v, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: c * v.x - s * v.y, y: s * v.x + c * v.y, z: v.z };
  }

  function lookDir() {
    var cp = Math.cos(player.pitch), sp = Math.sin(player.pitch);
    return {
      x: -Math.sin(player.yaw) * cp,
      y: sp,
      z: -Math.cos(player.yaw) * cp
    };
  }

  function eyePosition() {
    return { x: player.x, y: player.y + EYE_HEIGHT, z: player.z };
  }

  function updateFPCamera() {
    scene.setRotation(player.pitch, -player.yaw, 0);
    var eye = eyePosition();
    var css = { x: eye.x * BLOCK, y: -eye.y * BLOCK, z: eye.z * BLOCK };
    var r = rotateX(rotateY(css, -player.yaw), player.pitch);
    scene.setPan(-r.x, -r.y, -r.z);
  }

  function resetOrbitCamera() {
    var rx = -Math.PI / 8, ry = Math.PI / 4;
    scene.setRotation(rx, ry, 0);
    scene.setZoom(0.8);
    var center = { x: 0, y: -2 * BLOCK, z: 0 };
    var r = rotateX(rotateY(rotateZ(center, 0), ry), rx);
    scene.setPan(-r.x, -r.y, -r.z);
  }

  // ---------- player physics ----------

  function solidAt(x, y, z) {
    var b = getBlock(x, y, z);
    return !!b && isSolid(b.type);
  }

  function collides(px, py, pz) {
    var eps = 1e-9;
    var minX = Math.floor(px - PLAYER_RADIUS);
    var maxX = Math.floor(px + PLAYER_RADIUS - eps);
    var minY = Math.floor(py + eps);
    var maxY = Math.floor(py + PLAYER_HEIGHT - eps);
    var minZ = Math.floor(pz - PLAYER_RADIUS);
    var maxZ = Math.floor(pz + PLAYER_RADIUS - eps);
    for (var x = minX; x <= maxX; x++)
      for (var y = minY; y <= maxY; y++)
        for (var z = minZ; z <= maxZ; z++)
          if (solidAt(x, y, z)) return true;
    return false;
  }

  function clampToWorld() {
    var lo = WORLD_MIN + PLAYER_RADIUS;
    var hi = WORLD_MAX + 1 - PLAYER_RADIUS;
    player.x = Math.max(lo, Math.min(hi, player.x));
    player.z = Math.max(lo, Math.min(hi, player.z));
  }

  function moveHorizontal(axis, amount) {
    if (amount === 0) return;
    var old = player[axis];
    player[axis] += amount;
    clampToWorld();
    if (!collides(player.x, player.y, player.z)) return;
    if (player.onGround &&
        !collides(player.x, player.y + 1, player.z) &&
        !collides(old, player.y + 1, player.z)) {
      player.y += 1;
      return;
    }
    player[axis] = old;
    if (axis === 'x') player.vx = 0; else player.vz = 0;
  }

  function moveVertical(dt) {
    var dy = player.vy * dt;
    var steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.4));
    var step = dy / steps;
    for (var i = 0; i < steps; i++) {
      player.y += step;
      if (!collides(player.x, player.y, player.z)) continue;
      if (step < 0) {
        player.y = Math.ceil(player.y - 1e-9);
        player.onGround = true;
      } else {
        player.y -= step;
      }
      player.vy = 0;
      return;
    }
  }

  function updatePlayer(dt) {
    var forward = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    var strafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    var sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    var mx = -sin * forward + cos * strafe;
    var mz = -cos * forward - sin * strafe;
    var len = Math.sqrt(mx * mx + mz * mz);
    if (len > 0) { mx /= len; mz /= len; }
    player.vx = mx * WALK_SPEED;
    player.vz = mz * WALK_SPEED;
    player.vy -= GRAVITY * dt;
    if (player.vy < -30) player.vy = -30;
    if (keys.space && player.onGround) {
      player.vy = JUMP_SPEED;
      player.onGround = false;
    }

    player.onGround = false;
    moveHorizontal('x', player.vx * dt);
    moveHorizontal('z', player.vz * dt);
    moveVertical(dt);

    if (player.y < -10) respawnPlayer();
  }

  function columnTop(x, z) {
    for (var y = MAX_BUILD_HEIGHT; y >= 0; y--) {
      if (solidAt(x, y, z)) return y + 1;
    }
    return 0;
  }

  function respawnPlayer() {
    for (var r = 0; r <= WORLD_RADIUS; r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          var x = dx, z = dz;
          if (x < WORLD_MIN || x > WORLD_MAX || z < WORLD_MIN || z > WORLD_MAX) continue;
          var top = columnTop(x, z);
          if (top > SEA_LEVEL) {
            player.x = x + 0.5;
            player.y = top + 0.2;
            player.z = z + 0.5;
            player.vx = player.vy = player.vz = 0;
            player.initialized = true;
            return;
          }
        }
      }
    }
    player.x = 0.5; player.y = 12; player.z = 0.5;
    player.initialized = true;
  }

  function intersectsPlayer(bx, by, bz) {
    return bx < player.x + PLAYER_RADIUS && bx + 1 > player.x - PLAYER_RADIUS &&
           by < player.y + PLAYER_HEIGHT && by + 1 > player.y &&
           bz < player.z + PLAYER_RADIUS && bz + 1 > player.z - PLAYER_RADIUS;
  }

  // ---------- game loop ----------

  function frame(t) {
    if (mode !== 'fp') return;
    var dt = Math.min((t - lastTime) / 1000, 0.05);
    lastTime = t;
    updatePlayer(dt);
    updateFPCamera();
    rafId = requestAnimationFrame(frame);
  }

  // ---------- mode switching ----------

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    if (m === 'fp') {
      scene.disableOrbit();
      scene.disablePan();
      scene.disableZoom();
      scene.setZoom(1);
      scene.removeLightSource(lightSource);
      if (!player.initialized) respawnPlayer();
      updateFPCamera();
      var request = gameEl.requestPointerLock();
      if (request && request.catch) request.catch(function () { /* click to lock */ });
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    } else {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      if (document.pointerLockElement) document.exitPointerLock();
      scene.enableOrbit();
      scene.enablePan();
      scene.enableZoom();
      scene.addLightSource(lightSource);
      resetOrbitCamera();
    }
    updateUI();
  }

  function updateUI() {
    var fp = mode === 'fp';
    document.getElementById('crosshair').classList.toggle('visible', fp);
    document.getElementById('controls-orbit').classList.toggle('hidden', fp);
    document.getElementById('controls-fp').classList.toggle('hidden', !fp);
    document.getElementById('mode-toggle').textContent = fp ? 'Switch to orbit (F)' : 'Enter first person (F)';
  }

  // ---------- hotbar ----------

  function selectBlock(index) {
    selected = index;
    var slots = document.querySelectorAll('#hotbar .slot');
    for (var i = 0; i < slots.length; i++) {
      slots[i].classList.toggle('active', i === index);
    }
  }

  function buildHotbar() {
    var hotbar = document.getElementById('hotbar');
    BLOCKS.forEach(function (block, index) {
      var slot = document.createElement('div');
      slot.className = 'slot';
      slot.title = block.name;

      var key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(index + 1);
      slot.appendChild(key);

      if (block.icon) {
        var img = document.createElement('img');
        img.src = block.icon;
        img.alt = block.name;
        slot.appendChild(img);
      } else {
        var swatch = document.createElement('div');
        swatch.className = 'swatch';
        swatch.style.background = block.color;
        slot.appendChild(swatch);
      }

      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = block.name;
      slot.appendChild(name);

      slot.addEventListener('click', function () { selectBlock(index); });
      hotbar.appendChild(slot);
    });
  }

  // ---------- editing ----------

  var FACE_DIRS = {
    top: [0, 1, 0], bottom: [0, -1, 0],
    front: [0, 0, 1], back: [0, 0, -1],
    left: [-1, 0, 0], right: [1, 0, 0]
  };

  function findFace(target) {
    var el = target;
    while (el) {
      if (el.attributes && /(^|\s)face(\s|$)/.test(el.attributes.class || '')) return el;
      el = el.parentElement;
    }
    return null;
  }

  function onOrbitClick(event) {
    var face = findFace(event.target);
    if (!face) return;
    var cube = face.parentElement && face.parentElement.parentElement;
    var b = cube && cube._block;
    if (!b) return;
    var match = /(^|\s)(top|bottom|front|back|left|right)(\s|$)/.exec(face.attributes.class || '');
    if (!match) return;
    var dir = FACE_DIRS[match[2]];
    placeBlock(b.x + dir[0], b.y + dir[1], b.z + dir[2], selected);
  }

  function onOrbitRemove(event) {
    var face = findFace(event.target);
    if (!face) return;
    event.preventDefault();
    var cube = face.parentElement && face.parentElement.parentElement;
    var b = cube && cube._block;
    if (b) removeBlock(b.x, b.y, b.z);
  }

  function onFPMouseDown(event) {
    if (mode !== 'fp') return;
    if (document.pointerLockElement !== gameEl) {
      if (event.button === 0) {
        var request = gameEl.requestPointerLock();
        if (request && request.catch) request.catch(function () {});
      }
      return;
    }
    if (event.button !== 0 && event.button !== 2) return;
    var eye = eyePosition();
    var dir = lookDir();
    var hit = raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, REACH);
    if (!hit) return;
    if (event.button === 2) {
      removeBlock(hit.x, hit.y, hit.z);
      return;
    }
    if (hit.nx === 0 && hit.ny === 0 && hit.nz === 0) return;
    var px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (intersectsPlayer(px, py, pz)) return;
    placeBlock(px, py, pz, selected);
  }

  // ---------- input ----------

  function onKeyDown(event) {
    var k = event.key.toLowerCase();
    if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = true;
    if (k === ' ') {
      keys.space = true;
      if (mode === 'fp') event.preventDefault();
    }
    if (event.repeat) return;
    if (k === 'f') {
      setMode(mode === 'fp' ? 'orbit' : 'fp');
      return;
    }
    var index = parseInt(event.key, 10) - 1;
    if (index >= 0 && index < BLOCKS.length) selectBlock(index);
  }

  function onKeyUp(event) {
    var k = event.key.toLowerCase();
    if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = false;
    if (k === ' ') keys.space = false;
  }

  function onMouseMove(event) {
    if (mode !== 'fp' || document.pointerLockElement !== gameEl) return;
    player.yaw -= event.movementX * MOUSE_SENS;
    player.pitch -= event.movementY * MOUSE_SENS;
    player.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, player.pitch));
  }

  function onWheel(event) {
    if (mode !== 'fp') return;
    var dir = event.deltaY > 0 ? 1 : -1;
    selectBlock((selected + dir + BLOCKS.length) % BLOCKS.length);
  }

  // ---------- init ----------

  function init() {
    gameEl = document.getElementById('game');

    scene = new voxelcss.Scene();
    scene.attach(gameEl);

    lightSource = new voxelcss.LightSource(400, 600, 200, 1000, 0.25, 1);
    scene.addLightSource(lightSource);

    var saved = loadWorld();
    if (saved) {
      rebuildWorld(saved);
    } else {
      rebuildWorld(generateWorld((Math.random() * 2147483647) | 0));
    }

    buildHotbar();
    selectBlock(0);
    resetOrbitCamera();
    updateUI();

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', function () {
      if (mode === 'fp' && document.pointerLockElement !== gameEl) setMode('orbit');
    });
    window.addEventListener('wheel', onWheel, { passive: true });

    gameEl.addEventListener('mousedown', onFPMouseDown);
    gameEl.addEventListener('click', function (event) {
      if (mode === 'orbit') onOrbitClick(event);
    });
    gameEl.addEventListener('contextmenu', function (event) {
      event.preventDefault();
      if (mode === 'orbit') onOrbitRemove(event);
    });

    document.getElementById('mode-toggle').addEventListener('click', function () {
      setMode(mode === 'fp' ? 'orbit' : 'fp');
    });
    document.getElementById('reset-world').addEventListener('click', function () {
      if (window.confirm('Delete your saved world and generate a new terrain?')) {
        localStorage.removeItem(SAVE_KEY);
        rebuildWorld(generateWorld((Math.random() * 2147483647) | 0));
        if (mode === 'fp') respawnPlayer();
      }
    });

    // Console/debug API
    window.voxelConstruct = {
      state: function () {
        return {
          mode: mode,
          seed: seed,
          blockCount: blocks.size,
          selected: selected,
          player: {
            x: player.x, y: player.y, z: player.z,
            yaw: player.yaw, pitch: player.pitch,
            onGround: player.onGround
          },
          pan: scene.getPan(),
          rotation: scene.getRotation()
        };
      },
      raycast: raycast,
      lookDir: lookDir,
      eyePosition: eyePosition,
      setMode: setMode,
      placeBlock: placeBlock,
      removeBlock: removeBlock
    };
  }

  window.addEventListener('load', init);
})();
