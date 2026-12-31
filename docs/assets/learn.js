'use strict';
const example={id:'Example',a:'ABCDABBDACCDCBA',g:[100,100,50,50,100,100,100,50,100,50,50,50,50,100,100],l:[0,0,0,0,-150,0,-1250,0,-200,-25,0,0,-50,0,0]};
const defaultMemoryWidth=4;
const learn={focusPath:null,s:example,i:3,l:3,r:defaultMemoryWidth,fit:0,playing:false,rate:1,phase:3,epoch:0,timer:null,frame:null};
const levelNames=['','Event only','Own memory','Interacting memories'];
function heat(v){
  let start=[244,244,246],end=v>0?[148,209,193]:[237,174,138],x=Math.pow(Math.min(1,Math.abs(v)),.78);
  return 'rgb('+start.map((n,i)=>Math.round(n+x*(end[i]-n))).join(',')+')'
}
function frameFor(l,id='l'+l+'r'+learn.r){
  const {s,i,fit}=learn,a=index(s.a[i]);
  const net=IGT.make(id,fit,true);
  for(let n=0;n<i;n++)net.step(index(s.a[n]),s.g[n],s.l[n]);
  const probs0=Array.from(net.forecast()),prior=net.state();
  net.step(a,s.g[i],s.l[i]);
  const probs=Array.from(net.forecast()),updated=net.state();
  return {a,event:drawEvent(s.g[i],s.l[i]),before:prior.h,after:updated.h,probs0,probs,mix0:prior.mix,mix:updated.mix,policies:updated.policies,rate:updated.rate,target:updated.target,p:IGT_WEIGHTS[id][fit],id};
}
function stopLearn(){
  clearTimeout(learn.timer);learn.playing=false;learn.epoch++;
  $('.board')?.classList.add('paused');
  $$('.stage.live').forEach(s=>s.classList.remove('live'));
  updatePlayer();
}
function updatePlayer(){
  const b=$('#playlearn');
  if(!b)return;
  b.innerHTML=icon(learn.playing?'pause':'play',16)+(learn.playing?'Pause':'Play');
  b.setAttribute('aria-label',learn.playing?'Pause animation':'Play animation');
  b.setAttribute('aria-pressed',learn.playing);
  $('#prevdraw').disabled=learn.i===0;
  $('#nextdraw').disabled=learn.i>=learn.s.a.length-1;
}
function stageHeading(n,title,fn){
  return `<h2 class="boardtitle"><span class="flowstage n${n}" aria-hidden="true"></span>${title}${fn?`<button class="tinyhelp" aria-label="About ${title.toLowerCase()}" data-help="${fn}">${icon('info',16)}</button>`:''}</h2>`
}
function learnPage(){
  deactivate=()=>{stopLearn();choices.disconnect()};
  main.innerHTML=`<div class="learnintro">
    <div>
      <div class="learn-meta">
        <p class="eyebrow">Iowa gambling task</p>
        <div class="study-links">
          <a href="https://doi.org/10.31234/pfbgm" target="_blank" rel="noopener noreferrer" aria-label="PsyArXiv preprint (opens in a new tab)">PsyArXiv<span> preprint</span> ${icon('external',13)}</a>
          <a href="https://github.com/xingcheg/cmRNN" target="_blank" rel="noopener noreferrer" aria-label="Code on GitHub for cmRNN (opens in a new tab)"><span>Code on </span>GitHub ${icon('external',13)}</a>
        </div>
      </div>
      <h1>How the <span title="Choice-memory recurrent neural network">cmRNN</span> <em>learns</em></h1>
      <p class="lead">A choice-memory RNN updates all four decks from one card. It encodes the same gain and loss differently for chosen and unchosen decks.</p>
    </div>
    <div class="levelbox"><div class="rulebar"><div class="label" id="ruleprompt">Inputs to the learning rule</div>
    <button class="link" id="topcompare"><span>Compare all</span> ${icon('down',14)}</button></div>
    ${ruleChoices()}</div>
  </div>
  <section class="panel board" aria-label="Animated memory update">
    <div class="deckflow">
     <section class="stage eventstage" id="eventstage">
       ${stageHeading(1,'Choice & outcome','event')}
       <div id="drawface"></div>
     </section>
     <section class="stage fullstage">
       <div class="switchhead">${stageHeading(2,'Memory update','ensemble')}
        <div id="routekey" aria-label="Learning paths"></div>
       </div>
       <div id="ensemble"></div>
     </section>
     <section class="stage probstage">
       ${stageHeading(3,'Next choice','forecast')}
       <div id="probabilities"></div>
     </section>
    </div>
    <div class="player">
     <div class="playtools"><button class="btn primary" id="playlearn">${icon('play')}Play</button>${iconBtn('prevdraw','prev','Previous draw')+iconBtn('nextdraw','next','Next draw')}</div>
     <div id="timeline"></div>
     <div class="playtools endtools">
       ${select('speed','Playback speed',opts([[.5,'Slow'],[1,'Normal'],[1.5,'Fast'],[2,'Faster']],learn.rate),'speed')}
       ${iconBtn('onedraw','repeat','Animate just this draw')+iconBtn('resetlearn','refresh','Restart at the first draw')+iconBtn('learnsettings','sliders','Example, width and fold settings')}
     </div>
    </div>
  </section>
  <div class="learningnote" id="learningnote"></div>
  <section class="panel panorama" id="alllevels" aria-labelledby="learningheading">
    <div class="panoheader"><div><h2 id="learningheading">Which memories guide learning?</h2><p><span class="platekey">${eventDiamond(true)}Chosen ${eventDiamond(false)}Unchosen</span></p></div>${overviewGuide()}</div>
    <figure class="update-rule">
      <div class="update-equation" role="math" aria-label="For each deck j in A, B, C and D, multiply the previous memory by one minus the learning rate, then add the learning rate times the target.">
        <span class="update-terms" aria-hidden="true">
          <span class="memory-term">Memory<sub>j</sub></span>
          <span class="update-arrow">←</span>
          <span class="retained-term">(1 − <span class="rate-term">Rate<sub>j</sub></span>) × <span class="memory-term">Memory<sub>j</sub></span></span>
          <span class="learned-term">+ <span class="rate-term">Rate<sub>j</sub></span> × <span class="target-term">Target<sub>j</sub></span></span>
        </span>
        <span class="update-decks" aria-hidden="true"><var>j</var> ∈ {A, B, C, D}</span>
      </div>
      <figcaption>All three levels share this update equation. They differ in what determines the learning rate and target for each memory unit.</figcaption>
    </figure>
    <div id="panoramas"></div>
  </section>
  ${choices.section()}
  <div class="crosslinks">
    <a href="#replay"><span>${icon('timeline',23)}Replay real choices</span><span>Follow a participant’s choices draw by draw.</span>${icon('right',20)}</a>
    <a href="#lab"><span>${icon('cards',23)}Compare two sequences</span><span>Change a deck and hold the payoffs fixed.</span>${icon('right',20)}</a>
  </div>`;
  choices.connect();
  onClick('topcompare',compareRules);
  onTabs('learning-rule',v=>{
    const l=Number(v);
    if(l===learn.l)return;
    const from=learn.l;learn.l=l;
    redrawLearn(false);
    choices.play();
    if(!reduceMotion.matches&&l>from){
      for(const k of ['self','others'].slice(from-1,l-1)){
        for(const path of $$('#ensemble .via-'+k+' .rail')){
          path.setAttribute('pathLength','1');
          path.animate([{strokeDasharray:'1 1',strokeDashoffset:'1'},{strokeDasharray:'1 1',strokeDashoffset:'0'}],{duration:k==='self'?490:700,easing:'ease-in-out'});
        }
      }
    }
  });
  onClick('playlearn',()=>{
    if(learn.playing){stopLearn();return}
    if(learn.phase<3){runLearn(learn.phase+1,learn.continuous);return}
    if(learn.i===learn.s.a.length-1){learn.i=0;redrawLearn(false)}
    runLearn(0,true);
  });
  onClick('onedraw',()=>runLearn(0,false));
  onClick('prevdraw',()=>jumpLearn(learn.i-1));
  onClick('nextdraw',()=>jumpLearn(learn.i+1));
  onClick('resetlearn',()=>jumpLearn(0));
  onClick('learnsettings',settingsLearn);
  onChange('speed',v=>{learn.rate=Number(v);if(learn.playing)runLearn(learn.phase,learn.continuous)});
  const timeline=$('#timeline');
  timeline.onclick=e=>{const b=e.target.closest('[data-time]');if(b&&learn.s.a.length<=20)jumpLearn(+b.dataset.time)};
  const seek=e=>{
    const r=$('.strip',timeline).getBoundingClientRect();
    const j=clamp(0,Math.floor((e.clientX-r.left)/r.width*learn.s.a.length),learn.s.a.length-1);
    if(j!==learn.i){learn.i=j;redrawLearn(false)}
  };
  timeline.onpointerdown=e=>{if(e.target.closest('.dense')){timeline.setPointerCapture(e.pointerId);seek(e)}};
  timeline.onpointermove=e=>{if(timeline.hasPointerCapture(e.pointerId)&&learn.s.a.length>20)seek(e)};
  $('.deckflow').onclick=e=>{let b=e.target.closest('[data-help]');if(b)helpLearn(b.dataset.help)};
  redrawLearn(false);
}
function jumpLearn(i){
  learn.i=clamp(0,i,learn.s.a.length-1);
  redrawLearn(true);
}
function settingsLearn(){
  const {s,r,fit}=learn,record=s.f==null?byId(state.session):s;
  showDialog('Animation settings',`<p>Each model uses its own fitted network. Changing the rule, width or fold replays the same history from the start.</p>
    <div class="formcol">
      ${field('Sequence',select('lessonseq','Sequence',opts([['demo','15 illustrative draws'],['participant','Study participant · '+record.id],...(typeof game!=='undefined'&&game.s.a.length?[['play','Your current task']]:[])],s===example?'demo':s.f==null?'play':'participant')))}
      ${field('Memory units per deck',select('lessonwidth','Memory units per deck',opts([2,4,6,8],r)))}
      ${field('Fitted network',select('lessonfold','Fitted network',opts([0,1,2,3,4].map(n=>[n,'Fold '+(n+1)]),fit)))}
    </div>
    <p class="hint">For recorded sessions, the network is fixed to the participant’s held-out fold. <a href="#replay">Choose a different participant →</a></p>
    <div class="buttonrow"><button id="applysettings" class="btn primary">Apply settings</button></div>`);
  stopLearn();paintPhase(3,false);
  function sync(){const real=$('#lessonseq').value==='participant';$('#lessonfold').disabled=real;if(real)$('#lessonfold').value=record.f}
  sync();onChange('lessonseq',sync);
  onClick('applysettings',()=>{
    let source=$('#lessonseq').value;
    let news=source==='demo'?example:source==='participant'?record:game.s;
    if(news!==learn.s)learn.i=source==='demo'?3:source==='participant'?state.trial-1:news.a.length-1;
    learn.s=news;learn.i=clamp(0,learn.i,news.a.length-1);learn.r=+$('#lessonwidth').value;learn.fit=+$('#lessonfold').value;
    dialog.close();redrawLearn(true);
  });
}
function helpLearn(which){
  stopLearn();paintPhase(3,false);
  const content={
    event:['Choice & outcome',`<p>Each draw turns over the top card of one of four decks. Its gain and loss enter every deck’s event, even when one amount is zero.</p>
    <p><b>◆ Chosen</b> &nbsp; (1, gain, loss, 0, 0, 0)<br><b>◇ Unchosen</b> &nbsp; (0, 0, 0, 1, gain, loss)</p>
    <p>G stands for gain and L for signed loss. The 1 marks which group of inputs applies. The other three entries stay zero. The model learns separate weights for the two groups, so the same outcome can affect chosen and unchosen decks differently.</p>
    <p>The model divides the gain and signed loss by 100. Brighter green and orange indicate larger amounts on a fixed logarithmic color scale. Gray indicates zero.</p>`],
    ensemble:['Reading the memory update',`<p>Each row is one deck. From left to right, follow its old memory, its learning rates and targets, and its new memory. Each position in a row is a separate unit. All decks use the memories from just before this draw.</p>
    <p>Mint squares represent positive values, peach squares negative values and slate squares values near zero. Each ring fills in proportion to the learning rate. Its center uses the memory colors to show the target.</p>
    <p><b>Event.</b> A filled diamond marks the chosen deck and an open diamond marks each unchosen deck. The colored cells in the legend show the two ways to encode the same gain and loss. Select <b>Event</b> to see the input for each row. The other paths stay active in the model while this view is open.</p><p>Gray paths carry old values directly to the update. A unit moves part of the way toward its target, with a fuller ring indicating a larger fraction.</p>
    <p><b>Own memory.</b> At L2 and L3, every deck reads its own memory through the blue recurrent path.</p>
    <p><b>Chosen memory.</b> At L2 the chosen deck also reads its pre-draw memory through the gold <em>self path</em>. At L3 this same vector reaches each unchosen deck through the gold <em>other path</em>. The two paths have separate weights. Select the gold label to isolate them.</p>
    <p><b>Other-deck mean.</b> At L3 the purple paths average the memories of the other three decks for each row. An unchosen row therefore receives the chosen memory both directly and as part of the average. Line thickness does not represent weight.</p>
    <p>The networks have separate fits. A position need not represent the same feature across networks. Colors saturate at the ends of the target range.</p>`],
    forecast:['Predicting the next choice',`<p>Each deck receives a score from a weighted sum of its updated memory units plus a deck-specific bias. All four scores enter a softmax, so their probabilities add to 100% before rounding.</p><p>Each thin marker shows the probability just before this draw. The colored bars show the forecast for the following draw. These probabilities describe what the model expects the player to do.</p><p>Fit in view · ${nameOf(learn.frame.id)}, fold ${learn.fit+1}.</p>`]
  }[which];showDialog(...content);
}
// Both payoff amounts are present on every draw, including zero values.
// One fixed log scale covers small payoffs and rare large losses across all studies.
// 25 and 2500 are the smallest nonzero and largest magnitudes in these sessions.
function payoffTone(amount,kind){
  const size=Math.abs(amount);
  if(size===0)return {fill:'#3c3e47',ink:'#e0e2e9'};
  const w=Math.min(1,Math.log1p(size/25)/Math.log1p(2500/25));
  const [base,peak]=kind==='gain'?[[87,152,134],[178,232,208]]:[[167,91,68],[252,212,166]];
  const rgb=base.map((v,k)=>Math.round(v+(peak[k]-v)*w));
  const light=rgb.reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*Math.pow((c/255+.055)/1.055,2.4),0);
  return {fill:`rgb(${rgb.join(',')})`,ink:light>.18?'#020608':'#fff'};
}
// The same normalized triple occupies the first or last three input positions.
// Use these exact vectors in the diagram and the gate calculation below.
function drawEvent(gain,loss){
  const g=payoffTone(gain,'gain'),l=payoffTone(loss,'loss');
  const triple=[1,Math.fround(gain/100),Math.fround(loss/100)];
  const label=[gain?'a gain':'zero gain',loss?'a loss':'zero loss'].join(' and ');
  return {gain,loss,label,chosen:[...triple,0,0,0],unchosen:[0,0,0,...triple],
    colors:`--gain:${g.fill};--gain-ink:${g.ink};--loss:${l.fill};--loss-ink:${l.ink}`};
}
function eventDiamond(chosen){
  return `<svg class="eventmark ${chosen?'on':'off'}" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.6 14.1 8 8 14.4 1.9 8Z"/></svg>`;
}
function eventVector(event,chosen,labels=false){
  const role=chosen?'chosen':'unchosen';
  const cells=event[role].map((value,k)=>{
    const index=k%3,active=(k<3)===chosen;
    const kind=active?['flag','gain','loss'][index]:'zero';
    const text=active?['1','G','L'][index]:'0';
    return `<span class="vcell ${kind}" data-value="${value}">${labels?text:''}</span>`;
  });
  return `<span class="eventvector" data-role="${role}" style="${event.colors}" aria-hidden="true">
    <span class="triple">${cells.slice(0,3).join('')}</span>
    <span class="triple">${cells.slice(3).join('')}</span>
  </span>`;
}
function eventKey(event){
  const entry=chosen=>`<div class="keyentry" role="img" title="${chosen?'Chosen · (1, gain, loss, 0, 0, 0)':'Unchosen · (0, 0, 0, 1, gain, loss)'}" aria-label="${chosen?'Solid diamond, chosen. One, gain, loss, zero, zero, zero.':'Open diamond, unchosen. Zero, zero, zero, one, gain, loss.'}">
    <span class="rolelabel">${eventDiamond(chosen)}${chosen?'Chosen':'Unchosen'}</span>
    ${eventVector(event,chosen,true)}
  </div>`;
  return `<div class="eventkey" role="group" aria-label="Event inputs">${entry(true)}${entry(false)}</div>`;
}
function eventNote(a=learn.frame.a){
  return `${decks[a]} uses the first three inputs. ${deckNames(a)} use the last three. G and L come from the same card in both cases.`;
}
function eventHtml(){
  const f=learn.frame;
  return `${eventKey(f.event)}
    <div class="artwrap">${drawPiles(f.a,f.event)}</div>
    <div class="outcomekey" style="${f.event.colors}">
      <div class="eventname"><b><span class="prefix">Deck </span>${decks[f.a]}</b> chosen</div>
      <div class="resultstamp"><span><i class="gain">G</i>Gain</span><span><i class="loss">L</i>Loss</span></div>
    </div>`;
}
function probHtml(){
  const {probs:p,probs0:q}=learn.frame;
  return `<div class="chartlabel">Predicted likelihood</div><div class="forecast">
  ${p.map((v,i)=>`<div class="predrow" style="--deck:${cols[i]}"><span class="letter">${decks[i]}</span>
    <div class="track"><b style="--pre:${100*q[i]}%;--post:${100*v}%"></b><i style="left:${q[i]*100}%" title="Before this draw"></i></div><strong class="sr">${pct(v)}</strong></div>`).join('')}</div>
    <div class="prior"><i></i>Before this draw</div>`
}
function timelineHtml(){
  const {s,i}=learn, n=s.a.length;
  return `<div class="timehead"><b>Choice sequence</b><button class="timeorigin" id="timeorigin">${s===example?'Illustrative':s.f==null?'Your task':'Recorded session'} ${icon('down',13)}</button></div>
    <div class="strip ${n>20?'dense':''}">${[...s.a].map((d,j)=>`<button data-time="${j}" ${n>20?'tabindex="-1"':''} class="beat ${j<i?'past':j===i?'now':'future'}" aria-pressed="${j===i}" aria-label="Draw ${j+1}, deck ${d}" style="--deck:${cols[index(d)]}" title="Draw ${j+1} · ${d}">${n>20?'':d}</button>`).join('')}</div>`
}
function showRule(){
  $('#learningnote').innerHTML=`<div class="ruletext"><b>L${learn.l}</b><span id="rulestep">${laneNote()}</span></div>`;
}
function compareRules(){
  stopLearn();paintPhase(3,false);
  const area=$('#alllevels');
  area.scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth',block:area.offsetHeight>innerHeight-50?'start':'center'});
}
function paintPhase(q,animate){
  const board=$('.board');if(!board)return;
  if(animate)delete $('#ensemble').dataset.trace;
  board.classList.toggle('still',!animate);board.dataset.phase=q;
  learn.phase=q;
  const f=learn.frame;
  const msg=[
    eventNote(f.a),
    laneNote(),
    'Each unit moves toward the color at the center of its ring. A fuller ring carries it farther toward the target.',
    'The model combines all updated memories to predict the next choice. Deck '+decks[best(f.probs)]+' is now most likely.'
  ];
  $('#rulestep').textContent=animate?msg[q]:laneNote();
  $('.probstage .chartlabel').textContent=q<3?'Before this draw':'Predicted likelihood';
  $$('.stage').forEach((s,i)=>s.classList.toggle('live',i===(q<1?0:q<3?1:2)&&animate));
  if(!animate)board.classList.add('paused');
  if(animate&&q===3)choices.play(.48/learn.rate);
  $$('.predrow strong').forEach((e,j)=>e.textContent=pct((q<3?learn.frame.probs0:learn.frame.probs)[j]));
}
function runLearn(q,continuous){
  stopLearn();
  if(innerWidth<=909&&!reduceMotion.matches){
    const board=$('.board'),r=board.getBoundingClientRect();
    if((r.top<0||r.bottom>innerHeight)&&r.height<=innerHeight)board.scrollIntoView({behavior:'smooth',block:'center'});
  }
  let token=learn.epoch;
  learn.playing=true;learn.continuous=continuous;updatePlayer();
  const b=$('.board');clearTimeout(learn.flash);b.classList.remove('paused','still','changing');
  b.style.setProperty('--tempo',(1/learn.rate)+'');
  function move(step){
    if(token!==learn.epoch||!$('.board'))return;
    if(step>3){
      if(!continuous||learn.i===learn.s.a.length-1){
        stopLearn();paintPhase(3,false);return;
      }
      learn.i++;renderFrame();step=0;
    }
    paintPhase(step,true);
    if(step===3)notice('Draw '+(learn.i+1)+', deck '+decks[learn.frame.a]+'. Most likely next deck '+decks[best(learn.frame.probs)]+'.');
    learn.timer=setTimeout(()=>move(step+1),[760,850,910,1490][step]/learn.rate);
  }
  move(q)
}
function renderFrame(){
  learn.frame=frameFor(learn.l);hideTip();
  $('#drawface').innerHTML=eventHtml();
  $('#probabilities').innerHTML=probHtml();
  $('#timeline').innerHTML=timelineHtml();
  onClick('timeorigin',settingsLearn);
  showRule();drawEnsemble();
  drawPlate([1,2,3].map(l=>l===learn.l?learn.frame:frameFor(l)));
  choices.draw();
  updatePlayer();
}
function redrawLearn(animate){
  stopLearn();clearTimeout(learn.flash);$('.board').classList.remove('changing');renderFrame();paintPhase(3,false);
  if(animate&&!reduceMotion.matches){
    choices.play();
    let b=$('.board');b.classList.remove('paused');
    b.classList.add('changing');
    clearTimeout(learn.flash);learn.flash=setTimeout(()=>b.classList.remove('changing'),850)
  }
}
function sendToLearn(s,trial){
  stopLearn();
  const m=defs[state.model];
  Object.assign(learn,{s,i:trial-1,fit:s.f??0,r:[2,4,6,8].includes(m.r)&&m.l?m.r:defaultMemoryWidth,l:m.l||3});
  go('learn')
}

