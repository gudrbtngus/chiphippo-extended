// SPDX-License-Identifier: GPL-3.0-or-later
// The font is already shipped by upstream. Keep the original CSS family and
// platform fallbacks; embed only Inter, without downloading or replacing fonts.
const fs = require('fs');
const path = require('path');
const fontPath = path.join(__dirname, '../../web/fonts/Inter-VariableFont_opsz,wght.ttf');
const noticePath = path.join(__dirname, 'Inter-OFL.txt');
const escapeXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function embedInter(svg) {
  // The serializer writes computed font-family values into inline styles.
  if (!/font-family\s*:[^;<>]*\bInter\b/i.test(svg)) return svg;
  const font = fs.readFileSync(fontPath).toString('base64');
  const notice = escapeXml(fs.readFileSync(noticePath, 'utf8'));
  return svg.replace(/<svg\b[^>]*>/, root => root +
    `<metadata>${notice}</metadata><defs><style>@font-face { font-family: "Inter"; src: url("data:font/ttf;base64,${font}") format("truetype"); font-weight: 100 900; font-style: normal; font-display: swap; }</style></defs>`);
}
module.exports = { embedInter };
