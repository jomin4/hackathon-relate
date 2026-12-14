// Cuts the recording made by record.mjs into the files the README uses.
//   node scripts/demo/cut.mjs
// Needs ffmpeg on the PATH. Reads docs/media/raw, writes docs/media.
import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const raw = join(root, "docs", "media", "raw");
const out = join(root, "docs", "media");
const video = join(raw, "demo.webm");
const marks = Object.fromEntries(JSON.parse(readFileSync(join(raw, "scenes.json"), "utf8")).map((mark) => [mark.id, mark.at]));

function ffmpeg(args) {
  const result = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || "ffmpeg failed");
}
const size = (file) => `${(statSync(file).size / 1_048_576).toFixed(1)} MB`;

// The whole demo as H.264, which every browser and GitHub's player accept.
const mp4 = join(out, "demo.mp4");
ffmpeg(["-i", video, "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4]);
console.log(`demo.mp4 ${size(mp4)}`);

/** One GIF: a time range of the video, optionally cropped, scaled, with its own palette. */
function gif(name, from, to, { crop = null, width = 760, fps = 10, colors = 128 } = {}) {
  const chain = [`fps=${fps}`, crop ? `crop=${crop}` : null, `scale=${width}:-1:flags=lanczos`].filter(Boolean).join(",");
  const file = join(out, `${name}.gif`);
  ffmpeg([
    "-ss", String(from), "-to", String(to), "-i", video,
    "-filter_complex", `${chain},split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
    file,
  ]);
  console.log(`${name}.gif ${size(file)}  (${(to - from).toFixed(1)}s)`);
}

// The brain alone, turning: the README's opening picture.
gif("hero", marks.hero + 0.6, marks.brain - 0.2, { crop: "700:620:290:70", width: 560, fps: 10 });
// A question, graded by rubric, then answered in full.
gif("quiz", marks.quiz + 1.5, marks.fuse - 0.3, { width: 760, fps: 8 });
// One more joint recall fuses two concepts.
gif("fuse", marks.fuse + 0.3, marks.context - 0.3, { width: 760, fps: 8 });
// The hub: hover, search "rag", open a brain.
gif("hub", marks["hub-gallery"] + 10.5, marks.end - 1.5, { width: 720, fps: 7, colors: 96 });

// Stills, as recorded.
for (const [from, to] of [
  ["brain-clean", "brain"],
  ["record-clean", "new-domain"],
  ["focus-clean", "focus"],
  ["quiz", "quiz-captioned"],
  ["fuse", "fuse-captioned"],
  ["context", "context-captioned"],
  ["hub-clean", "hub"],
  ["hub-search-clean", "hub-search"],
  ["hub-brain-clean", "hub-brain"],
]) {
  copyFileSync(join(raw, `${from}.png`), join(out, `${to}.png`));
}
console.log("stills copied");
