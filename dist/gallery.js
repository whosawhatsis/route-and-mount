import {library} from './library.js?v=73';
import {renderComponentArt,renderFixedJumper,illustrationReferences,revisedIllustrationIds} from './component-art.js?v=63';

const entries=Object.entries(library).sort(([,a],[,b])=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
const categories=[...new Set(entries.map(([,part])=>part.category))];
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const search=$('#query'),category=$('#category'),reviewFilter=$('#review-filter'),gallery=$('#gallery');
const statusLabels={unreviewed:'Unreviewed',ok:'OK',revise:'Needs revision',remove:'Remove from library'};
const storageKey='fw-gallery-review-v1';
const review=new Map();
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
 for(const [id,status] of Object.entries(saved??{})){
  if(Object.hasOwn(library,id)&&Object.hasOwn(statusLabels,status)&&status!=='unreviewed')review.set(id,status);
 }
}catch{
 $('#review-message').textContent='Saved review marks could not be loaded.';
}
function reviewControl(type,part){
 const current=review.get(type)||'unreviewed';
 return `<fieldset class="review-options" aria-label="Review ${esc(part.name)}"><legend>Review</legend><div class="review-row">
  ${Object.entries(statusLabels).map(([status,label])=>`<label><input type="radio" name="review-${esc(type)}" value="${status}" data-review-device="${esc(type)}"${status===current?' checked':''}><span>${label}</span></label>`).join('')}
 </div></fieldset>`;
}

function card(type,part){
 const art=renderComponentArt(part,type);
 const detail=revisedIllustrationIds.includes(type)&&(!illustrationReferences[type]||part.maker==='Generic'||type==='catalog-thrifty-powerhub')?'Representative illustration':art.includes('data-art-model="family"')?'Family illustration':'Device illustration';
 const legacy=part.legacyOnly?' · Legacy import only':'';
 const source=/^https:\/\//.test(part.source||'')?`<p><a href="${esc(part.source)}">Reference</a></p>`:'';
 return `<article id="${esc(type)}">
  <svg viewBox="-4 -4 ${part.w+8} ${part.h+8}" role="img" aria-label="${esc(part.name)}">
   ${art}${renderFixedJumper(part)}
   ${(part.holes||[]).map(({x,y,d})=>`<circle cx="${x}" cy="${y}" r="${d/2}" fill="#17222c" stroke="#838f98" stroke-width=".5"/>`).join('')}
  </svg>
  <div class="card-text"><h3>${esc(part.name)}</h3><p>${esc(part.maker)} · ${detail}${legacy}</p>
   <p>${esc(part.accuracy)}</p>${part.controlInterfaces?.length?`<p>Control: ${esc(part.controlInterfaces.map(i=>i.toUpperCase()).join(" / "))}${part.controlNote?` · ${esc(part.controlNote)}`:''}</p>`:''}${source}${part.controlSource?`<p><a href="${esc(part.controlSource)}">Control wiring reference</a></p>`:''}${illustrationReferences[type]?`<p><a href="${esc(illustrationReferences[type])}">Illustration reference</a></p>`:''}${reviewControl(type,part)}
  </div></article>`;
}
const cards=entries.filter(([,part])=>!part.retiredFromCatalog).map(([type,part])=>({type,part,category:part.category,search:[type,part.name,part.short,part.maker,part.partNumbers].join(' ').toLowerCase()}));
category.insertAdjacentHTML('beforeend',categories.map(name=>`<option>${esc(name)}</option>`).join(''));
function render(){
 const query=search.value.toLowerCase().trim(),shown=cards.filter(card=>
  (!category.value||card.category===category.value)&&card.search.includes(query)&&
  (!reviewFilter.value||(review.get(card.type)||'unreviewed')===reviewFilter.value));
 updateCount(shown.length);
 gallery.innerHTML=categories.map(name=>{
  const group=shown.filter(card=>card.category===name);
  return group.length?`<section><h2>${esc(name)}</h2><div class="cards">${group.map(({type,part})=>card(type,part)).join('')}</div></section>`:'';
 }).join('')||'<p>No devices match these filters.</p>';
}
function updateCount(shown){
 $('#count').textContent=`${shown} of ${cards.length} devices · ${cards.filter(card=>review.has(card.type)).length} reviewed`;
}
search.addEventListener('input',render);
category.addEventListener('change',render);
reviewFilter.addEventListener('change',render);
gallery.addEventListener('change',event=>{
 const control=event.target,id=control.dataset.reviewDevice,status=control.value;
 if(!control.checked||!id||!Object.hasOwn(library,id)||!Object.hasOwn(statusLabels,status))return;
 if(status==='unreviewed')review.delete(id);
 else review.set(id,status);
 try{
  localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(review)));
  $('#review-message').textContent=`${library[id].name} marked ${statusLabels[status]}.`;
 }catch{
  $('#review-message').textContent='Could not save in this browser. Download the review to keep your marks.';
 }
 if(reviewFilter.value&&reviewFilter.value!==status){
  render();
  (gallery.querySelector('[data-review-device]')||reviewFilter).focus();
 }else updateCount(gallery.querySelectorAll('article').length);
});
$('#download-review').addEventListener('click',()=>{
 const devices=entries.flatMap(([id,part])=>review.has(id)?[{id,name:part.name,status:review.get(id)}]:[]);
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,devices},null,2)],{type:'application/json'}));
 link.download='first-wiring-gallery-review.json';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
});
render();
if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
