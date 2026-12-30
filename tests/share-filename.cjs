const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../www/index.html'),'utf8');
const nodes=new Map(),shares=[],downloads=[];
const ctx={lastPdfBlob:new Blob(['%PDF-test'],{type:'application/pdf'}),lastFileName:'רות עובד - ועד הבית - 30.12.2026.pdf',kabclickNative:true,File,Date,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{}},document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)},createElement:()=>({click(){downloads.push(this.download)}})},navigator:{canShare:()=>true,share:async p=>shares.push(p.files[0])},showMsg:()=>{}};
vm.createContext(ctx);
vm.runInContext(html.slice(html.indexOf("document.getElementById('downloadBtn').onclick="),html.indexOf('   GUIDED TOUR (first-visit walkthrough)')).replace(/\/\* ═[^]*$/,''),ctx);
(async()=>{
 for(const name of ['רות עובד - ועד הבית - 30.12.2026.pdf','לקוח - העסק שלי & שותפים - 30.12.2026.pdf']){
  ctx.lastFileName=name;ctx.kabclickNative=true;await nodes.get('downloadBtn').onclick();await nodes.get('shareBtn').onclick();assert.equal(shares.at(-1).name,name);assert.equal(shares.at(-2).name,name);assert.equal(shares.at(-1).type,'application/pdf');assert.equal(await shares.at(-1).text(),'%PDF-test');
  ctx.kabclickNative=false;await nodes.get('downloadBtn').onclick();assert.equal(downloads.at(-1),name);
 }
 ctx.lastPdfBlob=null;const count=shares.length;await nodes.get('shareBtn').onclick();assert.equal(shares.length,count);
 console.log('PASS: share and download use identical full Hebrew filenames, same PDF bytes/MIME, both native and browser download paths, no-PDF guard');
})().catch(e=>{console.error(e);process.exit(1)});
