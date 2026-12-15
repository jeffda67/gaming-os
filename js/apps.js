import {
  launchEmulatorJS,
  launchJsDos,
  launchRuffle,
  launchNostalgist,
} from "./emulators.js";
import { createGameCanvas } from "./display.js";

/* ---------- Settings persistence ---------- */

const SETTINGS_KEY = "gaming-os-settings";

export function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveSettings(s) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/* ---------- Game Launcher app ---------- */

export function openLauncher(display, wm) {
  const win = wm.create({
    title: "Game Launcher",
    width: 720,
    height: 560,
    appId: "launcher",
  });

  const pane = document.createElement("div");
  pane.className = "app-pane";
  pane.innerHTML = `
    <h2>🎮 Game Launcher</h2>
    <p>Choose a backend, point it at a ROM/bundle URL, and launch. The game
       surface registers with the display manager for native-DPI rendering.</p>

    <div class="card">
      <div class="row">
        <label class="field" style="flex:1 1 160px">
          Backend
          <select id="backend">
            <option value="ejs">EmulatorJS (consoles)</option>
            <option value="jsdos">js-dos (DOS)</option>
            <option value="ruffle">Ruffle (Flash)</option>
            <option value="nostalgist">Nostalgist (RetroArch)</option>
          </select>
        </label>
        <label class="field" style="flex:1 1 120px" id="core-wrap">
          Core
          <select id="core">
            <option value="nes">NES</option>
            <option value="snes">SNES</option>
            <option value="gba">GBA</option>
            <option value="n64">N64</option>
            <option value="psx">PlayStation</option>
            <option value="segaMD">Sega Mega Drive</option>
          </select>
        </label>
      </div>

      <label class="field" style="margin-top:10px">
        ROM / bundle / SWF URL
        <input id="rom-url" type="url"
          placeholder="https://your-host/game.nes or /roms/game.jsdos" />
      </label>

      <label class="field" style="margin-top:10px">
        EmulatorJS data path (optional)
        <input id="ejs-data" type="url"
          placeholder="https://cdn.emulatorjs.org/stable/data/" />
      </label>

      <div class="row" style="margin-top:12px">
        <button class="primary" id="launch-btn">Launch</button>
        <span id="launch-status" style="font-size:12px;color:var(--muted)"></span>
      </div>
    </div>
  `;
  win.body.appendChild(pane);

  const backend = pane.querySelector("#backend");
  const coreWrap = pane.querySelector("#core-wrap");
  const coreSel = pane.querySelector("#core");
  const romInput = pane.querySelector("#rom-url");
  const ejsData = pane.querySelector("#ejs-data");
  const status = pane.querySelector("#launch-status");

  backend.onchange = () => {
    coreWrap.style.display =
      backend.value === "ejs" || backend.value === "nostalgist" ? "" : "none";
  };

  pane.querySelector("#launch-btn").onclick = async () => {
    const url = romInput.value.trim();
    if (!url) {
      status.textContent = "Enter a ROM URL first.";
      return;
    }

    status.textContent = "Launching…";

    // Open a dedicated game window
    const gameWin = wm.create({
      title: "Game — " + url.split("/").pop(),
      width: 800,
      height: 600,
      appId: "game",
    });

    const surface = document.createElement("div");
    surface.style.cssText = "position:relative;width:100%;height:100%;";
    gameWin.body.appendChild(surface);

    let cleanup = null;

    const registerCanvas = (canvas) => {
      display.register(canvas, {
        pixelated: backend.value !== "ruffle",
        webgl: true,
        onResize: (w, h) => {
          const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
          if (gl) gl.viewport(0, 0, w, h);
        },
      });
      display.setFocus(canvas);
    };

    try {
      if (backend.value === "ejs") {
        cleanup = await launchEmulatorJS(surface, {
          core: coreSel.value,
          romUrl: url,
          pathtodata:
            ejsData.value.trim() ||
            "https://cdn.emulatorjs.org/stable/data/",
          onCanvas: registerCanvas,
        });
      } else if (backend.value === "jsdos") {
        cleanup = await launchJsDos(surface, {
          bundleUrl: url,
          onCanvas: registerCanvas,
        });
      } else if (backend.value === "ruffle") {
        cleanup = await launchRuffle(surface, { swfUrl: url });
      } else if (backend.value === "nostalgist") {
        cleanup = await launchNostalgist(surface, {
          core: coreSel.value,
          rom: url,
          onCanvas: registerCanvas,
        });
      }

      // Clean up when the game window closes
      const originalClose = gameWin.onClose;
      gameWin.onClose = () => {
        cleanup?.();
        originalClose?.();
      };

      status.textContent = "Running.";
    } catch (err) {
      console.error(err);
      status.textContent = "Failed: " + err.message;
    }
  };
}

