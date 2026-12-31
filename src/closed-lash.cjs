// The inherited blinks drop the lash line 1.5 units, which suits Wine Fox's
// taller eyes but lands on or under the bottom edge of these. Stop every closed
// eye at the depth the sleeping pose uses, about a third of the way up the eye.
const fs = require("node:fs");
const path = require("node:path");

const DEPTH = -1;

function raise(value) {
  if (Array.isArray(value)) {
    if (typeof value[1] === "number") value[1] = Math.max(DEPTH, value[1]);
  } else if (value && typeof value === "object") Object.values(value).forEach(raise);
}

// Edit the finished animation files of one model folder.
function closedLash(folder) {
  const { animation } = JSON.parse(fs.readFileSync(path.join(folder, "ysm.json"), "utf8")).files.player;
  for (const file of Object.values(animation)) {
    const target = path.join(folder, file);
    const data = JSON.parse(fs.readFileSync(target, "utf8"));
    const before = JSON.stringify(data);
    for (const { bones = {} } of Object.values(data.animations ?? {}))
      for (const bone of ["LeftEyebrow", "RightEyebrow"]) raise(bones[bone]?.position);
    if (JSON.stringify(data) !== before) fs.writeFileSync(target, JSON.stringify(data, null, 2) + "\n");
  }
}

module.exports = { closedLash, DEPTH };
