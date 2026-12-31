// Fill in the poses a model lacks from Yes Steve Model's own default set (CC 0),
// so every character has the same actions: held items, ladders, carrying, Slash
// Blade, ParCool, Iron's Spells, SWEM, instruments and heavy weapons. Existing
// clips always win; nothing the characters already do is replaced.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { sample, animationContext } = require("../viewer/animation.mjs");

const vendor = path.resolve(__dirname, "../vendor");
const load = (file) => JSON.parse(fs.readFileSync(path.join(vendor, file), "utf8"));
const files = load("ysm-default/ysm.json").files.player.animation;
// Background layers, section markers, the boat's own water clip, first-person
// arms and the wheel belong to one model rather than to every character.
const skipped = /^(pre_)?parallel\d|^[—-]|^(empty|water|gui)$/;

const library = {};
for (const [key, file] of Object.entries(files)) {
  if (["fp_arm", "extra"].includes(key)) continue;
  for (const [name, clip] of Object.entries(load(`ysm-default/${file}`).animations))
    if (!skipped.test(name) && Object.keys(clip.bones ?? {}).length) library[name] ??= { key, file, clip };
}
// Poses only one of the two Wine Fox bases has.
library["swing:axe"] = { ...library["swing:sword"] };
const biplane = "vehicle$man_of_many_planes:scarlet_biplane";
{
  const file = "animations/main.animation.json";
  library[biplane] = { key: "main", file, clip: load(`winefox-jk/${file}`).animations[biplane] };
}
// These reuse a pose the model already has.
const aliases = {
  "vehicle$minecraft:horse": "ride",
  "vehicle$minecraft:player": "carryon:princess",
};

const round = (n) => Math.round(n * 1000) / 1000;

// 24 steps a second, plus the clip's own body and leg keys so none is missed.
function clipTimes(clip) {
  const length = Number(clip.animation_length) || 0;
  const times = new Set(Array.from({ length: Math.ceil(length * 24) }, (_, i) => round(i / 24)));
  for (const bone of ["Root", "MAllBody", "MAllbody", "AllBody", "MUpBody", "UpBody", "DownBody", "LeftLeg", "RightLeg", "LeftLowerLeg", "RightLowerLeg"])
    for (const channel of Object.values(clip.bones[bone] ?? {}))
      if (channel && typeof channel === "object" && !Array.isArray(channel))
        for (const key of Object.keys(channel)) if (Number(key) <= length) times.add(Number(key));
  return [...times.add(length)].sort((a, b) => a - b);
}

// Read both thighs through a clip. Returns null when the clip never moves them.
function thighs(clip) {
  const legs = ["LeftLeg", "RightLeg"].map((bone) => clip.bones[bone]?.rotation);
  if (!legs.some((track) => track !== undefined)) return null;
  // An expression has no keys of its own, so step through it as well.
  const moving = /[{]|anim_time/.test(JSON.stringify(legs));
  return (moving ? clipTimes(clip) : [0]).map((time) => {
    // Positive when the thigh swings forward.
    const [left, right] = legs.map((track) => -sample(track, time, animationContext(time))[0]);
    return { time, low: Math.min(left, right), high: Math.max(left, right) };
  });
}

// Turn per-frame values into a track, dropping frames a straight line covers.
function track(frames, valueAt) {
  const keys = frames.map(({ time, ...lift }) => [time, valueAt(lift).map(round)]);
  if (keys.every(([, v]) => v.every((n, i) => n === keys[0][1][i]))) return keys[0][1];
  const kept = [keys[0]];
  for (let from = 0, to = 2; to <= keys.length; to++) {
    const straight = to < keys.length && keys.slice(from + 1, to).every(([t, v]) => {
      const part = (t - keys[from][0]) / (keys[to][0] - keys[from][0]);
      return v.every((n, i) => Math.abs(keys[from][1][i] + (keys[to][1][i] - keys[from][1][i]) * part - n) < 0.15);
    });
    if (straight) continue;
    kept.push(keys[to - 1]);
    from = to - 1;
  }
  return Object.fromEntries(kept.map(([t, v]) => [t.toFixed(4), v]));
}

const curve = (points) => (x) => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points.at(-1)[1];
};

