const assert = require("node:assert/strict");

const faces = ["north", "south", "east", "west", "up", "down"];
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Painting helpers for a character that replaces every native texture. The
// atlas starts empty, so any face that was not repainted shows up in a check.
module.exports = function cubeKit({ atlas, width }, limit = 1400) {
  atlas.fill(0);
  let [u, v, shelf] = [1, 1, 0];

  // `colorAt` returns an [r, g, b] texel, or nothing for a transparent one.
  function paint(w, h, colorAt) {
    if (u + w + 1 > width) [u, v, shelf] = [1, v + shelf + 2, 0];
    assert(v + h < limit, "Painted atlas region is full");
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++) {
        const color = colorAt(Math.min(w - 1, Math.max(0, x)), Math.min(h - 1, Math.max(0, y)));
        if (color) atlas.set([...color, 255], ((v + y) * width + u + x) * 4);
      }
    const region = { uv: [u, v], uv_size: [w, h] };
    u += w + 2;
    shelf = Math.max(shelf, h);
    return region;
  }
  const tile = (rows, colors) => {
    for (const row of rows) assert.equal(row.length, rows[0].length, `Uneven tile row: ${row}`);
    return paint(rows[0].length, rows.length, (x, y) => colors[rows[y][x]]);
  };
  const turn = (cube, rotation, pivot) => rotation
    ? { ...cube, rotation, pivot: pivot ?? cube.origin.map((start, i) => start + cube.size[i] / 2) }
    : cube;

  // Paint all six faces. `shadeAt` picks a ramp index from the face, the texel
  // and its position across and down the face.
  function box(origin, size, density, texel, rotation, pivot) {
    const [x, y, z] = size.map((span) => Math.max(1, Math.round(span * density)));
    const uv = Object.fromEntries(faces.map((face) => {
      const side = face === "east" || face === "west";
      const flat = face === "up" || face === "down";
      const [w, h] = [side ? z : x, flat ? z : y];
      return [face, paint(w, h, (column, row) => texel({
        face, side, flat, column, row, w, h,
        across: (column + 0.5) / w,
        down: (row + 0.5) / h,
      }))];
    }));
    return turn({ origin, size, uv }, rotation, pivot);
  }
  // A picture on the front of the model.
  const decal = (origin, w, h, north, rotation) =>
    turn({ origin, size: [w, h, 0.02], uv: { north } }, rotation);

  return { paint, tile, box, decal };
};
module.exports.rgb = rgb;
