// Layered locks over the flat back-hair panels. Each lock copies the rotation
// and pivot of the panel it lies on, so it follows the inherited hair motion.
const light = [241, 176, 203];
const dark = [190, 112, 146];
// [bone, panel index, x offset, drop below the panel's lower edge, width, height, lift]
const locks = [
  ["BaseHair", 26, 0.1, 1.3, 1.7, 5.9, 0.3],
  ["BaseHair", 26, 2.1, 2.1, 1.8, 7.1, 0.45],
  ["BaseHair", 26, 4.2, 1.1, 1.7, 5.7, 0.3],
  ["BaseHair", 28, 0.2, 1.4, 1.6, 6.6, 0.3],
  ["BaseHair", 27, 1.6, 2.2, 1.5, 6.4, 0.25],
  ["BaseHair", 27, 3.9, 1.7, 1.5, 6.0, 0.25],
  ["BaseHair", 29, 1.2, 1.6, 1.6, 6.8, 0.3],
  ["LongHair", 2, 0.5, 1.2, 1.7, 5.7, 0.35],
  ["LongHair", 2, 3.1, 1.9, 1.8, 6.6, 0.5],
  ["LongHair", 2, 5.8, 1.0, 1.7, 5.4, 0.35],
  ["bone20", 0, 0.4, 0.8, 1.6, 5.4, 0.3],
  ["bone20", 2, 2.4, 1.4, 1.7, 6.4, 0.4],
  ["bone20", 2, 5.0, 1.0, 1.7, 5.8, 0.4],
  ["bone20", 1, 1.0, 0.9, 1.6, 5.6, 0.3],
];

module.exports = function layerBackHair({ geo, atlas, width }) {
  const byName = new Map(geo["minecraft:geometry"][0].bones.map((b) => [b.name, b]));
  // Look the panels up before adding anything, because locks append to the same arrays.
  const placed = locks.map(([bone, index, ...shape]) => {
    const panel = byName.get(bone).cubes[index];
    if (!panel || panel.size[2] !== 1) throw Error(`Missing back hair panel ${bone} ${index}`);
    return [byName.get(bone), panel, shape];
  });
  let u = 1793;
  const v = 480;
  for (const [bone, panel, [x, drop, w, h, lift]] of placed) {
    const columns = Math.round(w * 2);
    const rows = Math.round(h * 2);
    for (let row = -1; row <= rows; row++)
      for (let column = -1; column <= columns; column++) {
        const tx = Math.min(columns - 1, Math.max(0, column));
        const ty = Math.min(rows - 1, Math.max(0, row));
        const down = (ty + 0.5) / rows;
        // Roots match the panel color. Tips get lighter so each tier stands
        // out against the shaded roots of the next one.
        let shade = 0.55 - 0.55 * down;
        if (tx === columns - 1) shade += 0.35;
        shade = Math.round(Math.max(0, Math.min(1, shade)) * 6) / 6;
        const rgb = light.map((c, k) => Math.round(c + (dark[k] - c) * shade));
        atlas.set([...rgb, 255], ((v + row) * width + u + column) * 4);
      }
    const front = { uv: [u, v], uv_size: [columns, rows] };
    const edge = { uv: [u + columns - 1, v + 2], uv_size: [1, rows - 2] };
    const tip = { uv: [u, v + rows - 1], uv_size: [columns, 1] };
    const cube = {
      origin: [panel.origin[0] + x, panel.origin[1] - drop, panel.origin[2] + 0.7],
      size: [w, h, 0.3 + lift],
      uv: { north: edge, south: front, east: edge, west: edge, up: tip, down: tip },
    };
    if (panel.rotation) {
      cube.rotation = panel.rotation.slice();
      cube.pivot = panel.pivot.slice();
    }
    bone.cubes.push(cube);
    u += columns + 2;
  }
};
