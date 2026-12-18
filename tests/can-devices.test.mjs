import test from 'node:test';import assert from 'node:assert/strict';import {canCapabilities,validateCANSettings,canIdIssues,canNetworks,syncCANSettings,canBadgePositions} from '../dist/can-devices.js';
const device=(name,maker='REV')=>({name,maker,ports:[{id:'can',kind:'can'}]});
const library={sparkmax:device('SPARK MAX'),sparkflex:device('SPARK Flex'),talonfx:device('Talon FX','CTRE'),cancoder:device('CANcoder','CTRE'),pdh:device('Power Distribution Hub'),core:device('Systemcore'),cannect:device('SWYFT CANnect Direct V2'),pdp2:device('Power Distribution Panel2.0')};
test('known device families expose IDs while hosts and passive CAN wiring do not',()=>{for(const type of ['sparkmax','sparkflex','talonfx','cancoder','pdh'])assert.equal(canCapabilities(library[type],type).addressable,true);for(const type of ['core','cannect','pdp2'])assert.equal(canCapabilities(library[type],type).addressable,false);assert.equal(canCapabilities({name:'Connector bank',ports:[{kind:'can'}]}).addressable,false);assert.equal(canCapabilities(device('CANivore')).addressable,false);assert.equal(canCapabilities({name:'SPARK MAX',ports:[]}).addressable,false);});
test('unknown CAN devices remain editable with unverified capability warning',()=>{const c=canCapabilities(device('Future CAN Sensor','New vendor'),'new-sensor');assert.equal(c.addressable,true);assert.equal(c.limitVerified,false);assert.match(c.reason,/verify/);assert.match(c.addressNamespace,/unverified:/);});
test('CAN validation rejects invalid IDs and malformed bus names without mutation',()=>{for(const canId of [-1,63,1.5,'2',null,NaN])assert.throws(()=>validateCANSettings({type:'sparkmax',canId},library),/integer/);for(const canBus of ['', '  ',42,'x'.repeat(81),'bad\nname'])assert.throws(()=>validateCANSettings({type:'sparkmax',canBus},library),/bus/);assert.throws(()=>validateCANSettings({type:'core',canId:1},library),/configurable/);const p={type:'sparkmax',canId:62,canBus:'drivetrain'};assert.equal(validateCANSettings(p,library),p);assert.deepEqual(p,{type:'sparkmax',canId:62,canBus:'drivetrain'});});
test('missing IDs are errors and disconnected devices do not collide on stale bus names',()=>{
 const parts=[{id:'a',type:'sparkmax',canId:2},{id:'b',type:'sparkflex',canId:2},{id:'c',type:'sparkmax',canId:2,canBus:'other'},{id:'d',type:'cancoder',canId:2},{id:'e',type:'pdh',canId:2},{id:'f',type:'sparkmax'}];
 const issues=canIdIssues({parts},library);
 assert.equal(issues.length,1);assert.equal(issues[0].code,'missing-can-id');assert.deepEqual(issues[0].partIds,['f']);
});
test('invalid imported CAN settings become issues rather than hiding diagnostics',()=>{const x=canIdIssues({parts:[{id:'bad',type:'sparkmax',canId:100}]},library);assert.equal(x[0].severity,'error');assert.equal(x[0].code,'invalid-can-settings');});

test('wired CAN networks inherit the host connector through daisy chains and isolate host ports',()=>{
 const defs={...library,core:{name:'SystemCore',ports:[0,1].map(i=>({id:'can'+i,kind:'can',label:'CAN '+i}))},
  canivore:device('CANivore','CTRE')};
 const parts=[{id:'core',type:'core',name:'Robot core'},{id:'ivore',type:'canivore',name:'Drive CANivore'},
  ...['a','b','c','d'].map((id,i)=>({id,type:'sparkmax',canId:4,canBus:'old name '+i})),
  {id:'pass',type:'cannect'}];
 const connect=([a,portA],[b,portB],extra)=>({kind:'can',from:{part:a,port:portA},to:{part:b,port:portB},...extra});
 const wires=[connect(['core','can0'],['a','can']),connect(['a','can'],['pass','can-in']),
  connect(['pass','can-out'],['b','can'],{cable:{protocol:'cannect'}}),
  connect(['core','can1'],['c','can']),connect(['ivore','can'],['d','can'])];
 const project={parts,wires};
 const {networks}=canNetworks(project,defs);
 assert.equal(networks.get('a').label,'Robot core · CAN 0');
 assert.equal(networks.get('a'),networks.get('b'));
 assert.equal(networks.get('c').label,'Robot core · CAN 1');
 assert.equal(networks.get('d').label,'Drive CANivore');
 assert.deepEqual(canIdIssues(project,defs).map(i=>i.partIds),[['a','b']]);

 wires[0].from={part:'ivore',port:'can'};
 assert.equal(canNetworks(project,defs).networks.get('b').label,'Drive CANivore');
 wires.shift();
 assert.equal(canNetworks(project,defs).networks.get('b').label,'Unassigned CAN bus');
 wires.push(connect(['core','can1'],['ivore','can']));
 assert.equal(canNetworks(project,defs).networks.get('d').label,'Multiple CAN host ports');
 assert.equal(canIdIssues(project,defs)[0].code,'multiple-can-hosts');
});


test('CAN defaults, fixed IDs, and wired bus names override stale imported values',()=>{
 const defs={...library,pcm:device('Pneumatics Control Module','CTRE'),ph:device('Pneumatic Hub'),fixed:{...device('Fixed sensor'),fixedCanId:5}};
 const project={parts:[{id:'core',type:'core',name:'Core'},{id:'pdh',type:'pdh',canBus:'old'},{id:'pcm',type:'pcm'},{id:'ph',type:'ph',canId:12},{id:'fixed',type:'fixed',canId:42,canBus:'old'}],
 wires:[{kind:'can',from:{part:'core',port:'can'},to:{part:'pdh',port:'can'}},{kind:'can',from:{part:'pdh',port:'can'},to:{part:'fixed',port:'can'}}]};
 syncCANSettings(project,defs);
 assert.deepEqual(project.parts.map(p=>p.canId),[undefined,1,0,12,5]);
 assert.equal(project.parts[1].canBus,'Core · can');assert.equal(project.parts[4].canBus,'Core · can');
 project.wires=[];syncCANSettings(project,defs);assert.equal(project.parts[4].canBus,undefined);
 assert.throws(()=>validateCANSettings({type:'fixed',canId:6},defs),/fixed CAN ID/);
});

test('CAN badges avoid components and one another even on dense layouts',()=>{
 const parts=Array.from({length:12},(_,i)=>({id:String(i),box:{minX:i*12,maxX:i*12+10,minY:0,maxY:20}}));
 const badges=canBadgePositions(parts,parts.map(p=>p.box));
 const boxes=[...badges.values()].map(({x,y,w,h})=>({minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2}));
 const overlap=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minY<b.maxY&&a.maxY>b.minY;
 for(const [i,a] of boxes.entries()){assert.ok(parts.every(p=>!overlap(a,p.box)));assert.ok(boxes.slice(i+1).every(b=>!overlap(a,b)));}
});
