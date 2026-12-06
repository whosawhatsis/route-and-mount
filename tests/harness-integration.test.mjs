import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHarnessExample} from '../dist/harness-example.js';
import {library,definition} from '../dist/library.js';
import {validateProject} from '../dist/geometry.js';
import {applyProjectActions} from '../dist/agent-control.js';
import {harnessRoutePlan} from '../dist/harness-routing.js';

test('real harness example survives JSON validation with ordered dynamic bank ports',()=>{
 const p=makeHarnessExample(),round=validateProject(JSON.parse(JSON.stringify(p)),library),trunk=round.trunks[0];
 assert.equal(round.boards.length,2);assert.equal(trunk.wireIds.length,6);assert.deepEqual(trunk.wireIds,p.trunks[0].wireIds);
 assert.deepEqual(trunk.wireIds.map(id=>round.wires.find(w=>w.id===id).kind),['power','power','power','power','power','can']);
 assert.ok(round.wires.some(w=>w.fromClass&&!w.from.port));
 const bank=round.parts.find(p=>p.id===trunk.fromBank),front=definition(bank),back=definition({...bank,side:'back'});
 assert.equal(front.ports.length,7);assert.equal(front.ports.find(p=>p.id==='slot-6-in').kind,'can');
 for(const port of front.ports){const mirrored=back.ports.find(p=>p.id===port.id);assert.equal(mirrored.x,front.w-port.x);assert.equal(mirrored.y,port.y);}
 const added={id:'bank-port-check',name:'Bank port check',kind:'can',awg:'22',from:{part:'core',port:'can1'},to:{part:bank.id,port:'slot-6-in'},slack:0,points:[],breaks:[]};
 const withBankWire=structuredClone(round);withBankWire.wires.push(added);assert.doesNotThrow(()=>validateProject(withBankWire,library));
 withBankWire.wires.at(-1).to.port='missing-bank-slot';assert.throws(()=>validateProject(withBankWire,library));
});
test('agent routing preserves logical circuits, breakers and detachable connector-bank ownership',()=>{
 const original=makeHarnessExample(),ids=original.wires.map(w=>w.id),breakers=new Map(original.wires.map(w=>[w.id,w.breakerAmps]));
 const routed=applyProjectActions(original,library,[{op:'autoroute',clearance:2}]).project;
 assert.deepEqual(routed.wires.map(w=>w.id),ids);assert.equal(new Set(routed.wires.map(w=>w.id)).size,ids.length);
 for(const w of routed.wires){assert.equal(w.breakerAmps,breakers.get(w.id));if(w.fromClass)assert.ok(w.from.port);}
 assert.deepEqual(routed.trunks[0].wireIds,original.trunks[0].wireIds);
 const wire=routed.wires.find(w=>w.id==='mechanism-can'),before=harnessRoutePlan(routed,wire,library);
 const measured=applyProjectActions(routed,library,[{op:'update_trunk',id:'service-trunk',lengthMM:1234}]).project;
 const after=harnessRoutePlan(measured,measured.wires.find(w=>w.id===wire.id),library);
 assert.equal(after.breakoutLength,before.breakoutLength);assert.ok(Math.abs(after.knownLength-before.knownLength-(1234-750))<1e-6);
 const unknown=applyProjectActions(measured,library,[{op:'update_trunk',id:'service-trunk',lengthMM:null}]).project;
 const unknownPlan=harnessRoutePlan(unknown,unknown.wires.find(w=>w.id===wire.id),library);assert.equal(unknownPlan.unknown,true);assert.equal(unknownPlan.knownLength,unknownPlan.breakoutLength);
 const detached=applyProjectActions(routed,library,[{op:'remove_part',id:'bank-power'}]).project;
 assert.equal(detached.trunks.length,0);assert.deepEqual(detached.wires.map(w=>w.id),ids);assert.ok(detached.wires.every(w=>!w.harness));
 assert.equal(original.wires.filter(w=>w.harness).length,6);assert.ok(original.wires.some(w=>w.fromClass&&!w.from.port));
});

test('a trunk cannot bend below its member wire allowance even with a smaller cable setting',async()=>{const {trunkRoute}=await import('../dist/harness-ui.js');const {wireSpec}=await import('../dist/routing.js');const p=makeHarnessExample();p.trunks[0].bendRadius=1;const route=trunkRoute(p,p.trunks[0]);assert.ok(route.spec.minRadius>=Math.max(...p.wires.filter(w=>w.harness).map(w=>wireSpec(w).minRadius)));});
