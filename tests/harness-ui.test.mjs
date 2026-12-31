import test from 'node:test';
import assert from 'node:assert/strict';
import {createConnectorBank,createTrunk,reorderTrunk} from '../dist/harness.js';
import {renderTrunkSVG,trunkPinMapCSV,trunkMapFilename,renderTrunkList} from '../dist/harness-ui.js';
function fixture(){let p={boards:[{id:'a',x:100,y:200},{id:'b',x:400,y:200}],parts:[{id:'s',board:'a'},{id:'d',board:'b'}],wires:[{id:'p',name:'Lift, "left"',kind:'power',awg:'12',breakerAmps:40,from:{part:'s',port:'p'},to:{part:'d',port:'p'}},{id:'c',name:'CAN <bus>',kind:'can',awg:'22',from:{part:'s',port:'c'},to:{part:'d',port:'c'}}]};p=createConnectorBank(p,{id:'ba',name:'A, source',board:'a',x:10,y:20}).project;p=createConnectorBank(p,{id:'bb',name:'B "destination"',board:'b',x:5,y:20,bank:{face:'left'}}).project;return createTrunk(p,{id:'t',name:'Main <trunk>',fromBank:'ba',toBank:'bb',wireIds:['p','c']}).project;}
test('pin-map CSV keeps chosen circuit order, quoting and connector selections',()=>{let p=fixture();for(const bank of p.parts.filter(p=>p.type==='connector-bank')){bank.bank.slots[0].connector='jst-ph';bank.bank.slots[1].connector='molex-sl';}const csv=trunkPinMapCSV(p,'t');assert.ok(csv.includes('"Lift, ""left"""'));assert.ok(csv.includes('"A, source","B ""destination"""'));assert.match(csv,/"40".*"jst-ph"/);assert.match(csv,/"CAN H \/ CAN L","molex-sl"/);p=reorderTrunk(p,'t',['c','p']).project;const rows=trunkPinMapCSV(p,'t').split('\r\n');assert.match(rows[1],/"CAN <bus>"/);assert.match(rows[2],/"Lift, ""left"""/);assert.equal(trunkMapFilename(p.trunks[0]),'Main-trunk--pin-map.csv');});
test('SVG highlights only selected trunk and escapes schematic labels',()=>{const p=fixture(),plain=renderTrunkSVG(p,'t',null),selected=renderTrunkSVG(p,'t',{kind:'trunk',id:'t'});assert.ok(plain.includes('data-trunk="t"'));assert.ok(plain.includes('Main &lt;trunk&gt;'));assert.ok(plain.includes('Schematic removable'));assert.ok(plain.includes('// length unknown'));assert.ok(!plain.includes('#8bdcc2'));assert.ok(selected.includes('#8bdcc2'));assert.match(renderTrunkList(p,{kind:'trunk',id:'t'}),/harness-list-item active/);});
test('SVG mating anchors apply custom scales, back reflection and rotation',()=>{const p=fixture(),a=p.parts.find(p=>p.id==='ba'),b=p.parts.find(p=>p.id==='bb');a.w=55.6;a.h=63.6;a.side='back';b.w=55.6;b.h=63.6;b.side='back';let svg=renderTrunkSVG(p,'t');assert.match(svg,/d="M110[ ,]251\.8/);assert.match(svg,/460\.6[ ,]251\.8/);a.angle=90;svg=renderTrunkSVG(p,'t');assert.match(svg,/d="M78\.2[ ,]220/);});
import {trunkPresetPoints,trunkInspector} from '../dist/harness-ui.js';
test('shared bundle spans become trunk waypoints and descriptions include same-board assemblies',()=>{assert.deepEqual(trunkPresetPoints({sharedSpan:[[50,20],[90,20]]}),[{type:'waypoint',x:50,y:20},{type:'waypoint',x:90,y:20}]);const node={type:'via',board:'a',x:7,y:8,diameter:10};assert.deepEqual(trunkPresetPoints({points:[node]}),[node]);const p=fixture();p.parts.find(x=>x.id==='bb').board='a';p.parts.find(x=>x.id==='d').board='a';assert.ok(renderTrunkSVG(p,'t',null).includes('data-trunk="t"'));assert.ok(!trunkInspector(p,'t').includes('interboard'));assert.match(trunkInspector(p,'t'),/Removable cable assembly/);});
import {trunkRoute} from '../dist/harness-ui.js';
test('trunk route drops redundant loop controls and repairs diagonals with right-angle elbows',()=>{const p=fixture(),corners=[{type:'waypoint',x:210,y:110},{type:'waypoint',x:240,y:145}];p.trunks[0].points=structuredClone(corners);const before=structuredClone(p),r=trunkRoute(p,'t',{grid:10});assert.deepEqual(p,before);assert.deepEqual(r.controls.filter(c=>c.kind==='corner').map(c=>c.point),[[240,145]]);assert.equal(r.controls.filter(c=>!c.generated).length,1);assert.ok(!r.warnings.some(x=>/diagonal/.test(x)));assert.ok(r.points.slice(1).every((p,i)=>p[0]===r.points[i][0]||p[1]===r.points[i][1]));assert.ok(!r.violations.some(x=>x.reason==='diagonal'));assert.deepEqual(r.points,r.controlPoints);});
test('trunk diameter has no visual cap and configured radius measures cable inner bend',()=>{const p=fixture();for(const w of p.wires)w.od=10;let r=trunkRoute(p,'t');assert.equal(r.spec.diameter,42.7);assert.equal(r.spec.minRadius,42.7*6);assert.equal(r.spec.centerRadius,42.7*6+42.7/2);assert.equal(r.spec.assumedRadius,true);p.trunks[0].bendRadius=45;r=trunkRoute(p,'t');assert.equal(r.spec.minRadius,45);assert.equal(r.spec.centerRadius,45+42.7/2);assert.equal(r.spec.assumedRadius,false);assert.ok(renderTrunkSVG(p,'t').includes('stroke-width="42.7"'));});
test('drawn trunk length never supplies a physical measurement and breaks stay visible',()=>{const p=fixture();p.trunks[0].points=[{type:'waypoint',x:260,y:100}];p.trunks[0].breaks=[0];const r=trunkRoute(p,'t');assert.ok(r.curve.length>0);assert.equal(p.trunks[0].lengthMM,null);assert.equal(r.breakMarkers.length,1);assert.ok(renderTrunkSVG(p,'t').includes('class="trunk-break"'));const html=trunkInspector(p,'t');assert.match(html,/Minimum trunk bend radius/);assert.match(html,/Physical trunk length is independent/);assert.match(html,/data-clear-trunk-points="t"/);assert.match(html,/Drag corner handles/);});