// Read the three pre-activations for one cell using the row-major fit.
// The two affine branches of the target are combined only after computing the reset gate.
function gateDetails(d,u){
  const {frame:f,r,l}=learn,p=f.p,W=3*r,chosen=d===f.a;
  const sigmoid=x=>1/(1+Math.exp(-x));
  const projection=(weights,vec,offset,j)=>vec.reduce((total,v,k)=>total+v*weights[(offset+k)*W+j],0);
  const triple=fn=>[u,u+r,u+2*r].map(fn);
  const vector=chosen?f.event.chosen:f.event.unchosen;
  const input=[[chosen?'Event · chosen':'Event · unchosen',triple(j=>projection(p.Wx,vector,0,j))]];
  if(l===3){
    const avg=f.before[d].map((_,k)=>sum(f.before.filter((_,j)=>j!==d).map(v=>v[k]))/3);
    input.push(['Other-deck mean',triple(j=>projection(p.Wx,avg,6,j))]);
  }
  if(l===3||l===2&&chosen)input.push([(chosen?'Self path · ':'Other path · ')+decks[f.a],triple(j=>projection(p.Wx,f.before[f.a],l===2?6:chosen?6+r:6+2*r,j))]);
  input.push(['Input bias',triple(j=>p.bx[j])]);
  const x=[0,1,2].map(k=>sum(input.map(pair=>pair[1][k])));
  const y=triple(j=>p.bh[j]+(l===1?0:projection(p.Wh,f.before[d],0,j)));
  const g=sigmoid(x[1]+y[1]),z=sigmoid(x[0]+y[0]),target=Math.tanh(x[2]+g*y[2]);
  return {input,x,y,retention:z,reset:g,rate:1-z,target};
}

