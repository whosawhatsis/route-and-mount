import test from 'node:test';import assert from 'node:assert/strict';import {findWireBundles} from '../dist/wire-bundles.js';import {rectilinearLanes,snapBundleCoordinate} from '../dist/rectilinear-lanes.js';
const cardinal=p=>p.slice(1).every((q,i)=>Math.abs(q[0]-p[i][0])<1e-6||Math.abs(q[1]-p[i][1])<1e-6);
test('shared straight segments stay offset for their full length, with rectilinear joins',()=>{const routes=[{wireId:'a',side:'front',width:4,points:[[0,0],[20,0],[100,0],[100,100],[130,100]]},{wireId:'b',side:'front',width:2,points:[[20,-30],[20,0],[100,0],[100,100],[100,130]]}],bundles=findWireBundles(routes),p=rectilinearLanes('a',routes[0].points,bundles,{referenceRoutes:routes});assert.ok(cardinal(p));assert.ok(p.some(q=>q[0]===20&&Math.abs(q[1])>0));assert.ok(p.some(q=>q[0]>98&&q[0]<103&&q[1]===100));assert.deepEqual(p[0],[0,0]);assert.deepEqual(p.at(-1),[130,100]);});

test('dragged wire runs snap to overlapping off-grid runs on the same board face',()=>{
 const run={id:'power',side:'front',axis:'x',from:[20,40],to:[120,40]},can={wireId:'can',side:'front',points:[[10,10],[10,43],[100,43],[100,80]]};
 assert.equal(snapBundleCoordinate(44,10,run,[can]),43);
 assert.equal(snapBundleCoordinate(44,10,run,[{...can,side:'back'}]),40);
});
