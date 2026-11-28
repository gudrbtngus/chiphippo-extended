// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {parseQuadratic,outlineQuadratic}=require('../geometry.js');
const {printOptions,verifyChromiumPdf,renderPdf}=require('../index.cjs');
const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Page >>\nendobj\n%%EOF');
test('parse exactly the upstream quadratic syntax, including exponents',()=>{
  assert.deepEqual(parseQuadratic('M -1 0 Q 0.5 2 1e1 3'),[[-1,0],[.5,2],[10,3]]);
  assert.equal(parseQuadratic('M 0 0 L 1 1'),null);
  assert.equal(parseQuadratic('M 0 0 Q 1 2 3 4 L 2 0'),null);
});
test('straight and retracing butt strokes have finite outlines',()=>{
  assert.equal(outlineQuadratic([[0,0],[0,5],[0,10]],4),'M -2 0 L -2 10 L 2 10 L 2 0 Z');
  assert.equal(outlineQuadratic([[0,0],[0,10],[0,0]],4),'M 2 5 L 2 0 L -2 0 L -2 5 Z');
  assert.equal(outlineQuadratic([[0,0],[0,0],[0,0]],4),'');
});
test('sharp noncollinear bus stroke is finite, closed and bounded',()=>{
  const d=outlineQuadratic([[0,0],[.01,5],[.02,1]],16);
  assert.ok(d.startsWith('M '));assert.ok(d.endsWith(' Z'));assert.ok(!/NaN|Infinity/.test(d));
  const ns=d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  assert.ok(Math.min(...ns)>-9&&Math.max(...ns)<12);
  assert.throws(()=>outlineQuadratic([[0,0],[1,1],[0,0]],-1),/width/);
});
test('printing uses CSS pixels converted to inches without margins',()=>{
  assert.deepEqual(printOptions({width:192,height:96}).pageSize,{width:2,height:1});
  assert.equal(printOptions({width:192,height:96}).preferCSSPageSize,true);
  assert.throws(()=>printOptions({width:Infinity,height:96}));
});
test('reject raster, absent PDF and multiple pages',()=>{
  assert.equal(verifyChromiumPdf(pdf),pdf);
  for(const s of ['bad','%PDF-1.4 /Type /Pages','%PDF-1.4 /Type /Page /Type /Page','%PDF-1.4 /Type /Page /Subtype /Image'])assert.throws(()=>verifyChromiumPdf(Buffer.from(s)));
});
function windowRig({fail=false}={}) {
  const events=[];
  class BrowserWindow {
    constructor(opts){events.push(['window',opts]);this.destroyed=false;this.webContents={
      setWindowOpenHandler(){},on(){},session:{setPermissionRequestHandler(){},setPermissionCheckHandler(){},webRequest:{onBeforeRequest(){}}},
      executeJavaScript:async code=>{events.push(['prepare',code]);if(fail)throw Error('test fail');return {width:192,height:96};},
      printToPDF:async opts=>{events.push(['print',opts]);return pdf;}
    };}
    async loadFile(file){events.push(['load',file]);}
    isDestroyed(){return this.destroyed;}
    destroy(){this.destroyed=true;events.push(['destroy']);}
  }
  return {BrowserWindow,events};
}
test('native Electron adapter uses an isolated window and always disposes it',async()=>{
  const rig=windowRig();assert.equal(await renderPdf('<svg/>',rig),pdf);
  assert.deepEqual(rig.events.map(x=>x[0]),['window','load','prepare','print','destroy']);
  assert.equal(rig.events[0][1].webPreferences.sandbox,true);
  assert.equal(rig.events[0][1].webPreferences.nodeIntegration,false);
  assert.equal(rig.events[0][1].show,false);
  assert.equal(rig.events[2][1],'globalThis.preparePdf("<svg/>")');
  const broken=windowRig({fail:true});await assert.rejects(renderPdf('<svg/>',broken),/test fail/);assert.equal(broken.events.at(-1)[0],'destroy');
});
