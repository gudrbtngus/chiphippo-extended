// SPDX-License-Identifier: GPL-3.0-or-later
// PDF-only adaptation of existing SVG artwork. Never touches the source desk
// or the SVG export. A stroked quadratic is represented by a filled strip.
'use strict';
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1];
  const norm = a => Math.hypot(...a);
  const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
  const num = '[+-]?(?:\\d*\\.\\d+|\\d+\\.?\\d*)(?:e[+-]?\\d+)?';
  const quadratic = new RegExp(`^M\\s+(${num})\\s+(${num})\\s+Q\\s+(${num})\\s+(${num})\\s+(${num})\\s+(${num})$`, 'i');
  function parseQuadratic(d) {
    const m = quadratic.exec(d.trim());
    if (!m) return null;
    const p = m.slice(1).map(Number);
    return p.every(Number.isFinite) ? [p.slice(0,2),p.slice(2,4),p.slice(4,6)] : null;
  }
  const fmt = p => p.map(x => Number(x.toFixed(8))).join(' ');
  function outlineQuadratic(points, width, tolerance = 0.002) {
    if (!(width > 0 && Number.isFinite(width) && tolerance > 0)) throw Error('Invalid PDF stroke width');
    const [a,b,c] = points, u = sub(b,a), v = sub(c,b), delta = sub(v,u), rad = width/2;
    const at = t => mix(mix(a,b,t),mix(b,c,t),t);
    const offset = (p,n,r) => p.map((x,i)=>x+n[i]*r);
    const base = norm(u)>norm(v)?u:v;
    if (!norm(base)) return ''; // a zero-length butt stroke paints nothing
    // A collinear quadratic can reverse direction. Its swept butt stroke is
    // exactly a rectangle over the extrema, not an undefined normal at a cusp.
    if (Math.abs(cross(u,v)) <= 1e-13*norm(base)**2) {
      const e=base.map(x=>x/norm(base)), n=[-e[1],e[0]];
      const t=dot(delta,delta)?-dot(u,delta)/dot(delta,delta):0;
      const positions=[a,c,...(t>0&&t<1?[at(t)]:[])].map(p=>dot(sub(p,a),e));
      const lo=offset(a,e,Math.min(...positions)),hi=offset(a,e,Math.max(...positions));
      return `M ${[offset(lo,n,rad),offset(hi,n,rad),offset(hi,n,-rad),offset(lo,n,-rad)].map(fmt).join(' L ')} Z`;
    }
    const sample = t => {
      const p=at(t),d=mix(u,v,t), len=norm(d);
      if (!len) throw Error('Degenerate PDF bus stroke');
      const n=[-d[1]/len,d[0]/len];
      return {p,n,left:offset(p,n,rad),right:offset(p,n,-rad)};
    };
    const samples=[sample(0)];
    function split(t0,t1,l,r,depth) {
      const t=(t0+t1)/2,m=sample(t);
      const err=k=>norm(sub(m[k],mix(l[k],r[k],.5)));
      if (err('left')>tolerance || err('right')>tolerance || dot(l.n,r.n)<.999) {
        if(depth>=30 || samples.length>100000) throw Error('PDF bus stroke exceeds precision limit');
        split(t0,t,l,m,depth+1); split(t,t1,m,r,depth+1);
      } else samples.push(r);
    }
    split(0,1,samples[0],sample(1),0);
    // Nonzero fill with a consistently wound triangle mesh gives the union of
    // the normal strips even when an offset crosses itself at a tight turn.
    const parts=[];
    function triangle(a,b,c) {
      const area=cross(sub(b,a),sub(c,a));
      if (area===0) return;
      if(area<0) [b,c]=[c,b];
      parts.push(`M ${fmt(a)} L ${fmt(b)} L ${fmt(c)} Z`);
    }
    for(let i=1;i<samples.length;i++) {
      const l=samples[i-1],r=samples[i];
      for(const side of ['left','right']) {
        triangle(l.p,l[side],r[side]); triangle(l.p,r[side],r.p);
      }
    }
    return parts.join(' ');
  }
  function expandPatterns(root) {
    const patterns=new Map([...root.querySelectorAll('pattern[id]')].map(p=>[p.id,p]));
    let count=0;
    for(const rect of root.querySelectorAll('.vero-holes')) {
      const match=(rect.getAttribute('fill')||'').match(/^url\(#([^)]*)\)$/), pattern=match&&patterns.get(match[1]);
      if (!pattern || pattern.getAttribute('patternUnits')!=='userSpaceOnUse' || pattern.hasAttribute('patternTransform') || pattern.hasAttribute('viewBox') || pattern.hasAttribute('patternContentUnits') || pattern.children.length!==1 || pattern.firstElementChild.localName!=='circle') throw Error('Unsupported Veroboard pattern in PDF export');
      const get=(n,k)=>Number(n.getAttribute(k));
      const [x,y,w,h]=['x','y','width','height'].map(k=>get(rect,k)), [dx,dy]=['width','height'].map(k=>get(pattern,k));
      const cols=w/dx,rows=h/dy,tile=pattern.firstElementChild;
      const cx=get(tile,'cx'),cy=get(tile,'cy'),r=get(tile,'r');
      if (!(dx>0&&dy>0&&w>0&&h>0&&Number.isInteger(cols)&&Number.isInteger(rows)&&x===get(pattern,'x')&&y===get(pattern,'y')&&cx-r>=0&&cy-r>=0&&cx+r<=dx&&cy+r<=dy&&r>0) || count+cols*rows>200000) throw Error('Unsupported or oversized Veroboard pattern in PDF export');
      const g=root.ownerDocument.createElementNS(NS,'g');
      for(const attr of ['transform','clip-path','mask','opacity','visibility','display']) if(rect.hasAttribute(attr))g.setAttribute(attr,rect.getAttribute(attr));
      for(const prop of ['transform','transform-origin','transform-box','clip-path','mask','opacity','visibility','display','fill-opacity','filter','mix-blend-mode','isolation']) if(rect.style.getPropertyValue(prop))g.style.setProperty(prop,rect.style.getPropertyValue(prop));
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++) {
        const hole=tile.cloneNode(true); hole.removeAttribute('id');
        hole.setAttribute('cx',cx+x+col*dx);hole.setAttribute('cy',cy+y+row*dy);g.append(hole);count++;
      }
      rect.replaceWith(g);
    }
    return count;
  }
  function normalizeBuses(root) {
    let count=0;
    for(const path of root.querySelectorAll('.bus-band-outline,.bus-band-fill')) {
      const p=parseQuadratic(path.getAttribute('d')||'');
      // Do not modify straight or other officially supported path commands.
      // A future change of the official trunk representation needs regression testing.
      if(!p) continue;
      const s=path.style, width=Number(s.strokeWidth.replace(/^calc\((.*)\)$/,'$1').replace(/px$/,''));
      if (s.strokeLinecap!=='butt'||s.fill!=='none'||s.strokeDasharray!=='none'||s.vectorEffect!=='none'||!(width>0)) throw Error('Unsupported bus stroke in PDF export');
      const [a,b,c]=p,u=sub(b,a),v=sub(c,b),delta=sub(v,u);
      const t=dot(delta,delta)?Math.max(0,Math.min(1,-dot(u,delta)/dot(delta,delta))):0;
      const min=norm(mix(u,v,t)),curvature=Math.abs(cross(u,v))/(2*min**3);
      // Normal curves are left untouched. Near-cusps cause print stroker errors.
      const reverses=dot(u,v)<0 && min<1e-10*Math.max(norm(u),norm(v));
      if(!reverses && min>0 && Number.isFinite(curvature) && curvature*width<.5) continue;
      path.setAttribute('d',outlineQuadratic(p,width));
      s.fill=s.stroke; s.fillOpacity=s.strokeOpacity||'1';s.fillRule='nonzero';s.stroke='none';count++;
    }
    return count;
  }
  const api={parseQuadratic,outlineQuadratic,expandPatterns,normalizeBuses};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.pdfGeometry=api;
})();
