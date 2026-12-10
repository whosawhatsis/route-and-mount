import {createConnectorBank,createTrunk,circuitBreakouts,updateTrunkCircuits} from '../dist/harness.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {completeCopiedTrunks,duplicateBoard,suggestExternalConnections,validateExternalConnections} from '../dist/board-duplication.js';
import {makeHarnessExample} from '../dist/harness-example.js';
import {library} from '../dist/library.js';
import {validateProject} from '../dist/geometry.js';
const simpleLibrary={load:{name:'Load',w:10,h:10,ports:[{id:'can',kind:'can',x:0,y:5},{id:'net',kind:'ethernet',x:10,y:5},{id:'cannect',kind:'can',protocol:'cannect',x:5,y:0},{id:'power',kind:'power',x:5,y:10}]}};
function fixture(){return{version:2,boards:['a','b'].map((id,i)=>({id,name:id,shape:'rectangle',x:i*300,y:0,width:200,height:200,outline:[[0,0],[200,0],[200,200],[0,200]],holes:[],thickness:3.2})),parts:[{id:'one',name:'one',type:'load',board:'a',x:20,y:20,angle:0,canId:1},{id:'two',name:'two',type:'load',board:'a',x:80,y:50,angle:0,canId:2},{id:'remote',name:'remote',type:'load',board:'b',x:20,y:20,angle:0,canId:0}],wires:[{id:'internal',name:'Internal CAN',kind:'can',awg:'22',from:{part:'one',port:'can'},to:{part:'two',port:'can'},construction:'twisted',colors:['#ffff00','#00ff00'],points:[{type:'waypoint',x:40,y:60},{type:'via',board:'a',x:60,y:60,diameter:12}],breaks:[1],slack:40},{id:'external',name:'External network',kind:'ethernet',awg:'24',from:{part:'two',port:'net'},to:{part:'remote',port:'net'},points:[],breaks:[],slack:50}]};}
test('board duplication copies complete internal circuits and offsets global routes, keeping typed external stubs',()=>{
 const original=fixture(),copy=structuredClone(original),r=duplicateBoard(original,simpleLibrary,{boardId:'a',id:'new',x:800,y:200});
 assert.deepEqual(original,copy);assert.equal(r.report.parts.length,2);assert.equal(r.report.wires.length,1);assert.equal(r.report.external.length,1);
 const w=r.project.wires.find(w=>w.id===r.report.wires[0]);assert.deepEqual(w.points,[{type:'waypoint',x:840,y:260},{type:'via',board:'new',x:60,y:60,diameter:12}]);assert.deepEqual(w.breaks,[1]);assert.deepEqual(w.colors,original.wires[0].colors);
 assert.equal(r.project.wires.length,3);const stub=r.project.externalConnections[0];assert.equal(stub.kind,'ethernet');assert.deepEqual(stub.originalRemote,{part:'remote',port:'net'});assert.equal(stub.direction,'from');assert.ok(r.report.parts.includes(stub.local.part));
 assert.deepEqual(r.report.canIds.map(x=>x.to),[3,4]);assert.doesNotThrow(()=>validateProject(r.project,simpleLibrary));
 assert.throws(()=>duplicateBoard(original,simpleLibrary,{boardId:'a',canIdOffset:1}),/CAN ID/);assert.deepEqual(original,copy);
});
test('duplicating a trunk module preserves local bank breakout without reusing the original trunk',()=>{
 const p=makeHarnessExample();const member=p.wires.find(w=>w.id==='motor-power-1');member.harness.toPoints=[{type:'waypoint',x:700,y:100}];member.harness.toRouting='orthogonal';
 const r=duplicateBoard(p,library,{boardId:'mechanism-board',x:1200,y:100});assert.equal(r.project.trunks.length,p.trunks.length);
 const stub=r.project.externalConnections.find(s=>s.name===member.name);assert.ok(stub.localBank);assert.ok(r.report.parts.includes(stub.localBank.part));assert.deepEqual(stub.breakout.points,[{type:'waypoint',x:1300,y:200}]);assert.equal(stub.originalTrunk,'service-trunk');assert.equal(stub.breakerAmps,40);
 assert.ok(r.project.wires.filter(w=>r.report.wires.includes(w.id)).every(w=>!w.harness));assert.doesNotThrow(()=>validateExternalConnections(r.project,library));
});
test('suggestions are typed, protocol-compatible, deterministic and do not mutate pending stubs',()=>{
 const p=fixture();p.wires[1].kind='can';p.wires[1].awg='22';p.wires[1].from.port='can';p.wires[1].to.port='can';const r=duplicateBoard(p,simpleLibrary,{boardId:'a'}),copy=structuredClone(r.project),suggestions=suggestExternalConnections(r.project,simpleLibrary,{boardId:r.report.boardId});
 assert.ok(suggestions[0].candidates.length);assert.ok(suggestions[0].candidates.every(c=>c.port==='can'));assert.deepEqual(suggestExternalConnections(r.project,simpleLibrary,{boardId:r.report.boardId}),suggestions);assert.deepEqual(r.project,copy);
});
test('power input suggestions retain eligible class choices and exclude occupied outputs',()=>{
 const p=makeHarnessExample(),r=duplicateBoard(p,library,{boardId:'mechanism-board'}),s=suggestExternalConnections(r.project,library,{boardId:r.report.boardId});
 const stub=r.project.externalConnections.find(s=>s.name==='Radio power'),row=s.find(x=>x.id===stub.id);assert.ok(row.candidates.some(c=>c.part==='pdh'&&c.class==='protected-unswitched'));assert.ok(row.candidates.every(c=>c.class==='protected-unswitched'&&!c.port));
 const pdh=r.project.parts.find(p=>p.id==='pdh'),d=library[pdh.type];for(const port of d.ports.filter(p=>/^ch\d+$/.test(p.id)))r.project.wires.push({id:'reserve-'+port.id,from:{part:pdh.id,port:port.id},to:{part:'radio',port:'power'}});
 assert.ok(!suggestExternalConnections(r.project,library,{boardId:r.report.boardId}).find(x=>x.id===stub.id).candidates.some(c=>c.part==='pdh'));
});

