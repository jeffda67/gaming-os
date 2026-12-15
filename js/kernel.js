import { DisplayManager } from "./display.js";
import { WindowManager } from "./window-manager.js";
import { openLauncher, openSettings, openAbout, loadSettings } from "./apps.js";

const display = new DisplayManager();
const wm = new WindowManager(document.getElementById("windows"));

/* Apply saved display settings on boot */
const saved = loadSettings();
if (saved.resolutionScale) display.setResolutionScale(saved.resolutionScale);
if (saved.dprOverride != null) display.setDPROverride(saved.dprOverride);

/* ---------- Taskbar ---------- */

const taskList = document.getElementById("task-list");

function renderTaskbar() {
  taskList.innerHTML = "";
  for (const [id, record] of wm.windows) {
    const btn = document.createElement("button");
    btn.className = "task-item" + (wm.activeId === id ? " active" : "");
    btn.textContent = record.title;
    btn.onclick = () => {
      if (record.minimized) wm.restore(id);
      else wm.focus(id);
    };
    taskList.appendChild(btn);
  }
}

wm.root.addEventListener("wm-change", renderTaskbar);

/* ---------- Start menu ---------- */

const startBtn = document.getElementById("start-btn");
const startMenu = document.getElementById("start-menu");

startBtn.onclick = (e) => {
  e.stopPropagation();
  startMenu.hidden = !startMenu.hidden;
};

document.addEventListener("click", () => { startMenu.hidden = true; });

startMenu.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-app]");
  if (!btn) return;
  const app = btn.dataset.app;

  if (app === "launcher") openLauncher(display, wm);
  if (app === "settings") openSettings(display, wm);
  if (app === "about") openAbout(wm);

  startMenu.hidden = true;
});

/* ---------- Clock ---------- */

const clock = document.getElementById("clock");
function tick() {
  clock.textContent = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
tick();
setInterval(tick, 15000);

/* ---------- Boot: open launcher automatically ---------- */

openLauncher(display, wm);