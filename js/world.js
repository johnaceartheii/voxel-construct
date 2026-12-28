/* Chunk-lazy world: procedural generation on demand over a 1024x1024 block
 * area, block storage with an edit overlay, raycasting, and chunk meshing.
 * No THREE.js dependency: buildChunkData() returns raw vertex arrays. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var WORLD_RADIUS = 512; // playable area: -512..511 on x and z (1024x1024 blocks)
  var SY = 64, CHUNK = 16, SEA = 10;
  var CHUNKS_SIDE = WORLD_RADIUS * 2 / CHUNK; // 64 chunks per side
  var BIOME_PLAINS = 0, BIOME_DESERT = 1, BIOME_SNOW = 2;
  var MAX_CACHED_CHUNKS = 800;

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

  function hashSeed(seed, a, b, salt) {
    var h = (seed ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ salt) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h ^= h >>> 16;
    return h >>> 0;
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
    this.edits = new Map();
    this.chunks = new Map();       // "cx,cz" -> Uint8Array chunk terrain
    this.chunkChests = new Map();  // "cx,cz" -> [{x,y,z,kind}]
    this.columns = new Map();      // "x,z" -> {h, biome}
    this.trees = new Map();        // "cx,cz" -> [[x,base,z,trunkH]]
    var rand = VC.mulberry32(this.seed);
    this.noiseCont = makeNoise2D(rand);
    this.noiseRidge = makeNoise2D(rand);
    this.noiseTemp = makeNoise2D(rand);
    this.noiseCave = makeNoise3D(rand);
  }

  World.prototype.inHorizontallBounds = function (x, z) {
    return x >= -WORLD_RADIUS && x < WORLD_RADIUS && z >= -WORLD_RADIUS && z < WORLD_RADIUS;
  };

  World.prototype.column = function (x, z) {
    var key = x + ',' + z;
    var c = this.columns.get(key);
    if (c) return c;
    var cn = stretch(fbm2(this.noiseCont, x * 0.008, z * 0.008, 4), 3);
    var rn0 = stretch(this.noiseRidge(x * 0.02 + 50, z * 0.02 + 50), 3);
    var rn = 1 - Math.abs(rn0 * 2 - 1);
    var h = Math.floor(4 + cn * 16 + Math.pow(rn, 4) * 28);
    h = Math.max(3, Math.min(SY - 14, h));
    var t = fbm2(this.noiseTemp, x * 0.012 + 200, z * 0.012 + 200, 2);
    // Fixed thresholds near the 20th/80th percentiles of the temperature noise.
    var biome = t < 0.35 ? BIOME_SNOW : (t > 0.64 ? BIOME_DESERT : BIOME_PLAINS);
    c = { h: h, biome: biome };
    this.columns.set(key, c);
    if (this.columns.size > 40000) this.columns.clear();
    return c;
  };
  World.prototype.heightAt = function (x, z) { return this.column(x, z).h; };
  World.prototype.biomeAt = function (x, z) { return this.column(x, z).biome; };

  World.prototype.getBlock = function (x, y, z) {
    if (y < 0) return VC.BEDROCK;
    if (y >= SY) return VC.AIR;
    if (!this.inHorizontallBounds(x, z)) return VC.AIR;
    var edit = this.edits.get(x + ',' + y + ',' + z);
    if (edit !== undefined) return edit;
    var cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    var data = this.getChunk(cx, cz);
    return data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)];
  };

  World.prototype.setBlock = function (x, y, z, type) {
    if (y < 0 || y >= SY || !this.inHorizontallBounds(x, z)) return false;
    var cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    var data = this.getChunk(cx, cz);
    data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)] = type;
    this.edits.set(x + ',' + y + ',' + z, type);
    return true;
  };

  // Direct terrain write (generation/tests); clears any edit overlay entry.
  World.prototype.setRaw = function (x, y, z, type) {
    if (y < 0 || y >= SY || !this.inHorizontallBounds(x, z)) return;
    var cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    var data = this.getChunk(cx, cz);
    data[(y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK)] = type;
    this.edits.delete(x + ',' + y + ',' + z);
  };

  World.prototype.serialize = function () {
    var edits = [];
    this.edits.forEach(function (type, k) {
      var p = k.split(',');
      edits.push([+p[0], +p[1], +p[2], type]);
    });
    return { v: 5, seed: this.seed, edits: edits };
  };
  World.deserialize = function (obj) {
    var w = new World(obj.seed);
    obj.edits.forEach(function (e) { w.setBlock(e[0], e[1], e[2], e[3]); });
    return w;
  };

  // ---------- chunk generation ----------

  World.prototype.getChunk = function (cx, cz) {
    var key = cx + ',' + cz;
    var c = this.chunks.get(key);
    if (c) return c;
    c = this.generateChunk(cx, cz);
    this.chunks.set(key, c);
    if (this.chunks.size > MAX_CACHED_CHUNKS) {
      // drop oldest chunks (Map preserves insertion order)
      var it = this.chunks.keys();
      for (var i = 0; i < 200; i++) {
        var k = it.next().value;
        if (k === undefined) break;
        this.chunks.delete(k);
        this.chunkChests.delete(k);
      }
    }
    return c;
  };

  World.prototype.getTrees = function (cx, cz) {
    var key = cx + ',' + cz;
    if (this.trees.has(key)) return this.trees.get(key);
    var rand = VC.mulberry32(hashSeed(this.seed, cx, cz, 0x7777));
    var list = [];
    var x0 = cx * CHUNK, z0 = cz * CHUNK;
    for (var lx = 0; lx < CHUNK; lx++) {
      for (var lz = 0; lz < CHUNK; lz++) {
        var x = x0 + lx, z = z0 + lz;
        if (!this.inHorizontallBounds(x, z)) continue;
        if (x < -WORLD_RADIUS + 3 || x >= WORLD_RADIUS - 3 || z < -WORLD_RADIUS + 3 || z >= WORLD_RADIUS - 3) continue;
        var col = this.column(x, z);
        if (col.biome !== BIOME_PLAINS || col.h <= SEA + 1 || col.h >= 30) { rand(); continue; }
        if (rand() >= 0.02) continue;
        var close = list.some(function (t) {
          return Math.max(Math.abs(t[0] - x), Math.abs(t[2] - z)) < 4;
        });
        if (close) continue;
        list.push([x, col.h, z, 4 + Math.floor(rand() * 3)]);
      }
    }
    this.trees.set(key, list);
    return list;
  };

  World.prototype.generateChunk = function (cx, cz) {
    var data = new Uint8Array(CHUNK * CHUNK * SY);
    var chests = [];
    var x0 = cx * CHUNK, z0 = cz * CHUNK;
    var rand = VC.mulberry32(hashSeed(this.seed, cx, cz, 0x1234));
    var oreSpots = [];
    var lx, lz, y;

    function set(lx2, y2, lz2, type) {
      data[(y2 * CHUNK + lz2) * CHUNK + lx2] = type;
    }
    function get(lx2, y2, lz2) {
      return data[(y2 * CHUNK + lz2) * CHUNK + lx2];
    }

    for (lx = 0; lx < CHUNK; lx++) {
      for (lz = 0; lz < CHUNK; lz++) {
        var x = x0 + lx, z = z0 + lz;
        var col = this.column(x, z);
        var h = col.h, biome = col.biome;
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
          } else if (y < h - 3 && Math.abs(this.noiseCave(x * 0.09, y * 0.09, z * 0.09) - 0.5) < 0.045) {
            continue;
          } else if (y >= h - 4) {
            type = biome === BIOME_DESERT ? VC.SAND : VC.DIRT;
          } else {
            type = VC.STONE;
            var r = rand();
            if (r < 0.004) oreSpots.push([lx, y, lz, VC.COAL_ORE]);
            else if (r < 0.004 + (y < 24 ? 0.012 : 0.005)) oreSpots.push([lx, y, lz, VC.IRON_ORE]);
          }
          set(lx, y, lz, type);
        }
        for (y = h; y < SEA; y++) set(lx, y, lz, VC.WATER);
      }
    }

    // ore veins (clipped to this chunk)
    for (var v = 0; v < oreSpots.length; v++) {
      var s = oreSpots[v];
      if (get(s[0], s[1], s[2]) !== VC.STONE) continue;
      var spots = [[s[0], s[1], s[2]]];
      var count = 3 + Math.floor(rand() * 4);
      for (var i = 1; i < count; i++) {
        var p = spots[Math.floor(rand() * spots.length)];
        var dir = Math.floor(rand() * 6);
        var nx = p[0] + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
        var ny = p[1] + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
        var nz = p[2] + (dir === 4 ? 1 : dir === 5 ? -1 : 0);
        if (nx >= 0 && nx < CHUNK && nz >= 0 && nz < CHUNK && ny >= 0 && ny < SY &&
            get(nx, ny, nz) === VC.STONE) spots.push([nx, ny, nz]);
      }
      for (var j = 0; j < spots.length; j++) set(spots[j][0], spots[j][1], spots[j][2], s[3]);
    }

    // trees, including those from neighboring chunks whose canopy crosses the border
    function stamp(x, y, z, type) {
      if (x < x0 || x >= x0 + CHUNK || z < z0 || z >= z0 + CHUNK || y < 0 || y >= SY) return;
      var lx2 = x - x0, lz2 = z - z0;
      if (type === VC.LEAVES && get(lx2, y, lz2) !== VC.AIR) return;
      set(lx2, y, lz2, type);
    }
    for (var dcx = -1; dcx <= 1; dcx++) {
      for (var dcz = -1; dcz <= 1; dcz++) {
        var trees = this.getTrees(cx + dcx, cz + dcz);
        for (var t = 0; t < trees.length; t++) {
          var tr = trees[t];
          var tx = tr[0], base = tr[1], tz = tr[2], trunkH = tr[3];
          for (var i2 = 0; i2 < trunkH; i2++) stamp(tx, base + i2, tz, VC.LOG);
          var leafBase = base + trunkH - 2;
          for (var dy = 0; dy <= 2; dy++) {
            var radius = dy === 2 ? 1 : 2;
            for (var dx = -radius; dx <= radius; dx++) {
              for (var dz = -radius; dz <= radius; dz++) {
                if (Math.abs(dx) === radius && Math.abs(dz) === radius) continue;
                stamp(tx + dx, leafBase + dy, tz + dz, VC.LEAVES);
              }
            }
          }
        }
      }
    }

    // structures (kept inside the chunk so generation stays chunk-local)
    var structRand = VC.mulberry32(hashSeed(this.seed, cx, cz, 0xabcdef));
    var cxm = x0 + CHUNK / 2, czm = z0 + CHUNK / 2;
    if (structRand() < 1 / 16) this.genDungeon(data, cxm, czm, structRand, chests);
    if (structRand() < 1 / 16) this.genSkyIsland(data, cxm, czm, structRand, chests);
    if (structRand() < 1 / 10) this.genRuin(data, cxm, czm, structRand, chests);

    this.chunkChests.set(cx + ',' + cz, chests);
    return data;
  };

  // Chest loot is derived deterministically from its position.
  World.prototype.chestAt = function (x, y, z) {
    var cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    this.getChunk(cx, cz);
    var list = this.chunkChests.get(cx + ',' + cz) || [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.x === x && c.y === y && c.z === z) {
        var rand = VC.mulberry32(hashSeed(this.seed, x, y * 31 + z, 0xc4e57));
        return { kind: c.kind, loot: VC.rollLoot(c.kind, rand) };
      }
    }
    return null;
  };

  World.prototype.genDungeon = function (data, x, z, rand, chests) {
    var h = this.heightAt(x, z);
    var maxY = Math.min(h - 6, 20);
    if (maxY < 5) return;
    var y0 = 3 + Math.floor(rand() * (maxY - 3));
    var x0 = x - Math.floor(CHUNK / 2), z0 = z - Math.floor(CHUNK / 2);
    function set(lx, ly, lz, type) {
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || ly < 0 || ly >= SY) return;
      data[(ly * CHUNK + lz) * CHUNK + lx] = type;
    }
    for (var dx = -3; dx <= 3; dx++) {
      for (var dy = -1; dy <= 3; dy++) {
        for (var dz = -3; dz <= 3; dz++) {
          var edge = Math.abs(dx) === 3 || Math.abs(dz) === 3 || dy === -1 || dy === 3;
          set(x - x0 + dx, y0 + dy, z - z0 + dz, edge ? VC.BRICK : VC.AIR);
        }
      }
    }
    set(x - x0, y0, z - z0, VC.CHEST);
    chests.push({ x: x, y: y0, z: z, kind: 'dungeon' });
  };

  World.prototype.genSkyIsland = function (data, x, z, rand, chests) {
    var h = this.heightAt(x, z);
    var y = Math.max(40, h + 6) + Math.floor(rand() * 4);
    if (y > SY - 8) return;
    var x0 = x - Math.floor(CHUNK / 2), z0 = z - Math.floor(CHUNK / 2);
    function set(lx, ly, lz, type) {
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || ly < 0 || ly >= SY) return;
      data[(ly * CHUNK + lz) * CHUNK + lx] = type;
    }
    var R = 3;
    for (var dx = -R; dx <= R; dx++) {
      for (var dz = -R; dz <= R; dz++) {
        var d2 = dx * dx + dz * dz;
        if (d2 > R * R + 1) continue;
        var depth = d2 > R * R - 2 ? 1 : 3;
        for (var k = 0; k < depth; k++) {
          set(x - x0 + dx, y - k, z - z0 + dz, k === 0 ? VC.GRASS : VC.DIRT);
        }
      }
    }
    set(x - x0, y + 1, z - z0, VC.CHEST);
    chests.push({ x: x, y: y + 1, z: z, kind: 'sky' });
    if (rand() < 0.5) {
      set(x - x0 + 2, y + 1, z - z0, VC.LOG);
      set(x - x0 + 2, y + 2, z - z0, VC.LEAVES);
      set(x - x0 + 1, y + 2, z - z0, VC.LEAVES);
      set(x - x0 + 3, y + 2, z - z0, VC.LEAVES);
      set(x - x0 + 2, y + 2, z - z0 + 1, VC.LEAVES);
      set(x - x0 + 2, y + 2, z - z0 - 1, VC.LEAVES);
      set(x - x0 + 2, y + 3, z - z0, VC.LEAVES);
    }
  };

  World.prototype.genRuin = function (data, x, z, rand, chests) {
    var h = this.heightAt(x, z);
    var biome = this.biomeAt(x, z);
    if (h <= SEA + 1 || h >= 30 || biome === BIOME_SNOW) return;
    var x0 = x - Math.floor(CHUNK / 2), z0 = z - Math.floor(CHUNK / 2);
    function set(lx, ly, lz, type) {
      if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || ly < 0 || ly >= SY) return;
      data[(ly * CHUNK + lz) * CHUNK + lx] = type;
    }
    for (var dx = -3; dx <= 3; dx++) {
      for (var dz = -3; dz <= 3; dz++) {
        var d2 = dx * dx + dz * dz;
        if (d2 >= 6 && d2 <= 10) {
          if (rand() < 0.8) {
            var ph = 1 + Math.floor(rand() * 3);
            for (var yy = 0; yy < ph; yy++) {
              set(x - x0 + dx, h + yy, z - z0 + dz, (dx + dz) % 2 === 0 ? VC.BRICK : VC.STONE);
            }
          }
        } else if (d2 < 6) {
          set(x - x0 + dx, h, z - z0 + dz, VC.AIR);
        }
      }
    }
    set(x - x0, h, z - z0, VC.CHEST);
    chests.push({ x: x, y: h, z: z, kind: 'ruin' });
  };

  // ---------- raycasting ----------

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

  // ---------- chunk meshing ----------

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
  VC.WORLD_RADIUS = WORLD_RADIUS;
  VC.CHUNKS_SIDE = CHUNKS_SIDE;
  VC.SY = SY; VC.CHUNK = CHUNK; VC.SEA = SEA;
  VC.FACES = FACES;
  VC.BIOME_PLAINS = BIOME_PLAINS; VC.BIOME_DESERT = BIOME_DESERT; VC.BIOME_SNOW = BIOME_SNOW;
})();
