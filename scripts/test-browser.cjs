/* Optional interaction and responsive layout tests. Requires playwright with Chromium. */
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const local=pathToFileURL(resolve(__dirname,process.argv.includes('--standalone')?'../index.html':'../docs/index.html')).href;
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--disable-background-networking','--disable-sync','--disable-extensions','--no-first-run']});
try{
const page=await browser.newPage({viewport:{width:1340,height:920}});
page.setDefaultTimeout(4500);
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message)});
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.route(/^https?:\/\//,r=>{errors.push(r.request().url());return r.abort()});
const ev=fn=>page.evaluate(fn),click=s=>page.click(s),sel=(s,v)=>page.selectOption(s,String(v));
const goto=async v=>{await page.goto(local+'#'+v);await page.waitForSelector('main.view-'+v)};
async function save(b,n){
 const [d]=await Promise.all([page.waitForEvent('download'),click(b)]);
 const file=await fs.readFile(await d.path(),'utf8');
 if(n)assert.equal(file.trimEnd().split('\n').length,n);
 await d.delete();return file
}
const close=async()=>{await page.keyboard.press('Escape');await page.waitForSelector('dialog',{state:'hidden'})};
await page.goto(local);
await page.waitForSelector('.board');
assert.equal(await ev(()=>learn.frame.id),'l3r4');
assert.deepEqual(await ev(()=>$$('.allmap').map(m=>$$('.gateDial',m).length)),[16,16,16,16]);
// Both resources open separately, keeping the current draw in the Explorer.
assert.deepEqual(await ev(()=>$$('.learnintro .study-links a').map(a=>[a.href,a.target,a.relList.contains('noopener')])),[
 ['https://doi.org/10.31234/pfbgm','_blank',true],
 ['https://github.com/xingcheg/cmRNN','_blank',true]
]);
const initial=await ev(()=>learn.frame.probs.slice());
assert.equal(await ev(()=>learn.i),3);
// Detailed numerical checks stay in the test suite.
const checkHome=async()=>{
 assert.equal(await ev(()=>$$('#alllevels .update-equation').length),1);
 assert.equal(await ev(()=>$('.update-terms').textContent.replace(/\s/g,'')),'Memoryj←(1−Ratej)×Memoryj+Ratej×Targetj');
 assert.equal(await ev(()=>$('.update-decks').textContent),'j ∈ {A, B, C, D}');
 assert.deepEqual(await ev(()=>$$('.update-terms sub').map(el=>el.textContent)),Array(5).fill('j'));
 assert.deepEqual(await ev(()=>$$('#alllevels + #choicerules + .crosslinks a').map(link=>link.hash)),['#replay','#lab']);
 assert.equal(await ev(()=>$$('#unitjump,#detailfold,#memories,#rulegraph,#inside,#comparelevels,#levelprobs').length),0);
 assert(!await ev(()=>/inspect (?:values|numerical details)/i.test(main.textContent)));
};
await checkHome();
for(const name of ['event','ensemble','forecast']){
 await click('.board [data-help="'+name+'"]');
 assert(!await ev(()=>/inspect (?:values|numerical details)/i.test(dialog.textContent)));
 await close();
}
assert.equal(await ev(()=>$$('.board #diagramdeck,.board #diagramunit,.board .cell,.board .rulevalues,.board .outcomes').length),0);
assert.equal(await ev(()=>$$('#panoramas .plate').length),3);
const checkNoValues=async()=>assert(!/\d/.test(await ev(()=>$('.deckflow').innerText
  .replace($('.eventkey').innerText,'').replace(/\d+\.?\d*%/g,''))));
await checkNoValues();
const overview=async(l)=>{
 const check=await ev(()=>{
   const f=learn.frame,rows=$$('#ensemble .webrow');
   const ok=rows.every((row,d)=>f.rate[d].every((a,u)=>{
     const dial=$$('.gateDial',row)[u];
     if(!dial||Math.abs(parseFloat($('.sweep',dial).getAttribute('stroke-dasharray'))/100-a)>1e-12)return false;
     if($('.centre',dial).getAttribute('fill')!==inkLevel(f.target[d][u]))return false;
     return $$('.earlier i',row)[u].style.getPropertyValue('--inkvalue')===inkLevel(f.before[d][u])&&
       $$('.later i',row)[u].style.getPropertyValue('--inkvalue')===inkLevel(f.after[d][u])
   }));
   const rings=rows.filter((_,i)=>i!==f.a).map(row=>$('.dialrow',row).innerHTML);
   return [ok,rows.length,$$('#ensemble .gateDial').length,learn.r,...['event','self','others','carry'].map(x=>$$('#ensemble .via-'+x).length),new Set(rings).size,learn.i]
 });
 assert.deepEqual(check.slice(0,8),[true,4,4*check[3],check[3],4,l>1?4:0,l>2?12:0,4]);
 if(l===1)assert.equal(check[8],1);
 if(l===2&&check[9]===3&&[4,6].includes(check[3]))assert(check[8]>1)
};
await overview(3);
const checkChosen=async ()=>{
 const ok=await ev(()=>{
   const a=learn.frame.a;
   return $$('.allmap').every(graph=>{
     const l=+graph.dataset.rule;
     const wires=$$('.chosen-wire',graph),source=$('.source-dot',graph);
     const targets=l===1?[]:l===2?[a]:[0,1,2,3];
     const starts=[];
     return wires.length===targets.length&&wires.every((p,i)=>{
       if(!source||+p.dataset.from!==a||+p.dataset.to!==targets[i]||
         !p.classList.contains(targets[i]===a?'self-path':'other-path'))return false;
       // Every gold line must leave the memory itself in a distinct direction.
       const line=$('.rail',p),port=$$('.gatePort',graph)[targets[i]];
       const near=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)<.1;
       const at=c=>({x:c.cx.baseVal.value,y:c.cy.baseVal.value});
       const early=line.getPointAtLength(8);
       if(starts.some(q=>Math.hypot(q.x-early.x,q.y-early.y)<1))return false;
       starts.push(early);
       return near(line.getPointAtLength(0),at(source))&&near(line.getPointAtLength(line.getTotalLength()),at(port))
         &&$('.goldpulse',p).getAttribute('d')===line.getAttribute('d');
     })&&
       $$('.via-others',graph).filter(p=>+p.dataset.from===a).length===(l===3?3:0);
   })
 });
 assert(ok);
};
// The compact view uses only diamonds. The key and the expanded view
// share the six normalized inputs used by the gate calculation.
const checkEvents=async(chosen,gain,loss)=>{
 const view=await ev(()=>{
   const filled=node=>{
     const style=getComputedStyle($('path',node));
     return style.fill===style.stroke;
   };
   const vector=node=>$$('.vcell',node).map(c=>+c.dataset.value);
   const shades=node=>$$('.vcell',node).map(c=>getComputedStyle(c).backgroundColor);
   return {
     piles:$$('#drawface .drawpile').map(p=>p.dataset.pile),
     faceUp:$$('#drawface .topcard').map(t=>t.parentElement.dataset.pile),
     face:$('.payface > text').textContent,
     payoff:$$('.payface g rect').map(c=>getComputedStyle(c).fill),
     legend:$$('.keyentry .eventmark').map(filled),
     symbols:$$('.keyentry').map(k=>$$('.vcell',k).map(c=>c.textContent).join('')),
     keys:$$('.keyentry').map(vector),
     tones:$$('.keyentry').map(shades),
     maps:$$('.allmap').map(g=>$$('.pip .eventmark',g).map(filled)),
     rows:$$('#ensemble .eventwide').map(vector),
     colors:$$('#ensemble .eventwide').map(shades),
     expanded:$$('#ensemble .eventwide .eventmark').map(filled),
     status:$$('.keyentry .rolelabel').map(c=>c.textContent),
     pair:$$('.resultstamp i').map(c=>getComputedStyle(c).backgroundColor)
   }
 });
 const g=Math.fround(gain/100),l=Math.fround(loss/100);
 assert.deepEqual(view.piles,['A','B','C','D']);
 assert.deepEqual(view.faceUp,[view.piles[chosen]]);
 assert.equal(view.face,view.piles[chosen]);
 assert.deepEqual(view.payoff,view.pair);
 assert.deepEqual(view.legend,[true,false]);
 assert.deepEqual(view.symbols,['1GL000','0001GL']);
 assert.deepEqual(view.keys,[[1,g,l,0,0,0],[0,0,0,1,g,l]]);
 assert.deepEqual(view.status,['Chosen','Unchosen']);
 assert.deepEqual(view.tones[0].slice(0,3),view.tones[1].slice(3));
 assert.deepEqual(view.tones[0].slice(3),view.tones[1].slice(0,3));
 assert.deepEqual(view.tones[0].slice(1,3),view.pair);
 const status=[0,1,2,3].map(d=>d===chosen);
 assert.deepEqual(view.maps,[status,status,status,status]);
 assert.deepEqual(view.rows,status.map(on=>view.keys[on?0:1]));
 assert.deepEqual(view.colors,status.map(on=>view.tones[on?0:1]));
 assert.deepEqual(view.expanded,status);
 return view.pair;
};
// The example draws B twice in a row, with different losses.
const pileBounds=()=>ev(()=>$$('.drawpile').map(p=>{
 const {x,y,width,height}=p.getBoundingClientRect();return [x,y,width,height];
}));
const startPiles=await pileBounds();
for(const draw of [5,6]){
 await click('[data-time="'+draw+'"]');
 await checkEvents(1,100,draw===5?0:-1250);
 assert.deepEqual(await pileBounds(),startPiles);
 if(!await ev(()=>reduceMotion.matches)){
   assert.deepEqual(await ev(()=>$$('.drawpile').map(p=>p.getAnimations({subtree:true})
     .filter(a=>a.animationName==='turnTop').length)),[0,1,0,0]);
 }
}
await click('[data-time="3"]');
console.log('Fixed decks, repeated draws, selected top card and matching outcome colors passed.');
const dColors=await checkEvents(3,50,0);
await click('#traceevent');
assert.equal(await ev(()=>$('#traceevent').getAttribute('aria-pressed')),'true');
assert(await page.locator('#ensemble .eventwide').first().isVisible());
assert(!await page.locator('#ensemble .earlier').first().isVisible());
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),initial);
await click('[data-time="4"]');
const aColors=await checkEvents(0,100,-150);
assert.notEqual(aColors[0],dColors[0]);assert.notEqual(aColors[1],dColors[1]);
assert(await ev(()=>$('#ensemble').classList.contains('focusevent')));
await checkNoValues();
assert(await ev(()=>$$('.predrow strong').every(n=>n.classList.contains('sr'))));
const mixed=await ev(()=>learn.frame.probs.slice());
await click('#tracechosen');
assert.equal(await ev(()=>$('#traceevent').getAttribute('aria-pressed')),'false');
assert(await page.locator('#ensemble .earlier').first().isVisible());
await click('#traceevent');
assert.equal(await ev(()=>$('#tracechosen').getAttribute('aria-pressed')),'false');
await click('#traceevent');
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),mixed);
await click('[data-time="3"]');
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),initial);
const zeroAndScale=await ev(()=>{
 const host=document.createElement('div');
 host.hidden=true;$('.view-learn').append(host);
 try{
   const swatch=(g,l)=>{
     host.innerHTML=eventVector(drawEvent(g,l),true);
     return $$('.vcell.gain,.vcell.loss',host).map(n=>getComputedStyle(n).backgroundColor);
   };
   const magnitude=(key,idx)=>{
     const sizes=[...new Set(IGT_DATA.sessions.flatMap(s=>s[key]).map(Math.abs))].sort((a,b)=>a-b);
     let previous=-1;
     for(const size of sizes){
       const rgb=swatch(size,-size)[idx].match(/\d+/g).map(Number);
       const brightness=rgb.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
       if(brightness<=previous)return false;
       previous=brightness;
     }
     return true;
   };
   return [swatch(0,0),swatch(0,-150),magnitude('g',0),magnitude('l',1)];
 }finally{host.remove()}
});
assert.deepEqual(zeroAndScale,[[dColors[1],dColors[1]],[dColors[1],aColors[1]],true,true]);
assert.deepEqual(await ev(()=>[drawEvent(0,0).chosen,drawEvent(0,0).unchosen]),[[1,0,0,0,0,0],[0,0,0,1,0,0]]);
console.log('Filled/open diamonds, six event inputs, zero payoffs and color scale passed.');
await checkChosen();await click('#tracechosen');
assert.equal(await ev(()=>$('#tracechosen').getAttribute('aria-pressed')),'true');
for(const d of [0,1,2,3]){
 await click('[data-time="'+d+'"]');
 assert.equal(await ev(()=>learn.frame.a),d);await checkEvents(d,d<2?100:50,0);
 assert(await ev(()=>$('#ensemble').classList.contains('focuschosen')));
 await checkChosen()
}
await click('#tracechosen');
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),initial);
console.log('Chosen memory follows the draw. Self, other and mean paths and unchanged forecasts passed.');
await click('#topcompare');
await click('[data-rulejump="1"]');await overview(1);await checkChosen();assert(await ev(()=>$('#tracechosen').disabled));
await click('#traceevent');await checkEvents(3,50,0);
await click('#learning-rule [data-opt="2"]');await overview(2);await checkChosen();
assert(await page.locator('#ensemble .eventwide').first().isVisible());
await click('#traceevent');
await click('#learning-rule [data-opt="3"]');await overview(3);
assert.equal(await ev(()=>learn.i),3);
await checkHome();
console.log('Both diagram comparisons precede the two navigation links.');

