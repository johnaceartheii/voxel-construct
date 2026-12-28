# Voxel Construct

A Minecraft-like voxel sandbox game built with [voxel.css](https://github.com/HunterLarco/voxel.css), a lightweight CSS 3D rendering library. No build step or dependencies — open `index.html` in a browser (or serve this folder with any static file server).

The game has two camera modes, switchable with **F** or the button in the top-left panel:

- **Orbit mode** (default): an orbiting third-person camera over the whole world.
- **First-person mode**: pointer-lock mouse look with WASD movement, jumping, gravity, and block collision. Press **Esc** to release the mouse and return to orbit mode.

The world is generated procedurally from a seed (value-noise heightmap with beaches, water, and trees) and auto-saves to your browser's localStorage after every edit. **Reset world** generates a new terrain with a new seed.

## Controls

### Orbit mode

| Action | Input |
| --- | --- |
| Orbit camera | Drag |
| Pan camera | Shift + drag |
| Zoom | Scroll wheel |
| Place block | Left-click a block face |
| Remove block | Right-click a block |
| Select block | Keys `1`–`8` or click a hotbar slot |
| First-person mode | `F` |

### First-person mode

| Action | Input |
| --- | --- |
| Look | Mouse (pointer lock) |
| Move | `W` `A` `S` `D` |
| Jump | `Space` |
| Place block | Left-click (up to 6 blocks away) |
| Remove block | Right-click |
| Cycle hotbar | Scroll wheel |
| Select block | Keys `1`–`8` |
| Orbit mode | `F` or `Esc` |

## Block palette

1. Grass
2. Dirt
3. Wood
4. Leaves
5. Water
6. Stone
7. Sand
8. Brick

Water is decorative: you can walk through it, and it does not block placement rays.

## Technical notes

- Rendering, lighting, and CSS 3D transforms are provided by voxel.css. `js/voxelcss.js` is an unminified build from the library's `src/` folder because the published `dist/voxelcss.js` contains a broken `Voxel.removeFromScene`; `css/voxel.css` is the published minified stylesheet.
- Game logic in `js/game.js`: seeded procedural generation, a block map with hidden-block culling, AABB collision physics, and DDA raycasting for first-person editing.
- The first-person camera drives the voxel.css `Scene` rotation/pan directly; block visuals are only created for exposed blocks.
- A small console API is available as `window.voxelConstruct` (`state()`, `raycast()`, `setMode()`, etc.).
- Worlds save under the localStorage key `voxel-construct.world.v2`.

## Credits

- [voxel.css](https://github.com/HunterLarco/voxel.css) by Hunter Larco — MIT license (see `LICENSE`). The minified library (`js/voxelcss.js`, `css/voxel.css`) and block textures under `res/` are taken from that project.
