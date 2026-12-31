require("./build-matured.cjs")({
  folder: "satou_aunt",
  zip: "satou-aunt.zip",
  name: "Satou's Aunt",
  tips: "Pink Dress · Lavender Braid",
  changes: "the face, hair, dress, limbs, accessory visibility, and supporting animation adjustments",
  rights: "Character design follows the supplied Happy Sugar Life references.",
  dress(input) {
    require("./aunt-head.cjs")(input);
    require("./aunt-outfit.cjs")(input);
    require("./wheel-faces.cjs")(input, require("./aunt-faces.cjs"));
    require("./idle.cjs").auntIdle(input.geo, input.animations);
  },
});
