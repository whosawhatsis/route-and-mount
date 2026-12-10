import test from 'node:test';
import assert from 'node:assert/strict';
import {wireSpec,roundedRoute,offsetPolyline,resolveNode,routePlan} from '../dist/routing.js';
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
test('gauge scales wire diameter and paired center radius protects inner conductor',()=>{
 const small=wireSpec({kind:'can',awg:'22'}),large=wireSpec({kind:'power',awg:'6'});
 assert.ok(large.od>small.od);assert.equal(small.colors[0],'#f3d851');assert.equal(small.colors[1],'#4ebd79');assert.ok(small.paired&&small.twisted);
 near(small.centerRadius-(small.od+small.gap)/2,small.minRadius);
 const custom=wireSpec({kind:'power',awg:'12',od:4.5,bendRadius:25,construction:'single',colors:['#123456']});assert.equal(custom.od,4.5);assert.equal(custom.centerRadius,25);assert.equal(custom.paired,false);
});
test('90 degree bend uses a true circular arc and analytic length',()=>{
 const route=roundedRoute([[0,0],[100,0],[100,100]],20);
 near(route.length,160+10*Math.PI);assert.match(route.path,/A20 20/);assert.equal(route.violations.length,0);assert.deepEqual(route.samples[0],[0,0]);assert.deepEqual(route.samples.at(-1),[100,100]);
 const arc=route.corners[0];near(arc.radius,20);near(arc.center[0],80);near(arc.center[1],20);
});
test('adjacent corners fit available leg lengths and report too-small radius',()=>{
 const route=roundedRoute([[0,0],[10,0],[10,10],[20,10]],20);
 assert.equal(route.violations.length,2);assert.ok(route.corners.every(c=>c.radius>0&&c.radius<20));assert.ok(route.length>0);assert.ok(!/NaN|Infinity/.test(route.path));
 const first=route.corners[0],second=route.corners[1];assert.ok(first.trim+second.trim<=10+1e-8);
});
test('duplicates, collinear legs, empty paths and reversals are safe',()=>{
 assert.equal(roundedRoute([],10).path,'');assert.equal(roundedRoute([[1,1],[1,1]],10).length,0);
 near(roundedRoute([[0,0],[0,0],[10,0],[20,0]],10).length,20);
 const reverse=roundedRoute([[0,0],[10,0],[0,0]],5);assert.equal(reverse.violations[0].reason,'u-turn');assert.ok(!/NaN|Infinity/.test(reverse.path));
 assert.throws(()=>roundedRoute([[NaN,0]],5),/finite/);
});
test('parallel offsets preserve a straight pair separation',()=>{
 assert.deepEqual(offsetPolyline([[0,0],[100,0]],2),[[0,2],[100,2]]);assert.deepEqual(offsetPolyline([],2),[]);
 const curve=roundedRoute([[0,0],[100,0],[100,100]],20);const offset=offsetPolyline(curve.samples,2);assert.equal(offset.length,curve.samples.length);assert.ok(offset.every(p=>p.every(Number.isFinite)));
});
test('vias resolve relative to boards, split runs and flip front/back layers',()=>{
 const boards=[{id:'b',x:100,y:200,thickness:4}];
 assert.deepEqual(resolveNode({type:'via',board:'b',x:20,y:30},boards),[120,230]);
 const w={kind:'power',awg:'12',points:[{type:'via',board:'b',x:20,y:30,diameter:12}],breaks:[]};
 const plan=routePlan(w,[100,230],[150,230],boards,'front','back');assert.deepEqual(plan.runs.map(r=>r.side),['front','back']);near(plan.knownLength,54);assert.equal(plan.viaLength,4);assert.equal(plan.sideMismatch,false);
 assert.equal(routePlan(w,[100,230],[150,230],boards,'front','front').sideMismatch,true);
 assert.throws(()=>resolveNode({type:'via',board:'missing',x:0,y:0},boards),/board/);
});
test('schematic breaks omit the selected span and prohibit total cut length',()=>{
 const w={kind:'power',awg:'12',points:[{type:'waypoint',x:10,y:0},{type:'waypoint',x:110,y:0}],breaks:[1]};
 const plan=routePlan(w,[0,0],[120,0],[]);near(plan.knownLength,20);assert.equal(plan.unknown,true);assert.equal(plan.runs.length,2);assert.deepEqual(plan.segments.map(s=>s.broken),[false,true,false]);
});
test('two vias return to the front and include both board thickness traversals',()=>{
 const boards=[{id:'b',x:0,y:0,thickness:3.2}],w={kind:'can',awg:'22',points:[{type:'via',board:'b',x:20,y:0},{type:'via',board:'b',x:80,y:0}]};
 const p=routePlan(w,[0,0],[100,0],boards);near(p.knownLength,106.4);assert.equal(p.sideMismatch,false);assert.deepEqual(p.runs.map(r=>r.side),['front','back','front']);
});
test('connector entry directions add straight leads before rounded routing',()=>{
 const w={kind:'power',awg:'12',points:[],breaks:[]};
 const p=routePlan(w,[0,0],[100,100],[],'front','front',{fromDirection:[1,0],toDirection:[-1,0]});
 assert.ok(p.runs[0].samples[1][0]>0);assert.equal(p.runs[0].samples[1][1],0);assert.ok(p.runs[0].path.includes(' A'));
});
test('three-phase bundles keep three colors and extra bend allowance',()=>{
 const s=wireSpec({kind:'power',awg:12,construction:'triple'});assert.equal(s.count,3);assert.equal(s.colors.length,3);assert.ok(Math.abs(s.centerRadius-s.minRadius-s.od-s.gap)<1e-6);
});