// The school skirt is one rigid assembly. These points are its hand-fitted sit,
// ride and crouch, read as "how far both thighs are raised" → skirt pitch.
const pitch = curve([[-60, 14], [-25, 0], [20, 0], [62.5, -40], [99, -47]]);
function pleatedSkirt(clip) {
  const frames = thighs(clip);
  if (!frames) return;
  const tilt = ({ low, high }) => pitch(low) - 0.3 * Math.max(0, high - Math.max(low, 25));
  const seat = (lift) => Math.min(1, Math.max(0, -tilt(lift) / 40));
  if (frames.every((lift) => tilt(lift) === 0)) return;
  clip.bones.cloth = {
    rotation: track(frames, (lift) => [tilt(lift), 0, 0]),
    position: track(frames, (lift) => [0, -0.7 * seat(lift), -0.45 * seat(lift)]),
    scale: track(frames, (lift) => [1, 1 - 0.15 * seat(lift), 1]),
  };
}

// The white shirt's hem already follows the thighs; only its yoke needs the
// tuck that the crouch and seat use.
function shirtYoke(clip) {
  const frames = thighs(clip);
  if (!frames || frames.every(({ low }) => low <= 45)) return;
  const seat = ({ low }) => Math.min(1, Math.max(0, (low - 45) / 17.5));
  clip.bones.WhiteShirtYoke = {
    scale: track(frames, (lift) => [1, 1, 1 - 0.22 * seat(lift)]),
    position: track(frames, (lift) => [0, 0, -0.2 * seat(lift)]),
  };
}

// The dress is tied to the torso, so a bow would swing it off the legs. Undo the
// torso's lean while following the hips' heading; sitting tips it 25 degrees forward.
function hangDress(clip, seatAt) {
  const lean = clip.bones.UpBody?.rotation;
  // Playing or gliding changes these angles in the game, so negate them there.
  const negate = (value) => Array.isArray(value)
    ? value.map((n, axis) => (axis === 1 ? 0 : typeof n === "string" ? `-(${n})` : -n))
    : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === "object" ? negate(v) : v]));
  let rotation;
  if (/ctrl\./.test(JSON.stringify(lean ?? 0))) rotation = negate(lean);
  else {
    const down = clip.bones.DownBody?.rotation;
    const frames = clipTimes(clip).map((time) => {
      const context = animationContext(time);
      const torso = sample(lean, time, context);
      const heading = down ? sample(down, time, context)[1] : torso[1];
      const tip = 25 * seatAt(time, context);
      const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const up = axes.map((axis) => turn(axis, torso, [0, 0, 0]));
      const hang = axes.map((axis) => turn(axis, [tip, heading, 0], [0, 0, 0]));
      // Column c, row r of the inverse torso turn times the wanted one.
      const m = (r, c) => up[r].reduce((sum, n, i) => sum + n * hang[c][i], 0);
      const angles = [-Math.atan2(m(2, 1), m(2, 2)), Math.asin(Math.max(-1, Math.min(1, -m(2, 0)))), -Math.atan2(m(1, 0), m(0, 0))];
      return { time, angles: angles.map((n) => (n * 180) / Math.PI + 0) };
    });
    if (frames.every(({ angles }) => angles.every((n) => Math.abs(n) < 3))) return;
    rotation = track(frames, ({ angles }) => angles);
  }
  clip.bones.clothe = { ...clip.bones.clothe, rotation };
}

