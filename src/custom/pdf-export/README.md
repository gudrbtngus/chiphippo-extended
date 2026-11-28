# Native PDF export

Desktop application extension, built on Native SVG export. No external PDF engine or new dependencies.

- `index.cjs`: isolated Electron print window, native `printToPDF`, page sizing and output sanity checks.
- `geometry.js`: PDF-only compatibility adjustments for Veroboard hole patterns and tightly curved Bus strokes. Other artwork is unchanged.
- `print.html` and `print-page.js`: load the SVG in memory, apply the compatibility adjustments, wait for the original fonts and print a single page.

Run `npm run test:pdf-export` in `src/`. The PDF uses the existing font families and OS fallback fonts; Electron handles font embedding. The Bus stroke approximation is not an exact symbolic offset. Unsupported raster/active/filter artwork is rejected rather than silently rasterized. The PDF object check is a sanity check specific to Chromium output, not a general PDF parser.