test('Powerpole trunk conductors reach their individual housing positions at both ends',async()=>{
 const {makeHarnessExample}=await import('../dist/harness-example.js');
 const {validateProject}=await import('../dist/geometry.js');
 const {library}=await import('../dist/library.js');
 const {powerpoleContacts,renderTrunkSVG}=await import('../dist/harness-ui.js');
 const project=validateProject(makeHarnessExample(),library),trunk=project.trunks[0];
 const banks=[trunk.fromBank,trunk.toBank].map(id=>project.parts.find(p=>p.id===id));
 const pins=banks.map(bank=>bank.bank.slots.flatMap(slot=>powerpoleContacts(project,bank,slot.id,'trunk')));
 const svg=renderTrunkSVG(project,trunk,null);
 const paths=[...svg.matchAll(/<polyline points="([^"]+)"/g)].map(match=>match[1].split(' ').map(p=>p.split(',').map(Number)));
 assert.equal(paths.length,pins[0].length);
 assert.deepEqual(paths.map(p=>p[0]),pins[0]);
 assert.deepEqual(paths.map(p=>p.at(-1)),pins[1]);
 assert.notDeepEqual(paths[0][0],paths[2][0]);
});

test('inline trunks use their member radius and retain the mating housing',async()=>{
 const {renderBankArt}=await import('../dist/harness-ui.js');
 const {bankDefinition}=await import('../dist/harness.js');
 const p=fixture(),t=p.trunks[0];
 const banks=[t.fromBank,t.toBank].map(id=>p.parts.find(b=>b.id===id));
 for(const bank of banks){
  Object.assign(bank.bank,{connectionType:'powerpole',mated:false});
  bank.inlineConnector={wireIds:[...t.wireIds]};
 }
 const {spec}=trunkRoute(p,t);
 assert.equal(spec.inline,true);
 assert.equal(spec.minRadius,spec.memberMinimum);
 assert.ok(spec.minRadius<6*spec.diameter);
 const art=renderBankArt(bankDefinition(banks[0]),banks[0]);
 assert.equal((art.match(/<rect /g)||[]).length,banks[0].bank.slots.length*2);
});

test('mixed trunks render alternating CAN twists and keep the physical contact assignments',async()=>{
 const {powerpoleContacts}=await import('../dist/harness-ui.js');
 const p=fixture(),t=p.trunks[0],banks=[t.fromBank,t.toBank].map(id=>p.parts.find(b=>b.id===id));
 for(const bank of banks)bank.bank.connectionType='powerpole';
 const pinLists=banks.map(bank=>bank.bank.slots.flatMap(slot=>powerpoleContacts(p,bank,slot.id,'trunk')));
 const svg=renderTrunkSVG(p,t,null),over=[...svg.matchAll(/data-trunk-pair="1" data-over="(\d)"/g)].map(m=>m[1]);
 assert.ok(over.length>4);
 assert.ok(over.every((value,i)=>!i||value!==over[i-1]));
 assert.doesNotMatch(svg,/data-trunk-pair="0"/);
 const strands=[...svg.matchAll(/<polyline points="([^"]+)"/g)].map(m=>m[1].split(' ').map(p=>p.split(',').map(Number)));
 assert.equal(strands.length,4);
 assert.deepEqual(strands.map(p=>p[0]),pinLists[0]);
 assert.deepEqual(strands.map(p=>p.at(-1)),pinLists[1]);
 p.wires.find(w=>w.kind==='can').construction='pair';
 assert.doesNotMatch(renderTrunkSVG(p,t,null),/twist-crossing/);
});

test('a trunk derives its bends again after a bank moves and after a JSON round trip',()=>{
 const p=fixture(),t=p.trunks[0],bank=p.parts.find(part=>part.id==='bb');
 bank.y+=80;
 const before=trunkRoute(p,t,{grid:10});
 assert.equal(before.controls.length,4);
 assert.ok(before.controls.every(c=>c.generated));
 assert.deepEqual(before.violations,[]);
 assert.deepEqual(trunkRoute(JSON.parse(JSON.stringify(p)),'t',{grid:10}).controlPoints,before.controlPoints);
 bank.y-=80;
 assert.equal(trunkRoute(p,t,{grid:10}).controls.length,2);
 assert.deepEqual(t.points,[]);
});
