/* World storage, procedural generation, raycasting, and chunk meshing.
 * No THREE.js dependency: buildChunkData() returns raw vertex arrays. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var SX = 128, SY = 64, SZ = 128, CHUNK = 16, SEA = 10;
  var BIOME_PLAINS = 0, BIOME_DESERT = 1, BIOME_SNOW = 2;

  // ---------- noise ----------

  function makePerm(rand) {
    var perm = [];
    for (var i = 0; i < 256; i++) perm.push(i);
    for (var j = 255; j > 0; j--) {
      var k = Math.floor(rand() * (j + 1));
      var tmp = perm[j]; perm[j] = perm[k]; perm[k] = tmp;
    }
    return perm;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }

  function makeNoise2D(rand) {
    var perm = makePerm(rand);
    function hash(ix, iz) {
      return perm[(perm[ix & 255] + (iz & 255)) & 255] / 255;
    }
    return function (x, z) {
      var x0 = Math.floor(x), z0 = Math.floor(z);
      var fx = smooth(x - x0), fz = smooth(z - z0);
      var v00 = hash(x0, z0), v10 = hash(x0 + 1, z0);
      var v01 = hash(x0, z0 + 1), v11 = hash(x0 + 1, z0 + 1);
      return v00 + (v10 - v00) * fx + (v01 - v00) * fz + (v00 - v10 - v01 + v11) * fx * fz;
    };
  }

  function makeNoise3D(rand) {
    var perm = makePerm(rand);
    function hash(ix, iy, iz) {
      return perm[(perm[(perm[ix & 255] + (iy & 255)) & 255] + (iz & 255)) & 255] / 255;
    }
    return function (x, y, z) {
      var x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
      var fx = smooth(x - x0), fy = smooth(y - y0), fz = smooth(z - z0);
      var c000 = hash(x0, y0, z0), c100 = hash(x0 + 1, y0, z0);
      var c010 = hash(x0, y0 + 1, z0), c110 = hash(x0 + 1, y0 + 1, z0);
      var c001 = hash(x0, y0, z0 + 1), c101 = hash(x0 + 1, y0, z0 + 1);
      var c011 = hash(x0, y0 + 1, z0 + 1), c111 = hash(x0 + 1, y0 + 1, z0 + 1);
      var x00 = c000 + (c100 - c000) * fx, x10 = c010 + (c110 - c010) * fx;
      var x01 = c001 + (c101 - c001) * fx, x11 = c011 + (c111 - c011) * fx;
      var y0v = x00 + (x10 - x00) * fy, y1v = x01 + (x11 - x01) * fy;
      return y0v + (y1v - y0v) * fz;
    };
  }

  function fbm2(noise, x, z, octaves) {
    var sum = 0, amp = 1, freq = 1, norm = 0;
    for (var i = 0; i < octaves; i++) {
      sum += noise(x * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }

  // Value-noise fBm clusters tightly around 0.5; stretch contrast for usable ranges.
  function stretch(v, k) {
    return Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  }

  // ---------- cube faces ----------
  // Corners ordered bottom-left, bottom-right, top-right, top-left as seen
  // from outside the block; triangles [0,1,2] [0,2,3] are counter-clockwise.

  var FACES = [
    { dir: [0, 0, 1], tile: 'side', shade: 0.8, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { dir: [0, 0, -1], tile: 'side', shade: 0.8, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
    { dir: [1, 0, 0], tile: 'side', shade: 0.65, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
    { dir: [-1, 0, 0], tile: 'side', shade: 0.65, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { dir: [0, 1, 0], tile: 'top', shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
    { dir: [0, -1, 0], tile: 'bottom', shade: 0.5, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] }
  ];

  function faceVisible(t, n) {
    if (n === VC.AIR) return true;
    if (t === VC.WATER) return false;
    return n === VC.WATER;
  }

  // ---------- world ----------

  function World(seed) {
    this.seed = seed >>> 0;
    this.data = new Uint8Array(SX * SY * SZ);
    this.edits = new Map();
    this.chests = new Map();
    this.heights = new Int16Array(SX * SZ);
    this.biomes = new Uint8Array(SX * SZ);
    this.generate();
  }

  World.prototype.index = function (x, y, z) {
    return (y * SZ + z) * SX + x;
  };
  World.prototype.inBounds = function (x, y, z) {
    return x >= 0 && x < SX && y >= 0 && y < SY && z >= 0 && z < SZ;
  };
  World.prototype.getBlock = function (x, y, z) {
    if (y < 0) return VC.BEDROCK;
    if (x < 0 || x >= SX || z < 0 || z >= SZ || y >= SY) return VC.AIR;
    return this.data[this.index(x, y, z)];
  };
  World.prototype.setRaw = function (x, y, z, type) {
    if (!this.inBounds(x, y, z)) return;
    this.data[this.index(x, y, z)] = type;
  };
  World.prototype.setBlock = function (x, y, z, type) {
    if (!this.inBounds(x, y, z)) return false;
    var i = this.index(x, y, z);
    if (this.data[i] === type) return false;
    this.data[i] = type;
    this.edits.set(x + ',' + y + ',' + z, type);
    return true;
  };

  World.prototype.serialize = function () {
    var edits = [];
    this.edits.forEach(function (type, k) {
      var p = k.split(',');
      edits.push([+p[0], +p[1], +p[2], type]);
    });
    var chests = [];
    this.chests.forEach(function (c) {
      chests.push({ x: c.x, y: c.y, z: c.z, kind: c.kind, loot: c.loot });
    });
    return { v: 4, seed: this.seed, edits: edits, chests: chests };
  };
  World.deserialize = function (obj) {
    var w = new World(obj.seed);
    obj.edits.forEach(function (e) { w.setBlock(e[0], e[1], e[2], e[3]); });
    if (obj.chests) {
      obj.chests.forEach(function (c) {
        w.chests.set(c.x + ',' + c.y + ',' + c.z,
          { x: c.x, y: c.y, z: c.z, kind: c.kind, loot: c.loot });
      });
    }
    return w;
  };
  World.prototype.addChest = function (x, y, z, kind, rand) {
    this.chests.set(x + ',' + y + ',' + z, {
      x: x, y: y, z: z, kind: kind, loot: VC.rollLoot(kind, rand)
    });
  };

  World.prototype.generate = function () {
    var rand = VC.mulberry32(this.seed);
    var cont = makeNoise2D(rand), ridge = makeNoise2D(rand), temp = makeNoise2D(rand);
    var cave = makeNoise3D(rand);
    var oreRand = VC.mulberry32((this.seed ^ 0x9e3779b9) >>> 0);
    var treeRand = VC.mulberry32((this.seed ^ 0x85ebca6b) >>> 0);
    var structRand = VC.mulberry32((this.seed ^ 0xabcdef01) >>> 0);
    var oreSpots = [];
    var x, y, z;

    var temps = new Float32Array(SX * SZ);
    for (x = 0; x < SX; x++) {
      for (z = 0; z < SZ; z++) {
        var cn = stretch(fbm2(cont, x * 0.008, z * 0.008, 4), 3);
        var rn0 = stretch(ridge(x * 0.02 + 50, z * 0.02 + 50), 3);
        var rn = 1 - Math.abs(rn0 * 2 - 1);
        var h = Math.floor(4 + cn * 16 + Math.pow(rn, 4) * 28);
        h = Math.max(3, Math.min(SY - 14, h));
        this.heights[x + z * SX] = h;
        temps[x + z * SX] = fbm2(temp, x * 0.012 + 200, z * 0.012 + 200, 2);
      }
    }

    // Biome thresholds from temperature percentiles: ~20% snow, ~20% desert.
    var sorted = new Float32Array(temps);
    sorted.sort();
    var tSnow = sorted[Math.floor(sorted.length * 0.2)];
    var tDesert = sorted[Math.floor(sorted.length * 0.8)];
    for (x = 0; x < SX; x++) {
      for (z = 0; z < SZ; z++) {
        var t = temps[x + z * SX];
        this.biomes[x + z * SX] = t < tSnow ? BIOME_SNOW : (t > tDesert ? BIOME_DESERT : BIOME_PLAINS);
      }
    }

    var trees = [];
    for (x = 0; x < SX; x++) {
      for (z = 0; z < SZ; z++) {
        var h = this.heights[x + z * SX];
        var biome = this.biomes[x + z * SX];
        for (y = 0; y < h; y++) {
          var type;
          if (y === 0) {
            type = VC.BEDROCK;
          } else if (y === h - 1) {
            if (h <= SEA + 1) type = VC.SAND;
            else if (h > 32) type = VC.STONE;
            else if (biome === BIOME_DESERT) type = VC.SAND;
            else if (biome === BIOME_SNOW) type = VC.SNOW;
            else type = VC.GRASS;
          } else if (y < h - 3 && Math.abs(cave(x * 0.09, y * 0.09, z * 0.09) - 0.5) < 0.045) {
            continue;
          } else if (y >= h - 4) {
            type = biome === BIOME_DESERT ? VC.SAND : VC.DIRT;
          } else {
            type = VC.STONE;
            var r = oreRand();
            if (r < 0.004) oreSpots.push([x, y, z, VC.COAL_ORE]);
            else if (r < 0.004 + (y < 24 ? 0.012 : 0.005)) oreSpots.push([x, y, z, VC.IRON_ORE]);
          }
          this.setRaw(x, y, z, type);
        }
        for (y = h; y < SEA; y++) this.setRaw(x, y, z, VC.WATER);

        if (biome === BIOME_PLAINS && h > SEA + 1 && h < 30 && treeRand() < 0.02 &&
            x > 3 && x < SX - 4 && z > 3 && z < SZ - 4) {
          var close = trees.some(function (tr) {
            return Math.max(Math.abs(tr[0] - x), Math.abs(tr[1] - z)) < 4;
          });
          if (!close) {
            trees.push([x, z]);
            var trunkH = 4 + Math.floor(treeRand() * 3);
            var base = h;
            for (var i = 0; i < trunkH; i++) this.setRaw(x, base + i, z, VC.LOG);
            var leafBase = base + trunkH - 2;
            for (var dy = 0; dy <= 2; dy++) {
              var radius = dy === 2 ? 1 : 2;
              for (var dx = -radius; dx <= radius; dx++) {
                for (var dz = -radius; dz <= radius; dz++) {
                  if (Math.abs(dx) === radius && Math.abs(dz) === radius) continue;
                  var lx = x + dx, lz = z + dz, ly = leafBase + dy;
                  if (!this.inBounds(lx, ly, lz)) continue;
                  if (this.data[this.index(lx, ly, lz)] === VC.AIR) this.setRaw(lx, ly, lz, VC.LEAVES);
                }
              }
            }
          }
        }
      }
    }

    // ore veins grown from the recorded candidate spots
    for (var v = 0; v < oreSpots.length; v++) {
      var s = oreSpots[v];
      if (this.getBlock(s[0], s[1], s[2]) !== VC.STONE) continue;
      placeVein(this, s[0], s[1], s[2], s[3], oreRand, 3 + Math.floor(oreRand() * 4));
    }

    // structures with loot chests
    for (var d = 0; d < 6; d++) this.generateDungeon(structRand);
    for (var si = 0; si < 5; si++) this.generateSkyIsland(structRand);
    for (var ru = 0; ru < 8; ru++) this.generateRuin(structRand);
  };

  function placeVein(world, x, y, z, type, rand, count) {
    var spots = [[x, y, z]];
    for (var i = 1; i < count; i++) {
      var p = spots[Math.floor(rand() * spots.length)];
      var dir = Math.floor(rand() * 6);
      var nx = p[0] + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
      var ny = p[1] + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
      var nz = p[2] + (dir === 4 ? 1 : dir === 5 ? -1 : 0);
      if (world.getBlock(nx, ny, nz) === VC.STONE) spots.push([nx, ny, nz]);
    }
    for (var j = 0; j < spots.length; j++) {
      world.setRaw(spots[j][0], spots[j][1], spots[j][2], type);
    }
  }

  // Buried brick room with a loot chest.
  World.prototype.generateDungeon = function (rand) {
    var x = 4 + Math.floor(rand() * (SX - 8));
    var z = 4 + Math.floor(rand() * (SZ - 8));
    var h = this.heights[x + z * SX];
    var maxY = Math.min(h - 6, 20);
    if (maxY < 5) return;
    var y0 = 3 + Math.floor(rand() * (maxY - 3));
    for (var dx = -3; dx <= 3; dx++) {
      for (var dy = -1; dy <= 3; dy++) {
        for (var dz = -3; dz <= 3; dz++) {
          var edge = Math.abs(dx) === 3 || Math.abs(dz) === 3 || dy === -1 || dy === 3;
          this.setRaw(x + dx, y0 + dy, z + dz, edge ? VC.BRICK : VC.AIR);
        }
      }
    }
    this.setRaw(x, y0, z, VC.CHEST);
    this.addChest(x, y0, z, 'dungeon', rand);
  };

  // Floating island high in the sky with a chest and a small tree.
  World.prototype.generateSkyIsland = function (rand) {
    var x = 6 + Math.floor(rand() * (SX - 12));
    var z = 6 + Math.floor(rand() * (SZ - 12));
    var h = this.heights[x + z * SX];
    var y = Math.max(40, h + 6) + Math.floor(rand() * 4);
    if (y > SY - 8) return;
    var R = 3;
    for (var dx = -R; dx <= R; dx++) {
      for (var dz = -R; dz <= R; dz++) {
        var d2 = dx * dx + dz * dz;
        if (d2 > R * R + 1) continue;
        var depth = d2 > R * R - 2 ? 1 : 3;
        for (var k = 0; k < depth; k++) {
          this.setRaw(x + dx, y - k, z + dz, k === 0 ? VC.GRASS : VC.DIRT);
        }
      }
    }
    this.setRaw(x, y + 1, z, VC.CHEST);
    this.addChest(x, y + 1, z, 'sky', rand);
    if (rand() < 0.5) {
      this.setRaw(x + 2, y + 1, z, VC.LOG);
      this.setRaw(x + 2, y + 2, z, VC.LEAVES);
      this.setRaw(x + 1, y + 2, z, VC.LEAVES);
      this.setRaw(x + 3, y + 2, z, VC.LEAVES);
      this.setRaw(x + 2, y + 2, z + 1, VC.LEAVES);
      this.setRaw(x + 2, y + 2, z - 1, VC.LEAVES);
      this.setRaw(x + 2, y + 3, z, VC.LEAVES);
    }
  };

  // Surface stone-circle ruin with a chest in the middle.
  World.prototype.generateRuin = function (rand) {
    var x = 4 + Math.floor(rand() * (SX - 8));
    var z = 4 + Math.floor(rand() * (SZ - 8));
    var h = this.heights[x + z * SX];
    var biome = this.biomes[x + z * SX];
    if (h <= SEA + 1 || h >= 30 || biome === BIOME_SNOW) return;
    for (var dx = -3; dx <= 3; dx++) {
      for (var dz = -3; dz <= 3; dz++) {
        var d2 = dx * dx + dz * dz;
        if (d2 >= 6 && d2 <= 10) {
          if (rand() < 0.8) {
            var ph = 1 + Math.floor(rand() * 3);
            for (var yy = 0; yy < ph; yy++) {
              this.setRaw(x + dx, h + yy, z + dz, (dx + dz) % 2 === 0 ? VC.BRICK : VC.STONE);
            }
          }
        } else if (d2 < 6) {
          this.setRaw(x + dx, h, z + dz, VC.AIR);
        }
      }
    }
    this.setRaw(x, h, z, VC.CHEST);
    this.addChest(x, h, z, 'ruin', rand);
  };

  World.prototype.raycast = function (ox, oy, oz, dx, dy, dz, maxDist, skipLiquids) {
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
      var type = this.getBlock(x, y, z);
      if (type !== VC.AIR && !(skipLiquids && VC.isLiquid(type))) {
        return { x: x, y: y, z: z, type: type, nx: nx, ny: ny, nz: nz, dist: t };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  };

  World.prototype.buildChunkData = function (cx, cz) {
    var solid = { position: [], uv: [], color: [], index: [] };
    var water = { position: [], uv: [], color: [], index: [] };
    var x0 = cx * CHUNK, z0 = cz * CHUNK;
    for (var x = x0; x < x0 + CHUNK; x++) {
      for (var z = z0; z < z0 + CHUNK; z++) {
        for (var y = 0; y < SY; y++) {
          var t = this.getBlock(x, y, z);
          if (t === VC.AIR) continue;
          var def = VC.DEFS[t];
          if (!def) continue;
          var out = t === VC.WATER ? water : solid;
          for (var f = 0; f < FACES.length; f++) {
            var face = FACES[f];
            var n = this.getBlock(x + face.dir[0], y + face.dir[1], z + face.dir[2]);
            if (!faceVisible(t, n)) continue;
            var tileName = face.tile === 'top' ? def.tiles.top :
                           face.tile === 'bottom' ? def.tiles.bottom : def.tiles.side;
            var uv = VC.Atlas.uv(tileName);
            var base = out.position.length / 3;
            for (var c = 0; c < 4; c++) {
              var corner = face.corners[c];
              out.position.push(x + corner[0], y + corner[1], z + corner[2]);
              if (c === 0) out.uv.push(uv.u0, uv.v0);
              else if (c === 1) out.uv.push(uv.u1, uv.v0);
              else if (c === 2) out.uv.push(uv.u1, uv.v1);
              else out.uv.push(uv.u0, uv.v1);
              out.color.push(face.shade, face.shade, face.shade);
            }
            out.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }
    return { solid: solid, water: water };
  };

  VC.World = World;
  VC.SX = SX; VC.SY = SY; VC.SZ = SZ; VC.CHUNK = CHUNK; VC.SEA = SEA;
  VC.FACES = FACES;
  VC.BIOME_PLAINS = BIOME_PLAINS; VC.BIOME_DESERT = BIOME_DESERT; VC.BIOME_SNOW = BIOME_SNOW;
})();
