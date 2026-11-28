// SPDX-License-Identifier: GPL-3.0-or-later
import { viewportMatrix } from "./viewport.js";

const NS = "http://www.w3.org/2000/svg";
const XMLNS = "http://www.w3.org/2000/xmlns/";
const XLINK = "http://www.w3.org/1999/xlink";
const GEOMETRY = "path,rect,circle,ellipse,line,polyline,polygon,text,use";
const DEFS = "defs,clipPath,mask,marker,pattern,symbol,filter";
const UI = ".wire-hit,.bus-band-hit,.bus-end-handle,.wire-point,.wire-preview,.bus-band--preview,.part-span-frame,.board-outline";
const PROPS = `color fill fill-opacity fill-rule stroke stroke-width stroke-opacity
stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset
opacity visibility display overflow paint-order vector-effect shape-rendering
font-family font-size font-weight font-style font-stretch font-variant-numeric
font-feature-settings font-kerning font-variation-settings font-optical-sizing
letter-spacing word-spacing text-anchor dominant-baseline alignment-baseline
baseline-shift text-decoration text-rendering white-space direction writing-mode
clip-path clip-rule mask filter marker-start marker-mid marker-end stop-color
stop-opacity flood-color flood-opacity lighting-color color-interpolation
color-interpolation-filters mix-blend-mode isolation`.split(/\s+/);
const HTML_PROPS = `box-sizing display visibility opacity width height min-width max-width
min-height max-height padding-top padding-right padding-bottom padding-left
margin-top margin-right margin-bottom margin-left border-top-width border-right-width
border-bottom-width border-left-width border-top-style border-right-style
border-bottom-style border-left-style border-top-color border-right-color
border-bottom-color border-left-color border-top-left-radius border-top-right-radius
border-bottom-left-radius border-bottom-right-radius background-color color font-family
font-size font-weight font-style font-stretch font-variant-numeric font-feature-settings
font-kerning font-variation-settings font-optical-sizing line-height text-align
letter-spacing word-spacing white-space overflow-wrap word-break direction
writing-mode text-decoration`.split(/\s+/);
const make = name => document.createElementNS(NS, name);
const matrix = m => `matrix(${[m.a,m.b,m.c,m.d,m.e,m.f].join(" ")})`;
export function visible(el, boundary) {
  for (let p = el; p && p !== boundary; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
  }
  return true;
}
export function desktopSurface() {
  return [...document.querySelectorAll(".desk-viewport .desk-surface")].find(n => visible(n, null));
}
export function artworkLayers(surface) {
  return [...surface.children].filter(n => !n.classList.contains("layer-overlay"));
}

/** The only changes to the live desk are temporary presentation classes.
 *  We do not change any desk model, selection object, geometry, or camera.
 */
export function withCleanDesk(surface, fn) {
  const viewport = surface?.closest(".desk-viewport");
  if (!viewport || !viewport.getBoundingClientRect().width || !visible(surface, null)) {
    throw new Error("Open the 2D breadboard view before exporting SVG.");
  }
  if (surface.querySelector(".annotation-editor") || viewport.matches(".desk-viewport--dragging,.desk-viewport--wire-dragging,.desk-viewport--selecting")) {
    throw new Error("Finish editing or dragging before exporting SVG.");
  }
  const temporary = [];
  const strip = (node, name) => {
    if (node.classList.contains(name)) { temporary.push([node, name]); node.classList.remove(name); }
  };
  strip(viewport, "desk-viewport--far");
  for (const name of ["part--selected","wire--selected","bus-band--selected","annotation--selected","signal-flag--selected","integration-tag--selected"]) {
    for (const node of surface.querySelectorAll(`.${name}`)) strip(node, name);
  }
  try { return fn(); }
  finally { for (const [node, name] of temporary) node.classList.add(name); }
}

/** Freeze a computed property without changing its geometry or its color.
 *  Only fragment URLs are permitted; keep all definitions in this document.
 */
function localReference(value, ids) {
  const url = new URL(value, document.baseURI), here = new URL(document.URL);
  const hash = url.hash;
  url.hash = ""; here.hash = "";
  if (!hash || (!value.startsWith("#") && url.href !== here.href)) throw new Error(`External SVG reference: ${value}`);
  if (!ids.has(hash.slice(1))) throw new Error(`Unresolved SVG reference: ${hash}`);
  return hash;
}
function inlineStyle(source, copy, props, ids) {
  const style = getComputedStyle(source);
  copy.removeAttribute("style");
  for (const prop of props) {
    const value = style.getPropertyValue(prop);
    if (value) copy.style.setProperty(prop, value.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g, (_, q, ref) => `url(${localReference(ref, ids)})`));
  }
  return style;
}
function sanitize(source, copy, ids) {
  for (const attr of [...source.attributes]) {
    if (/^on/i.test(attr.name)) copy.removeAttribute(attr.name);
    else if (attr.localName === "href") {
      if (source.localName === "a") copy.removeAttributeNS(attr.namespaceURI, attr.localName);
      else copy.setAttributeNS(attr.namespaceURI, attr.name, localReference(attr.value, ids));
    } else if (attr.name !== "style" && attr.value.includes("url(")) {
      copy.setAttributeNS(attr.namespaceURI, attr.name, attr.value.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g, (_, q, ref) => `url(${localReference(ref, ids)})`));
    }
  }
}

/** Export the official SVG nodes, including every original root viewport.
 *  No flattening of patterns, strokes, clip paths, or geometry. The wrapping
 *  group removes only the desk camera and positions each original SVG box.
 *  HTML notes are preserved as SVG foreignObject (native SVG, not PDF).
 */
