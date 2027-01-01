const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../www/index.html'),'utf8').replace(/\r\n/g,'\n');
const source=html.match(/^function refreshRecentResidents\([^]*?^\}/m)[0];
const section={style:{}},list={innerHTML:''},paid=new Map();let today='2027-01-01',dismissed={};
const ctx={CFG:{activeYear:2027},residents:[],MONTH_NAMES:['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'],isConfigured:()=>true,document:{getElementById:id=>id==='homeResidentsSection'?section:list},getPaidMonthsForResident:r=>paid.get(r.name)||new Set(),loadDismissedReminders:()=>dismissed,todayIsoLocal:()=>today,currentCalendarYear:()=>Number(today.slice(0,4)),escapeHtml2:x=>String(x)};
vm.createContext(ctx);vm.runInContext(source,ctx);
function resident(name,last){ctx.residents.push({name});if(last!==null)paid.set(name,new Set(Array.from({length:last+1},(_,i)=>i)));}
function render(date){today=date;ctx.refreshRecentResidents();return list.innerHTML;}
resident('יולי',5);resident('אוגוסט',6);resident('ללא היסטוריה',null);
assert.equal(render('2027-01-01'),'');assert.equal(section.style.display,'none');
assert.equal(render('2027-05-31'),'');
assert.match(render('2027-06-01'),/יולי/);assert.doesNotMatch(list.innerHTML,/אוגוסט|ללא היסטוריה/);
assert.match(render('2027-07-01'),/יולי/);assert.match(list.innerHTML,/אוגוסט/);assert.match(list.innerHTML,/חוב/);
assert.match(render('2027-07-31'),/אוגוסט/);
// Receipt covering the renewed period removes the old reminder immediately.
paid.set('יולי',new Set(Array.from({length:12},(_,i)=>i)));assert.doesNotMatch(render('2027-07-31'),/data-name="יולי"/);
// Absolute due-month keys keep a dismissal scoped to its year.
dismissed={'אוגוסט':'2027-08'};assert.doesNotMatch(render('2027-07-31'),/data-name="אוגוסט"/);
ctx.CFG.activeYear=2028;assert.match(render('2028-07-01'),/data-name="אוגוסט"/);
// December starts the next-January renewal window, including the year label.
ctx.residents=[{name:'שנתי'}];paid.set('שנתי',new Set(Array.from({length:12},(_,i)=>i)));dismissed={};ctx.CFG.activeYear=2027;
assert.equal(render('2027-11-30'),'');assert.match(render('2027-12-01'),/ינואר 2028/);assert.match(list.innerHTML,/data-nextdue="2028-01"/);assert.doesNotMatch(list.innerHTML,/undefined/);
// Legacy dismissed month values remain respected.
ctx.residents=[{name:'ישן'}];paid.set('ישן',new Set([0]));dismissed={'ישן':1};assert.equal(render('2027-01-01'),'');
console.log('PASS: month-before boundary, all upcoming residents, debt retention, new receipt, no history, year rollover and dismissal scope');
