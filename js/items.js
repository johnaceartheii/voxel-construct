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
    pickaxe: { name: 'Pickaxe', kind: 'tool', tool: 'pickaxe', durability: 60, stack: 1, icon: 'icon_pickaxe' },
    axe: { name: 'Axe', kind: 'tool', tool: 'axe', durability: 60, stack: 1, icon: 'icon_axe' },
    shovel: { name: 'Shovel', kind: 'tool', tool: 'shovel', durability: 60, stack: 1, icon: 'icon_shovel' },
    sword: { name: 'Sword', kind: 'tool', tool: 'sword', damage: 4, durability: 60, stack: 1, icon: 'icon_sword' },
    apple: { name: 'Apple', kind: 'food', food: 4, stack: 64, icon: 'icon_apple' },
    bread: { name: 'Bread', kind: 'food', food: 5, stack: 64, icon: 'icon_bread' },
    porkchop: { name: 'Porkchop', kind: 'food', food: 6, stack: 64, icon: 'icon_porkchop' },
    rotten_flesh: { name: 'Rotten Flesh', kind: 'food', food: 2, stack: 64, icon: 'icon_flesh' }
  };

  var TOOL_BLOCKS = {};
  TOOL_BLOCKS.pickaxe = [VC.STONE, VC.COAL_ORE, VC.IRON_ORE, VC.BRICK];
  TOOL_BLOCKS.axe = [VC.LOG];
  TOOL_BLOCKS.shovel = [VC.DIRT, VC.GRASS, VC.SAND, VC.SNOW];
  TOOL_BLOCKS.sword = [VC.LEAVES];

  function toolMultiplier(toolType, blockType) {
    var list = TOOL_BLOCKS[toolType];
    return list && list.indexOf(blockType) >= 0 ? 4 : 1;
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
      case VC.COAL_ORE: return [['coal_ore', 1]];
      case VC.IRON_ORE: return [['iron_ore', 1]];
      case VC.SNOW: return [['snow', 1]];
      default: return [];
    }
  }

  // ---------- inventory ----------

  function Inventory() {
    this.slots = [null, null, null, null, null, null, null, null, null];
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
    this.slots = [null, null, null, null, null, null, null, null, null];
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
    var tools = ['pickaxe', 'axe', 'shovel', 'sword'];
    var foods = ['apple', 'bread', 'porkchop'];
    var blocks = ['brick', 'stone', 'dirt', 'log', 'coal_ore', 'iron_ore'];
    function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
    var loot = [];
    if (kind === 'dungeon') {
      loot.push([pick(tools), 1]);
      loot.push([pick(foods), 2 + Math.floor(rand() * 3)]);
      loot.push([pick(blocks), 8 + Math.floor(rand() * 9)]);
      if (rand() < 0.5) loot.push([pick(foods), 1 + Math.floor(rand() * 2)]);
    } else if (kind === 'sky') {
      loot.push([pick(foods), 3 + Math.floor(rand() * 3)]);
      if (rand() < 0.6) loot.push([pick(tools), 1]);
      loot.push([pick(blocks), 4 + Math.floor(rand() * 5)]);
    } else {
      loot.push([pick(foods), 1 + Math.floor(rand() * 3)]);
      if (rand() < 0.35) loot.push([pick(tools), 1]);
      loot.push([pick(blocks), 4 + Math.floor(rand() * 8)]);
    }
    return loot;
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
  function iconDataURL(name, atlasCanvas) {
    if (iconCache[name]) return iconCache[name];
    var url;
    if (DRAW[name]) {
      var c = makeCanvas(16, 16);
      DRAW[name](c.getContext('2d'));
      url = c.toDataURL();
    } else if (name.indexOf('heart_') === 0) {
      var mode = name.slice(6);
      var c2 = matrixIcon(HEART, function (x) {
        if (mode === 'full') return '#e53935';
        if (mode === 'empty') return '#3a3a3a';
        return x < 3 ? '#e53935' : '#3a3a3a'; // half
      });
      url = c2.toDataURL();
    } else if (name.indexOf('drumstick_') === 0) {
      var full = name === 'drumstick_full';
      var c3 = matrixIcon(DRUMSTICK, function (x, y) {
        if (y <= 3) return full ? '#b5793a' : '#3a3a3a';
        return full ? '#f0e8d8' : '#3a3a3a';
      });
      url = c3.toDataURL();
    } else if (name === 'bubble_full' || name === 'bubble_empty') {
      var c4 = makeCanvas(7, 7);
      var ctx4 = c4.getContext('2d');
      var col = name === 'bubble_full' ? '#7ec8f0' : '#3a3a3a';
      px(ctx4, 2, 0, 3, 1, col); px(ctx4, 1, 1, 5, 1, col);
      px(ctx4, 0, 2, 1, 3, col); px(ctx4, 6, 2, 1, 3, col);
      px(ctx4, 1, 5, 5, 1, col); px(ctx4, 2, 6, 3, 1, col);
      if (name === 'bubble_full') px(ctx4, 2, 2, 1, 1, '#d0f0ff');
      url = c4.toDataURL();
    } else if (atlasCanvas) {
      // block icon from the texture atlas (block item icons are atlas tile names)
      var r = VC.Atlas.rect(name);
      var c5 = makeCanvas(16, 16);
      var ctx5 = c5.getContext('2d');
      ctx5.imageSmoothingEnabled = false;
      ctx5.drawImage(atlasCanvas, r.x, r.y, r.size, r.size, 0, 0, 16, 16);
      url = c5.toDataURL();
    }
    iconCache[name] = url;
    return url;
  }

  VC.ITEMS = ITEMS;
  VC.Inventory = Inventory;
  VC.toolMultiplier = toolMultiplier;
  VC.blockDrops = blockDrops;
  VC.rollLoot = rollLoot;
  VC.iconDataURL = iconDataURL;
})();
