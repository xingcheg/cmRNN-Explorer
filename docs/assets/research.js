'use strict';
// Study data and predictions all use the same draw-level denominators.
const studyView={source:'people',pattern:0,hide:new Set(),block:0};
const modelView={generalize:false,width:6,filter:'references',sort:'score',metric:'score',ref:'stars2P1R'};
function setStudy(k){
  state.study=+k;
  const selected=traces(state.study);
  if(!selected.some(s=>s.id===state.session)){
    state.session=selected[0].id;state.trial=1;
  }
}
function stat(label,value,detail=''){
  return `<div class="stat"><span>${label}</span><strong class="nums">${value}</strong>${detail?`<small>${detail}</small>`:''}</div>`;
}
function studyCSV(){
  const rows=[['study','session_id','scheme','test_fold','draw','deck','gain','loss','net']];
  for(const s of traces(state.study))for(let i=0;i<s.a.length;i++)rows.push([DATA.studies[s.s],s.id,s.scheme,s.f+1,i+1,s.a[i],s.g[i],s.l[i],s.g[i]+s.l[i]]);
  csv('IGT-'+(DATA.studies[state.study-1]||'617'),rows)
}
function dataPage(){
  const group=stats[state.study],n=group.people.n,subset=traces(state.study),all=!state.study;
  const lens=[...new Set(subset.map(s=>s.a.length))].sort((a,b)=>a-b);
  main.innerHTML=intro('Iowa gambling task','Study data','Explore choices across ten studies. Compare what participants did with what a model predicted from the same histories.',filterStudy()+`<button class="btn" id="getdata">${icon('download',16)} Trials CSV</button>`)+
  `<section class="panel statsline">
    ${stat('Participants',number(subset.length),all?'Across 10 studies':studyNames[state.study])}
    ${stat('Recorded draws',number(n),lens.join(' / ')+' per participant')}
    ${stat('Repeat choices',pct(group.people.repeat),'Same deck as the previous draw')}
    ${stat('Decks C + D',pct(group.people.deck[2]+group.people.deck[3]),'Share of all choices')}
  </section>
  <div class="grid-data spaced">
    <section class="panel">
      ${sectionHead('Choices over time','Deck share in blocks of ten draws.',modelPicker('curvemodel',studyView.source,true,'Choice curves'))}
      <div id="curves"></div>
      <p class="hint" id="curvenote"></p>
    </section>
    <section class="panel" id="historypanel"></section>
  </div>
  <section class="panel spaced">
    ${sectionHead('The ten studies','Choose a study to filter the charts or open one of its sessions.',`<button class="link" id="allstudies">Show all studies ${icon('refresh',15)}</button>`)}
    <div class="tablewrap"><table id="studies"><thead><tr><th>Study</th><th>People</th><th>Draws per person</th><th>Total draws</th><th>Scheme</th><th>Deck share · A / B / C / D</th><th></th></tr></thead>
    <tbody>${DATA.studies.map((s,j)=>{
      const part=traces(j+1),b=stats[j+1].people;
      return `<tr class="${j+1===state.study?'selected':''}"><td><button class="link studyfocus" data-s="${j+1}">${studyNames[j+1]}</button></td><td>${part.length}</td><td>${[...new Set(part.map(x=>x.a.length))].join(' / ')}</td><td>${number(b.n)}</td>
      <td>${[...new Set(part.map(x=>x.scheme))].join(', ')}</td>
      <td><div class="stacked" title="${decks.map((d,i)=>d+' '+pct(b.deck[i])).join('  ')}">${decks.map((d,i)=>`<span style="--deck:${cols[i]};width:${100*b.deck[i]}%">${d}<span class="sr"> ${pct(b.deck[i])}</span></span>`).join('')}</div></td>
      <td><button class="link studyreplay" data-s="${j+1}" aria-label="Replay ${studyNames[j+1]}">Replay ${icon('right',15)}</button></td></tr>`
    }).join('')}</tbody></table></div>
    <p class="hint">Payoff schemes follow the source study index. The CSV contains the recorded trials for your selection. Data from <a href="https://doi.org/10.5334/jopd.ak" target="_blank" rel="noopener">Steingroever et al. (2015)</a>, shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. <a href="#about">Data and methods →</a></p>
  </section>`;
  const choose=k=>{setStudy(k);studyView.block=0;dataPage();window.scrollTo(0,0)};
  onChange('study',choose);
  onChange('curvemodel',x=>{studyView.source=x;drawChoices()});
  onClick('getdata',studyCSV);onClick('allstudies',()=>choose(0));
  $$('.studyfocus').forEach(b=>b.onclick=()=>choose(b.dataset.s));
  $$('.studyreplay').forEach(b=>b.onclick=()=>{setStudy(b.dataset.s);go('replay')});
  resizeView=drawChoices;drawChoices();drawHistory();
}
function drawChoices(){
  const src=studyView.source;
  const data=stats[state.study][src],bins=data.bins,N=bins.length;
  const end=Math.max(...traces(state.study).map(s=>s.a.length));
  const W=Math.max(230,$('#curves').clientWidth),H=W>430?248:215,L=40,R=13,T=15,B=31;
  const maxY=Math.min(1,Math.ceil(Math.max(...bins.flatMap(b=>b.slice(0,4)))*10+0.4)/10);
  const x=i=>L+(W-L-R)*i/(N-1),y=v=>T+(H-T-B)*(1-v/maxY);
  const interval=i=>(1+i*10)+'–'+Math.min(end,10*(i+1));
  const guides=Array.from({length:Math.round(maxY*10)+1},(_,i)=>i/10).filter((v,i)=>maxY<=.6||i%2===0);
  let content=guides.map(v=>`<line class="gridline" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${pct(v,0)}</text>`).join('');
  const skip=Math.max(1,Math.ceil((N-1)*28/(W-L-R)));
  for(let i=0;i<N;i++)if(i===0||i===N-1||(!(i%skip)&&i<N-1-(skip-1)*.65))content+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${Math.min(10*(i+1),end)}</text>`;
  if(N>10&&!state.study)content+=`<line x1="${x(9.5)}" x2="${x(9.5)}" y1="${T}" y2="${H-B}" stroke="#bec6d6" stroke-dasharray="3 3"/>`;
  decks.forEach((d,i)=>{
    if(studyView.hide.has(i))return;
    content+=`<polyline fill="none" stroke="${chartCols[i]}" stroke-width="2.55" stroke-linejoin="round" points="${bins.map((v,j)=>x(j)+','+y(v[i])).join(' ')}"/>`+
      bins.map((v,j)=>`<circle cx="${x(j)}" cy="${y(v[i])}" r="${W>400?3.6:2.75}" fill="${chartCols[i]}" stroke="white" stroke-width="1.3"/>`).join('');
  });
  $('#curves').innerHTML=`<div class="decklegend">${decks.map((d,i)=>`<button style="--deck:${chartCols[i]}" aria-pressed="${!studyView.hide.has(i)}" data-deck="${i}"><i></i>Deck ${d}</button>`).join('')}</div>
  <svg class="plot" id="choiceplot" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Deck choice shares by final draw in each block">${content}<g id="hair"></g></svg>
  <div class="readout" id="readout"></div><input class="chart-range" id="whichblock" type="range" aria-label="Draw block" min="0" max="${N-1}" value="${Math.min(studyView.block,N-1)}">`;
  function read(j){
    j=studyView.block=clamp(0,j,N-1);$('#whichblock').value=j;
    const b=bins[j];
    $('#hair').innerHTML=`<line x1="${x(j)}" x2="${x(j)}" y1="${T}" y2="${H-B}" stroke="#818c9f" stroke-dasharray="2 3"/>`+decks.map((d,i)=>studyView.hide.has(i)?'':`<circle r="5.3" cx="${x(j)}" cy="${y(b[i])}" stroke="${chartCols[i]}" fill="white" stroke-width="2.4"/>`).join('');
    $('#readout').innerHTML=`<span><b>Draws ${interval(j)}</b><small>${number(b[4])} observations</small></span>`+decks.map((d,i)=>`<span class="nums" style="color:${cols[i]}">${d} <b>${pct(b[i])}</b></span>`).join('');
  }
  read(studyView.block);
  $('#whichblock').oninput=e=>read(+e.target.value);
  $('#choiceplot').onpointermove=e=>read(Math.round((e.clientX-e.currentTarget.getBoundingClientRect().left-L)*(N-1)/(W-L-R)));
  $('#choiceplot').onpointerdown=$('#choiceplot').onpointermove;
  $$('.decklegend button').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.deck,z=studyView.hide;z.has(i)?z.delete(i):z.size<3?z.add(i):z.clear();drawChoices()
  });
  $('#curvenote').textContent=(src==='people'?'The plot shows observed deck choices. ':'Each point averages held-out forecasts before the choice. ')+(state.study?'Labels mark the last draw of each block.':'After draw 100, only the 98 longer sessions contribute.');
}
const contrasts=[
  ['Return to a deck','After four draws, does a player return to the first deck more often after sampling all three alternatives?',[0,1]],
  ['Repeat a choice','How often do people repeat A after two consecutive visits, compared with two separated visits?',[2,3]],
  ['Complete the set','After visiting three different decks, how often do people try the remaining deck?',[4]]
];
function drawHistory(){
  const [title,question,which]=contrasts[studyView.pattern],z=stats[state.study].people.pat;
  const vals=which.map(i=>z[i][0]);
  $('#historypanel').innerHTML=sectionHead('Choice patterns','Observed next choices')+tabs('patterns',[[0,'Return'],[1,'Repeat'],[2,'Complete']],studyView.pattern)+
    `<h3>${title}</h3><p>${question}</p>
    <div class="patlist">${which.map(i=>{
      const [v,n]=z[i];
      return `<div class="patrow"><div class="row">${miniHistory(['ABCD','ADCD','BAA','ABA','BCD'][i])}${icon('right',16)}${badge(0)}<b>${pct(v)}</b></div><div class="track"><span style="width:${100*v}%"></span></div><small>${number(n)} eligible draws</small></div>`
    }).join('')}</div>
    ${vals.length===2&&vals.every(v=>v!=null)?`<div class="difference">Difference <strong>${sign(100*(vals[0]-vals[1]),1)} pp</strong></div>`:''}
    <p class="hint">Letters here stand for any distinct decks, with A as the deck of interest. Observed payoffs vary. <a href="#lab">Try fixed payoffs →</a></p>`;
  onTabs('patterns',v=>{studyView.pattern=+v;drawHistory()})
}

const descriptions={
  level:m=>['','Only the current event sets learning rates and targets.','Each deck can also use its own memory to set learning rates and targets.','Memories can interact during learning through the other decks’ mean memory and the chosen deck’s memory.'][m.l]+' A shared linear rule scores each deck separately, with a bias for each deck.',
  bench:()=> 'The benchmark cmRNN uses interactions during learning and a linear choice rule. It shares the chosen-deck signal across decks and was fit with AdamW.',
  x:m=>'The L'+m.l+' learning rule feeds a nonlinear choice rule. For each deck, a layer of '+m.d+' units combines its own memory with the mean of the other three.',
  s:m=>'The L'+m.l+' learning rule supplies '+m.k+' linear policies. '+({gru:'A recurrent gate uses the memory summaries and its previous state to mix their predictions.',fixed:'A fitted set of constant weights mixes their predictions.',ff:'A feedforward gate mixes their predictions from the current memory summaries.'}[m.gate]),
  ann:()=> 'Separate recurrent modules track rewards and actions. The choice rule combines a value and a habit signal for each deck.',
  gru:()=> 'A gated recurrent unit stores the history of choices, gains and losses in one shared state and maps that state to four choice scores.',
  stars:m=>m.id==='stars2P1R'?'Two choice policies share a value-learning rule. A latent Markov state allows participants to switch policies across draws.':'A single policy links learned values, recent repetition and losses to choices.',
  rev:()=> 'The two-policy STARS-RL choice rule adds a recency trace, a term for completing a set of decks and a term for past choice transitions.',
  vse:()=> 'Value plus sequential exploration combines the value of past outcomes with an exploration bonus that builds between visits to a deck.',
  orl:()=> 'Outcome-representation learning models expected outcomes, how often gains and losses occur, and a tendency to repeat recent choices.'
};
function filterModels(){
  const f=modelView.filter;
  return f==='references'?references.map(id=>defs[id]):models.filter(m=>f==='all'||f===family(m));
}
function modelScore(id){return stats[state.study][id].score}
function modelCSV(){
  csv('IGT-models-'+(DATA.studies[state.study-1]||'617'),[
    ['sample','model_id','model','configuration','parameters','runs_per_fold','participants','draws','log_likelihood_per_100','reference','difference_vs_reference','p_A','p_B','p_C','p_D','repeat','after_ABCD','after_ADCD','after_BAA','after_ABA','after_BCD','parent_model','gain_vs_parent','gain_vs_parent_95_low','gain_vs_parent_95_high'],
    ...models.map(m=>{
      const v=stats[state.study][m.id];
      const parent=m.gainCI?'l'+m.l+'r'+m.r:null;
      return [DATA.studies[state.study-1]||'Pooled',m.id,m.label,config(m),m.n,m.runs,traces(state.study).length,v.n,v.score,modelView.ref,v.score-modelScore(modelView.ref),...v.deck,v.repeat,...v.pat.map(p=>p[0]),parent,parent?v.score-modelScore(parent):null,...(!state.study&&parent?m.gainCI:[null,null])]
    })
  ])
}
function modelPage(){
  if(modelView.generalize){studyValidation();return}
  const n=stats[state.study].people.n;
  if(!filterModels().some(m=>m.id===state.model))modelView.filter='all';
  main.innerHTML=intro('Five-fold cross-validation','Model comparison','How well does each model predict choices for new participants? Compare held-out predictions on '+number(n)+' draws from '+number(traces(state.study).length)+' people.',filterStudy()+`<button class="btn" id="getmodels">${icon('download',16)} Scores CSV</button>`)+
  validationSwitch()+`<div class="modelgrid">
    <section class="panel viewplot">
      ${sectionHead('Prediction and model size','Log likelihood per 100 draws · higher is better',select('subset','Models in chart and table',opts([['references','13 selected models'],['all','All 114 models'],...Object.entries(families)],modelView.filter)))}
      <div id="scatter"></div>
      <div class="plotcaption">Trainable parameters · log scale</div><div id="familykey"></div>
    </section>
    <section class="panel detail" id="modeldetails"></section>
  </div>
  <section class="panel spaced" id="choiceflex"></section>
  <section class="panel spaced" id="leaderboard"></section>
  <div class="crosslinks">
    <a href="#lab"><span>${icon('cards',21)}Test a choice history</span><span>Compare predictions after two controlled sequences.</span>${icon('right',20)}</a>
    <a href="#about"><span>${icon('book',21)}How the scores were computed</span><span>Learn about held-out participants, folds and model fits.</span>${icon('right',20)}</a>
  </div>`;
  onChange('study',k=>{setStudy(k);modelPage()});
  onClick('getmodels',modelCSV);toggleValidation();
  onChange('subset',v=>{modelView.filter=v;let arr=filterModels();if(!arr.find(m=>m.id===state.model))state.model=arr[0].id;refreshModels()});
  resizeView=drawScatter;refreshModels();drawFlex();
}
function pickConfig(id,scroll=false){
  state.model=id;
  if(!filterModels().some(m=>m.id===id)){modelView.filter='all';$('#subset').value='all'}
  refreshModels();hideTip();
  if(scroll)$('#modeldetails').scrollIntoView({block:'center',behavior:reduceMotion.matches?'instant':'smooth'});
}
function refreshModels(){
  drawScatter();modelDetails();scoreTable();
}
function drawScatter(){
  const box=$('#scatter'),arr=filterModels(),W=Math.max(box.clientWidth,230),H=W>430?293:257;
  const T=17,L=43,R=19,B=28;
  const ns=arr.map(m=>m.n),vs=arr.map(m=>modelScore(m.id)),vmin=Math.min(...vs),vmax=Math.max(...vs),s=vmax-vmin;
  const step=[.05,.1,.2,.5,1,2,3,4,5,8,10].find(v=>s<5.5*v)||15;
  const lo=Math.floor((vmin-step*.23)/step)*step,hi=Math.ceil((vmax+step*.23)/step)*step;
  const xmin=Math.log(Math.min(...ns))-.17,xmax=Math.log(Math.max(...ns))+.21;
  const x=n=>L+(W-L-R)*(Math.log(n)-xmin)/(xmax-xmin),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const ticks=[5,10,20,50,100,200,500,1000,2000,4000];
  let svg='',last=-100;
  for(const n of ticks){
    const u=x(n);if(u<L||u>W-R||u-last<(W<440?44:37))continue;
    svg+=`<text x="${u}" y="${H-7}" text-anchor="middle">${n>=1000?n/1000+'k':n}</text>`;last=u;
  }
  for(let j=0;j<=(hi-lo)/step+.001;j++){
    const v=lo+step*j;
    svg+=`<line class="gridline" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-7}" y="${y(v)+4}" text-anchor="end">${fix(v,step<1?1:0)}</text>`
  }
  let pts=arr.map(m=>({m,c:colorFamily[family(m)],px:x(m.n),py:y(modelScore(m.id)),sel:m.id===state.model})).sort((a,b)=>a.sel-b.sel);
  const labelled=new Set(['stars2P1R','revised','gru32','ann32','l1r6','l2r6','l3r6','vse']);
  const areas=[];
  for(const {m,c,px,py,sel} of pts){
    if(sel)svg+=`<circle cx="${px}" cy="${py}" r="10" stroke="${c}" stroke-width="1.5" fill="white"/>`;
    svg+=`<circle data-id="${m.id}" cx="${px}" cy="${py}" r="${sel?6.5:arr.length>30?4.7:5.9}" fill="${c}" stroke="white" stroke-width="1.4" opacity="${sel?1:.88}"/>`;
    if(arr.length>18||W<405||!labelled.has(m.id))continue;
    const label=m.id==='stars2P1R'?'STARS-RL':m.id==='revised'?'Revised STARS-RL':m.label;
    const len=label.length*7.8;
    for(const [dx,dy] of [[13,0],[-len-16,0],[-len/2,21],[-len/2,-19]]){
      const a=px+dx,b=py+dy;
      if(a<L||a+len>W-5||b<10||b>H-B-4||areas.some(q=>a<q[1]+2&&a+len>q[0]-2&&Math.abs(q[2]-b)<17)||pts.some(q=>q.px>a-10&&q.px<a+len+10&&Math.abs(q.py-b)<14))continue;
      svg+=`<text class="plotlabel" x="${a}" y="${b+4}" fill="${c}">${label}</text>`;
      areas.push([a,a+len,b]);break;
    }
  }
  box.innerHTML=`<svg class="plot" role="img" aria-label="Prediction and trainable parameters for ${arr.length} models. Exact scores in the table below." width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`;
  const plot=$('svg',box);
  function nearest(e){
    const rect=plot.getBoundingClientRect(),a=e.clientX-rect.left,b=e.clientY-rect.top;
    const distance=q=>(a-q.px)**2+(b-q.py)**2;
    let q=pts.reduce((u,v)=>distance(v)<=distance(u)?v:u);
    return distance(q)<(e.pointerType==='touch'?30:16)**2?q.m:null
  }
  plot.onpointermove=e=>{
    const m=nearest(e);plot.style.cursor=m?'pointer':'default';
    if(!m){hideTip();return}
    floatTip(e,`<b>${nameOf(m.id)}</b><br>${number(m.n)} parameters<br>${fix(modelScore(m.id),3)} nats per 100 draws`);
  };
  plot.onpointerleave=hideTip;
  plot.onclick=e=>{const m=nearest(e);if(m)pickConfig(m.id,innerWidth<=850)};
  $('#familykey').innerHTML=Object.keys(families).filter(f=>arr.some(m=>family(m)===f)).map(f=>`<span><i style="--dot:${colorFamily[f]}"></i>${families[f]}</span>`).join('');
}
function modelDetails(){
  const m=defs[state.model],v=stats[state.study][m.id],delta=v.score-modelScore(modelView.ref);
  $('#modeldetails').innerHTML=`<div class="label">Inspect a fitted model</div>${modelPicker('modelchoice',m.id)}
    <div class="focusnums">${stat('Nats / 100 draws',fix(v.score,2))}${stat('Parameters',number(m.n))}</div>
    <div class="focusdelta">${sign(delta,2)} vs. ${nameOf(modelView.ref)}</div>
    <h3>${labelModel(m)}</h3><p>${descriptions[m.kind](m)}</p>
    <div class="buttonrow"><button class="btn primary small" id="fitreplay">Trial replay ${icon('right',16)}</button>
    <button class="btn small" id="weights">${icon('download',15)} Weights</button></div>
    <small>JSON · 5 folds · ${m.runs===1?'one fit':'two fits'} per fold</small>
    <button id="toreadouts" class="link">Compare cmRNN-X and cmRNN-S ${icon('down',14)}</button>`;
  onChange('modelchoice',x=>pickConfig(x));
  onClick('toreadouts',()=>$('#choiceflex').scrollIntoView({block:'center',behavior:reduceMotion.matches?'instant':'smooth'}));
  onClick('fitreplay',()=>{state.compare=m.id===modelView.ref?(m.id==='l3r6'?'stars2P1R':'l3r6'):modelView.ref;go('replay')});
  onClick('weights',()=>saveFile('igt-'+m.id+'.json',JSON.stringify({
    task:'Iowa gambling task, 617 participants',configuration:m,implementation:'docs/assets/inference.js',inputs:'Deck 0 to 3. Raw gains and signed losses are divided by 100 inside step(). Numeric arrays are flattened in row-major order.',
    fits:IGT_WEIGHTS[m.id].map((params,i)=>({testFold:1+Math.floor(i/m.runs),run:1+i%m.runs,params}))
  },null,2),'application/json'))
}
function scoreTable(){
  const arr=filterModels(),z=stats[state.study],ref=modelView.ref,history=modelView.metric==='history';
  const sort={score:(a,b)=>modelScore(b.id)-modelScore(a.id),size:(a,b)=>a.n-b.n,family:(a,b)=>family(a).localeCompare(family(b))||nameOf(a.id).localeCompare(nameOf(b.id),'en',{numeric:true})};
  arr.sort(sort[modelView.sort]);
  const head=history?['ABCD','ADCD','BAA','ABA','BCD']:['Parameters','Log likelihood','Difference','Repeat'];
  const vmin=Math.min(...arr.map(m=>modelScore(m.id))),vmax=Math.max(...arr.map(m=>modelScore(m.id)));
  const tr=(id)=>{
    const m=defs[id],v=z[id],delta=v.score-z[ref].score,human=id==='people';
    const d=100*(v.score-vmin)/(vmax-vmin||1);
    return `<tr class="${state.model===id?'selected':''}"><td>${human?'<b>Observed choices</b>':`<button class="link modelname" data-model="${id}"><i style="--dot:${colorFamily[family(m)]}"></i>${m.label}</button>`}</td>
      <td class="cfg">${human?'':config(m)||'—'}</td>
      ${history?v.pat.map(([p,n])=>`<td title="${n} eligible choices">${pct(p)}</td>`).join(''):
      `<td>${number(m.n)}</td><td><div class="tinybar"><i style="width:${4+.96*d}%;--dot:${colorFamily[family(m)]}"></i></div><b>${fix(v.score,3)}</b></td>
       <td class="${delta>0?'positive':delta<0?'negative':''}">${sign(delta,3)}</td><td>${pct(v.repeat)}</td>`}
      </tr>`
  };
  $('#leaderboard').innerHTML=sectionHead('Held-out predictions',`${arr.length} configurations · ${studyNames[state.study]}`,tabs('table-measure',[['score','Scores'],['history','Choice patterns']],modelView.metric))+
   `<div class="tabletools">${history?'<p>Each column gives the probability of choosing A next. Letters represent relative deck identities.</p>':field('Difference from',modelPicker('comparison',ref,false,'Difference from'))}
    ${field('Sort by',select('sortmodels','Sort by',opts([['score','Prediction'],['size','Size'],['family','Family']],modelView.sort)))}</div>
    <div class="tablewrap"><table class="modeltable"><thead><tr><th>Model</th><th>Configuration</th>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead>
    <tbody>${history?tr('people'):''}${arr.map(m=>tr(m.id)).join('')}</tbody></table></div>
    <p class="hint">Scores use nats per 100 draws, weighted by the number of draws. Where there are two runs per fold, we average log likelihoods for scores and probabilities for choice rates. Filtering by study selects test participants from the same pooled five-fold analysis. <a href="#about">Methods →</a></p>
    <p class="hint">R = units per deck, H = hidden width, d = readout width, K = number of policies. The 13-model view uses representative configurations. The CSV contains all 114.</p>`;
  onChange('sortmodels',s=>{modelView.sort=s;scoreTable()});
  onChange('comparison',r=>{modelView.ref=r;modelDetails();scoreTable()});
  onTabs('table-measure',v=>{modelView.metric=v;scoreTable()});
  $$('.modelname').forEach(b=>b.onclick=()=>pickConfig(b.dataset.model,true))
}

