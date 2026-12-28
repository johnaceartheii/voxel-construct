/* Minecraft-style HUD: hotbar, vitals, tooltips, target info, inventory screen. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var atlasCanvas = null;
  var inventoryOpen = false;
  var onPickCallback = null;
  var hoverIndex = -1;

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

  function buildHotbar() {
    var hotbar = el('hotbar');
    hotbar.innerHTML = '';
    for (var i = 0; i < 9; i++) {
      var slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.index = String(i);

      var icon = document.createElement('img');
      icon.className = 'icon';
      slot.appendChild(icon);

      var key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(i + 1);
      slot.appendChild(key);

      var count = document.createElement('span');
      count.className = 'count';
      slot.appendChild(count);

      var durability = document.createElement('div');
      durability.className = 'durability';
      slot.appendChild(durability);

      (function (index) {
        slot.addEventListener('mouseenter', function () { hoverIndex = index; updateTooltip(); });
        slot.addEventListener('mouseleave', function () { hoverIndex = -1; updateTooltip(); });
        slot.addEventListener('click', function () {
          if (VC.UI.onSelect) VC.UI.onSelect(index);
        });
      })(i);
      hotbar.appendChild(slot);
    }
  }

  function buildVitals() {
    var health = el('health');
    health.innerHTML = '';
    for (var i = 0; i < 10; i++) {
      var img = document.createElement('img');
      img.className = 'vital-icon';
      health.appendChild(img);
    }
    var hunger = el('hunger');
    hunger.innerHTML = '';
    for (var j = 0; j < 10; j++) {
      var img2 = document.createElement('img');
      img2.className = 'vital-icon';
      hunger.appendChild(img2);
    }
    var air = el('air');
    air.innerHTML = '';
    for (var k = 0; k < 10; k++) {
      var img3 = document.createElement('img');
      img3.className = 'vital-icon small';
      air.appendChild(img3);
    }
  }

  function buildInventoryScreen() {
    var screen = el('inventory-screen');
    var grid = el('inventory-grid');
    grid.innerHTML = '';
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
        grid.appendChild(cell);
      })(id);
    }
  }

  function updateTooltip() {
    var tip = el('item-tooltip');
    if (!VC.UI.inventory) { tip.style.visibility = 'hidden'; return; }
    var index = hoverIndex >= 0 ? hoverIndex : VC.UI.selected;
    var s = VC.UI.inventory.slots[index];
    if (!s) { tip.style.visibility = 'hidden'; return; }
    var def = VC.ITEMS[s.item];
    var text = def.name;
    if (def.kind === 'tool') text += '  (' + s.durability + ' uses)';
    else if (s.count > 1) text += '  x' + s.count;
    tip.textContent = text;
    tip.style.visibility = 'visible';
  }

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
        var icon = slot.querySelector('.icon');
        var count = slot.querySelector('.count');
        var durability = slot.querySelector('.durability');
        slot.classList.toggle('active', i === UI.selected);
        if (s) {
          var def = VC.ITEMS[s.item];
          icon.src = VC.iconDataURL(def.icon, atlasCanvas);
          icon.style.visibility = 'visible';
          count.textContent = def.kind === 'tool' ? '' : String(s.count);
          if (def.kind === 'tool') {
            var max = def.durability || 1;
            durability.style.width = Math.max(0, s.durability / max * 100) + '%';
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
      updateTooltip();
    },

    setSelected: function (index) {
      UI.selected = index;
      UI.setHotbar();
    },

    setVitals: function (health, hunger, air, maxAir, mode, eyeInWater) {
      var survival = mode === 'survival';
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

    setModeUI: function (mode) {
      el('gamemode-toggle').textContent = mode === 'creative' ? 'Creative mode' : 'Survival mode';
      el('controls-creative').classList.toggle('hidden', mode !== 'creative');
      el('controls-survival').classList.toggle('hidden', mode !== 'survival');
    },

    isInventoryOpen: function () { return inventoryOpen; },

    openInventory: function (mode, onPick) {
      inventoryOpen = true;
      onPickCallback = onPick;
      el('inventory-screen').classList.remove('hidden');
      el('inventory-hint').textContent = mode === 'creative'
        ? 'Click an item to add it to your hotbar. Press E to close.'
        : 'Survival inventory — find items by mining, hunting, and looting chests. Press E to close.';
    },

    closeInventory: function () {
      inventoryOpen = false;
      onPickCallback = null;
      el('inventory-screen').classList.add('hidden');
    }
  };

  VC.UI = UI;
})();
