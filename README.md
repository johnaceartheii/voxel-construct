# Voxelcraft

A Minecraft-like first-person voxel game rendered with [Three.js](https://threejs.org/) (WebGL). No build step or dependencies — open `index.html` in a browser (works from `file://` too) or serve this folder with any static file server. Three.js r128 and the Silkscreen pixel font are bundled locally; all sound effects are synthesized with the Web Audio API.

## Game modes

Switch with **G** or the button in the top-left panel. Both modes start with an **empty inventory** — you earn your gear.

### Survival mode

- Walk, jump, sneak, and swim; water slows you down and you drown if you stay under too long
- **Hold left-click to mine** — break time depends on the block; the right tool tier is faster (wood ×2, stone ×4, iron ×6)
- Tools have **durability** and break; swords deal tier-based damage to mobs
- **Hunger** drains over time — eat apples, bread, porkchop, or rotten flesh (right-click with food selected)
- Health with fall damage and drowning; slow regeneration when well-fed
- Mobs: **pigs** wander and drop porkchop, **zombies** chase and hit you (drop rotten flesh), **creepers** approach and **explode**, destroying blocks
- Death respawns you at the world spawn (inventory is kept)

### Creative mode

- Fly with `Space` (up) and `Shift` (down), no gravity or fall damage
- Instant breaking, heavy melee damage
- Press **E** for the creative item picker

## Survival inventory & crafting

Press **E** for the full inventory screen:

- **36 slots**: 9 hotbar + 27 main inventory. Click items to pick up, place, merge, or swap (the held stack follows your cursor)
- **3×3 crafting grid + result slot**: click the result to craft. Recipes include:
  - 1 log → 4 **planks** (a placeable block)
  - 2 planks → 4 **sticks**
  - Pickaxe / axe / shovel / sword in **wood, stone, and iron** tiers (3 material + 2 sticks, etc.; axes also match mirrored)
- Coal ore drops **coal**; iron ore doubles as the iron tool material

## Controls

| Action | Input |
| --- | --- |
| Look | Mouse (click the scene to lock the pointer, `Esc` to release) |
| Move / fly | `W` `A` `S` `D`, `Space`, `Shift` |
| Mine / attack | Hold or click left mouse button |
| Place / eat / open chest | Right mouse button |
| Pick block | Middle mouse button |
| Inventory & crafting | `E` |
| Select hotbar slot | Scroll wheel or keys `1`–`9` |
| Toggle game mode | `G` |
| Mute sound | `M` |

A **first-person viewmodel** shows your arm and held item (textured block cube or item sprite) with swing and walk-bob animation.

## World

- **1024×1024 block playable area** (±512), generated **chunk by chunk on demand** as you travel — chunks stream in/out around you with a bounded cache, so memory stays flat
- **Continental + ridged noise** terrain: hills, mountain peaks, oceans, lakes, beaches
- **Biomes**: plains with trees, desert, snow
- **3D noise caves**, **ore veins** of coal and iron
- **Structures with loot chests**: underground **dungeons**, floating **sky islands**, surface **stone-circle ruins**. Chest loot is derived deterministically from its position and persists via edits
- Mobs spawn procedurally around you

## Sound

All SFX are synthesized with Web Audio (no audio files): digging/breaking by material, placing, footsteps, eating, crafting, chest opening, hurt, explosions, and mob sounds. Press **M** to mute.

## Saving

World seed + your edits, player, inventory, vitals, and game mode auto-save to localStorage under `voxelcraft.save.v5`. **Reset world** generates a new terrain with a new seed.

## Technical notes

- **Chunk-lazy world** (`js/world.js`): chunks are generated deterministically from the seed on demand (terrain, caves, ore veins, trees with cross-chunk canopies, structures), cached with LRU eviction, and overlaid with your edits for saving
- **Chunked meshing**: only exposed faces are emitted into merged `BufferGeometry` meshes; chunks stream in/out around the player on a time-sliced queue
- **Texture atlas**: original voxel.css textures embedded as data URLs in `js/textures.js` (originals in `res/`), plus procedurally drawn tiles
- **Code layout**: `js/blocks.js`, `js/items.js` (items, inventory, recipes, icons), `js/world.js`, `js/physics.js`, `js/mobs.js`, `js/sfx.js`, `js/viewmodel.js`, `js/ui.js`, `js/game.js`

## Credits

- [Three.js](https://threejs.org/) r128 — MIT license (header retained in `js/three.min.js`).
- [Silkscreen](https://fonts.google.com/specimen/Silkscreen) font — SIL Open Font License (embedded in `css/font.css`).
- Block textures from [voxel.css](https://github.com/HunterLarco/voxel.css) by Hunter Larco — MIT license (see `LICENSE`). The voxel.css engine itself is no longer used.
