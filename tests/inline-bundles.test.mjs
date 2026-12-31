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

test('inline Powerpoles use vendor dimensions, side-by-side single pairs and stacked banks',async()=>{
 const {bankDefinition,powerpoleColors}=await import('../dist/harness.js');
 const {renderBankArt}=await import('../dist/harness-ui.js');
 const attach=(wireIds,point)=>addInlineConnector(project,{boardId:'board',side:'front',point,direction:[1,0],wireIds,routes});
 const {bank:single}=attach(['a'],[30,20]),pair=bankDefinition(single);
 assert.deepEqual([pair.w,pair.h],[41.2,15.8]);
 assert.deepEqual(pair.housingColors,powerpoleColors({kind:'power'}));
 assert.ok(Math.abs(pair.ports[0].pins[1].y-pair.ports[0].pins[0].y-7.9)<1e-6);
 const {bank:multi}=attach(['a','b','c'],[30,20]),stack=bankDefinition(multi);
 assert.equal(stack.w,41.2);
 assert.ok(Math.abs(stack.h-23.7)<1e-6);
 assert.deepEqual(stack.housingColors,['#ed625e','#f3d851','#f3d851']);
 assert.equal(stack.ports[0].pins[0].y,stack.ports[0].pins[1].y);
 assert.match(renderBankArt(pair,single),/#18212b/);
 const {bank:can}=attach(['b'],[30,20]);
 assert.deepEqual(bankDefinition(can).housingColors,['#f3d851','#4ebd79']);
 const motor=structuredClone(project);motor.wires[0].construction='triple';
 const {bank:phase}=addInlineConnector(motor,{boardId:'board',side:'front',point:[30,20],direction:[1,0],wireIds:['a'],routes});
 assert.deepEqual(bankDefinition(phase).housingColors,['#ed625e','#18212b','#f2f4f7']);
 assert.equal(bankDefinition(phase).ports[0].conductors,3);
});

test('inline placement reserves housing length and bend clearance at both ends',()=>{
 const layout=routes.map(r=>({...r,radius:15}));
 const add=(point,routeList)=>addInlineConnector(project,{boardId:'board',side:'front',point,direction:[1,0],wireIds:['a'],routes:routeList});
 assert.throws(()=>add([25,20],layout),/room for the connector/);
 const roomy=layout.map(r=>({...r,points:[[-100,20],[100,20]]}));
 const {bank}=add([-90,20],roomy);
 assert.ok(Math.abs(bank.x+100-15)<1e-6);
});

test('moving an inline connector sideways reshapes both directions of its bundle',async()=>{
 const {reshapeInlineConnector}=await import('../dist/inline-bundles.js');
 const straight=[[0,20],[200,20]];
 const input=routes.map((r,i)=>({...r,radius:8,points:i===1?[...straight].reverse():straight}));
 const {project:layout,bank}=addInlineConnector(project,{boardId:'board',side:'front',point:[100,20],direction:[1,0],wireIds:['a','b','c'],routes:input});
 assert.equal(reshapeInlineConnector(layout,bank,layout.boards[0],[100,20],[110,55],input,()=>true),true);
 const [forward,reverse,peer]=layout.wires.map(w=>w.points);
 assert.deepEqual(forward,peer);
 assert.deepEqual(reverse,[...forward].reverse());
 assert.deepEqual(forward.map(p=>p.y),[20,55,55,20]);
 assert.equal(bank.x+41.2/2,110);
 assert.ok(layout.wires.every((w,i)=>w.from.part===project.wires[i].from.part&&w.to.part===project.wires[i].to.part));
});

test('matching zip ties bind a span as one route unless another wire joins in between',()=>{
 const straight=[[0,20],[200,20]],shared=routes.map(r=>({...r,points:straight}));
 const options={boardId:'board',side:'front',direction:[1,0],wireIds:['a','b','c'],connectionType:'zip-tie'};
 const place=(source,x,routes)=>addInlineConnector(source,{...options,point:[x,20],routes});
 const first=place(project,35,shared);
 assert.equal(first.bank.bank.connectionType,'zip-tie');
 const interrupted=place(first.project,165,[...shared,{wireId:'other',side:'front',width:2,points:[[80,20],[120,20]]}]);
 assert.equal(interrupted.trunk,undefined);
 const bound=place(first.project,165,shared);
 assert.deepEqual(bound.trunk.wireIds,['a','b','c']);
 assert.equal(bound.trunk.name,'Wire bundle');
});

test('an unpaired zip tie fixes a waypoint and converts to Powerpole in place',async()=>{
 const {syncBundlePoints,changeBundlePointType}=await import('../dist/inline-bundles.js');
 const {bankDefinition}=await import('../dist/harness.js');
 const input=routes.map(r=>({...r,points:[[0,20],[200,20]]}));
 const {project:layout,bank}=addInlineConnector(project,{boardId:'board',side:'front',point:[100,20],direction:[1,0],wireIds:['a','b'],routes:input,connectionType:'zip-tie'});
 syncBundlePoints(layout,end=>end.part==='from'?[0,20]:[200,20]);
 for(const w of layout.wires.slice(0,2))assert.ok(w.points.some(p=>p.bundlePoint===bank.id&&p.x===100));
 changeBundlePointType(layout,bank,'powerpole');
 assert.equal(bank.bank.connectionType,'powerpole');
 assert.equal(bank.x+bankDefinition(bank).w/2,100);
});

test('opposite-facing ends keep their visible physical lane order when they become a trunk',async()=>{
 const {bankDefinition}=await import('../dist/harness.js');
 const path=[[0,0],[100,0],[100,100],[0,100]];
 const pieces=routes.map(r=>({...r,points:r.wireId==='b'?[...path].reverse():path}));
 const add=(source,point,direction,wireIds)=>addInlineConnector(source,{
  boardId:'board',side:'front',point,direction,wireIds,routes:pieces
 });
 const first=add(project,[45,0],[1,0],['a','b','c']);
 const joined=add(first.project,[45,100],[-1,0],['c','b','a']);
 assert.deepEqual(joined.trunk.wireIds,['a','b','c']);
 const [a,b]=[joined.trunk.fromBank,joined.trunk.toBank].map(id=>joined.project.parts.find(p=>p.id===id));
 const position=(bank,slot)=>bankDefinition(bank).ports.find(p=>p.id===slot+'-in').y;
 assert.ok(position(a,'slot-1')<position(a,'slot-3'));
 assert.ok(position(b,'slot-1')>position(b,'slot-3'));
 const different=add(first.project,[45,100],[-1,0],['a','b','c']);
 assert.equal(different.trunk,undefined,'a trunk must not swap an existing connector’s physical order');
 assert.deepEqual(different.project.parts.find(p=>p.id===first.bank.id).inlineConnector.wireIds,['a','b','c']);
});

test('Ethernet and CANnect can share zip ties but cannot use a Powerpole housing',()=>{
 const layout=structuredClone(project);
 layout.wires[0].kind='ethernet';
 layout.wires[1].cable={protocol:'cannect'};
 const attach=(source,point,connectionType)=>addInlineConnector(source,{
  boardId:'board',side:'front',point,direction:[1,0],wireIds:['a','b'],routes:routes.filter(r=>r.wireId!=='c'),connectionType
 });
 const first=attach(layout,[35,20],'zip-tie');
 assert.deepEqual(first.bank.bank.slots.map(s=>s.conductors),[1,1]);
 const joined=attach(first.project,[110,90],'zip-tie');
 assert.deepEqual(joined.trunk.wireIds,['a','b']);
 assert.throws(()=>attach(layout,[35,20],'powerpole'),/compatible/);
});

test('a small perpendicular Powerpole move reuses the shared span’s existing corners',async()=>{
 const {reshapeInlineConnector}=await import('../dist/inline-bundles.js');
 const path=[[0,0],[0,50],[180,50],[180,0]];
 const input=routes.map((r,i)=>({...r,radius:15,points:i===1?[...path].reverse():path}));
 const {project:layout,bank}=addInlineConnector(project,{boardId:'board',side:'front',
  point:[90,50],direction:[1,0],wireIds:['a','b','c'],routes:input});
 assert.equal(reshapeInlineConnector(layout,bank,layout.boards[0],[90,50],[90,57],input,()=>true),true);
 assert.ok(layout.wires.every(w=>w.points.length===2&&w.points.every(p=>p.y===57)));
});

test('placing another Powerpole keeps the rest of the wires when a third inline fixture is already present',()=>{
 const lines=routes.map(r=>({...r,points:r.wireId==='b'?[[300,20],[0,20]]:[[0,20],[300,20]]}));
 const insert=(p,point,wireIds)=>addInlineConnector(p,{boardId:'board',side:'front',point,direction:[1,0],wireIds,routes:lines});
 const first=insert(project,[75,20],['a','b']),fixed=insert(first.project,[150,20],['a','c']);
 const result=insert(fixed.project,[230,20],['a','b']);
 assert.equal(result.trunk,undefined);
 assert.deepEqual(result.project.wires,project.wires);
 assert.equal(result.project.parts.filter(p=>p.inlineConnector).length,3);
});

test('revisited connector positions cannot truncate a route into a new trunk',()=>{
 const path=[[0,20],[200,20],[200,120],[100,120],[100,0],[240,0]];
 const lines=routes.map(r=>({...r,points:r.wireId==='b'?[...path].reverse():path}));
 const insert=(p,point)=>addInlineConnector(p,{boardId:'board',side:'front',point,direction:[1,0],wireIds:['a','b'],routes:lines});
 const first=insert(project,[100,20]),result=insert(first.project,[150,20]);
 assert.equal(result.trunk,undefined);
 assert.deepEqual(result.project.wires,project.wires);
});

test('adding a Powerpole to the returning power pair keeps the U-shaped trunk visible',async()=>{
 const {powerpoleContacts,renderTrunkSVG,trunkRoute}=await import('../dist/harness-ui.js');
 const points=[[100,300],[100,20],[20,20],[20,400]];
 const lines=['left','right'].map(wireId=>({wireId,side:'front',width:10,radius:15,points}));
 const p={boards:[{id:'source',x:0,y:0},{id:'load',x:0,y:400}],
  parts:[{id:'pdh',board:'source'},{id:'swerve',board:'load'}],
  wires:lines.map(r=>({id:r.wireId,name:r.wireId,kind:'power',awg:'6',construction:'pair',
   from:{part:'pdh',port:'power'},to:{part:'swerve',port:'power'},
   points:points.slice(1,-1).map(([x,y])=>({x,y,type:'waypoint'}))}))};
 const add=(source,boardId,point,direction,wireIds)=>addInlineConnector(source,{boardId,side:'front',point,direction,wireIds,routes:lines});
 const first=add(p,'load',[20,250],[0,1],['left','right']);
 const {project:joined,trunk}=add(first.project,'source',[100,225],[0,-1],['right','left']);
 assert.ok(trunk,'the two Powerpoles form a trunk');
 assert.equal(trunkRoute(joined,trunk).curve.samples.some(([,y])=>y<30),true);
 const svg=renderTrunkSVG(joined,trunk,{kind:'trunk',id:trunk.id});
 const strands=[...svg.matchAll(/<polyline points="([^"]+)"/g)].map(m=>m[1].split(' ').map(p=>p.split(',').map(Number)));
 assert.equal(strands.length,4,'all conductors in both power pairs must be visible');
 assert.ok(strands.every(trace=>trace.some(([,y])=>y<35)),'every conductor goes around the far end of the U');
 for(const [bankId,index] of [[trunk.fromBank,0],[trunk.toBank,-1]]){
  const bank=joined.parts.find(p=>p.id===bankId);
  const pins=bank.bank.slots.flatMap(slot=>powerpoleContacts(joined,bank,slot.id,'trunk'));
  assert.ok(pins.every(pin=>strands.some(trace=>trace.at(index).every((n,i)=>Math.abs(n-pin[i])<1e-7))));
 }
});

test('an inline trunk does not persist the shared solver elbows',()=>{
 const initial=structuredClone(project);
 for(const wire of initial.wires)wire.points=[];
 const attach=(source,point)=>addInlineConnector(source,{boardId:'board',side:'front',point,direction:[1,0],wireIds:['a','b','c'],routes});
 const first=attach(initial,[30,20]);
 const joined=attach(first.project,[110,90]);
 assert.deepEqual(joined.trunk.points,[]);
 for(const wire of joined.project.wires){
  assert.deepEqual(wire.harness.fromPoints,[]);
  assert.deepEqual(wire.harness.toPoints,[]);
 }
});
