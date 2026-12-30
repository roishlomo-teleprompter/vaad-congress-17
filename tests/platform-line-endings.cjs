const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const probe=String.raw`
 const fs=require('node:fs'),path=require('node:path');
 const root=process.cwd(),mode=process.argv[1],original=fs.readFileSync;
 fs.readFileSync=function(file,...args){
   let value=original.call(this,file,...args);
   const name=String(file),inside=name.startsWith(root+path.sep);
   if(inside && /\.(?:cjs|xml|java|gradle|json|html|js|css|txt)$/.test(name)){
     let text=String(value).replace(/\r\n/g,'\n');
     if(mode==='crlf')text=text.replace(/\n/g,'\r\n');
     if(mode==='bad-text' && name===path.join(root,'www/index.html'))text=text.replace('</title>','X</title>');
     value=Buffer.isBuffer(value)?Buffer.from(text):text;
   }
   if(mode==='bad-binary' && name===path.join(root,'www/icon-192.png')){
     value=Buffer.from(value);value[0]^=1;
   }
   return value;
 };
 require('./tests/platform-isolation.cjs');
`;
for(const mode of ['lf','crlf','bad-text','bad-binary']){
 const r=spawnSync(process.execPath,['-e',probe,mode],{cwd:root,encoding:'utf8'});
 if(mode==='lf'||mode==='crlf')assert.equal(r.status,0,r.stderr);
 else {assert.notEqual(r.status,0);assert.match(r.stderr,/Unreviewed Android layout or business-logic change|Asset changed: icon-192.png/);}
}
console.log('PASS: platform checks accept LF and CRLF; real HTML and binary changes still fail');
