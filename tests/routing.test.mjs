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