function ruleChoices(){
  const labels=['','Event only','+ Own memory','+ Other decks'];
  const detail=['','Only the event','Event and own memory','Event, own memory and other decks’ memories'];
  const items=[1,2,3].map(k=>{
    const paths=['M5 5 H11 Q16 5 16 10 V12 Q16 16 21 16 H27','M5 27 H11 Q16 27 16 22 V20 Q16 16 21 16 H27','M5 16 H27'];
    const sig=paths.map((p,i)=>`<g class="siginput sig${i+1} ${k<=i?'absent':''}">${k>i?`<path d="${p}"/>`:''}<circle cx="5" cy="${[5,27,16][i]}" r="3.6"/></g>`).join('');
    return `<button type="button" data-opt="${k}" aria-pressed="${k===learn.l}" aria-label="L${k}. ${detail[k]}">
      <svg aria-hidden="true" viewBox="0 0 36 32" width="36" height="32" class="signature">${sig}<rect x="25" y="11" width="10" height="10" rx="2.7"/></svg>
      <span><b>L${k}</b><span>${labels[k]}</span></span></button>`
  });
  return `<div id="learning-rule" class="levels" role="group" aria-labelledby="ruleprompt">${items.join('')}</div>`
}
// A deck is a row. A column keeps the same unit index within each deck.
// The private value path and the inputs to the gates are drawn separately.
function deckNames(a){
  const [b,c,d]=decks.filter((_,i)=>i!==a);
  return b+', '+c+' and '+d;
}
function laneNote(l=learn.l,a=learn.frame.a,focus=learn.focusPath){
  if(focus==='event')return eventNote(a);
  const deck=decks[a],rest=deckNames(a);
  if(l===1)return 'The three unchosen decks share the same event, so their rates and targets match even when their memories differ.';
  if(l===2)return focus?
    `Self path · ${deck} → ${deck}. Only the chosen deck receives this extra copy of its own pre-draw memory.`:
    `Each deck reads its own memory (blue). Deck ${deck} reads that same memory again through the gold self path.`;
  if(focus)return `Self path · ${deck} → ${deck}. Other path · ${deck} → ${rest}. Each path has its own weights and uses the same pre-draw memory.`;
  return `The gold paths carry ${deck}’s old memory back to ${deck} and directly to ${rest}. Each purple input averages the other three decks.`
}
const laneGuide=[
  null,
  'Blue lines carry each deck’s own memory to its learning rule, whether or not that deck was chosen.',
  'Each row receives the mean memory of the other three decks. The purple paths include the chosen deck for every unchosen row.',
  'Every level carries each unit’s old value into its own update. This gray path skips the learning rule.'
];
function inkLevel(v){
  // A fixed, diverging colour scale for memory values and targets.
  const zero=[104,115,133],end=v>0?[145,219,197]:[241,177,143];
  const w=Math.pow(Math.min(1,Math.abs(v)),.72);
  return 'rgb('+zero.map((z,i)=>Math.round(z+(end[i]-z)*w)).join(',')+')';
}
function rateDial(a,t){
  return `<svg class="gateDial" viewBox="0 0 24 24" aria-hidden="true">
    <circle class="rim" cx="12" cy="12" r="10.1" />
    <circle class="sweep" cx="12" cy="12" r="10.1" pathLength="100" stroke-dasharray="${100*a} 100" transform="rotate(-90 12 12)" />
    <circle class="centre" cx="12" cy="12" r="6.25" fill="${inkLevel(t)}"/>
  </svg>`;
}
// All recipients read the chosen state from before this draw. In the hierarchy
// W_self and W_other transform the same vector with two distinct weight blocks.
// Give every destination a continuous curve from the same source. Steeper
// tangents for the farther rows separate the paths at the memory itself.
function chosenLinks(l,a){
  if(l<2)return '';
  const src=34+68*a+7,targets=l===2?[a]:[0,1,2,3];
  const links=targets.map(d=>{
    const y=34+68*d,low=y+13,span=Math.abs(d-a);
    const turn=d===a?`Q178 ${low} 194 ${low}`:
      `C${212-12*span} ${src+.32*(low-src)} 228 ${low} 256 ${low}`;
    const path=`M166 ${src} ${turn} H265 C282 ${low} 280 ${y} 297 ${y}`;
    return `<g class="chosen-wire ${d===a?'self-path':'other-path'}" data-from="${a}" data-to="${d}">
      <path class="backline" d="${path}"/><path class="rail" d="${path}"/>
      <path class="goldpulse" pathLength="1" d="${path}"/></g>`;
  });
  return `<g class="chosen-branch" data-source="${a}">${links.join('')}<circle cx="166" cy="${src}" r="3.4" class="source-dot"/></g>`;
}
function allLinks(l,chosen,mini){
  const paths={self:[],others:[],event:[],carry:[],merge:[]};
  const join=(type,d,to,from)=>`<g class="thread via-${type}" data-to="${to}" data-from="${from}"><path class="rail" d="${d}"/><path class="light" d="${d}" pathLength="1"/></g>`;
  const mid=d=>d*68+34;
  for(let d=0;d<4;d++){
    const y=mid(d);
    if(l>2)for(let j=0;j<4;j++)if(j!==d){
      paths.others.push(join('others',`M166 ${mid(j)} C205 ${mid(j)} 190 ${y-6} 227 ${y-6} H267 Q284 ${y-6} 297 ${y}`,d,j));
    }
    if(l>1)paths.self.push(join('self',`M166 ${y} H297`,d,d));
    paths.event.push(join('event',`M267 ${y-19} H274 C289 ${y-19} 278 ${y} 297 ${y}`,d,'event'));
    paths.event.push(`<circle class="gatePort" cx="297" cy="${y}" r="2.9"/>`);
    if(!mini){
      paths.event.push(join('flat',`M278 ${y} H297`,d,'event'));
      paths.carry.push(join('carry',`M100 ${y+11.5} Q100 ${y+25} 120 ${y+25} H462 Q485 ${y+25} 485 ${y+5}`,d,d));
      paths.merge.push(join('merge',`M458 ${y} H480 M490 ${y} H510`,d,d));
      paths.merge.push(`<g class="stitch" data-to="${d}" transform="translate(485 ${y})"><circle r="4"/><path d="M19-4 25 0 19 4"/></g>`)
    }
  }
  return `<svg class="loom" aria-hidden="true" viewBox="0 0 ${mini?464:640} 272" preserveAspectRatio="none">
    ${['carry','others','self'].map(k=>paths[k].join('')).join('')}${chosenLinks(l,chosen)}${paths.event.join('')}${paths.merge.join('')}
  </svg>`;
}
function allDiagram(f,l,mini=false){
  const band=(vec,key,old=vec)=>`<div class="band ${key}">${vec.map((v,n)=>`<i style="--base:${inkLevel(old[n])};--inkvalue:${inkLevel(v)};--lag:${n*27}ms"></i>`).join('')}</div>`;
  const rows=decks.map((v,k)=>`<div class="webrow ${k===f.a?'picked':''}" data-lane="${k}" role="img" aria-label="Deck ${v}${k===f.a?', chosen':', unchosen'}. Deck ${decks[f.a]} yielded ${f.event.label}. Gain ${points(f.event.gain)}, loss ${points(f.event.loss)}. All memory units with their rates and targets.">
    <span class="lanekey">${v}</span>${band(f.before[k],'earlier')}
    <span class="pip" title="Deck ${v} was ${k===f.a?'chosen':'unchosen'}. Deck ${decks[f.a]} yielded ${f.event.label}.">${eventDiamond(k===f.a)}</span>
    ${mini?'':`<span class="eventwide">${eventDiamond(k===f.a)}${eventVector(f.event,k===f.a)}</span>`}
    <div class="dialrow">${f.rate[k].map((rate,n)=>rateDial(rate,f.target[k][n])).join('')}</div>
    ${mini?'':band(f.after[k],'later',f.before[k])}
  </div>`).join('');
  return `<div class="allmap ${mini?'thumbnail':'feature'}" data-rule="${l}" style="--count:${f.before[0].length}">
    <div class="lanehead"><span class="earlier">Before</span><span class="eventhead">Event</span>${mini?'':`<span class="payhead">Event input</span>`}<span class="dialrow" title="The arc shows the learning rate. The center shows the target.">${mini?'Rate &amp; target':'<i class="ratemark"></i>Rate <i class="targetmark"></i>Target'}</span>${mini?'':'<span class="later">After</span>'}</div>
    <div class="streams">${allLinks(l,f.a,mini)}${rows}</div></div>`;
}
function setPathFocus(path){
  const g=$('#ensemble'),a=decks[learn.frame.a];
  learn.focusPath=path==='chosen'&&learn.l===1?null:path;
  for(const key of ['event','chosen']){
    const button=$('#trace'+key),on=learn.focusPath===key;
    button.setAttribute('aria-pressed',String(on));
    const help=key==='event'?'Show the six event inputs for every deck':'Isolate the extra memory paths from deck '+a;
    button.title=on?'Show all paths':help;
    g.classList.toggle('focus'+key,on);
  }
  delete g.dataset.trace;
  $('#rulestep').textContent=laneNote();
}
function drawEnsemble(){
  const {frame,l}=learn;
  $('#ensemble').innerHTML=allDiagram(frame,l);
  const roles=['Event','Own<span> memory</span>','Mean<span> of others</span>','Old<span> value</span>',decks[frame.a]+'’s memory'];
  $('#routekey').innerHTML=[0,1,2,4,3].map(i=>{
    const toggle=i===0?'event':i===4?'chosen':'';
    const attrs=toggle?`id="trace${toggle}" data-toggle="${toggle}" aria-controls="ensemble"`:`aria-label="${laneGuide[i]}"`;
    const off=(i>0&&i<3&&i>=l)||(i===4&&l===1);
    return `<button class="routekey rk${i}" type="button" data-tip="${i}" ${attrs} ${off?'disabled':''}><i></i><span class="routename">${roles[i]}</span></button>`;
  }).join('');
  setPathFocus(learn.focusPath);
  const guide=el=>{
    const i=el?.dataset.tip;
    if(i!=null&&!el.disabled&&learn.focusPath!==el.dataset.toggle){
      $('#ensemble').dataset.trace=i;
      $('#rulestep').textContent=i==='4'?laneNote(l,frame.a,'chosen'):i==='0'?eventNote():laneGuide[i];
    }else{
      delete $('#ensemble').dataset.trace;
      if(!learn.playing)$('#rulestep').textContent=laneNote()
    }
  };
  for(const key of $$('#routekey button')){
    const toggle=key.dataset.toggle;
    key.onpointerenter=e=>{if(e.pointerType!=='touch')guide(key)};
    key.onfocus=()=>{if(!toggle)guide(key)};
    key.onpointerleave=key.onblur=()=>guide(null);
    key.onclick=()=>toggle?setPathFocus(learn.focusPath===toggle?null:toggle):guide(key);
  }
}
function drawPlate(frames){
  const chosen=decks[frames[0].a],rest=deckNames(frames[0].a);
  const headings=['Event only','Event + own memory','Event + all memories'];
  const lines=[
    `The event alone sets the rates and targets. ${rest} are all unchosen and receive the same outcome from ${chosen}, so their rings match.`,
    `All decks read their own memory (blue). The chosen deck ${chosen} also receives its own memory through the gold self path.`,
    `The gold path now also carries ${chosen}’s memory to ${rest}. Each receives it both directly and in the average of the other decks (purple).`
  ];
  $('#panoramas').innerHTML=frames.map((f,i)=>`<article class="plate" data-model="${i+1}">
    <button class="platehead" type="button" data-rulejump="${i+1}" aria-label="Show L${i+1} above">
      <b>L${i+1}</b><span>${headings[i]}</span>${icon('right',15)}
    </button>
    <div class="miniboard">${allDiagram(f,i+1,true)}</div><p>${lines[i]}</p>
  </article>`).join('');
  $$('[data-rulejump]').forEach(btn=>btn.onclick=()=>{
    $('#learning-rule [data-opt="'+btn.dataset.rulejump+'"]').click();
    $('.learnintro').scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
  });
}
function overviewGuide(){
  return `<div class="readkey">
    <span class="dialguide">${rateDial(.69,.86)}<span>Arc <b>Learning rate</b></span><span>Center <b>Target</b></span></span>
    <span class="hueguide"><b>Memory and target</b><span>Negative</span><i></i><span>Positive</span></span>
  </div>`
}