/* ---------- Display Settings app ---------- */

export function openSettings(display, wm) {
  const win = wm.create({
    title: "Display Settings",
    width: 460,
    height: 480,
    appId: "settings",
  });

  const saved = loadSettings();

  const pane = document.createElement("div");
  pane.className = "app-pane";
  pane.innerHTML = `
    <h2>🖥 Display</h2>
    <p>Controls how game canvases are sized and filtered. Changes apply live.</p>

    <div class="card">
      <label class="field">
        Resolution scale — <span id="scale-val">100%</span>
        <input id="scale" type="range" min="25" max="100" step="5"
          value="${Math.round((saved.resolutionScale ?? 1) * 100)}" />
      </label>
      <p style="margin-top:6px">
        Lower values render fewer pixels and upscale — useful on 4K/5K panels
        or integrated GPUs. 100% is native device resolution.
      </p>
    </div>

    <div class="card">
      <label class="field">
        Device pixel ratio override
        <select id="dpr">
          <option value="auto">Auto (use device)</option>
          <option value="1">1× (force low-DPI)</option>
          <option value="2">2×</option>
          <option value="3">3×</option>
        </select>
      </label>
    </div>

    <div class="card">
      <label class="row" style="gap:8px">
        <input id="pixelated" type="checkbox" ${saved.pixelated ? "checked" : ""} />
        <span>Pixelated filtering for new game surfaces (retro titles)</span>
      </label>
    </div>

    <div class="card">
      <button class="primary" id="fs-btn">Toggle fullscreen</button>
      <button class="secondary" id="reset-btn" style="margin-left:8px">Reset</button>
    </div>
  `;
  win.body.appendChild(pane);

  const scale = pane.querySelector("#scale");
  const scaleVal = pane.querySelector("#scale-val");
  const dpr = pane.querySelector("#dpr");
  const pixelated = pane.querySelector("#pixelated");

  scale.oninput = () => {
    const v = Number(scale.value) / 100;
    scaleVal.textContent = Math.round(v * 100) + "%";
    display.setResolutionScale(v);
    saveSettings({ ...loadSettings(), resolutionScale: v });
  };

  dpr.value = saved.dprOverride == null ? "auto" : String(saved.dprOverride);
  dpr.onchange = () => {
    const v = dpr.value === "auto" ? null : Number(dpr.value);
    display.setDPROverride(v);
    saveSettings({ ...loadSettings(), dprOverride: v });
  };

  pixelated.onchange = () => {
    saveSettings({ ...loadSettings(), pixelated: pixelated.checked });
  };

  pane.querySelector("#fs-btn").onclick = () => display.enterFullscreen(document.documentElement);

  pane.querySelector("#reset-btn").onclick = () => {
    display.setResolutionScale(1);
    display.setDPROverride(null);
    scale.value = 100;
    scaleVal.textContent = "100%";
    dpr.value = "auto";
    saveSettings({});
  };
}

/* ---------- About app ---------- */

export function openAbout(wm) {
  const win = wm.create({
    title: "About",
    width: 420,
    height: 280,
    appId: "about",
  });

  const pane = document.createElement("div");
  pane.className = "app-pane";
  pane.innerHTML = `
    <h2>Gaming OS</h2>
    <p>A browser desktop built for games. High-DPI canvas rendering,
       fullscreen surfaces, and EmulatorJS / js-dos / Ruffle / Nostalgist
       backends.</p>
    <div class="card">
      <p><strong>Display tips</strong></p>
      <p>• Press ⛶ on any game surface to enter fullscreen.<br/>
         • Use Display Settings to lower resolution scale on high-DPI panels.<br/>
         • Retro games look best with pixelated filtering enabled.</p>
    </div>
    <p style="margin-top:auto">ROMs are your responsibility — only load content you legally own.</p>
  `;
  win.body.appendChild(pane);
}