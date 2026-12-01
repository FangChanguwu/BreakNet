// v2 upgrades only the accepted preview module, never the rest of the live app.
// node build-song-preview-v2.mjs <live-dist> <new-output-dir> <source-dir>
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";

const [liveArg, outArg, sourceArg] = process.argv.slice(2);
assert.ok(liveArg && outArg && sourceArg, "Explicit paths required");
const live = resolve(liveArg), out = resolve(outArg), source = resolve(sourceArg);
assert.notEqual(live, out, "Do not build into production");
assert.ok(!existsSync(out), "Use a new output directory");
mkdirSync(out, { recursive: true });
const read = (base, name) => readFileSync(join(base, name), "utf8");
const replaceOnce = (text, before, after) => {
  assert.equal(text.split(before).length, 2, `Changed patch anchor: ${before}`);
  return text.replace(before, after);
};
const save = (name, text) => writeFileSync(join(out, name), text);
const html = read(live, "index.html");
assert.ok(html.includes('src="/assets/index-song-preview-v1.js"'), "Inspect changed live entry first");
const oldSong = read(live, "assets/SongListView-preview-v1.js");
save("SongListView-preview-v2.js", replaceOnce(oldSong,
  './song-preview-tab-v1.js', './song-preview-tab-v2.js'));
const oldEntry = read(live, "assets/index-song-preview-v1.js");
save("index-song-preview-v2.js", replaceOnce(oldEntry,
  './song-preview-register-v1.js', './song-preview-register-v2.js'));
save("index.html", replaceOnce(html,
  '/assets/index-song-preview-v1.js', '/assets/index-song-preview-v2.js'));
for (const [from, to] of [
  ["song-preview-tab.mjs", "song-preview-tab-v2.js"],
  ["song-preview-register.mjs", "song-preview-register-v2.js"],
  ["song-preview-player.mjs", "song-preview-player-v2.js"],
  ["song-preview-player.css", "song-preview-player-v2.css"],
  ["breaknet-skin-v2.css", "breaknet-skin-v2.css"],
]) save(to, read(source, from));

const originalRenderer = read(live, "miaview/7f5af934946419d82bcc/renderer/index.html");
save("breaknet-v2.html", replaceOnce(originalRenderer,
  '<link rel="stylesheet" href="player.css" />',
  '<link rel="stylesheet" href="player.css" />\n    <link rel="stylesheet" href="breaknet-skin-v2.css" />'));
assert.equal(read(out, "SongListView-preview-v2.js").replace('./song-preview-tab-v2.js', './song-preview-tab-v1.js'), oldSong);
assert.equal(read(out, "index-song-preview-v2.js").replace('./song-preview-register-v2.js', './song-preview-register-v1.js'), oldEntry);
console.log(JSON.stringify({ status: "built", version: "v2", changes: ["preview skin", "native cover input"],
  incumbent_song_logic_preserved: true, incumbent_shell_logic_preserved: true,
  unchanged_sdk_wasm: "miaview-web-2-c5f3211af09d" }, null, 2));
