# Voxel Construct

A Minecraft-like voxel sandbox game built with [voxel.css](https://github.com/HunterLarco/voxel.css), a lightweight CSS 3D rendering library. No build step or dependencies — open `index.html` in a browser (or serve this folder with any static file server).

## Controls

| Action | Input |
| --- | --- |
| Orbit camera | Drag |
| Pan camera | Shift + drag |
| Zoom | Scroll wheel |
| Place block | Left-click a block face |
| Remove block | Right-click a block |
| Select block | Keys `1`–`8` or click a hotbar slot |

The world auto-saves to your browser's localStorage. Use **Reset world** to delete the save and regenerate the starter terrain (grass island with a pond and a tree).

## Block palette

1. Grass
2. Dirt
3. Wood
4. Leaves
5. Water
6. Stone
7. Sand
8. Brick

## Credits

- [voxel.css](https://github.com/HunterLarco/voxel.css) by Hunter Larco — MIT license (see `LICENSE`). The minified library (`js/voxelcss.js`, `css/voxel.css`) and block textures under `res/` are taken from that project.
