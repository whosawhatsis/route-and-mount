import test from 'node:test';import assert from 'node:assert/strict';
import {makeHarnessExample} from '../dist/harness-example.js';import {library} from '../dist/library.js';import {applyProjectActions} from '../dist/agent-control.js';import {proposeBoardCopies,validateCopyAssignments} from '../dist/board-duplication.js';
test('module proposals assign unique CAN IDs even when source IDs were unset, and require review before agent apply',()=>{
 const source=makeHarnessExample(),before=JSON.stringify(source),preview=applyProjectActions(source,library,[{op:'preview_duplicate_board',boardId:'mechanism-board'}]);
 assert.equal(JSON.stringify(source),before);assert.equal(preview.project.boards.length,2);const {proposal,report}=preview.reports[0];assert.equal(report.canIds.length,4);assert.equal(new Set(report.canIds.map(a=>a.to)).size,4);assert.equal(proposal.boards.length,3);
 assert.throws(()=>applyProjectActions(source,library,[{op:'duplicate_board',boardId:'mechanism-board'}]),/Review/);
 const choices=Object.fromEntries(report.canIds.map((a,i)=>[a.part,20+i]));const applied=applyProjectActions(source,library,[{op:'duplicate_board',boardId:'mechanism-board',canAssignments:choices}]).project;
 assert.deepEqual(applied.parts.filter(p=>Object.hasOwn(choices,p.id)).map(p=>p.canId),[20,21,22,23]);assert.equal(applied.externalConnections.length,7);
 const invalid=structuredClone(proposal);const ids=report.canIds.map(a=>a.part);invalid.parts.find(p=>p.id===ids[1]).canId=invalid.parts.find(p=>p.id===ids[0]).canId;assert.throws(()=>validateCopyAssignments(invalid,report.parts,library),/already used/);
});
test('copied connector-bank breakouts are preserved when a new trunk is assembled',async()=>{
 const {duplicateBoard}=await import('../dist/board-duplication.js');const {createConnectorBank,createTrunk}=await import('../dist/harness.js');
 const source=makeHarnessExample(),r=duplicateBoard(source,library,{boardId:'mechanism-board'}),stub=r.project.externalConnections.find(s=>s.name==='Mechanism CAN');
 let p=r.project;const localPart=p.parts.find(p=>p.id===stub.local.part);assert.equal(p.parts.find(p=>p.id===stub.localBank.part).board,localPart.board);assert.ok(Array.isArray(stub.breakout.points));
 // A single-slot fresh bank verifies the saved breakout mapping independently of slot count.
 p.parts.find(x=>x.id===stub.localBank.part).bank.slots=p.parts.find(x=>x.id===stub.localBank.part).bank.slots.filter(x=>x.id===stub.localBank.port.replace(/-in$/,''));
 p.wires.push({id:'new-can',name:'New CAN',kind:'can',awg:'22',slack:0,from:{part:'core',port:'can2'},to:stub.local,points:[],breaks:[],bankBreakout:{...stub.breakout,bank:stub.localBank.part,port:stub.localBank.port,direction:'to'}});
 p.externalConnections=[];p=createConnectorBank(p,{id:'new-bank',board:'power-board',bank:{slots:[]}}).project;
 p=createTrunk(p,{fromBank:'new-bank',toBank:stub.localBank.part,wireIds:['new-can']}).project;const wire=p.wires.find(w=>w.id==='new-can');assert.ok(wire.harness);assert.equal(wire.bankBreakout,undefined);assert.deepEqual(wire.harness.toPoints,stub.breakout.points);
});

test('configurable copy batches propose all CAN assignments before applying and reject conflicts across copies',()=>{
 const source=makeHarnessExample(),before=structuredClone(source),result=proposeBoardCopies(source,library,{boardId:'mechanism-board',count:5});
 assert.deepEqual(source,before);assert.equal(result.project.boards.length,7);assert.equal(result.reports.length,5);
 const addresses=result.reports.flatMap(r=>r.canIds);assert.equal(addresses.length,20);assert.equal(new Set(addresses.map(a=>a.to)).size,20);assert.doesNotThrow(()=>validateCopyAssignments(result.project,result.partIds,library));
 result.project.parts.find(p=>p.id===addresses[4].part).canId=addresses[0].to;assert.throws(()=>validateCopyAssignments(result.project,result.partIds,library),/already used/);assert.deepEqual(source,before);
});
test('invalid copy counts and exhausted project capacity leave the source untouched',()=>{
 const p=makeHarnessExample(),before=structuredClone(p);for(const count of[0,-1,1.5,NaN,Infinity,100])assert.throws(()=>proposeBoardCopies(p,library,{boardId:'mechanism-board',count}),/whole number/);
 assert.throws(()=>proposeBoardCopies(p,library,{boardId:'mechanism-board',count:99}),/more boards/);assert.throws(()=>proposeBoardCopies(p,library,{boardId:'missing',count:2}),/Select/);assert.deepEqual(p,before);
});
