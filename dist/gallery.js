import {library} from './library.js?v=54';
import {renderComponentArt,renderFixedJumper} from './component-art.js?v=42';

const entries=Object.entries(library).sort(([,a],[,b])=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
const categories=[...new Set(entries.map(([,part])=>part.category))];
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const search=$('#query'),category=$('#category');

function card(type,part){
 const art=renderComponentArt(part,type);
 const detail=art.includes('data-art-model="family"')?'Family illustration':'Device illustration';
 const legacy=part.legacyOnly?' · Legacy import only':'';
 const source=/^https:\/\//.test(part.source||'')?`<p><a href="${esc(part.source)}">Reference</a></p>`:'';
 return `<article id="${esc(type)}">
  <svg viewBox="-4 -4 ${part.w+8} ${part.h+8}" role="img" aria-label="${esc(part.name)}">
   ${art}${renderFixedJumper(part)}
   ${(part.holes||[]).map(({x,y,d})=>`<circle cx="${x}" cy="${y}" r="${d/2}" fill="#17222c" stroke="#838f98" stroke-width=".5"/>`).join('')}
  </svg>
  <div class="card-text"><h3>${esc(part.name)}</h3><p>${esc(part.maker)} · ${detail}${legacy}</p>
   <p>${esc(part.accuracy)}</p>${source}
  </div></article>`;
}
const cards=entries.map(([type,part])=>({category:part.category,search:[type,part.name,part.short,part.maker,part.partNumbers].join(' ').toLowerCase(),markup:card(type,part)}));
category.insertAdjacentHTML('beforeend',categories.map(name=>`<option>${esc(name)}</option>`).join(''));
function render(){
 const query=search.value.toLowerCase().trim(),shown=cards.filter(card=>(!category.value||card.category===category.value)&&card.search.includes(query));
 $('#count').textContent=`${shown.length} of ${cards.length} devices`;
 $('#gallery').innerHTML=categories.map(name=>{
  const group=shown.filter(card=>card.category===name);
  return group.length?`<section><h2>${esc(name)}</h2><div class="cards">${group.map(card=>card.markup).join('')}</div></section>`:'';
 }).join('');
}
search.addEventListener('input',render);
category.addEventListener('change',render);
render();
if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
