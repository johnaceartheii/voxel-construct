/* Block definitions, item inventory, and texture atlas for Voxelcraft.
 * Pure logic only at load time; THREE.js/DOM are used inside Atlas.build(). */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, WATER = 5,
      LOG = 6, LEAVES = 7, BRICK = 8, COAL_ORE = 9, IRON_ORE = 10,
      BEDROCK = 11, SNOW = 12, CHEST = 13, CHEST_EMPTY = 14, PLANKS = 15;

  var DEFS = {};
  DEFS[GRASS] = { name: 'Grass', tiles: { top: 'grass_top', bottom: 'grass_bottom', side: 'grass_side' }, solid: true, hard: 0.6, drop: DIRT };
  DEFS[DIRT] = { name: 'Dirt', tiles: { top: 'dirt', bottom: 'dirt', side: 'dirt' }, solid: true, hard: 0.5 };
  DEFS[STONE] = { name: 'Stone', tiles: { top: 'stone', bottom: 'stone', side: 'stone' }, solid: true, hard: 1.5 };
  DEFS[SAND] = { name: 'Sand', tiles: { top: 'sand', bottom: 'sand', side: 'sand' }, solid: true, hard: 0.5 };
  DEFS[WATER] = { name: 'Water', tiles: { top: 'water', bottom: 'water', side: 'water' }, solid: false, hard: Infinity };
  DEFS[LOG] = { name: 'Log', tiles: { top: 'log_top', bottom: 'log_top', side: 'log_side' }, solid: true, hard: 1.0 };
  DEFS[LEAVES] = { name: 'Leaves', tiles: { top: 'leaves', bottom: 'leaves', side: 'leaves' }, solid: true, hard: 0.3 };
  DEFS[BRICK] = { name: 'Bricks', tiles: { top: 'brick', bottom: 'brick', side: 'brick' }, solid: true, hard: 2.0 };
  DEFS[COAL_ORE] = { name: 'Coal Ore', tiles: { top: 'coal_ore', bottom: 'coal_ore', side: 'coal_ore' }, solid: true, hard: 3.0 };
  DEFS[IRON_ORE] = { name: 'Iron Ore', tiles: { top: 'iron_ore', bottom: 'iron_ore', side: 'iron_ore' }, solid: true, hard: 3.5 };
  DEFS[BEDROCK] = { name: 'Bedrock', tiles: { top: 'bedrock', bottom: 'bedrock', side: 'bedrock' }, solid: true, hard: Infinity, drop: null };
  DEFS[SNOW] = { name: 'Snow', tiles: { top: 'snow', bottom: 'snow', side: 'snow' }, solid: true, hard: 0.3 };
  DEFS[CHEST] = { name: 'Chest', tiles: { top: 'chest', bottom: 'chest', side: 'chest' }, solid: true, hard: Infinity, drop: null };
  DEFS[CHEST_EMPTY] = { name: 'Empty Chest', tiles: { top: 'chest_empty', bottom: 'chest_empty', side: 'chest_empty' }, solid: true, hard: Infinity, drop: null };
  DEFS[PLANKS] = { name: 'Planks', tiles: { top: 'planks', bottom: 'planks', side: 'planks' }, solid: true, hard: 2.0 };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- texture atlas ----------

  var TILE_SIZE = 16;
  var ATLAS_COLS = 4;
  var TILES = [
    'grass_top', 'grass_side', 'grass_bottom', 'dirt',
    'water', 'log_side', 'log_top', 'leaves',
    'stone', 'sand', 'brick', 'coal_ore',
    'iron_ore', 'snow', 'bedrock', 'chest',
    'chest_empty', 'planks', null, null, null, null
  ];
  var IMAGE_SOURCES = {
    grass_top: 'res/grass/top.png',
    grass_side: 'res/grass/side.png',
    grass_bottom: 'res/grass/bottom.png',
    dirt: 'res/dirt/main.png',
    water: 'res/water/main.png',
    log_side: 'res/tree/bark.png',
    log_top: 'res/tree/rings.png',
    leaves: 'res/tree/leaves.png'
  };
  var GENERATED = { stone: [125, 125, 125], sand: [227, 213, 160], snow: [244, 244, 244], bedrock: [45, 45, 45] };

  function nameHash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return h >>> 0;
  }

  function drawGenerated(ctx, name, ox, oy) {
    var rand = mulberry32(nameHash(name));
    function px(x, y, c) {
      ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
    function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }
    var x, y, i;
    if (name === 'brick') {
      for (y = 0; y < TILE_SIZE; y++) {
        for (x = 0; x < TILE_SIZE; x++) {
          var row = Math.floor(y / 4);
          var mortar = (y % 4 === 0) || ((x + (row % 2) * 4) % 8 === 0);
          var n = (rand() - 0.5) * 24;
          if (mortar) px(x, y, [185 + n, 185 + n, 185 + n]);
          else px(x, y, [156 + n, 74 + n, 60 + n]);
        }
      }
      return;
    }
    var base = GENERATED[name] || [125, 125, 125];
    for (y = 0; y < TILE_SIZE; y++) {
      for (x = 0; x < TILE_SIZE; x++) {
        var v = (rand() - 0.5) * 36;
        px(x, y, [clamp(base[0] + v), clamp(base[1] + v), clamp(base[2] + v)]);
      }
    }
    if (name === 'coal_ore' || name === 'iron_ore') {
      var speck = name === 'coal_ore' ? [25, 25, 25] : [198, 158, 120];
      for (i = 0; i < 12; i++) {
        var sx = Math.floor(rand() * (TILE_SIZE - 1));
        var sy = Math.floor(rand() * (TILE_SIZE - 1));
        px(sx, sy, speck); px(sx + 1, sy, speck);
        px(sx, sy + 1, speck); px(sx + 1, sy + 1, speck);
      }
      return;
    }
    if (name === 'chest' || name === 'chest_empty') {
      var empty = name === 'chest_empty';
      var wood = empty ? [74, 48, 24] : [138, 90, 43];
      var dark = empty ? [46, 28, 12] : [90, 58, 26];
      var light = empty ? [96, 64, 32] : [168, 116, 60];
      for (y = 0; y < TILE_SIZE; y++) {
        for (x = 0; x < TILE_SIZE; x++) {
          var border = x === 0 || y === 0 || x === TILE_SIZE - 1 || y === TILE_SIZE - 1;
          var plank = y % 5 === 0;
          var c = border || plank ? dark : ((x + y) % 7 === 0 ? light : wood);
          px(x, y, [c[0], c[1], c[2]]);
        }
      }
      // latch
      var latch = empty ? [40, 40, 40] : [220, 190, 90];
      px(7, 6, latch); px(8, 6, latch); px(7, 7, latch); px(8, 7, latch);
      px(7, 8, latch); px(8, 8, latch);
      if (empty) {
        // dark open lid slit
        for (x = 2; x < 14; x++) { px(x, 2, [20, 12, 6]); px(x, 3, [20, 12, 6]); }
      }
      return;
    }
    if (name === 'planks') {
      for (y = 0; y < TILE_SIZE; y++) {
        for (x = 0; x < TILE_SIZE; x++) {
          var row = Math.floor(y / 4);
          var seam = (y % 4 === 0) || ((x + row * 5) % 11 === 0);
          var n2 = (rand() - 0.5) * 20;
          if (seam) px(x, y, [122 + n2, 90 + n2, 50 + n2]);
          else px(x, y, [176 + n2, 138 + n2, 90 + n2]);
        }
      }
      return;
    }
  }

  var Atlas = {
    TILE_SIZE: TILE_SIZE,
    TILES: TILES,
    rect: function (name) {
      var i = TILES.indexOf(name);
      return { x: (i % ATLAS_COLS) * TILE_SIZE, y: Math.floor(i / ATLAS_COLS) * TILE_SIZE, size: TILE_SIZE };
    },
    uv: function (name) {
      var i = TILES.indexOf(name);
      var col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS);
      var rows = Math.ceil(TILES.length / ATLAS_COLS);
      var aw = ATLAS_COLS * TILE_SIZE, ah = rows * TILE_SIZE;
      var pad = 0.05;
      return {
        u0: (col * TILE_SIZE + pad) / aw,
        u1: ((col + 1) * TILE_SIZE - pad) / aw,
        v0: 1 - ((row + 1) * TILE_SIZE - pad) / ah,
        v1: 1 - (row * TILE_SIZE + pad) / ah
      };
    },
    iconTile: function (type) {
      var def = DEFS[type];
      return def ? def.tiles.side : null;
    },
    build: function (onReady, onProgress) {
      var canvas = document.createElement('canvas');
      var rows = Math.ceil(TILES.length / ATLAS_COLS);
      canvas.width = ATLAS_COLS * TILE_SIZE;
      canvas.height = rows * TILE_SIZE;
      var ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      var pending = 0, finished = false, settled = 0, total = 0;
      TILES.forEach(function (name) {
        var src = (VC.TEXTURES && VC.TEXTURES[name]) || IMAGE_SOURCES[name];
        if (src) total++;
      });
      function finish() {
        if (pending === 0 && !finished) { finished = true; onReady(canvas); }
      }
      function settledOne() {
        pending--; settled++;
        if (onProgress && total > 0) onProgress(settled, total);
        finish();
      }
      TILES.forEach(function (name, i) {
        if (!name) return;
        var x = (i % ATLAS_COLS) * TILE_SIZE;
        var y = Math.floor(i / ATLAS_COLS) * TILE_SIZE;
        var src = (VC.TEXTURES && VC.TEXTURES[name]) || IMAGE_SOURCES[name];
        if (src) {
          pending++;
          var img = new Image();
          img.onload = function () {
            ctx.drawImage(img, x, y, TILE_SIZE, TILE_SIZE);
            settledOne();
          };
          img.onerror = function () {
            drawGenerated(ctx, name, x, y);
            settledOne();
          };
          img.src = src;
        } else {
          drawGenerated(ctx, name, x, y);
        }
      });
      finish();
    }
  };

  VC.AIR = AIR; VC.GRASS = GRASS; VC.DIRT = DIRT; VC.STONE = STONE; VC.SAND = SAND;
  VC.WATER = WATER; VC.LOG = LOG; VC.LEAVES = LEAVES; VC.BRICK = BRICK;
  VC.COAL_ORE = COAL_ORE; VC.IRON_ORE = IRON_ORE; VC.BEDROCK = BEDROCK; VC.SNOW = SNOW;
  VC.CHEST = CHEST; VC.CHEST_EMPTY = CHEST_EMPTY; VC.PLANKS = PLANKS;
  VC.DEFS = DEFS;
  VC.mulberry32 = mulberry32;
  VC.Atlas = Atlas;
  VC.isSolid = function (t) { return !!DEFS[t] && DEFS[t].solid; };
  VC.isLiquid = function (t) { return t === WATER; };
  VC.breakTime = function (t) {
    var d = DEFS[t];
    return d && isFinite(d.hard) ? d.hard : Infinity;
  };
  VC.dropOf = function (t) {
    var d = DEFS[t];
    if (!d) return AIR;
    return d.drop === undefined ? t : d.drop;
  };
})();
