import test from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../dist/library.js';

test('gallery lists every catalog device and filters by search and category', async()=>{
 const elements=Object.fromEntries(['query','category','review-filter','count','gallery','review-message','download-review'].map(id=>['#'+id,{
  value:'',textContent:'',innerHTML:'',listeners:{},
  insertAdjacentHTML(_,html){this.innerHTML+=html;},
  addEventListener(type,listener){this.listeners[type]=listener;}
 }]));
 globalThis.document={querySelector:selector=>elements[selector]};
 globalThis.location={hash:''};
 const saved=new Map([['fw-gallery-review-v1','{"pdh":"ok"}']]);
 globalThis.localStorage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
 await import('../dist/gallery.js');
 const gallery=elements['#gallery'],search=elements['#query'],category=elements['#category'];
 assert.equal((gallery.innerHTML.match(/<article /g)||[]).length,Object.values(library).filter(part=>!part.retiredFromCatalog).length);
 assert.match(gallery.innerHTML,/Family illustration/);
 assert.match(gallery.innerHTML,/Legacy import only/);
 assert.doesNotMatch(gallery.innerHTML,/id="catalog-atm-blade-fuse"/);
 assert.ok(library['catalog-atm-blade-fuse'].legacyOnly);
 assert.doesNotMatch(gallery.innerHTML,/id="breaker"/);
 assert.equal((gallery.innerHTML.match(/<article id="catalog-120a-main-breaker-/g)||[]).length,1);
 assert.match(gallery.innerHTML,/id="catalog-120a-main-breaker-153120"/);
 assert.match(gallery.innerHTML,/data-art-model="optifuse-153-main-breaker"/);
 assert.equal(library['catalog-120a-main-breaker-253120'].w,86);
 search.value='vh-109';
 search.listeners.input();
 assert.match(gallery.innerHTML,/id="radio"/);
 assert.match(gallery.innerHTML,/id="catalog-vh-109-radio-v2"/);
 assert.doesNotMatch(gallery.innerHTML,/id="pdh"/);
 category.value='Power distribution';
 category.listeners.change();
 assert.match(gallery.innerHTML,/No devices match/);
 search.value='';
 category.value='';
 const filter=elements['#review-filter'];
 filter.value='ok';
 filter.listeners.change();
 assert.match(gallery.innerHTML,/id="pdh"/);
 assert.doesNotMatch(gallery.innerHTML,/id="radio"/);
 filter.value='remove';
 gallery.querySelector=()=>null;
 gallery.querySelectorAll=()=>gallery.innerHTML.match(/<article /g)||[];
 filter.focus=()=>{};
 gallery.listeners.change({target:{dataset:{reviewDevice:'radio'},checked:true,value:'remove'}});
 assert.equal(JSON.parse(saved.get('fw-gallery-review-v1')).radio,'remove');
 filter.listeners.change();
 assert.match(gallery.innerHTML,/type="radio" name="review-radio" value="remove" data-review-device="radio" checked/);
 assert.match(gallery.innerHTML,/type="radio" name="review-radio" value="revise" data-review-device="radio">/);
 let download;
 document.createElement=()=>({click(){download=this;}});
 elements['#download-review'].listeners.click();
 assert.equal(download.download,'first-wiring-gallery-review.json');
 const payload=await (await fetch(download.href)).json();
 assert.deepEqual(payload.devices.map(({id,status})=>[id,status]).sort(),[['pdh','ok'],['radio','remove']]);
 filter.value='unreviewed';
 gallery.listeners.change({target:{dataset:{reviewDevice:'radio'},checked:true,value:'unreviewed'}});
 assert.equal(Object.hasOwn(JSON.parse(saved.get('fw-gallery-review-v1')),'radio'),false);
});

test('every marked illustration is revised and removed devices remain readable',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {renderComponentArt,revisedIllustrationIds,illustrationReferences}=await import('../dist/component-art.js');
 const batch=JSON.parse(await readFile(new URL('../references/component-art/gallery-review-batch.json',import.meta.url),'utf8'));
 assert.deepEqual([...revisedIllustrationIds].sort(),[...batch.revisionIds].sort());
 assert.deepEqual(illustrationReferences,batch.sources);
 for(const id of batch.revisionIds){
  const def=library[id];assert.ok(!def.retiredFromCatalog,id);
  const svg=renderComponentArt(def,id);
  assert.doesNotMatch(svg,/data-art-model="family"|NaN|Infinity|undefined/,id);
  for(const port of def.ports.filter(p=>!p.unresolved))assert.ok(svg.includes(`data-art-port="${port.id}"`),`${id}: ${port.id}`);
 }
 for(const id of batch.removedIds){assert.ok(library[id].legacyOnly&&library[id].retiredFromCatalog,id);}
});