test('hand route control polygons preserve absolute corners and add orthogonal elbows',()=>{
 const w={kind:'can',awg:'22',points:[{type:'waypoint',x:40,y:30},{type:'waypoint',x:70,y:80}],breaks:[]},p=routePlan(w,[0,0],[100,100],[]),run=p.runs[0];
 assert.ok(run.controlPoints.slice(1).every((p,i)=>p[0]===run.controlPoints[i][0]||p[1]===run.controlPoints[i][1]));assert.deepEqual(run.sourceIndices.filter(i=>i!==null),[0,1,2,3]);assert.ok(!run.routingWarnings.some(m=>m.includes('diagonal')));assert.deepEqual(run.controls.filter(c=>!c.generated).map(c=>c.point),[[40,30],[70,80]]);
});
test('normal endpoint corners stay editable and join a selected grid line',()=>{
 const w={kind:'can',awg:'22',points:[{type:'waypoint',x:50,y:50}],breaks:[]},p=routePlan(w,[3,7],[103,97],[],'front','front',{fromDirection:[1,0],toDirection:[-1,0],grid:10,lead:15}),r=p.runs[0];
 assert.equal(r.controlPoints[1][1],7);assert.ok(r.controlPoints[1][0]>3);assert.ok(r.controlPoints[2].every(n=>Math.abs(n/10-Math.round(n/10))<1e-6));assert.ok(!r.controls[1].locked&&!r.controls[2].locked);assert.equal(r.sourceIndices[r.controls.findIndex(c=>!c.generated)],1);assert.deepEqual(r.controlPoints.at(-1),[103,97]);
});
test('vias and schematic breaks retain real source indices across explicit control runs',()=>{
 const boards=[{id:'b',x:100,y:0,thickness:3}],w={kind:'can',awg:'22',points:[{type:'waypoint',x:20,y:20},{type:'via',board:'b',x:0,y:20},{type:'waypoint',x:140,y:20}],breaks:[0]},r=routePlan(w,[0,20],[180,20],boards,'front','back');
 assert.deepEqual(r.runs.map(run=>run.sourceIndices),[[1,2],[2,3,4]]);assert.deepEqual(r.runs.map(run=>run.side),['front','back']);assert.equal(r.unknown,true);assert.equal(r.viaLength,3);
});

