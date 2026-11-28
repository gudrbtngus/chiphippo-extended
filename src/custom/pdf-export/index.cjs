// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const path=require('node:path');
const PRINT_PAGE=path.join(__dirname,'print.html');
const MAX_BYTES=32*1024*1024;
function printOptions({width,height}) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width>18001||height>18001)throw Error('Invalid PDF page dimensions');
  return {pageSize:{width:width/96,height:height/96},preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,margins:{top:0,bottom:0,left:0,right:0},scale:1};
}
// Chromium/Skia emits ordinary, uncompressed page and image dictionaries.
// This is a conservative sanity check for that producer, not a general PDF
// parser. Refuse unexpected pagination and recognizable image XObjects.
function verifyChromiumPdf(data) {
  if(!Buffer.isBuffer(data)||data.length<5||data.subarray(0,5).toString()!=="%PDF-")throw Error("Chromium returned no PDF");
  const structure=data.toString("latin1");
  if((structure.match(/\/Type\s*\/Page\b/g)||[]).length!==1)throw Error("PDF export expected exactly one page");
  if(/\/Subtype\s*\/Image\b/.test(structure))throw Error("Chromium rasterized part of this drawing; use SVG export instead");
  return data;
}
async function renderPdf(svg,{BrowserWindow} = require('electron')) {
  if(typeof svg!=='string'||Buffer.byteLength(svg,'utf8')>MAX_BYTES)throw Error('Invalid or oversized SVG for PDF export');
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true,backgroundThrottling:false,partition:'chiphippo-pdf-export'}});
  let timer;
  const work=async()=>{
    const contents=win.webContents;
    contents.setWindowOpenHandler(()=>({action:'deny'}));
    contents.on('will-navigate',e=>e.preventDefault());
    contents.on('will-redirect',e=>e.preventDefault());
    contents.session.setPermissionRequestHandler((_c,_p,cb)=>cb(false));
    contents.session.setPermissionCheckHandler(()=>false);
    // The dedicated session has no access to the network. Local print-page
    // files and data URLs are all the renderer needs.
    contents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,cb)=>cb({cancel:true}));
    await win.loadFile(PRINT_PAGE);
    const dimensions=await contents.executeJavaScript(`globalThis.preparePdf(${JSON.stringify(svg)})`);
    return verifyChromiumPdf(await contents.printToPDF(printOptions(dimensions)));
  };
  try {
    return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PDF rendering timed out')),60000);})]);
  } finally {clearTimeout(timer);if(!win.isDestroyed())win.destroy();}
}
module.exports={renderPdf,printOptions,verifyChromiumPdf};
