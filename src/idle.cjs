// Character-specific standing loops. Apply after the photo poses are generated,
// because those start from the inherited idle pose.
const assert = require("node:assert/strict");

const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
const round = (n) => Math.round(n * 100) / 100;

// Turn [time, value[]] holds into eased numeric keyframes.
function track(holds, format = (value) => value) {
  const keys = {};
  for (const [i, [time, value]] of holds.entries()) {
    keys[time.toFixed(4)] = format(value);
    const next = holds[i + 1];
    if (!next || value.every((n, axis) => n === next[1][axis])) continue;
    for (let step = 1; step < 8; step++) {
      const t = step / 8;
      keys[(time + (next[0] - time) * t).toFixed(4)] = format(
        value.map((n, axis) => round(n + (next[1][axis] - n) * ease(t))),
      );
    }
  }
  return keys;
}

function assertBones(geo, clip) {
  const names = new Set(geo["minecraft:geometry"][0].bones.map(({ name }) => name));
  for (const name of Object.keys(clip.bones))
    assert(names.has(name), `Idle animation uses missing bone: ${name}`);
}

// Satou stands with her hands folded and tilts her head, politely attentive.
// The inherited hungry pose and straight item-holding arms keep priority.
function satouIdle(geo, animations) {
  const idle = animations.animations.idle;
  const hungry = (yes, no) => `ysm.food_level<=6?(${yes}):(${no})`;
  const free = (hungryAngle, angle) =>
    hungry(hungryAngle, `(ysm.has_mainhand||ysm.has_offhand)?0:(${angle})`);
  const breath = "math.sin(q.anim_time*120)";
  idle.animation_length = 12;
  Object.assign(idle.bones, {
    UpBody: { rotation: [`${breath}*0.8`, 0, 0] },
    UpperBody: {
      rotation: ["1+math.sin(q.anim_time*120-90)*1.4", 0, "math.sin(q.anim_time*30)*0.8"],
    },
    LeftArm: { rotation: [free(-25, `-20+${breath}*0.8`), free(0, 42), free(-20, -9)] },
    RightArm: { rotation: [free(0, `-20+${breath}*0.8`), free(0, -42), free(0, 9)] },
    LeftForeArm: { rotation: [free(-27.5, -40), free(55, 0), free(75, 0)] },
    RightForeArm: { rotation: [free(0, -40), 0, 0] },
    LeftLeg: { rotation: [0, -3, 0] },
    RightLeg: { rotation: [0, 3, 0] },
    LeftFoot: { rotation: [0, 0, 0] },
    RightFoot: { rotation: [0, 0, 0] },
    Head: {
      rotation: track(
        [
          [0, [2, 0, 0]],
          [2.5, [2, 0, 0]],
          [3.7, [3, -5, 10]],
          [6.8, [3, -5, 10]],
          [7.8, [2, 0, 0]],
          [9, [2, 0, 0]],
          [9.8, [1, 4, -4]],
          [11, [1, 4, -4]],
          [12, [2, 0, 0]],
        ],
        ([x, y, z]) => [hungry(25, x), hungry(0, y), hungry(0, z)],
      ),
    },
  });
  assertBones(geo, idle);
}

