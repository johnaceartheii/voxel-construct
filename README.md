# Voxelcraft

A Minecraft-like first-person voxel game rendered with [Three.js](https://threejs.org/) (WebGL). No build step or dependencies — open `index.html` in a browser (or serve this folder with any static file server). Three.js r128 is bundled locally in `js/three.min.js`, so the game works offline.

## Game modes

Switch with **G** or the button in the top-left panel. The choice is saved with the world.

### Survival mode

- Walk, jump, sneak, and swim (water slows you down; you drown if you stay under too long)
- **Hold left-click to mine** — break time depends on the block; drops go to your inventory
- **Right-click to place** — consumes items from the selected hotbar slot
- **Middle-click** picks a block from the world into the hotbar
- Health with fall damage and drowning; slow regeneration after avoiding damage
- Death respawns you at the world spawn (inventory is kept)
- Start with an empty inventory — mine blocks to collect materials

### Creative mode

- Fly with `Space` (up) and `Shift` (down), no gravity or fall damage
- Instant block breaking, unlimited blocks (`∞` in the hotbar)

## Controls

| Action | Input |
| --- | --- |
| Look | Mouse (click the scene to lock the pointer, `Esc` to release) |
| Move / fly | `W` `A` `S` `D`, `Space`, `Shift` |
| Mine / break | Hold or click left mouse button |
| Place block | Right mouse button |
| Pick block | Middle mouse button |
| Select hotbar slot | Scroll wheel or keys `1`–`9` |
| Toggle game mode | `G` |

## Block palette

1. Grass · 2. Dirt · 3. Stone · 4. Sand · 5. Log · 6. Leaves · 7. Bricks · 8. Coal Ore · 9. Iron Ore

Grass drops dirt when mined. Bedrock and water cannot be broken.

## Procedural terrain

Each world is generated from a seed with:

- **Continental noise** for rolling terrain and **ridged noise** for mountain peaks
- **Temperature percentiles** for biomes: plains (grass + trees), desert (sand), and snow
- **3D noise caves** tunnel through underground stone
- **Coal and iron ore** veins, more iron deeper down
- Oceans, lakes, and sandy beaches at sea level

**Reset world** generates a new terrain with a new seed.

## Saving

The world (seed + your edits), player position, inventory, and game mode auto-save to localStorage under `voxelcraft.save.v3`.

## Technical notes

- **Chunked meshing**: the 128×128×64 world is split into 16×16 chunks; only exposed block faces are emitted into merged `BufferGeometry` meshes (one draw call per chunk per material). Editing a block rebuilds only the affected chunk(s) in under a millisecond.
- **Texture atlas**: the original voxel.css textures are embedded as data URLs in `js/textures.js` (originals kept in `res/`) and drawn into a runtime atlas along with procedurally drawn stone, sand, snow, brick, ore, and bedrock tiles. Embedding keeps the game working from `file://` as well as a web server, with no canvas tainting. Nearest-neighbor filtering keeps the pixel-art look.
- **Loading screen**: a progress bar tracks texture loading, terrain generation, and chunk meshing (time-sliced so it can repaint). Boot errors are shown in the loading overlay instead of hanging silently.
- **Code layout**: `js/blocks.js` (block definitions, inventory, atlas), `js/world.js` (generation, storage, raycasting, meshing), `js/physics.js` (AABB collision and movement), `js/game.js` (Three.js app, input, UI, game modes).
- Face shading is baked into vertex colors; water renders in a separate transparent pass.

## Credits

- [Three.js](https://threejs.org/) r128 — MIT license (header retained in `js/three.min.js`).
- Block textures from [voxel.css](https://github.com/HunterLarco/voxel.css) by Hunter Larco — MIT license (see `LICENSE`). The voxel.css engine itself is no longer used.
