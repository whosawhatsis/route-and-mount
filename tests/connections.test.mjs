import test from 'node:test';
import assert from 'node:assert/strict';
import {portsCompatible,parseConnectionText,connectionClasses,buildConnections,reassignClassOutputs} from '../dist/connections.js';
import {library,demo} from '../dist/library.js';
import {validateProject} from '../dist/geometry.js';
const part=(id,type,x=0)=>({id,type,name:id,board:'board',x,y:0,angle:0,side:'front'});
const board={id:'board',name:'Board',x:0,y:0,width:500,height:500,shape:'rectangle',outline:[[0,0],[500,0],[500,500],[0,500]],holes:[],thickness:3.2};
const simpleLibrary={
 distro:{name:'Distribution',w:10,h:10,ports:[{id:'ch0',kind:'power',x:0,y:0},{id:'ch1',kind:'power',x:10,y:0}],connectionClasses:[{id:'high-current',label:'Power',ports:['ch0','ch1'],kind:'power',maxCurrent:40,voltage:12}]},
 load:{name:'Load',w:1,h:1,ports:[{id:'power',kind:'power',x:0,y:0},{id:'can',kind:'can',x:0,y:0}]}
};
const simple=()=>({version:2,boards:[structuredClone(board)],parts:[part('D','distro'),part('A','load',6),part('B','load',10)],wires:[]});
const assigned=(project,library,rows,options={})=>buildConnections(project,library,rows.map(r=>({...r,breakerAmps:r.breakerAmps??40})),{assign:true,...options});
const requests=()=>[{name:'A power',from:{part:'D',class:'high-current'},to:{part:'A',port:'power'},awg:'12'},{name:'B power',from:{part:'D',class:'high-current'},to:{part:'B',port:'power'},awg:'12'}];
test('CSV and JSON normalize exact endpoints, classes, quoting and source rows',()=>{
 const csv='name,from,to,kind,awg\n"Intake, power",Power distribution.@high-current,Intake motor.power,power,12';
 const rows=parseConnectionText(csv);assert.equal(rows[0].name,'Intake, power');assert.deepEqual(rows[0].from,{part:'Power distribution',class:'high-current'});assert.equal(rows[0].sourceLine,2);
 assert.deepEqual(parseConnectionText(JSON.stringify({connections:[{from:'D:ch0',to:'A:power'}]}))[0].from,{part:'D',port:'ch0'});
 assert.throws(()=>parseConnectionText('name,from,to\n"broken,D.ch0,A.power'),/Unclosed CSV quote/);
 assert.throws(()=>parseConnectionText('name,from,to\nA,D.ch0,A.power,extra'),/Line 2/);
 assert.throws(()=>parseConnectionText('from,to,guage\nD.ch0,A.power,12'),/Unknown CSV column guage/);
});
test('PDH separates high-current, low-current and switched output classes',()=>{
 const classes=connectionClasses(library.pdh);assert.equal(classes.find(c=>c.id==='high-current').ports.length,20);assert.deepEqual(classes.find(c=>c.id==='low-current').ports,['ch20','ch21','ch22']);assert.deepEqual(classes.find(c=>c.id==='switched').ports,['ch23']);
 assert.equal(classes.find(c=>c.id==='low-current').maxCurrent,15);
});
test('class assignment minimizes aggregate Manhattan length rather than greedy nearest',()=>{
 const source=simple(),result=assigned(source,simpleLibrary,requests());assert.equal(source.wires.length,0);
 assert.equal(result.project.wires[0].from.port,'ch0');assert.equal(result.project.wires[1].from.port,'ch1');assert.equal(result.report.assigned.length,2);assert.deepEqual(result.project.wires[0].fromClass,{part:'D',class:'high-current'});
});
test('explicit and existing output assignments reserve ports regardless of row order',()=>{
 const d=simple();d.wires=[{id:'existing',name:'Existing',kind:'power',awg:'12',slack:0,from:{part:'D',port:'ch1'},to:{part:'B',port:'power'},points:[],breaks:[]}];
 const result=assigned(d,simpleLibrary,[requests()[0]]);assert.equal(result.project.wires[1].from.port,'ch0');assert.equal(result.project.wires[0].id,'existing');
 const rows=[requests()[0],{name:'Fixed',from:{part:'D',port:'ch0'},to:{part:'B',port:'power'}}];assert.equal(assigned(simple(),simpleLibrary,rows).project.wires[0].from.port,'ch1');
 assert.throws(()=>assigned(d,simpleLibrary,requests()),/only 1 compatible outputs/);assert.equal(d.wires.length,1);
});
test('invalid references, ambiguous names, kind mismatches and class capacities fail atomically',()=>{
 const d=simple();d.parts[1].name='duplicate';d.parts[2].name='duplicate';
 assert.throws(()=>assigned(d,simpleLibrary,[{from:'D.ch0',to:'duplicate.power'}]),/ambiguous/);
 assert.throws(()=>assigned(simple(),simpleLibrary,[{from:'D.missing',to:'A.power'}]),/no live port/);
 assert.throws(()=>assigned(simple(),simpleLibrary,[{from:'D.ch0',to:'A.can'}]),/incompatible/);
 assert.throws(()=>assigned(simple(),simpleLibrary,[{from:'D.@high-current',to:'A.power',currentA:50}]),/exceeds/);
 assert.throws(()=>assigned(simple(),simpleLibrary,[{from:'D.@high-current',to:'A.power',voltage:5}]),/does not match/);
 const pending=assigned(simple(),simpleLibrary,[{from:'D.@high-current',to:'A.power'}],{assign:false});assert.equal(pending.project.wires[0].from.port,undefined);
 assert.equal(d.wires.length,0);
});
test('class reassignment keeps wire IDs, routes, colors and ordering',()=>{
 const first=assigned(simple(),simpleLibrary,requests()).project;first.wires[0].points=[{type:'waypoint',x:20,y:30}];first.wires[0].colors=['#ff0000','#000000'];
 first.parts.find(p=>p.id==='A').x=20;first.parts.find(p=>p.id==='B').x=0;
 const result=reassignClassOutputs(first,simpleLibrary);assert.equal(result.project.wires[0].from.port,'ch1');assert.equal(result.project.wires[1].from.port,'ch0');assert.deepEqual(result.project.wires[0].points,first.wires[0].points);assert.deepEqual(result.project.wires[0].colors,first.wires[0].colors);assert.equal(result.project.wires[0].id,first.wires[0].id);
});
test('real project connection text creates project-valid routes and preserves originals',()=>{
 const d=validateProject(demo(),library),before=d.wires.length;
 const rows=parseConnectionText('name,from,to,kind,awg\nIntake power,Power distribution.@high-current,Intake motor.power,power,12');
 const out=assigned(d,library,rows);assert.equal(out.project.wires.length,before+1);assert.doesNotThrow(()=>validateProject(out.project,library));assert.equal(d.wires.length,before);
});
test('unrated generic classes do not claim known voltage or current ratings',()=>{
 const c=connectionClasses({name:'Unverified panel',ports:[{id:'ch0',kind:'power'}]})[0];assert.equal(c.requiresVerification,true);assert.equal(c.maxCurrent,undefined);assert.equal(c.voltage,undefined);
});
test('known class ratings also constrain concrete outputs, and switched outputs exclude actuators',()=>{
 assert.throws(()=>assigned(simple(),simpleLibrary,[{from:'D.ch0',to:'A.power',currentA:50}]),/exceeds/);
 const d=validateProject(demo(),library);assert.throws(()=>assigned(d,library,[{from:{part:'pdh-1',class:'switched'},to:{part:'spark-1',port:'power'},breakerAmps:10}]),/non-actuator/);
});
test('route-cost callback excludes blocked outputs and receives resolved geometry inputs',()=>{
 const d=simple(),row=requests()[0],seen=[];
 const result=assigned(d,simpleLibrary,[row],{costForPort:args=>{seen.push(args);return args.fromPort.id==='ch1'?Infinity:100;}});
 assert.equal(result.project.wires[0].from.port,'ch0');assert.equal(seen.length,2);assert.equal(seen[0].fromPart.id,'D');assert.equal(seen[0].toPart.id,'A');assert.equal(seen[0].toPort.id,'power');assert.equal(seen[0].fromDef,simpleLibrary.distro);assert.equal(seen[0].toDef,simpleLibrary.load);assert.equal(seen[0].request.from.class,'high-current');assert.notEqual(seen[0].project,d);assert.equal(d.wires.length,0);
 assert.throws(()=>assigned(d,simpleLibrary,[row],{costForPort:()=>Infinity}),/No compatible free-output assignment/);
});
test('callback costs retain global optimization instead of greedy assignment',()=>{
 const costs={A:{ch0:10,ch1:11},B:{ch0:0,ch1:100}};
 const result=assigned(simple(),simpleLibrary,requests(),{costForPort:({toPart,fromPort})=>costs[toPart.id][fromPort.id]});
 assert.equal(result.project.wires[0].from.port,'ch1');assert.equal(result.project.wires[1].from.port,'ch0');
});
test('reassignment forwards route-cost callback and preserves existing route geometry',()=>{
 const first=assigned(simple(),simpleLibrary,[requests()[0]]).project;first.wires[0].points=[{type:'waypoint',x:20,y:30}];
 const result=reassignClassOutputs(first,simpleLibrary,{costForPort:({fromPort})=>fromPort.id==='ch1'?Infinity:50});
 assert.equal(result.project.wires[0].from.port,'ch0');assert.deepEqual(result.project.wires[0].points,first.wires[0].points);
 assert.throws(()=>assigned(simple(),simpleLibrary,[requests()[0]],{costForPort:()=>NaN}),/Output route cost/);
});
test('connections save without choosing class outputs until explicit autoroute assignment',()=>{
 const rows=requests().map(r=>({...r,breakerAmps:40}));
 const pending=buildConnections(simple(),simpleLibrary,rows);assert.equal(pending.report.pending,2);assert.equal(pending.report.assigned.length,0);
 assert.deepEqual(pending.project.wires[0].from,{part:'D'});assert.equal(pending.project.wires[0].breakerAmps,40);assert.deepEqual(pending.project.wires[0].fromClass,{part:'D',class:'high-current'});
 const routed=reassignClassOutputs(pending.project,simpleLibrary);assert.equal(routed.project.wires[0].from.port,'ch0');assert.equal(routed.project.wires[1].from.port,'ch1');assert.equal(routed.project.wires[0].breakerAmps,40);
});
test('breaker is mandatory on new distribution branch circuits even when port is fixed',()=>{
 assert.throws(()=>buildConnections(simple(),simpleLibrary,[{from:'D.ch0',to:'A.power'}]),/Specify breakerAmps/);
 assert.throws(()=>buildConnections(simple(),simpleLibrary,[{from:'D.@high-current',to:'A.power'}]),/Specify breakerAmps/);
 assert.throws(()=>buildConnections(simple(),simpleLibrary,[{from:'D',to:'A.power'}]),/Specify breakerAmps/);
 assert.throws(()=>buildConnections(simple(),simpleLibrary,[{from:'D',to:'A.power',breakerAmps:50}]),/breakerAmps must be one of/);
 const fixed=buildConnections(simple(),simpleLibrary,[{from:'D.ch1',to:'A.power',breakerAmps:40}]).project.wires[0];assert.equal(fixed.from.port,'ch1');assert.equal(fixed.fromClass,undefined);
});
test('bare distribution endpoint derives only verified breaker-compatible output banks',()=>{
 const d=validateProject(demo(),library);d.wires=[];
 const csv='name,from,to,kind,awg,breakerAmps\nIntake power,Power distribution,Intake motor.power,power,12,40';
 const pending=buildConnections(d,library,parseConnectionText(csv));const w=pending.project.wires[0];assert.equal(w.from.port,undefined);assert.equal(w.fromClass.class,'breaker-compatible');assert.equal(w.breakerAmps,40);
 const done=reassignClassOutputs(pending.project,library);assert.ok(Number(done.project.wires[0].from.port.slice(2))<20);
 assert.throws(()=>buildConnections(d,library,[{from:'pdh-1.@low-current',to:'spark-1.power',breakerAmps:20}]),/breaker exceeds/);
 assert.equal(parseConnectionText('[{"from":{"part":"D"},"to":{"part":"A","port":"power"},"breakerAmps":30}]')[0].breakerAmps,30);
});
test('unknown breaker capacities cannot be silently assigned, and pending outputs are not reserved early',()=>{
 const unknown={...simpleLibrary,distro:{name:'Unknown',w:10,h:10,ports:simpleLibrary.distro.ports}};
 assert.throws(()=>buildConnections(simple(),unknown,[{from:'D',to:'A.power',breakerAmps:20}]),/no verified output class/);
 assert.throws(()=>buildConnections(simple(),unknown,[{from:'D.@outputs',to:'A.power',breakerAmps:20}]),/no verified breaker capacity/);
 const first=buildConnections(simple(),simpleLibrary,[{from:'D.@high-current',to:'A.power',breakerAmps:40}]);
 const second=buildConnections(first.project,simpleLibrary,[{from:'D.ch0',to:'B.power',breakerAmps:40}]);assert.equal(second.project.wires[1].from.port,'ch0');
 const done=reassignClassOutputs(second.project,simpleLibrary);assert.equal(done.project.wires[0].from.port,'ch1');assert.equal(done.project.wires[1].from.port,'ch0');
});