// Her aunt leans on one leg, holds an arm and drifts off with heavy eyelids.
function auntIdle(geo, animations) {
  const old = animations.animations.idle.bones;
  const lids = track([
    [0, [1, 0.74, 1]],
    [3.6, [1, 0.74, 1]],
    [3.75, [1, 0, 1]],
    [3.95, [1, 0, 1]],
    [4.15, [1, 0.74, 1]],
    [8.5, [1, 0.74, 1]],
    [9.6, [1, 0.45, 1]],
    [11.4, [1, 0.45, 1]],
    [11.6, [1, 0, 1]],
    [11.8, [1, 0, 1]],
    [12.1, [1, 0.74, 1]],
    [16, [1, 0.74, 1]],
  ]);
  // The lash is a separate decal. Lower it with the top edge of the eyelid.
  const lashes = Object.fromEntries(
    Object.entries(lids).map(([time, [, open]]) => [time, [0, round((open - 1) * 1.05), 0]]),
  );
  const free = (angle) => `(ysm.has_mainhand||ysm.has_offhand)?0:(${angle})`;
  const breath = "math.sin(q.anim_time*90)";
  const idle = {
    loop: true,
    animation_length: 16,
    bones: {
      UpBody: { rotation: [`${breath}*0.7`, 0, "1.5+math.sin(q.anim_time*22.5)*1.5"] },
      UpperBody: { rotation: [`2+${breath}*1.1`, 0, "-3.5+math.sin(q.anim_time*22.5-40)*1.2"] },
      AllHead: {
        rotation: track([
          [0, [3, 0, -6]],
          [4, [3, 0, -6]],
          [7.5, [6, 14, -9]],
          [12, [7, 14, -9]],
          [13.5, [3, 0, -6]],
          [16, [3, 0, -6]],
        ]),
      },
      LeftArm: { rotation: [free(`-22+${breath}*0.8`), free(48), free(-6)] },
      LeftForeArm: { rotation: [free(-62), 0, 0] },
      RightArm: { rotation: [free(`-4+${breath}*0.8`), 0, free(3)] },
      RightForeArm: { rotation: [free(-10), 0, 0] },
      LeftLeg: { rotation: [0, 0, -1.5] },
      RightLeg: { rotation: [-5, -4, 2] },
      RightLowerLeg: { rotation: [9, 0, 0] },
      RightFoot: { rotation: [-3, 0, 0] },
      LeftEyelid: { scale: lids },
      RightEyelid: { scale: lids },
      LeftEyebrow: { position: lashes },
      RightEyebrow: { position: lashes },
    },
  };
  idle.bones.AuntBraidTip = old.AuntBraidTip;
  // The inherited rates only met again after 151 seconds. Every rate here is a
  // multiple of 360/16 degrees per second, so the hair and skirt loop cleanly.
  idle.bones.bone34 = {
    rotation: [
      "math.sin(q.anim_time*517.5-387)*3.1",
      "math.sin(q.anim_time*360-270)*5.5",
      "math.sin(q.anim_time*382.5-288)*3.1",
    ],
  };
  idle.bones.clothe = {
    scale: ["1+math.sin(q.anim_time*90)*0.03", 1, "1+math.sin(q.anim_time*67.5)*0.02"],
  };
  animations.animations.idle = idle;
  assertBones(geo, idle);
}

// Noa stands with one hand on her hip and sways cheerfully. Late in the loop
// the overtime catches up with her: she nods off, then perks up again.
function noaIdle(geo, animations) {
  const lids = track([
    [0, [1, 1, 1]],
    [2.6, [1, 1, 1]],
    [2.7, [1, 0, 1]],
    [2.8, [1, 0, 1]],
    [2.95, [1, 1, 1]],
    [6.4, [1, 1, 1]],
    [7.6, [1, 0.5, 1]],
    [8.6, [1, 0.1, 1]],
    [9.3, [1, 0.1, 1]],
    [9.45, [1, 1, 1]],
    [12, [1, 1, 1]],
  ]);
  const lashes = Object.fromEntries(
    Object.entries(lids).map(([time, [, open]]) => [time, [0, round((open - 1) * 1.05), 0]]),
  );
  const free = (angle) => `(ysm.has_mainhand||ysm.has_offhand)?0:(${angle})`;
  const breath = "math.sin(q.anim_time*120)";
  const sway = "math.sin(q.anim_time*60)";
  const idle = {
    loop: true,
    animation_length: 12,
    bones: {
      UpBody: { rotation: [`${breath}*0.6`, 0, `${sway}*1.2`] },
      UpperBody: { rotation: [`-1+${breath}`, 0, `-1.5-${sway}*1.4`] },
      AllHead: {
        rotation: track([
          [0, [-2, 0, 5]],
          [3, [-2, 8, 5]],
          [6.4, [-1, 0, 4]],
          [8.6, [15, 0, -2]],
          [9.3, [17, 0, -3]],
          [9.6, [-5, 0, 3]],
          [10.4, [-2, 0, 5]],
          [12, [-2, 0, 5]],
        ]),
      },
      NoaNape: { rotation: [`${breath}*1.2`, 0, `${sway}*1.5`] },
      bone34: { rotation: [`math.sin(q.anim_time*180)*4`, 0, `math.sin(q.anim_time*120-40)*5`] },
      LeftArm: { rotation: [free("14"), free("0"), free(`-27+${breath}`)] },
      LeftForeArm: { rotation: [free("-18"), 0, free("62")] },
      RightArm: { rotation: [free(`-5+${breath}*1.5`), 0, free("4")] },
      RightForeArm: { rotation: [free("-14"), 0, 0] },
      LeftLeg: { rotation: [0, -3, 0] },
      RightLeg: { rotation: [-3, 4, 0] },
      RightLowerLeg: { rotation: [4, 0, 0] },
      RightFoot: { rotation: [-2, 0, 0] },
      LeftEyelid: { scale: lids },
      RightEyelid: { scale: lids },
      LeftEyebrow: { position: lashes },
      RightEyebrow: { position: lashes },
    },
  };
  animations.animations.idle = idle;
  assertBones(geo, idle);
}

module.exports = { satouIdle, auntIdle, noaIdle };
