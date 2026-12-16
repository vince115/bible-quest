// Makes the light copies of the pictures that the game shows small: public/img/<folder>/<name>-<size>.webp.
// The originals in public/ are only read, never changed. `pnpm images` runs by itself before `pnpm dev` and
// `pnpm build`; pictures that have not changed since the last run are skipped. `pnpm images --force` redoes them all.
// public/img is git-ignored: it can always be made again from the originals.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const OUT = join(PUBLIC, "img");
const MANIFEST = join(OUT, "manifest.json");

const THUMB = { suffix: "-thumb", width: 400, quality: 72 }; // the card gallery and the collection
const STANDARD = { suffix: "-standard", width: 640, quality: 80 }; // cards in battle
/** Which pictures get which copies. Keep the names in step with game/images.ts. */
const SETS = [
  { dir: "cards", match: /\.jpg$/, sizes: [THUMB, STANDARD] },
  { dir: "cards/scripture", match: /\.jpg$/, sizes: [THUMB, STANDARD] },
  { dir: "backs", match: /\.jpg$/, sizes: [{ ...THUMB, quality: 70 }, STANDARD] },
  // Card frames are cut into nine by pixels, so they keep their size and only change format (the other frames are
  // palette PNGs that WebP would make bigger).
  { dir: "cards", match: /^(frame-gr|scripture-gilt-frame)\.png$/, sizes: [{ suffix: "", quality: 88 }] },
  { dir: "icons/energy", match: /\.png$/, sizes: [{ suffix: "", width: 160, quality: 88 }] },
  { dir: "icons", match: /^shield\.png$/, sizes: [{ suffix: "", width: 128, quality: 88 }] },
  { dir: "packs", match: /\.jpg$/, sizes: [{ suffix: "-standard", width: 480, quality: 78 }] },
  { dir: "stages", match: /\.jpg$/, sizes: [{ suffix: "-standard", width: 768, quality: 75 }] },
  { dir: "backgrounds", match: /\.jpg$/, sizes: [{ suffix: "-standard", width: 960, quality: 50 }] },
];

const force = process.argv.includes("--force");
const before = force ? {} : JSON.parse(await readFile(MANIFEST, "utf8").catch(() => "{}"));
const after = {};
const jobs = [];
for (const { dir, match, sizes } of SETS) {
  for (const name of (await readdir(join(PUBLIC, dir))).filter((n) => match.test(n))) {
    for (const size of sizes) jobs.push({ source: `${dir}/${name}`, target: `${dir}/${name.replace(/\.\w+$/, "")}${size.suffix}.webp`, size });
  }
}

const exists = new Set((await readdir(OUT, { recursive: true }).catch(() => [])).map((p) => p.replaceAll("\\", "/")));
let made = 0;
async function run({ source, target, size }) {
  const original = await readFile(join(PUBLIC, source));
  const stamp = createHash("sha1").update(original).update(JSON.stringify(size)).digest("hex");
  after[target] = stamp;
  if (before[target] === stamp && exists.has(target)) return;
  const picture = sharp(original);
  if (size.width) picture.resize({ width: size.width, withoutEnlargement: true });
  await mkdir(dirname(join(OUT, target)), { recursive: true });
  await writeFile(join(OUT, target), await picture.webp({ quality: size.quality, effort: 5, smartSubsample: true }).toBuffer());
  made++;
}
const queue = [...jobs];
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await run(job);
}));
// A copy whose original is gone goes too.
for (const old of exists) if (old.endsWith(".webp") && !(old in after)) await rm(join(OUT, old));
await mkdir(OUT, { recursive: true });
await writeFile(MANIFEST, JSON.stringify(Object.fromEntries(Object.entries(after).sort()), null, 1));
console.log(`images: ${made} made, ${jobs.length - made} unchanged`);
