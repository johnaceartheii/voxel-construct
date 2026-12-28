# Voxelcraft

A Minecraft-like first-person voxel game rendered with [Three.js](https://threejs.org/) (WebGL). No build step or dependencies — open `index.html` in a browser (works from `file://` too) or serve this folder with any static file server. Three.js r128 and the Silkscreen pixel font are bundled locally.

## Game modes

Switch with **G** or the button in the top-left panel. The choice is saved with the world. Both modes start with an **empty hotbar** — you earn your gear.

### Survival mode

- Walk, jump, sneak, and swim; water slows you down and you drown if you stay under too long
- **Hold left-click to mine** — break time depends on the block, and the right tool is 4× faster (pickaxe for stone/ore, axe for logs, shovel for dirt/sand, sword for leaves)
- Tools have **durability** and break; swords also deal 4 damage to mobs (bare hands: 1)
- **Hunger** drains over time — eat apples, bread, porkchop, or rotten flesh (right-click with food selected)
- Health with fall damage and drowning; slow regeneration when well-fed
- Mobs: **pigs** wander and drop porkchop, **zombies** chase and hit you (drop rotten flesh), **creepers** approach and **explode**, destroying blocks
- Death respawns you at the world spawn (inventory is kept)

### Creative mode

- Fly with `Space` (up) and `Shift` (down), no gravity or fall damage
- Instant breaking, heavy melee damage
- Press **E** for the inventory screen and click any item to add it to your hotbar

## Controls

| Action | Input |
| --- | --- |
| Look | Mouse (click the scene to lock the pointer, `Esc` to release) |
| Move / fly | `W` `A` `S` `D`, `Space`, `Shift` |
| Mine / attack | Hold or click left mouse button |
| Place / eat / open chest | Right mouse button |
| Pick block | Middle mouse button |
| Inventory screen | `E` |
| Select hotbar slot | Scroll wheel or keys `1`–`9` |
| Toggle game mode | `G` |

## World generation

Each world is generated from a seed with:

- **Continental + ridged noise** terrain: rolling hills, mountain peaks, oceans, lakes, beaches
- **Biomes** from temperature percentiles: plains with trees, desert, snow
- **3D noise caves**, and **ore veins** of coal and iron (more iron deeper)
- **Structures with loot chests**:
  - **Dungeons** — buried brick rooms underground
  - **Sky islands** — floating islands high above the terrain (unconventional loot)
  - **Stone-circle ruins** — broken pillars on the surface
- Chests contain tools, food, and blocks; loot and opened state persist in saves

## HUD

Minecraft-inspired: Silkscreen pixel font, gray GUI panels and buttons, pixel-art hearts, hunger drumsticks and air bubbles, a difference-blend crosshair, item tooltips (hover or selected slot), a looked-at block/mob name under the crosshair, tool durability bars, and an F3-style debug readout.

## Saving

World (seed + edits + chests), player, inventory, vitals, and game mode auto-save to localStorage under `voxelcraft.save.v4`. **Reset world** generates a new terrain with a new seed.

## Technical notes

- **Chunked meshing**: the 128×128×64 world is split into 16×16 chunks; only exposed faces are emitted into merged `BufferGeometry` meshes. Editing a block rebuilds only the affected chunk(s) in under a millisecond.
- **Texture atlas**: original voxel.css textures embedded as data URLs in `js/textures.js` (originals in `res/`), plus procedurally drawn stone, sand, snow, brick, ore, bedrock, and chest tiles.
- **Code layout**: `js/blocks.js` (blocks + atlas), `js/items.js` (items, inventory, icons, loot), `js/world.js` (generation, structures, raycasting, meshing), `js/physics.js` (collision), `js/mobs.js` (mobs), `js/ui.js` (HUD), `js/game.js` (app glue).
- Mobs are box models with generated face textures, lit by a directional light (chunk materials are unlit with baked face shading).

## Credits

- [Three.js](https://threejs.org/) r128 — MIT license (header retained in `js/three.min.js`).
- [Silkscreen](https://fonts.google.com/specimen/Silkscreen) font — SIL Open Font License (embedded in `css/font.css`).
- Block textures from [voxel.css](https://github.com/HunterLarco/voxel.css) by Hunter Larco — MIT license (see `LICENSE`). The voxel.css engine itself is no longer used.
