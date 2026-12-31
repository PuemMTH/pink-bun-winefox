// Wheel expressions for the Matured rig. Each decal rests inside the head; its
// clip moves only that decal forward and hides the native eyes and mouth.
// Eyes are drawn for the viewer's left; the other side is mirrored.
const [W, H] = [27, 13];

module.exports = function addWheelFaces(
  { geo, atlas, width, extra, manifest },
  { prefix, labels, colors, eyes, mouths, faces },
) {
  const bones = geo["minecraft:geometry"][0].bones;
  const head = bones.find(({ name }) => name === "Head");
  for (const [index, [id, [eye, mouth, blush, otherEye = eye]]] of Object.entries(faces).entries()) {
    const [u, v] = [162 + index * (W + 2), 1520];
    const dot = (x, y, symbol) => {
      if (colors[symbol]) atlas.set([...colors[symbol], 255], ((v + y) * width + u + x) * 4);
    };
    for (const [y, row] of eyes[eye].entries())
      for (const [x, symbol] of [...row].entries()) dot(x + 1, y, symbol);
    for (const [y, row] of eyes[otherEye].entries())
      for (const [x, symbol] of [...row].entries()) dot(W - 2 - x, y, symbol);
    for (const [y, row] of mouths[mouth].entries())
      for (const [x, symbol] of [...row].entries()) dot(x + 10, y + 9, symbol);
    if (blush)
      for (const x of [6, 7, 8]) {
        dot(x, 8, "o");
        dot(W - 1 - x, 8, "o");
      }
    const name = `${prefix}${index}`;
    bones.push({
      name,
      parent: head.name,
      pivot: head.pivot.slice(),
      cubes: [
        {
          origin: [-2.97, 33.62, -2.9],
          size: [5.94, 2.86, 0.02],
          uv: { north: { uv: [u, v], uv_size: [W, H] } },
        },
      ],
    });
    extra.animations[id] = {
      loop: true,
      animation_length: 1,
      bones: {
        Eyes: { scale: 0 },
        Mouth: { scale: 0 },
        [name]: { position: [0, 0, -0.48] },
      },
    };
  }
  manifest.properties.extra_animation["#faces"] = "Expressions";
  manifest.properties.extra_animation_classify = [{ id: "faces", extra_animation: labels }];
};
