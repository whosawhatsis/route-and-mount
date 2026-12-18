import test from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../dist/library.js';
import {replacementPorts,replacePart} from '../dist/replace-part.js';

test('Kraken models swap in place with connected power and CAN, preserving route data',()=>{
 const x44='catalog-kraken-x44',x60='catalog-kraken-x60';
 const part={id:'kraken',type:x44,name:'Drive',x:30,y:40,angle:90,canId:4};
 const points=[{type:'waypoint',x:10,y:20}];
 const project={parts:[part],wires:[
  {from:{part:'distribution',port:'ch0'},to:{part:part.id,port:'power'},breakerAmps:40,points},
  {from:{part:part.id,port:'can'},to:{part:'other',port:'can'},points},
  {from:{part:part.id,port:'can-out'},to:{part:'next',port:'can'},points}
 ]};
 const ports=replacementPorts(project,part,library[x44],library[x60]);
 assert.ok(ports);
 const result=replacePart(project,part,x60,library[x60],library[x44],ports);
 assert.deepEqual(result.parts[0],{...part,type:x60});
 assert.deepEqual(result.wires,project.wires);
 assert.equal(replacementPorts(project,part,library[x44],{ports:[{id:'out',kind:'power',role:'output'},{id:'can',kind:'can'}]}),null);
});

test('replacing an auto-named device updates generated connection names and preserves custom names',()=>{
 const x44='catalog-kraken-x44',x60='catalog-kraken-x60',part={id:'kraken',type:x44,name:library[x44].name};
 const pdh={id:'pdh',type:'pdh',name:'Distribution'};
 const project={parts:[part,pdh],wires:[
  {name:`Distribution to ${part.name}`,from:{part:pdh.id,port:'ch0'},to:{part:part.id,port:'power'}},
  {name:'Left drive CAN',from:{part:part.id,port:'can'},to:{part:pdh.id,port:'can'}}
 ]};
 const ports=replacementPorts(project,part,library[x44],library[x60]);
 const result=replacePart(project,part,x60,library[x60],library[x44],ports);
 assert.deepEqual(result.wires.map(w=>w.name),[`Distribution to ${library[x60].name}`,'Left drive CAN']);
});
