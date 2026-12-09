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
  {from:{part:part.id,port:'can'},to:{part:'other',port:'can'},points}
 ]};
 const ports=replacementPorts(project,part,library[x44],library[x60]);
 assert.ok(ports);
 const result=replacePart(project,part,x60,library[x60],library[x44],ports);
 assert.deepEqual(result.parts[0],{...part,type:x60});
 assert.deepEqual(result.wires,project.wires);
 assert.equal(replacementPorts(project,part,library[x44],{ports:[{id:'out',kind:'power',role:'output'},{id:'can',kind:'can'}]}),null);
});
