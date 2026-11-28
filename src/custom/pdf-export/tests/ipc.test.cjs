// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {registerExportIpc,validateExport}=require('../../../app/ipc/export.js');
const SVG='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>';
const PDF=Buffer.from('%PDF-1.4\n<< /Type /Page >>\n\x00\xff','latin1');
function setup(t,{cancel=false,fail=false}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ch-pdf-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const target=path.join(dir,'chosen.pdf');let call,rendered=0,asked;
  registerExportIpc({ipcMain:{handle:(_c,fn)=>{call=fn;}},dialog:{showSaveDialog:async opts=>{asked=opts;return {canceled:cancel,filePath:target};}},getMainWindow:()=>null,m:(_k,f)=>f,getBookmarks:()=>({dialogOpts:o=>o,captureSave(){}}),defaultDir:()=>dir,renderPdf:async s=>{rendered++;assert.equal(s,SVG);if(fail)throw Error('print failed');return PDF;}});
  return {target,call:()=>call({},'pdf',[{name:'Desk.pdf',text:SVG}]),get rendered(){return rendered;},get asked(){return asked;}};
}
test('PDF IPC accepts a safe output basename but no arbitrary destination',()=>{
  assert.ok(validateExport('pdf',[{name:'Desk.pdf',text:SVG}]));
  for(const name of ['../Desk.pdf','C:/Desk.pdf','NUL.pdf','Desk.svg'])assert.equal(validateExport('pdf',[{name,text:SVG}]),null);
});
test('save dialog chooses the destination and writes PDF bytes unchanged',async t=>{
  const r=setup(t);assert.equal((await r.call()).ok,true);assert.equal(r.rendered,1);assert.deepEqual(r.asked.filters[0].extensions,['pdf']);assert.deepEqual(fs.readFileSync(r.target),PDF);
});
test('cancellation does not invoke the converter',async t=>{const r=setup(t,{cancel:true});assert.equal(await r.call(),null);assert.equal(r.rendered,0);assert.ok(!fs.existsSync(r.target));});
test('conversion failure preserves a previously existing destination',async t=>{const r=setup(t,{fail:true});fs.writeFileSync(r.target,'old');const res=await r.call();assert.equal(res.ok,false);assert.match(res.error,/print failed/);assert.equal(fs.readFileSync(r.target,'utf8'),'old');});
