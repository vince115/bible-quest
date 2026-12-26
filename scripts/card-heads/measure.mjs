// Measures where the head is in every card picture and writes heads.json, which the tests hold the cards' framing against.
// Run it on a Mac after adding or replacing a picture: node scripts/card-heads/measure.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

/**
 * Read off the picture by eye against a 1% grid ([top of the head, and the face where none is found]): someone looking
 * down or hooded, a cross or a wall right behind the head, or several people. Replacing the picture asks for a new look.
 */
const BY_EYE = {
  "aaron.jpg": [0.062],
  "adam.jpg": [0.204],
  "ahasuerus.jpg": [0.08],
  "anna.jpg": [0.155],
  "apollos-v2.jpg": [0.04],
  "balaam.jpg": [0.154, [0.593, 0.661, 0.189, 0.258]],
  "bearer.jpg": [0.158],
  "belshazzar.jpg": [0.106],
  "caleb.jpg": [0.193, [0.437, 0.505, 0.219, 0.287]],
  "chiefPriests.jpg": [0.172, [0.604, 0.653, 0.213, 0.262]],
  "daniel.jpg": [0.172],
  "eli.jpg": [0.249, [0.462, 0.521, 0.28, 0.338]],
  "galileeWomen.jpg": [0.175],
  "goliath.jpg": [0.221],
  "hiramSmith.jpg": [0.034, [0.441, 0.517, 0.104, 0.18]],
  "jerichoSpy-square.jpg": [0.207, [0.4, 0.46, 0.225, 0.3]],
  "jesusCross.jpg": [0.148],
  "jesusInfant.jpg": [0.25],
  "loisEunice.jpg": [0.123],
  "lot.jpg": [0.19, [0.583, 0.65, 0.231, 0.298]],
  "mockingThief.jpg": [0.15],
  "nahum.jpg": [0.108],
  "ninevehKing.jpg": [0.179, [0.412, 0.499, 0.261, 0.349]],
  "noahFamily.jpg": [0.148],
  "pharaohDaughter.jpg": [0.143],
  "rhoda.jpg": [0.161],
  "sennacherib.jpg": [0.142],
  "simeon.jpg": [0.162],
  "terah.jpg": [0.047],
  "thief.jpg": [0.17],
  "timothy.jpg": [0.15],
};
/** No head to keep clear: a figure of light, a dove and a snake. Their composition is looked at by itself. */
const NO_HEAD = ["father.jpg", "holySpirit.jpg", "serpent-player.jpg"];

const N = 512;
const round = (v) => Math.round(v * 1000) / 1000;

/** The top of the hair, hat or crown: up from the face until the column over it looks like the background beside it. */
async function crownOf(path, [left, right, top]) {
  const data = await sharp(path).resize(N, N, { fit: "fill" }).removeAlpha().blur(1.2).raw().toBuffer();
  const mid = (left + right) / 2;
  const w = right - left;
  const mean = (y, from, to) => {
    const sum = [0, 0, 0];
    const x0 = Math.max(0, Math.round(from * N));
    const x1 = Math.min(N, Math.round(to * N));
    for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k] += data[(y * N + x) * 3 + k];
    return sum.map((v) => v / (x1 - x0));
  };
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let crown = Math.round(top * N);
  for (let y = crown - 1, same = 0; y >= 0 && same <= 5; y--) {
    const over = mean(y, mid - w * 0.35, mid + w * 0.35);
    const beside = Math.min(apart(over, mean(y, mid - w * 1.9, mid - w * 1.35)), apart(over, mean(y, mid + w * 1.35, mid + w * 1.9)));
    if (beside > 22) [crown, same] = [y, 0];
    else same++;
  }
  return crown / N;
}

const cards = [...readFileSync("components/cards/CharacterCardFace.tsx", "utf8").matchAll(/^ {2}\w+: \{ src: "\/cards\/([^"?]+)[^"]*", figure: \{ cx: ([\d.]+)(?:.*focus: \{ x: ([\d.]+))?/gm)];
const found = new Map(
  execFileSync("swift", ["scripts/card-heads/faces.swift", ...cards.map(([, file]) => `public/cards/${file}`)], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e7 })
    .trim()
    .split("\n")
    .map((line) => line.split("|"))
    .map(([file, ...faces]) => [file, faces.map((f) => f.split(" ").map(Number))]),
);

const heads = {};
const unclear = [];
for (const [, file, cx, focusX] of cards) {
  const path = `public/cards/${file}`;
  const picture = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 12);
  if (NO_HEAD.includes(file)) {
    heads[file] = { picture };
    continue;
  }
  const [crown, eyeFace] = BY_EYE[file] ?? [];
  // The card's own figure: the highest face near its centre-line.
  const near = (found.get(file) ?? []).filter(([l, r]) => Math.abs((l + r) / 2 - Number(focusX ?? cx)) < 0.12).sort((a, b) => a[2] - b[2]);
  const face = eyeFace ?? near[0];
  if (!face) {
    unclear.push(file);
    continue;
  }
  heads[file] = { picture, face, crown: crown ?? round(await crownOf(path, face)), ...(crown && { byEye: true }) };
}
writeFileSync("scripts/card-heads/heads.json", `{\n${Object.keys(heads).sort().map((f) => `  ${JSON.stringify(f)}: ${JSON.stringify(heads[f])}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(heads).length} pictures measured`);
if (unclear.length) {
  console.error(`No face found; add these to BY_EYE: ${unclear.join(", ")}`);
  process.exitCode = 1;
}
