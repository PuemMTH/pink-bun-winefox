const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const png = require("../scripts/png.cjs");
const repackTexture = require("./repack.cjs");

const root = path.resolve(__dirname, "..");
const source = path.join(root, "vendor", "winefox-matured");

// Keep the rig and its attachment bones while removing the old costume props.
const accessories = new Set([
  "FOX", "Ear", "MTail", "Mask", "bow11", "UmbrellaArm",
  "JiuHu", "bow", "magicbook", "swordroot", "chair2", "heart", "ysmGlowZZZ",
]);

// Build one character on the Matured Wine Fox rig. `dress` receives the parsed
// model and edits it in place; everything around it is shared.
module.exports = function buildMatured({ folder, zip, name, tips, changes, rights, dress }) {
  const output = path.join(root, "dist", folder);
  const read = (file) => JSON.parse(fs.readFileSync(path.join(source, file), "utf8"));
  const write = (file, data) =>
    fs.writeFileSync(path.join(output, file), JSON.stringify(data, null, 2) + "\n");

  const manifest = read("ysm.json");
  const player = manifest.files.player;
  const geo = read(player.model.main);
  const arm = read(player.model.arm);
  const animations = read(player.animation.main);
  const extra = read(player.animation.extra);
  const guns = read(player.animation.tac);
  require("./aim-wink.cjs").aimWink(guns);
  const texture = player.texture[0].uv;
  const { pixels: atlas, width, height } = png.read(path.join(source, texture));
  const geometry = geo["minecraft:geometry"][0];

  const byName = new Map(geometry.bones.map((bone) => [bone.name, bone]));
  for (const bone of geometry.bones)
    for (let group = bone; group; group = byName.get(group.parent)) {
      if (!accessories.has(group.name)) continue;
      delete bone.cubes;
      break;
    }

  delete animations.animations.pre_parallel0.bones.MAllbody;
  delete animations.animations.parallel4;
  delete extra.animations.extra0;
  delete manifest.properties.extra_animation_buttons;
  manifest.properties.preview_animation = "idle";
  manifest.properties.extra_animation = {
    extra1: "Wave",
    extra2: "Clap",
    extra3: "Get Down",
    extra4: "Dance",
    extra5: "Smile",
    extra6: "Hand Gesture",
    extra7: "Duet Dance",
  };

  const { authors, license } = manifest.metadata;
  manifest.metadata = { name, tips, license };
  geometry.description.identifier = `geometry.${folder}`;
  arm["minecraft:geometry"][0].description.identifier = `geometry.${folder}_arm`;
  dress({ geo, arm, atlas, width, height, animations, extra, manifest });
  // The photo poses are the same presets Satou's wheel offers.
  const { makePhotoAnimations, photoPoseLabels } = require("../viewer/photo-poses.mjs");
  Object.assign(extra.animations, makePhotoAnimations(animations.animations, geometry.bones.map(({ name }) => name)));
  manifest.properties.extra_animation["#photos"] = "Photo Poses";
  manifest.properties.extra_animation_classify.push({ id: "photos", extra_animation: photoPoseLabels });
  const { glide, creative } = require("./aunt-flight.cjs")(animations.animations.elytra_fly);
  animations.animations.elytra_fly = glide;
  animations.animations.fly = creative;
  const boneNames = new Set(geometry.bones.map((bone) => bone.name));
  for (const pose of [glide, creative])
    for (const bone of Object.keys(pose.bones)) {
      // The shared flight poses also swing Aunt's own braid.
      if (bone.startsWith("Aunt") && !boneNames.has(bone)) delete pose.bones[bone];
      else assert(boneNames.has(bone), `Flight pose uses missing bone: ${bone}`);
    }

  for (const file of [geo, arm])
    for (const { description, bones } of file["minecraft:geometry"]) {
      assert.equal(description.texture_width, width);
      assert.equal(description.texture_height, height);
      const names = new Set(bones.map((bone) => bone.name));
      assert.equal(names.size, bones.length, "Duplicate bone names");
      for (const { name, parent, cubes = [] } of bones) {
        if (parent) assert(names.has(parent), `Missing parent of ${name}`);
        for (const cube of cubes) {
          assert(cube.origin.every(Number.isFinite) && cube.size.every(Number.isFinite), name);
          for (const { uv, uv_size } of Object.values(cube.uv ?? {})) {
            if (!uv || !uv_size) continue;
            for (const [axis, limit] of [width, height].entries()) {
              const end = uv[axis] + uv_size[axis];
              assert(
                Math.min(uv[axis], end) >= 0 && Math.max(uv[axis], end) <= limit,
                `UV outside texture: ${name}`,
              );
            }
          }
        }
      }
    }

  const current = {
    [player.animation.main]: animations,
    [player.animation.extra]: extra,
    [player.animation.tac]: guns,
  };
  const fillClips = require("./fill-clips.cjs");
  Object.assign(current, fillClips({ player, geo, read: (file) => current[file] ?? read(file) }).files);

  // Drop bones that hold nothing, move nothing and are not attachment points.
  const animated = new Set(
    Object.values(player.animation).flatMap((file) =>
      Object.values((current[file] ?? read(file)).animations ?? {}).flatMap((clip) => Object.keys(clip.bones ?? {}))),
  );
  const used = new Set();
  for (const bone of geometry.bones)
    if (bone.cubes?.length || animated.has(bone.name) || /locator/i.test(bone.name) || bone.locators)
      for (let q = bone; q && !used.has(q.name); q = byName.get(q.parent)) used.add(q.name);
  geometry.bones = geometry.bones.filter((bone) => used.has(bone.name));

  const packed = repackTexture([geo, arm], atlas, width, height);
  fs.rmSync(output, { recursive: true, force: true });
  fs.cpSync(source, output, {
    recursive: true,
    filter: (file) => !["avatar", "lang"].includes(path.relative(source, file)),
  });
  write("ysm.json", manifest);
  write(player.model.main, geo);
  write(player.model.arm, arm);
  for (const [file, clips] of Object.entries(current)) write(file, clips);
  require("./closed-lash.cjs").closedLash(output);
  png.write(path.join(output, texture), packed.size, packed.size, packed.pixels);
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(output, "LICENSE"));
  fs.writeFileSync(
    path.join(output, "ATTRIBUTION.md"),
    `# ${name} — attribution\n\n` +
      "This fan model adapts **Matured Wine Fox (大酒狐), variant `13_matured`**, bundled with [Yes Steve Model](https://modrinth.com/mod/yes-steve-model).\n\n" +
      authors.map(({ name, role, contact }) => `- ${name} (${role}) · ${Object.values(contact).join(" · ")}`).join("\n") +
      "\n\nThe base and adaptation use [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). See LICENSE. The original source metadata is preserved in the development repository.\n\n" +
      `${fillClips.CREDIT} ${fillClips.BIPLANE_CREDIT}\n\nChanges include ${changes}. The left eye closes while aiming a gun, and closed eyes sit higher. ${rights} Character rights remain with their respective owners.\n`,
  );
  console.log(`Built ${name}: ${output}`);
  if (process.argv.includes("--pack"))
    require("../scripts/pack.cjs")(output, path.join(root, "downloads", zip));
};
