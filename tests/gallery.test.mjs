import test from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../dist/library.js';

test('gallery lists every catalog device and filters by search and category', async()=>{
 const elements=Object.fromEntries(['query','category','count','gallery'].map(id=>['#'+id,{
  value:'',textContent:'',innerHTML:'',listeners:{},
  insertAdjacentHTML(_,html){this.innerHTML+=html;},
  addEventListener(type,listener){this.listeners[type]=listener;}
 }]));
 globalThis.document={querySelector:selector=>elements[selector]};
 globalThis.location={hash:''};
 await import('../dist/gallery.js');
 const gallery=elements['#gallery'],search=elements['#query'],category=elements['#category'];
 assert.equal((gallery.innerHTML.match(/<article /g)||[]).length,Object.keys(library).length);
 assert.match(gallery.innerHTML,/Family illustration/);
 assert.match(gallery.innerHTML,/Legacy import only/);
 search.value='vh-109';
 search.listeners.input();
 assert.match(gallery.innerHTML,/id="radio"/);
 assert.match(gallery.innerHTML,/id="catalog-vh-109-radio-v2"/);
 assert.doesNotMatch(gallery.innerHTML,/id="pdh"/);
 category.value='Power distribution';
 category.listeners.change();
 assert.equal(gallery.innerHTML,'');
});
