import test from 'node:test';
import assert from 'node:assert/strict';
import {leadBundleGeometry} from '../dist/lead-bundling.js';

test('three short PDH leads reuse their existing transverse turn',()=>{
 const ports=[530.6251,537.6251,544.6251];
 const leads=ports.map(x=>({along:1,sign:-1,port:[x,66.8499],turn:[x,25.4],next:[570,25.4],radius:7.55}));
 const layout=leadBundleGeometry(leads,12.7);
 assert.equal(layout.reuseTurn,true);
 assert.equal(layout.center,533.4);
 for(const [i,points] of layout.points.entries()){
  assert.deepEqual(points[0],[ports[i],50.8]);
  assert.deepEqual(points[1],[533.4,50.8]);
  assert.deepEqual(points[2],[533.4,25.4]);
 }
});


test('adjacent PDH outputs with unequal lead lengths share the middle grid lane',()=>{
 const leads=[129.7749,122.7749,115.7749].map((y,i)=>({
  along:0,sign:1,port:[210.9753,y],turn:[[546.1,381,241.3][i],y],
  next:[[546.1,381,241.3][i],[190.5,127,122.7749][i]],radius:7.547
 }));
 const layout=leadBundleGeometry(leads,12.7);
 assert.ok(layout);
 assert.equal(layout.center,127);
 assert.ok(layout.points.every(points=>points.some(p=>p[1]===127)));
});
