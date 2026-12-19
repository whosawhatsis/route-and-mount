import test from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../dist/library.js';
import {connectionClasses} from '../dist/connections.js';
import {protectionType} from '../dist/fuse-rules.js';
import {canCapabilities} from '../dist/can-devices.js';

const ids=['pdh','catalog-power-distribution-panel','catalog-power-distribution-panel-2-0','catalog-andymark-power-distribution-ampd-','catalog-thrifty-powerhub','rev-mini-power-module'];
test('power distribution devices expose actual branch counts, unique locations and connector families',()=>{
 for(const [i,id] of ids.entries()){
  const d=library[id],ports=d.ports.filter(p=>/^ch\d+$/.test(p.id));
  assert.equal(ports.length,[24,16,24,24,24,6][i],id);
  assert.equal(new Set(ports.map(p=>p.id)).size,ports.length);
  assert.equal(new Set(ports.map(p=>p.x+','+p.y)).size,ports.length);
  for(const p of ports){
   assert.equal(p.role,'output');
   assert.equal(p.conductors,2);
   assert.ok(p.connector&&p.protection);
   assert.ok(p.x>=0&&p.x<=d.w&&p.y>=0&&p.y<=d.h,id+' '+p.id);
  }
 }
});
test('legacy PDP breaker banks and auxiliary fuse groups match the user guide',()=>{
 const d=library[ids[1]],classes=connectionClasses(d);
 assert.deepEqual(classes.find(c=>c.id==='high-current').ports,['ch0','ch1','ch2','ch3','ch12','ch13','ch14','ch15']);
 assert.deepEqual(classes.find(c=>c.id==='medium-current').ports,['ch4','ch5','ch6','ch7','ch8','ch9','ch10','ch11']);
 assert.equal(d.ports.find(p=>p.id==='aux-vrm').sharedProtectionGroup,d.ports.find(p=>p.id==='aux-pcm').sharedProtectionGroup);
 assert.equal(protectionType(ids[1],'aux-controller'),'fuse');
});
test('only telemetered distribution devices have CAN addressing and service ports',()=>{
 for(const [i,id] of ids.entries()){
  const d=library[id];
  assert.equal(canCapabilities(d,id).addressable,[true,true,false,false,true,false][i],id);
  assert.equal(d.ports.filter(p=>p.kind==='can').length,[2,2,0,0,1,0][i],id);
  assert.equal(d.ports.some(p=>p.connector==='USB-C'),[true,false,false,false,true,false][i],id);
 }
 assert.equal(protectionType('pdh','ch23'),'fuse');
 for(const id of ids.slice(2,5))assert.equal(protectionType(id,'ch23'),'breaker');
 assert.equal(protectionType(ids[5],'ch5'),'fuse');
});
