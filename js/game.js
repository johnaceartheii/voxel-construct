(function () {
  'use strict';

  var BLOCK = 50;
  var WORLD_NAME = 'voxel-construct';

  var scene;
  var world;
  var editor;
  var selected = 0;

  function imageFace(src) {
    return new voxelcss.ImageFace(src);
  }

  function textureMesh(top, bottom, side) {
    return new voxelcss.Mesh({
      top: imageFace(top),
      bottom: imageFace(bottom || top),
      front: imageFace(side || top),
      back: imageFace(side || top),
      left: imageFace(side || top),
      right: imageFace(side || top)
    });
  }

  function colorMesh(hex) {
    return new voxelcss.Mesh(new voxelcss.ColorFace(hex));
  }

  var BLOCKS = [
    { name: 'Grass',  mesh: textureMesh('res/grass/top.png', 'res/grass/bottom.png', 'res/grass/side.png'), icon: 'res/grass/top.png' },
    { name: 'Dirt',   mesh: textureMesh('res/dirt/main.png'),  icon: 'res/dirt/main.png' },
    { name: 'Wood',   mesh: textureMesh('res/tree/rings.png', null, 'res/tree/bark.png'), icon: 'res/tree/bark.png' },
    { name: 'Leaves', mesh: textureMesh('res/tree/leaves.png'), icon: 'res/tree/leaves.png' },
    { name: 'Water',  mesh: textureMesh('res/water/main.png'), icon: 'res/water/main.png' },
    { name: 'Stone',  mesh: colorMesh('#8f8f8f'), color: '#8f8f8f' },
    { name: 'Sand',   mesh: colorMesh('#e6d8a8'), color: '#e6d8a8' },
    { name: 'Brick',  mesh: colorMesh('#9c4a3c'), color: '#9c4a3c' }
  ];

  function addBlock(gx, gy, gz, blockIndex) {
    editor.add(new voxelcss.Voxel(gx * BLOCK, gy * BLOCK, gz * BLOCK, BLOCK, {
      mesh: BLOCKS[blockIndex].mesh
    }));
  }

  function generateTerrain() {
    var pond = { '-4,2': true, '-4,3': true, '-3,2': true, '-3,3': true };
    var beach = { '-4,1': true, '-3,1': true, '-2,2': true, '-2,3': true, '-4,4': true, '-3,4': true };

    for (var x = -4; x <= 4; x++) {
      for (var z = -4; z <= 4; z++) {
        var key = x + ',' + z;
        if (pond[key]) {
          addBlock(x, 0, z, 4);
        } else if (beach[key]) {
          addBlock(x, 0, z, 6);
        } else {
          addBlock(x, 0, z, 0);
        }
      }
    }

    for (var y = 1; y <= 4; y++) {
      addBlock(2, y, -2, 2);
    }
    var arms = [[1, -2], [3, -2], [2, -1], [2, -3]];
    for (var i = 0; i < arms.length; i++) {
      addBlock(arms[i][0], 4, arms[i][1], 3);
    }
    for (var lx = 1; lx <= 3; lx++) {
      for (var lz = -3; lz <= -1; lz++) {
        addBlock(lx, 5, lz, 3);
      }
    }
    addBlock(2, 6, -2, 3);
    addBlock(1, 6, -2, 3);
    addBlock(3, 6, -2, 3);
    addBlock(2, 6, -1, 3);
    addBlock(2, 6, -3, 3);
  }

  function selectBlock(index) {
    selected = index;
    editor.setToolMesh(BLOCKS[index].mesh);
    var slots = document.querySelectorAll('#hotbar .slot');
    for (var i = 0; i < slots.length; i++) {
      slots[i].classList.toggle('active', i === index);
    }
  }

  function buildHotbar() {
    var hotbar = document.getElementById('hotbar');
    BLOCKS.forEach(function (block, index) {
      var slot = document.createElement('div');
      slot.className = 'slot';
      slot.title = block.name;

      var key = document.createElement('span');
      key.className = 'key';
      key.textContent = String(index + 1);
      slot.appendChild(key);

      if (block.icon) {
        var img = document.createElement('img');
        img.src = block.icon;
        img.alt = block.name;
        slot.appendChild(img);
      } else {
        var swatch = document.createElement('div');
        swatch.className = 'swatch';
        swatch.style.background = block.color;
        slot.appendChild(swatch);
      }

      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = block.name;
      slot.appendChild(name);

      slot.addEventListener('click', function () {
        selectBlock(index);
      });
      hotbar.appendChild(slot);
    });
  }

  function init() {
    scene = new voxelcss.Scene();
    scene.rotate(-Math.PI / 8, Math.PI / 4, 0);
    if (window.innerWidth < 700) {
      scene.setZoom(0.7);
    }
    scene.attach(document.getElementById('game'));

    var lightSource = new voxelcss.LightSource(400, 600, 200, 1000, 0.25, 1);
    scene.addLightSource(lightSource);

    world = new voxelcss.World(scene, WORLD_NAME);
    editor = new voxelcss.Editor(world);
    editor.enableAutoSave();

    editor.load();
    if (world.getVoxels().length === 0) {
      generateTerrain();
    }

    buildHotbar();
    selectBlock(0);

    document.addEventListener('keydown', function (event) {
      var index = parseInt(event.key, 10) - 1;
      if (index >= 0 && index < BLOCKS.length) {
        selectBlock(index);
      }
    });

    document.getElementById('game').addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });

    document.getElementById('reset-world').addEventListener('click', function () {
      if (window.confirm('Delete your saved world and regenerate the starter terrain?')) {
        editor.deleteSave();
        window.location.reload();
      }
    });

    setInterval(function () {
      document.getElementById('block-count').textContent = String(world.getVoxels().length);
    }, 500);
  }

  window.addEventListener('load', init);
})();
