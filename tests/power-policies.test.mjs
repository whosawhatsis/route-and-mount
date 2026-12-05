import test from 'node:test';
import assert from 'node:assert/strict';
import {prepopulatePower} from '../dist/power-policies.js';
import {library,demo} from '../dist/library.js';
import {validateProject} from '../dist/geometry.js';
test('required power feeds are pending, sourced, season-specific and idempotent',()=>{
 const p=demo();p.wires=[];prepopulatePower(p,library);assert.equal(p.wires.length,2);
 for(const w of p.wires){assert.equal(w.from.port,undefined);assert.equal(w.breakerAmps,10);assert.equal(w.policy.status,'pending');}
 assert.equal(p.wires.find(w=>w.to.part==='core-1').to.port,'bridge');
 prepopulatePower(p,library);assert.equal(p.wires.length,2);validateProject(p,library);
});
test('published radio rule is distinguished from Systemcore planning',()=>{
 const p=demo();p.wires=[];p.season=2026;prepopulatePower(p,library);assert.equal(p.wires.length,1);assert.equal(p.wires[0].policy.status,'rule');
});
test('pending imports require a real rated branch and safe policy metadata',()=>{
 const p=demo();p.wires=[];prepopulatePower(p,library);
 const invalid=structuredClone(p);invalid.wires[0].fromClass.class='made-up';assert.throws(()=>validateProject(invalid,library));
 const script=structuredClone(p);script.wires[0].policy.source='javascript:alert(1)';assert.throws(()=>validateProject(script,library));
});