// Replay the draw including its outcome, then verify the actual SVG geometry
// against the corresponding independently fitted models and mixture weights.
async function checkChoices(){
 const result=await ev(()=>{
   const {r,l,s,i,fit}=learn,w=Math.min(r,6),suffix=l+'r'+w;
   const expected=['l'+suffix,'x'+suffix+'d16','s'+suffix+'gru3'];
   const boards=$$('#choiceplates .decision');
   const close=(a,b)=>Math.abs(+a-b)<1e-9;
   const ids=boards.map(b=>b.dataset.fit);
   const ok=boards.every((b,j)=>{
     const id=expected[j],m=IGT.make(id,fit,true);
     for(let t=0;t<i;t++)m.step(index(s.a[t]),s.g[t],s.l[t]);
     const old=m.state().mix;
     m.step(index(s.a[i]),s.g[i],s.l[i]);
     const {h,mix,policies}=m.state(),p=m.forecast();
     const inputs=$$('.dmem rect',b),out=$$('.probfill',b);
     if(inputs.length!==4*w||out.length!==4||!inputs.every((q,k)=>q.getAttribute('fill')===inkLevel(h[Math.floor(k/w)][k%w])))return false;
     if(!out.every((q,k)=>close(q.getAttribute('width'),p[k]*82)))return false;
     if($$('.across',b).length!==(j===1?12:0))return false;
     if(j!==2)return $$('.direct',b).length===4&&$$('.softmax',b).length===1&&!$('.policy-gate',b);
     if($$('.policy-gate .gru',b).length!==1||$$('.mixpoint',b).length!==4||
        !$('.memory-pool',b)||!$('.gate-in',b)||!$('.gate-out',b)||$$('.shared',b).length!==2)return false;
     const bars=$$('.policyfill',b),rings=$$('.weights circle',b),parts=$$('.contributions rect',b);
     if(bars.length!==12||parts.length!==12||rings.length!==3||$$('.weights',b).length!==1)return false;
     const path=['.memory-pool','.gate-in','.gru','.gate-out','.weights'].map(s=>$(s,b).getBoundingClientRect());
     if(path.some((box,k)=>k>0&&path[k-1].right>=box.left))return false;
     if(!rings.every((arc,k)=>
        close(arc.style.getPropertyValue('--previous-arc').trim().split(' ')[0],old[k])&&
        close(arc.style.getPropertyValue('--previous-offset'),-sum(old.slice(0,k)))&&
        close(arc.getAttribute('stroke-dasharray').split(' ')[0],mix[k])&&
        close(arc.getAttribute('stroke-dashoffset'),-sum(mix.slice(0,k)))))return false;
     return bars.every((bar,k)=>{
       const d=Math.floor(k/3),u=k%3;
       return close(bar.getAttribute('width'),47*policies[u][d])&&
        close(parts[k].getAttribute('width'),82*policies[u][d]*mix[u])&&
        close(sum(parts.slice(3*d,3*d+3).map(el=>Number(el.getAttribute('width')))),82*p[d]);
     });
   });
   return {ok,ids,expected,matched:$('#choicewidth').hidden===(w===r),
     noLevelToggle:!$('#choicerules [data-opt]'),label:$('#choicedraw').textContent==='Draw '+(i+1)+' · '+s.a[i]};
 });
 assert.deepEqual(result.ids,result.expected);
 assert(result.ok&&result.matched&&result.noLevelToggle&&result.label);
}
await checkChoices();
await click('#replaychoice');
assert.deepEqual(await ev(()=>[$$('#choiceplates .flowing').length,learn.l,learn.i]),[3,3,3]);
if(!await ev(()=>reduceMotion.matches)){
 const ordered=await ev(()=>{
   const board=$('#choiceplates [data-rule="2"] .decision');
   board.click();
   const stages=['.gate-in .spark','.gru','.gate-out .spark','.weights circle','.shared .spark','.last .spark'];
   const timings=stages.map(s=>$(s,board).getAnimations()[0].effect.getComputedTiming());
   return timings.every((t,i)=>!i||t.delay>=timings[i-1].endTime-.01);
 });
 assert(ordered,'The GRU should update before policy weights and the final choice.');
 const error=await ev(()=>{
   const board=$('#choiceplates [data-rule="2"] .decision');
   board.click();
   const arcs=$$('.weights circle',board);
   const updates=board.getAnimations({subtree:true}).filter(a=>a.animationName==='reweight');
   if(updates.length!==3||arcs.length!==3)return Infinity;
   const {mix0,mix}=frameFor(3,board.dataset.fit);
   let error=0;
   for(const fraction of [0,.5,1]){
     updates.forEach(a=>{
       const {delay,duration}=a.effect.getTiming();
       a.pause();a.currentTime=delay+fraction*duration;
     });
     const weights=mix.map((w,k)=>mix0[k]*(1-fraction)+w*fraction);
     arcs.forEach((c,k)=>{
       const style=getComputedStyle(c);
       error=Math.max(error,Math.abs(parseFloat(style.strokeDasharray)-weights[k]),
         Math.abs(parseFloat(style.strokeDashoffset)+sum(weights.slice(0,k))));
     });
   }
   updates.forEach(a=>a.finish());
   return error;
 });
 assert(error<1e-5,'GRU animation does not match fitted weights: '+error);
}
await click('#choiceforward');await checkChoices();
assert.equal(await ev(()=>learn.i),4);
for(const v of [1,2,3]){
 await click('#learning-rule [data-opt="'+v+'"]');await checkChoices();
 assert.equal(await ev(()=>learn.l),v);
}
await click('#choiceback');await checkChoices();
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),initial);
console.log('Choice rules use the fitted memories, deck probabilities, policy weights and weighted contributions.');
// Check fitted gates and memory perturbations directly, without changing the displayed history.
for(const l of [1,2,3]){
 await click('#learning-rule [data-opt="'+l+'"]');
 await checkHome();await overview(l);await checkChosen();
 const check=await ev(()=>{
   const {frame:f,fit,r,s,i}=learn;
   let maxError=0;
   for(let d=0;d<4;d++)for(let u=0;u<r;u++){
     const {rate,target}=gateDetails(d,u);
     const updated=(1-rate)*f.before[d][u]+rate*target;
     maxError=Math.max(maxError,Math.abs(updated-f.after[d][u]),Math.abs(rate-f.rate[d][u]),Math.abs(target-f.target[d][u]));
   }
   const effect=source=>{
     const state=f.before.map(row=>row.slice());
     state[source][0]+=.5;
     const changed=IGT.probe(f.id,fit,state,f.a,s.g[i],s.l[i]);
     return [changed.rate[f.a][0]-f.rate[f.a][0],changed.target[f.a][0]-f.target[f.a][0],changed.h[f.a][0]-f.after[f.a][0]];
   };
   return {maxError,own:effect(f.a),other:effect((f.a+1)%4)};
 });
 assert(check.maxError<1e-10);
 if(l===1)assert(check.own.slice(0,2).every(v=>Math.abs(v)<1e-10));
 if(l===2)assert(Math.abs(check.own[0]-.06105356)<.00001);
 if(l<=2)assert(check.other.every(v=>Math.abs(v)<1e-10));
 if(l===3)assert(check.other.every((v,k)=>Math.abs(v-[.00104963,.01125765,.00980234][k])<.00001));
}
assert.deepEqual(await ev(()=>learn.frame.probs.slice()),initial);
console.log('Fitted rates, targets and the effects of own and other memories passed.');
await click('#learnsettings');await sel('#lessonwidth',6);await click('#applysettings');
assert.equal(await ev(()=>learn.frame.id),'l3r6');await overview(3);await checkChoices();
await click('#learnsettings');await sel('#lessonwidth',8);await sel('#lessonfold',4);await click('#applysettings');
assert.equal(await ev(()=>learn.frame.id),'l3r8');await overview(3);await checkHome();await checkChoices();
await click('#resetlearn');await sel('#speed',2);await click('#onedraw');
await page.waitForFunction(()=>!learn.playing&&learn.phase===3);
assert.equal(await ev(()=>learn.i),0);
await click('#playlearn');await page.waitForFunction(()=>learn.i===1&&learn.phase===1);await click('#playlearn');
assert.equal(await ev(()=>learn.playing),false);
await click('#prevdraw');await click('#nextdraw');await click('[data-time="14"]');assert.equal(await ev(()=>$('#nextdraw').disabled),true);
console.log('Learning diagram, steps, animation, fitted inputs and width changes passed.');
await goto('data');
assert.equal(await ev(()=>$$('#studies tbody tr').length),10);
assert((await save('#getdata',66526)).includes('IGT-150-1'));
for(let j=1;j<=10;j++){
 await sel('#study',j);await sel('#curvemodel',j%2?'s3r6gru3':'ann32');await click('#patterns [data-opt="1"]');await click('#patterns [data-opt="2"]');
 assert.equal(await ev(()=>stats[state.study].people.n),await ev(()=>traces(state.study).reduce((n,v)=>n+v.a.length,0)))
}
await sel('#study',1);await save('#getdata',1426);await click('#allstudies');
await goto('models');
assert.equal(await ev(()=>$$('.gainrow[data-id]').length),6);
assert.equal(await ev(()=>$('.gainrow[data-id="s3r6gru3"] b').textContent),'+0.072');
await sel('#flexr',2);await sel('#flexk',2);await sel('#flexd',8);
await click('.gainrow[data-id="x2r2d8"]');
assert.equal(await ev(()=>state.model),'x2r2d8');
await sel('#subset','all');
assert.equal(await ev(()=>$$('.modeltable tbody tr').length),114);
assert.equal(await ev(()=>$$('#scatter circle[data-id]').length),114);
await sel('#modelchoice','s3r6gru3');await sel('#comparison','bench8');
let weight=JSON.parse(await save('#weights'));assert.equal(weight.fits.length,5);assert.equal(weight.configuration.k,3);
await click('#table-measure [data-opt=history]');assert.equal(await ev(()=>$$('.modeltable tbody tr').length),115);
await click('#table-measure [data-opt=score]');await sel('#sortmodels','size');
await save('#getmodels',115);
await click('#generalization [data-opt="1"]');await click('#cmrnn-width [data-opt="3"]');
assert.equal(await ev(()=>$$('.interval').length),10);await save('#getloso',11);
await click('#generalization [data-opt="0"]');await click('#fitreplay');await page.waitForSelector('#participant');
console.log('Study filters, model tables, leave-one-study-out results and exports passed.');
const checkReplayPiles=async()=>{
 const checked=await ev(()=>{
   const s=replay.s,i=state.trial-1,deck=s.a[i],panel=$('#realoutcome');
   const [gain,loss]=[s.g[i],s.l[i]];
   const piles=$$('.drawpile',panel);
   return {
     order:piles.map(p=>p.dataset.pile).join(''),
     flipped:$$('.topcard',panel).map(t=>t.parentElement.dataset.pile),
     deck,face:$('.payface > text',panel).textContent,
     colors:$('.drawpiles',panel).getAttribute('style')===drawEvent(gain,loss).colors,
     amounts:$$('.outcomes strong',panel).map(el=>el.textContent),
     expected:[gain,loss,gain+loss].map(v=>points(v)),
     bounds:piles.map(p=>{const r=p.getBoundingClientRect();return [r.x,r.y+scrollY,r.width,r.height]})
   };
 });
 assert.equal(checked.order,'ABCD');
 assert.deepEqual(checked.flipped,[checked.deck]);
 assert.equal(checked.face,checked.deck);
 assert(checked.colors);
 assert.deepEqual(checked.amounts,checked.expected);
 return checked.bounds;
};
await sel('#study',1);
await sel('#participant','IGT-95-1');
const positions=await checkReplayPiles();
for(const draw of [8,9,12,13,14]){
 await page.fill('#drawnum',String(draw));await page.press('#drawnum','Enter');
 assert.deepEqual(await checkReplayPiles(),positions);
}
await click('#replayprev');await checkReplayPiles();
await click('#replaynext');await checkReplayPiles();
await ev(()=>{const range=$('#position');range.value='9';range.dispatchEvent(new Event('input'));});
assert.equal(await ev(()=>state.trial),9);
assert(!await ev(()=>!!$('#realoutcome .turning')));
await checkReplayPiles();
console.log('Fixed replay piles and observed payoffs match the recorded draw.');
await sel('#study',6);assert.equal(await ev(()=>replay.s.a.length),150);
await click('#randomperson');await click('#prevperson');await click('#nextperson');
await sel('#firstfit','s3r6gru3');await sel('#secondfit','stars2P1R');await click('#openfirst');
assert.equal(await ev(()=>$$('dialog table')[0].tBodies[0].rows.length),4);await close();
await click('#opensecond');await close();await sel('#secondfit','ann32');await click('#opensecond');await click('#fitted-run [data-opt="1"]');await close();
await sel('#firstfit','l3r6');await page.fill('#drawnum','119');await page.press('#drawnum','Enter');
assert.equal(await ev(()=>state.trial),119);
await click('#replayplay');await page.waitForFunction(()=>state.trial===120);await click('#replayplay');
await checkReplayPiles();await save('#replaycsv',151);await click('#tolearning');await page.waitForSelector('.board');
assert.deepEqual(await ev(()=>learn.frame.probs0),await ev(()=>replay.p[119].p));await overview(await ev(()=>learn.l));
assert.deepEqual(await ev(()=>learn.frame.probs),await ev(()=>replay.p[120].p));
await page.setViewportSize({width:390,height:844});
await page.waitForSelector('.strip.dense');const strip=await page.locator('.strip.dense').boundingBox();
await page.mouse.move(strip.x+2,strip.y+9);await page.mouse.down();await page.mouse.move(strip.x+strip.width-1,strip.y+9,{steps:6});await page.mouse.up();
assert.equal(await ev(()=>learn.i),149);await checkChoices();
await page.setViewportSize({width:320,height:852});
assert(await ev(()=>$('.choicejump').getBoundingClientRect().bottom>$('#replaychoice').getBoundingClientRect().top));
assert(await ev(()=>getComputedStyle($('#replaychoice')).fontSize!=='0px'));
await page.emulateMedia({reducedMotion:'reduce'});
await page.waitForFunction(()=>$$('.decision:disabled').length===3);
assert.equal(await ev(()=>$('#choicerules').getAnimations({subtree:true}).length),0);
await page.emulateMedia({reducedMotion:'no-preference'});
await page.waitForFunction(()=>$$('.decision:disabled').length===0);assert(await ev(()=>$('.strip.dense').scrollWidth<=$('.strip.dense').clientWidth+1));
await page.setViewportSize({width:1340,height:920});
await click('#timeorigin');assert(await ev(()=>$('#lessonfold').disabled));await sel('#lessonseq','demo');await click('#applysettings');
console.log('Held-out participant playback, policy weights and forecast alignment passed.');
await goto('lab');await click('#lab-metric [data-opt=odds]');
assert.deepEqual(await ev(()=>$$('.labtable tr td:last-child').slice(0,3).map(z=>z.textContent)),['0.000','0.000','+1.070']);
await click('#seqcards0 button');await click('#copyseq0');
assert(await ev(()=>lab.rows.every(z=>z.pair[0].odds===z.pair[1].odds)));
await page.fill('#sequence0','<bio>');assert(await ev(()=>$('#labcsv').disabled));await page.fill('#sequence0','acbadcad');await sel('#seqloss','-1250');await sel('#seqwidth',2);
await sel('#othermodel','gru32');await click('.moreseq');await close();await save('#labcsv',13);await click('#resetlab');
await goto('play');await sel('#limit',20);await sel('#gamefit','x1r4d32');await click('#reveal');
await click('.deal[data-d="0"]');await click('#watchgame');await page.waitForSelector('.board');assert.equal(await ev(()=>learn.s.a),'A');await checkChoices();
await goto('play');await click('#newround');await click('#startnew');assert.equal(await ev(()=>game.s.a.length),0);
for(let i=0;i<20;i++)await click('.deal[data-d="'+(i<10?0:3)+'"]');
assert.equal(await ev(()=>game.total),2000);assert.equal(await ev(()=>$$('.deal:disabled').length),4);
await save('#getround',21);await click('.playlog button[data-i="9"]');await page.waitForSelector('.board');assert.equal(await ev(()=>learn.i),9);
console.log('Custom histories, odds, game schedule and return to the diagram passed.');
for(const w of [320,390,660,768,820,920,1024,1440]){
  await page.setViewportSize({width:w,height:852});
  for(const v of ['learn','replay','data','models','lab','play','about']){
    await goto(v);
    assert(await ev(()=>document.body.scrollWidth<=innerWidth+1),'horizontal overflow on '+v+' at '+w);
    if(v==='learn')assert(await ev(()=>$('.update-rule').scrollWidth<=$('.update-rule').clientWidth+1),'equation overflow at '+w);
    assert(!await ev(()=>/\b(?:NaN|undefined|Infinity)\b/.test(main.textContent)),'missing value on '+v+' at '+w)
  }
}
await page.setViewportSize({width:390,height:854});await click('#menu');await click('nav a[href="#data"]');await page.waitForSelector('#curves');
assert.equal(await ev(()=>$('#nav').classList.contains('open')),false);
assert.deepEqual(errors,[]);
console.log('Responsive layouts and offline navigation passed.');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
