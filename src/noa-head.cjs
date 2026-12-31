const { rgb } = require("./cube-kit.cjs");

const ramps = {
  pink: ["c9658c", "e384a4", "f5a3b9", "fcbccb", "ffd6d8"].map(rgb),
  navy: ["241f4f", "30295f", "3d3473", "4b4287", "6358a3"].map(rgb),
  skin: ["ffeee2", "fde3d6", "f6d2c6", "ecbfb6"].map(rgb),
};
const glint = rgb("fff0bd");
// The pink front cap ends here; everything behind it is the navy layer.
const seam = -0.25;

module.exports = function noaHead({ geo, animations, extra }, { tile, box, decal }) {
  const bones = geo["minecraft:geometry"][0].bones;
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  const add = (name, parent, cubes, pivot = by[parent].pivot.slice()) => {
    bones.push({ name, parent, pivot, cubes });
    return name;
  };

  function hair(origin, size, tone, rotation, pivot) {
    const strandOf = Math.round((origin[0] + origin[2]) * 7);
    return box(origin, size, 1.15, ({ flat, face, side, column, row, h }) => {
      const strand = Math.abs(strandOf + column * 5 + (side ? 3 : 0)) % 7;
      let shade = face === "up" ? 3 : face === "down" ? 0 : 2;
      shade += Number(strand === 2) - Number(strand === 5);
      const y = origin[1] + size[1] * (1 - (row + 0.5) / h);
      if (!flat && row === h - 1 && h > 2) shade -= 1;
      if (!flat && y > 38.3 && y < 39.2) {
        if (tone === "pink" && face === "north" && strand < 3 && Math.abs(origin[0]) < 3) return glint;
        shade += 1;
      }
      return ramps[tone][Math.max(0, Math.min(4, shade))];
    }, rotation, pivot);
  }

  // Keep the native rounded crown, split at the seam. The back half is
  // slightly larger so the navy layer frames the pink one from the front.
  // The two tilted tufts at the temples read as animal ears, so they go.
  const crown = by.BaseHair.cubes.filter(({ origin, rotation }) =>
    origin[2] < 3.8 && Math.abs(rotation?.[2] ?? 0) < 45);
  by.BaseHair.cubes = crown.flatMap(({ origin, size, rotation, pivot }) => {
    const [x, y, z] = origin;
    const [w, h, d] = size;
    const back = (start, depth) => {
      const wide = rotation ? 0 : 0.22;
      return hair([x - wide, y, start], [w + wide * 2, h + wide, depth + wide], "navy", rotation, pivot);
    };
    if (z >= seam) return [back(z, d)];
    if (rotation || z + d <= seam) return [hair(origin, size, "pink", rotation, pivot)];
    return [hair(origin, [w, h, seam - z], "pink"), back(seam, z + d - seam)];
  });
  const repaint = (cubes) => cubes.map(({ origin, size, rotation, pivot }) =>
    hair(origin, size, "pink", rotation, pivot));
  for (const name of ["bone5", "Bangs"]) by[name].cubes = repaint(by[name].cubes);
  // Bob length: the long native side locks stop below the jaw and curl in.
  for (const [name, sign] of [["RightSideHair", -1], ["LeftSideHair", 1]]) {
    const curl = (x, w) => (sign > 0 ? x : -x - w);
    by[name].cubes = [
      ...repaint(by[name].cubes.filter(({ origin }) => origin[1] >= 32.3)),
      hair([curl(3.45, 1.1), 31.75, -3.05], [1.1, 1.9, 1.9], "pink", [0, 0, sign * -9]),
      hair([curl(2.85, 0.85), 31.6, -3.2], [0.85, 1.7, 1.0], "pink", [0, 0, sign * -20]),
    ];
  }

  // The navy layer hangs a little lower and flicks out at the nape. It has its
  // own bone: the native clips swing LongHair far enough to tear a bob apart.
  const nape = [
    hair([-3.75, 32.1, 1.3], [7.5, 3.4, 2.9], "navy", [2, 0, 0]),
    hair([-3.3, 31.2, 1.9], [2.2, 1.5, 1.9], "navy", [8, 0, -10]),
    hair([-1.15, 30.9, 2.0], [2.3, 1.7, 1.9], "navy", [8, 0, 0]),
    hair([1.1, 31.2, 1.9], [2.2, 1.5, 1.9], "navy", [8, 0, 10]),
  ];
  for (const sign of [-1, 1]) {
    const at = (x, w) => (sign > 0 ? x : -x - w);
    nape.push(
      hair([at(3.35, 1.2), 32.0, -0.9], [1.2, 3.0, 3.2], "navy", [0, 0, sign * 6]),
      hair([at(3.75, 1.5), 31.45, 0.1], [1.5, 0.95, 1.5], "navy", [0, 0, sign * -24]),
      hair([at(3.4, 1.3), 31.0, 1.5], [1.3, 0.9, 1.3], "navy", [0, 0, sign * -34]),
    );
  }
  add("NoaNape", "Hair", nape, [0, 34.6, 2.4]);
  for (const name of [
    "LongHair", "LongHair2", "LongLeftHair", "LongLeftHair2", "LongRightHair", "LongRightHair2",
  ])
    delete by[name].cubes;

  // One loose strand loops from the crown to the side of the head.
  const path = [[0.2, 41.9], [1.1, 43.1], [2.5, 43.8], [4.1, 43.6], [5.3, 42.6], [5.9, 41.2], [5.8, 39.9]];
  by.bone34.cubes = path.slice(1).map(([x, y], i) => {
    const [px, py] = path[i];
    const length = Math.hypot(x - px, y - py) + 0.12;
    const angle = (Math.atan2(y - py, x - px) * 180) / Math.PI;
    return hair(
      [(x + px) / 2 - length / 2, (y + py) / 2 - 0.13, 0.35],
      [length, 0.26, 0.26], "navy", [0, 0, -angle],
    );
  });

  const skin = (origin, size, rotation, pivot) => box(origin, size, 1.15, ({ face, side, down }) =>
    ramps.skin[face === "down" ? 3 : side ? 1 : face === "north" && down < 0.35 ? 1 : 0],
  rotation, pivot);
  for (const name of ["Head", "AllHead"])
    by[name].cubes = by[name].cubes.map(({ origin, size, rotation, pivot }) =>
      skin(origin, size, rotation, pivot));

  const black = ["37314f", "2a2540", "1f1b31"].map(rgb);
  const gold = { a: rgb("fff0b0"), b: rgb("eac06a"), c: rgb("b98543") };
  add("NoaChoker", "AllHead", [
    box([-1.45, 32.72, -1.5], [2.9, 0.42, 3.0], 2, ({ side, face }) => black[face === "up" ? 0 : side ? 2 : 1]),
    decal([-0.24, 32.3, -1.56], 0.48, 0.48, tile([".b.", "bab", ".c."], gold)),
  ]);

  // Eyes fade from indigo at the lash to pink at the bottom.
  const eye = {
    w: rgb("fffafd"), s: rgb("e3d9f0"),
    d: rgb("33286f"), i: rgb("5a4fb0"), v: rgb("8a7bd8"), p: rgb("e79ccb"), l: rgb("ffc9dc"),
    h: rgb("ffffff"), k: rgb("2b2148"), m: rgb("7a4d78"),
  };
  const white = tile(
    [".ssssss.", "wwwwwwww", "wwwwwwww", "wwwwwwww", "wwwwwwww", "wwwwwwww", ".wwwwww."], eye);
  const irises = {
    Right: tile([".ddddd.", "dhhdddd", "dhhdkdd", "iidkkii", "vviivvv", "vppplhv", ".plllp."], eye),
    Left: tile([".ddddd.", "dhhdddd", "dhhkddd", "iikkdii", "vviivvv", "vppplhv", ".plllp."], eye),
  };
  const lashRows = [".kkkkkkk..", "kkkkkkkkk.", "kk.....kkk", "........k."];
  const lashes = {
    Left: tile(lashRows, eye),
    Right: tile(lashRows.map((row) => [...row].reverse().join("")), eye),
  };
  const under = tile(["m....m", ".mmmm."], { m: rgb("d99aa6") });
  const blush = tile(["ooooo", "oxoxo"], { o: rgb("fcc6c4"), x: rgb("f3a0a8") });
  for (const [side, sign] of [["Right", -1], ["Left", 1]]) {
    const center = sign * 1.66;
    const lid = by[`${side}Eyelid`];
    lid.cubes = [decal([center - 1.06, 34.36, -3.27], 2.12, 1.62, white)];
    by[`${side}EyelidBase`].cubes = [decal([center - 0.8, 34.34, -3.32], 1.6, 1.66, irises[side])];
    by[`${side}Eyebrow`].cubes = [
      decal([center - 1.22 + sign * 0.14, 35.36, -3.37], 2.44, 0.92, lashes[side]),
    ];
    by[`ysmGlow${side}EyelidBase`].cubes = [];
    by[`ysmGlow${side}EyePublic`].cubes = [];
    by[`${side}EyeDot`].cubes = [];
    // Blinks close linearly; the native easing overshoots on flat decals.
    for (const group of [animations.animations, extra.animations])
      for (const clip of Object.values(group)) {
        const scale = clip.bones?.[lid.name]?.scale;
        if (scale && typeof scale === "object" && !Array.isArray(scale))
          for (const key of Object.values(scale)) if (!Array.isArray(key)) delete key.lerp_mode;
      }
  }
  add("NoaCheeks", "Eyes", [-1, 1].flatMap((sign) => [
    decal([sign * 2.25 - 0.5, 33.86, -3.24], 1.0, 0.36, blush),
    decal([sign * 1.66 - 0.55, 34.12, -3.25], 1.1, 0.24, under),
  ]));

  for (const bone of bones)
    if (["Mouth", "xiao", "Expression_7"].includes(bone.parent) || bone.name === "ku_ku_yan")
      delete bone.cubes;
  const lip = { m: rgb("a04a63"), r: rgb("e06f86"), t: rgb("ffb3b8") };
  const smile = add("NoaSmile", "Mouth", [
    decal([-0.55, 33.8, -3.28], 1.1, 0.3, tile(["m.....m", ".mmmmm."], lip)),
  ]);
  const open = add("NoaOpenSmile", "Mouth", [
    decal([-0.45, 33.66, -2.91], 0.9, 0.56, tile(["mmmmmm", "mrrrrm", ".mttm."], lip)),
  ]);
  for (const name of ["jump", "attacked"]) {
    const clip = animations.animations[name];
    if (!clip?.bones) continue;
    clip.bones[smile] = { scale: 0 };
    clip.bones[open] = { position: [0, 0, -0.46] };
  }
};
