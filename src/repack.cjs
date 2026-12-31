const assert = require("node:assert/strict");

// Copy only the texture regions that faces use into the smallest square
// power-of-two atlas that holds them, then point the UVs at the new places.
module.exports = function repackTexture(files, pixels, width, height) {
  const tiles = new Map();
  const faces = [];
  for (const file of files)
    for (const { bones } of file["minecraft:geometry"])
      for (const { name, cubes = [] } of bones)
        for (const { uv = {} } of cubes) {
          assert(!Array.isArray(uv), `Repacking needs per-face UVs: ${name}`);
          for (const face of new Set(Object.values(uv))) {
            const [u, v] = face.uv;
            const [w, h] = face.uv_size;
            // One texel of padding keeps edge samples on the same colors.
            const x = Math.floor(Math.min(u, u + w)) - 1;
            const y = Math.floor(Math.min(v, v + h)) - 1;
            const right = Math.ceil(Math.max(u, u + w)) + 1;
            const bottom = Math.ceil(Math.max(v, v + h)) + 1;
            const key = [x, y, right, bottom].join();
            if (!tiles.has(key)) tiles.set(key, { x, y, w: right - x, h: bottom - y });
            faces.push([face, tiles.get(key)]);
          }
        }
  const order = [...tiles.values()].sort((a, b) => b.h - a.h || b.w - a.w);
  // ponytail: shelf packing, use a skyline packer if a model stops fitting.
  function place(size) {
    let [x, y, shelf] = [0, 0, 0];
    for (const tile of order) {
      if (x + tile.w > size) [x, y, shelf] = [0, y + shelf, 0];
      if (tile.w > size || y + tile.h > size) return false;
      tile.to = [x, y];
      x += tile.w;
      shelf = Math.max(shelf, tile.h);
    }
    return true;
  }
  let size = 64;
  while (!place(size)) size *= 2;
  const packed = Buffer.alloc(size * size * 4);
  for (const { x, y, w, h, to } of order)
    for (let row = 0; row < h; row++)
      for (let column = 0; column < w; column++) {
        const sx = Math.min(width - 1, Math.max(0, x + column));
        const sy = Math.min(height - 1, Math.max(0, y + row));
        const from = (sy * width + sx) * 4;
        pixels.copy(packed, ((to[1] + row) * size + to[0] + column) * 4, from, from + 4);
      }
  const moved = new Set();
  for (const [face, tile] of faces) {
    if (moved.has(face)) continue;
    moved.add(face);
    face.uv = [face.uv[0] - tile.x + tile.to[0], face.uv[1] - tile.y + tile.to[1]];
  }
  for (const file of files)
    for (const { description } of file["minecraft:geometry"])
      Object.assign(description, { texture_width: size, texture_height: size });
  return { pixels: packed, size };
};