function validationSwitch(){
  return tabs('generalization',[[0,'New participants'],[1,'New studies']],+modelView.generalize,'validation')
}
function toggleValidation(){
  onTabs('generalization',k=>{modelView.generalize=!!+k;modelPage()})
}
function studyValidation(){
  const keys=['STARS-RL 1P1R','STARS-RL 2P1R','GRU-16','cmRNN-3 simplified','cmRNN-6 simplified'];
  const key='cmRNN-'+modelView.width+' minus GRU-16';
  const rows=DATA.loso.map((v,i)=>({name:studyNames[i+1],n:+v.participants,score:+v[key],ci:v[key+' ci'].slice(1,-1).split(',').map(Number)}));
  const left=Math.floor(Math.min(...rows.map(v=>v.ci[0]),-.4)),right=Math.ceil(Math.max(...rows.map(v=>v.ci[1]))),at=v=>100*(v-left)/(right-left);
  const n=rows.filter(v=>v.score>0).length;
  main.innerHTML=intro('Leave one study out','Model comparison','Train on nine studies and predict choices in the tenth. Here, everyone from a given study was held out together.',`<button class="btn" id="getloso">${icon('download',16)} Study scores CSV</button>`)+validationSwitch()+
  `<section class="panel">
    ${sectionHead('Benchmark cmRNN versus GRU',`With ${modelView.width} units per deck, the benchmark scored higher than GRU-16 in ${n} of 10 held-out studies.`,tabs('cmrnn-width',[[3,'R = 3'],[6,'R = 6']],modelView.width))}
    <div class="tablewrap"><div class="forest" style="--ref:${at(0)}%">
    <div class="forestrow foresthead"><span>Held-out study</span><span>People</span><div><span>← GRU</span><span>cmRNN →</span></div><span>Gain</span><span>95% interval</span></div>
    ${rows.map(v=>`<div class="forestrow"><b>${v.name}</b><span>${v.n}</span>
      <div class="interval"><i style="left:${at(v.ci[0])}%;width:${at(v.ci[1])-at(v.ci[0])}%"></i><b style="left:${at(v.score)}%"></b></div>
      <strong class="${v.score>0?'positive':'negative'}">${sign(v.score)}</strong><span>[${v.ci.map(t=>sign(t)).join(', ')}]</span></div>`).join('')}
    <div class="forestrow"><span></span><span></span><div class="axislabels"><span>${fix(left,0)}</span><span style="left:${at(0)}%">0</span><span>${right}</span></div></div>
    </div></div>
    <p class="hint">Each point shows the difference in log likelihood per 100 draws. Lines show paired 95% intervals from 4,000 bootstrap resamples of participants within each study. The vertical line marks equal prediction.</p>
  </section>
  <section class="panel spaced">
    ${sectionHead('Scores on each new study','Log likelihood per 100 draws · higher is better')}
    <div class="tablewrap"><table><thead><tr><th>Study</th><th>STARS-RL 1P1R</th><th>STARS-RL 2P1R</th><th>GRU-16</th><th>cmRNN R=3</th><th>cmRNN R=6</th></tr></thead>
    <tbody>${DATA.loso.map((v,i)=>`<tr><td>${rows[i].name}</td>${keys.map(k=>`<td class="${+v[k]===Math.max(...keys.map(k=>+v[k]))?'positive bold':''}">${fix(+v[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="hint">These five configurations have study-level results in the source analysis. Trial replay and downloadable weights use the separate five-fold participant analysis.</p>
  </section>`;
  toggleValidation();
  onTabs('cmrnn-width',w=>{modelView.width=+w;studyValidation()});
  onClick('getloso',()=>csv('IGT-leave-one-study-out',[Object.keys(DATA.loso[0]),...DATA.loso.map(r=>Object.values(r))]));
}

function aboutPage(){
  const doi=(id,who)=>`<a href="https://doi.org/${id}" target="_blank" rel="noopener noreferrer">${who} ${icon('external',13)}</a>`;
  main.innerHTML=intro('cmRNN Explorer','Methods & credits','A companion to the study by Xingche Guo, Yuan Bian and Yuanjia Wang.')+
  `<div class="aboutgrid"><article class="panel prose">
    <h2>How much does a model need to remember?</h2>
    <p>In the Iowa gambling task, a participant repeatedly selects one of four decks. An outcome can change the value of the chosen deck. Seeing which deck someone chose can also help a model predict how that person will treat other decks.</p>
    <h3>Three learning rules</h3>
    <p>Each deck has a vector of R memory units. The same learned update rule applies to all four decks. Each event encodes the chosen or unchosen status of the deck, the gain and the signed loss. The model divides gains and losses by 100.</p>
    <div class="eq">New memory = old memory + rate × (target − old memory)</div>
    <p>For L1, the event determines the learning rate and target. L2 also uses the deck’s own previous memory. L3 adds the mean of the other decks’ memories and a direct input from the chosen deck. Updates are simultaneous. The rate equals one minus the retention gate, and the target is the candidate activation.</p>
    <p>The basic choice rule is the same at all three levels. A shared linear readout and a deck-specific bias produce a score for each deck. A softmax converts the four scores to probabilities. Each level is fitted separately. Individual units can encode different information across fits.</p>
    <h3>What varies at choice?</h3>
    <p>cmRNN-X adds an interaction across deck memories when computing scores. cmRNN-S mixes the predictions of K linear policies. The main variant has a recurrent gate. The model list also includes feedforward and fixed mixtures. A fitted policy is a model component. Its weight alone cannot identify a participant’s strategy.</p>
    <p>The benchmark cmRNN shares the chosen-deck input across decks. The hierarchy uses a separate parameterization and fitting procedure. GRU has a shared state for all decks. Memory-ANN has separate recurrent modules for choices and outcomes.</p>
    <h3>How predictions are evaluated</h3>
    <p>Five folds split participants within each study. A participant’s full session belongs to one test fold. The model predicts each draw before it sees that choice and its outcome. The score is 100 times the sum of log probabilities assigned to the observed choices divided by the number of draws. A higher score means better prediction. A uniform forecast scores ${fix(100*Math.log(.25))} nats per 100 draws.</p>
    <p>For the benchmark cmRNN, GRU and Memory-ANN, two fits per fold contribute equally. We average log probabilities to compute scores and probabilities to draw the choice curves. A study filter selects a subset of these held-out predictions. The separate <em>New studies</em> view reports the analysis trained on nine studies at a time.</p>
    <h3>Which model is running?</h3>
    <p>The learning diagram shows a single fitted L1, L2 or L3 network. Its initial 15 draws are a teaching example. You can switch folds and widths in settings. A recorded participant always uses the matching held-out fold. The replay page can also show the other model families.</p>
    <p>In the sequence lab and practice task, predictions average over all five folds and available runs. The log odds shown in the lab average the log probability ratios of the individual fits. Every history starts from the corresponding fitted initial states. Weights are fixed throughout.</p>
    <h3>Reading the choice patterns</h3>
    <p>In the study summaries, A is any focal deck. B, C and D represent distinct alternatives. Each eligible history contributes one observation, and the predicted probability uses all preceding draws. ABCD and ADCD both put three intervening choices between the last A and the next choice. In the sequence lab, the letters are literal deck identities and every draw has the specified payoff.</p>
    <h3>Data and reuse</h3>
    <p>The ten-study collection from ${doi('10.5334/jopd.ak','Steingroever et al. (2015)')} includes 617 participants and 66,525 choices. Fifteen sessions have 95 draws, 504 have 100 and 98 have 150. See the ${doi('10.5334/jopd.am','correction')} and the <a href="https://osf.io/8t7rm/">OSF repository</a>.</p>
    <p>We recoded the deck labels, organized the draws by session and added test-fold labels. The data and adapted tables are distributed under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Please retain attribution when reusing them. The practice task uses a separate, simplified schedule. <a href="DATA.md">Data notes</a> · <a href="SOURCE-DATA.md">Original attribution</a></p>
    <p>All calculations run in this tab. Opening a reference follows an external link. No account, server or connection is needed for the explorer.</p>
  </article>
  <aside class="aboutside">
    <section class="panel paperinfo"><p class="eyebrow">The study</p><h2>A hierarchy of learning rules reveals when interacting memories help predict human choices</h2><p>Xingche Guo, Yuan Bian and Yuanjia Wang</p><a class="link" href="#learn">Explore the learning rule ${icon('right',16)}</a></section>
    <section class="panel refs"><h3>Related work</h3>
    <p>${doi('10.48550/arXiv.2612.08619','Guo et al. (2026)')}<br>STARS-RL and strategy switching</p>
    <p>${doi('10.1038/s41562-025-02324-0','Eckstein et al. (2026)')}<br>Hybrid models and Memory-ANN</p>
    <p>${doi('10.1371/journal.pcbi.1006989','Ligneul (2019)')}<br>Value plus sequential exploration</p>
    <p>${doi('10.1111/cogs.12688','Haines et al. (2018)')}<br>Outcome-representation learning</p>
    </section>
    <section class="panel refs"><h3>Software</h3><p>Original code is under the <a href="LICENSE">MIT license</a>. The Memory-ANN adaptation credits <a href="https://github.com/google-deepmind/hybrid_rnns_reward_learning">Google DeepMind</a>, © 2024 DeepMind Technologies Limited, under <a href="LICENSE-Apache.txt">Apache 2.0</a>.</p>
    <a class="link" href="#models">Explore fitted models ${icon('right',16)}</a></section>
  </aside></div>`;
}

const flexView={r:6,d:16,k:3};
function drawFlex(){
  const {r,d,k}=flexView;
  const items=[1,2,3].map(l=>{
    const base='l'+l+'r'+r;
    return ['x'+l+'r'+r+'d'+d,'s'+l+'r'+r+'gru'+k].map(id=>{
      const m=defs[id],gain=modelScore(id)-modelScore(base);
      return {id,base,m,gain,bounds:state.study?[gain,gain]:m.gainCI}
    })
  });
  const ends=items.flat().flatMap(v=>[...v.bounds,v.gain]);
  const min=Math.min(-.55,Math.floor(Math.min(...ends))),max=Math.max(.5,Math.ceil(Math.max(...ends)));
  const at=v=>100*(v-min)/(max-min);
  function row({id,base,m,gain,bounds}){
    const [low,high]=bounds;
    return `<button class="gainrow" data-id="${id}" style="--dot:${colorFamily[m.kind]};--zero:${at(0)}%" title="${nameOf(id)} minus ${nameOf(base)}">
      <span><i></i>${m.kind==='x'?'cmRNN-X':'cmRNN-S'}</span>
      <span class="gainaxis">
        <i class="gainspan" style="left:${Math.min(at(0),at(gain))}%;width:${Math.abs(at(gain)-at(0))}%"></i>
        ${state.study?'':`<i class="gainci" style="left:${at(low)}%;width:${at(high)-at(low)}%"></i>`}
        <i class="gainpoint" style="left:${at(gain)}%"></i>
      </span>
      <b>${sign(gain,3)}</b>${state.study?'':`<span class="civ">[${sign(low,3)}, ${sign(high,3)}]</span>`}
    </button>`
  }
  const note=state.study?'Study-specific differences are descriptive. The pooled view includes paired 95% bootstrap intervals.':'Lines show paired 95% participant bootstrap intervals with the fits held fixed.';
  $('#choiceflex').innerHTML=sectionHead('Does a flexible choice rule help?',`Gain over the same learning level with a linear readout · ${studyNames[state.study]}`,pill('Nats per 100 draws'))+
    `<div class="flexsettings">
      ${field('Units per deck',select('flexr','Units per deck',opts([2,4,6].map(x=>[x,'R = '+x]),r)))}
      ${field('cmRNN-X',select('flexd','Choice layer width',opts([8,16,32].map(x=>[x,x+' choice units']),d)))}
      ${field('cmRNN-S',select('flexk','Number of policies',opts([2,3].map(x=>[x,x+' policies']),k)))}
    </div>
    <div class="gainlist ${state.study?'local':''}">${items.map((pair,j)=>`<div class="gainpair">
      <div class="levellabel"><b>L${j+1}</b><span>${levelNames[j+1]}</span></div>
      <div>${pair.map(row).join('')}</div></div>`).join('')}
      <div class="gainpair gainfoot"><div></div><div class="gainrow"><span></span><div class="axislabels"><span>${fix(min,min%1?2:0)}</span><span style="left:${at(0)}%">0</span><span>${sign(max,0)}</span></div><span>Gain</span>${state.study?'':'<span class="civ">95% interval</span>'}</div></div>
    </div>
    <p class="hint">cmRNN-X combines memories across decks at choice. cmRNN-S mixes policies with a recurrent gate. Positive values favor the more flexible choice rule. ${note} Select a row to inspect its fitted model.</p>`;
  for(const key of ['r','d','k'])onChange('flex'+key,v=>{flexView[key]=+v;drawFlex()});
  $$('#choiceflex button[data-id]').forEach(b=>b.onclick=()=>pickConfig(b.dataset.id,true));
}
