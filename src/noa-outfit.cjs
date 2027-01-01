const { rgb } = require("./cube-kit.cjs");

const ramps = Object.fromEntries(Object.entries({
  skin: ["fff0e5", "fde3d6", "f6d2c6", "ecbfb6", "dfaba6"],
  white: ["ffffff", "f8f5fb", "e9e3f1", "d6cee4", "bfb5d3"],
  denim: ["a4e2e4", "7fcdd3", "62b5c0", "4a99a8", "3a7f90"],
  wine: ["b14a5e", "983a50", "802e45", "68243a", "511b2f"],
  tights: ["b99aa8", "a5838f", "8f6c7a", "795867", "654656"],
  boot: ["5a5688", "443f70", "332e5a", "262247", "1a1734"],
  pinkish: ["ffd9e4", "fbb4c8", "f08faf", "d9718f", "b95674"],
}).map(([name, ramp]) => [name, ramp.map(rgb)]));
const gold = rgb("f0c667");
const nail = rgb("3f3a78");
const density = 2;

module.exports = function noaOutfit({ geo, arm, animations }, { tile, box, decal }) {
  const bones = geo["minecraft:geometry"][0].bones;
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));

  // `detail` receives the texel and its shade, and returns a new shade or color.
  function cloth(origin, size, material, detail, rotation, pivot) {
    return box(origin, size, density, (texel) => {
      const { face, side } = texel;
      let shade = face === "up" ? 0 : face === "down" ? 4 : side ? 2 : 1;
      const picked = detail?.({ ...texel, shade }) ?? shade;
      if (Array.isArray(picked)) return picked;
      return ramps[material][Math.max(0, Math.min(4, picked))];
    }, rotation, pivot);
  }
  const mirror = (sign) => (x, w) => (sign > 0 ? x : -x - w);
  const sides = [["Left", 1], ["Right", -1]];

  // Blouse: a square neckline with a ruffled edge and a ruffled placket.
  const lace = ({ face, flat, column, row, w, shade }) => {
    if (flat) return shade;
    if (row === 0) return column % 2 ? 0 : 2;
    if (row === 1) return column % 2 ? 2 : 0;
    if (face !== "north") return shade;
    const middle = Math.abs(column + 0.5 - w / 2);
    if (middle < 1) return row % 4 === 3 ? ramps.pinkish[1] : 0;
    if (middle < 2) return row % 2 ? 3 : 1;
    return shade + Number(column % 4 === 1);
  };
  // The jacket parts at the waist when the chest bends. Behind the opening the
  // blouse is painted as jacket, so the gap never shows white at the back.
  const lining = (t) => ramps.denim[Math.min(4, t.shade + 1)];
  by.UpperBody.cubes = [
    // The underside keeps one white row along its front edge (row 0).
    cloth([-3.7, 24.06, -2.4], [7.4, 6.7, 4.8], "white", (t) =>
      t.face === "north" || t.face === "up" || (t.face === "down" && t.row === 0) ? lace(t) : lining(t)),
    cloth([-3.6, 30.6, -2.2], [7.2, 1.75, 4.4], "skin", ({ face, row, column, w, shade }) =>
      face === "north" && row === 1 && Math.abs(column + 0.5 - w / 2) > 1 && Math.abs(column + 0.5 - w / 2) < 5
        ? 2 : shade),
    cloth([-1.4, 32.2, -1.4], [2.8, 0.75, 2.8], "skin"),
  ];
  by.UpBody.cubes = [
    // Only the front shows the blouse. The other faces match the jacket, which
    // opens a gap above the skirt in a deep crouch.
    cloth([-3.65, 19.82, -2.3], [7.3, 5.0, 4.6], "white", (t) =>
      t.face === "north" ? lace({ ...t, row: t.row + 2 }) : lining(t)),
  ];
  delete by.RichOppai.cubes;
  delete by.RichOppai2.cubes;

  // Open denim jacket. It stops at the waist so its hem cannot swing through
  // the skirt when the chest turns.
  const stitched = ({ face, side, flat, column, row, w, h, shade }) => {
    if (flat) return shade;
    if (column === 0 || column === w - 1) return shade + 1;
    if (row === 3) return shade + 1;
    // Two seams run down the back from the yoke.
    if (face === "south") return shade + Number(row > 3 && (column === 2 || column === w - 3));
    return shade + Number(!side && row > h * 0.6 && column % 4 === 2);
  };
  const front = (sign) => (t) => {
    if (t.face !== "north") return stitched(t);
    // The opening edge is the inner column, which carries the buttons.
    const inner = sign > 0 ? t.column : t.w - 1 - t.column;
    if (inner === 0) return 0;
    if (inner === 1 && t.row % 5 === 2) return gold;
    if (t.row === 5 && inner > 1) return 3;
    return stitched(t);
  };
  for (const [, sign] of sides) {
    const at = mirror(sign);
    by.UpperBody.cubes.push(
      cloth([at(2.15, 1.85), 23.9, -2.72], [1.85, 8.35, 5.3], "denim", front(sign)),
      cloth([at(1.35, 1.5), 30.75, -2.95], [1.5, 1.7, 0.6], "denim", ({ row, h, shade }) =>
        row === h - 1 ? 2 : Math.max(0, shade - 1), [0, 0, sign * -24]),
    );
    by.UpBody.cubes.push(
      cloth([at(2.2, 1.75), 19.95, -2.62], [1.75, 4.8, 5.1], "denim", ({ row, h, ...t }) =>
        !t.flat && row >= h - 2 ? (row === h - 2 ? 3 : 1) : front(sign)({ row: row + 1, h, ...t })),
    );
  }
  by.UpperBody.cubes.push(
    cloth([-2.3, 23.9, 1.7], [4.6, 8.35, 0.9], "denim", stitched),
    cloth([-2.5, 31.7, 1.2], [5, 1.0, 1.5], "denim", ({ shade }) => Math.max(0, shade - 1)),
  );
  by.UpBody.cubes.push(
    cloth([-2.3, 19.95, 1.65], [4.6, 4.8, 0.84], "denim", ({ row, h, flat, shade }) =>
      !flat && row >= h - 2 ? (row === h - 2 ? 3 : 1) : shade),
  );

  // Lanyard and staff card. They ride on the chest, clear of both arms.
  const strap = ({ shade }) => shade;
  by.UpperBody.cubes.push(
    cloth([-1.02, 26.6, -2.78], [0.34, 5.6, 0.3], "pinkish", strap, [0, 0, 13], [-0.2, 26.6, -2.6]),
    cloth([0.68, 26.6, -2.78], [0.34, 5.6, 0.3], "pinkish", strap, [0, 0, -13], [0.2, 26.6, -2.6]),
    cloth([-1.2, 24.75, -2.95], [2.4, 1.9, 0.24], "pinkish", ({ shade }) => shade + 1),
    decal([-1.05, 24.87, -2.98], 2.1, 1.66, tile([
      "wwwwwwww",
      "wbbwppww",
      "wbbwggwg",
      "wbbwwwww",
      "wggggggw",
      "wwwwwwww",
    ], { w: rgb("fffafc"), b: rgb("6f86c9"), p: rgb("f08faf"), g: rgb("b9b3cf") })),
  );

  // A fitted mini skirt: a fixed yoke at the hip and one panel on each thigh,
  // so it bends with the legs. The flared native panels are not used.
  const skirt = new Set(["clothe"]);
  for (const bone of bones)
    if (skirt.has(bone.parent)) {
      skirt.add(bone.name);
      delete bone.cubes;
    }
  bones.push({
    name: "NoaSkirtYoke",
    parent: "DownBody",
    pivot: by.DownBody.pivot.slice(),
    cubes: [
      cloth([-3.95, 16.6, -2.5], [7.9, 4.0, 5.0], "wine", ({ face, flat, row, column, w, shade }) => {
        if (flat) return shade;
        if (row === 0) return shade - 1;
        if (row === 1) return shade + 2;
        if (face === "north" && Math.abs(column + 0.5 - w / 2) < 1 && row < 5) return row === 2 ? gold : 3;
        return shade + Number(column % 5 === 3 && row < 6);
      }),
    ],
  });
  for (const clip of ["sneaking", "sit", "boat"])
    animations.animations[clip].bones.NoaSkirtYoke = {
      scale: [1, 1, 0.8],
      position: [0, 0, -0.2],
    };

  const sheen = ({ face, across, shade }) =>
    face === "north" && across > 0.3 && across < 0.62 ? shade - 1 : shade;
  for (const [side, sign] of sides) {
    const at = mirror(sign);
    const depth = sign > 0 ? -2.45 : -2.42;
    by[side + "Leg"].cubes = [
      // The panels overlap well past the middle, so small steps open no slit.
      cloth([at(-1.1, 5.15), 13.55, depth], [5.15, 3.7, 4.86], "wine", ({ flat, row, h, column, shade }) =>
        flat ? shade : row === h - 1 ? shade + 1 : row === h - 2 ? shade - 1 : shade + Number(column === (sign > 0 ? 7 : 2))),
      cloth([at(-0.1, 4.1), 17.2, -2.15], [4.1, 1.9, 3.9], "wine"),
      cloth([at(0.5, 3.2), 10.57, -1.65], [3.2, 4.4, 3.4], "tights", sheen),
    ];
    // The joint's corners stay within the thigh's front, as on the white shirt.
    by[side + "LowerLeg"].cubes = [
      cloth([at(0.57, 3.06), 4.9, -1.62], [3.06, 6.35, 3.36], "tights", sheen),
      cloth([at(0.67, 2.86), 9.98, -1.05], [2.86, 2.5, 2.5], "tights", ({ shade }) => Math.min(2, shade)),
      cloth([at(0.4, 3.4), 2.3, -1.8], [3.4, 3.5, 3.7], "boot", ({ face, flat, row, column, w, shade }) => {
        if (flat) return shade;
        if (row === 0) return 0;
        const middle = Math.abs(column + 0.5 - w / 2);
        if (face === "north" && middle < 2) return row % 2 ? ramps.white[2] : 2;
        return shade;
      }),
    ];
    by[side + "Foot"].cubes = [
      cloth([at(0.38, 3.44), 0.02, -3.2], [3.44, 0.55, 5.1], "boot", () => 4),
      cloth([at(0.45, 3.3), 0.5, -3.1], [3.3, 1.55, 2.4], "boot", ({ face, row, shade }) =>
        face === "north" && row === 0 ? 0 : shade),
      cloth([at(0.42, 3.36), 0.5, -1.0], [3.36, 2.3, 2.85], "boot"),
    ];
  }

  function sleeves(skeleton) {
    const parts = Object.fromEntries(skeleton.bones.map((bone) => [bone.name, bone]));
    for (const [side, sign, fist] of [["Left", 1, "leftfist"], ["Right", -1, "Rightfist"]]) {
      const upper = parts[side + "Arm"];
      const [dx, dy, dz] = upper.pivot.map((value, axis) => value - by[side + "Arm"].pivot[axis]);
      const at = mirror(sign);
      const sleeve = (x, y, z, w, h, d, material, detail) =>
        cloth([at(x, w) + dx, y + dy, z + dz], [w, h, d], material, detail);
      const folds = ({ flat, across, down, shade }) =>
        shade + Number(!flat && Math.abs(across - 0.25 - down * 0.5) < 0.14 && down > 0.3);
      upper.cubes = [
        sleeve(1.9, 24.87, -1.95, 3.35, 7.0, 3.92, "denim", (t) => t.row === 1 && !t.flat ? t.shade + 2 : folds(t)),
        sleeve(2.05, 31.5, -1.8, 3.05, 0.95, 3.62, "denim"),
      ];
      parts[side + "ForeArm"].cubes = [
        sleeve(1.85, 21.3, -2.02, 3.5, 4.3, 4.08, "denim", folds),
        sleeve(1.75, 20.2, -2.12, 3.7, 1.35, 4.28, "denim", ({ face, column, row, flat, shade }) =>
          flat ? shade : row === 2 ? shade + 2 : row === 1 && face === "north" && column === 1 ? gold : Math.max(0, shade - 1)),
        sleeve(2.23, 18.5, -1.31, 2.68, 2.43, 2.71, "skin"),
      ];
      parts[fist].cubes = [
        sleeve(2.13, 16.76, -1.35, 2.8, 2.25, 2.76, "skin", ({ face, row, h, column, shade }) =>
          face === "north" && row === h - 1 && column % 2 === 0 ? nail : shade),
      ];
      delete parts[side + "Hand"].cubes;
    }
    if (parts.LeftForeArm5) delete parts.LeftForeArm5.cubes;
  }
  sleeves(geo["minecraft:geometry"][0]);
  for (const firstPerson of arm["minecraft:geometry"]) sleeves(firstPerson);
};
