/* cmRNN Explorer. Forward inference for the IGT. No training or remote requests.
   Matrices are row-major. The exposed API forecasts BEFORE consuming an outcome. */
(function(root){
'use strict';
const zeros=n=>new Float64Array(n), four=()=>zeros(4);
const sigmoid=x=>1/(1+Math.exp(-x));
function norm(z){
  let m=-Infinity;for(let k=0;k<z.length;k++) if(z[k]>m)m=z[k];
  let s=0;for(let k=0;k<z.length;k++){z[k]=Math.exp(z[k]-m);s+=z[k]}
  for(let k=0;k<z.length;k++)z[k]/=s;
  return z;
}
function add(out,x,W,offset=0){
  let t=offset*out.length;
  for(let i=0;i<x.length;i++){
    const xi=x[i];
    for(let j=0;j<out.length;j++)out[j]+=xi*W[t++];
  }
  return out;
}
function dot(a,b,start=0){
  let s=0;for(let j=0;j<a.length;j++)s+=a[j]*b[j+start];return s;
}
function gate(out,h,x,y,rate,target){
  const n=h.length;
  for(let j=0;j<n;j++){
    const z=sigmoid(x[j]+y[j]),r=sigmoid(x[j+n]+y[j+n]);
    const v=Math.tanh(x[j+2*n]+r*y[j+2*n]);
    out[j]=v+z*(h[j]-v);
    if(rate){rate[j]=1-z;target[j]=v}
  }
}
function heads(m,p,inspect,initial){
  const R=m.r,L=m.l, W=3*R, B=m.kind==='bench', X=m.kind==='x', S=m.kind==='s';
  const rows=()=>Array.from({length:4},()=>zeros(R));
  let h=rows(),next=rows(),g=p.g0?.slice(),alphas=inspect?rows():null,tau=inspect?rows():null;
  for(let j=0;j<4;j++)h[j].set(initial?initial[j]:p.h0.slice(j*R,j*R+R));
  const mx=zeros(R),sum=zeros(R),other=zeros(R),x=zeros(W),y=zeros(W),ex=X?zeros(m.d):null;
  const probs=four(),temp=four(),feat=zeros(2*R);
  let mixture=null,components=null;
  function totals(){
    for(let j=0;j<R;j++)sum[j]=h[0][j]+h[1][j]+h[2][j]+h[3][j];
  }
  function neighbours(i){for(let j=0;j<R;j++)other[j]=(sum[j]-h[i][j])/3;return other}
  function forecast(){
    if(S){
      mixture=p.a.slice();
      if(m.gate!=='fixed'){
        totals();
        for(let j=0;j<R;j++){
          feat[j]=sum[j]*0.25;
          feat[j+R]=Math.max(h[0][j],h[1][j],h[2][j],h[3][j]);
        }
        let u=add(p.bg.slice(),feat,p.Wg);
        if(m.gate==='gru'){
          let v=add(p.bhg.slice(),g,p.Ug);
          gate(g,g,u,v);
          add(mixture,g,p.V);
        }else add(mixture,u.map(Math.tanh),p.V);
      }
      norm(mixture);probs.fill(0);
      if(inspect)components=[];
      for(let k=0;k<m.k;k++){
        for(let i=0;i<4;i++)temp[i]=dot(h[i],p.w,k*R)+p.b[k*4+i];
        norm(temp);
        if(inspect)components.push(Array.from(temp));
        for(let i=0;i<4;i++)probs[i]+=mixture[k]*temp[i];
      }
    }else{
      if(X)totals();
      for(let i=0;i<4;i++){
        probs[i]=dot(h[i],p.w)+p.b[i];
        if(X){
          ex.set(p.bias);add(ex,h[i],p.U);add(ex,neighbours(i),p.V);
          for(let j=0;j<m.d;j++)probs[i]+=Math.tanh(ex[j])*p.v[j];
        }
      }
      norm(probs);
    }
    return probs;
  }
  function update(a,gain,loss){
    if(B||L===3)totals();
    for(let i=0;i<4;i++){
      const t=i===a?0:W*3;
      for(let j=0;j<W;j++)x[j]=p.bx[j]+p.Wx[t+j]+gain*p.Wx[t+W+j]+loss*p.Wx[t+2*W+j];
      y.set(p.bh);
      if(L!==1){
        add(y,h[i],p.Wh);
        if(B||L===3){
          add(x,neighbours(i),p.Wx,6);
          add(x,h[a],p.Wx,6+R+(!B&&a!==i?R:0));
        }else if(i===a) add(x,h[a],p.Wx,6);
      }
      gate(next[i],h[i],x,y,inspect?alphas[i]:null,inspect?tau[i]:null);
    }
    const old=h;h=next;next=old;
  }
  function state(){
    const copy=v=>v?.map(row=>Array.from(row));
    return {h:copy(h),rate:copy(alphas),target:copy(tau),mix:mixture?.slice(),policies:components};
  }
  return {forecast,update,state};
}
function gru(m,p){
  const h=p.h0.slice(),ev=zeros(6),z=four(),v=zeros(m.r*3),u=zeros(m.r*3);
  return {
    forecast(){
      for(let i=0;i<4;i++)z[i]=p.b[i]+dot(h,p.V,i*m.r);
      return norm(z);
    },
    update(a,g,l){
      ev.fill(0);ev[a]=1;ev[4]=g;ev[5]=l;
      u.set(p.bx);v.set(p.bh);
      gate(h,h,add(u,ev,p.Wx),add(v,h,p.Wh));
    },
    state:()=>({hidden:h.slice()})
  };
}
// Memory-ANN. Adapted for JavaScript and split gain/loss inputs in the IGT.
// Copyright 2024 DeepMind Technologies Limited. Apache-2.0, see ../LICENSE-Apache.txt.
function memory(m,p){
  const h=zeros(m.r),v=zeros(m.r),value=four().fill(.5),habit=four().fill(.5),
    vh=zeros(3+m.r),hh=zeros(4+m.r),f=sigmoid(p.f[0]),z=four();
  return {
    forecast(){
      for(let i=0;i<4;i++)z[i]=value[i]+habit[i];return norm(z);
    },
    update(a,g,l){
      vh[1]=g;vh[2]=l;vh.set(v,3);hh.fill(0,0,4);hh[a]=1;hh.set(h,4);
      v.set(p.bv);add(v,vh,p.wv);
      h.set(p.bh);add(h,hh,p.wh);
      for(let j=0;j<m.r;j++){v[j]=Math.tanh(v[j]);h[j]=Math.tanh(h[j])}
      for(let i=0;i<4;i++)value[i]=a===i?dot(v,p.uv)+p.cv[0]:value[i]*(1-f)+f*.5;
      habit.set(p.ch);add(habit,h,p.uh);
    },
    state:()=>({value:Array.from(value),habit:Array.from(habit)})
  }
}
function orl(m,p){
  const [ar,ap,k,bf,bp]=p.t,ev=four(),freq=four(),stay=four(),z=four();
  return {
    forecast(){
      for(let i=0;i<4;i++)z[i]=ev[i]+bf*freq[i]+bp*stay[i];return norm(z)
    },
    update(a,g,l){
      let net=Math.fround(g+l),c=net>=0?ar:ap,b=net>=0?ap:ar,sg=Math.sign(net);
      ev[a]+=c*(net-ev[a]);
      for(let i=0;i<4;i++){
        freq[i]+=(i===a?c:b)*((i===a?sg:-sg/3)-freq[i]);
        stay[i]=(i===a?1:stay[i])/(1+k);
      }
    },
    state:()=>({value:Array.from(ev),frequency:Array.from(freq),persistence:Array.from(stay)})
  }
}
function vse(m,p){
  const [theta,delta,alpha,phi,beta]=p.t,C=3**beta-1;
  const value=four(),explore=four().fill(phi),z=four();
  return {
    forecast(){
      for(let i=0;i<4;i++)z[i]=C*(value[i]+explore[i]);return norm(z)
    },
    update(a,g,l){
      const u=g**theta-(-l)**theta;
      for(let i=0;i<4;i++){
        value[i]=value[i]*delta+(i===a?u:0);
        explore[i]=i===a?0:explore[i]+alpha*(phi-explore[i]);
      }
    },
    state:()=>({value:Array.from(value),exploration:Array.from(explore)})
  }
}
function stars(m,p){
  const t=p.t,single=t.length===7,rev=m.kind==='rev';
  const [alpha,phi,xi,lambda]=t,w=four(),trace=four(),stay=four(),leave=four(),enter=four(),other=four();
  let last=-1,k=0,loss=0,prior=single?0:sigmoid(t[10]),hist=[];
  const p01=sigmoid(t[11]),p10=sigmoid(t[12]),pp=[four(),four()],prob=four();
  return {
    forecast(){
      const miss=rev&&hist.length===3&&new Set(hist).size===3?6-hist[0]-hist[1]-hist[2]:-1;
      for(let i=0;i<4;i++){
        const tr=rev?Math.fround(Math.log((1+(last===i?stay[i]:enter[i]))/(3+(last===i?leave[i]:other[i])))):0;
        for(let h=0;h<(single?1:2);h++){
          let j=4+3*h;
          let z=w[i]*t[j]+(i===last?k*t[j+1]-loss*t[j+2]:0);
          if(rev)z+=Math.fround(trace[i])*t[13+h]+(i===miss?t[15+h]:0)+tr*t[17+h];
          pp[h][i]=z;
        }
      }
      norm(pp[0]);if(single)return pp[0];
      norm(pp[1]);for(let i=0;i<4;i++)prob[i]=(1-prior)*pp[0][i]+prior*pp[1][i];return prob;
    },
    update(a,g,l){
      if(!single)prior=p01+prior*pp[1][a]/prob[a]*(1-p10-p01);
      const net=g+l;
      loss=net<0?1:0;
      for(let i=0;i<4;i++){
        w[i]*=1-(a===i?alpha:phi);
        if(rev){
          trace[i]=i===a?0:p.rho[0]*trace[i]+(1-p.rho[0]);
          if(last>=0)(last===i?(i===a?stay:leave):(i===a?enter:other))[i]++;
        }
      }
      w[a]+=(net>0?1:0)-lambda*loss;
      k=last===a?1+(1-xi)*k:1;
      last=a;if(rev){hist.push(a);if(hist.length>3)hist.shift()}
    },
    state:()=>({value:Array.from(w),mix:single?[1]:[1-prior,prior],policies:pp.slice(0,single?1:2).map(r=>Array.from(r))})
  }
}
const types={bench:heads,level:heads,x:heads,s:heads,gru,ann:memory,stars,rev:stars,vse,orl};
const defs=Object.fromEntries(root.IGT_MODELS.map(m=>[m.id,m]));
function make(id,idx,inspect=false){
  const m=defs[id],p=root.IGT_WEIGHTS[id][idx];
  if(!m||!p)throw Error('Missing model or fit: '+id);
  const inst=types[m.kind](m,p,inspect);
  let prev=null;
  // Cache the current prediction. A policy gate advances only once per draw.
  function forecast(){if(!prev)prev=inst.forecast();return prev}
  function step(a,g,l){
    forecast();
    inst.update(a,Math.fround(g/100),Math.fround(l/100));prev=null;
  }
  function state(){forecast();return inst.state()}
  return {forecast,step,state};
}
function group(id,fold=null,inspect=false,run=null){
  const n=defs[id].runs;
  const indices=fold==null?Array.from({length:5*n},(_,i)=>i):run!=null?[fold*n+run]:Array.from({length:n},(_,i)=>fold*n+i);
  const fits=indices.map(i=>make(id,i,inspect));
  function forecast(){
    const z=four();
    for(const f of fits){
      const p=f.forecast();for(let i=0;i<4;i++)z[i]+=p[i]/fits.length;
    }
    return Array.from(z);
  }
  function step(a,g,l){for(const f of fits)f.step(a,g,l)}
  function score(a){let v=0;for(const f of fits)v+=Math.log(f.forecast()[a])/fits.length;return v}
  return {forecast,step,score,fits};
}
// A one-step intervention for the learning diagram. It never mutates a session.
function probe(id,idx,initial,a,gain,loss){
  const m=defs[id];if(m.kind!=='level')throw Error('Probe requires an L1, L2 or L3 fit');
  const net=heads(m,root.IGT_WEIGHTS[id][idx],true,initial);
  net.update(a,Math.fround(gain/100),Math.fround(loss/100));
  return {...net.state(),probs:Array.from(net.forecast())};
}
root.IGT={defs,make,group,probe};
})(globalThis);
