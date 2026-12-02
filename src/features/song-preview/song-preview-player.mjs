const PLAYER_BASE = "/miaview/7f5af934946419d82bcc";
const ASSET_BASE = "https://cdn.breakdx.net/maimai";
const DIFFICULTIES = {
  2: "BASIC",
  3: "ADVANCED",
  4: "EXPERT",
  5: "MASTER",
  6: "Re:MASTER",
};

export function songPreviewResources(id) {
  const input = String(id ?? "").trim();
  if (!/^\d{1,6}$/.test(input)) throw new Error("歌曲 ID 无效");
  const number = Number(input);
  const chartId = String(number).padStart(6, "0");
  const audioId = String(number % 10000);
  return {
    chartId,
    audioId,
    chartUrl: `${ASSET_BASE}/maidata/${chartId}.txt?v=r2-cors1`,
    audioUrl: `${ASSET_BASE}/mp3/${audioId}.mp3?v=r2-cors1`,
    coverUrl: `${ASSET_BASE}/jacket/UI_Jacket_${audioId.padStart(6, "0")}.png?v=r2-cors1`,
  };
}

export function decodePreviewMaidata(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("gb18030", { fatal: true }).decode(bytes);
  }
}

export function availablePreviewSlots(text) {
  const headers = [...text.matchAll(/^[\t ]*&([A-Za-z0-9_]+)[\t ]*=/gm)];
  const content = new Map();
  for (let index = 0; index < headers.length; index += 1) {
    const header = headers[index];
    const slot = /^inote_([2-6])$/.exec(header[1]);
    if (!slot) continue;
    const start = header.index + header[0].length;
    const end = headers[index + 1]?.index ?? text.length;
    content.set(Number(slot[1]), text.slice(start, end).trim());
  }
  return [...content].filter(([, value]) => value).map(([slot]) => slot).sort();
}

function pageTheme(document) {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "dark" || explicit === "light") return explicit;
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

