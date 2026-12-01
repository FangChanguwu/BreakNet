// Imported by the incumbent shell after its router is created. Keep the rest
// of that shell (admin, rngdle, sidebar and account hooks) unchanged.
import { a9 as router } from "./index-BNKpMkh4.js";

const styles = new Map();
function stylesheet(url) {
  if (styles.has(url)) return styles.get(url);
  const pending = new Promise((resolve, reject) => {
    const existing = [...document.querySelectorAll('link[rel="stylesheet"]')]
      .find((link) => link.href === new URL(url, location.href).href);
    if (existing) {
      resolve();
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    link.onload = resolve;
    link.onerror = () => {
      link.remove();
      styles.delete(url);
      reject(new Error("乐曲查询样式加载失败，请刷新重试"));
    };
    document.head.appendChild(link);
  });
  styles.set(url, pending);
  return pending;
}

const route = router.getRoutes().find((item) => item.name === "maimai-songs");
if (!route?.components) throw new Error("BreakNet song route not found");
route.components.default = async () => {
  const [, , page] = await Promise.all([
    stylesheet("/assets/SongListView-CnAF9nqU.css"),
    stylesheet("/assets/song-preview-player-v2.css"),
    import("./SongListView-preview-v2.js"),
  ]);
  return page;
};
