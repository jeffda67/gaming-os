# Gaming OS

A browser desktop built for games. Deploys automatically to GitHub Pages.

## Deploy

1. Push this repo to GitHub.
2. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push to `main` or run **Actions → Deploy Gaming OS → Run workflow**.
4. The live URL is printed to the job summary.

## Game backends

| Backend | Formats | Notes |
|---|---|---|
| EmulatorJS | NES, SNES, GBA, N64, PSX, … | ROMs must be CORS-accessible |
| js-dos v8 | `.jsdos`, `.exe`, `.zip` | DOS bundles |
| Ruffle | `.swf` | Flash |
| Nostalgist | RetroArch cores | Programmatic API |

## Display quality

Every game canvas is sized to `CSS size × devicePixelRatio × resolution scale`.
Open **Display Settings** to lower the scale on high-DPI panels, force a DPR,
or toggle pixelated filtering for retro titles.

## Legal

Only load ROMs, bundles, and SWF files you have the right to use.