import test from 'node:test';
import assert from 'node:assert/strict';
import {endpointEscape,buildCornerRoute,connectorLeadPreview,nextCornerPath} from '../dist/corner-routing.js';
const close=(a,b)=>Math.abs(a-b)<1e-7;
const onGrid=(p,g)=>p.every(x=>close(x/g,Math.round(x/g)));
test('cardinal off-grid ports first leave perpendicular to a grid line without a sideways adapter',()=>{
 for(const direction of [[1,0],[-1,0],[0,1],[0,-1]]){const p=[3,7],r=endpointEscape(p,direction,10,{lead:12});const v=r.points[1].map((x,i)=>x-p[i]);assert.ok(close(v[0]*direction[1]-v[1]*direction[0],0));assert.ok(v[0]*direction[0]+v[1]*direction[1]>=12);assert.ok(r.escape.some(x=>close(x/10,Math.round(x/10))));assert.equal(r.points.length,2);assert.deepEqual(r.gridJoin,r.escape);}
});
test('rotated exact-normal escape reaches a grid line before its explicit adapter',()=>{
 const p=[2,3],d=[Math.cos(.4),Math.sin(.4)],r=endpointEscape(p,d,10,{lead:15});const v=r.escape.map((x,i)=>x-p[i]);assert.ok(close(v[0]*d[1]-v[1]*d[0],0));assert.ok(Math.hypot(...v)>=15);assert.ok(onGrid(r.gridJoin,10));assert.ok(r.escape.some(x=>close(x/10,Math.round(x/10))));assert.ok(r.warnings.some(w=>w.includes('Rotated')));assert.ok(close(r.escape[0],r.gridJoin[0])||close(r.escape[1],r.gridJoin[1]));
});
test('explicit corners remain unchanged, including collinear or repeated controls',()=>{
 const corners=[[40,10],[40,10],[40,70],[80,70]],copy=structuredClone(corners),r=buildCornerRoute([0,10],[100,70],corners,{fromDirection:[1,0],toDirection:[-1,0],grid:10,lead:10});
 assert.deepEqual(corners,copy);for(const corner of corners)assert.ok(r.controls.some(c=>!c.generated&&c.point.every((n,i)=>n===corner[i])));assert.deepEqual(r.sourceIndices.filter(i=>i!==null),[0,2,3]);assert.deepEqual(r.points[0],[0,10]);assert.deepEqual(r.points.at(-1),[100,70]);assert.equal(r.invalidSegments.length,0);
});
test('diagonal control spans receive the minimum visible right-angle elbows',()=>{
 const r=buildCornerRoute([0,0],[100,100],[[30,40],[50,60]],{grid:10});assert.ok(r.points.slice(1).every((p,i)=>p[0]===r.points[i][0]||p[1]===r.points[i][1]));assert.equal(r.invalidSegments.length,0);for(const p of [[30,40],[50,60]])assert.ok(r.points.some(q=>q[0]===p[0]&&q[1]===p[1]));
});
test('posture previews snap and expose their single elbow for explicit commit',()=>{
 const x=nextCornerPath([10,20],[47,63],'horizontal-first',10),y=nextCornerPath([10,20],[47,63],'vertical-first',10);assert.deepEqual(x.points,[[10,20],[50,20],[50,60]]);assert.deepEqual(y.points,[[10,20],[10,60],[50,60]]);assert.deepEqual(x.corner,[50,20]);assert.deepEqual(nextCornerPath([10,20],[10,60],'x',10).points,[[10,20],[10,60]]);
});
test('invalid endpoints, directions and grid values fail clearly',()=>{assert.throws(()=>endpointEscape([NaN,0],[1,0],10),/finite/);assert.throws(()=>endpointEscape([0,0],[1,0],0),/Grid/);assert.throws(()=>buildCornerRoute([0,0],[10,10],[[Infinity,0]]),/finite/);assert.throws(()=>nextCornerPath([0,0],[1,2],'diagonal'),/posture/);});

test('generated first corner reserves bend space without a tiny sideways grid adapter',()=>{
 const r=endpointEscape([3,7],[1,0],10,{minRadius:12});
 assert.ok(r.escape[0]-3>=17);assert.deepEqual(r.points,[[3,7],r.escape]);
});

test('saved first corner can be arbitrarily far along a connector normal',()=>{const r=buildCornerRoute([3,97],[203,197],[[3,-100],[150,-100],[150,170],[203,170]],{fromDirection:[0,-1],toDirection:[0,-1],grid:10,minRadius:12});assert.deepEqual(r.points[1],[3,-100]);assert.equal(r.controls[1].locked,false);assert.ok(r.points.slice(1).every((p,i)=>p[0]===r.points[i][0]||p[1]===r.points[i][1]));});

