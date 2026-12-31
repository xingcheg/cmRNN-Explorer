/* Verify a delivered copy offline using Node 18 or later. No source package needed. */
'use strict';
const assert=require('node:assert/strict');
for(const file of ['data','models','weights','summary','inference'])require('../docs/assets/'+file+'.js');
const {studies,sessions,loso}=IGT_DATA;
const defs=IGT.defs;
const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,a+' != '+b);
const good=p=>{assert(p.every(v=>Number.isFinite(v)&&v>=0&&v<=1));near(p.reduce((x,y)=>x+y,0),1)};
assert.equal(studies.length,10);assert.equal(loso.length,10);assert.equal(sessions.length,617);
assert.equal(new Set(sessions.map(s=>s.id)).size,617);
assert.equal(Object.keys(defs).length,114);
assert.equal(Object.values(IGT_WEIGHTS).reduce((s,v)=>s+v.length,0),650);
assert.equal(IGT_SUMMARY.length,11);
for(const s of sessions){
  assert.equal(s.a.length,s.g.length);assert.equal(s.l.length,s.g.length);
  assert(/^[ABCD]+$/.test(s.a));assert(s.g.every(v=>v>=0));assert(s.l.every(v=>v<=0));
  assert([0,1,2,3,4].includes(s.f));
}
let n=0;
for(let j=0;j<10;j++){
 const arr=sessions.filter(s=>s.s===j);
 const k=arr.reduce((a,s)=>a+s.a.length,0);n+=k;
 assert.equal(+loso[j].participants,arr.length);
 assert.equal(loso[j].study,studies[j]);assert.equal(+loso[j].trials*arr.length,k);
 assert.equal(IGT_SUMMARY[j+1].people.n,k)
}
assert.equal(n,66525);
let checked=0;
for(const m of IGT_MODELS){
 const w=IGT_WEIGHTS[m.id];assert.equal(w.length,m.runs*5);
 near(IGT_SUMMARY[0][m.id].score,m.score,.00005);
 near(IGT_SUMMARY.slice(1).reduce((a,g)=>a+g[m.id].n*g[m.id].score,0)/n,m.score,.00005);
 for(let fit=0;fit<w.length;fit++){
  const k=IGT.make(m.id,fit,true);
  for(const [c,g,l] of [[0,100,0],[1,100,-1250],[2,50,-25],[3,50,0],[0,100,-200]]){
    const p=k.forecast();good(p);const old=k.state();
    k.step(c,g,l);const z=k.state();good(k.forecast());
    if(m.kind==='level'){
      const same=IGT.probe(m.id,fit,old.h,c,g,l);
      const changed=old.h.map(r=>r.slice());changed[(c+1)%4][0]+=.7;
      const alternative=IGT.probe(m.id,fit,changed,c,g,l);
      const local=old.h.map(r=>r.slice());local[c][0]+=.4;
      const self=IGT.probe(m.id,fit,local,c,g,l);
      for(let d=0;d<4;d++){
        near(same.probs[d],k.forecast()[d]);
        for(let u=0;u<m.r;u++){
          const b=old.h[d][u],a=z.rate[d][u],t=z.target[d][u];
          assert(a>=0&&a<=1&&Math.abs(t)<=1);near(z.h[d][u],b+a*(t-b));near(same.h[d][u],z.h[d][u]);
          if(d===c&&m.l<=2){near(alternative.rate[d][u],a);near(alternative.target[d][u],t);near(alternative.h[d][u],z.h[d][u])}
          if(m.l===1){near(self.rate[d][u],a);near(self.target[d][u],t)}
          checked++
        }
      }
    }
    if(z.mix){good(z.mix);for(let d=0;d<4;d++)near(z.mix.reduce((t,v,i)=>t+v*z.policies[i][d],0),k.forecast()[d])}
  }
 }
}
function odds(id,s){const a=IGT.group(id);for(const d of s)a.step('ABCD'.indexOf(d),75,0);return a.score(0)-a.score(2)}
for(const level of [1,2,3]){
 const id='l'+level+'r6',v=odds(id,'ABCD')-odds(id,'ADCD');
 if(level<3)near(v,0);else near(v,1.069596483097083,1e-6)
}
console.log('Passed 10 studies, 617 participants, 66,525 draws, 114 configurations, 650 fits and',checked,'cell checks.');

