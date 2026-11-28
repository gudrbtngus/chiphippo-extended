// SPDX-License-Identifier: GPL-3.0-or-later
// Optional real Electron smoke test. Run with the project's existing Electron.
'use strict';
const {app}=require('electron');
const fs=require('node:fs');
const {renderPdf}=require('../index.cjs');
app.whenReady().then(async()=>{
  const [input,output]=process.argv.slice(2);
  if(!input||!output)throw Error('Usage: electron custom/pdf-export/tests/smoke-electron.cjs input.svg output.pdf');
  const data=await renderPdf(fs.readFileSync(input,'utf8'));
  fs.writeFileSync(output,data,{flag:'wx'});
  console.log(`PDF exported (${data.length} bytes): ${output}`);
  app.exit(0);
}).catch(err=>{console.error(err);app.exit(1);});