test('CANnect RJ45 accepts CANnect cables and rejects raw CAN and Ethernet',()=>{
 const cannect={id:'jack',kind:'can',protocol:'cannect',connector:'RJ45',cable:'CAT5e',conductors:8};
 const raw={id:'can',kind:'can'},network={id:'eth',kind:'ethernet'};
 assert.equal(portsCompatible(cannect,cannect),true);assert.equal(portsCompatible(raw,raw),true);
 for(const other of [raw,network]){assert.equal(portsCompatible(cannect,other),false);assert.equal(portsCompatible(other,cannect),false);}
 const defs={inject:{name:'Inject',ports:[cannect,raw,network]},direct:{name:'Direct',ports:[cannect,raw,network]}};
 const project={boards:[board],parts:[part('I','inject'),part('D','direct')],wires:[]};
 for(const [from,to] of [['I.jack','D.can'],['I.can','D.jack'],['I.jack','D.eth'],['I.eth','D.jack']])assert.throws(()=>buildConnections(project,defs,[{from,to}]),/incompatible/);
 const wire=buildConnections(project,defs,[{from:'I.jack',to:'D.jack',construction:'twisted'}]).project.wires[0];
 assert.equal(wire.construction,'single');assert.deepEqual(wire.cable,{type:'CAT5e',protocol:'cannect',conductors:8,carries:['can','sensor-power']});
});