function invTurn([x, y, z], rotation, pivot) {
  let v = [x - pivot[0], y - pivot[1], z - pivot[2]];
  for (const axis of [2, 1, 0]) {
    const a = -((axis === 1 ? rotation[axis] : -rotation[axis]) * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (axis === 0) v = [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
    if (axis === 1) v = [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
    if (axis === 2) v = [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
  }
  return v.map((n, i) => n + pivot[i]);
}

// The long dress has a hand-made seated shape and four hinged skirt curtains.
// Blend into the seated shape when both thighs are raised together, then swing
// each curtain outward just enough to clear every thigh and shin vertex in 3D.
function longDress(seated, bones, isDress) {
  const panels = Object.entries(seated.bones).filter(([bone]) => bone !== "clothe" && isDress(bone));
  assert(panels.length > 5, "The seated pose lost its dress panels");
  const panelFull = new Map(panels.map(([bone, channels]) => [
    bone,
    Object.fromEntries(Object.entries(channels).map(([kind, value]) => {
      const rest = kind === "scale" ? 1 : 0;
      return [kind, sample(value, 0, {}, [rest, rest, rest])];
    })),
  ]));
  const within = (bone, group) => {
    for (let q = bones.get(bone); q; q = bones.get(q.parent)) if (q.name === group) return true;
    return false;
  };
  const legPoints = [];
  for (const name of ["LeftLeg", "LeftLowerLeg", "RightLeg", "RightLowerLeg"]) {
    for (const { origin, size } of bones.get(name)?.cubes ?? []) {
      for (let ix = 0; ix <= 2; ix++)
        for (let iy = 0; iy <= 4; iy++)
          for (let iz = 0; iz <= 2; iz++) {
            if (ix === 1 && iz === 1) continue;
            legPoints.push([name, [origin[0] + (size[0] * ix) / 2, origin[1] + (size[1] * iy) / 4, origin[2] + (size[2] * iz) / 2]]);
          }
    }
  }
  const curtains = [
    { name: "FrontClothe", axis: 0, sign: -1, max: 85, project: ([x, y, z], p) => [x, p[1] - y, p[2] - z], side: ([, , z]) => z < 0.5 },
    { name: "BackClothe",  axis: 0, sign:  1, max: 60, project: ([x, y, z], p) => [x, p[1] - y, z - p[2]], side: ([, , z]) => z > 0.5 },
    { name: "LeftClothe",  axis: 2, sign: -1, max: 62, project: ([x, y, z], p) => [z, p[1] - y, x - p[0]], side: ([x]) => x > 0.5 },
    { name: "RightClothe", axis: 2, sign:  1, max: 62, project: ([x, y, z], p) => [z, p[1] - y, p[0] - x], side: ([x]) => x < -0.5 },
  ].map((c) => ({
    ...c,
    pivot: bones.get(c.name).pivot,
    cubes: [...bones.values()].filter((b) => within(b.name, c.name) && b.cubes?.length).flatMap((b) =>
      b.cubes.map((cube) => ({
        bone: b.name,
        corners: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          let pt = [
            cube.origin[0] + (i & 1 ? cube.size[0] : 0),
            cube.origin[1] + (i & 2 ? cube.size[1] : 0),
            cube.origin[2] + (i & 4 ? cube.size[2] : 0),
          ];
          if (cube.rotation) pt = turn(pt, cube.rotation, cube.pivot ?? b.pivot);
          return pt;
        }),
      })),
    ),
  }));
  // Measure each curtain's rest boxes once (in clothe-local space, ignoring the
  // top waistband edges at/above the pivot where atan2 wraps into -110 deg).
  const restBoxes = new Map(curtains.map((c) => [c.name, c.cubes.map(({ bone, corners }) => {
    let alongMin = Infinity, alongMax = -Infinity, rMin = Infinity, rMax = -Infinity, alphaMin = Infinity;
    for (const corner of corners) {
      let p = corner;
      for (let b = bones.get(bone); b && b.name !== "clothe"; b = bones.get(b.parent)) {
        if (b.rotation) p = turn(p, b.rotation, b.pivot);
      }
      const [along, down, out] = c.project(p, c.pivot);
      const r = Math.hypot(down, out);
      alongMin = Math.min(alongMin, along);
      alongMax = Math.max(alongMax, along);
      rMin = Math.min(rMin, r);
      rMax = Math.max(rMax, r);
      if (down > 2.0) alphaMin = Math.min(alphaMin, (Math.atan2(out, down) * 180) / Math.PI);
    }
    return { alongMin, alongMax, rMin, rMax, alphaMin: Number.isFinite(alphaMin) ? Math.max(0, alphaMin) : 8 };
  })]));
  const upChain = [];
  for (let b = bones.get("clothe"); b && b.name !== "AllBody"; b = bones.get(b.parent)) upChain.push(b);
  upChain.reverse();

  return (clip) => {
    const legTracks = ["LeftLeg", "RightLeg"].map((bone) => clip.bones[bone]?.rotation);
    const legInfoAt = (time, context) => {
      if (!legTracks.some((t) => t !== undefined)) return { seat: 0, leftOut: 0, rightOut: 0 };
      const [l, r] = legTracks.map((t) => sample(t, time, context));
      const low = Math.min(-l[0], -r[0]);
      const splay = Math.max(Math.abs(l[1]), Math.abs(r[1]), Math.abs(l[2]), Math.abs(r[2]));
      const narrow = Math.min(1, Math.max(0, (50 - splay) / 14));
      const seat = Math.min(1, Math.max(0, (low - 20) / 42.5)) * narrow;
      // When seated with legs slightly apart (moto, pig), turn the horizontal side panels outward.
      const leftOut = Math.max(0, -l[1] - 8) * seat;
      const rightOut = Math.max(0, r[1] - 8) * seat;
      return { seat, leftOut, rightOut };
    };
    const seatAt = (time, context) => legInfoAt(time, context).seat;
    hangDress(clip, seatAt);
    if (!legTracks.some((t) => t !== undefined) && !clip.bones.DownBody) return;
    const moving = /[{]|anim_time/.test(JSON.stringify(
      ["UpBody", "DownBody", "LeftLeg", "RightLeg", "LeftLowerLeg", "RightLowerLeg"].map((b) => clip.bones[b]),
    ));
    const times = moving ? clipTimes(clip) : [0];
    const frames = times.map((time) => {
      const context = animationContext(time);
      const { seat: s, leftOut, rightOut } = legInfoAt(time, context);
      // Transform leg surface points up to AllBody, then down into clothe-local space.
      const clotheLegPts = legPoints.map(([name, pt]) => {
        let p = pt;
        for (let b = bones.get(name); b && b.name !== "AllBody"; b = bones.get(b.parent)) {
          const ch = clip.bones[b.name] ?? {};
          const sc = sample(ch.scale, time, context, [1, 1, 1]);
          const scale = Array.isArray(sc) ? sc : [sc, sc, sc];
          const rot = sample(ch.rotation, time, context).map((n, i) => n + (b.rotation?.[i] ?? 0));
          const pos = sample(ch.position, time, context);
          p = p.map((n, i) => b.pivot[i] + (n - b.pivot[i]) * scale[i]);
          p = turn(p, rot, b.pivot);
          p = [p[0] + pos[0], p[1] + pos[1], p[2] + pos[2]];
        }
        for (const b of upChain) {
          const ch = clip.bones[b.name] ?? {};
          const sc = sample(ch.scale, time, context, [1, 1, 1]);
          const scale = Array.isArray(sc) ? sc : [sc, sc, sc];
          const rot = sample(ch.rotation, time, context).map((n, i) => n + (b.rotation?.[i] ?? 0));
          const pos = sample(ch.position, time, context);
          p = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]];
          p = invTurn(p, rot, b.pivot);
          p = p.map((n, i) => b.pivot[i] + (n - b.pivot[i]) / scale[i]);
        }
        return p;
      });
      // For each hanging curtain, find the smallest outward swing that clears
      // every leg vertex within the curtain's span; fade out as chair-seat takes over.
      const flare = {};
      for (const c of curtains) {
        const boxes = restBoxes.get(c.name);
        let delta = 0;
        if (s < 0.99) {
          for (const pt of clotheLegPts) {
            if (!c.side(pt)) continue;
            const [along, down, out] = c.project(pt, c.pivot);
            const r = Math.hypot(down, out);
            if (r < 4.5 || (down < 1.5 && r < 6.5)) continue;
            const alpha = (Math.atan2(out, down) * 180) / Math.PI;
            if (alpha < 0) continue;
            for (const box of boxes) {
              if (along < box.alongMin - 0.35 || along > box.alongMax + 0.35) continue;
              if (r < Math.max(4.0, box.rMin - 0.3) || r > box.rMax + 0.3) continue;
              const need = alpha + 4 - box.alphaMin;
              if (need > delta) delta = need;
            }
          }
        }
        flare[c.name] = Math.min(c.max, delta) * (1 - s);
      }
      return { time, seat: s, leftOut, rightOut, flare };
    });
    if (frames.every(({ seat, leftOut, rightOut, flare }) =>
      seat === 0 && leftOut === 0 && rightOut === 0 && Object.values(flare).every((d) => d < 0.5),
    )) return;
    const panelNames = new Set(panels.map(([bone]) => bone));
    for (const c of curtains) panelNames.add(c.name);
    for (const bone of panelNames) {
      const full = panelFull.get(bone) ?? {};
      const curtain = curtains.find((c) => c.name === bone);
      const kinds = new Set(Object.keys(full));
      if (curtain && frames.some(({ flare }) => flare[bone] >= 0.5)) kinds.add("rotation");
      const pose = {};
      for (const kind of kinds) {
        const rest = kind === "scale" ? 1 : 0;
        const target = full[kind] ?? [rest, rest, rest];
        const hasSeat = Boolean(full[kind]) && frames.some(({ seat }) => seat > 0);
        const hasFlare = Boolean(curtain && kind === "rotation" && frames.some(({ flare }) => flare[bone] >= 0.5));
        const hasSplay = kind === "rotation" && (
          (bone === "LeftClothe" && frames.some(({ leftOut }) => leftOut >= 0.5)) ||
          (bone === "RightClothe" && frames.some(({ rightOut }) => rightOut >= 0.5))
        );
        const isFrontHem = kind === "rotation" && /^(FL2|FM2|FR2)$/.test(bone);
        const hasHemDrape = isFrontHem && frames.some(({ flare }) => flare.FrontClothe > 45);
        if (!hasSeat && !hasFlare && !hasSplay && !hasHemDrape) continue;
        pose[kind] = track(frames, ({ seat, leftOut, rightOut, flare }) =>
          target.map((n, axis) => {
            let v = rest + (n - rest) * seat;
            if (hasFlare && axis === curtain.axis) v += curtain.sign * flare[bone];
            if (hasSplay && axis === 1) v += bone === "LeftClothe" ? leftOut : -rightOut;
            if (hasHemDrape && axis === 0) v += Math.max(0, flare.FrontClothe - 45) * 0.55;
            return v;
          }),
        );
      }
      if (Object.keys(pose).length) clip.bones[bone] = { ...clip.bones[bone], ...pose };
    }
  };
}

// The default model stands on longer legs, so its crouches and seats would push
// these characters into the floor. Compare where both bodies touch down.
function turn([x, y, z], rotation, pivot) {
  let v = [x - pivot[0], y - pivot[1], z - pivot[2]];
  rotation.forEach((degrees, axis) => {
    const a = ((axis === 1 ? degrees : -degrees) * Math.PI) / 180, [c, s] = [Math.cos(a), Math.sin(a)];
    if (axis === 0) v = [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
    if (axis === 1) v = [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
    if (axis === 2) v = [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
  });
  return v.map((n, i) => n + pivot[i]);
}
function lowestPoint(bones) {
  const box = ([x, y, z], [w, h, d]) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + (i & 1 ? w : 0), y + (i & 2 ? h : 0), z + (i & 4 ? d : 0)]);
  const parts = ["Left", "Right"]
    .flatMap((side) => [`${side}Leg`, `${side}LowerLeg`, `${side}Foot`, `${side}ForeArm`])
    .map((name) => [name, bones.get(name).cubes.flatMap(({ origin, size }) => box(origin, size))]);
  // The trunk and head without clothes and hair.
  parts.push(["Head", bones.get("Head").cubes.flatMap(({ origin, size }) => box(origin, size))]);
  parts.push(["UpBody", box([-4, bones.get("LeftLeg").pivot[1] - 1, -2], [8, 11, 4])]);
  return (clip, time) => {
    const context = animationContext(time);
    let low = Infinity;
    for (const [name, corners] of parts) {
      let points = corners;
      for (let bone = bones.get(name); bone; bone = bones.get(bone.parent)) {
        const { rotation, position } = clip.bones[bone.name] ?? {};
        const angle = sample(rotation, time, context), [x, y, z] = sample(position, time, context);
        points = points.map((v) => turn(v, angle, bone.pivot)).map((v) => [v[0] + x, v[1] + y, v[2] + z]);
      }
      low = Math.min(low, ...points.map(([, y]) => y));
    }
    return low;
  };
}
// The rigs turn the whole body around different heights. Shift the position so
// rolls and dives go around the same point as in the original.
function matchPivot(clip, name, pivot, original) {
  const { rotation, position } = clip.bones[name] ?? {};
  const offset = pivot.map((n, i) => n - original[i]);
  if (rotation === undefined || offset.every((n) => n === 0)) return;
  assert(!/[a-z]\w*\./.test(JSON.stringify(position ?? 0)), `${name} moves by an expression`);
  const frames = clipTimes(clip).map((time) => {
    const context = animationContext(time);
    const turned = turn(offset, sample(rotation, time, context), [0, 0, 0]);
    return { time, shift: turned.map((n, axis) => n - offset[axis]), base: sample(position, time, context) };
  });
  if (frames.every(({ shift }) => shift.every((n) => Math.abs(n) < 0.05))) return;
  clip.bones[name] = { ...clip.bones[name], position: track(frames, ({ shift, base }) => base.map((n, i) => n + shift[i])) };
}
const byName = (geo) => new Map(geo["minecraft:geometry"][0].bones.map((bone) => [bone.name, bone]));
const defaultBones = byName(load("ysm-default/models/main.json"));
const lowestDefault = lowestPoint(defaultBones);

function standOnFloor(name, clip, source, lowest) {
  if (!clip.bones.LeftLeg || !clip.bones.RightLeg) return;
  const root = clip.bones.Root?.position;
  const frames = clipTimes(clip).map((time) => {
    const [own, original] = [lowest(clip, time), lowestDefault(source, time)];
    // A saddle holds the hips, and a fallen body has to come to rest; anything
    // else only needs lifting out of the floor.
    const lift = name === "death" ? original - own
      : Math.max(0, /^swem:/.test(name) ? original - own : Math.min(original - own, -own));
    return { time, lift, base: sample(root, time, animationContext(time)) };
  });
  if (Math.max(...frames.map(({ lift }) => Math.abs(lift))) < 0.4) return;
  clip.bones.Root = {
    ...clip.bones.Root,
    position: track(frames, ({ lift, base: [x, y, z] }) => [x, y + lift, z]),
  };
}

// `player` is the manifest entry and gains any new files; `read` returns the
// model's current clips for one of its files. Returns the files that changed.
module.exports = function fillClips({ player, geo, read }) {
  const bones = byName(geo);
  const lowest = lowestPoint(bones);
  const own = Object.fromEntries(
    Object.entries(player.animation).map(([key, file]) => [key, structuredClone(read(file))]),
  );
  const clips = Object.assign({}, ...Object.values(own).map(({ animations }) => animations));
  const within = (bone, group) => {
    for (let q = bones.get(bone); q; q = bones.get(q.parent)) if (q.name === group) return true;
    return false;
  };
  const follow = bones.get("CustomSkirtLining")?.cubes?.length ? pleatedSkirt
    : bones.has("WhiteShirtYoke") ? shirtYoke
      : bones.get("FM2")?.cubes?.length ? longDress(clips.chair, bones, (bone) => within(bone, "clothe"))
        : null;
  const spelling = new Map([...bones.keys()].map((name) => [name.toLowerCase(), name]));

  const changed = new Set();
  const place = (key, file, name, clip) => {
    if (!own[key]) {
      own[key] = { format_version: "1.8.0", animations: {} };
      player.animation[key] = file;
    }
    own[key].animations[name] = clip;
    changed.add(key);
  };
  const added = [];
  for (const [name, { key, file, clip: source }] of Object.entries(library)) {
    if (clips[name]) continue;
    const clip = structuredClone(source);
    clip.bones = {};
    for (const [bone, channels] of Object.entries(source.bones)) {
      // The rigs differ in a capital letter; other absent bones are the
      // default model's own hair, skirt and props.
      const target = bones.has(bone) ? bone : spelling.get(bone.toLowerCase());
      if (target) clip.bones[target] = structuredClone(channels);
    }
    for (const bone of ["AllBody", "MAllBody"]) {
      const target = bones.has(bone) ? bone : spelling.get(bone.toLowerCase());
      if (name !== biplane) matchPivot(clip, target, bones.get(target).pivot, defaultBones.get(bone).pivot);
    }
    // Satou's resting mouth waits inside the head until a clip brings it forward.
    if (bones.get("weixiao")?.cubes?.length && clip.bones.LeftLeg && clip.bones.RightLeg)
      clip.bones.weixiao ??= { position: [0, 0, -1] };
    standOnFloor(name, clip, source, lowest);
    follow?.(clip);
    place(key, file, name, clip);
    added.push(name);
  }
  const all = Object.assign({}, ...Object.values(own).map(({ animations }) => animations));
  for (const [name, from] of Object.entries(aliases)) {
    if (all[name]) continue;
    assert(all[from], `No ${from} pose to reuse for ${name}`);
    place("main", player.animation.main, name, {
      ...structuredClone(all[from]),
      bones: Object.fromEntries(Object.entries(structuredClone(all[from].bones)).filter(([bone]) => bones.has(bone))),
    });
    added.push(name);
  }
  return {
    added,
    files: Object.fromEntries([...changed].map((key) => [player.animation[key], own[key]])),
  };
};
// For the checks: how low each original pose reaches, and how low a model's does.
module.exports.lowestPoint = lowestPoint;
module.exports.lowestOriginal = (name, time) =>
  library[name]?.clip.bones.LeftLeg ? lowestDefault(library[name].clip, time) : null;
module.exports.names = [...Object.keys(library), ...Object.keys(aliases)];
const jkAuthors = load("winefox-jk/ysm.json").metadata.authors;
module.exports.BIPLANE_CREDIT =
  `The biplane seat comes from Wine Fox JK (CC BY-NC-SA 4.0) by ${jkAuthors.map(({ name }) => name).join(", ")}.`;
module.exports.CREDIT =
  "Poses the base model lacks come from the default model of Yes Steve Model, released by its authors under CC 0.";
