'use strict';
const replay={s:null,p:null,q:null,interval:0};
function stopReplay(){
  clearInterval(replay.interval);replay.interval=0;
  const button=$('#replayplay');
  if(button){button.innerHTML=icon('play',15)+' Play';button.setAttribute('aria-pressed','false')}
}
function updateReplay(){
  const s=replay.s=byId(state.session);
  replay.p=sessionPred(s,state.model);replay.q=sessionPred(s,state.compare);
  state.trial=clamp(1,state.trial,s.a.length);
}
function replayPage(){
  stopReplay();deactivate=stopReplay;
  const set=traces(state.study);
  if(!set.some(s=>s.id===state.session))state.session=set[0].id;
  updateReplay();
  const s=replay.s,n=s.a.length,idx=set.indexOf(s);
  main.innerHTML=intro('Held-out participant','Trial replay','Step through a recorded session. Each forecast uses only the choices and outcomes available before that draw.',filterStudy()+`<button id="replaycsv" class="btn">${icon('download',16)} Session CSV</button>`)+
  `<section class="panel playbar">
    <div class="sessionhead"><div class="row">${iconBtn('prevperson','prev','Previous participant')}
      ${select('participant','Participant',opts(set.map(v=>[v.id,v.id+' · '+studyNames[v.s+1]]),s.id))}
      ${iconBtn('nextperson','next','Next participant')}${iconBtn('randomperson','shuffle','Random participant')}</div>
      <div class="row">${pill('Fold '+(s.f+1))}<span>${n} draws · scheme ${s.scheme}</span></div>
    </div>
    <div class="scrubrow">
      <div class="playtools"><button class="btn primary" id="replayplay" aria-pressed="false">${icon('play',15)} Play</button>${iconBtn('replayprev','prev','Previous draw')}${iconBtn('replaynext','next','Next draw')}</div>
      <div class="scrub"><div class="recording">${[...s.a].map(c=>`<i style="--deck:${chartCols[index(c)]}"></i>`).join('')}</div>
      <span id="cursor"></span><input id="position" type="range" min="1" max="${n}" value="${state.trial}" aria-label="Draw number"></div>
      <div class="jumpto">Draw <input type="number" min="1" max="${n}" id="drawnum" value="${state.trial}" aria-label="Go to draw"> / ${n}</div>
    </div>
  </section>
  <div class="replaygrid spaced">
    <section class="panel outcome" id="realoutcome"></section>
    <section class="panel forecastpanel">
      ${sectionHead('Choice probabilities','Forecasts made before seeing this choice.')}
      <div class="selectorpair">
        <div>${modelPicker('firstfit',state.model,false,'First model')}</div>
        <div>${modelPicker('secondfit',state.compare,false,'Second model')}</div>
      </div>
      <div id="bothpredictions"></div>
      <div class="row showstates"><button class="link" id="openfirst">First model state ${icon('right',15)}</button><button class="link" id="opensecond">Second model state ${icon('right',15)}</button></div>
    </section>
  </div>
  <section class="panel spaced">
    <div id="scoreshead"></div>
    <div id="gains"></div>
    <p class="hint">Each point sums the log probabilities of the choices made so far. The line shows the first model minus the second. Where there are two fits per fold, displayed forecasts average probabilities and scores average their logarithms.</p>
  </section>`;
  function changeSession(id){state.session=id;state.trial=1;replayPage()}
  onChange('study',k=>{setStudy(k);replayPage()});
  onChange('participant',changeSession);
  onClick('prevperson',()=>changeSession(set[(idx+set.length-1)%set.length].id));
  onClick('nextperson',()=>changeSession(set[(idx+1)%set.length].id));
  onClick('randomperson',()=>changeSession(set[(idx+1+Math.floor(Math.random()*(set.length-1)))%set.length].id));
  for(const [picker,key,other] of [['firstfit','model','compare'],['secondfit','compare','model']]){
    onChange(picker,id=>{
      stopReplay();
      if(id===state[other])state[other]=state[key];
      state[key]=id;$('#firstfit').value=state.model;$('#secondfit').value=state.compare;
      updateReplay();showReplay();
    })
  }
  const manual=(v,flip=true)=>{
    stopReplay();
    const prev=state.trial;
    state.trial=clamp(1,Math.round(+v||1),n);
    showReplay(flip&&state.trial!==prev);
  };
  // Scrubbing should immediately show the card at the cursor.
  $('#position').oninput=e=>manual(e.target.value,false);
  onChange('drawnum',manual);
  $('#drawnum').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
  onClick('replayprev',()=>manual(state.trial-1));
  onClick('replaynext',()=>manual(state.trial+1));
  onClick('replayplay',()=>{
    if(replay.interval){stopReplay();return}
    if(state.trial===n){state.trial=1;showReplay(true)}
    $('#replayplay').innerHTML=icon('pause',15)+' Pause';$('#replayplay').setAttribute('aria-pressed','true');
    replay.interval=setInterval(()=>{if(state.trial<n){state.trial++;showReplay(true)}if(state.trial===n)stopReplay()},1300)
  });
  onClick('replaycsv',()=>sessionDownload(s,[state.model,state.compare],[replay.p,replay.q]));
  onClick('openfirst',()=>inspectState(state.model));
  onClick('opensecond',()=>inspectState(state.compare));
  resizeView=drawGains;showReplay();
}
function sessionDownload(s,ids,predictions){
  const raw=s.f!=null;
  const body=[['session','study','test_fold','draw','deck','gain','loss','net',...ids.flatMap(id=>[...decks.map(d=>id+'_p'+d),id+'_mean_logp',id+'_cum_logp'])]];
  for(let i=0;i<s.a.length;i++)body.push([s.id,raw?DATA.studies[s.s]:'Illustration',raw?s.f+1:'',i+1,s.a[i],s.g[i],s.l[i],s.g[i]+s.l[i],...predictions.flatMap(z=>[...z[i].p,z[i].lp,z[i].ll])]);
  csv(s.id.replaceAll(' ','-')+'-forecasts',body)
}
function showReplay(flip=false){
  const {s,p,q}=replay,t=state.trial,i=t-1,a=index(s.a[i]),n=s.a.length;
  $('#replayprev').disabled=t===1;$('#replaynext').disabled=t===n;
  $('#position').value=t;$('#drawnum').value=t;
  $('#cursor').style.left=100*((t-.5)/n)+'%';
  $('#realoutcome').innerHTML=sectionHead('Observed choice','Draw '+t+' · '+studyNames[s.s+1],pill('Deck '+s.a[i]))+
   `<div class="replaypiles${flip?' turning':''}">${drawPiles(a,drawEvent(s.g[i],s.l[i]))}</div>
    <div class="outcomes">${['Gain','Loss','Net'].map((k,j)=>{let v=[s.g[i],s.l[i],s.g[i]+s.l[i]][j];return `<div><small>${k}</small><strong class="${v>0?'positive':v<0?'negative':''}">${points(v)}</strong></div>`}).join('')}</div>
    <div class="prevhistory"><small>Previous draws</small>${i===0?'<span>None</span>':miniHistory(s.a.slice(Math.max(0,i-6),i))}</div>
    <button class="btn primary" id="tolearning">See the memory update ${icon('right',16)}</button>
    <p class="hint">${defs[state.model].kind==='level'?'View this draw in the selected L'+defs[state.model].l+' network.':'Opens a separate L'+(defs[state.model].l||3)+' network for the same draw.'}</p>`;
  onClick('tolearning',()=>sendToLearn(s,t));
  $('#bothpredictions').innerHTML=`<div class="duobars">${compareBars(p[i].p,q[i].p,a)}</div><div class="observedlabel">${icon('check',14)} Observed choice · ${s.a[i]}</div>`;
  drawGains()
}
function drawGains(){
  const {s,p,q}=replay,t=state.trial,vec=[0,...p.map((v,j)=>v.ll-q[j].ll)];
  const v=vec[t];
  $('#scoreshead').innerHTML=sectionHead('Cumulative log likelihood',`${nameOf(state.model)} minus ${nameOf(state.compare)}`,pill(`Draw ${t} · ${sign(v,2)} nats`));
  const box=$('#gains'),W=Math.max(240,box.clientWidth),H=191,L=44,R=16,T=14,B=26,n=s.a.length;
  const lo=Math.min(-.2,...vec),hi=Math.max(.2,...vec),y=v=>T+(H-T-B)*(hi-v)/(hi-lo),x=i=>L+(W-L-R)*i/n;
  const path=vec.map((v,i)=>x(i)+','+y(v)).join(' ');
  box.innerHTML=`<svg class="plot" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Model log likelihood difference from draw 1 to draw ${n}">
    ${[lo,0,hi].filter(v=>v===0||Math.abs(y(v)-y(0))>16).map(v=>`<text x="${L-6}" y="${y(v)+4}" text-anchor="end">${fix(v,1)}</text>`).join('')}
    <line x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}" stroke="#b7c1d3" stroke-dasharray="3 4"/>
    <polygon points="${x(0)},${y(0)} ${path} ${x(n)},${y(0)}" fill="#e1e7f2" opacity=".65"/>
    <polyline fill="none" stroke="#9baeca" stroke-width="1.8" points="${path}"/>
    <polyline fill="none" stroke="#506b9d" stroke-width="2.4" stroke-linejoin="round" points="${vec.slice(0,t+1).map((v,j)=>x(j)+','+y(v)).join(' ')}"/>
    <line x1="${x(t)}" x2="${x(t)}" y1="6" y2="${H-B}" stroke="#8598b7"/>
    <circle cx="${x(t)}" cy="${y(v)}" r="5" stroke="white" stroke-width="2" fill="#506b9d"/>
    ${[0,...Array.from({length:Math.floor(n/20)},(_,j)=>20*(j+1)).filter(k=>k<n-8),n].map(j=>`<text x="${x(j)}" y="${H-4}" text-anchor="middle">${j}</text>`).join('')}
   </svg>`;
  const locate=e=>clamp(1,Math.round((e.clientX-box.getBoundingClientRect().left-L)*n/(W-L-R)),n);
  box.onpointermove=e=>{const j=locate(e);floatTip(e,`<b>Draw ${j}</b><br>First ${fix(p[j-1].ll)} · Second ${fix(q[j-1].ll)}<br>Difference ${sign(vec[j])} nats`)};
  box.onpointerleave=hideTip;
  box.onclick=e=>{stopReplay();state.trial=locate(e);hideTip();showReplay()}
}
function inspectState(id,run=0){
  stopReplay();
  const s=replay.s,t=state.trial,m=defs[id],net=IGT.make(id,s.f*m.runs+run,true);
  for(let j=0;j<t-1;j++)net.step(index(s.a[j]),s.g[j],s.l[j]);
  const p=net.forecast(),st=net.state();
  const row=(name,v,f=x=>fix(x,3))=>`<tr><td>${name}</td>${Array.from(v).map(x=>`<td>${f(x)}</td>`).join('')}</tr>`;
  function tab(rows){return `<div class="tablewrap"><table><thead><tr><th>Signal</th>${decks.map(d=>`<th>${d}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`}
  let body=`<p>${nameOf(id)} · held-out fold ${s.f+1}. These are the fitted states and probabilities immediately before draw ${t}.</p>`;
  if(m.runs>1)body+=tabs('fitted-run',[[0,'Run 1'],[1,'Run 2']],run)+'<p class="hint">The main chart averages both runs. This view inspects one run at a time.</p>';
  if(st.mix&&st.mix.length>1)body+=`<h3>Policy weights</h3><p>${m.kind==='s'?'The gate mixes policy probabilities.':'The model estimates the probability of using each policy from the previous choices.'} Each row gives one policy’s own deck probabilities.</p>`+
   tab(st.policies.map((u,k)=>row('P'+(k+1)+' · '+pct(st.mix[k]),u,x=>pct(x))).join('')+row('<b>Mixture</b>',p,x=>pct(x)));
  else body+='<h3>Choice probabilities</h3>'+tab(row('Forecast',p,x=>pct(x,2)));
  if(st.h){
    body+='<h3>Memory by deck</h3>'+tab(st.h[0].map((_,k)=>row('Unit '+(k+1),st.h.map(h=>h[k]))).join(''));
  }else if(st.hidden)body+='<h3>Shared hidden state</h3><div class="hiddenunits">'+Array.from(st.hidden).map((v,i)=>`<span style="background:${heat(v)};color:var(--ink)">${i+1} · ${fix(v,3)}</span>`).join('')+'</div>';
  const entries=['value','habit','exploration','frequency','persistence'].filter(k=>st[k]);
  if(entries.length)body+='<h3>Deck signals</h3>'+tab(entries.map(k=>row(k[0].toUpperCase()+k.slice(1),st[k])).join(''));
  showDialog('Before draw '+t,body+'<p class="hint">'+descriptions[m.kind](m)+'</p>');
  if(m.runs>1)onTabs('fitted-run',k=>inspectState(id,+k))
}

// Hypothetical histories always start from the initial fitted states.
const lab={seq:['ABCD','ADCD'],gain:75,loss:0,width:6,target:0,other:2,extra:'stars2P1R',metric:'prob',rows:[]};
const presets=[['ABCD','ADCD'],['BAA','ABA'],['BCD','DCD']];
function labPage(){
  main.innerHTML=intro('Controlled histories','Sequence lab','Change a choice while keeping the payoffs fixed. See which models change their prediction and which comparisons stay the same.',
    `<button class="btn" id="resetlab">${icon('refresh',16)} Reset example</button>`)+
  `<div class="labgrid">
    <section class="panel editor">
      ${sectionHead('Two histories','Start with a pair or type your own.')}
      ${tabs('pair-presets',[[0,'Return'],[1,'Repeat'],[2,'Complete']],presets.findIndex(pair=>pair.join()===lab.seq.join()))}
      ${lab.seq.map((s,i)=>`<div class="seqrow">
        <label for="sequence${i}">History ${i+1}</label>
        <div class="seqinput"><input type="text" id="sequence${i}" value="${s}" autocapitalize="characters" spellcheck="false" autocomplete="off" maxlength="18" aria-describedby="seqhint">${iconBtn('copyseq'+i,'repeat','Use this history in both rows')}</div>
        <div class="seqcards" id="seqcards${i}"></div></div>`).join('')}
      <p id="seqhint" class="hint">Use 1–18 letters from A to D. Tap a card to change its deck.</p>
      <div class="twocol labsettings">
        ${field('Gain per draw',select('seqgain','Gain per draw',opts([0,25,50,75,100,125,150],lab.gain)))}
        ${field('Loss per draw',select('seqloss','Loss per draw',opts([0,-25,-50,-75,-100,-150,-200,-250,-1250],lab.loss)))}
        ${field('Focal deck',select('targetdeck','Focal deck',opts(decks.map((d,i)=>[i,'Deck '+d]),lab.target)))}
        ${field('Memory width',select('seqwidth','Memory width',opts([2,4,6].map(v=>[v,v+' units']),lab.width)))}
      </div>
      <p id="labwarning" role="alert"></p>
    </section>
    <div class="labright">
      <section class="panel">
        <div class="panelhead"><h2>Next choice</h2>${tabs('lab-metric',[['prob','Probability'],['odds','Log odds']],lab.metric)}</div>
        <div id="labresults"></div>
        <div class="extra">${field('One more model',modelPicker('othermodel',lab.extra,false,'Additional comparison model'))}</div>
        <p class="hint">These predictions average across all folds and runs. Each model starts a new session for each history. <button class="link" id="labcsv">Download CSV ${icon('download',14)}</button></p>
      </section>
      <section class="panel lesson spaced" id="lablesson"></section>
    </div>
  </div>
  <div class="crosslinks">
    <a href="#data"><span>${icon('people',22)}Observed patterns</span><span>See how often these histories occurred in the ten studies.</span>${icon('right',20)}</a>
    <a href="#learn"><span>${icon('stack',22)}Explore the learning rule</span><span>See how one draw updates all four decks.</span>${icon('right',20)}</a>
  </div>`;
  onClick('resetlab',()=>{Object.assign(lab,{seq:presets[0].slice(),gain:75,loss:0,target:0,other:2,width:6,extra:'stars2P1R',metric:'prob'});labPage()});
  onTabs('pair-presets',v=>{lab.seq=presets[+v].slice();lab.target=0;lab.other=2;labPage()});
  onTabs('lab-metric',v=>{lab.metric=v;labResults()});
  for(let i=0;i<2;i++){
    const input=$('#sequence'+i);
    input.oninput=()=>{
      input.value=input.value.toUpperCase().replace(/\s/g,'');
      if(/^[ABCD]{1,18}$/.test(input.value))lab.seq[i]=input.value;
      labResults()
    };
    onClick('copyseq'+i,()=>{$('#sequence'+(1-i)).value=lab.seq[1-i]=lab.seq[i];labResults()});
    $('#seqcards'+i).onclick=e=>{
      const b=e.target.closest('[data-pos]');if(!b)return;
      let a=[...lab.seq[i]],pos=+b.dataset.pos;
      a[pos]=decks[(index(a[pos])+1)%4];input.value=lab.seq[i]=a.join('');labResults();
    }
  }
  for(const [id,k] of [['seqgain','gain'],['seqloss','loss'],['targetdeck','target'],['seqwidth','width']])onChange(id,v=>{
    lab[k]=+v;if(lab.other===lab.target)lab.other=(lab.target+2)%4;labResults()
  });
  onChange('othermodel',id=>{lab.extra=id;labResults()});
  onClick('labcsv',()=>{
    const cols=['model_id','model','history','gain','loss','focal','reference','pA','pB','pC','pD','mean_log_odds'];
    csv('IGT-sequence-lab',[cols,...lab.rows.flatMap(row=>row.pair.map(({p,odds},i)=>[row.id,nameOf(row.id),lab.seq[i],lab.gain,lab.loss,decks[lab.target],decks[lab.other],...p,odds]))])
  });
  labResults()
}
function labResults(){
  let valid=true;
  lab.seq.forEach((s,i)=>{
    const input=$('#sequence'+i),ok=/^[ABCD]{1,18}$/.test(input.value);
    valid=valid&&ok;
    input.setAttribute('aria-invalid',!ok);
    $('#seqcards'+i).innerHTML=ok?[...s].map((d,j)=>`<button data-pos="${j}" aria-label="History ${i+1}, draw ${j+1}, deck ${d}. Change deck">${s.length<=6?card(index(d)):badge(index(d))}</button>`).join(''):'';
    $('#copyseq'+i).disabled=!ok
  });
  $('#labwarning').textContent=valid?'':'Enter at least one valid deck in each history. Only A, B, C and D are allowed.';
  $('#labcsv').disabled=!valid;
  $$('#pair-presets button').forEach((b,i)=>b.setAttribute('aria-pressed',valid&&presets[i].join()===lab.seq.join()));
  if(!valid){$('#labresults').innerHTML='<p>Complete both histories to compare the predictions.</p>';$('#lablesson').hidden=true;return}
  $('#lablesson').hidden=false;
  const {width:r,gain:g,loss:l,seq,target:a,other:b,extra}=lab;
  const ids=[...new Set(['l1r'+r,'l2r'+r,'l3r'+r,'x1r'+r+'d16','s1r'+r+'gru3',extra])];
  const isP=lab.metric==='prob';
  const focus=decks[a],ref=decks[b];
  lab.rows=ids.map(id=>{
    const pair=seq.map(s=>{
      const model=IGT.group(id);
      for(const d of s)model.step(index(d),g,l);
      return {p:model.forecast(),odds:model.score(a)-model.score(b)};
    });
    return {id,pair}
  });
  const labNote=isP?`Probability of choosing ${badge(a)} next`:`Log odds of ${badge(a)} versus ${select('refdeck','Reference deck',opts(decks.map((d,i)=>[i,'Deck '+d]).filter(([i])=>i!==a),b))}`;
  $('#labresults').innerHTML=`<div class="labnote row small">${labNote}</div>
    <div class="tablewrap"><table class="labtable"><thead><tr><th>Model</th><th>History 1</th><th>History 2</th><th>1 − 2</th></tr></thead>
    <tbody>${lab.rows.map(({id,pair})=>{
      const vals=pair.map(v=>isP?v.p[a]:v.odds),d=vals[0]-vals[1];
      return `<tr><td><button class="link moreseq" data-id="${id}">${defs[id].label} ${icon('next',13)}</button><small>${config(defs[id])}</small></td>
      ${vals.map(v=>`<td><span>${isP?pct(v):fix(v,3)}</span>${isP?`<span class="minip"><i style="width:${100*v}%"></i></span>`:''}</td>`).join('')}
      <td class="${d>1e-7?'positive':d< -1e-7?'negative':''} bold">${isP?sign(100*d,1)+' pp':sign(d,3)}</td></tr>`
    }).join('')}</tbody></table></div>`;
  onChange('refdeck',v=>{lab.other=+v;labResults()});
  $$('.moreseq').forEach(c=>c.onclick=()=>{
    const r=lab.rows.find(v=>v.id===c.dataset.id);
    showDialog('All four decks',`<p>${nameOf(r.id)} · ${g} gain and ${l} loss per draw</p><div class="keypair"><span>1 · ${seq[0]}</span><span>2 · ${seq[1]}</span></div><div class="duobars">${compareBars(r.pair[0].p,r.pair[1].p)}</div><p class="hint">The solid bars show history 1, the lighter bars history 2.</p>`)
  });
  const code=s=>[...s].map(c=>c===focus?1:c===ref?2:0).join('');
  const same=code(seq[0])===code(seq[1]),identical=seq[0]===seq[1];
  const lesson=identical?['Identical histories','Both histories give the model the same inputs, so each pair of forecasts agrees. Change a card to see which predictions move.']:
    same?[`Why compare ${focus} with ${ref}?`,`The choices of ${focus} and ${ref} occur at the same times in both histories. L1 and L2 therefore give these two decks the same scores across histories. Other decks can still change the softmax denominator and hence P(${focus}). Taking log odds cancels that denominator. L3 can change the scores themselves.`]:
    ['Which visits changed?',`The two histories differ in length or in when ${focus} or ${ref} was chosen. Even L1 and L2 can now give different log odds. Try the Return example with A versus C to isolate the influence of the other decks.`];
  $('#lablesson').innerHTML=`<h3>${lesson[0]}</h3><p>${lesson[1]}</p><p>${isP?'Differences in probability are in percentage points.':'Each entry averages log[P('+focus+') / P('+ref+')] across fits.'}</p>
    <button id="switchmetric" class="link">${isP?'Show log odds':'Show probabilities'} ${icon('right',15)}</button>`;
  onClick('switchmetric',()=>{$('#lab-metric [data-opt="'+(isP?'odds':'prob')+'"]').click();$('.labright').scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'})});
}

// An illustrative task with independently shuffled ten-card blocks on each deck.
// No part of a played history is written to storage or transmitted.
function newRound(){
  return {s:{id:'Your round',a:'',g:[],l:[]},shoe:[[],[],[],[]],last:-1,initial:2000,total:2000}
}
const game={...newRound(),limit:40,id:'l3r6',reveal:false};
function playPage(){
  main.innerHTML=intro('Illustrative task','Play the IGT','Choose a deck on each draw. Each card pays a gain and some also carry a loss. Try to finish with as many points as possible.',
   `<button id="howplay" class="btn">${icon('info',17)} How to play</button>`)+
   `<div class="gamegrid">
    <section class="panel felt" id="gameboard">
      <div class="gametop"><div><small>Balance</small><strong id="balance"></strong></div><div id="roundcounter"></div></div>
      <div id="feedback" role="status"></div>
      <div class="hand">${decks.map((d,i)=>`<button type="button" class="deal" aria-label="Choose deck ${d}" data-d="${i}"><span class="pack">${card(i)}</span><b>Deck ${d}</b><small id="count${i}"></small></button>`).join('')}</div>
      <div class="gamefoot"><div class="row small"><span>Draws</span>${select('limit','Round length',opts([20,40,100],game.limit))}</div>
        <button class="link" id="newround">${icon('refresh',16)} New round</button>
      </div>
    </section>
    <section class="panel gamepred">
      ${sectionHead('Model forecast','Select a fitted model to follow your choices.')}
      ${modelPicker('gamefit',game.id)}
      <div id="gameprob"></div>
      <div class="gamecontrols"><button class="btn" id="reveal"></button><button class="link" id="watchgame">See the memory update ${icon('right',16)}</button></div>
    </section>
   </div>
   <section class="panel spaced">
     ${sectionHead('Your draws','Your round stays in this tab and clears on reload.',`<button id="getround" class="btn small">${icon('download',15)} Round CSV</button>`)}
     <div id="yourhistory"></div>
   </section>
   <p class="hint">This teaching example uses a simplified payoff schedule and fictional points. It is separate from the ten studies. Predictions are averages across the fitted folds and runs. <a href="#about">Methods →</a></p>`;
  onClick('howplay',()=>gameHelp());
  onChange('limit',n=>{game.limit=+n;showGame()});
  onChange('gamefit',id=>{game.id=id;showGame()});
  onClick('newround',()=>{
    if(!game.s.a.length||game.s.a.length===game.limit){restartGame();return}
    showDialog('Start a new round?',`<p>This clears the current ${game.s.a.length} draws. You can save them first.</p><div class="buttonrow"><button class="btn" id="backgame">Keep playing</button><button class="btn" id="savegame">Save CSV</button><button class="btn primary" id="startnew">New round</button></div>`);
    onClick('backgame',()=>dialog.close());onClick('savegame',gameDownload);onClick('startnew',()=>{dialog.close();restartGame()})
  });
  onClick('getround',gameDownload);
  onClick('reveal',()=>{game.reveal=!game.reveal;showGame()});
  onClick('watchgame',()=>{
    const m=defs[game.id];
    Object.assign(learn,{s:game.s,i:game.s.a.length-1,fit:0,r:m.l&&[2,4,6,8].includes(m.r)?m.r:defaultMemoryWidth,l:m.l||3});
    go('learn')
  });
  $$('.deal').forEach(b=>b.onclick=()=>deal(+b.dataset.d));showGame()
}
function gameHelp(){
  showDialog('How to play',`<p>You start with 2,000 points. Pick one of the four decks by clicking a card. Try to earn points over the whole round. Each new draw changes the balance by the gain plus the signed loss.</p>
    <p>Choose a round length before your first draw. You can keep the model forecast hidden until the end so that it does not influence your choices.</p>
    <p>The network only observes your previous choices and outcomes. Its predictions estimate which deck you might choose next. They do not estimate which choice earns the most points.</p>
    <details><summary>Reveal the payoff schedule</summary><p>Each deck has its own shuffled blocks of ten cards. Decks A and B pay 100 per draw, C and D pay 50. The respective penalties in each block are 150, 200, 250, 300 and 350 for A, one 1,250 for B, five 50s for C and one 250 for D. Other cards have no penalty.</p></details>`)
}
function restartGame(){
  if(learn.s===game.s)Object.assign(learn,{s:example,i:3,fit:0});
  Object.assign(game,newRound());showGame()
}
function gameDownload(){
  if(game.s.a.length)sessionDownload(game.s,[game.id],[sessionPred(game.s,game.id,null)])
}
function deal(i){
  const {s,shoe}=game;
  if(s.a.length>=game.limit)return;
  if(!shoe[i].length){
    const penalties=[[-150,-200,-250,-300,-350],[-1250],[-50,-50,-50,-50,-50],[-250]][i];
    while(penalties.length<10)penalties.push(0);
    for(let j=9;j>0;j--){const k=Math.floor(Math.random()*(j+1));[penalties[j],penalties[k]]=[penalties[k],penalties[j]]}
    shoe[i]=penalties
  }
  const g=i<2?100:50,l=shoe[i].pop();
  s.a+=decks[i];s.g.push(g);s.l.push(l);game.last=i;game.total+=g+l;
  showGame();
  const b=$('.deal[data-d="'+i+'"] .pack');
  if(!reduceMotion.matches)b.animate([{transform:'translateY(-12px) rotate(-3deg)'},{transform:'translateY(0px)'}],{duration:360,easing:'ease-out'})
}
function showGame(){
  const {s,limit,last,total,initial,id,reveal}=game,t=s.a.length,done=t===limit;
  $('#balance').textContent=number(total);
  $('#roundcounter').innerHTML=`<b>${done?'Round complete':t+' of '+limit+' draws'}</b><div class="meter"><span style="width:${100*t/limit}%"></span></div>`;
  $('#limit').disabled=t>0;
  $('#feedback').innerHTML=t?`<span>Deck ${s.a[t-1]}</span><span>Gain ${points(s.g[t-1])}</span><span>Loss ${points(s.l[t-1])}</span><b>Net ${points(s.g[t-1]+s.l[t-1])}</b>`:'Choose a deck to begin';
  $$('.deal').forEach((b,i)=>{
    const n=[...s.a].filter(c=>c===decks[i]).length;b.disabled=done;b.classList.toggle('recent',last===i);
    $('#count'+i).textContent=n+' draw'+(n===1?'':'s')
  });
  const engine=IGT.group(id);
  for(let j=0;j<t-(done?1:0);j++)engine.step(index(s.a[j]),s.g[j],s.l[j]);
  const p=engine.forecast();
  $('#gameprob').innerHTML=reveal||done?`<div class="gametag">${done?'Forecast before the last draw':'Predicted draw '+(t+1)}</div>${compareBars(p,null,done?last:-1)}
    <p class="hint">${done?'You finished '+points(total-initial)+' points from the starting balance. The tick marks your final choice.':'Each bar shows the chance of choosing this deck next.'}</p>`:
    `<div class="conceal">${icon('timeline',35)}<h3>Forecast hidden</h3><p>Play on your own or reveal the model’s prediction before the next draw.</p></div>`;
  $('#watchgame').disabled=!t;
  $('#watchgame').innerHTML='See L'+(defs[id].l||3)+' update · fold 1 '+icon('right',16);
  $('#reveal').hidden=done;
  $('#reveal').textContent=reveal?'Hide forecast':'Show forecast';
  $('#getround').disabled=!t;
  $('#yourhistory').innerHTML=t?`<div class="playlog">${[...s.a].map((c,j)=>`<button data-i="${j}" title="Draw ${j+1} · ${c} · ${points(s.g[j]+s.l[j])}">${badge(index(c))}</button>`).join('')}</div><p class="hint">Select a draw to see the L${defs[id].l||3} memory update in fold 1. The round will be here when you return.</p>`:'<p class="muted">The cards you choose will appear here.</p>';
  $$('.playlog button').forEach(b=>b.onclick=()=>{$('#watchgame').click();learn.i=+b.dataset.i})
}
