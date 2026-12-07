import test from 'node:test';
import assert from 'node:assert/strict';
import {endpointEscape,buildCornerRoute,nextCornerPath} from '../dist/corner-routing.js';
const close=(a,b)=>Math.abs(a-b)<1e-7;
const onGrid=(p,g)=>p.every(x=>close(x/g,Math.round(x/g)));
test('cardinal off-grid ports first leave perpendicular then join a real grid intersection',()=>{
 for(const direction of [[1,0],[-1,0],[0,1],[0,-1]]){const p=[3,7],r=endpointEscape(p,direction,10,{lead:12});const v=r.points[1].map((x,i)=>x-p[i]);assert.ok(close(v[0]*direction[1]-v[1]*direction[0],0));assert.ok(v[0]*direction[0]+v[1]*direction[1]>=12);assert.ok(onGrid(r.gridJoin,10));assert.equal(r.points.length,3);assert.ok(r.warnings.length);}
});
test('rotated exact-normal escape reaches a grid line before its explicit adapter',()=>{
 const p=[2,3],d=[Math.cos(.4),Math.sin(.4)],r=endpointEscape(p,d,10,{lead:15});const v=r.escape.map((x,i)=>x-p[i]);assert.ok(close(v[0]*d[1]-v[1]*d[0],0));assert.ok(Math.hypot(...v)>=15);assert.ok(onGrid(r.gridJoin,10));assert.ok(r.escape.some(x=>close(x/10,Math.round(x/10))));assert.ok(r.warnings.some(w=>w.includes('Rotated')));assert.ok(close(r.escape[0],r.gridJoin[0])||close(r.escape[1],r.gridJoin[1]));
});
test('explicit corners remain unchanged, including collinear or repeated controls',()=>{
 const corners=[[40,10],[40,10],[40,70],[80,70]],copy=structuredClone(corners),r=buildCornerRoute([0,10],[100,70],corners,{fromDirection:[1,0],toDirection:[-1,0],grid:10,lead:10});
 assert.deepEqual(corners,copy);assert.deepEqual(r.controls.filter(c=>!c.generated).map(c=>c.point),corners);assert.deepEqual(r.sourceIndices.filter(i=>i!==null),[0,1,2,3]);assert.deepEqual(r.points[0],[0,10]);assert.deepEqual(r.points.at(-1),[100,70]);assert.equal(r.invalidSegments.length,0);
});
test('diagonal control spans are reported and never silently replaced with doglegs',()=>{
 const r=buildCornerRoute([0,0],[100,100],[[30,40],[50,60]],{grid:10});assert.deepEqual(r.points,[[0,0],[30,40],[50,60],[100,100]]);assert.equal(r.invalidSegments.length,3);assert.ok(r.warnings.some(w=>w.includes('diagonal')));
});
test('posture previews snap and expose their single elbow for explicit commit',()=>{
 const x=nextCornerPath([10,20],[47,63],'horizontal-first',10),y=nextCornerPath([10,20],[47,63],'vertical-first',10);assert.deepEqual(x.points,[[10,20],[50,20],[50,60]]);assert.deepEqual(y.points,[[10,20],[10,60],[50,60]]);assert.deepEqual(x.corner,[50,20]);assert.deepEqual(nextCornerPath([10,20],[10,60],'x',10).points,[[10,20],[10,60]]);
});
test('invalid endpoints, directions and grid values fail clearly',()=>{assert.throws(()=>endpointEscape([NaN,0],[1,0],10),/finite/);assert.throws(()=>endpointEscape([0,0],[1,0],0),/Grid/);assert.throws(()=>buildCornerRoute([0,0],[10,10],[[Infinity,0]]),/finite/);assert.throws(()=>nextCornerPath([0,0],[1,2],'diagonal'),/posture/);});

test('generated hand-route adapters reserve bend space and a straight connector lead',()=>{
 const r=endpointEscape([3,7],[1,0],10,{minRadius:12});
 assert.ok(r.escape[0]-3>=17);assert.ok(Math.abs(r.gridJoin[1]-7)>=29);
});
