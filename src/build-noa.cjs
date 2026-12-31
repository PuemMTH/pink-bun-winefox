require("./build-matured.cjs")({
  folder: "saotome_noa",
  zip: "saotome-noa.zip",
  name: "Saotome Noa",
  tips: "Office Wear · Pink and Navy Bob",
  changes: "the face, hair, outfit, limbs, accessory visibility, expressions, and supporting animation adjustments",
  rights: "Character design follows Saotome Noa from Noa-senpai wa Tomodachi (のあ先輩はともだち。) by Enma Akiyama (あきやまえんま).",
  dress(input) {
    const kit = require("./cube-kit.cjs")(input);
    require("./noa-head.cjs")(input, kit);
    require("./noa-outfit.cjs")(input, kit);
    require("./wheel-faces.cjs")(input, require("./noa-faces.cjs"));
    require("./idle.cjs").noaIdle(input.geo, input.animations);
  },
});
