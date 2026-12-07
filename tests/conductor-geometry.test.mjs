import test from 'node:test';
import assert from 'node:assert/strict';
import {conductorTrace} from '../dist/conductor-geometry.js';
import {roundedRoute} from '../dist/routing.js';
test('measured contacts retain perpendicular straight leads before fanning into conductor lanes',()=>{
 const center=roundedRoute([[0,0],[50,0],[50,100],[100,100]],15).samples;
 const r=conductorTrace(center,2,{fromPin:[0,-3],toPin:[100,104],fromDirection:[1,0],toDirection:[-1,0]});
 assert.deepEqual(r[0],[0,-3]);assert.deepEqual(r.at(-1),[100,104]);
 assert.ok(r[1][0]>0&&r[1][0]<5);assert.equal(r[1][1],-3);assert.ok(r.at(-2)[0]<100);assert.equal(r.at(-2)[1],104);
 assert.ok(r.every(p=>p.every(Number.isFinite)));
});
