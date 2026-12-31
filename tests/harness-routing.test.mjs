import test from 'node:test';
import assert from 'node:assert/strict';
import {createConnectorBank,createTrunk,circuitBreakouts} from '../dist/harness.js';
import {harnessWirePieces,harnessRoutePlan} from '../dist/harness-routing.js';
import {autorouteProject} from '../dist/orthogonal.js';
const library={load:{w:20,h:20,ports:[{id:'left',kind:'power',x:0,y:10},{id:'right',kind:'power',x:20,y:10}]}};
function fixture(reverse=false){
 let p={version:2,boards:[0,500].map((x,i)=>({id:'b'+i,x,y:0,outline:[[0,0],[300,0],[300,250],[0,250]],holes:[],thickness:3.2})),parts:[{id:'a',name:'Source',type:'load',board:'b0',x:30,y:90,angle:0},{id:'b',name:'Load',type:'load',board:'b1',x:220,y:90,angle:0}],wires:[{id:'w',name:'Circuit',kind:'power',awg:'22',from:{part:reverse?'b':'a',port:reverse?'left':'right'},to:{part:reverse?'a':'b',port:reverse?'right':'left'},points:[{type:'waypoint',x:400,y:30}],breaks:[]}]};
 p=createConnectorBank(p,{id:'bank-a',board:'b0',x:220,y:92,bank:{face:'right'}}).project;
 p=createConnectorBank(p,{id:'bank-b',board:'b1',x:30,y:92,bank:{face:'left'}}).project;
 return createTrunk(p,{id:'trunk',fromBank:'bank-a',toBank:'bank-b',wireIds:['w']}).project;
}
test('virtual breakouts preserve logical endpoints and skip the inter-board span',()=>{
 const p=fixture(),w=p.wires[0],pieces=harnessWirePieces(p,w);
 assert.deepEqual(pieces[0].from,w.from);assert.deepEqual(pieces[0].to,{part:'bank-a',port:'slot-1-in'});
 assert.deepEqual(pieces[1].from,{part:'bank-b',port:'slot-1-in'});assert.deepEqual(pieces[1].to,w.to);
 assert.ok(pieces.every(w=>!w.harness));assert.deepEqual(w.points,[{type:'waypoint',x:400,y:30}]);
});
test('unknown trunk length withholds total; a measured trunk adds exactly its physical length',()=>{
 const p=fixture(),unknown=harnessRoutePlan(p,p.wires[0],library);
 assert.equal(unknown.unknown,true);assert.equal(unknown.trunkPhysicalLength,null);assert.equal(unknown.knownLength,unknown.breakoutLength);
 const shifted=structuredClone(p);shifted.boards[1].x+=5000;
 assert.ok(Math.abs(harnessRoutePlan(shifted,shifted.wires[0],library).knownLength-unknown.knownLength)<1e-6);
 p.trunks[0].lengthMM=900;const known=harnessRoutePlan(p,p.wires[0],library);
 assert.equal(known.unknown,false);assert.equal(known.knownLength,known.breakoutLength+900);
 assert.ok(known.runs.every(r=>r.fromEndpoint&&r.toEndpoint&&['from','to'].includes(r.section)));
});
test('reversed logical circuits use the bank on the matching endpoint board',()=>{
 const p=fixture(true),w=p.wires[0],m=circuitBreakouts(p,w),pieces=harnessWirePieces(p,w);
 assert.equal(m.reversed,true);assert.equal(pieces[0].to.part,'bank-b');assert.equal(pieces[1].from.part,'bank-a');
 assert.deepEqual(pieces[0].from,w.from);assert.deepEqual(pieces[1].to,w.to);
});
test('autorouting routes both local breakouts without bypassing banks or rewriting saved direct route',()=>{
 const p=fixture(),copy=structuredClone(p),result=autorouteProject(p,library,{clearance:1});
 assert.deepEqual(p,copy);assert.deepEqual(result.report.routed,['w']);assert.equal(result.report.failed.length,0);
 const w=result.project.wires[0];assert.deepEqual(w.points,copy.wires[0].points);assert.deepEqual(w.harness.fromPoints,[]);assert.deepEqual(w.harness.toPoints,[]);
 const [a,b]=harnessRoutePlan(result.project,w,library).runs;
 assert.ok(a.controlPoints.every(([x])=>x<=300));assert.ok(b.controlPoints.every(([x])=>x>=500));
 assert.equal(w.harness.fromRouting,'orthogonal');assert.equal(w.harness.toRouting,'orthogonal');
 assert.equal(harnessRoutePlan(result.project,w,library).unknown,true);
});
test('a failed breakout is reported under its logical circuit and preserves explicit vias',()=>{
 const p=fixture();p.wires[0].harness.fromPoints=[{type:'via',board:'b0',x:150,y:170,diameter:12}];
 const result=autorouteProject(p,library,{clearance:1});assert.equal(result.report.routed.length,0);assert.equal(result.report.failed[0].id,'w');assert.match(result.report.failed[0].reason,/from breakout:.*pass-through/);
 assert.deepEqual(result.project.wires[0].harness.fromPoints,p.wires[0].harness.fromPoints);
});
test('same-board trunk routes two local breakout assemblies without restoring a direct circuit',()=>{let p=fixture();p.parts.find(x=>x.id==='b').board='b0';p.parts.find(x=>x.id==='b').x=260;p.parts.find(x=>x.id==='bank-b').board='b0';p.parts.find(x=>x.id==='bank-a').x=90;p.parts.find(x=>x.id==='bank-b').x=170;p.boards=p.boards.filter(x=>x.id==='b0');const mapping=circuitBreakouts(p,p.wires[0]);assert.equal(mapping.reversed,false);const pieces=harnessWirePieces(p,p.wires[0]);assert.equal(pieces[0].to.part,'bank-a');assert.equal(pieces[1].from.part,'bank-b');const out=autorouteProject(p,library,{clearance:1});assert.deepEqual(out.report.routed,['w'],JSON.stringify(out.report.failed));assert.equal(out.report.failed.length,0);assert.ok(out.project.wires[0].harness.fromPoints);assert.ok(out.project.wires[0].harness.toPoints);});
