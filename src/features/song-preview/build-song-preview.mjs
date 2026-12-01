// A reproducible, bounded patch for the live song page. Its source checkout is
// older than this deployed component, so a full Vite build would lose features.
// Usage: node build-song-preview.mjs <live-dist> <output-dir> <source-dir>
import assert from "node:assert/strict";
import {
  readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync,
} from "node:fs";
import { resolve, join } from "node:path";

const [liveArg, outArg, sourceArg] = process.argv.slice(2);
assert.ok(liveArg && outArg && sourceArg, "Explicit live, output and source paths required");
const live = resolve(liveArg), out = resolve(outArg), source = resolve(sourceArg);
assert.notEqual(live, out, "Build must not target the live directory");
mkdirSync(out, { recursive: true });
const read = (name) => readFileSync(join(live, name), "utf8");
const replaceOnce = (text, before, after) => {
  assert.equal(text.split(before).length, 2, `Expected one patch anchor: ${before}`);
  return text.replace(before, after);
};

const html = read("index.html");
const entryMatch = html.match(/<script\s+type="module"\s+crossorigin\s+src="\/assets\/([^"/]+)"/);
assert.ok(entryMatch, "Expected the incumbent module entry");
assert.equal(entryMatch[1], "index-rngdle-v4-ajiasu-guard-v1.js", "Live shell changed; inspect before building");
const oldSong = "SongListView-CANqTMyJ.js";
let song = read(`assets/${oldSong}`);
assert.ok(song.includes('import{c as Re,b as re,'), "Song page runtime contract changed");
song = replaceOnce(song,
  '{id:"rating",label:"Rating"}],p=$("overview")',
  '{id:"rating",label:"Rating"},{id:"preview",label:"谱面预览"}],p=$("overview")');
song = replaceOnce(song,
  '[p.value==="overview"?(i(),r("table",bt,',
  '[p.value==="preview"?(i(),ie(BreaknetSongPreview,{key:3,song:a.song},null,8,["song"])):p.value==="overview"?(i(),r("table",bt,');
song = 'import{SongPreviewTab as BreaknetSongPreview}from"./song-preview-tab-v1.js";\n' + song;
writeFileSync(join(out, "SongListView-preview-v1.js"), song);

for (const [from, to] of [
  ["song-preview-tab.mjs", "song-preview-tab-v1.js"],
  ["song-preview-register.mjs", "song-preview-register-v1.js"],
  ["song-preview-player.mjs", "song-preview-player-v1.js"],
  ["song-preview-player.css", "song-preview-player-v1.css"],
]) {
  assert.ok(existsSync(join(source, from)), `Missing implementation: ${from}`);
  copyFileSync(join(source, from), join(out, to));
}
const incumbent = read(`assets/${entryMatch[1]}`);
assert.ok(incumbent.includes('AppShell-rngdle-v2.js') && incumbent.includes('AdminDashboardView-ajiasu-guard-v1.js'), "Incumbent hooks changed");
const shellName = "index-song-preview-v1.js";
writeFileSync(join(out, shellName), incumbent + '\nimport "./song-preview-register-v1.js";\n');
writeFileSync(join(out, "index.html"), replaceOnce(html,
  `/assets/${entryMatch[1]}`, `/assets/${shellName}`));

// Actual changes are only the tab, its conditional component, and its import.
let recovered = song.replace('import{SongPreviewTab as BreaknetSongPreview}from"./song-preview-tab-v1.js";\n', "");
recovered = recovered.replace('{id:"rating",label:"Rating"},{id:"preview",label:"谱面预览"}]', '{id:"rating",label:"Rating"}]');
recovered = recovered.replace('p.value==="preview"?(i(),ie(BreaknetSongPreview,{key:3,song:a.song},null,8,["song"])):', "");
assert.equal(recovered, read(`assets/${oldSong}`), "Unrelated live song code changed");
console.log(JSON.stringify({
  status: "built", incumbent_entry: entryMatch[1], new_entry: shellName,
  song_page: "SongListView-preview-v1.js", styles: "song-preview-player-v1.css",
  shared_vue: "index-BNKpMkh4.js", unrelated_song_bytes_preserved: true,
}, null, 2));
