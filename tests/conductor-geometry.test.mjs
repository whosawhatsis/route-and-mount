import test from 'node:test';
import assert from 'node:assert/strict';
import {conductorTrace,fanThroughInlineBank} from '../dist/conductor-geometry.js';
import {roundedRoute} from '../dist/routing.js';
test('measured contacts retain perpendicular straight leads before fanning into conductor lanes',()=>{
 const center=roundedRoute([[0,0],[50,0],[50,100],[100,100]],15).samples;
 const r=conductorTrace(center,2,{fromPin:[0,-3],toPin:[100,104],fromDirection:[1,0],toDirection:[-1,0]});
 assert.deepEqual(r[0],[0,-3]);assert.deepEqual(r.at(-1),[100,104]);
 assert.ok(r[1][0]>0&&r[1][0]<5);assert.equal(r[1][1],-3);assert.ok(r.at(-2)[0]<100);assert.equal(r.at(-2)[1],104);
 assert.ok(r.every(p=>p.every(Number.isFinite)));
});

test('Powerpole fan-out stays axial inside the housing and leaves nearby legs alone',()=>{
 const trace=[[-70,2],[70,2],[70,10],[-70,10]];
 const result=fanThroughInlineBank(trace,{center:[0,0],normal:[1,0],tangent:[0,1],depth:20,contacts:[[20,-3]]},0);
 assert.ok(result.some(([x,y])=>x===-20&&y===-3));
 assert.ok(result.some(([x,y])=>x===20&&y===-3));
 assert.ok(result.filter(([x])=>x>=-20&&x<=20).every(([,y])=>y===-3));
 assert.deepEqual(result.slice(-2),trace.slice(-2));
});
