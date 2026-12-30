const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const names=['addMonthsToIso','splitInstallmentAmounts','buildPaymentPlanSnapshot','paymentPlanIsValid'];
const code=names.map(n=>html.match(new RegExp('^function '+n+'\\([^]*?^\\}','m'))[0]).join('\n');
const fields={paymentFirstDate:{value:'2027-01-10'},paymentInstallmentCount:{value:'12'}};
const ctx={CFG:{usageMode:'vaad'},document:{getElementById:id=>fields[id]},selectedPay:'הוראת קבע',selectedPaymentPlanMode:'monthly',paymentNeedsScheduleChoice:()=>false,paymentUsesMonthlySchedule:()=>true,selectedServiceMonths:()=>Array(12).fill({key:'2027-01'}),receiptPaymentLabel:()=> 'הוראת קבע'};
vm.createContext(ctx);vm.runInContext(code,ctx);
let p=ctx.buildPaymentPlanSnapshot(1680,2027,1);
assert.equal(p.dates[0],'2027-01-10');assert.equal(p.dates[11],'2027-12-10');assert.equal(p.dates.filter(d=>d>'2026-12-30').length,12);assert.equal(p.dates.filter(d=>d>'2027-01-10').length,11);assert.equal(p.amounts.reduce((a,b)=>a+b),1680);
fields.paymentFirstDate.value='2027-01-31';p=ctx.buildPaymentPlanSnapshot(1680,2027,1);assert.equal(p.dates[1],'2027-02-28');assert.equal(p.dates[2],'2027-03-31');
fields.paymentFirstDate.value='2028-01-31';p=ctx.buildPaymentPlanSnapshot(1680,2028,1);assert.equal(p.dates[1],'2028-02-29');assert.equal(p.dates[2],'2028-03-31');
for(const mode of ['vaad','business']){
 ctx.CFG.usageMode=mode;
 for(const bad of ['', '2027-02-30','2027-13-01']){fields.paymentFirstDate.value=bad;assert.equal(ctx.paymentPlanIsValid(),false);assert.throws(()=>ctx.buildPaymentPlanSnapshot(1680,2027,1));}
 fields.paymentFirstDate.value='2027-12-10';assert.equal(ctx.paymentPlanIsValid(),true);p=ctx.buildPaymentPlanSnapshot(1680,2027,1);assert.equal(p.dates[1],'2028-01-10');
}
console.log('PASS: chosen start date, no early income, remaining installments, year boundaries, month-end recovery, leap year and invalid dates in both modes');
