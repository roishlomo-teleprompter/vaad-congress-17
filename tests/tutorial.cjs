const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'www/index.html'),'utf8');
const nodes=new Map(),store=new Map(),writes=[];
let active=null,home=0,tours=0;
const node=id=>{if(!nodes.has(id)){const classes=new Set(),events={};nodes.set(id,{id,events,textContent:'',innerHTML:'',disabled:false,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)},focus(){active=this},addEventListener:(name,fn)=>events[name]=fn});}return nodes.get(id)};
const context={CFG:{email:'test@example.invalid',usageMode:'business'},document:{getElementById:node,addEventListener(){},get activeElement(){return active}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>{writes.push(k);store.set(k,v)},removeItem:k=>{writes.push(k);store.delete(k)}},showHomeScreen:()=>home++,tourStart:()=>tours++};
vm.createContext(context);
vm.runInContext(html.slice(html.indexOf("const QUICK_ONBOARDING_VERSION"),html.indexOf('function animateQuickOnboarding')),context);
const run=code=>vm.runInContext(code,context);
for(const mode of ['business','vaad']){
 const slides=run(`quickOnboardingSlides('${mode}')`);assert.equal(slides.length,6);
 for(let i=0;i<6;i++){run(`quickOnboardingAccount={email:CFG.email,mode:'${mode}',manual:true};quickOnboardingIndex=${i};renderQuickOnboarding()`);assert.equal((node('quickOnboardingFlow').innerHTML.match(/class="tutorial-stage"/g)||[]).length,3);assert.equal((node('quickOnboardingFlow').innerHTML.match(/<b aria-hidden="true">/g)||[]).length,2);assert.match(node('quickOnboardingVisual').innerHTML,/approved-onboarding.png/);}
}
run('quickOnboardingAccount=null;maybeShowQuickOnboarding(CFG.email,CFG.usageMode)');assert.equal(run('quickOnboardingAccount'),null);
run("markQuickOnboardingPending(CFG.email,CFG.usageMode);maybeShowQuickOnboarding(CFG.email,CFG.usageMode)");assert.equal(node('quickOnboarding').classList.contains('show'),true);
run('finishQuickOnboarding()');assert.equal(home,1);
const stored=JSON.stringify([...store]),writeCount=writes.length;
active=node('homeTourBtn');run('openTutorialChoice()');assert.equal(active,node('tutorialChoiceGuided'));
node('tutorialChoiceCancel').events.click();assert.equal(active,node('homeTourBtn'));assert.equal(tours,0);
run('openTutorialChoice()');node('tutorialChoiceGuided').events.click();assert.equal(tours,1);assert.equal(node('tutorialChoice').classList.contains('show'),false);
run('openTutorialChoice()');node('tutorialChoiceSlides').events.click();assert.equal(run('quickOnboardingIndex'),0);assert.equal(run('quickOnboardingAccount.manual'),true);
run('finishQuickOnboarding()');assert.equal(home,1);assert.equal(JSON.stringify([...store]),stored);assert.equal(writes.length,writeCount);
run('maybeShowQuickOnboarding(CFG.email,CFG.usageMode)');assert.equal(run('quickOnboardingAccount'),null);
for(const [name,hash] of Object.entries({'approved-onboarding.png':'61956f6064d24f20a5496e8bc723c6f97a221b10ef9871da89f0e50b3647ee00','approved-chooser.png':'d2cd4b69d34dfc334fba8757bc90027e4e99856d9966c5d6dfa8eac488fcae69'}))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'www/tutorial',name))).digest('hex'),hash,'Approved artwork must remain unchanged');
for(const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
console.log('PASS: tutorial choice dispatch/cancel, six slides in both modes, original approved artwork, manual replay preserves account state and first-run completion, inline JavaScript syntax');