test('default board placement clears every existing board',()=>{const p=fixture(),r=duplicateBoard(p,simpleLibrary,{boardId:'a'});assert.equal(r.project.boards.at(-1).x,550);});

test('same-board removable harnesses duplicate with their bank order and local route geometry',()=>{
 let p=fixture();p.wires=p.wires.filter(w=>w.id==='internal');p.wires[0].points=[{type:'waypoint',board:'a',x:40,y:50}];p.wires[0].breaks=[];
 for(const id of ['ba','bb'])p=createConnectorBank(p,{id,board:'a',x:20,y:100}).project;
 p=createTrunk(p,{id:'local-trunk',fromBank:'ba',toBank:'bb',wireIds:['internal'],points:[{type:'waypoint',board:'a',x:70,y:100}],lengthMM:200}).project;
 p.wires[0].harness.fromPoints=[{type:'waypoint',board:'a',x:40,y:70}];
 const r=duplicateBoard(p,{...simpleLibrary,'connector-bank':library['connector-bank']},{boardId:'a',x:800,y:200}),t=r.project.trunks.at(-1),w=r.project.wires.find(w=>w.id===r.report.wires[0]);
 assert.notEqual(t.id,'local-trunk');assert.equal(w.harness.trunk,t.id);assert.equal(t.lengthMM,200);assert.deepEqual(w.harness.fromPoints,[{type:'waypoint',board:r.report.boardId,x:840,y:270}]);assert.deepEqual(t.points,[{type:'waypoint',board:r.report.boardId,x:870,y:300}]);assert.equal(circuitBreakouts(r.project,w).from.part,t.fromBank);assert.doesNotThrow(()=>validateProject(r.project,{...simpleLibrary,'connector-bank':library['connector-bank']}));
});

