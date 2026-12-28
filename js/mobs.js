/* Mobs: blocky models, simple AI, spawning, melee raycast, and explosions. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var DEFS = {
    pig: {
      name: 'Pig', health: 10, speed: 1.1, hostile: false,
      w: 0.9, h: 0.9, bodyW: 0.8, bodyH: 0.5, bodyL: 1.0,
      bodyColor: 0xe8a0a0, legColor: 0xd08888, legs: 4, legH: 0.35,
      headSize: 0.55, face: 'pig', drop: 'porkchop', dropCount: 1
    },
    zombie: {
      name: 'Zombie', health: 20, speed: 2.1, hostile: true,
      attackDamage: 2, attackRange: 1.7, attackCooldown: 1.2,
      w: 0.6, h: 1.8, bodyW: 0.6, bodyH: 0.75, bodyL: 0.3,
      bodyColor: 0x3a7a6a, legColor: 0x2a3a6a, legs: 2, legH: 0.75,
      headSize: 0.5, face: 'zombie', skinColor: 0x4a7a3a,
      drop: 'rotten_flesh', dropCount: 1, armsForward: true
    },
    creeper: {
      name: 'Creeper', health: 10, speed: 2.3, hostile: true, explosive: true,
      w: 0.6, h: 1.7, bodyW: 0.6, bodyH: 0.75, bodyL: 0.3,
      bodyColor: 0x6aa84f, legColor: 0x5a9844, legs: 4, legH: 0.7,
      headSize: 0.5, face: 'creeper'
    }
  };

  // ---------- generated face textures ----------

  function faceTexture(kind) {
    var c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    var ctx = c.getContext('2d');
    function px(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
    if (kind === 'creeper') {
      px(0, 0, 16, 16, '#6aa84f');
      px(3, 4, 3, 4, '#101010'); px(10, 4, 3, 4, '#101010');
      px(7, 8, 2, 3, '#101010');
      px(5, 10, 6, 2, '#101010');
      px(4, 12, 2, 2, '#101010'); px(10, 12, 2, 2, '#101010');
    } else if (kind === 'zombie') {
      px(0, 0, 16, 16, '#4a7a3a');
      px(3, 4, 3, 2, '#e8e8e8'); px(10, 4, 3, 2, '#e8e8e8');
      px(4, 4, 1, 2, '#101010'); px(11, 4, 1, 2, '#101010');
      px(5, 10, 6, 2, '#2a4a1a');
      px(6, 10, 1, 2, '#e8e8e8'); px(9, 10, 1, 2, '#e8e8e8');
    } else {
      px(0, 0, 16, 16, '#e8a0a0');
      px(3, 4, 2, 2, '#402020'); px(11, 4, 2, 2, '#402020');
      px(5, 7, 6, 5, '#d08888');
      px(6, 8, 1, 2, '#402020'); px(9, 8, 1, 2, '#402020');
    }
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  // ---------- model ----------

  function buildModel(type, faceTextures) {
    var def = DEFS[type];
    var group = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: def.bodyColor });
    var legMat = new THREE.MeshLambertMaterial({ color: def.legColor });

    var body = new THREE.Mesh(new THREE.BoxGeometry(def.bodyW, def.bodyH, def.bodyL), bodyMat);
    var legH = def.legH;
    body.position.y = legH + def.bodyH / 2;
    group.add(body);

    var headMats = [
      new THREE.MeshLambertMaterial({ color: def.skinColor || def.bodyColor }),
      new THREE.MeshLambertMaterial({ color: def.skinColor || def.bodyColor }),
      new THREE.MeshLambertMaterial({ color: def.skinColor || def.bodyColor }),
      new THREE.MeshLambertMaterial({ color: def.skinColor || def.bodyColor }),
      new THREE.MeshLambertMaterial({ map: faceTextures[def.face] }),
      new THREE.MeshLambertMaterial({ color: def.skinColor || def.bodyColor })
    ];
    var head = new THREE.Mesh(new THREE.BoxGeometry(def.headSize, def.headSize, def.headSize), headMats);
    head.position.y = legH + def.bodyH + def.headSize / 2 - 0.05;
    head.position.z = def.bodyL / 2 * 0.4;
    group.add(head);

    var legs = [];
    var legGeo = new THREE.BoxGeometry(0.22, legH, 0.22);
    var offX = def.bodyW / 2 - 0.11, offZ = def.bodyL / 2 - 0.11;
    var spots = def.legs === 4
      ? [[-offX, -offZ], [offX, -offZ], [-offX, offZ], [offX, offZ]]
      : [[-offX, 0], [offX, 0]];
    for (var i = 0; i < spots.length; i++) {
      var leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(spots[i][0], legH / 2, spots[i][1]);
      group.add(leg);
      legs.push(leg);
    }

    if (def.armsForward) {
      var armGeo = new THREE.BoxGeometry(0.18, 0.18, 0.6);
      var armMat = new THREE.MeshLambertMaterial({ color: def.skinColor });
      var armL = new THREE.Mesh(armGeo, armMat);
      armL.position.set(-def.bodyW / 2 - 0.09, legH + def.bodyH * 0.7, 0.3);
      var armR = new THREE.Mesh(armGeo, armMat);
      armR.position.set(def.bodyW / 2 + 0.09, legH + def.bodyH * 0.7, 0.3);
      group.add(armL); group.add(armR);
    }

    return { group: group, legs: legs, bodyMat: bodyMat };
  }

  // ---------- manager ----------

  function MobManager(scene, world) {
    this.scene = scene;
    this.world = world;
    this.mobs = [];
    this.spawnTimer = 2;
    this.faceTextures = {
      pig: faceTexture('pig'),
      zombie: faceTexture('zombie'),
      creeper: faceTexture('creeper')
    };
  }

  MobManager.prototype.spawnMob = function (type, x, y, z) {
    var def = DEFS[type];
    var model = buildModel(type, this.faceTextures);
    model.group.position.set(x, y, z);
    this.scene.add(model.group);
    var mob = {
      type: type, x: x, y: y, z: z,
      vx: 0, vy: 0, vz: 0, onGround: false,
      health: def.health, maxHealth: def.health,
      model: model, yaw: 0, walkPhase: 0,
      wanderTimer: 0, wanderX: 0, wanderZ: 0,
      attackTimer: 0, fuse: 0, dead: false, flashTimer: 0, stun: 0
    };
    this.mobs.push(mob);
    return mob;
  };

  MobManager.prototype.removeMob = function (mob) {
    mob.dead = true;
    if (mob.model) this.scene.remove(mob.model.group);
    var i = this.mobs.indexOf(mob);
    if (i >= 0) this.mobs.splice(i, 1);
  };

  function countType(mobs, type) {
    var n = 0;
    for (var i = 0; i < mobs.length; i++) if (mobs[i].type === type) n++;
    return n;
  }

  MobManager.prototype.trySpawn = function (player) {
    if (this.mobs.length >= 12) return;
    var options = [];
    if (countType(this.mobs, 'pig') < 4) options.push('pig');
    if (countType(this.mobs, 'zombie') < 4) options.push('zombie');
    if (countType(this.mobs, 'creeper') < 3) options.push('creeper');
    if (!options.length) return;
    var type = options[Math.floor(Math.random() * options.length)];
    var world = this.world;

    for (var attempt = 0; attempt < 12; attempt++) {
      var angle = Math.random() * Math.PI * 2;
      var dist = 16 + Math.random() * 24;
      var x = Math.floor(player.x + Math.cos(angle) * dist);
      var z = Math.floor(player.z + Math.sin(angle) * dist);
      if (!world.inHorizontallBounds(x, z)) continue;
      if (x < -VC.WORLD_RADIUS + 2 || x >= VC.WORLD_RADIUS - 2 ||
          z < -VC.WORLD_RADIUS + 2 || z >= VC.WORLD_RADIUS - 2) continue;

      if (type === 'zombie') {
        var y = 3 + Math.floor(Math.random() * (VC.SEA - 4));
        if (world.getBlock(x, y, z) === VC.AIR && world.getBlock(x, y + 1, z) === VC.AIR &&
            VC.isSolid(world.getBlock(x, y - 1, z))) {
          this.spawnMob(type, x + 0.5, y, z + 0.5);
          return;
        }
      } else {
        var h = world.heightAt(x, z);
        if (h <= VC.SEA + 1 || h >= 30) continue;
        var top = world.getBlock(x, h - 1, z);
        if (type === 'pig' && top !== VC.GRASS) continue;
        if (!VC.isSolid(top)) continue;
        if (world.getBlock(x, h, z) !== VC.AIR || world.getBlock(x, h + 1, z) !== VC.AIR) continue;
        this.spawnMob(type, x + 0.5, h, z + 0.5);
        return;
      }
    }
  };

  function moveMob(manager, mob, dt, mx, mz) {
    var def = DEFS[mob.type];
    var world = manager.world;
    var radius = def.w / 2;
    mob.vy -= 24 * dt;
    if (mob.vy < -30) mob.vy = -30;

    var wasGround = mob.onGround;
    var axes = [['x', mx], ['z', mz]];
    for (var i = 0; i < axes.length; i++) {
      var axis = axes[i][0], amount = axes[i][1] * dt;
      if (amount === 0) continue;
      var old = mob[axis];
      mob[axis] += amount;
      if (!VC.Physics.collidesBox(world, mob.x, mob.y, mob.z, radius, def.h)) continue;
      if (wasGround &&
          !VC.Physics.collidesBox(world, mob.x, mob.y + 1, mob.z, radius, def.h) &&
          !VC.Physics.collidesBox(world, old, mob.y + 1, mob.z, radius, def.h)) {
        mob.y += 1;
        continue;
      }
      mob[axis] = old;
    }

    mob.onGround = false;
    mob.y += mob.vy * dt;
    if (VC.Physics.collidesBox(world, mob.x, mob.y, mob.z, radius, def.h)) {
      if (mob.vy < 0) {
        mob.y = Math.ceil(mob.y - 1e-9);
        mob.onGround = true;
      } else {
        mob.y -= mob.vy * dt;
      }
      mob.vy = 0;
    }
    if (mob.y < -10) manager.removeMob(mob);
  }

  MobManager.prototype.update = function (dt, player, hooks) {
    var world = this.world;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 2.5;
      this.trySpawn(player);
    }

    for (var i = this.mobs.length - 1; i >= 0; i--) {
      var mob = this.mobs[i];
      var def = DEFS[mob.type];
      var dx = player.x - mob.x, dz = player.z - mob.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 64) { this.removeMob(mob); continue; }

      var mx = 0, mz = 0, moving = false;
      if (def.hostile && dist < 16) {
        if (dist > 0.001) { mx = dx / dist; mz = dz / dist; moving = true; }
        if (def.explosive) {
          if (dist < 2.6) {
            mob.fuse += dt;
            var flash = Math.floor(mob.fuse * 10) % 2 === 0;
            mob.model.bodyMat.color.setHex(flash ? 0xffffff : 0xff3030);
            mx = 0; mz = 0; moving = false;
            if (mob.fuse >= 1.5) {
              hooks.explode(mob);
              this.removeMob(mob);
              continue;
            }
          } else {
            mob.fuse = 0;
            mob.model.bodyMat.color.setHex(def.bodyColor);
          }
        } else if (def.attackDamage && dist < def.attackRange) {
          mx = 0; mz = 0; moving = false;
          mob.attackTimer -= dt;
          if (mob.attackTimer <= 0) {
            mob.attackTimer = def.attackCooldown;
            hooks.damagePlayer(def.attackDamage);
          }
        }
      } else {
        // passive wander
        mob.wanderTimer -= dt;
        if (mob.wanderTimer <= 0) {
          mob.wanderTimer = 2 + Math.random() * 3;
          if (Math.random() < 0.4) { mob.wanderX = 0; mob.wanderZ = 0; }
          else {
            var a = Math.random() * Math.PI * 2;
            mob.wanderX = Math.cos(a); mob.wanderZ = Math.sin(a);
          }
        }
        mx = mob.wanderX; mz = mob.wanderZ;
        moving = mx !== 0 || mz !== 0;
      }

      if (mob.stun > 0) {
        mob.stun -= dt;
        mx = 0; mz = 0; moving = false;
      }
      if (mob.flashTimer > 0) {
        mob.flashTimer -= dt;
        if (mob.flashTimer <= 0 && mob.model) {
          var fusing = def.explosive && mob.fuse > 0;
          mob.model.bodyMat.color.setHex(fusing ? 0xff3030 : def.bodyColor);
        }
      }

      if (moving) {
        moveMob(this, mob, dt, mx * def.speed, mz * def.speed);
        mob.yaw = Math.atan2(mx, mz);
        mob.walkPhase += dt * def.speed * 5;
      } else {
        moveMob(this, mob, dt, 0, 0);
      }

      mob.model.group.position.set(mob.x, mob.y, mob.z);
      mob.model.group.rotation.y = mob.yaw;
      for (var l = 0; l < mob.model.legs.length; l++) {
        mob.model.legs[l].rotation.x = moving ? Math.sin(mob.walkPhase + l * Math.PI) * 0.5 : 0;
      }
    }
  };

  // ray vs mob AABB; returns {mob, dist} of nearest hit
  MobManager.prototype.raycast = function (ox, oy, oz, dx, dy, dz, maxDist) {
    var best = null;
    for (var i = 0; i < this.mobs.length; i++) {
      var mob = this.mobs[i];
      var def = DEFS[mob.type];
      var minX = mob.x - def.w / 2, maxX = mob.x + def.w / 2;
      var minY = mob.y, maxY = mob.y + def.h;
      var minZ = mob.z - def.w / 2, maxZ = mob.z + def.w / 2;
      var tMin = 0, tMax = maxDist, hit = true;
      var o = [ox, oy, oz], d = [dx, dy, dz];
      var mn = [minX, minY, minZ], mx = [maxX, maxY, maxZ];
      for (var a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) {
          if (o[a] < mn[a] || o[a] > mx[a]) { hit = false; break; }
        } else {
          var t1 = (mn[a] - o[a]) / d[a], t2 = (mx[a] - o[a]) / d[a];
          if (t1 > t2) { var tmp = t1; t1 = t2; t2 = tmp; }
          tMin = Math.max(tMin, t1);
          tMax = Math.min(tMax, t2);
          if (tMin > tMax) { hit = false; break; }
        }
      }
      if (hit && tMin <= maxDist && (!best || tMin < best.dist)) {
        best = { mob: mob, dist: tMin };
      }
    }
    return best;
  };

  MobManager.prototype.damageMob = function (mob, amount, hooks) {
    if (mob.dead) return;
    mob.health -= amount;
    // hit feedback: white flash and a brief stun
    mob.flashTimer = 0.15;
    mob.stun = 0.25;
    if (mob.model && mob.model.bodyMat) mob.model.bodyMat.color.setHex(0xffffff);
    if (mob.health <= 0) {
      var def = DEFS[mob.type];
      hooks.onMobDeath(mob, def);
      this.removeMob(mob);
    }
  };

  VC.MobManager = MobManager;
  VC.MOB_DEFS = DEFS;
})();
