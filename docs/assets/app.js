'use strict';
const routes={learn:'How the cmRNN learns',data:'Study data',models:'Model comparison',replay:'Trial replay',lab:'Sequence lab',play:'Play the IGT',about:'Methods & credits'};
function go(page){
  if(location.hash==='#'+page){navigate();return}
  location.hash=page;
}
function closeMenu(){ $('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');$('#menu').setAttribute('aria-label','Open navigation') }
function navigate(){
  deactivate();deactivate=()=>{};resizeView=()=>{};closeMenu();
  dialog.close();hideTip();
  let page=location.hash.slice(1);
  if(page==='content')page=state.page||'learn';
  if(!Object.hasOwn(routes,page))page='learn';
  state.page=page;
  $$('header a').forEach(a=>{if(a.hash==='#'+page&&!a.classList.contains('brand'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title=routes[page]+' · cmRNN Explorer';
  main.className='wrap view-'+page;
  if(page==='learn')learnPage();
  if(page==='data')dataPage();
  if(page==='models')modelPage();
  if(page==='replay')replayPage();
  if(page==='lab')labPage();
  if(page==='play')playPage();
  if(page==='about')aboutPage();
  if(location.hash==='#choicerules'||location.hash==='#alllevels'){
    const panel=$(location.hash);
    panel.scrollIntoView({block:panel.offsetHeight>innerHeight-50?'start':'center',behavior:'instant'});
  }else window.scrollTo(0,0);
}
onClick('menu',()=>{
  const show=$('#nav').classList.toggle('open');
  $('#menu').setAttribute('aria-expanded',show);$('#menu').setAttribute('aria-label',show?'Close navigation':'Open navigation')
});
document.addEventListener('click',e=>{
  if(!e.target.closest('#menu'))closeMenu();
  const link=e.target.closest('a[href^="#"]');
  if(link?.hash==='#content'){e.preventDefault();main.focus();return}
  if(link&&link.hash===location.hash){dialog.close();if(link.hash!=='#content')window.scrollTo(0,0)}
});
dialog.addEventListener('click',e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dialog.close()}});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenu();
  if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input, select, textarea, a, summary')||(e.key===' '&&e.target.closest('button')))return;
  const k=e.key;
  if(['ArrowLeft','ArrowRight',' '].includes(k)&&['learn','replay'].includes(state.page)){
    const ids=state.page==='learn'?['prevdraw','nextdraw','playlearn']:['replayprev','replaynext','replayplay'];
    const button=$('#'+ids[k===' '?2:k==='ArrowLeft'?0:1]);
    if(button){e.preventDefault();button.click()}
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)deactivate()});
let rez;window.addEventListener('resize',()=>{clearTimeout(rez);rez=setTimeout(()=>{hideTip();resizeView()},90)});
window.addEventListener('scroll',hideTip,{passive:true});
window.addEventListener('hashchange',navigate);
if('scrollRestoration' in history)history.scrollRestoration='manual';
navigate();
