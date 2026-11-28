// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
// Runs only in the isolated, unprivileged print window. The SVG is data, never
// executable HTML. Keep the existing native SVG file untouched.
globalThis.preparePdf = async function preparePdf(svg) {
  if (typeof svg!=='string'||/<!DOCTYPE|<!ENTITY/i.test(svg)) throw Error('Invalid native SVG');
  const doc=new DOMParser().parseFromString(svg,'image/svg+xml'), root=doc.documentElement;
  if(root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg'||doc.querySelector('parsererror'))throw Error('Invalid native SVG');
  // Refuse raster/active content rather than silently producing a bitmap.
  // Ordinary Chip Hippo HTML annotations (div/span) can be printed by Chromium.
  // The main process checks its generated PDF for image XObjects.
  if(root.querySelector('script,image,canvas,iframe,object,embed,video,audio,animate,animateMotion,animateTransform,set,filter'))throw Error('PDF export cannot guarantee vector output for this artwork (raster, animation or filter). Use SVG export instead.');
  for(const n of [root,...root.querySelectorAll('*')]) {
    if (n.namespaceURI!=="http://www.w3.org/2000/svg" &&
        !(n.namespaceURI==="http://www.w3.org/1999/xhtml" && /^(div|span|br|p)$/.test(n.localName) && n.closest("foreignObject"))) {
      throw Error("Unsupported foreign markup in PDF export");
    }
    for(const a of n.attributes) {
      if(/^on/i.test(a.name)|| /^(src|srcset|action|formaction|xml:base)$/i.test(a.name)|| (a.localName==='href'&&!a.value.startsWith('#')))throw Error('Active or external SVG content is not allowed');
    }
    // Only simple fragment paint-server references are allowed; fonts are
    // embedded as data in the stylesheet, subject to the print page CSP.
    for(const match of (n.getAttribute('style')||'').matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) if(!match[2].startsWith('#'))throw Error('External SVG style reference');
  }
  const w=Number(root.getAttribute('width')),h=Number(root.getAttribute('height'));
  if(!(w>0&&h>0&&w<=18000&&h<=18000))throw Error('PDF page exceeds supported dimensions (18000 CSS pixels per side)');
  const holes=pdfGeometry.expandPatterns(root),buses=pdfGeometry.normalizeBuses(root);
  const width=Math.ceil(w)+1,height=Math.ceil(h)+1;
  const sheet=document.createElement('style');sheet.textContent=`@page{size:${width}px ${height}px;margin:0}`;document.head.append(sheet);
  document.body.replaceChildren(document.importNode(root,true));
  // Use the original font families and the OS fallback mechanism. The
  // existing Inter face is embedded by the shared SVG save pipeline.
  document.body.getBoundingClientRect();
  await document.fonts.ready;
  document.body.getBoundingClientRect();
  return {width,height,holes,buses};
};
