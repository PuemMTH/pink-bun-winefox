// Aunt's wheel expressions; see wheel-faces.cjs.
const labels = {
  face_gentle: "Gentle Smile",
  face_vacant: "Vacant Stare",
  face_closed: "Eyes Closed",
  face_grin: "Beaming Grin",
};
const colors = {
  k: [53, 42, 72], w: [247, 244, 250], s: [211, 216, 233],
  r: [57, 93, 149], b: [86, 151, 199], l: [139, 200, 222],
  p: [33, 48, 83], h: [245, 255, 255],
  m: [108, 64, 80], c: [214, 118, 138], o: [250, 200, 200],
  d: [92, 108, 146], e: [122, 140, 172],
};
const eyes = {
  soft: [
    ".........",
    "..kkkkk..",
    ".kkkkkkk.",
    "kkrhprrkk",
    "k.wrpprw.",
    "..wrblrw.",
    "...sbbs..",
  ],
  vacant: [
    ".........",
    ".........",
    ".kkkkkkk.",
    "kkkkkkkkk",
    ".wdeeedw.",
    ".wdeeedw.",
    "..sdddsk.",
  ],
  shut: [
    ".........",
    ".........",
    ".........",
    "k.......k",
    ".kk...kk.",
    "..kkkkk..",
    ".........",
  ],
  happy: [
    ".........",
    "..kkkkk..",
    ".kk...kk.",
    "kk.....kk",
    "k.......k",
    ".........",
    ".........",
  ],
};
const mouths = {
  smile: ["m.....m", ".mm.mm.", "..mmm.."],
  flat: [".......", "..mmm..", "......."],
  grin: ["mmmmmmm", ".mcccm.", "..mmm.."],
};
const faces = {
  face_gentle: ["soft", "smile", true],
  face_vacant: ["vacant", "flat", false],
  face_closed: ["shut", "smile", false],
  face_grin: ["happy", "grin", true],
};

module.exports = { prefix: "AuntExpression", labels, colors, eyes, mouths, faces };