test('saved normal/grid endpoint controls remain single editable controls after the routing marker is cleared',()=>{
 const points=[[20,7],[20,30],[70,30],[80,30],[80,97]],w={kind:'can',awg:'22',points:points.map(([x,y])=>({type:'waypoint',x,y})),breaks:[]};
 const p=routePlan(w,[3,7],[103,97],[],'front','front',{fromDirection:[1,0],toDirection:[-1,0],grid:10}),run=p.runs[0];assert.deepEqual(run.controlPoints,[[3,7],...points,[103,97]]);assert.ok(!run.controls[1].locked&&!run.controls[2].locked&&!run.controls.at(-2).locked);assert.ok(!run.routingWarnings.some(m=>m.includes('reverses')));
});

test('Ethernet and CANnect use the 6 AWG jacket geometry regardless of legacy gauge metadata',()=>{
 const thick=wireSpec({kind:'signal',awg:'6'});
 for(const wire of [{kind:'ethernet',awg:'24'},{kind:'can',awg:'22',cable:{protocol:'cannect'}}]){
  const spec=wireSpec(wire);
  assert.equal(spec.count,1);
  assert.equal(spec.od,thick.od);
  assert.equal(spec.centerRadius,thick.centerRadius);
  assert.equal(wireSpec({...wire,od:7,bendRadius:35}).centerRadius,35);
 }
 assert.equal(wireSpec({kind:'can',awg:'22'}).twisted,true);
});

test('two close opposite turns render as a tangent S-curve at the requested radius',()=>{
 const points=[[0,0],[50,0],[50,10],[100,10]],saved=structuredClone(points);
 const route=roundedRoute(points,20);
 assert.deepEqual(points,saved);
 assert.deepEqual(route.violations,[]);
 assert.equal((route.path.match(/ A20 20/g)||[]).length,2);
 near(route.corners[0].end[1],5);
 assert.ok(route.samples.every((p,i)=>!i||p[0]>=route.samples[i-1][0]-1e-7));
 assert.ok(route.samples.every(p=>p[1]>=-1e-7&&p[1]<=10+1e-7));
 near(route.length,100-40*Math.sin(Math.acos(.75))+40*Math.acos(.75));
});

test('a tight turnback uses a major arc with tangent lead-ins at full radius',()=>{
 const points=[[0,0],[50,0],[50,10],[0,10]].map(([x,y])=>[y,-x]);
 const route=roundedRoute(points,20);
 assert.deepEqual(route.violations,[]);
 assert.equal((route.path.match(/ A20 20/g)||[]).length,3);
 assert.match(route.path,/ A20 20 0 1 1 /);
 assert.ok(route.samples.some(p=>p[0]<0));
 assert.ok(route.samples.some(p=>p[0]>10));
 near(route.samples.at(-2)[0],10);
 near(route.samples[1][0],0);
});

test('an inline Powerpole forces the route through each mating face even when a saved corner turns at its center',()=>{
 const wire={kind:'power',awg:'12',points:[
  {type:'waypoint',x:100,y:0,bundlePoint:'bank'},{type:'waypoint',x:100,y:100}
 ]};
 const plan=routePlan(wire,[0,0],[220,100],[],'front','front',{
  stations:new Map([['bank',{direction:[1,0],clearance:22.6}]])
 });
 const run=plan.runs[0],station=run.controls.findIndex(c=>c.bankStation);
 assert.ok(station>0);
 assert.equal(run.controlPoints[station-1][1],0);
 assert.equal(run.controlPoints[station+1][1],0);
 assert.ok(run.controlPoints[station-1][0]<77.4);
 assert.ok(run.controlPoints[station+1][0]>122.6);
});