async function fetchPreviewCover(fetchResource, url, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 12000);
  try {
    if (signal.aborted) controller.abort();
    const response = await fetchResource(url, { signal: controller.signal, credentials: "omit" });
    return response.ok ? await response.blob() : null;
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

/**
 * Mount one lazy, non-autoplaying preview. The third argument is a dependency
 * seam for CPU lifecycle tests; website callers only pass container and song.
 */
export function mountSongPreview(container, song, dependencies = {}) {
  const document = container.ownerDocument;
  const window = document.defaultView;
  const fetchResource = dependencies.fetch ?? ((...args) => window.fetch(...args));
  const loadSdk = dependencies.loadSdk ?? (() => import(`${PLAYER_BASE}/sdk/index.mjs`));
  const Observer = dependencies.MutationObserver ?? window.MutationObserver;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const root = element("section", "song-preview");
  root.setAttribute("aria-label", "谱面预览");
  const toolbar = element("div", "song-preview__toolbar");
  const difficulties = element("div", "song-preview__difficulties");
  difficulties.setAttribute("role", "group");
  difficulties.setAttribute("aria-label", "预览难度");
  const audioNotice = element("span", "song-preview__audio-note", "音频暂未上传 · 静音预览");
  audioNotice.hidden = true;
  const coverNotice = element("span", "song-preview__cover-note", "曲绘暂不可用");
  coverNotice.hidden = true;
  const notices = element("div", "song-preview__notices");
  notices.append(audioNotice, coverNotice);
  toolbar.append(difficulties, notices);
  const feedback = element("div", "song-preview__feedback");
  const status = element("span", "song-preview__status", "正在读取谱面…");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const retry = element("button", "song-preview__retry", "重试");
  retry.type = "button";
  retry.hidden = true;
  feedback.append(status, retry);
  const progress = element("progress", "song-preview__progress");
  progress.max = 1;
  progress.hidden = true;
  progress.setAttribute("aria-label", "播放器加载进度");
  const stage = element("div", "song-preview__stage");
  stage.hidden = true;
  const credit = element("div", "song-preview__credit");
  const sourceLink = element("a", "", "MiaView / MiaCode");
  sourceLink.href = "https://github.com/Team-MiaCode/MiaView_Web";
  sourceLink.target = "_blank";
  sourceLink.rel = "noopener noreferrer";
  const licenseLink = element("a", "", "许可说明");
  licenseLink.href = `${PLAYER_BASE}/renderer/LICENSE_SCOPE.md`;
  licenseLink.target = "_blank";
  licenseLink.rel = "noopener noreferrer";
  credit.append(sourceLink, licenseLink);
  root.append(toolbar, feedback, progress, stage, credit);
  container.replaceChildren(root);

  let destroyed = false;
  let revision = 0;
  let abort;
  let player;
  let selected = null;
  let busy = true;
  let prepared = null;
  let rendererTheme;
  let sdkPromise;
  let loadingCoverPlayer;
  const buttons = new Map();

  const current = (token) => !destroyed && revision === token;
  function updateButtons() {
    for (const [slot, button] of buttons) {
      button.disabled = busy || !player;
      button.setAttribute("aria-pressed", String(slot === selected));
    }
  }
  function setBusy(value) {
    busy = value;
    root.setAttribute("aria-busy", String(value));
    updateButtons();
  }
  function setStatus(text, error = false) {
    status.textContent = text;
    feedback.hidden = !text && retry.hidden;
    root.setAttribute("data-state", error ? "error" : busy ? "loading" : "ready");
  }
  function disposePlayer() {
    const previous = player;
    player = null;
    if (previous) {
      void previous.pause().catch(() => {});
      previous.destroy();
    }
    stage.replaceChildren();
    stage.hidden = true;
  }
  function fail(message) {
    disposePlayer();
    retry.hidden = false;
    progress.hidden = true;
    setBusy(false);
    setStatus(message, true);
  }
  function renderDifficulties(slots) {
    difficulties.replaceChildren();
    buttons.clear();
    for (const slot of slots) {
      const label = song.level?.[slot - 2];
      const button = element("button", "song-preview__difficulty",
        `${DIFFICULTIES[slot]}${label != null && label !== "" ? ` ${label}` : ""}`);
      button.type = "button";
      button.setAttribute("data-slot", String(slot));
      const constant = song.ds?.[slot - 2];
      button.title = constant != null ? `${DIFFICULTIES[slot]} · 定数 ${constant}` : DIFFICULTIES[slot];
      button.addEventListener("click", () => { void chooseDifficulty(slot); });
      difficulties.append(button);
      buttons.set(slot, button);
    }
    updateButtons();
  }

  async function chooseDifficulty(slot) {
    if (destroyed || busy || !player || selected === slot || !buttons.has(slot)) return;
    const token = revision;
    const activePlayer = player;
    setBusy(true);
    progress.hidden = false;
    progress.removeAttribute("value");
    setStatus("正在切换难度…");
    try {
      await activePlayer.selectDifficulty(slot);
      if (!current(token) || activePlayer !== player) return;
      selected = slot;
      progress.hidden = true;
      setBusy(false);
      setStatus("");
    } catch {
      if (current(token) && activePlayer === player) fail("难度加载失败，请重试");
    }
  }

  async function initialize(reusePrepared = false) {
    const token = ++revision;
    abort?.abort();
    abort = new AbortController();
    const signal = abort.signal;
    disposePlayer();
    retry.hidden = true;
    progress.hidden = true;
    setBusy(true);
    setStatus("正在读取谱面…");
    try {
      if (!reusePrepared || !prepared) {
        const resources = songPreviewResources(song.id);
        const response = await fetchResource(resources.chartUrl, { signal, credentials: "omit" });
        if (!current(token)) return;
        if (response.status === 404) {
          setBusy(false);
          setStatus("暂无谱面");
          return;
        }
        if (!response.ok) throw new Error("谱面暂时无法读取，请重试");
        const text = decodePreviewMaidata(await response.arrayBuffer());
        if (!current(token)) return;
        const slots = availablePreviewSlots(text);
        if (!slots.length) {
          setBusy(false);
          setStatus("暂无可预览的难度");
          return;
        }
        setStatus("正在检查音频…");
        const audioResponse = await fetchResource(resources.audioUrl, {
          method: "HEAD", signal, credentials: "omit",
        });
        if (!current(token)) return;
        if (!audioResponse.ok && audioResponse.status !== 404) {
          throw new Error("音频暂时无法访问，请重试");
        }
        // Cover art is optional decoration: fetch it once and pass a Blob to
        // the native background API. A missing jacket must not break playback.
        setStatus("正在读取曲绘…");
        const cover = await fetchPreviewCover(fetchResource, resources.coverUrl, signal);
        if (!current(token)) return;
        prepared = { text, slots, audio: audioResponse.ok ? resources.audioUrl : null, cover };
      }
      if (!current(token)) return;
      selected = prepared.slots.includes(selected) ? selected
        : prepared.slots.includes(5) ? 5 : prepared.slots.at(-1);
      renderDifficulties(prepared.slots);
      audioNotice.hidden = Boolean(prepared.audio);
      coverNotice.hidden = Boolean(prepared.cover);
      setStatus("正在加载播放器…");
      progress.hidden = false;
      progress.removeAttribute("value");
      sdkPromise ??= loadSdk().catch((error) => { sdkPromise = null; throw error; });
      const sdk = await sdkPromise;
      if (!current(token)) return;
      rendererTheme = pageTheme(document);
      stage.hidden = false;
      const activePlayer = sdk.createPreview(stage, {
        rendererUrl: `${PLAYER_BASE}/renderer/breaknet-v2.html`,
        resolution: { width: 1280, height: 720 },
        maxFps: 60,
        theme: rendererTheme,
        diagnostics: false,
      });
      player = activePlayer;
      activePlayer.on("progress", ({ progress: amount }) => {
        if (!current(token) || activePlayer !== player) return;
        const value = Number(amount);
        if (Number.isFinite(value)) progress.value = Math.min(1, Math.max(0, value));
        setStatus("正在加载谱面与音频…");
      });
      activePlayer.on("error", ({ message } = {}) => {
        if (current(token) && activePlayer === player) {
          // The optional cover has one exact recoverable decode error.
          // Other parser/audio/runtime errors keep the normal retry path.
          if (loadingCoverPlayer === activePlayer && message === "背景图片无法解码") return;
          fail("播放器加载失败，请重试");
        }
      });
      await activePlayer.ready;
      if (!current(token) || activePlayer !== player) return;
      const input = { maidata: prepared.text, difficulty: selected };
      if (prepared.audio) input.audio = prepared.audio;
      if (prepared.cover) input.cover = prepared.cover;
      if (prepared.cover) loadingCoverPlayer = activePlayer;
      try {
        await activePlayer.load(input);
      } catch (error) {
        if (!current(token) || activePlayer !== player) return;
        if (!input.cover || error?.message !== "背景图片无法解码") throw error;
        prepared.cover = null;
        coverNotice.hidden = false;
        delete input.cover;
        loadingCoverPlayer = null;
        await activePlayer.load(input);
      } finally {
        if (loadingCoverPlayer === activePlayer) loadingCoverPlayer = null;
      }
      if (!current(token) || activePlayer !== player) return;
      await activePlayer.setSettings({
        noteSkin: song.type === "SD" ? "SD" : "DX",
        outerBrightness: 0.38,
        innerBrightness: 0.16,
      });
      if (!current(token) || activePlayer !== player) return;
      progress.hidden = true;
      setBusy(false);
      setStatus("");
    } catch (error) {
      if (!current(token) || signal.aborted) return;
      const text = error instanceof Error ? error.message : "";
      fail(text === "歌曲 ID 无效" || text.endsWith("请重试")
        ? text : "谱面预览加载失败，请重试");
    }
  }

  retry.addEventListener("click", () => { if (!busy) void initialize(); });
  const observer = Observer ? new Observer(() => {
    if (!destroyed && player && pageTheme(document) !== rendererTheme) void initialize(true);
  }) : null;
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  const pauseWhenHidden = () => {
    if (document.hidden && player) void player.pause().catch(() => {});
  };
  document.addEventListener("visibilitychange", pauseWhenHidden);
  void initialize();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      revision += 1;
      abort?.abort();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      disposePlayer();
      prepared = null;
      root.remove();
    },
  };
}
