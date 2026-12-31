'use strict';
const $=(q,at=document)=>at.querySelector(q), $$=(q,at=document)=>[...at.querySelectorAll(q)];
const main=$('main'),dialog=$('#modal'),tip=$('#tip');
const DATA=globalThis.IGT_DATA, sessions=DATA.sessions, models=IGT_MODELS, defs=IGT.defs, stats=IGT_SUMMARY;
const decks=['A','B','C','D'],cols=['#506571','#9c543f','#44658c','#775b89'];
// Lighter deck colors for marks on white. Keep the darker inks for text and badges.
const chartCols=['#60978e','#be7453','#5882af','#9272a9'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=x=>Math.round(x).toLocaleString('en-US'),fix=(x,d=2)=>(Math.abs(x)<.5*10**(-d)?0:x).toFixed(d).replace('-','−');
const sign=(x,d=2)=>(x>=.5*10**(-d)?'+':'')+fix(x,d),pct=(x,d=1)=>x==null?'—':fix(x*100,d)+'%';
const points=v=>v===0?'0':(v>0?'+':'−')+number(Math.abs(v));
const clamp=(a,x,b)=>Math.max(a,Math.min(b,x)), sum=z=>z.reduce((x,y)=>x+y,0), approx=(x,y)=>Math.abs(x-y)<1e-7;
const best=p=>p.indexOf(Math.max(...p));
const index=c=>'ABCD'.indexOf(c);
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const studyNames=['All 10 studies',...DATA.studies.map(s=>({Steingroever2011:'Steingroever (2011)',SteingroverInPrep:'Steingrover (in prep.)'}[s]||s))];
const traces=s=>sessions.filter(t=>!s||s===t.s+1).sort((a,b)=>a.s-b.s||a.id.localeCompare(b.id,'en',{numeric:true}));
const byId=id=>sessions.find(s=>s.id===id);
const state={page:'',study:0,session:'IGT-95-1',trial:12,model:'l3r6',compare:'stars2P1R'};
let deactivate=()=>{},resizeView=()=>{};
const paths={
play:'<path fill="currentColor" stroke="none" d="M5 4.2q0-2.6 2.4-1.4l13.1 7.9q2 1.3 0 2.6L7.4 21.2Q5 22.4 5 19.8Z"/>',
pause:'<rect x="5" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="15" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
next:'<path d="m8 5 7 7-7 7"/>',prev:'<path d="m16 5-7 7 7 7"/>',back:'<path d="M20 12H4m7 7-7-7 7-7"/>',
right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',external:'<path d="M5 19 19 5H7m12 0v12"/>',
refresh:'<path d="M3.5 4v5h5"/><path d="M4 9a8.2 8.2 0 1 1 0 6.4"/>',
sliders:'<path d="M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3v.2"/>',
close:'<path d="m6 6 12 12M18 6 6 18"/>',
repeat:'<path d="m16 3 4 4-4 4m4-4H8a5 5 0 0 0-5 5m5 9-4-4 4-4m-4 4h12a5 5 0 0 0 5-5"/>',
people:'<circle cx="9" cy="7" r="3.3"/><path d="M2 20v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2m0-16a3.5 3.5 0 0 1 0 6m2 4c3.2 1 4 3 4 6"/>',
stack:'<path d="M12 3 2 8l10 5 10-5-10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
cards:'<rect x="9" y="3" width="12" height="17" rx="2"/><path d="m6 6-3 .7Q1 7 2 9l3 11q.4 1.6 2.3 1l2.4-.7M15 9l2 2.5-2 2.5-2-2.5z"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3"/>',
check:'<path d="m4 12 5 5L20 6"/>',
shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-1.6 4-3m4-6c1.3-2 2-3 4-3h3m-4-4 4 4-4 4"/>',
edit:'<path d="M14 5 5 14l-1 6 6-2L20 7q1-1-1-3t-3-1L14 5l4 4"/>',
link:'<path d="m10 14 4-4M8 10 5 13a4 4 0 0 0 6 6l3-3m2-2 3-3a4 4 0 0 0-6-6l-3 3"/>',
move:'<path d="M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5"/>',
plus:'<path d="M12 4v16M4 12h16"/>',
timeline:'<path d="M3 4v16h18M6 15l4-6 5 3 5-7"/>',
book:'<path d="M12 6C8 3 4 4 2 4v14c4-1 7 0 10 2 3-2 6-3 10-2V4c-2 0-6-1-10 2v14"/>',
cursor:'<path d="M4 3l6 17 3-7 7-3Z"/>',
};
function icon(key,size=18){return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" stroke-width="1.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]}</svg>`}
function iconBtn(id,key,label,extra=''){return `<button class="iconbtn ${extra}" id="${id}" aria-label="${label}" title="${label}">${icon(key)}</button>`}
function badge(i){return `<span class="key" style="--deck:${cols[i]}">${decks[i]}</span>`}
function opts(list,value){return list.map(a=>{const [key,label]=Array.isArray(a)?a:[a,a];return `<option value="${esc(key)}"${String(key)===String(value)?' selected':''}>${esc(label)}</option>`}).join('')}
function select(id,label,options,classes=''){
  return `<label class="picker ${classes}"><span class="sr">${esc(label)}</span><select id="${id}" aria-label="${esc(label)}">${options}</select>${icon('down',15)}</label>`;
}
function filterStudy(id='study',s=state.study){return select(id,'Study',opts(studyNames.map((s,i)=>[i,s]),s),'study-picker')}
function field(label,content){return `<div class="field"><span class="label">${label}</span>${content}</div>`}
function tabs(id,items,sel,extra=''){return `<div class="seg ${extra}" id="${id}" role="group" aria-label="${id.replaceAll('-',' ')}">${items.map(([k,t])=>`<button type="button" data-opt="${k}" aria-pressed="${String(sel)===String(k)}">${t}</button>`).join('')}</div>`}
function onTabs(id,callback){$('#'+id).onclick=e=>{let b=e.target.closest('[data-opt]');if(!b)return;$$('button',b.parentElement).forEach(t=>t.setAttribute('aria-pressed',t===b));callback(b.dataset.opt)}}
function onClick(id,fn){const node=$('#'+id);if(node)node.onclick=fn}
function onChange(id,fn){const node=$('#'+id);if(node)node.onchange=e=>fn(e.target.value)}
function notice(text){$('#status').textContent=text}
function showDialog(title,html){
  dialog.innerHTML=`<div class="dialoghead"><h2 id="modal-title">${title}</h2>${iconBtn('closemodal','close','Close')}</div><div class="modalbody">${html}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;onClick('closemodal',()=>dialog.close());
}
function floatTip(e,text){
  tip.innerHTML=text;tip.hidden=false;
  const rect=tip.getBoundingClientRect();
  tip.style.left=clamp(8,e.clientX+14,innerWidth-rect.width-8)+'px';
  tip.style.top=clamp(8,e.clientY+16+rect.height<innerHeight?e.clientY+16:e.clientY-rect.height-12,innerHeight-rect.height-8)+'px';
}
function hideTip(){tip.hidden=true}
function intro(kicker,title,summary,controls=''){return `<div class="intro"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p class="lead">${summary}</p></div>${controls?`<div class="controls">${controls}</div>`:''}</div>`}
function pill(text){return `<span class="pill">${text}</span>`}
const colorFamily={level:'#4c659c',bench:'#636579',x:'#b36d4b',s:'#866399',cognitive:'#977537',gru:'#58948c',ann:'#b15d78'};
const families={level:'cmRNN L1–L3',bench:'cmRNN benchmark',x:'cmRNN-X',s:'cmRNN-S',cognitive:'Cognitive models',gru:'GRU',ann:'Memory-ANN'};
const family=m=>colorFamily[m.kind]?m.kind:'cognitive';
const gateNames={gru:'recurrent',ff:'feedforward',fixed:'fixed'};
function config(m){
  if(!m.r)return '';
  if(['ann','gru'].includes(m.kind))return `H=${m.r}`;
  return `R=${m.r}`+(m.d?` · d=${m.d}`:'')+(m.k?` · K=${m.k} · ${gateNames[m.gate]}`:'');
}
function nameOf(id){
  const m=defs[id];return id==='people'?'Observed choices':m.label+(m.r?' · '+config(m):'');
}
function modelPicker(id,value,allowPeople=false,label='Model'){
  const groups=Object.entries(families).map(([group,title])=>{
    const items=models.filter(m=>family(m)===group).map(m=>[m.id,nameOf(m.id)]);
    return `<optgroup label="${title}">${opts(items,value)}</optgroup>`
  }).join('');
  return select(id,label,(allowPeople?opts([['people','Observed choices']],value):'')+groups,'modelpicker')
}
const references=['l1r6','l2r6','l3r6','bench8','x3r6d16','s3r6gru3','stars2P1R','stars1P1R','vse','orl','revised','gru32','ann32'];
function saveFile(name,body,type){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type}));
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function csv(name,rows){saveFile(name+'.csv',rows.map(row=>row.map(v=>v==null?'':/[,"\n]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v).join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8')}
function historySteps(t,o){for(let i=0;i<o;i++)t.net.step(index(t.s.a[i]),t.s.g[i],t.s.l[i])}
function sessionPred(s,id,fold=s.f){
  const net=IGT.group(id,fold),out=[];
  let ll=0;
  for(let i=0;i<s.a.length;i++){
    let a=index(s.a[i]),p=net.forecast(),lp=net.score(a);
    ll+=lp;out.push({p,lp,ll});net.step(a,s.g[i],s.l[i]);
  }
  return out;
}
function miniHistory(seq){return `<span class="history" aria-label="${seq}">${[...seq].map(c=>badge(index(c))).join('')}</span>`}
function compareBars(prob,base,actual=-1){
  return decks.map((d,i)=>`<div class="pbar" style="--deck:${chartCols[i]}">${badge(i)}<div class="rowtracks"><i style="width:${100*prob[i]}%"></i>${base?`<i style="width:${100*base[i]}%"></i>`:''}</div><div class="right nums"><b>${pct(prob[i])}</b>${base?`<span>${pct(base[i])}</span>`:''}</div>${i===actual?`<span class="hit" title="Observed deck">${icon('check',14)}</span>`:''}</div>`).join('');
}
function labelModel(m){
  const level=['','Event only','Own memory','Interacting memories'][m.l]||'';
  return ({level:level,bench:'AdamW benchmark',x:level+' · Cross-deck readout',s:level+' · Policy mixture',gru:'One shared hidden state',ann:'Value and habit modules',stars:m.id==='stars2P1R'?'Two policies, one learning rate':'One policy, one learning rate',vse:'Value plus sequential exploration',orl:'Outcome-representation learning',rev:'Three choice-history terms'})[m.kind];
}
function sectionHead(title,desc='',right=''){return `<div class="panelhead"><div><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div>${right}</div>`}
