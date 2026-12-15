/**
 * DisplayManager — high-DPI canvas sizing, fullscreen, resolution scaling,
 * and game-focus priority. Every game canvas registers here.
 */
export class DisplayManager {
  constructor() {
    this.resolutionScale = 1;       // 0.25 – 1.0
    this.dprOverride = null;        // null = use window.devicePixelRatio
    this.focusCanvas = null;
    this.entries = new Map();
    this._onDprChange = () => this.refreshAll();

    const mq = window.matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`
    );
    if (mq.addEventListener) mq.addEventListener("change", this._onDprChange);
  }

  /** The DPR actually used for backing-store sizing. */
  effectiveDPR() {
    return (this.dprOverride ?? window.devicePixelRatio ?? 1) * this.resolutionScale;
  }

  /**
   * Register a canvas. Returns an unregister function.
   * @param {HTMLCanvasElement} canvas
   * @param {{ pixelated?: boolean, webgl?: boolean, onResize?: Function }} opts
   */
  register(canvas, opts = {}) {
    const entry = {
      canvas,
      pixelated: !!opts.pixelated,
      webgl: !!opts.webgl,
      onResize: opts.onResize || null,
      ro: null,
    };

    if (entry.pixelated) {
      canvas.style.imageRendering = "pixelated";
    } else {
      canvas.style.imageRendering = "auto";
    }

    const ro = new ResizeObserver(() => this._resizeEntry(entry));
    ro.observe(canvas);
    entry.ro = ro;
    this.entries.set(canvas, entry);
    this._resizeEntry(entry);

    return () => this.unregister(canvas);
  }

  unregister(canvas) {
    const entry = this.entries.get(canvas);
    if (!entry) return;
    entry.ro?.disconnect();
    this.entries.delete(canvas);
    if (this.focusCanvas === canvas) this.setFocus(null);
  }

  _resizeEntry(entry) {
    const { canvas, webgl, onResize } = entry;
    const rect = canvas.getBoundingClientRect();
    const dpr = this.effectiveDPR();

    // Never allocate a 0×0 buffer.
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      // For WebGL the drawing buffer resized automatically; callers should
      // call gl.viewport(0, 0, canvas.width, canvas.height) in onResize.
      if (onResize) onResize(w, h, dpr);
    }
  }

  refreshAll() {
    for (const entry of this.entries.values()) this._resizeEntry(entry);
  }

  /** Change the render resolution without changing CSS layout. */
  setResolutionScale(scale) {
    this.resolutionScale = Math.min(1, Math.max(0.25, Number(scale) || 1));
    this.refreshAll();
  }

  /** Force a DPR (e.g. 1 on a 2× panel for performance). Pass null to reset. */
  setDPROverride(dpr) {
    this.dprOverride = dpr === null || dpr === undefined ? null : Number(dpr);
    this.refreshAll();
  }

  /** Mark a canvas as the active game; pauses background animations. */
  setFocus(canvas) {
    this.focusCanvas = canvas || null;
    document.body.classList.toggle("game-focus", !!canvas);
  }

  async enterFullscreen(element) {
    if (element.requestFullscreen) {
      await element.requestFullscreen();
    } else if (element.webkitRequestFullscreen) {
      element.webkitRequestFullscreen();
    }
  }

  async exitFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
  }
}

/** Convenience: create a full-size game canvas inside a container. */
export function createGameCanvas(container, display, opts = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "game-surface";
  container.appendChild(canvas);

  const unregister = display.register(canvas, opts);

  // Fullscreen button in the corner of the game surface
  const fsBtn = document.createElement("button");
  fsBtn.textContent = "⛶";
  fsBtn.className = "secondary";
  fsBtn.style.cssText =
    "position:absolute;top:8px;right:8px;z-index:10;opacity:.75;padding:6px 10px";
  fsBtn.onclick = () => display.enterFullscreen(container);
  container.appendChild(fsBtn);

  return {
    canvas,
    destroy() {
      unregister();
      fsBtn.remove();
      canvas.remove();
    },
  };
}