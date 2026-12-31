// Noa's wheel expressions; see wheel-faces.cjs.
const { rgb } = require("./cube-kit.cjs");

module.exports = {
  prefix: "NoaExpression",
  labels: {
    face_beaming: "Beaming",
    face_wink: "Wink",
    face_teary: "Teary",
    face_overtime: "Overtime",
  },
  colors: {
    k: rgb("2b2148"), w: rgb("fffafd"), s: rgb("e3d9f0"), h: rgb("ffffff"),
    d: rgb("33286f"), i: rgb("5a4fb0"), v: rgb("8a7bd8"), p: rgb("e79ccb"), l: rgb("ffc9dc"),
    m: rgb("a04a63"), c: rgb("e06f86"), o: rgb("f7b0b4"), t: rgb("8fd3f2"), u: rgb("d99aa6"),
    g: rgb("a897b8"),
  },
  eyes: {
    open: [
      "..kkkkkk.",
      ".kkkkkkkk",
      "kkwdhhdwk",
      "k.wdhkdw.",
      "..wiikiw.",
      "..wvpphw.",
      "...plll..",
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
    teary: [
      "...kkkkk.",
      ".kkkkkkkk",
      "kkwhhddwk",
      "k.whhdhw.",
      "..wihhiw.",
      ".twvhpvwt",
      ".tttlllt.",
    ],
    tired: [
      ".........",
      ".........",
      ".kkkkkkkk",
      "kkkkkkkkk",
      "k.wiikiw.",
      "..svppvs.",
      "...uuuu..",
    ],
  },
  mouths: {
    grin: ["mmmmmmm", ".mcccm.", "..mmm.."],
    smile: ["m.....m", ".mm.mm.", "..mmm.."],
    wobble: [".......", ".mm.mm.", "m..m..m"],
    flat: [".......", ".mmmmm.", "......."],
  },
  // Left eye, mouth, blush, and the right eye when it differs.
  faces: {
    face_beaming: ["happy", "grin", true],
    face_wink: ["open", "smile", true, "happy"],
    face_teary: ["teary", "wobble", true],
    face_overtime: ["tired", "flat", false],
  },
};
