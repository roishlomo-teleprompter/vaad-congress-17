const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createRequire}=require('node:module');
const cliRoot=path.dirname(require.resolve('@capacitor/cli/package.json'));
const cliRequire=createRequire(path.join(cliRoot,'dist/util/template.js'));
const {extractTemplate}=cliRequire(path.join(cliRoot,'dist/util/template.js'));
const assets=path.join(cliRoot,'assets');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kabclick-template-test-'));
 try{
  const archives=fs.readdirSync(assets).filter(n=>n.endsWith('.tar.gz'));
  assert(archives.includes('android-template.tar.gz'));
  assert(archives.includes('ios-spm-template.tar.gz'));
  for(const archive of archives){
   const target=path.join(dir,archive.replace('.tar.gz',''));
   await extractTemplate(path.join(assets,archive),target);
   assert(fs.readdirSync(target).length>0,'Empty extracted template: '+archive);
  }
  console.log('PASS: Capacitor CLI extracts all '+archives.length+' shipped Android/iOS templates with patched tar');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exit(1)});