function swerveWithPowerpoles(){
 const p=makeHarnessExample();
 p.trunks=[];
 p.parts=p.parts.filter(part=>['pdh','motor-1','motor-2','bank-mechanism'].includes(part.id));
 p.wires=p.wires.filter(w=>['motor-power-1','motor-power-2'].includes(w.id));
 const bank=p.parts.find(part=>part.id==='bank-mechanism');
 bank.bank={...bank.bank,slots:bank.bank.slots.slice(0,2),connectionType:'powerpole',mated:true};
 bank.inlineConnector={wireIds:p.wires.map(w=>w.id)};
 for(const [i,w] of p.wires.entries()){
  delete w.harness;
  w.from.port='ch'+(8+i);
  w.points=[{type:'waypoint',x:635,y:80,bundlePoint:bank.id},{type:'waypoint',x:760,y:100+i*13,board:'mechanism-board'}];
 }
 return p;
}
test('copies reserve distinct nearby matching PDH ports and carry both sides through the copied Powerpole',()=>{
 const p=swerveWithPowerpoles(),before=structuredClone(p);
 const first=duplicateBoard(p,library,{boardId:'mechanism-board'});
 const second=duplicateBoard(first.project,library,{boardId:'mechanism-board'});
 assert.deepEqual(first.report.assignedPower.map(a=>a.port),['ch7','ch6']);
 assert.equal(new Set([...first.report.assignedPower,...second.report.assignedPower].map(a=>a.port)).size,4);
 assert.deepEqual(p,before);
 for(const {project,report} of [first,second]){
  const bank=project.parts.find(part=>part.board===report.boardId&&part.type==='connector-bank');
  assert.deepEqual(bank.inlineConnector.wireIds,report.assignedPower.map(a=>a.wireId));
  for(const [i,id] of bank.inlineConnector.wireIds.entries()){
   const wire=project.wires.find(w=>w.id===id),cut=wire.points.findIndex(n=>n.bundlePoint===bank.id);
   assert.ok(cut>0&&cut<wire.points.length-1);
   assert.equal(wire.breakerAmps,40);
   assert.equal(wire.awg,p.wires[i].awg);
   assert.equal(wire.points.at(-1).board,report.boardId);
  }
  assert.doesNotThrow(()=>validateProject(project,library));
 }
});
test('a copied bank retains its motor-side routes when all matching outputs are taken',()=>{
 const p=swerveWithPowerpoles();
 for(const port of library.pdh.connectionClasses[0].ports.filter(id=>!['ch8','ch9'].includes(id))){
  p.wires.push({id:'occupied-'+port,name:'Occupied',kind:'power',awg:'12',breakerAmps:40,slack:50,
   from:{part:'pdh',port},to:{part:'motor-1',port:'power'},points:[],breaks:[]});
 }
 const r=duplicateBoard(p,library,{boardId:'mechanism-board'});
 const pending=r.project.externalConnections.filter(s=>s.inlineBreakout);
 assert.equal(r.report.assignedPower.length,0);
 assert.equal(pending.length,2);
 assert.ok(pending.every(s=>s.breakout.points.length===1&&s.localBank.part==='bank-mechanism-copy'));
 assert.doesNotThrow(()=>validateProject(r.project,library));
});

test('a swerve copy recreates both Powerpole banks and the removable trunk with distinct PDH feeds',async()=>{
 let p=makeHarnessExample();
 p=updateTrunkCircuits(p,'service-trunk',['motor-power-1','motor-power-2']).project;
 p.wires=p.wires.filter(w=>['motor-power-1','motor-power-2'].includes(w.id));
 for(const [i,w] of p.wires.entries()){
  w.from.port='ch'+(8+i);
  w.harness.toPoints=[{type:'waypoint',x:680+15*i,y:95}];
 }
 for(const bank of p.parts.filter(p=>p.type==='connector-bank')){
  bank.bank.connectionType='powerpole';
  bank.inlineConnector={wireIds:p.wires.map(w=>w.id)};
 }
 const before=structuredClone(p),r=duplicateBoard(p,library,{boardId:'mechanism-board'});
 assert.deepEqual(p,before);
 assert.deepEqual(r.report.assignedPower.map(c=>c.port),['ch7','ch6']);
 assert.equal(r.report.trunks.length,1);
 const copy=r.project.trunks.find(t=>t.id===r.report.trunks[0]);
 const [a,b]=[copy.fromBank,copy.toBank].map(id=>r.project.parts.find(p=>p.id===id));
 assert.equal(a.board,'power-board');
 assert.equal(b.board,r.report.boardId);
 assert.notDeepEqual([a.x,a.y],[p.parts.find(p=>p.id==='bank-power').x,p.parts.find(p=>p.id==='bank-power').y]);
 assert.deepEqual(a.bank.slots,b.bank.slots);
 assert.equal(copy.lengthMM,null);
 const dx=r.project.boards.at(-1).x-p.boards.find(b=>b.id==='mechanism-board').x;
 for(const [i,id] of copy.wireIds.entries()){
  const w=r.project.wires.find(w=>w.id===id);
  assert.equal(w.harness.fromRouting,'orthogonal');
  assert.deepEqual(w.harness.toPoints,[{type:'waypoint',x:680+15*i+dx,y:95}]);
  assert.equal(w.breakerAmps,40);
  assert.equal(w.bankBreakout,undefined);
 }
 const {renderTrunkSVG}=await import('../dist/harness-ui.js');
 assert.equal((renderTrunkSVG(r.project,copy,null).match(/<polyline /g)||[]).length,4);
 assert.doesNotThrow(()=>validateProject(r.project,library));
 const older=structuredClone(r.project);
 older.trunks=older.trunks.filter(t=>t.id!==copy.id);
 older.parts=older.parts.filter(p=>p.id!==a.id);
 for(const id of copy.wireIds){
  const w=older.wires.find(w=>w.id===id);
  w.bankBreakout={bank:b.id,port:w.harness.slot+'-in',direction:'to',points:w.harness.toPoints,breaks:[]};
  delete w.harness;
 }
 const repaired=completeCopiedTrunks(older,library,{bankIds:[b.id]});
 assert.equal(repaired.trunks.length,1);
 assert.doesNotThrow(()=>validateProject(repaired.project,library));
});
