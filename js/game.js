/* Voxelcraft - Three.js first-person voxel game with survival and creative modes. */
(function () {
  'use strict';

  var SAVE_KEY = 'voxelcraft.save.v3';
  var MAX_HEALTH = 20;
  var MAX_AIR = 300;
  var REACH = 6;
  var MOUSE_SENS = 0.0022;
  var PITCH_LIMIT = Math.PI / 2 - 0.01;

  var renderer, scene, camera, highlighter;
  var solidMaterial, waterMaterial, atlasCanvas;
  var world;
  var chunkMeshes = {};
  var player = { x: 0.5, y: 20, z: 0.5, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0 };
  var keys = {};
  var mode = 'survival';
  var health = MAX_HEALTH, air = MAX_AIR;
  var inventory = {};
  var selectedSlot = 0;
  var mining = { active: false, key: '', progress: 0 };
  var fallPeak = 20, lastDamage = 0;
  var saveTimer = null;
  var messageTimer = null;
  var fpsFrames = 0, fpsTime = 0, fps = 0;

  // ---------- world / chunks ----------

  function chunkKey(cx, cz) { return cx + ',' + cz; }

  function buildChunk(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= VC.SX / VC.CHUNK || cz >= VC.SZ / VC.CHUNK) return;
    var key = chunkKey(cx, cz);
    var old = chunkMeshes[key];
    if (old) {
      if (old.solid) { scene.remove(old.solid); old.solid.geometry.dispose(); }
      if (old.water) { scene.remove(old.water); old.water.geometry.dispose(); }
    }
    var data = world.buildChunkData(cx, cz);
    var entry = {};
    entry.solid = makeChunkMesh(data.solid, solidMaterial);
    entry.water = makeChunkMesh(data.water, waterMaterial);
    if (entry.solid) scene.add(entry.solid);
    if (entry.water) scene.add(entry.water);
    chunkMeshes[key] = entry;
  }

  function makeChunkMesh(data, material) {
    if (!data.position.length) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
    g.setIndex(data.index);
    return new THREE.Mesh(g, material);
  }

  // Time-sliced so the loading bar can repaint between batches.
  function buildAllChunks(onProgress, onDone) {
    var cols = VC.SX / VC.CHUNK;
    var total = cols * (VC.SZ / VC.CHUNK);
    var done = 0;
    function batch() {
      var start = Date.now();
      while (done < total && Date.now() - start < 12) {
        buildChunk(done % cols, Math.floor(done / cols));
        done++;
      }
      if (onProgress) onProgress(done, total);
      if (done < total) setTimeout(batch, 0);
      else onDone();
    }
    batch();
  }

  function onBlockChanged(x, y, z) {
    var cx = Math.floor(x / VC.CHUNK), cz = Math.floor(z / VC.CHUNK);
    var lx = x % VC.CHUNK, lz = z % VC.CHUNK;
    buildChunk(cx, cz);
    if (lx === 0) buildChunk(cx - 1, cz);
    if (lx === VC.CHUNK - 1) buildChunk(cx + 1, cz);
    if (lz === 0) buildChunk(cx, cz - 1);
    if (lz === VC.CHUNK - 1) buildChunk(cx, cz + 1);
    if ((lx === 0 || lx === VC.CHUNK - 1) && (lz === 0 || lz === VC.CHUNK - 1)) {
      buildChunk(cx + (lx === 0 ? -1 : 1), cz + (lz === 0 ? -1 : 1));
    }
    scheduleSave();
  }

  // ---------- editing ----------

  function lookDir() {
    var cp = Math.cos(player.pitch);
    return { x: -Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cp };
  }

  function currentHit() {
    var d = lookDir();
    return world.raycast(player.x, player.y + VC.Physics.EYE_HEIGHT, player.z,
      d.x, d.y, d.z, REACH, true);
  }

  function breakBlock(x, y, z) {
    var type = world.getBlock(x, y, z);
    if (type === VC.AIR || type === VC.WATER || type === VC.BEDROCK) return;
    world.setBlock(x, y, z, VC.AIR);
    var drop = VC.dropOf(type);
    if (mode === 'survival' && drop) VC.Inventory.add(inventory, drop, 1);
    onBlockChanged(x, y, z);
    updateHotbar();
  }

  function placeBlock(x, y, z) {
    var type = VC.HOTBAR[selectedSlot];
    if (world.getBlock(x, y, z) !== VC.AIR) return;
    if (intersectsPlayer(x, y, z)) return;
    if (mode === 'survival') {
      if (VC.Inventory.count(inventory, type) <= 0) return;
      VC.Inventory.remove(inventory, type, 1);
    }
    world.setBlock(x, y, z, type);
    onBlockChanged(x, y, z);
    updateHotbar();
  }

  function intersectsPlayer(bx, by, bz) {
    var r = VC.Physics.PLAYER_RADIUS, h = VC.Physics.PLAYER_HEIGHT;
    return bx < player.x + r && bx + 1 > player.x - r &&
           by < player.y + h && by + 1 > player.y &&
           bz < player.z + r && bz + 1 > player.z - r;
  }

  function updateMining(dt) {
    if (document.pointerLockElement !== renderer.domElement) mining.active = false;
    var hit = currentHit();
    updateHighlighter(hit);
    if (!mining.active || mode === 'creative' || !hit) {
      mining.progress = 0;
      mining.key = hit ? hit.x + ',' + hit.y + ',' + hit.z : '';
      updateMiningUI();
      return;
    }
    var key = hit.x + ',' + hit.y + ',' + hit.z;
    if (key !== mining.key) { mining.key = key; mining.progress = 0; }
    var bt = VC.breakTime(hit.type);
    if (!isFinite(bt)) { mining.progress = 0; updateMiningUI(); return; }
    mining.progress += dt / bt;
    if (mining.progress >= 1) {
      breakBlock(hit.x, hit.y, hit.z);
      mining.progress = 0;
    }
    updateMiningUI();
  }

  function updateHighlighter(hit) {
    if (!hit) { highlighter.visible = false; return; }
    highlighter.visible = true;
    highlighter.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  // ---------- player ----------

  function spawnPlayer() {
    var cx = VC.SX / 2, cz = VC.SZ / 2;
    for (var r = 0; r < VC.SX / 2; r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          var x = cx + dx, z = cz + dz;
          if (x < 1 || x >= VC.SX - 1 || z < 1 || z >= VC.SZ - 1) continue;
          var h = world.heights[x + z * VC.SX];
          if (h <= VC.SEA + 1 || h >= 30) continue;
          if (world.getBlock(x, h, z) !== VC.AIR || world.getBlock(x, h + 1, z) !== VC.AIR) continue;
          player.x = x + 0.5;
          player.y = h + 0.2;
          player.z = z + 0.5;
          player.vx = player.vy = player.vz = 0;
          fallPeak = player.y;
          return;
        }
      }
    }
    player.x = cx + 0.5; player.y = 40; player.z = cz + 0.5;
    fallPeak = player.y;
  }

  function updatePlayer(dt) {
    var locked = document.pointerLockElement === renderer.domElement;
    var bx = Math.floor(player.x), bz = Math.floor(player.z);
    var feetBlock = world.getBlock(bx, Math.floor(player.y + 0.4), bz);
    var eyeBlock = world.getBlock(bx, Math.floor(player.y + VC.Physics.EYE_HEIGHT), bz);
    var inWater = feetBlock === VC.WATER || eyeBlock === VC.WATER;
    var eyeInWater = eyeBlock === VC.WATER;
    var flying = mode === 'creative';

    var input = {
      forward: locked ? (keys.w ? 1 : 0) - (keys.s ? 1 : 0) : 0,
      strafe: locked ? (keys.d ? 1 : 0) - (keys.a ? 1 : 0) : 0,
      jump: locked && keys.space,
      down: locked && keys.shift,
      sneaking: keys.shift && !flying,
      flying: flying,
      inWater: inWater
    };
    var wasOnGround = player.onGround;
    VC.Physics.movePlayer(world, player, dt, input);

    if (mode === 'survival') {
      if (!player.onGround && !inWater) fallPeak = Math.max(fallPeak, player.y);
      if (!wasOnGround && player.onGround) {
        if (!inWater) damage(VC.Physics.fallDamage(fallPeak, player.y));
        fallPeak = player.y;
      }
      if (player.onGround) fallPeak = player.y;
      if (eyeInWater) {
        air -= dt * 20;
        if (air <= 0) { air = 0; damage(dt * 2); }
      } else {
        air = Math.min(MAX_AIR, air + dt * 40);
      }
      if (health < MAX_HEALTH && performance.now() - lastDamage > 8000 && !eyeInWater) {
        health = Math.min(MAX_HEALTH, health + dt * 0.5);
      }
      updateSurvivalUI(eyeInWater);
    }
    if (player.y < -10) respawn();
  }

  function damage(n) {
    if (mode !== 'survival' || n <= 0) return;
    health -= n;
    lastDamage = performance.now();
    flashDamage();
    if (health <= 0) die();
  }

  function die() {
    health = MAX_HEALTH;
    air = MAX_AIR;
    spawnPlayer();
    showMessage('You died! Respawned at spawn.');
    updateSurvivalUI(false);
  }

  function respawn() {
    spawnPlayer();
  }

  // ---------- game mode ----------

  function setMode(m) {
    mode = m;
    player.vy = 0;
    if (m === 'survival') {
      health = MAX_HEALTH;
      air = MAX_AIR;
      fallPeak = player.y;
    }
    updateModeUI();
    scheduleSave();
  }

  // ---------- persistence ----------

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  function saveNow() {
    if (!world) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        world: world.serialize(),
        player: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
        inventory: inventory,
        mode: mode
      }));
    } catch (e) { /* storage full */ }
  }

  function loadGame() {
    var raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      try {
        var save = JSON.parse(raw);
        world = VC.World.deserialize(save.world);
        if (save.player) {
          player.x = save.player.x; player.y = save.player.y; player.z = save.player.z;
          player.yaw = save.player.yaw || 0; player.pitch = save.player.pitch || 0;
        }
        if (save.inventory) inventory = save.inventory;
        if (save.mode) mode = save.mode;
        fallPeak = player.y;
        return;
      } catch (e) { world = null; }
    }
    world = new VC.World((Math.random() * 4294967295) >>> 0);
    spawnPlayer();
  }

  // ---------- UI ----------

  function makeIcon(tileName) {
    var r = VC.Atlas.rect(tileName);
    var c = document.createElement('canvas');
    c.className = 'icon';
    c.width = 36; c.height = 36;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlasCanvas, r.x, r.y, r.size, r.size, 0, 0, 36, 36);
    return c;
  }

  function buildHotbar() {
    var hotbar = document.getElementById('hotbar');
    VC.HOTBAR.forEach(function (type, index) {
      var def = VC.DEFS[type];
      var slot = document.createElement('div');
      slot.className = 'slot';
      slot.title = def.name;

      var key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(index + 1);
      slot.appendChild(key);

      slot.appendChild(makeIcon(VC.Atlas.iconTile(type)));

      var count = document.createElement('span');
      count.className = 'count';
      slot.appendChild(count);

      slot.addEventListener('click', function () { selectSlot(index); });
      hotbar.appendChild(slot);
    });
    updateHotbar();
  }

  function selectSlot(index) {
    selectedSlot = index;
    updateHotbar();
  }

  function updateHotbar() {
    var slots = document.querySelectorAll('#hotbar .slot');
    for (var i = 0; i < slots.length; i++) {
      slots[i].classList.toggle('active', i === selectedSlot);
      var type = VC.HOTBAR[i];
      var countEl = slots[i].querySelector('.count');
      if (countEl) {
        countEl.textContent = mode === 'creative' ? '∞' : String(VC.Inventory.count(inventory, type));
      }
    }
  }

  function updateSurvivalUI(eyeInWater) {
    var hearts = document.getElementById('health').children;
    for (var i = 0; i < hearts.length; i++) {
      var v = Math.max(0, Math.min(2, health - i * 2));
      hearts[i].className = 'heart ' + (v === 2 ? 'full' : v === 1 ? 'half' : 'empty');
    }
    var bubbles = document.getElementById('air').children;
    var filled = Math.ceil(air / MAX_AIR * bubbles.length);
    for (var j = 0; j < bubbles.length; j++) {
      bubbles[j].className = j < filled ? 'bubble full' : 'bubble';
    }
    document.getElementById('air').style.visibility = eyeInWater || air < MAX_AIR ? 'visible' : 'hidden';
  }

  function buildSurvivalUI() {
    var healthEl = document.getElementById('health');
    for (var i = 0; i < 10; i++) {
      var h = document.createElement('span');
      h.className = 'heart full';
      h.textContent = '♥';
      healthEl.appendChild(h);
    }
    var airEl = document.getElementById('air');
    for (var j = 0; j < 10; j++) {
      var b = document.createElement('span');
      b.className = 'bubble full';
      b.textContent = '●';
      airEl.appendChild(b);
    }
  }

  function updateModeUI() {
    document.getElementById('gamemode-toggle').textContent =
      mode === 'creative' ? 'Creative mode' : 'Survival mode';
    document.getElementById('health').style.visibility = mode === 'survival' ? 'visible' : 'hidden';
    if (mode !== 'survival') document.getElementById('air').style.visibility = 'hidden';
    document.getElementById('controls-creative').classList.toggle('hidden', mode !== 'creative');
    document.getElementById('controls-survival').classList.toggle('hidden', mode !== 'survival');
    updateHotbar();
  }

  function updateMiningUI() {
    document.getElementById('mine-progress').style.width =
      (mining.active && mining.progress > 0 ? mining.progress * 100 : 0) + '%';
  }

  function updateDebug(dt) {
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0; fpsTime = 0;
      document.getElementById('debug').textContent =
        fps + ' FPS | ' +
        player.x.toFixed(1) + ' ' + player.y.toFixed(1) + ' ' + player.z.toFixed(1) + ' | ' +
        (mode === 'creative' ? 'Creative (flying)' : 'Survival') + ' | ' +
        Object.keys(chunkMeshes).length + ' chunks';
    }
  }

  function showMessage(text) {
    var el = document.getElementById('message');
    el.textContent = text;
    el.style.opacity = '1';
    if (messageTimer) clearTimeout(messageTimer);
    messageTimer = setTimeout(function () { el.style.opacity = '0'; }, 3000);
  }

  function flashDamage() {
    var el = document.getElementById('damage-flash');
    el.style.transition = 'none';
    el.style.opacity = '0.45';
    requestAnimationFrame(function () {
      el.style.transition = 'opacity 0.4s';
      el.style.opacity = '0';
    });
  }

  // ---------- input ----------

  function bindInput() {
    var canvas = renderer.domElement;
    canvas.addEventListener('click', function () {
      if (document.pointerLockElement !== canvas) {
        var req = canvas.requestPointerLock();
        if (req && req.catch) req.catch(function () {});
      }
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mousedown', function (e) {
      if (document.pointerLockElement !== canvas) return;
      e.preventDefault();
      if (e.button === 0) {
        if (mode === 'creative') {
          var hit = currentHit();
          if (hit) breakBlock(hit.x, hit.y, hit.z);
        } else {
          mining.active = true;
        }
      } else if (e.button === 2) {
        var hit2 = currentHit();
        if (hit2 && (hit2.nx !== 0 || hit2.ny !== 0 || hit2.nz !== 0)) {
          placeBlock(hit2.x + hit2.nx, hit2.y + hit2.ny, hit2.z + hit2.nz);
        }
      } else if (e.button === 1) {
        var hit3 = currentHit();
        if (hit3) {
          var slot = VC.HOTBAR.indexOf(hit3.type);
          if (slot >= 0) selectSlot(slot);
        }
      }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 0) mining.active = false;
    });
    document.addEventListener('mousemove', function (e) {
      if (document.pointerLockElement !== canvas) return;
      player.yaw -= e.movementX * MOUSE_SENS;
      player.pitch -= e.movementY * MOUSE_SENS;
      player.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, player.pitch));
    });
    document.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = true;
      if (k === ' ') { keys.space = true; e.preventDefault(); }
      if (k === 'shift') keys.shift = true;
      if (e.repeat) return;
      if (k === 'g') setMode(mode === 'creative' ? 'survival' : 'creative');
      var index = parseInt(e.key, 10) - 1;
      if (index >= 0 && index < VC.HOTBAR.length) selectSlot(index);
    });
    document.addEventListener('keyup', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = false;
      if (k === ' ') keys.space = false;
      if (k === 'shift') keys.shift = false;
    });
    window.addEventListener('wheel', function (e) {
      if (document.pointerLockElement !== canvas) return;
      var dir = e.deltaY > 0 ? 1 : -1;
      selectSlot((selectedSlot + dir + VC.HOTBAR.length) % VC.HOTBAR.length);
    }, { passive: true });
    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    window.addEventListener('beforeunload', saveNow);

    document.getElementById('gamemode-toggle').addEventListener('click', function () {
      setMode(mode === 'creative' ? 'survival' : 'creative');
    });
    document.getElementById('reset-world').addEventListener('click', function () {
      if (window.confirm('Delete your save and generate a new world?')) {
        localStorage.removeItem(SAVE_KEY);
        window.location.reload();
      }
    });
  }

  // ---------- boot ----------

  function setLoading(pct, text) {
    document.getElementById('loading-fill').style.width =
      Math.max(0, Math.min(100, pct)) + '%';
    if (text) document.getElementById('loading-text').textContent = text;
  }

  function loadingError(err) {
    console.error(err);
    var overlay = document.getElementById('loading');
    overlay.style.display = 'flex';
    overlay.classList.remove('done');
    var text = document.getElementById('loading-text');
    text.textContent = 'Failed to start: ' + (err && err.message ? err.message : String(err));
    text.style.color = '#ff8080';
  }

  function init() {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      document.getElementById('game').appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87ceeb);
      scene.fog = new THREE.Fog(0x87ceeb, 60, 140);

      camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
      camera.rotation.order = 'YXZ';

      highlighter = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
        new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 })
      );
      highlighter.visible = false;
      scene.add(highlighter);

      buildSurvivalUI();
    } catch (e) {
      loadingError(e);
      return;
    }

    setLoading(5, 'Loading textures…');
    VC.Atlas.build(function (canvas) {
      try {
        atlasCanvas = canvas;
        var texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        texture.generateMipmaps = false;
        solidMaterial = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true });
        waterMaterial = new THREE.MeshBasicMaterial({
          map: texture, vertexColors: true, transparent: true, opacity: 0.75,
          depthWrite: false, side: THREE.DoubleSide
        });
      } catch (e) {
        loadingError(e);
        return;
      }

      setLoading(40, 'Generating terrain…');
      setTimeout(function () {
        try {
          loadGame();
        } catch (e) {
          loadingError(e);
          return;
        }
        setLoading(55, 'Building chunks…');
        buildAllChunks(function (done, total) {
          setLoading(55 + Math.round(done / total * 40), 'Building chunks… ' + done + '/' + total);
        }, function () {
          try {
            buildHotbar();
            bindInput();
            updateModeUI();
            updateSurvivalUI(false);
            setLoading(100, 'Ready!');
            var overlay = document.getElementById('loading');
            overlay.classList.add('done');
            setTimeout(function () { overlay.style.display = 'none'; }, 450);
            requestAnimationFrame(loop);
          } catch (e) {
            loadingError(e);
          }
        });
      }, 50);
    }, function (settled, total) {
      setLoading(5 + Math.round(settled / total * 30), 'Loading textures… ' + settled + '/' + total);
    });
  }

  var lastT = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    var dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;
    updatePlayer(dt);
    updateMining(dt);
    camera.position.set(player.x, player.y + VC.Physics.EYE_HEIGHT, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    renderer.render(scene, camera);
    updateDebug(dt);
  }

  window.addEventListener('load', init);
})();
