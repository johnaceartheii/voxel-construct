/* Voxelcraft - Three.js first-person voxel game with survival and creative modes. */
(function () {
  'use strict';

  var SAVE_KEY = 'voxelcraft.save.v5';
  var MAX_HEALTH = 20;
  var MAX_HUNGER = 20;
  var MAX_AIR = 300;
  var REACH = 4.5;
  var MELEE_REACH = 4;
  var MOUSE_SENS = 0.0022;
  var PITCH_LIMIT = Math.PI / 2 - 0.01;
  var RENDER_DISTANCE = 5; // chunks

  var renderer, scene, camera, highlighter;
  var solidMaterial, waterMaterial, atlasCanvas;
  var world;
  var chunkMeshes = {};
  var streamQueue = [];
  var lastStreamX = null, lastStreamZ = null;
  var mobs;
  var viewmodel;
  var player = { x: 0.5, y: 20, z: 0.5, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0 };
  var keys = {};
  var mode = 'survival';
  var health = MAX_HEALTH, hunger = MAX_HUNGER, air = MAX_AIR;
  var inventory = new VC.Inventory();
  var selectedSlot = 0;
  var mining = { active: false, key: '', progress: 0, digTimer: 0 };
  var fallPeak = 20, lastDamage = 0, hungerTimer = 0;
  var attackCooldown = 0;
  var saveTimer = null;
  var lastVitalKey = '';
  var stepDistance = 0;
  var fpsFrames = 0, fpsTime = 0, fps = 0;

  var BLOCK_ITEM = {};
  BLOCK_ITEM[VC.GRASS] = 'grass'; BLOCK_ITEM[VC.DIRT] = 'dirt';
  BLOCK_ITEM[VC.STONE] = 'stone'; BLOCK_ITEM[VC.SAND] = 'sand';
  BLOCK_ITEM[VC.LOG] = 'log'; BLOCK_ITEM[VC.LEAVES] = 'leaves';
  BLOCK_ITEM[VC.BRICK] = 'brick'; BLOCK_ITEM[VC.COAL_ORE] = 'coal_ore';
  BLOCK_ITEM[VC.IRON_ORE] = 'iron_ore'; BLOCK_ITEM[VC.SNOW] = 'snow';
  BLOCK_ITEM[VC.PLANKS] = 'planks';

  function materialOf(type) {
    if (type === VC.STONE || type === VC.COAL_ORE || type === VC.IRON_ORE ||
        type === VC.BRICK || type === VC.BEDROCK) return 'stone';
    if (type === VC.LOG || type === VC.PLANKS) return 'wood';
    return 'soil';
  }

  var mobHooks = {
    damagePlayer: function (n) { damage(n); },
    explode: function (mob) { explode(mob); },
    onMobDeath: function (mob, def) {
      VC.Sfx.play(mob.type === 'pig' ? 'pig' : 'zombie');
      if (mode === 'survival' && def.drop) {
        var left = inventory.add(def.drop, def.dropCount || 1);
        if (!left) VC.UI.toast(def.name + ' dropped ' + VC.ITEMS[def.drop].name);
        VC.UI.setHotbar();
        scheduleSave();
      }
    }
  };

  // ---------- chunk streaming ----------

  function inChunkBounds(cx, cz) {
    var half = VC.CHUNKS_SIDE / 2;
    return cx >= -half && cx < half && cz >= -half && cz < half;
  }

  function buildChunk(cx, cz) {
    if (!inChunkBounds(cx, cz)) return;
    var key = cx + ',' + cz;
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

  function unloadChunk(cx, cz) {
    var key = cx + ',' + cz;
    var old = chunkMeshes[key];
    if (!old) return;
    if (old.solid) { scene.remove(old.solid); old.solid.geometry.dispose(); }
    if (old.water) { scene.remove(old.water); old.water.geometry.dispose(); }
    delete chunkMeshes[key];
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

  function updateChunkStreaming() {
    var pcx = Math.floor(player.x / VC.CHUNK), pcz = Math.floor(player.z / VC.CHUNK);
    if (pcx === lastStreamX && pcz === lastStreamZ) return;
    lastStreamX = pcx; lastStreamZ = pcz;
    streamQueue.length = 0;
    for (var key in chunkMeshes) {
      var p = key.split(',');
      if (Math.max(Math.abs(+p[0] - pcx), Math.abs(+p[1] - pcz)) > RENDER_DISTANCE + 1) {
        unloadChunk(+p[0], +p[1]);
      }
    }
    for (var dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
      for (var dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
        var cx = pcx + dx, cz = pcz + dz;
        if (!inChunkBounds(cx, cz)) continue;
        if (!chunkMeshes[cx + ',' + cz]) streamQueue.push([cx, cz]);
      }
    }
    streamQueue.sort(function (a, b) {
      return (Math.abs(a[0] - pcx) + Math.abs(a[1] - pcz)) -
             (Math.abs(b[0] - pcx) + Math.abs(b[1] - pcz));
    });
  }

  function processStreamQueue(budgetMs) {
    var start = Date.now();
    while (streamQueue.length && Date.now() - start < budgetMs) {
      var c = streamQueue.shift();
      buildChunk(c[0], c[1]);
    }
  }

  function buildInitialChunks() {
    var pcx = Math.floor(player.x / VC.CHUNK), pcz = Math.floor(player.z / VC.CHUNK);
    for (var dx = -2; dx <= 2; dx++) {
      for (var dz = -2; dz <= 2; dz++) {
        if (inChunkBounds(pcx + dx, pcz + dz)) buildChunk(pcx + dx, pcz + dz);
      }
    }
    updateChunkStreaming();
  }

  function onBlockChanged(x, y, z) {
    var cx = Math.floor(x / VC.CHUNK), cz = Math.floor(z / VC.CHUNK);
    var lx = x % VC.CHUNK, lz = z % VC.CHUNK;
    var candidates = [[cx, cz]];
    if (lx === 0) candidates.push([cx - 1, cz]);
    if (lx === VC.CHUNK - 1) candidates.push([cx + 1, cz]);
    if (lz === 0) candidates.push([cx, cz - 1]);
    if (lz === VC.CHUNK - 1) candidates.push([cx, cz + 1]);
    if ((lx === 0 || lx === VC.CHUNK - 1) && (lz === 0 || lz === VC.CHUNK - 1)) {
      candidates.push([cx + (lx === 0 ? -1 : 1), cz + (lz === 0 ? -1 : 1)]);
    }
    candidates.forEach(function (c) {
      if (chunkMeshes[c[0] + ',' + c[1]]) buildChunk(c[0], c[1]);
    });
    scheduleSave();
  }

  // ---------- targeting ----------

  function lookDir() {
    var cp = Math.cos(player.pitch);
    return { x: -Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cp };
  }

  function eyePos() {
    return { x: player.x, y: player.y + VC.Physics.EYE_HEIGHT, z: player.z };
  }

  function currentHit() {
    var d = lookDir();
    var e = eyePos();
    return world.raycast(e.x, e.y, e.z, d.x, d.y, d.z, REACH, true);
  }

  function currentMobHit() {
    var d = lookDir();
    var e = eyePos();
    return mobs.raycast(e.x, e.y, e.z, d.x, d.y, d.z, MELEE_REACH);
  }

  function updateTargetInfo(hit) {
    var mobHit = currentMobHit();
    if (mobHit && (!hit || mobHit.dist <= hit.dist + 0.5)) {
      VC.UI.setTarget(VC.MOB_DEFS[mobHit.mob.type].name);
    } else if (hit) {
      VC.UI.setTarget(VC.DEFS[hit.type].name);
    } else {
      VC.UI.setTarget('');
    }
  }

  function updateHighlighter(hit) {
    if (!hit) { highlighter.visible = false; return; }
    highlighter.visible = true;
    highlighter.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  // ---------- editing ----------

  function selectedItem() {
    var s = inventory.slots[selectedSlot];
    return s ? VC.ITEMS[s.item] : null;
  }

  function refreshHeldItem() {
    var s = inventory.slots[selectedSlot];
    viewmodel.setHeld(s ? s.item : null);
  }

  function breakBlock(x, y, z) {
    var type = world.getBlock(x, y, z);
    if (type === VC.AIR || !isFinite(VC.breakTime(type))) return;
    world.setBlock(x, y, z, VC.AIR);
    VC.Sfx.play('break', materialOf(type));
    if (mode === 'survival') {
      var drops = VC.blockDrops(type, Math.random);
      for (var i = 0; i < drops.length; i++) {
        var left = inventory.add(drops[i][0], drops[i][1]);
        if (left > 0) VC.UI.toast('Inventory full!');
      }
      VC.UI.setHotbar();
      refreshHeldItem();
    }
    onBlockChanged(x, y, z);
  }

  function placeBlock(x, y, z) {
    var def = selectedItem();
    if (!def || def.kind !== 'block') return;
    if (world.getBlock(x, y, z) !== VC.AIR) return;
    if (intersectsPlayer(x, y, z)) return;
    if (mode === 'survival') inventory.removeAt(selectedSlot, 1);
    world.setBlock(x, y, z, def.block);
    VC.Sfx.play('place');
    viewmodel.swingItem();
    onBlockChanged(x, y, z);
    VC.UI.setHotbar();
    refreshHeldItem();
  }

  function intersectsPlayer(bx, by, bz) {
    var r = VC.Physics.PLAYER_RADIUS, h = VC.Physics.PLAYER_HEIGHT;
    return bx < player.x + r && bx + 1 > player.x - r &&
           by < player.y + h && by + 1 > player.y &&
           bz < player.z + r && bz + 1 > player.z - r;
  }

  function eat() {
    var s = inventory.slots[selectedSlot];
    if (!s) return;
    var def = VC.ITEMS[s.item];
    if (def.kind !== 'food') return;
    if (mode === 'survival' && hunger >= MAX_HUNGER && !def.heal) {
      VC.UI.toast('You are not hungry');
      return;
    }
    if (mode === 'survival') {
      hunger = Math.min(MAX_HUNGER, hunger + def.food);
      if (def.heal) health = Math.min(MAX_HEALTH, health + def.heal);
    }
    inventory.removeAt(selectedSlot, 1);
    VC.Sfx.play('eat');
    viewmodel.swingItem();
    VC.UI.toast('Ate ' + def.name + (mode === 'survival' ? ' (hunger ' + Math.round(hunger) + '/' + MAX_HUNGER + ')' : ''));
    VC.UI.setHotbar();
    refreshHeldItem();
    lastVitalKey = '';
    scheduleSave();
  }

  function openChest(x, y, z) {
    var type = world.getBlock(x, y, z);
    if (type === VC.CHEST_EMPTY) { VC.UI.toast('Empty chest'); return; }
    if (type !== VC.CHEST) return;
    var chest = world.chestAt(x, y, z);
    if (!chest) { VC.UI.toast('Empty chest'); return; }
    VC.Sfx.play('chest');
    var remaining = [];
    var names = [];
    chest.loot.forEach(function (entry) {
      names.push(VC.ITEMS[entry[0]].name + (entry[1] > 1 ? ' x' + entry[1] : ''));
      var left = inventory.add(entry[0], entry[1]);
      if (left > 0) remaining.push([entry[0], left]);
    });
    if (remaining.length === 0) {
      world.setBlock(x, y, z, VC.CHEST_EMPTY);
      onBlockChanged(x, y, z);
      VC.UI.toast('Found: ' + names.join(', '));
    } else {
      VC.UI.toast('Inventory full!');
    }
    VC.UI.setHotbar();
    refreshHeldItem();
    scheduleSave();
  }

  function tryAttack() {
    if (attackCooldown > 0) return false;
    var mobHit = currentMobHit();
    if (!mobHit) return false;
    var blockHit = currentHit();
    // small tolerance so aiming at a mob's legs (ground behind it) still hits
    if (blockHit && blockHit.dist + 0.5 < mobHit.dist) return false;
    var dmg = mode === 'creative' ? 10 : 2;
    var s = inventory.slots[selectedSlot];
    if (s) {
      var def = VC.ITEMS[s.item];
      if (def.kind === 'tool' && def.tool === 'sword') {
        dmg = mode === 'creative' ? 10 : def.damage;
        inventory.damageTool(selectedSlot, 1);
        if (!inventory.slots[selectedSlot]) VC.UI.toast('Your ' + def.name + ' broke!');
        VC.UI.setHotbar();
        refreshHeldItem();
      }
    }
    attackCooldown = 0.4;
    VC.Sfx.play('mobHit');
    viewmodel.swingItem();
    mobs.damageMob(mobHit.mob, dmg, mobHooks);
    return true;
  }

  function pickBlock() {
    var hit = currentHit();
    if (!hit) return;
    var itemId = BLOCK_ITEM[hit.type];
    if (!itemId) return;
    for (var i = 0; i < 9; i++) {
      if (inventory.slots[i] && inventory.slots[i].item === itemId) {
        selectSlot(i);
        return;
      }
    }
    if (mode === 'creative') {
      inventory.add(itemId, VC.ITEMS[itemId].stack || 64);
      for (var j = 0; j < 9; j++) {
        if (inventory.slots[j] && inventory.slots[j].item === itemId) { selectSlot(j); break; }
      }
      VC.UI.setHotbar();
      refreshHeldItem();
      scheduleSave();
    } else {
      VC.UI.toast('Not in your hotbar');
    }
  }

  function explode(mob) {
    var px = mob.x, py = mob.y + 0.8, pz = mob.z;
    var dx = player.x - px, dy = (player.y + 0.9) - py, dz = player.z - pz;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    VC.Sfx.play('explode');
    if (mode === 'survival' && dist < 4) {
      damage(Math.max(1, Math.round(12 * (1 - dist / 4))));
    }
    var r = 2.4;
    for (var bx = Math.floor(px - r); bx <= Math.floor(px + r); bx++) {
      for (var by = Math.floor(py - r); by <= Math.floor(py + r); by++) {
        for (var bz = Math.floor(pz - r); bz <= Math.floor(pz + r); bz++) {
          var d = Math.sqrt(Math.pow(bx + 0.5 - px, 2) + Math.pow(by + 0.5 - py, 2) + Math.pow(bz + 0.5 - pz, 2));
          if (d > r) continue;
          var t = world.getBlock(bx, by, bz);
          if (t === VC.AIR || t === VC.BEDROCK || t === VC.WATER) continue;
          world.setBlock(bx, by, bz, VC.AIR);
        }
      }
    }
    for (var cx = Math.floor((px - r) / VC.CHUNK); cx <= Math.floor((px + r) / VC.CHUNK); cx++) {
      for (var cz = Math.floor((pz - r) / VC.CHUNK); cz <= Math.floor((pz + r) / VC.CHUNK); cz++) {
        if (chunkMeshes[cx + ',' + cz]) buildChunk(cx, cz);
      }
    }
    VC.UI.toast('Kaboom!');
    scheduleSave();
  }

  // ---------- mining ----------

  function toolMultiplier(blockType) {
    var s = inventory.slots[selectedSlot];
    if (!s) return 1;
    var def = VC.ITEMS[s.item];
    if (def.kind !== 'tool') return 1;
    return VC.toolMultiplier(def.tool, blockType, def.tier);
  }

  function updateMining(dt) {
    var locked = document.pointerLockElement === renderer.domElement;
    if (!locked || VC.UI.isInventoryOpen()) mining.active = false;
    var hit = currentHit();
    updateHighlighter(hit);
    updateTargetInfo(hit);
    if (!mining.active || mode === 'creative' || !hit) {
      mining.progress = 0;
      mining.key = hit ? hit.x + ',' + hit.y + ',' + hit.z : '';
      mining.digTimer = 0;
      VC.UI.setMining(0);
      return;
    }
    var key = hit.x + ',' + hit.y + ',' + hit.z;
    if (key !== mining.key) { mining.key = key; mining.progress = 0; mining.digTimer = 0; }
    var bt = VC.breakTime(hit.type);
    if (!isFinite(bt)) { mining.progress = 0; VC.UI.setMining(0); return; }
    mining.progress += dt * toolMultiplier(hit.type) / bt;
    mining.digTimer -= dt;
    if (mining.digTimer <= 0) {
      mining.digTimer = 0.28;
      VC.Sfx.play('dig', materialOf(hit.type));
      viewmodel.swingItem();
    }
    if (mining.progress >= 1) {
      var s = inventory.slots[selectedSlot];
      if (s && VC.ITEMS[s.item].kind === 'tool') {
        inventory.damageTool(selectedSlot, 1);
        if (!inventory.slots[selectedSlot]) VC.UI.toast('Your ' + VC.ITEMS[s.item].name + ' broke!');
        VC.UI.setHotbar();
        refreshHeldItem();
      }
      breakBlock(hit.x, hit.y, hit.z);
      mining.progress = 0;
    }
    VC.UI.setMining(mining.progress);
  }

  // ---------- player ----------

  function spawnPlayer() {
    for (var r = 0; r < 64; r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          var x = dx, z = dz;
          if (!world.inHorizontallBounds(x, z)) continue;
          var h = world.heightAt(x, z);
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
    player.x = 0.5; player.y = 40; player.z = 0.5;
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
    var oldX = player.x, oldZ = player.z;
    VC.Physics.movePlayer(world, player, dt, input);

    if (player.onGround && !inWater) {
      stepDistance += Math.sqrt(Math.pow(player.x - oldX, 2) + Math.pow(player.z - oldZ, 2));
      if (stepDistance > 2.2) {
        stepDistance = 0;
        VC.Sfx.play('step', materialOf(feetBlock));
      }
    }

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
      hungerTimer += dt;
      if (hungerTimer > 25) {
        hungerTimer = 0;
        if (hunger > 0) hunger--;
      }
      if (hunger <= 0) damage(dt * 0.5);
      if (health < MAX_HEALTH && hunger >= 18 && performance.now() - lastDamage > 8000 && !eyeInWater) {
        health = Math.min(MAX_HEALTH, health + dt * 0.5);
      }
      var vitalKey = health.toFixed(1) + '|' + hunger + '|' + Math.ceil(air) + '|' + eyeInWater;
      if (vitalKey !== lastVitalKey) {
        lastVitalKey = vitalKey;
        VC.UI.setVitals(health, hunger, air, MAX_AIR, mode, eyeInWater);
      }
    }
    if (player.y < -10) respawn();
  }

  function damage(n) {
    if (mode !== 'survival' || n <= 0) return;
    health -= n;
    lastDamage = performance.now();
    VC.Sfx.play('hurt');
    VC.UI.flashDamage();
    if (health <= 0) die();
  }

  function die() {
    health = MAX_HEALTH;
    hunger = MAX_HUNGER;
    air = MAX_AIR;
    spawnPlayer();
    VC.UI.toast('You died! Respawned at spawn.');
    lastVitalKey = '';
  }

  function respawn() {
    spawnPlayer();
  }

  function setMode(m) {
    mode = m;
    player.vy = 0;
    if (m === 'survival') {
      health = MAX_HEALTH;
      hunger = MAX_HUNGER;
      air = MAX_AIR;
      fallPeak = player.y;
    }
    lastVitalKey = '';
    VC.UI.setModeUI(mode);
    VC.UI.setVitals(health, hunger, air, MAX_AIR, mode, false);
    scheduleSave();
  }

  function selectSlot(index) {
    selectedSlot = index;
    VC.UI.setSelected(index);
    refreshHeldItem();
    VC.Sfx.play('click');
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
        inventory: inventory.serialize(),
        selectedSlot: selectedSlot,
        health: health,
        hunger: hunger,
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
        inventory.deserialize(save.inventory);
        if (typeof save.selectedSlot === 'number') selectedSlot = save.selectedSlot;
        if (typeof save.health === 'number') health = save.health;
        if (typeof save.hunger === 'number') hunger = save.hunger;
        if (save.mode) mode = save.mode;
        fallPeak = player.y;
        return;
      } catch (e) { world = null; }
    }
    world = new VC.World((Math.random() * 4294967295) >>> 0);
    spawnPlayer();
  }

  // ---------- input ----------

  function toggleInventory() {
    if (VC.UI.isInventoryOpen()) {
      VC.UI.closeInventory();
    } else {
      if (document.pointerLockElement) document.exitPointerLock();
      mining.active = false;
      VC.UI.openInventory(mode, function (itemId) {
        if (mode !== 'creative') { VC.UI.toast('Survival: find items in the world'); return; }
        var def = VC.ITEMS[itemId];
        inventory.add(itemId, def.stack === 1 ? 1 : def.stack || 64);
        VC.UI.setHotbar();
        refreshHeldItem();
        scheduleSave();
      }, function () {
        VC.UI.setHotbar();
        refreshHeldItem();
        scheduleSave();
      });
    }
  }

  function bindInput() {
    var canvas = renderer.domElement;
    canvas.addEventListener('click', function () {
      VC.Sfx.unlock();
      if (!VC.UI.isInventoryOpen() && document.pointerLockElement !== canvas) {
        var req = canvas.requestPointerLock();
        if (req && req.catch) req.catch(function () {});
      }
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mousedown', function (e) {
      if (document.pointerLockElement !== canvas || VC.UI.isInventoryOpen()) return;
      e.preventDefault();
      if (e.button === 0) {
        if (tryAttack()) return;
        if (mode === 'creative') {
          var hit = currentHit();
          if (hit && isFinite(VC.breakTime(hit.type))) {
            var s = inventory.slots[selectedSlot];
            if (s && VC.ITEMS[s.item].kind === 'tool') {
              inventory.damageTool(selectedSlot, 1);
              VC.UI.setHotbar();
              refreshHeldItem();
            }
            viewmodel.swingItem();
            breakBlock(hit.x, hit.y, hit.z);
          }
        } else {
          mining.active = true;
        }
      } else if (e.button === 2) {
        // eating works looking anywhere, not only at a block
        var s = inventory.slots[selectedSlot];
        if (s && VC.ITEMS[s.item].kind === 'food') { eat(); return; }
        var hit2 = currentHit();
        if (!hit2) return;
        if (hit2.type === VC.CHEST || hit2.type === VC.CHEST_EMPTY) {
          openChest(hit2.x, hit2.y, hit2.z);
          return;
        }
        if (hit2.nx !== 0 || hit2.ny !== 0 || hit2.nz !== 0) {
          placeBlock(hit2.x + hit2.nx, hit2.y + hit2.ny, hit2.z + hit2.nz);
        }
      } else if (e.button === 1) {
        pickBlock();
      }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 0) mining.active = false;
    });
    document.addEventListener('mousemove', function (e) {
      if (document.pointerLockElement !== canvas || VC.UI.isInventoryOpen()) return;
      player.yaw -= e.movementX * MOUSE_SENS;
      player.pitch -= e.movementY * MOUSE_SENS;
      player.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, player.pitch));
    });
    document.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'e' && !e.repeat) { toggleInventory(); return; }
      if (k === 'm' && !e.repeat) {
        VC.UI.toast(VC.Sfx.toggleMute() ? 'Sound muted' : 'Sound on');
        return;
      }
      if (VC.UI.isInventoryOpen()) return;
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = true;
      if (k === ' ') { keys.space = true; e.preventDefault(); }
      if (k === 'shift') keys.shift = true;
      if (e.repeat) return;
      if (k === 'g') setMode(mode === 'creative' ? 'survival' : 'creative');
      var index = parseInt(e.key, 10) - 1;
      if (index >= 0 && index < 9) selectSlot(index);
    });
    document.addEventListener('keyup', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = false;
      if (k === ' ') keys.space = false;
      if (k === 'shift') keys.shift = false;
    });
    window.addEventListener('wheel', function (e) {
      if (document.pointerLockElement !== canvas || VC.UI.isInventoryOpen()) return;
      var dir = e.deltaY > 0 ? 1 : -1;
      selectSlot((selectedSlot + dir + 9) % 9);
    }, { passive: true });
    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      viewmodel.resize(camera.aspect);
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
      renderer.setClearColor(0x87ceeb, 1);
      document.getElementById('game').appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x87ceeb);
      scene.fog = new THREE.Fog(0x87ceeb, 45, 78);
      scene.add(new THREE.AmbientLight(0xffffff, 0.65));
      var sun = new THREE.DirectionalLight(0xffffff, 0.5);
      sun.position.set(0.5, 1, 0.3);
      scene.add(sun);

      camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
      camera.rotation.order = 'YXZ';

      highlighter = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
        new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 })
      );
      highlighter.visible = false;
      scene.add(highlighter);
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
        viewmodel = new VC.Viewmodel(canvas);
        viewmodel.resize(camera.aspect);
      } catch (e) {
        loadingError(e);
        return;
      }

      setLoading(40, 'Generating terrain…');
      setTimeout(function () {
        try {
          loadGame();
          mobs = new VC.MobManager(scene, world);
          buildInitialChunks();
        } catch (e) {
          loadingError(e);
          return;
        }
        setLoading(100, 'Ready!');
        try {
          VC.UI.init(atlasCanvas, inventory, selectedSlot);
          VC.UI.onSelect = selectSlot;
          bindInput();
          VC.UI.setModeUI(mode);
          VC.UI.setVitals(health, hunger, air, MAX_AIR, mode, false);
          refreshHeldItem();
          var overlay = document.getElementById('loading');
          overlay.classList.add('done');
          setTimeout(function () { overlay.style.display = 'none'; }, 450);
          requestAnimationFrame(loop);
        } catch (e) {
          loadingError(e);
        }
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
    if (!VC.UI.isInventoryOpen()) {
      updatePlayer(dt);
      mobs.update(dt, player, mobHooks);
    }
    attackCooldown = Math.max(0, attackCooldown - dt);
    updateMining(dt);
    updateChunkStreaming();
    processStreamQueue(6);
    var moving = Math.abs(player.vx) + Math.abs(player.vz) > 0.1;
    viewmodel.update(dt, moving);
    camera.position.set(player.x, player.y + VC.Physics.EYE_HEIGHT, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    viewmodel.render(renderer, scene, camera);

    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0; fpsTime = 0;
      VC.UI.setDebug(
        fps + ' FPS | ' +
        player.x.toFixed(1) + ' ' + player.y.toFixed(1) + ' ' + player.z.toFixed(1) + ' | ' +
        (mode === 'creative' ? 'Creative' : 'Survival') + ' | ' +
        mobs.mobs.length + ' mobs | ' + Object.keys(chunkMeshes).length + ' chunks'
      );
    }
  }

  window.addEventListener('load', init);
})();
