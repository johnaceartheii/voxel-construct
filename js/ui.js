/* Minecraft-style HUD and inventory: hotbar, vitals, tooltips, target info,
 * survival inventory with 3x3 crafting, and the creative item picker. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var atlasCanvas = null;
  var inventoryOpen = false;
  var mode = 'survival';
  var onPickCallback = null;
  var onChangeCallback = null;
  var hoverIndex = -1;
  var mouseStack = null;
  var craftGrid = new Array(9).fill(null);

  function el(id) { return document.getElementById(id); }

  function iconImg(itemId, size) {
    var def = VC.ITEMS[itemId];
    var img = document.createElement('img');
    img.src = VC.iconDataURL(def.icon, atlasCanvas);
    img.alt = def.name;
    img.style.width = size + 'px';
    img.style.height = size + 'px';
    img.style.imageRendering = 'pixelated';
    return img;
  }

  function makeSlot(className) {
    var slot = document.createElement('div');
    slot.className = 'slot ' + (className || '');
    var icon = document.createElement('img');
    icon.className = 'icon';
    slot.appendChild(icon);
    var count = document.createElement('span');
    count.className = 'count';
    slot.appendChild(count);
    var durability = document.createElement('div');
    durability.className = 'durability';
    slot.appendChild(durability);
    return slot;
  }

  function paintSlot(slot, s) {
    var icon = slot.querySelector('.icon');
    var count = slot.querySelector('.count');
    var durability = slot.querySelector('.durability');
    if (!icon || !count || !durability) return;
    if (s) {
      var def = VC.ITEMS[s.item];
      icon.src = VC.iconDataURL(def.icon, atlasCanvas);
      icon.style.visibility = 'visible';
      count.textContent = def.kind === 'tool' ? '' : String(s.count);
      if (def.kind === 'tool') {
        durability.style.width = Math.max(0, s.durability / (def.durability || 1) * 100) + '%';
        durability.style.visibility = 'visible';
      } else {
        durability.style.visibility = 'hidden';
      }
    } else {
      icon.style.visibility = 'hidden';
      count.textContent = '';
      durability.style.visibility = 'hidden';
    }
  }

  // ---------- hotbar ----------

  function buildHotbar() {
    var hotbar = el('hotbar');
    hotbar.innerHTML = '';
    for (var i = 0; i < 9; i++) {
      (function (index) {
        var slot = makeSlot('hot');
        var key = document.createElement('span');
        key.className = 'key';
        key.textContent = String(index + 1);
        slot.appendChild(key);
        slot.addEventListener('mouseenter', function () { hoverIndex = index; updateTooltip(); });
        slot.addEventListener('mouseleave', function () { hoverIndex = -1; updateTooltip(); });
        slot.addEventListener('click', function () {
          if (UI.onSelect) UI.onSelect(index);
        });
        hotbar.appendChild(slot);
      })(i);
    }
  }

  function buildVitals() {
    [['health', 10], ['hunger', 10], ['air', 10]].forEach(function (pair) {
      var container = el(pair[0]);
      container.innerHTML = '';
      for (var i = 0; i < pair[1]; i++) {
        var img = document.createElement('img');
        img.className = 'vital-icon' + (pair[0] === 'air' ? ' small' : '');
        container.appendChild(img);
      }
    });
  }

  function updateTooltip() {
    var tip = el('item-tooltip');
    if (!UI.inventory) { tip.style.visibility = 'hidden'; return; }
    var index = hoverIndex >= 0 ? hoverIndex : UI.selected;
    var s = UI.inventory.slots[index];
    if (!s) { tip.style.visibility = 'hidden'; return; }
    var def = VC.ITEMS[s.item];
    var text = def.name;
    if (def.kind === 'tool') text += '  (' + s.durability + ' uses)';
    else if (s.count > 1) text += '  x' + s.count;
    tip.textContent = text;
    tip.style.visibility = 'visible';
  }

  // ---------- inventory screen ----------

  function buildInventoryScreen() {
    // creative item picker
    var creativeGrid = el('creative-grid');
    creativeGrid.innerHTML = '';
    for (var id in VC.ITEMS) {
      (function (itemId) {
        var def = VC.ITEMS[itemId];
        var cell = document.createElement('div');
        cell.className = 'inv-cell';
        cell.title = def.name;
        cell.appendChild(iconImg(itemId, 32));
        var name = document.createElement('span');
        name.className = 'inv-name';
        name.textContent = def.name;
        cell.appendChild(name);
        cell.addEventListener('click', function () {
          if (onPickCallback) onPickCallback(itemId);
        });
        creativeGrid.appendChild(cell);
      })(id);
    }

    // survival: crafting grid + result
    var craftGridEl = el('craft-grid');
    craftGridEl.innerHTML = '';
    for (var i = 0; i < 9; i++) {
      (function (index) {
        var slot = makeSlot('craft');
        slot.addEventListener('click', function () { clickSlot('craft', index); });
        slot.addEventListener('contextmenu', function (e) { e.preventDefault(); clickSlot('craft', index, true); });
        craftGridEl.appendChild(slot);
      })(i);
    }
    var resultEl = el('craft-result');
    resultEl.innerHTML = '';
    var rIcon = document.createElement('img');
    rIcon.className = 'icon';
    resultEl.appendChild(rIcon);
    var rCount = document.createElement('span');
    rCount.className = 'count';
    resultEl.appendChild(rCount);
    var rDur = document.createElement('div');
    rDur.className = 'durability';
    resultEl.appendChild(rDur);
    resultEl.addEventListener('click', function () { clickSlot('result', 0); });

    // main inventory (slots 9-35) and hotbar row (slots 0-8)
    var mainGrid = el('main-grid');
    mainGrid.innerHTML = '';
    for (var m = 0; m < 27; m++) {
      (function (index) {
        var slot = makeSlot('inv');
        slot.addEventListener('click', function () { clickSlot('inv', index + 9); });
        slot.addEventListener('contextmenu', function (e) { e.preventDefault(); clickSlot('inv', index + 9, true); });
        mainGrid.appendChild(slot);
      })(m);
    }
    var invHotbar = el('inv-hotbar');
    invHotbar.innerHTML = '';
    for (var h = 0; h < 9; h++) {
      (function (index) {
        var slot = makeSlot('inv-hot');
        slot.addEventListener('click', function () { clickSlot('hot', index); });
        slot.addEventListener('contextmenu', function (e) { e.preventDefault(); clickSlot('hot', index, true); });
        invHotbar.appendChild(slot);
      })(h);
    }

    var screen = el('inventory-screen');
    screen.addEventListener('mousemove', function (e) {
      var ms = el('mouse-stack');
      if (!mouseStack) return;
      ms.style.left = (e.clientX + 8) + 'px';
      ms.style.top = (e.clientY + 8) + 'px';
    });
  }

  function craftGridIds() {
    return craftGrid.map(function (s) { return s ? s.item : null; });
  }

  function currentResult() {
    var match = VC.matchRecipe(craftGridIds());
    if (!match) return null;
    return { item: match.recipe.result[0], count: match.recipe.result[1] };
  }

  function getSlotRef(kind, index) {
    if (kind === 'craft') return { arr: craftGrid, index: index };
    return { arr: UI.inventory.slots, index: index };
  }

  function clickSlot(kind, index, rightClick) {
    if (kind === 'result') { if (!rightClick) craftResult(); return; }
    var ref = getSlotRef(kind, index);
    var slotObj = ref.arr[ref.index];
    if (rightClick) {
      // Minecraft-style: place one item, or pick up half a stack
      if (mouseStack) {
        var def = VC.ITEMS[mouseStack.item];
        if (!slotObj) {
          ref.arr[ref.index] = { item: mouseStack.item, count: 1, durability: mouseStack.durability };
          mouseStack.count--;
          if (mouseStack.count <= 0) mouseStack = null;
        } else if (slotObj.item === mouseStack.item && def.kind !== 'tool' && slotObj.count < (def.stack || 64)) {
          slotObj.count++;
          mouseStack.count--;
          if (mouseStack.count <= 0) mouseStack = null;
        }
      } else if (slotObj) {
        var def2 = VC.ITEMS[slotObj.item];
        if (def2.kind === 'tool' || slotObj.count <= 1) {
          mouseStack = slotObj;
          ref.arr[ref.index] = null;
        } else {
          var half = Math.ceil(slotObj.count / 2);
          mouseStack = { item: slotObj.item, count: half, durability: slotObj.durability };
          slotObj.count -= half;
        }
      }
      onInventoryChanged();
      return;
    }
    if (!mouseStack) {
      if (slotObj) {
        mouseStack = slotObj;
        ref.arr[ref.index] = null;
      }
    } else if (!slotObj) {
      ref.arr[ref.index] = mouseStack;
      mouseStack = null;
    } else if (slotObj.item === mouseStack.item && VC.ITEMS[mouseStack.item].kind !== 'tool') {
      var max = VC.ITEMS[mouseStack.item].stack || 64;
      var move = Math.min(max - slotObj.count, mouseStack.count);
      slotObj.count += move;
      mouseStack.count -= move;
      if (mouseStack.count <= 0) mouseStack = null;
    } else {
      ref.arr[ref.index] = mouseStack;
      mouseStack = slotObj;
    }
    onInventoryChanged();
  }

  function craftResult() {
    var match = VC.matchRecipe(craftGridIds());
    if (!match) return;
    var resultItem = match.recipe.result[0];
    var resultCount = match.recipe.result[1];
    if (mouseStack && mouseStack.item !== resultItem) {
      VC.UI.toast('Your hand is full');
      return;
    }
    match.cells.forEach(function (i) {
      var s = craftGrid[i];
      s.count--;
      if (s.count <= 0) craftGrid[i] = null;
    });
    var def = VC.ITEMS[resultItem];
    var crafted = { item: resultItem, count: resultCount, durability: def.durability || 0 };
    if (!mouseStack) mouseStack = crafted;
    else mouseStack.count += resultCount;
    VC.Sfx.play('craft');
    onInventoryChanged();
  }

  function onInventoryChanged() {
    renderInventory();
    if (onChangeCallback) onChangeCallback();
  }

  function renderInventory() {
    if (!inventoryOpen) return;
    var craftEls = el('craft-grid').children;
    for (var i = 0; i < 9; i++) paintSlot(craftEls[i], craftGrid[i]);
    var result = currentResult();
    paintSlot(el('craft-result'), result ? { item: result.item, count: result.count } : null);
    var mainEls = el('main-grid').children;
    for (var m = 0; m < 27; m++) paintSlot(mainEls[m], UI.inventory.slots[m + 9]);
    var hotEls = el('inv-hotbar').children;
    for (var h = 0; h < 9; h++) paintSlot(hotEls[h], UI.inventory.slots[h]);
    var ms = el('mouse-stack');
    if (mouseStack) {
      ms.src = VC.iconDataURL(VC.ITEMS[mouseStack.item].icon, atlasCanvas);
      ms.classList.remove('hidden');
      if (mouseStack.count > 1 || VC.ITEMS[mouseStack.item].kind !== 'tool') {
        ms.title = mouseStack.count > 1 ? 'x' + mouseStack.count : '';
      } else {
        ms.title = '';
      }
    } else {
      ms.classList.add('hidden');
    }
  }

  // ---------- UI ----------

  var UI = {
    inventory: null,
    selected: 0,
    onSelect: null,

    init: function (atlas, inventory, selected) {
      atlasCanvas = atlas;
      UI.inventory = inventory;
      UI.selected = selected;
      buildHotbar();
      buildVitals();
      buildInventoryScreen();
      UI.setHotbar();
    },

    setHotbar: function () {
      var slots = el('hotbar').children;
      for (var i = 0; i < slots.length; i++) {
        var slot = slots[i];
        var s = UI.inventory.slots[i];
        slot.classList.toggle('active', i === UI.selected);
        paintSlot(slot, s);
      }
      updateTooltip();
    },

    setSelected: function (index) {
      UI.selected = index;
      UI.setHotbar();
    },

    setVitals: function (health, hunger, air, maxAir, mode2, eyeInWater) {
      var survival = mode2 === 'survival';
      el('health').style.visibility = survival ? 'visible' : 'hidden';
      el('hunger').style.visibility = survival ? 'visible' : 'hidden';
      var hearts = el('health').children;
      for (var i = 0; i < hearts.length; i++) {
        var v = Math.max(0, Math.min(2, health - i * 2));
        hearts[i].src = VC.iconDataURL('heart_' + (v === 2 ? 'full' : v === 1 ? 'half' : 'empty'), atlasCanvas);
      }
      var drum = el('hunger').children;
      for (var j = 0; j < drum.length; j++) {
        var hv = Math.max(0, Math.min(2, hunger - j * 2));
        drum[j].src = VC.iconDataURL('drumstick_' + (hv >= 1 ? 'full' : 'empty'), atlasCanvas);
      }
      var bubbles = el('air').children;
      var filled = Math.ceil(air / maxAir * bubbles.length);
      for (var k = 0; k < bubbles.length; k++) {
        bubbles[k].src = VC.iconDataURL(k < filled ? 'bubble_full' : 'bubble_empty', atlasCanvas);
      }
      el('air').style.visibility = survival && (eyeInWater || air < maxAir) ? 'visible' : 'hidden';
    },

    setTarget: function (name) {
      el('target-info').textContent = name || '';
    },

    setDebug: function (text) {
      el('debug').textContent = text;
    },

    setMining: function (progress) {
      el('mine-progress').style.width = (progress > 0 ? progress * 100 : 0) + '%';
    },

    toast: function (text) {
      var el2 = el('message');
      el2.textContent = text;
      el2.style.opacity = '1';
      if (UI._toastTimer) clearTimeout(UI._toastTimer);
      UI._toastTimer = setTimeout(function () { el2.style.opacity = '0'; }, 2600);
    },

    flashDamage: function () {
      var f = el('damage-flash');
      f.style.transition = 'none';
      f.style.opacity = '0.45';
      requestAnimationFrame(function () {
        f.style.transition = 'opacity 0.4s';
        f.style.opacity = '0';
      });
    },

    setModeUI: function (mode2) {
      el('gamemode-toggle').textContent = mode2 === 'creative' ? 'Creative mode' : 'Survival mode';
      el('controls-creative').classList.toggle('hidden', mode2 !== 'creative');
      el('controls-survival').classList.toggle('hidden', mode2 !== 'survival');
    },

    isInventoryOpen: function () { return inventoryOpen; },

    openInventory: function (mode2, onPick, onChange) {
      mode = mode2;
      inventoryOpen = true;
      onPickCallback = onPick;
      onChangeCallback = onChange;
      el('inventory-screen').classList.remove('hidden');
      el('creative-grid').classList.toggle('hidden', mode !== 'creative');
      el('survival-layout').classList.toggle('hidden', mode !== 'survival');
      el('inventory-title').textContent = mode === 'creative' ? 'Creative Inventory' : 'Inventory';
      el('inventory-hint').textContent = mode === 'creative'
        ? 'Click an item to add it to your hotbar. Press E to close.'
        : 'Click items to move them. Craft in the 3x3 grid, then click the result. Press E to close.';
      renderInventory();
    },

    closeInventory: function () {
      inventoryOpen = false;
      onPickCallback = null;
      onChangeCallback = null;
      // keep mouseStack: items held on the cursor must survive closing
      el('inventory-screen').classList.add('hidden');
      el('mouse-stack').classList.add('hidden');
    }
  };

  VC.UI = UI;
})();
