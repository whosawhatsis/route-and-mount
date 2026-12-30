import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCornerRoute} from '../dist/corner-routing.js';
import {routePlan} from '../dist/routing.js';
import {moveCorner} from '../dist/corner-editing.js';
import {collapseIntent,insertIntent,simplifyRoutePoints} from '../dist/route-editing.js';
import {eraseRouteLoops} from '../dist/route-loops.js';

const pin=(x,y)=>({type:'waypoint',explicit:true,x,y});
const options={grid:10,fromDirection:[1,0],toDirection:[0,-1],minRadius:8,intent:true};
const plan=(points)=>buildCornerRoute([0,0],[100,60],points,options);
test('one user point produces temporary elbows, then they disappear on alignment',()=>{
 const a=plan([[40,30]]);
 assert.deepEqual(a.points,[[0,0],[40,0],[40,30],[100,30],[100,60]]);
 assert.deepEqual(a.sourceIndices,[null,null,0,null,null]);
 const b=plan([[40,0]]);
 assert.deepEqual(b.points,[[0,0],[40,0],[100,0],[100,60]]);
 assert.equal(b.controls.filter(c=>!c.generated).length,1);
});
test('drag freely without shifting the saved neighbors or growing the document',()=>{
 const pins=[pin(15,30),pin(50,40),pin(80,70)];
 const result=moveCorner(pins,0,[40,20],{fromAnchor:[0,0],fromDirection:[1,0],minLead:10});
 assert.deepEqual(result.points,[pin(40,20),pins[1],pins[2]]);
 assert.deepEqual(pins[0],pin(15,30));
 const wire={points:[pin(10,0),pin(20,0)]};
 assert.equal(simplifyRoutePoints(wire,[0,0],[80,0]).removed,0);
});
test('a midpoint click on the off-grid SystemCore-style one-bend route is geometrically neutral',()=>{
 const a=[649.045002,32.6],b=[660.4,6.6],corner={type:'waypoint',x:a[0],y:b[1]};
 const wire={kind:'can',awg:'22',points:[corner],breaks:[]};
 const render=()=>routePlan(wire,a,b,[],'front','front',{fromDirection:[0,-1],toDirection:[-1,0],grid:12.7}).runs[0];
 const before=render();
 insertIntent(wire,before,1,[a[0],19.6]);
 assert.equal(wire.points.length,2);
 const after=render();
 assert.deepEqual(after.controlPoints,[a,[a[0],19.6],[a[0],b[1]],b]);
 assert.equal(after.violations.length,0);
 assert.ok(Math.abs(after.length-before.length)<.001);
});
test('implicit bends do not become stored waypoints across a via or length break',()=>{
 const via={type:'via',board:'b',x:20,y:0,diameter:8};
 const wire={points:[via,pin(60,30),pin(90,40)],breaks:[2]};
 const run={startIndex:1,endIndex:2,controls:[{sourceIndex:1},{sourceIndex:null},{sourceIndex:2}]};
 assert.equal(insertIntent(wire,run,2,[44,30]),1);
 assert.deepEqual(wire.points,[via,pin(44,30),pin(60,30),pin(90,40)]);
 assert.deepEqual(wire.breaks,[3]);
});
test('dropping an explicit point onto an earlier segment collapses the intervening loop',()=>{
 const wire={points:[pin(60,0),pin(60,30),pin(30,30),pin(30,0),pin(80,-30)],breaks:[]};
 const points=[[0,0],[60,0],[60,30],[30,30],[30,20],[80,-30],[100,-30]];
 const run={controls:points.map((point,sourceIndex)=>({point,sourceIndex}))};
 assert.equal(collapseIntent(wire,3,run,4),3);
 assert.deepEqual(wire.points,[pin(30,0),pin(80,-30)]);
});
test('connector normals and implicit path choices avoid loops over a grid of pin positions',()=>{
 const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
 for(const fromDirection of dirs)for(const toDirection of dirs)for(const x of [-10,0,10,40,100,110])for(const y of [-10,0,20,60,80]){
  const r=buildCornerRoute([0,0],[100,60],[[x,y]],{...options,fromDirection,toDirection});
  assert.equal(eraseRouteLoops(r.controls).cuts,0,JSON.stringify(r.points));
  const p=r.points;
  for(let i=1;i<p.length;i++)assert.ok(p[i][0]===p[i-1][0]||p[i][1]===p[i-1][1]);
  assert.ok((p[1][0]-p[0][0])*fromDirection[0]+(p[1][1]-p[0][1])*fromDirection[1]>0);
  assert.ok((p.at(-2)[0]-p.at(-1)[0])*toDirection[0]+(p.at(-2)[1]-p.at(-1)[1])*toDirection[1]>0);
 }
});
