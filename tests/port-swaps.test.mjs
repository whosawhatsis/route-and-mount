import test from 'node:test';
import assert from 'node:assert/strict';
import {equivalentPorts,swapEquivalentPort} from '../dist/port-swaps.js';
import {library} from '../dist/library.js';
import {customParts} from '../dist/custom-parts.js';
const wire=(id,port,to)=>({id,name:id,kind:'power',awg:'12',breakerAmps:40,from:{part:'pd',port},to:{part:to,port:'power'},fromClass:{part:'pd',class:'high-current'},points:[{type:'waypoint',x:100,y:100}],breaks:[0],colors:['#ff0000','#000000'],harness:{trunk:'preserved',slot:'slot-1',fromPoints:[{type:'waypoint',x:33,y:44}],toPoints:[],fromBreaks:[],toBreaks:[]}});
function fixture(){return{parts:[{id:'pd',type:'pdh',name:'PDH'},{id:'one',type:'sparkmax'},{id:'two',type:'sparkmax'}],wires:[wire('a','ch0','one'),wire('b','ch1','two')]};}
test('PDH occupied equivalent output swap trades only endpoints and preserves all route metadata',()=>{
 const p=fixture(),copy=structuredClone(p),r=swapEquivalentPort(p,library,{wireId:'a',end:'from',port:'ch1'});assert.deepEqual(p,copy);assert.equal(r.project.wires[0].from.port,'ch1');assert.equal(r.project.wires[1].from.port,'ch0');assert.equal(r.report.swapped[0].wireId,'b');
 for(let i=0;i<p.wires.length;i++){const a=structuredClone(r.project.wires[i]),b=structuredClone(p.wires[i]);delete a.from.port;delete b.from.port;assert.deepEqual(a,b);}
 assert.ok(equivalentPorts(p,library,'pd','ch0').some(p=>p.id==='ch19'));assert.ok(!equivalentPorts(p,library,'pd','ch0').some(p=>p.id==='ch20'));
});
test('cross-bank, incompatible protocol and required-feed constraints fail atomically',()=>{
 const p=fixture(),copy=structuredClone(p);assert.throws(()=>swapEquivalentPort(p,library,{wireId:'a',end:'from',port:'ch20'}),/equivalent/);p.wires[0].breakerAmps=50;assert.throws(()=>swapEquivalentPort(p,library,{wireId:'a',end:'from',port:'ch2'}),/rating/);p.wires[0]=copy.wires[0];p.wires[0].fromClass.class='switched';assert.throws(()=>swapEquivalentPort(p,library,{wireId:'a',end:'from',port:'ch2'}),/feed class/);assert.equal(p.wires[0].from.port,'ch0');
});
test('custom switch ports are interchangeable but its power input is separate',()=>{
 const lib={...library,...customParts},p={parts:[{id:'s',type:'ethernet-switch',switch:{portCount:8,portEdge:'left'}},{id:'r',type:'radio'}],wires:[{id:'net',kind:'ethernet',from:{part:'s',port:'eth1'},to:{part:'r',port:'eth'},points:[{type:'waypoint',x:40,y:50}],breaks:[]}]};assert.equal(equivalentPorts(p,lib,'s','eth1').length,8);const r=swapEquivalentPort(p,lib,{wireId:'net',end:'from',port:'eth8'});assert.equal(r.project.wires[0].from.port,'eth8');assert.deepEqual(r.project.wires[0].points,p.wires[0].points);assert.throws(()=>swapEquivalentPort(p,lib,{wireId:'net',end:'from',port:'power'}),/equivalent/);
});
test('equivalence groups cannot merge raw CAN, CANnect or opposed power roles',()=>{
 const lib={adapter:{ports:[{id:'raw',kind:'can',equivalenceGroup:'bus'},{id:'cannect',kind:'can',protocol:'cannect',equivalenceGroup:'bus'},{id:'in',kind:'power',role:'input',equivalenceGroup:'supply'},{id:'out',kind:'power',role:'output',equivalenceGroup:'supply'}]}};
 const p={parts:[{id:'a',type:'adapter'}],wires:[]};assert.deepEqual(equivalentPorts(p,lib,'a','raw').map(p=>p.id),['raw']);assert.deepEqual(equivalentPorts(p,lib,'a','in').map(p=>p.id),['in']);
});