export function serializeArtwork(surface, { padding = 12 } = {}) {
  const origin = surface.getBoundingClientRect();
  const camera = new DOMMatrix(getComputedStyle(surface).transform);
  const z = camera.a;
  if (!(z > 0) || camera.b || camera.c || Math.abs(camera.d-z)>1e-8) throw new Error("Unsupported desk camera");
  const toWorld = new DOMMatrix().scale(1/z).translate(-origin.left,-origin.top);
  const layers = artworkLayers(surface);
  const roots = layers.flatMap(layer => [...layer.querySelectorAll("svg")].filter(n => !n.parentElement.closest("svg") && visible(n,surface)));
  if (layers.some(layer => [...layer.querySelectorAll("canvas,img,svg image,foreignObject,video,iframe")].some(n => visible(n,surface)))) {
    throw new Error("This desktop contains artwork that cannot be exported as native vector SVG (e.g. an LCD canvas).");
  }
  const out = make("svg");
  out.setAttributeNS(XMLNS, "xmlns:xlink", XLINK);
  const ids = new Set();
  for (const root of roots) for (const node of [root,...root.querySelectorAll("[id]")]) {
    if (!node.id) continue;
    if (ids.has(node.id)) throw new Error(`Duplicate SVG id: ${node.id}`);
    ids.add(node.id);
  }
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  const bounds = (r, extra=0) => {
    left=Math.min(left,(r.left-origin.left)/z-extra); top=Math.min(top,(r.top-origin.top)/z-extra);
    right=Math.max(right,(r.right-origin.left)/z+extra); bottom=Math.max(bottom,(r.bottom-origin.top)/z+extra);
  };
  for (const layer of layers) {
    // Keep layer paint order, including the original sibling SVG order.
    for (const root of roots.filter(n => layer.contains(n))) {
      const style = getComputedStyle(root), w = parseFloat(style.width), h = parseFloat(style.height);
      const ctm = root.getScreenCTM();
      if (!ctm || !(w>0 && h>0)) throw new Error("SVG viewport unavailable");
      const par=root.preserveAspectRatio.baseVal;
      const vb=viewportMatrix(w,h,root.hasAttribute("viewBox")?root.viewBox.baseVal:null,par.align,par.meetOrSlice);
      const group=make("g"), clone=root.cloneNode(true);
      group.setAttribute("transform",matrix(toWorld.multiply(ctm).multiply(new DOMMatrix(vb).inverse())));
      // Root's own opacity is retained below; account for HTML wrappers.
      let opacity=1;
      for (let p=root.parentElement;p&&p!==surface;p=p.parentElement) opacity*=Number(getComputedStyle(p).opacity);
      if (opacity!==1) group.setAttribute("opacity",String(opacity));
      const originals=[root,...root.querySelectorAll("*")], copies=[clone,...clone.querySelectorAll("*")];
      for (let i=0;i<originals.length;i++) {
        const n=originals[i], c=copies[i];
        if (i && n.closest(UI)) continue;
        sanitize(n,c,ids);
        const s=inlineStyle(n,c,PROPS,ids);
        if (i && s.transform && s.transform!=="none") {
          c.style.setProperty("transform",s.transform);
          c.style.setProperty("transform-origin",s.transformOrigin);
          c.style.setProperty("transform-box",s.transformBox);
        }
        if (i && n.matches(GEOMETRY) && !n.closest(DEFS) && visible(n,surface) && (s.fill!=="none" || s.stroke!=="none" || n.localName==="use")) {
          const r=n.getBoundingClientRect();
          if (r.width||r.height) {
            const m=n.getScreenCTM?.(), scale=m?Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d))/z:1;
            const sw=s.stroke==="none"?0:(parseFloat(s.strokeWidth)||0)*(s.vectorEffect==="non-scaling-stroke"?1:scale);
            bounds(r,sw*Math.max(1,parseFloat(s.strokeMiterlimit)||1)/2);
          }
        }
      }
      // Keep original viewBox, preserveAspectRatio, overflow, definitions and
      // descendants. The original root transform was captured in group CTM.
      clone.removeAttribute("transform");
      clone.setAttribute("x","0"); clone.setAttribute("y","0");
      clone.setAttribute("width",String(w)); clone.setAttribute("height",String(h));
      clone.querySelectorAll(`${UI},script,style`).forEach(n=>n.remove());
      group.append(clone); out.append(group);
    }
    for (const box of layer.querySelectorAll(".annotation")) {
      if (!visible(box,surface)) continue;
      const r=box.getBoundingClientRect(), fo=make("foreignObject"), copy=box.cloneNode(true);
      for (const [k,v] of Object.entries({x:(r.left-origin.left)/z,y:(r.top-origin.top)/z,width:r.width/z,height:r.height/z})) fo.setAttribute(k,v);
      fo.setAttribute("overflow","visible");
      const originals=[box,...box.querySelectorAll("*")], copies=[copy,...copy.querySelectorAll("*")];
      for (let i=0;i<originals.length;i++) { sanitize(originals[i],copies[i],ids); inlineStyle(originals[i],copies[i],HTML_PROPS,ids); }
      copy.style.position="static"; copy.style.margin="0";
      copy.style.boxSizing="border-box"; copy.style.width=`${r.width/z}px`; copy.style.height=`${r.height/z}px`;
      fo.append(copy); out.append(fo); bounds(r,1);
    }
  }
  if (![left,top,right,bottom].every(Number.isFinite)) throw new Error("Nothing to export on this desktop.");
  const w=right-left+2*padding,h=bottom-top+2*padding;
  out.setAttribute("viewBox",`${left-padding} ${top-padding} ${w} ${h}`);
  out.setAttribute("width",String(w)); out.setAttribute("height",String(h));
  return out;
}
