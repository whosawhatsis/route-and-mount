import test from 'node:test';import assert from 'node:assert/strict';import {moveWireEnd,terminationError} from '../dist/endpoint-editing.js';
const lib={d:{w:100,h:30,ports:[{id:'a',kind:'power'},{id:'b',kind:'power'},{id:'c',kind:'power'}],connectionClasses:[{id:'outputs',kind:'power',ports:['a','b','c'],maxCurrent:40}]},m:{w:10,h:10,ports:[{id:'p',kind:'power'}]}};
const p={parts:[{id:'d',type:'d'},{id:'m',type:'m'},{id:'n',type:'m'}],wires:[{id:'x',kind:'power',from:{part:'d',port:'a'},to:{part:'m',port:'p'},breakerAmps:40,awg:'12',points:[{x:1,y:2}]},{id:'y',kind:'power',from:{part:'d',port:'b'},to:{part:'n',port:'p'},breakerAmps:20,awg:'18',points:[]}]};
test('occupied connector exchange preserves circuit fuses, gauges and corners and picks up displaced end',()=>{const copy=structuredClone(p),r=moveWireEnd(p,lib,{wireId:'x',end:'from',target:{part:'d',port:'b'}});assert.deepEqual(p,copy);assert.equal(r.project.wires[0].from.port,'b');assert.equal(r.project.wires[1].from.port,'a');assert.equal(r.project.wires[0].breakerAmps,40);assert.equal(r.project.wires[1].breakerAmps,20);assert.deepEqual(r.project.wires[0].points,p.wires[0].points);assert.deepEqual(r.pickedUp,{wire:'y',end:'from'});});
test('invalid termination and lower rated outputs reject without mutation',()=>{assert.ok(terminationError(p,lib,p.wires[0],'to',{part:'d',port:'c'}));const bad=structuredClone(lib);bad.d.connectionClasses[0].maxCurrent=15;assert.throws(()=>moveWireEnd(p,bad,{wireId:'x',end:'from',target:{part:'d',port:'c'}}),/rating/);});

test('swapping ports on the same edge slides only the connector lead elbow',()=>{
 const project=structuredClone(p),parts=structuredClone(lib);
 project.boards=[{id:'board',x:0,y:0}];
 project.parts.forEach(part=>Object.assign(part,{board:'board',x:0,y:0,angle:0}));
 Object.assign(parts.d.ports[0],{x:100,y:7});
 Object.assign(parts.d.ports[1],{x:100,y:20});
 project.wires[0].points=[{type:'waypoint',x:150,y:7},{type:'waypoint',x:150,y:80},{type:'waypoint',x:190,y:80}];
 project.wires[1].points=[{type:'waypoint',x:160,y:20},{type:'waypoint',x:160,y:90}];
 const {project:result}=moveWireEnd(project,parts,{wireId:'x',end:'from',target:{part:'d',port:'b'}});
 assert.deepEqual(result.wires[0].points,[{type:'waypoint',x:150,y:20},...project.wires[0].points.slice(1)]);
 assert.deepEqual(result.wires[1].points,[{type:'waypoint',x:160,y:7},project.wires[1].points[1]]);
});

test('placement accepts protected-feed outputs that also belong to a primary output class',()=>{
 const project=structuredClone(p),parts=structuredClone(lib),wire=project.wires[0];
 parts.d.connectionClasses.push({id:'protected-unswitched',kind:'power',ports:['a','b'],maxCurrent:10});
 wire.fromClass={part:'d',class:'protected-unswitched'};
 wire.policy={id:'required-feed'};
 wire.breakerAmps=10;
 assert.equal(terminationError(project,parts,wire,'from',{part:'d',port:'b'}),null);
 assert.match(terminationError(project,parts,wire,'from',{part:'d',port:'c'}),/class/);
});
