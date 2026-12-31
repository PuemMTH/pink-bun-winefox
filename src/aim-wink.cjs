// Close the left eye while aiming: the gun is in the right hand, so the right
// eye does the sighting and keeps the inherited blink. The lid folds away and
// the lash line drops into its place, exactly as in the inherited blink.
const clips = ["rifle", "pistol", "rpg"].flatMap((gun) => [`tac:aim:${gun}`, `tac:aim:fire:${gun}`]);
const tracks = {
  LeftEyelid: { scale: [1, 0, 1] },
  LeftEyebrow: { position: [0, -1, 0] },
};

function aimWink({ animations }) {
  for (const clip of clips) Object.assign(animations[clip].bones, structuredClone(tracks));
}

module.exports = { aimWink, clips, tracks };
