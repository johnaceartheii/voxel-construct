/* Item registry, slot inventory, generated pixel-art icons, and loot tables. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  // ---------- item registry ----------

  function blockItem(name, block, icon) {
    return { name: name, kind: 'block', block: block, icon: icon, stack: 64 };
  }

  var ITEMS = {
    grass: blockItem('Grass Block', VC.GRASS, 'grass_side'),
    dirt: blockItem('Dirt', VC.DIRT, 'dirt'),
    stone: blockItem('Stone', VC.STONE, 'stone'),
    sand: blockItem('Sand', VC.SAND, 'sand'),
    log: blockItem('Oak Log', VC.LOG, 'log_side'),
    leaves: blockItem('Leaves', VC.LEAVES, 'leaves'),
    brick: blockItem('Bricks', VC.BRICK, 'brick'),
    coal_ore: blockItem('Coal Ore', VC.COAL_ORE, 'coal_ore'),
    iron_ore: blockItem('Iron Ore', VC.IRON_ORE, 'iron_ore'),
    snow: blockItem('Snow Block', VC.SNOW, 'snow'),
    planks: blockItem('Planks', VC.PLANKS, 'planks'),
    stick: { name: 'Stick', kind: 'item', stack: 64, icon: 'icon_stick' },
    coal: { name: 'Coal', kind: 'item', stack: 64, icon: 'icon_coal' },
    apple: { name: 'Apple', kind: 'food', food: 4, stack: 64, icon: 'icon_apple' },
    golden_apple: { name: 'Golden Apple', kind: 'food', food: 8, heal: 4, stack: 16, icon: 'icon_golden_apple' },
    bread: { name: 'Bread', kind: 'food', food: 5, stack: 64, icon: 'icon_bread' },
    cookie: { name: 'Cookie', kind: 'food', food: 2, stack: 64, icon: 'icon_cookie' },
    porkchop: { name: 'Porkchop', kind: 'food', food: 6, stack: 64, icon: 'icon_porkchop' },
    rotten_flesh: { name: 'Rotten Flesh', kind: 'food', food: 2, stack: 64, icon: 'icon_flesh' }
  };

  // tool tiers: wood, stone, iron
  var TIERS = {
    wood: { label: 'Wooden', speed: 2, durability: 60, damage: 4 },
    stone: { label: 'Stone', speed: 4, durability: 132, damage: 5 },
    iron: { label: 'Iron', speed: 6, durability: 250, damage: 6 }
  };
  var TOOL_NAMES = { pickaxe: 'Pickaxe', axe: 'Axe', shovel: 'Shovel', sword: 'Sword' };
  var TOOL_ICONS = { pickaxe: 'icon_pickaxe', axe: 'icon_axe', shovel: 'icon_shovel', sword: 'icon_sword' };
  Object.keys(TIERS).forEach(function (tier) {
    Object.keys(TOOL_NAMES).forEach(function (tool) {
      var t = TIERS[tier];
      var def = {
        name: t.label + ' ' + TOOL_NAMES[tool],
        kind: 'tool', tool: tool, tier: tier,
        speed: t.speed, durability: t.durability, stack: 1,
        icon: TOOL_ICONS[tool]
      };
      if (tool === 'sword') def.damage = t.damage;
      ITEMS[tier + '_' + tool] = def;
    });
  });

  var TOOL_BLOCKS = {};
  TOOL_BLOCKS.pickaxe = [VC.STONE, VC.COAL_ORE, VC.IRON_ORE, VC.BRICK];
  TOOL_BLOCKS.axe = [VC.LOG, VC.PLANKS];
  TOOL_BLOCKS.shovel = [VC.DIRT, VC.GRASS, VC.SAND, VC.SNOW];
  TOOL_BLOCKS.sword = [VC.LEAVES];

  function toolMultiplier(toolType, blockType, tier) {
    var list = TOOL_BLOCKS[toolType];
    if (!list || list.indexOf(blockType) < 0) return 1;
    return TIERS[tier] ? TIERS[tier].speed : 4;
  }

  // block type -> item drops (grass drops dirt, leaves sometimes drop apples)
  function blockDrops(blockType, rand) {
    switch (blockType) {
      case VC.GRASS: return [['dirt', 1]];
      case VC.DIRT: return [['dirt', 1]];
      case VC.STONE: return [['stone', 1]];
      case VC.SAND: return [['sand', 1]];
      case VC.LOG: return [['log', 1]];
      case VC.LEAVES:
        var drops = [['leaves', 1]];
        if (rand() < 0.05) drops.push(['apple', 1]);
        return drops;
      case VC.BRICK: return [['brick', 1]];
      case VC.COAL_ORE: return [['coal', 1]];
      case VC.IRON_ORE: return [['iron_ore', 1]];
      case VC.SNOW: return [['snow', 1]];
      case VC.PLANKS: return [['planks', 1]];
      default: return [];
    }
  }

  // ---------- inventory ----------
  // 36 slots: 0-8 hotbar, 9-35 main inventory.

  function Inventory() {
    this.slots = new Array(36).fill(null);
  }
  Inventory.prototype.add = function (itemId, count) {
    var def = ITEMS[itemId];
    if (!def) return count;
    var stack = def.stack || 64;
    var left = count, i, n;
    if (def.kind !== 'tool') {
      for (i = 0; i < this.slots.length && left > 0; i++) {
        var s = this.slots[i];
        if (s && s.item === itemId && s.count < stack) {
          n = Math.min(stack - s.count, left);
          s.count += n;
          left -= n;
        }
      }
    }
    for (i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        n = Math.min(stack, left);
        this.slots[i] = { item: itemId, count: n, durability: def.durability || 0 };
        left -= n;
      }
    }
    return left;
  };
  Inventory.prototype.removeAt = function (index, count) {
    var s = this.slots[index];
    if (!s) return false;
    s.count -= count || 1;
    if (s.count <= 0) this.slots[index] = null;
    return true;
  };
  Inventory.prototype.damageTool = function (index, amount) {
    var s = this.slots[index];
    if (!s) return false;
    var def = ITEMS[s.item];
    if (!def || def.kind !== 'tool') return false;
    s.durability -= amount || 1;
    if (s.durability <= 0) this.slots[index] = null;
    return true;
  };
  Inventory.prototype.countOf = function (itemId) {
    var n = 0;
    for (var i = 0; i < this.slots.length; i++) {
      if (this.slots[i] && this.slots[i].item === itemId) n += this.slots[i].count;
    }
    return n;
  };
  Inventory.prototype.serialize = function () {
    return this.slots.map(function (s) {
      return s ? [s.item, s.count, s.durability] : null;
    });
  };
  Inventory.prototype.deserialize = function (arr) {
    this.slots = new Array(36).fill(null);
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < Math.min(arr.length, this.slots.length); i++) {
      var e = arr[i];
      if (e && ITEMS[e[0]]) {
        this.slots[i] = { item: e[0], count: e[1], durability: e[2] || 0 };
      }
    }
  };

  // ---------- loot ----------

  function rollLoot(kind, rand) {
    var foods = ['apple', 'bread', 'porkchop'];
    var blocks = ['brick', 'stone', 'dirt', 'log', 'planks', 'coal'];
    function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
    function tool(tiers) {
      var tier = pick(tiers);
      var toolNames = ['pickaxe', 'axe', 'shovel', 'sword'];
      return tier + '_' + pick(toolNames);
    }
    var loot = [];
    if (kind === 'dungeon') {
      loot.push([tool(['stone', 'iron']), 1]);
      loot.push([pick(foods), 2 + Math.floor(rand() * 3)]);
      loot.push([pick(blocks), 8 + Math.floor(rand() * 9)]);
      if (rand() < 0.5) loot.push([pick(foods), 1 + Math.floor(rand() * 2)]);
      if (rand() < 0.2) loot.push(['golden_apple', 1]);
    } else if (kind === 'sky') {
      loot.push([pick(foods), 3 + Math.floor(rand() * 3)]);
      if (rand() < 0.6) loot.push([tool(['wood', 'stone', 'iron']), 1]);
      loot.push([pick(blocks), 4 + Math.floor(rand() * 5)]);
      if (rand() < 0.3) loot.push(['cookie', 2]);
    } else {
      loot.push([pick(foods), 1 + Math.floor(rand() * 3)]);
      if (rand() < 0.35) loot.push([tool(['wood', 'stone']), 1]);
      loot.push([pick(blocks), 4 + Math.floor(rand() * 8)]);
      if (rand() < 0.5) loot.push(['cookie', 1 + Math.floor(rand() * 3)]);
    }
    return loot;
  }

  // ---------- crafting ----------
  // 3x3 shaped recipes. Pattern chars map to item ids; ' ' is empty.
  // Tools: 3 material + 2 sticks (pickaxe/axe), 1 material + 2 sticks (shovel),
  // 2 material + 1 stick (sword). Axe recipes also match mirrored.

  var RECIPES = [];
  function shaped(id, pattern, inputs, result, mirror) {
    RECIPES.push({ id: id, pattern: pattern, inputs: inputs, result: result, mirror: !!mirror });
  }
  shaped('planks', ['L'], { L: 'log' }, ['planks', 4]);
  shaped('stick', ['P', 'P'], { P: 'planks' }, ['stick', 4]);
  Object.keys(TIERS).forEach(function (tier) {
    var mat = tier === 'wood' ? 'planks' : (tier === 'stone' ? 'stone' : 'iron_ore');
    var inputs = { M: mat, S: 'stick' };
    shaped(tier + '_pickaxe', ['MMM', ' S ', ' S '], inputs, [tier + '_pickaxe', 1]);
    shaped(tier + '_axe', ['MM ', 'M S', ' S '], inputs, [tier + '_axe', 1], true);
    shaped(tier + '_shovel', [' M ', ' S ', ' S '], inputs, [tier + '_shovel', 1]);
    shaped(tier + '_sword', [' M ', ' M ', ' S '], inputs, [tier + '_sword', 1]);
  });

  function normalizePattern(pattern) {
    var rows = pattern.filter(function (r) { return /[^ ]/.test(r); });
    var left = 99;
    rows.forEach(function (r) {
      for (var i = 0; i < r.length; i++) if (r[i] !== ' ') left = Math.min(left, i);
    });
    var width = 0;
    rows.forEach(function (r) { width = Math.max(width, r.length); });
    return rows.map(function (r) { return r.slice(left).padEnd(width - left, ' '); });
  }

  // grid: array of 9 (3x3 row-major) item ids or null. Returns {recipe, cells} or null.
  function matchRecipe(grid) {
    for (var r = 0; r < RECIPES.length; r++) {
      var recipe = RECIPES[r];
      var pattern = normalizePattern(recipe.pattern);
      var variants = [pattern];
      if (recipe.mirror) variants.push(pattern.map(function (row) { return row.split('').reverse().join(''); }));
      var h = pattern.length, w = pattern[0].length;
      for (var v = 0; v < variants.length; v++) {
        var pat = variants[v];
        for (var oy = 0; oy <= 3 - h; oy++) {
          for (var ox = 0; ox <= 3 - w; ox++) {
            var expected = new Array(9).fill(null);
            var cells = [];
            var ok = true;
            for (var dy = 0; dy < h && ok; dy++) {
              for (var dx = 0; dx < w && ok; dx++) {
                var ch = pat[dy][dx];
                if (ch === ' ') continue;
                var item = recipe.inputs[ch];
                if (!item) { ok = false; break; }
                expected[(oy + dy) * 3 + (ox + dx)] = item;
                cells.push((oy + dy) * 3 + (ox + dx));
              }
            }
            if (!ok) continue;
            var match = true;
            for (var i = 0; i < 9; i++) {
              if ((grid[i] || null) !== expected[i]) { match = false; break; }
            }
            if (match) return { recipe: recipe, cells: cells };
          }
        }
      }
    }
    return null;
  }

  // ---------- generated pixel-art icons ----------

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  var DRAW = {
    icon_pickaxe: function (ctx) {
      for (var i = 0; i < 9; i++) px(ctx, 3 + i, 13 - i, 2, 2, '#8a5a2b');
      px(ctx, 7, 1, 7, 2, '#b8b8b8');
      px(ctx, 5, 2, 3, 3, '#b8b8b8');
      px(ctx, 12, 2, 3, 3, '#b8b8b8');
      px(ctx, 7, 1, 7, 1, '#e0e0e0');
    },
    icon_axe: function (ctx) {
      for (var i = 0; i < 9; i++) px(ctx, 3 + i, 13 - i, 2, 2, '#8a5a2b');
      px(ctx, 9, 1, 5, 6, '#b8b8b8');
      px(ctx, 13, 1, 2, 6, '#e0e0e0');
      px(ctx, 9, 1, 5, 1, '#e0e0e0');
    },
    icon_shovel: function (ctx) {
      for (var i = 0; i < 9; i++) px(ctx, 3 + i, 13 - i, 2, 2, '#8a5a2b');
      px(ctx, 9, 1, 4, 5, '#b8b8b8');
      px(ctx, 10, 5, 2, 2, '#b8b8b8');
      px(ctx, 9, 1, 4, 1, '#e0e0e0');
    },
    icon_sword: function (ctx) {
      for (var i = 0; i < 8; i++) px(ctx, 6 + i, 9 - i, 2, 2, '#d0d0d0');
      px(ctx, 12, 1, 2, 2, '#f0f0f0');
      px(ctx, 4, 9, 6, 2, '#d4a017');
      px(ctx, 2, 11, 3, 3, '#8a5a2b');
    },
    icon_apple: function (ctx) {
      for (var y = 0; y < 16; y++) {
        for (var x = 0; x < 16; x++) {
          var d = Math.sqrt((x - 7.5) * (x - 7.5) + (y - 9) * (y - 9));
          if (d <= 4.5) px(ctx, x, y, 1, 1, d > 3.5 ? '#c02828' : '#e03030');
        }
      }
      px(ctx, 7, 3, 1, 3, '#6b4226');
      px(ctx, 8, 3, 3, 2, '#3a9a3a');
      px(ctx, 5, 6, 2, 2, '#f07070');
    },
    icon_golden_apple: function (ctx) {
      for (var y = 0; y < 16; y++) {
        for (var x = 0; x < 16; x++) {
          var d = Math.sqrt((x - 7.5) * (x - 7.5) + (y - 9) * (y - 9));
          if (d <= 4.5) px(ctx, x, y, 1, 1, d > 3.5 ? '#d4a017' : '#f4c542');
        }
      }
      px(ctx, 7, 3, 1, 3, '#6b4226');
      px(ctx, 8, 3, 3, 2, '#3a9a3a');
      px(ctx, 5, 6, 2, 2, '#ffe08a');
      px(ctx, 9, 10, 2, 2, '#ffe08a');
    },
    icon_cookie: function (ctx) {
      for (var y = 0; y < 16; y++) {
        for (var x = 0; x < 16; x++) {
          var d = Math.sqrt((x - 7.5) * (x - 7.5) + (y - 7.5) * (y - 7.5));
          if (d <= 5.5) px(ctx, x, y, 1, 1, d > 4.5 ? '#a87838' : '#c89050');
        }
      }
      px(ctx, 5, 5, 2, 2, '#6b4226');
      px(ctx, 9, 7, 2, 2, '#6b4226');
      px(ctx, 6, 10, 2, 2, '#6b4226');
      px(ctx, 10, 3, 1, 1, '#6b4226');
    },
    icon_bread: function (ctx) {
      px(ctx, 3, 5, 10, 7, '#c89050');
      px(ctx, 4, 4, 8, 1, '#c89050');
      px(ctx, 4, 12, 8, 1, '#a87838');
      px(ctx, 5, 6, 2, 1, '#a87838');
      px(ctx, 9, 8, 2, 1, '#a87838');
      px(ctx, 6, 10, 2, 1, '#a87838');
      px(ctx, 3, 5, 10, 1, '#e0b070');
    },
    icon_porkchop: function (ctx) {
      px(ctx, 2, 4, 8, 8, '#e89098');
      px(ctx, 3, 3, 6, 1, '#e89098');
      px(ctx, 3, 12, 6, 1, '#e89098');
      px(ctx, 4, 5, 3, 2, '#f4b0b8');
      px(ctx, 10, 6, 4, 4, '#f0e8d8');
      px(ctx, 13, 5, 2, 2, '#f0e8d8');
      px(ctx, 13, 9, 2, 2, '#f0e8d8');
    },
    icon_flesh: function (ctx) {
      px(ctx, 4, 5, 8, 7, '#7a8a3a');
      px(ctx, 5, 4, 6, 1, '#7a8a3a');
      px(ctx, 5, 12, 6, 1, '#5a6a2a');
      px(ctx, 6, 7, 2, 2, '#5a6a2a');
      px(ctx, 10, 9, 2, 2, '#5a6a2a');
      px(ctx, 4, 5, 8, 1, '#96a64a');
    },
    icon_stick: function (ctx) {
      for (var i = 0; i < 8; i++) px(ctx, 4 + i, 12 - i, 2, 2, '#8a5a2b');
      for (var j = 0; j < 8; j++) px(ctx, 4 + j, 12 - j, 1, 1, '#a87840');
    },
    icon_coal: function (ctx) {
      px(ctx, 4, 5, 8, 7, '#1a1a1a');
      px(ctx, 5, 4, 6, 1, '#1a1a1a');
      px(ctx, 5, 12, 6, 1, '#1a1a1a');
      px(ctx, 6, 6, 2, 2, '#3a3a3a');
      px(ctx, 10, 9, 2, 2, '#3a3a3a');
      px(ctx, 4, 5, 8, 1, '#2a2a2a');
    }
  };

  var HEART = [
    [0, 1, 1, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 0, 0],
    [0, 0, 0, 1, 0, 0, 0]
  ];
  var DRUMSTICK = [
    [0, 0, 1, 1, 1, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 1, 1, 0, 0],
    [0, 0, 0, 0, 0, 1, 1, 1, 0],
    [0, 0, 0, 0, 0, 0, 1, 1, 0]
  ];

  function matrixIcon(matrix, colorFn) {
    var rows = matrix.length, cols = matrix[0].length;
    var c = makeCanvas(cols, rows);
    var ctx = c.getContext('2d');
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        if (matrix[y][x]) {
          var color = colorFn(x, y);
          if (color) px(ctx, x, y, 1, 1, color);
        }
      }
    }
    return c;
  }

  var iconCache = {};
  function renderIcon(name, atlasCanvas) {
    if (DRAW[name]) {
      var c = makeCanvas(16, 16);
      DRAW[name](c.getContext('2d'));
      return c;
    } else if (name.indexOf('heart_') === 0) {
      var mode = name.slice(6);
      return matrixIcon(HEART, function (x) {
        if (mode === 'full') return '#e53935';
        if (mode === 'empty') return '#3a3a3a';
        return x < 3 ? '#e53935' : '#3a3a3a'; // half
      });
    } else if (name.indexOf('drumstick_') === 0) {
      var full = name === 'drumstick_full';
      return matrixIcon(DRUMSTICK, function (x, y) {
        if (y <= 3) return full ? '#b5793a' : '#3a3a3a';
        return full ? '#f0e8d8' : '#3a3a3a';
      });
    } else if (name === 'bubble_full' || name === 'bubble_empty') {
      var c4 = makeCanvas(7, 7);
      var ctx4 = c4.getContext('2d');
      var col = name === 'bubble_full' ? '#7ec8f0' : '#3a3a3a';
      px(ctx4, 2, 0, 3, 1, col); px(ctx4, 1, 1, 5, 1, col);
      px(ctx4, 0, 2, 1, 3, col); px(ctx4, 6, 2, 1, 3, col);
      px(ctx4, 1, 5, 5, 1, col); px(ctx4, 2, 6, 3, 1, col);
      if (name === 'bubble_full') px(ctx4, 2, 2, 1, 1, '#d0f0ff');
      return c4;
    } else if (atlasCanvas) {
      // block icon from the texture atlas (block item icons are atlas tile names)
      var r = VC.Atlas.rect(name);
      var c5 = makeCanvas(16, 16);
      var ctx5 = c5.getContext('2d');
      ctx5.imageSmoothingEnabled = false;
      ctx5.drawImage(atlasCanvas, r.x, r.y, r.size, r.size, 0, 0, 16, 16);
      return c5;
    }
    return makeCanvas(16, 16);
  }
  function iconDataURL(name, atlasCanvas) {
    if (iconCache[name]) return iconCache[name];
    var url = renderIcon(name, atlasCanvas).toDataURL();
    iconCache[name] = url;
    return url;
  }
  function itemIconCanvas(itemId, atlasCanvas) {
    var def = ITEMS[itemId];
    return def ? renderIcon(def.icon, atlasCanvas) : makeCanvas(16, 16);
  }

  VC.ITEMS = ITEMS;
  VC.Inventory = Inventory;
  VC.TIERS = TIERS;
  VC.toolMultiplier = toolMultiplier;
  VC.blockDrops = blockDrops;
  VC.rollLoot = rollLoot;
  VC.matchRecipe = matchRecipe;
  VC.iconDataURL = iconDataURL;
  VC.itemIconCanvas = itemIconCanvas;
})();
