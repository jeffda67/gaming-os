/**
 * WindowManager — draggable, resizable, focusable windows.
 * No dependencies.
 */
export class WindowManager {
  constructor(root) {
    this.root = root;
    this.z = 10;
    this.windows = new Map();
    this.activeId = null;
  }

  create({ title, width = 640, height = 480, x, y, appId = null, onClose = null }) {
    const id = "win-" + crypto.randomUUID();
    const el = document.createElement("div");
    el.className = "win";
    el.dataset.id = id;
    if (appId) el.dataset.appId = appId;

    const vw = this.root.clientWidth;
    const vh = this.root.clientHeight;
    const w = Math.min(width, vw - 40);
    const h = Math.min(height, vh - 40);
    const left = x ?? Math.round((vw - w) / 2);
    const top = y ?? Math.round((vh - h) / 2);

    el.style.width = w + "px";
    el.style.height = h + "px";
    el.style.left = left + "px";
    el.style.top = top + "px";

    el.innerHTML = `
      <div class="win-titlebar">
        <span class="win-title"></span>
        <button class="win-btn min" title="Minimize">─</button>
        <button class="win-btn max" title="Maximize">▢</button>
        <button class="win-btn close" title="Close">✕</button>
      </div>
      <div class="win-body"></div>
      ${["n","s","e","w","ne","nw","se","sw"]
        .map(d => `<div class="win-resize ${d}" data-dir="${d}"></div>`)
        .join("")}
    `;

    el.querySelector(".win-title").textContent = title;
    const body = el.querySelector(".win-body");
    this.root.appendChild(el);

    const record = {
      id, el, body, appId,
      title,
      minimized: false,
      maximized: false,
      prev: null,
      onClose,
    };
    this.windows.set(id, record);

    this._wire(el, record);
    this.focus(id);
    return record;
  }

  _wire(el, record) {
    const titlebar = el.querySelector(".win-titlebar");

    // Focus on any pointerdown
    el.addEventListener("pointerdown", () => this.focus(record.id));

    // Drag
    titlebar.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".win-btn")) return;
      if (record.maximized) return;
      const startX = e.clientX, startY = e.clientY;
      const startL = parseFloat(el.style.left), startT = parseFloat(el.style.top);
      titlebar.setPointerCapture(e.pointerId);

      const move = (ev) => {
        let nx = startL + ev.clientX - startX;
        let ny = startT + ev.clientY - startY;
        const maxX = this.root.clientWidth - el.offsetWidth;
        const maxY = this.root.clientHeight - el.offsetHeight;
        nx = Math.max(0, Math.min(maxX, nx));
        ny = Math.max(0, Math.min(maxY, ny));
        el.style.left = nx + "px";
        el.style.top = ny + "px";
      };
      const up = () => {
        titlebar.removeEventListener("pointermove", move);
        titlebar.removeEventListener("pointerup", up);
      };
      titlebar.addEventListener("pointermove", move);
      titlebar.addEventListener("pointerup", up);
    });

    // Resize
    el.querySelectorAll(".win-resize").forEach((handle) => {
      handle.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (record.maximized) return;
        const dir = handle.dataset.dir;
        const startX = e.clientX, startY = e.clientY;
        const startW = el.offsetWidth, startH = el.offsetHeight;
        const startL = parseFloat(el.style.left), startT = parseFloat(el.style.top);
        handle.setPointerCapture(e.pointerId);

        const move = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          let nw = startW, nh = startH, nl = startL, nt = startT;

          if (dir.includes("e")) nw = Math.max(320, startW + dx);
          if (dir.includes("s")) nh = Math.max(240, startH + dy);
          if (dir.includes("w")) {
            nw = Math.max(320, startW - dx);
            nl = startL + (startW - nw);
          }
          if (dir.includes("n")) {
            nh = Math.max(240, startH - dy);
            nt = startT + (startH - nh);
          }
          el.style.width = nw + "px";
          el.style.height = nh + "px";
          el.style.left = nl + "px";
          el.style.top = nt + "px";
        };
        const up = () => {
          handle.removeEventListener("pointermove", move);
          handle.removeEventListener("pointerup", up);
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", up);
      });
    });

    // Buttons
    el.querySelector(".close").onclick = () => this.close(record.id);
    el.querySelector(".min").onclick = () => this.minimize(record.id);
    el.querySelector(".max").onclick = () => this.toggleMax(record.id);
  }

  focus(id) {
    const record = this.windows.get(id);
    if (!record) return;
    this.activeId = id;
    record.el.style.zIndex = ++this.z;
    record.el.classList.add("focused");
    for (const [otherId, other] of this.windows) {
      if (otherId !== id) other.el.classList.remove("focused");
    }
    this._emitChange();
  }

  minimize(id) {
    const record = this.windows.get(id);
    if (!record) return;
    record.minimized = true;
    record.el.style.display = "none";
    this._emitChange();
  }

  restore(id) {
    const record = this.windows.get(id);
    if (!record) return;
    record.minimized = false;
    record.el.style.display = "flex";
    this.focus(id);
  }

  toggleMax(id) {
    const record = this.windows.get(id);
    if (!record) return;
    const el = record.el;
    if (record.maximized) {
      Object.assign(el.style, record.prev);
      record.maximized = false;
    } else {
      record.prev = {
        left: el.style.left,
        top: el.style.top,
        width: el.style.width,
        height: el.style.height,
      };
      el.style.left = "0px";
      el.style.top = "0px";
      el.style.width = "100%";
      el.style.height = "100%";
      record.maximized = true;
    }
  }

  close(id) {
    const record = this.windows.get(id);
    if (!record) return;
    record.onClose?.();
    record.el.remove();
    this.windows.delete(id);
    if (this.activeId === id) this.activeId = null;
    this._emitChange();
  }

  _emitChange() {
    this.root.dispatchEvent(new CustomEvent("wm-change"));
  }
}