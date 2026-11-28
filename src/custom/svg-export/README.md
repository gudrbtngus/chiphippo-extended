# Native SVG export

Desktop application extension. The official renderer remains unchanged.

- `index.js`: wait for the existing fonts, then serialize the active desk.
- `serialize.js`: preserve rendered SVG roots, computed styles, artwork and annotations; omit editor controls.
- `viewport.js`: preserve each original viewport while removing the desk camera transform.
- `font.cjs`: embed only the bundled Inter font under its original family name at save time. System fonts retain their existing fallback lists.
- `Inter-OFL.txt`: license notice for the bundled font.

Run `npm run test:svg-export` in `src/`. No font preparation or additional dependencies. SVG files may use different system fallback fonts on another computer. HTML annotations use `foreignObject`; some non-browser viewers do not support it. Raster artwork is not exported as vector artwork.
