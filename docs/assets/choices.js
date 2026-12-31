/* Choice rules share a draw, fold, learning level and width. Each has its own fit. */
'use strict';
const choices=(()=>{
  const models=[
    ['cmRNN','Own memory','Each deck’s score depends only on its own memory and a bias. A softmax converts the four scores to choice probabilities.'],
    ['cmRNN-X','Across decks','The purple paths carry the other three decks’ memories. Their mean interacts with the deck’s own memory to determine its score.'],
    ['cmRNN-S','Policy mixture','A GRU updates its state using a summary of all four memories. The ring shows the resulting policy weights, which all decks share.']
  ];
  let observer;
  function section(){
    return `<section class="panel panorama" id="choicerules" aria-labelledby="choiceheading">
      <div class="panoheader">
        <div><h2 id="choiceheading">How do memories guide choice?</h2>
          <p>Each model learns its own memories from the same draws.</p>
        </div>
        <div class="choicecontrols">
          <div class="choicejump">${iconBtn('choiceback','prev','Previous draw for all three models')}<span id="choicedraw"></span>${iconBtn('choiceforward','next','Next draw for all three models')}</div>
          <button class="btn primary" id="replaychoice" type="button" aria-label="Replay the three choice rules">${icon('repeat',16)}Replay</button>
        </div>
      </div>
      <p id="choicewidth" class="hint" hidden>These three models use six units per deck. The two extensions have no eight-unit fits.</p>
      <div id="choiceplates">${models.map(([model,title,caption],i)=>`<article class="plate" data-rule="${i}">
        <h3 class="platehead"><b>${model}</b>${title}</h3>
        <button class="miniboard decision" type="button" aria-label="Replay ${model} from memory to choice"></button>
        <p>${caption}</p>
      </article>`).join('')}</div>
    </section>`;
  }
  // Four aligned deck rows. All output bars share a probability axis from 0 to 1.
  // Keep the rows aligned across panels, with room for the shared GRU in the middle.
  const rowY=[48,94,160,206],y=i=>rowY[i];
  const label=(x,t)=>`<text x="${x}" y="16" class="dlabel">${t}</text>`;
  function route(d,kind){
    return `<g class="route ${kind}">
      <path class="wire" d="${d}"/><path class="spark" d="${d}" pathLength="1"/>
    </g>`;
  }
  function memory(row,i){
    const step=64/row.length;
    return `<g class="dmem" transform="translate(0 ${y(i)})">
      <text x="8" y="4">${decks[i]}</text>
      ${row.map((value,k)=>`<rect x="${22+k*step}" y="-7.5" width="${step-2.6}" height="15" rx="2.25" fill="${inkLevel(value)}"/>`).join('')}
    </g>`;
  }
  function output(p,i,f){
    const h=y(i);
    // The three colored lengths add to the fitted probability for this deck.
    let start=0;
    const parts=f.mix?.map((w,k)=>{
      const span=82*w*f.policies[k][i];
      const part=`<rect class="policy p${k}" x="${start}" width="${span}" height="10" fill="currentColor"/>`;
      start+=span;
      return part;
    }).join('');
    return `${route(`M${f.mix?215:222} ${h}H241`,'last')}
      <path class="darrow" d="M236 ${h-3.4}l5 3.4-5 3.4"/>
      <g class="prediction deck${i}" transform="translate(248 ${h-5})">
        <rect width="82" height="10" rx="5" class="dtrack"/>
        <g class="finalbar">
          <rect width="${82*p}" height="10" rx="5" class="probfill"/>
          ${parts?`<clipPath id="mixcap${i}"><rect width="${82*p}" height="10" rx="5"/></clipPath>
            <g class="contributions" clip-path="url(#mixcap${i})">${parts}</g>`:''}
        </g>
      </g>`;
  }
  // At X, three purple routes meet at a mean before entering each score.
  function scoring(cross){
    let others='',scores='';
    for(let i=0;i<4;i++){
      const h=y(i);
      if(cross){
        for(let j=0;j<4;j++)if(j!==i){
          others+=route(`M89 ${y(j)}C116 ${y(j)} 113 ${h-12} 140 ${h-12}`,'across');
        }
        others+=`<circle cx="140" cy="${h-12}" r="2.75" class="meanpoint"/>${route(`M140 ${h-12}C151 ${h-12} 149 ${h-4} 154 ${h-3}`,'average')}`;
      }
      scores+=`${route(`M89 ${h}H154`,'direct')}
        <g transform="translate(160 ${h})"><circle class="score" r="7"/><circle class="scorepoint" r="2.6"/></g>
        ${route(`M167 ${h}H199`,'tosoft')}`;
    }
    return `${label(160,'Score')}${others}${scores}
      <g class="softmax">
        <rect x="199" y="33" width="23" height="188" rx="11.5"/>
        <text transform="translate(214.5 127) rotate(-90)">Softmax</text>
      </g>`;
  }
  // The GRU reads pooled memories. A linear readout and softmax yield the shared weights.
  function policyGate(f){
    const arcs=f.mix.map((w,k)=>{
      const offset=sum(f.mix.slice(0,k)),old=f.mix0[k],start=sum(f.mix0.slice(0,k));
      return `<circle r="13" pathLength="1" stroke-dasharray="${w} ${1-w}" stroke-dashoffset="${-offset}"
        style="--previous-arc:${old} ${1-old};--previous-offset:${-start}" class="policy p${k}"/>`;
    }).join('');
    return `<g class="policy-gate">
      ${route('M90 127H121','gate-in')}
      <path class="darrow" d="M116 123.5l5 3.5-5 3.5"/>
      <g class="gru" transform="translate(143 127)"><text y="4.5">GRU</text></g>
      ${route('M165 127H188','gate-out')}
      <path class="darrow" d="M183 123.5l5 3.5-5 3.5"/>
      <g class="weights" transform="translate(210 127) rotate(-90)">${arcs}</g>
      ${route(`M210 111V${y(0)}`,'shared')}
      ${route(`M210 143V${y(3)}`,'shared')}
    </g>`;
  }
  function mixture(f){
    return label(143,'Policies')+label(210,'Weights')+policyGate(f)+decks.map((_,i)=>{
      const h=y(i);
      const bars=f.policies.map((p,k)=>{
        const t=h+10*(k-1);
        return `<g class="policy p${k}">
          ${route(`M90 ${h} C104 ${h} 105 ${t} 116 ${t}`,'split')}
          <g transform="translate(120 ${t-2.5})">
            <rect width="47" height="5" rx="2.5" class="dtrack"/>
            <rect width="${47*p[i]}" height="5" rx="2.5" class="policyfill"/>
          </g>
          ${route(`M171 ${t} C186 ${t} 191 ${h+(k-1)*2} 205 ${h+(k-1)*2}`,'merge')}
        </g>`;
      }).join('');
      return `${bars}<circle class="mixpoint" cx="210" cy="${h}" r="4.7"/>`;
    }).join('');
  }
  function diagram(f,i){
    return `<svg viewBox="0 0 336 228" aria-hidden="true" focusable="false">
      ${label(53,'After')}${label(289,'Next choice')}
      ${f.mix?'<rect class="memory-pool" x="18" y="31" width="70.5" height="192" rx="11"/>':''}
      ${f.after.map(memory).join('')}
      ${i===2?mixture(f):scoring(i===1)}
      ${f.probs.map((p,i)=>output(p,i,f)).join('')}
    </svg>`;
  }
  function draw(){
    const {l,r,s,i}=learn;
    const width=Math.min(6,r), suffix=l+'r'+width;
    const frames=[r===width?learn.frame:frameFor(l,'l'+suffix),
      frameFor(l,'x'+suffix+'d16'),frameFor(l,'s'+suffix+'gru3')];
    $('#choicewidth').hidden=width===r;
    $('#choiceback').disabled=i===0;
    $('#choiceforward').disabled=i===s.a.length-1;
    $('#choicedraw').textContent='Draw '+(i+1)+' · '+s.a[i];
    $$('#choiceplates .decision').forEach((b,n)=>{
      const f=frames[n];
      b.classList.remove('flowing');
      b.dataset.fit=f.id;
      b.innerHTML=diagram(f,n);
      const forecast=decks.map((d,j)=>d+' '+pct(f.probs[j])).join(', ');
      b.dataset.summary=models[n][0]+' next choice probabilities. '+forecast+'.';
    });
    syncMotion();
  }
  function syncMotion(){
    for(const b of $$('#choiceplates .decision')){
      b.disabled=reduceMotion.matches;
      b.setAttribute('aria-label',(b.disabled?'':'Replay. ')+b.dataset.summary);
    }
  }
  reduceMotion.addEventListener('change',syncMotion);
  function play(scale=1,boards=$$('#choiceplates .decision')){
    if(reduceMotion.matches||!boards.length)return;
    if(!boards.some(b=>{
      const box=b.getBoundingClientRect();
      return box.top<innerHeight&&box.bottom>0;
    }))return;
    boards.forEach(b=>b.classList.remove('flowing'));
    void boards[0].offsetWidth;
    boards.forEach(b=>{
      b.style.setProperty('--tick',scale+'ms');
      b.classList.add('flowing');
    });
  }
  function connect(){
    const replay=boards=>{
      if(learn.playing||learn.phase!==3){stopLearn();paintPhase(3,false)}
      play(1,boards);
    };
    onClick('choiceback',()=>jumpLearn(learn.i-1));
    onClick('choiceforward',()=>jumpLearn(learn.i+1));
    onClick('replaychoice',()=>replay());
    $$('#choiceplates .decision').forEach(b=>b.onclick=()=>replay([b]));
    if('IntersectionObserver' in window&&!reduceMotion.matches){
      observer=new IntersectionObserver(entries=>{
        const incoming=entries.filter(e=>e.isIntersecting&&e.intersectionRatio>=.54).map(e=>e.target);
        incoming.forEach(b=>observer.unobserve(b));
        play(1,incoming);
      },{threshold:.54});
      $$('#choiceplates .decision').forEach(b=>observer.observe(b));
    }
  }
  function disconnect(){observer?.disconnect()}
  return {section,connect,disconnect,draw,play};
})();
