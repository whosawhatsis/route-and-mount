import test from 'node:test';
import assert from 'node:assert/strict';
import {customParts,rawDefinition} from '../dist/custom-parts.js';
import {canCapabilities} from '../dist/can-devices.js';
test('configurable Ethernet switch exposes actual selected port count, edge and separate supply input',()=>{
 for(const edge of ['top','bottom','left','right']){const d=rawDefinition({type:'ethernet-switch',name:'Mechanism LAN',w:180,h:75,switch:{portCount:8,portEdge:edge,voltageLabel:'24 V',powerConnector:'WAGO'}},{}),eth=d.ports.filter(p=>p.kind==='ethernet'),power=d.ports.find(p=>p.id==='power');assert.equal(eth.length,8);assert.equal(d.ports.length,9);assert.deepEqual(eth.map(p=>p.id),Array.from({length:8},(_,i)=>'eth'+(i+1)));assert.ok(eth.every(p=>p.equivalenceGroup==='lan'&&p.connector==='RJ45'&&p.role==='bidirectional'));assert.ok(eth.every(p=>edge==='top'?p.y===0:edge==='bottom'?p.y===75:edge==='left'?p.x===0:p.x===180));assert.equal(power.role,'input');assert.equal(power.conductors,2);assert.ok(power.label.includes('24 V'));assert.equal(canCapabilities(d,'ethernet-switch').addressable,false);assert.equal(d.verifiedPorts,false);assert.equal(d.connectionClasses[0].kind,'ethernet');}
 assert.equal(customParts['ethernet-switch'].switch.portCount,5);
});
test('switch configuration validates dimensions, count, edge and text without altering other definitions',()=>{
 for(const part of [{switch:{portCount:1}},{switch:{portCount:33}},{switch:{portEdge:'middle'}},{w:0},{h:5001},{switch:{voltageLabel:''}},{switch:null}])assert.throws(()=>rawDefinition({type:'ethernet-switch',...part},{}));const d={name:'Untouched'};assert.equal(rawDefinition({type:'existing'},{existing:d}),d);
});
