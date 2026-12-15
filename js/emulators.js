/**
 * Emulator backends. Each function takes a container element and options,
 * mounts the emulator, and returns a cleanup function.
 */

const scriptCache = new Map();

function loadScript(src) {
  if (scriptCache.has(src)) return scriptCache.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
  scriptCache.set(src, p);
  return p;
}

function loadCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  document.head.appendChild(l);
}

/* ------------------------------------------------------------------ */
/* EmulatorJS                                                         */
/* ------------------------------------------------------------------ */

/**
 * @param {HTMLElement} container
 * @param {{ core: string, romUrl: string, pathtodata?: string, gameName?: string,
 *           pixelated?: boolean, onCanvas?: Function }} opts
 */
export async function launchEmulatorJS(container, opts) {
  const {
    core,
    romUrl,
    pathtodata = "https://cdn.emulatorjs.org/stable/data/",
    gameName = "game",
    pixelated = true,
    onCanvas,
  } = opts;

  container.innerHTML = "";

  const playerId = "ejs-" + crypto.randomUUID();
  const target = document.createElement("div");
  target.id = playerId;
  target.style.cssText = "width:100%;height:100%;";
  container.appendChild(target);

  // EmulatorJS reads globals at loader.js execution time.
  window.EJS_player = "#" + playerId;
  window.EJS_core = core;
  window.EJS_gameUrl = romUrl;
  window.EJS_pathtodata = pathtodata;
  window.EJS_gameName = gameName;
  window.EJS_startOnLoaded = true;
  window.EJS_fullscreenOnLoaded = false;
  window.EJS_backgroundColor = "#000000";

  // Cache-bust so a second emulator window gets a fresh loader.
  const loaderUrl = pathtodata.replace(/\/$/, "") + "/loader.js?t=" + Date.now();
  await loadScript(loaderUrl);

  // EmulatorJS creates a canvas inside the target after boot.
  // Poll briefly to find it and notify the caller for DPR registration.
  if (onCanvas) {
    const timer = setInterval(() => {
      const canvas = target.querySelector("canvas");
      if (canvas) {
        clearInterval(timer);
        onCanvas(canvas);
      }
    }, 100);
    setTimeout(() => clearInterval(timer), 8000);
  }

  return () => {
    target.remove();
    delete window.EJS_player;
    delete window.EJS_core;
    delete window.EJS_gameUrl;
    delete window.EJS_pathtodata;
    delete window.EJS_gameName;
    delete window.EJS_startOnLoaded;
    delete window.EJS_fullscreenOnLoaded;
    delete window.EJS_backgroundColor;
  };
}

/* ------------------------------------------------------------------ */
/* js-dos v8                                                          */
/* ------------------------------------------------------------------ */

const JSDOS_BASE = "https://v8.js-dos.com/latest/";

export async function launchJsDos(container, opts) {
  const { bundleUrl, onCanvas } = opts;

  container.innerHTML = "";
  const target = document.createElement("div");
  target.style.cssText = "width:100%;height:100%;";
  container.appendChild(target);

  loadCss(JSDOS_BASE + "js-dos.css");
  await loadScript(JSDOS_BASE + "js-dos.js");

  const dos = window.Dos(target, {
    url: bundleUrl,
    onEvent: (event) => {
      if (event === "ci-ready") {
        // Emulator is ready.
      }
    },
  });

  if (onCanvas) {
    const timer = setInterval(() => {
      const canvas = target.querySelector("canvas");
      if (canvas) {
        clearInterval(timer);
        onCanvas(canvas);
      }
    }, 100);
    setTimeout(() => clearInterval(timer), 8000);
  }

  return () => {
    try { dos?.exit?.(); } catch {}
    target.remove();
  };
}

/* ------------------------------------------------------------------ */
/* Ruffle (Flash)                                                     */
/* ------------------------------------------------------------------ */

const RUFFLE_BASE = "https://unpkg.com/@ruffle-rs/ruffle/";

export async function launchRuffle(container, opts) {
  const { swfUrl, ruffleBase = RUFFLE_BASE } = opts;

  container.innerHTML = "";
  await loadScript(ruffleBase.replace(/\/$/, "") + "/ruffle.js");

  window.RufflePlayer = window.RufflePlayer || {};
  const ruffle = window.RufflePlayer.newest();
  const player = ruffle.createPlayer();
  player.style.cssText = "width:100%;height:100%;";
  container.appendChild(player);
  await player.load(swfUrl);

  return () => {
    try { player.remove(); } catch {}
  };
}

/* ------------------------------------------------------------------ */
/* Nostalgist.js (RetroArch cores)                                    */
/* ------------------------------------------------------------------ */

export async function launchNostalgist(container, opts) {
  const { core, rom, onCanvas } = opts;

  container.innerHTML = "";
  const target = document.createElement("div");
  target.style.cssText = "width:100%;height:100%;";
  container.appendChild(target);

  // Nostalgist ships as an ES module; import from a CDN at runtime.
  const { Nostalgist } = await import(
    "https://esm.sh/nostalgist@0.16.0"
  );

  const nostalgist = await Nostalgist.prepare({
    core,
    rom,
    element: target,
  });

  await nostalgist.start();

  if (onCanvas) {
    const timer = setInterval(() => {
      const canvas = target.querySelector("canvas");
      if (canvas) {
        clearInterval(timer);
        onCanvas(canvas);
      }
    }, 100);
    setTimeout(() => clearInterval(timer), 8000);
  }

  return () => {
    try { nostalgist.exit?.(); } catch {}
    target.remove();
  };
}