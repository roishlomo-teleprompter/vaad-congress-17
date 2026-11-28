const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../www/index.html'),'utf8');
const backend=fs.readFileSync(require('path').join(__dirname,'../apps-script/Code.gs'),'utf8');
let rows,deleted,locked=false,fail=false;
const sheet={getDataRange:()=>({getValues:()=>rows}),deleteRow:n=>{if(fail)throw Error('write failed');deleted.push(n);rows.splice(n-1,1)}};
const context={SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush:()=>{}},LockService:{getScriptLock:()=>({tryLock:()=>{locked=true;return true},releaseLock:()=>{locked=false}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({email:'owner@test.com'})})}};
vm.createContext(context);vm.runInContext(backend,context);
function reset(){rows=[['Email','name'],['other@test.com','other'],['OWNER@test.com','first'],['owner@test.com','duplicate']];deleted=[];fail=false}
const request=(body)=>context.doPost({postData:{contents:JSON.stringify({action:'deleteAccount',accessToken:'valid',email:'owner@test.com',confirm:true,...body})}});
reset();assert.equal(request({email:'other@test.com'}).ok,false);assert.equal(deleted.length,0);
assert.equal(request({confirm:false}).ok,false);assert.equal(deleted.length,0);
assert.equal(request().deleted,true);assert.deepEqual(deleted,[4,3]);assert.equal(rows[1][0],'other@test.com');assert.equal(locked,false);
assert.equal(request().deleted,true,'retry is idempotent');
reset();fail=true;assert.equal(request().ok,false);assert.equal(locked,false);
context.UrlFetchApp.fetch=()=>({getResponseCode:()=>401});assert.equal(request().ok,false);
// Exercise the real UI orchestration with canceled and failed requests.
const extract=n=>html.match(new RegExp('^(?:async )?function '+n+'\\([^]*?^\\}', 'm'))[0];
let confirmed=false,requests=0,clears=0,signouts=0,reloads=0,reply={ok:true,deleted:true};
const ui={LICENSE_API_URL:'https://example.test',CFG:{email:'owner@test.com'},accessToken:'token',receiptIncomeRuns:new Map(),document:{getElementById:()=>({disabled:false,classList:{remove(){}}})},showAppConfirm:async()=>confirmed,showAppAlert:async()=>{},fetch:async()=>{requests++;return {ok:true,json:async()=>reply}},clearDeletedAccountStorage:()=>{clears++},signOut:()=>{signouts++},location:{reload:()=>{reloads++}}};
vm.createContext(ui);vm.runInContext('let accountDeletionBusy=false;\n'+extract('deleteCurrentAccount'),ui);
(async()=>{
 await ui.deleteCurrentAccount();assert.equal(requests,0);
 confirmed=true;reply={ok:false,message:'unsupported'};await ui.deleteCurrentAccount();assert.equal(clears,0);assert.equal(signouts,0);
 reply={ok:true};await ui.deleteCurrentAccount();assert.equal(clears,0,'generic success is insufficient');
 reply={ok:true,deleted:true};await ui.deleteCurrentAccount();assert.equal(clears,1);assert.equal(signouts,1);assert.equal(reloads,1);
 const storage={'kabklik_cfg::owner@test.com::business':'secret','kabklik_cfg::other@test.com::vaad':'keep','kabclick_offline_data_v1_owner@test.com_vaad_sheet':'secret','kabclick_quick_onboarding_v1::done::owner@test.com::vaad':'secret'};
 const sc={localStorage:{...storage,removeItem(k){delete this[k]},setItem(k,v){this[k]=v}},readReceiptIncomeQueue:()=>[{account:'owner@test.com'},{account:'other@test.com'}],RECEIPT_INCOME_QUEUE_KEY:'queue',REMINDER_DISMISS_KEY:'reminders',clearTokenCache(){},clearLicenseCache(){},clearLastEmail(){}};
 vm.createContext(sc);vm.runInContext(extract('clearDeletedAccountStorage'),sc);sc.clearDeletedAccountStorage('owner@test.com');assert.equal(sc.localStorage['kabklik_cfg::other@test.com::vaad'],'keep');assert(!sc.localStorage['kabklik_cfg::owner@test.com::business']);assert.equal(JSON.parse(sc.localStorage.queue)[0].account,'other@test.com');
 console.log('PASS account deletion: verified identity, mismatch/confirmation rejection, duplicate removal, retry, failures, cancellation, explicit acknowledgment and storage isolation');
})().catch(e=>{console.error(e);process.exit(1)});
