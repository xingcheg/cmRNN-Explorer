/* Original engraved playing cards. Geometry is shared by the animated diagram and task. */
'use strict';
const inks=[['#72a399','#50777a'],['#c37c5c','#a45541'],['#688bb1','#45628a'],['#977aaf','#735689']];
const stock=inks.map(([back,dark],i)=>{
  const repeat=(n,f)=>Array.from({length:n},(_,k)=>f(k)).join('');
  // Two interleaved families of petals form a single engraved rosette.
  const petal=repeat(20,k=>`<path d="M0-25Q-18-37 0-52Q18-37 0-25Z" transform="rotate(${k*18})"/>`);
  const rays=repeat(40,k=>`<path d="M0-38V-${k%2?54:48}" transform="rotate(${k*9})"/>`);
  const diamond='M0-4.4 3.2 0 0 4.4-3.2 0Z';
  const corner=`<g fill="#fff7e7"><text x="20" y="30" font-family="Georgia,serif" font-weight="bold" font-size="18" text-anchor="middle">${decks[i]}</text>
    <path transform="translate(20 39) scale(.82)" d="${diamond}"/>
    <path transform="translate(114 20)" d="${diamond}"/>
    <path transform="translate(67 24) scale(1.3)" d="${diamond}"/>
   </g><g fill="none" stroke="#fff4db" stroke-width=".95">
     <path d="M36 15H98M33 22H49L56 28H59 M75 28H78L85 22H101M15 51V70 M119 32V70"/>
     <path d="M25 52 40 32H50M109 52 94 32H84M15 82L21 67M119 82L113 67"/>
   </g>`;
  return `<svg viewBox="0 0 134 190" aria-hidden="true">
    <rect x=".8" y=".8" width="132.4" height="188.4" rx="10" fill="#fffaf0" stroke="#ebe5d5" stroke-width="1.4"/>
    <rect x="4.8" y="4.8" width="124.4" height="180.4" rx="6.7" fill="${back}"/>
    <rect x="8.8" y="8.8" width="116.4" height="172.4" rx="4.4" fill="none" stroke="#fff4db" stroke-width="1.15"/>
    ${corner}<g transform="rotate(180 67 95)">${corner}</g>
    <g transform="translate(67 95)" fill="none" stroke="#fff4db">
      <g stroke-width=".85" opacity=".94">${petal}</g>
      <g stroke-width="1.05">${rays}</g>
      <circle r="36" stroke-width="1"/>
      <g class="cardseal"><circle r="32.5" fill="#fffbf2" stroke="none"/>
      <circle r="29" stroke="${dark}" stroke-width=".85"/>
      <text text-anchor="middle" y="14" font-family="Georgia,serif" font-size="40" font-weight="bold" fill="${dark}" stroke="none">${decks[i]}</text></g>
    </g></svg>`;
});
function card(i,cls=''){
  return `<span class="cardart ${cls}" style="--deck:${cols[i]}">${stock[i]}</span>`;
}

// A top card turns over in place. The card underneath stays on the stack.
function drawPiles(chosen,event){
  const deck=decks[chosen];
  const chip=(x,kind)=>`<g transform="translate(${x} 134)">
    <rect x="-24" y="-24" width="48" height="48" rx="8" fill="var(--${kind})"/>
    <text class="payletter" y="12" text-anchor="middle" fill="var(--${kind}-ink)" font-family="Helvetica,Arial,sans-serif" font-size="34" font-weight="bold">${kind==='gain'?'G':'L'}</text>
  </g>`;
  const face=`<svg class="payface" viewBox="0 0 134 190" aria-hidden="true">
    <rect x="1" y="1" width="132" height="188" rx="11" fill="#fffaf0" stroke="#e8e3d4" stroke-width="2"/>
    <rect x="7" y="7" width="120" height="176" rx="6" fill="none" stroke="${inks[chosen][1]}" opacity=".55" stroke-width="2.4"/>
    <text x="67" y="90" text-anchor="middle" fill="${inks[chosen][1]}" font-family="Georgia,serif" font-weight="bold" font-size="78">${deck}</text>
    ${chip(40,'gain')}${chip(94,'loss')}
  </svg>`;
  const piles=decks.map((letter,i)=>`<span class="drawpile" data-pile="${letter}">
    ${card(i)}
    ${i===chosen?`<span class="topcard">${card(i)}${face}</span>`:''}
  </span>`);
  return `<div class="drawpiles" role="img" style="${event.colors}" aria-label="Four piles, A through D. Only the top card of deck ${deck} is face up, showing ${event.label}.">${piles.join('')}</div>`;
}