test('automatic elbows prevent a reversal when a destination lies behind the exit normal',()=>{const r=buildCornerRoute([3,47],[103,-53],[],{fromDirection:[0,1],toDirection:[0,1],grid:10,minRadius:12});for(let i=1;i<r.points.length-1;i++){const a=r.points[i-1],b=r.points[i],c=r.points[i+1],u=b.map((n,j)=>n-a[j]),v=c.map((n,j)=>n-b[j]);assert.ok(Math.abs(u[0]*v[1]-u[1]*v[0])>1e-7||u[0]*v[0]+u[1]*v[1]>=0);}});

test('direct perpendicular connectors use their off-grid intersection when the bend fits',()=>{
 const from=[13,77],to=[83,23],options={fromDirection:[0,-1],toDirection:[-1,0],grid:10,minRadius:12};
 assert.deepEqual(buildCornerRoute(from,to,[],options).points,[from,[13,23],to]);
 assert.deepEqual(buildCornerRoute(from,to,[[13,23]],options).sourceIndices,[null,0,null]);
 assert.ok(buildCornerRoute(from,to,[],{...options,minRadius:60}).points.length>3);
 assert.ok(buildCornerRoute(from,to,[],{...options,toDirection:[1,0]}).points.length>3);
});

test('a one-grid jog collapses to a straight run while preserving both endpoint leads',()=>{
 const corners=[[20,0],[20,20],[50,20],[50,30],[80,30],[80,60]];
 const r=buildCornerRoute([0,0],[100,60],corners,{fromDirection:[1,0],toDirection:[-1,0],grid:10});
 assert.deepEqual(r.points,[[0,0],[20,0],[20,20],[80,20],[80,60],[100,60]]);
 assert.deepEqual(r.sourceIndices,[null,0,1,4,5,null]);
 assert.deepEqual(r.controls.map(c=>c.point),r.points);
});

test('off-grid connector stays on its centerline through a short sideways step in either routing direction',()=>{
 const source=[3,5],destination=[50,85],corners=[[3,20],[10,20],[10,60],[50,60]];
 const forward=buildCornerRoute(source,destination,corners,{fromDirection:[0,1],toDirection:[0,-1],grid:10});
 assert.deepEqual(forward.points,[source,[3,60],[50,60],destination]);
 const reverse=buildCornerRoute(destination,source,[...corners].reverse(),{fromDirection:[0,-1],toDirection:[0,1],grid:10});
 assert.deepEqual(reverse.points,[...forward.points].reverse());
});
test('first transverse segment can be exactly one grid spacing',()=>{
 const r=buildCornerRoute([3,5],[50,85],[[3,20],[13,20],[13,60],[50,60]],{fromDirection:[0,1],toDirection:[0,-1],grid:10});
 assert.deepEqual(r.points.slice(0,3),[[3,5],[3,20],[13,20]]);
});
test('nearly aligned opposing connectors each retain their fixed exit line',()=>{
 const r=buildCornerRoute([3,0],[7,100],[[3,20],[7,20],[7,80]],{fromDirection:[0,1],toDirection:[0,-1],grid:10});
 assert.deepEqual(r.points[0],[3,0]);
 assert.equal(r.points[1][0],3);
 assert.ok(Math.abs(r.points[2][0]-3)>=10);
 assert.equal(r.points.at(-2)[0],7);
 assert.ok(Math.abs([...r.points].reverse().find(p=>p[0]!==7)[0]-7)>=10);
 assert.deepEqual(r.points.at(-1),[7,100]);
});


test('the interactive preview stays aligned until the pointer reaches a full sideways grid segment',()=>{
 assert.deepEqual(connectorLeadPreview([[3,5],[3,20],[10,20]],[0,1],10),[[3,5],[3,20]]);
 assert.deepEqual(connectorLeadPreview([[3,5],[3,20],[20,20]],[0,1],10),[[3,5],[3,20],[20,20]]);
});


test('a diagonal exit absorbs a close grid adapter when the outward ray meets the next lane',()=>{
 const route=buildCornerRoute([-61.143155760815475,-184.28776205487634],[-85.2,-164.95],
  [[-54.65539370593912,-177.8],[-50.8,-177.8],[-50.8,-164.95]],{
   fromDirection:[Math.SQRT1_2,Math.SQRT1_2],toDirection:[1,0],grid:12.7,minRadius:7.547114843207158
  });
 assert.equal(route.points.length,3);
 assert.ok(route.points[1][0]>-50.8);
});
