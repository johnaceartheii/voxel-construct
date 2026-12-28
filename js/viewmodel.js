/* First-person viewmodel: arm + held item rendered in a second pass on top
 * of the world, with swing and walk-bob animation. */
(function () {
  'use strict';
  window.VC = window.VC || {};

  function Viewmodel(atlasCanvas) {
    this.atlasCanvas = atlasCanvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.01, 10);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    var dir = new THREE.DirectionalLight(0xffffff, 0.4);
    dir.position.set(0.5, 1, 0.5);
    this.scene.add(dir);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // arm
    var armMat = new THREE.MeshLambertMaterial({ color: 0xc99e7a });
    this.arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.5), armMat);
    this.arm.position.set(0.30, -0.36, -0.8);
    this.arm.rotation.set(-0.3, 0.2, 0.05);
    this.root.add(this.arm);

    this.itemHolder = new THREE.Group();
    this.root.add(this.itemHolder);
    this.tileTextures = {};
    this.iconTextures = {};
    this.swing = 0;
    this.bobPhase = 0;
    this.heldKey = null;
  }

  Viewmodel.prototype.tileTexture = function (tileName) {
    if (this.tileTextures[tileName]) return this.tileTextures[tileName];
    var r = VC.Atlas.rect(tileName);
    var c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.atlasCanvas, r.x, r.y, r.size, r.size, 0, 0, 16, 16);
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.tileTextures[tileName] = tex;
    return tex;
  };

  Viewmodel.prototype.iconTexture = function (itemId) {
    if (this.iconTextures[itemId]) return this.iconTextures[itemId];
    var c = VC.itemIconCanvas(itemId, this.atlasCanvas);
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.iconTextures[itemId] = tex;
    return tex;
  };

  Viewmodel.prototype.clearHolder = function () {
    while (this.itemHolder.children.length) {
      this.itemHolder.remove(this.itemHolder.children[0]);
    }
  };

  Viewmodel.prototype.setHeld = function (itemId) {
    var key = itemId || 'empty';
    if (key === this.heldKey) return;
    this.heldKey = key;
    this.clearHolder();
    if (!itemId) return; // empty hand: arm only
    var def = VC.ITEMS[itemId];
    if (!def) return;

    if (def.kind === 'block') {
      var blockDef = VC.DEFS[def.block];
      var side = this.tileTexture(blockDef.tiles.side);
      var top = this.tileTexture(blockDef.tiles.top);
      var bottom = this.tileTexture(blockDef.tiles.bottom);
      var mats = [
        new THREE.MeshBasicMaterial({ map: side }),
        new THREE.MeshBasicMaterial({ map: side }),
        new THREE.MeshBasicMaterial({ map: top }),
        new THREE.MeshBasicMaterial({ map: bottom }),
        new THREE.MeshBasicMaterial({ map: side }),
        new THREE.MeshBasicMaterial({ map: side })
      ];
      var cube = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mats);
      cube.position.set(0.32, -0.28, -0.85);
      cube.rotation.set(0.15, 0.65, 0.08);
      this.itemHolder.add(cube);
    } else {
      var tex = this.iconTexture(itemId);
      var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      var plane = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), mat);
      plane.position.set(0.34, -0.3, -0.82);
      plane.rotation.set(0.1, -0.5, -0.45);
      this.itemHolder.add(plane);
    }
  };

  Viewmodel.prototype.swingItem = function () {
    this.swing = 1;
  };

  Viewmodel.prototype.update = function (dt, moving) {
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 4);
    this.bobPhase += dt * (moving ? 9 : 2);
    var s = this.swing;
    var bobAmp = moving ? 1 : 0.25;
    var bobX = Math.sin(this.bobPhase) * 0.012 * bobAmp;
    var bobY = Math.abs(Math.cos(this.bobPhase)) * 0.014 * bobAmp;
    this.root.position.set(bobX, -bobY - s * 0.18, -s * 0.12);
    this.root.rotation.set(-s * 0.9, s * 0.35, s * 0.45);
  };

  Viewmodel.prototype.resize = function (aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  };

  Viewmodel.prototype.render = function (renderer, scene, camera) {
    // The viewmodel is a second render pass: disable autoClear so it does not
    // wipe the world, clear manually at frame start, then clear only depth
    // before drawing the viewmodel on top.
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  };

  VC.Viewmodel = Viewmodel;
})();
