import test from 'node:test';
import assert from 'node:assert/strict';
import {applyLaneOrder,setLaneOrder,addInlineConnector} from '../dist/inline-bundles.js';
import {circuitBreakouts,detachTrunk} from '../dist/harness.js';
import {findWireBundles} from '../dist/wire-bundles.js';

const points=[[0,20],[70,20],[70,90],[140,90]];
const routes=['a','b','c'].map((wireId,i)=>({wireId,side:'front',width:2+i,points:i===1?[...points].reverse():points}));
const project={boards:[{id:'board',x:0,y:0}],parts:[{id:'from',board:'board'},{id:'to',board:'board'}],wires:routes.map((route,i)=>({
 id:route.wireId,name:route.wireId,kind:i?'can':'power',awg:i?'22':'14',
 from:{part:i===1?'to':'from',port:'port'},to:{part:i===1?'from':'to',port:'port'},
 points:route.points.slice(1,-1).map(([x,y])=>({type:'waypoint',x,y}))
}))};
test('moving a lane to a new slot shifts the intervening lanes and keeps the envelope centered',()=>{
 const source=structuredClone(project),bundle=findWireBundles(routes)[0],width=bundle.totalWidth;
 setLaneOrder(source,bundle,'a',2);
 applyLaneOrder(source,bundle);
 assert.deepEqual(bundle.wireIds,['b','c','a']);
 assert.deepEqual(bundle.sections[0].wireIds,['b','c','a']);
 assert.ok(Math.abs(bundle.members[0].offset-bundle.members[0].width/2+width/2)<1e-6);
 assert.ok(Math.abs(bundle.members.at(-1).offset+bundle.members.at(-1).width/2-width/2)<1e-6);
});
test('two inline connectors turn the shared route into a trunk and detach restores the bundle',()=>{
 const attach=(source,point,direction)=>addInlineConnector(source,{boardId:'board',side:'front',point,direction,wireIds:['c','a','b'],routes});
 const first=attach(project,[30,20],[1,0]);
 assert.equal(first.project.trunks?.length??0,0);
 const {project:joined,trunk}=attach(first.project,[110,90],[1,0]);
 assert.deepEqual(trunk.wireIds,['c','a','b']);
 assert.deepEqual(trunk.points,[{type:'waypoint',x:70,y:20},{type:'waypoint',x:70,y:90}]);
 assert.deepEqual(joined.parts.find(p=>p.id===trunk.fromBank).bank.slots.map(s=>s.awg),['22','14','22']);
 const b=joined.wires.find(w=>w.id==='b');
 assert.equal(circuitBreakouts(joined,b).from.part,trunk.toBank);
 const {project:detached}=detachTrunk(joined,trunk.id);
 detached.parts=detached.parts.filter(p=>p.id!==trunk.fromBank);
 assert.deepEqual(detached.wires,project.wires);
 assert.equal(detached.trunks.length,0);
});

test('detaching a rerouted inline trunk keeps the updated shared corners',()=>{
 const attach=(source,point)=>addInlineConnector(source,{boardId:'board',side:'front',point,direction:[1,0],wireIds:['a','b','c'],routes});
 const first=attach(project,[30,20]);
 const {project:joined,trunk}=attach(first.project,[110,90]);
 trunk.points[0].x=80;
 trunk.points[1].x=80;
 const restored=detachTrunk(joined,trunk.id).project;
 const a=restored.wires.find(w=>w.id==='a'),b=restored.wires.find(w=>w.id==='b');
 assert.ok(a.points.some(p=>p.x===80&&p.y===20));
 assert.deepEqual(b.points,[...a.points].reverse());
});
