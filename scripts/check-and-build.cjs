/* Run the actual browser engine on each out-of-fold history and compare with the paper.
   Outputs compact pooled and study-level statistics. Raw reference arrays stay out of docs. */
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../docs/assets'),checks=path.resolve(process.argv[2]);
for(const n of ['data','models','weights','inference'])require(path.join(dir,n+'.js'));
const {sessions,studies}=IGT_DATA;
const ref=JSON.parse(fs.readFileSync(path.join(checks,'reference.json')));
const counts={};let errors=[];
const nums=Array.from({length:4},(_,i)=>i), zero=n=>Array(n).fill(0);
const groups=['All',...studies];
const books=groups.map(()=>({}));
const results=[];
const matrix=sessions.map(s=>[...s.a].map(c=>'ABCD'.indexOf(c)));
const patterns=['ABCD','ADCD','BAA','ABA','BCD'];
function pattern(a,t){
  const target=[];
  if(t>=4){
    const [u,v,w,x]=a.slice(t-4,t);
    if(new Set([u,v,w,x]).size===4)target.push([0,u]);
    if(v===x&&u!==w&&u!==x&&w!==x)target.push([1,u]);
  }
  if(t>=3){
    const [v,w,x]=a.slice(t-3,t);
    if(w===x&&v!==x)target.push([2,x]);
    if(v===x&&w!==x)target.push([3,x]);
    if(v!==w&&w!==x&&v!==x)target.push([4,6-v-w-x]);
  }
  return target;
}
const tags=matrix.map(a=>a.map((_,t)=>pattern(a,t)));
const targetNames={People:'people',L1:'l1r6',L2:'l2r6',L3:'l3r6',base:'stars2P1R',TMC:'revised'};
function summary(){return {n:0,ll:0,bins:[],deck:zero(4),pat:patterns.map(()=>[0,0]),repeat:0,transitions:0}}
function update(z,p,a,t,ll,pat){
  const b=t/10|0;
  if(!z.bins[b])z.bins[b]=[0,0,0,0,0];
  let bin=z.bins[b];
  for(let j=0;j<4;j++){bin[j]+=p[j];z.deck[j]+=p[j]}
  bin[4]++;z.n++;z.ll+=ll;
  for(const [type,d] of pat){z.pat[type][0]+=p[d];z.pat[type][1]++}
  if(t){z.repeat+=p[a[t-1]];z.transitions++}
}
let ix=0;
for(const m of [{id:'people',runs:1},...IGT_MODELS]){
  const {id}=m, table=groups.map(summary),kind=ref.tests[id];
  let truth;
  if(kind){const raw=fs.readFileSync(path.join(checks,id+'.bin'));truth=new Float64Array(raw.buffer,raw.byteOffset,raw.length/8)}
  let tix=0,maxdiff=0,delta=0,checksN=0;
  for(let i=0;i<sessions.length;i++){
    const s=sessions[i],a=matrix[i],N=a.length;
    const fits=id==='people'?[]:Array.from({length:m.runs},(_,j)=>IGT.make(id,s.f*m.runs+j));
    let sessLL=0;
    for(let t=0;t<N;t++,tix++){
      const d=a[t],p=[0,0,0,0];let ll=0;
      if(!fits.length)p[d]=1;
      for(let j=0;j<fits.length;j++){
        const f=fits[j],q=f.forecast();
        assert(Math.abs(q[0]+q[1]+q[2]+q[3]-1)<1e-10&&Math.min(...q)>=0);
        for(let k=0;k<4;k++)p[k]+=q[k]/fits.length;
        const log=Math.log(q[d]);
        ll+=log/fits.length;
        if(kind==='trials'){
          maxdiff=Math.max(maxdiff,Math.abs(log-truth[tix+66525*j]));
          checksN++;
        }
        f.step(d,s.g[t],s.l[t]);
      }
      update(table[0],p,a,t,ll,tags[i][t]);
      update(table[1+s.s],p,a,t,ll,tags[i][t]);sessLL+=ll;
    }
    if(kind==='sessions'){maxdiff=Math.max(maxdiff,Math.abs(sessLL-truth[i]));checksN++}
  }
  assert.equal(tix,66525);
  if(kind)assert.equal(checksN,truth.length);
  table.forEach((z,g)=>{
    z.score=100*z.ll/z.n;
    z.bins=z.bins.map(v=>[...v.slice(0,4).map(x=>x/v[4]),v[4]]);
    z.deck=z.deck.map(v=>v/z.n);z.repeat/=z.transitions;
    z.pat=z.pat.map(([v,n])=>[n?v/n:null,n]);
    delete z.ll; delete z.transitions;
    books[g][id]=z;
  });
  let deviation=id==='people'?0:Math.abs(table[0].score-m.score);
  const limit=kind==='trials'?0.0005:0.0001;
  if(!(maxdiff<limit&&deviation<0.00005))errors.push([id,maxdiff,deviation]);
  for(const r of ref.patterns.filter(row=>targetNames[row.model]===id)){
    const [v,n]=table[0].pat[patterns.indexOf(r.history)];
    const gap=Math.abs(v*100-Number(r.value));
    if(!(n===Number(r.trials)&&gap<1e-4))errors.push([id,r.history,gap,v,n]);
  }
  results.push({id,reference:m.score,calculated:table[0].score,difference:deviation,maxError:maxdiff,referenceUnit:kind||'aggregate',checks:checksN});
  if(++ix%10===0 || errors.at(-1)?.[0]===id)console.log(ix,id,table[0].score.toFixed(7),'max error',maxdiff.toPrecision(3));
}
fs.writeFileSync(path.join(checks,'comparison.json'),JSON.stringify(results,null,2));
console.log('Pattern estimates:',books[0].people.pat);
console.log('Inconsistencies:',errors.length,errors.slice(0,9));
assert.equal(errors.length,0);
const compact=JSON.stringify(books,(_,v)=>typeof v==='number'?Number(v.toFixed(9)):v);
fs.writeFileSync(path.join(dir,'summary.js'),'globalThis.IGT_SUMMARY='+compact+';\n');
console.log('Verified',IGT_MODELS.length,'configurations across',sessions.length,'participants and',ref.patterns.length,'published rates.');

