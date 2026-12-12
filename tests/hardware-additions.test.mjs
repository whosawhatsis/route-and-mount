import test from 'node:test';import assert from 'node:assert/strict';import {hardwareAdditions as h} from '../dist/hardware-additions.js';
test('Pigeon2 contains the documented three lead pairs',()=>{assert.equal(h.pigeon.ports.length,3);assert.equal(h.pigeon.ports.filter(p=>p.kind==='can').length,2);assert.equal(h.pigeon.w,44.958);assert.equal(h.pigeon.verifiedPorts,false);});
test('CANdle contains ten physical conductors without inventing duplicate grounds',()=>{const d=h['ctre-candle'];assert.equal(d.ports.reduce((s,p)=>s+p.conductors,0),10);assert.equal(d.ports.filter(p=>p.kind==='can').length,2);assert.equal(d.ports.filter(p=>p.role==='return').length,1);assert.equal(d.ports.find(p=>p.id==='5vout').voltage,5);assert.equal(d.verifiedPorts,false);});
test('breaker models preserve independent vendor geometry and verified role limits',()=>{const a=h['catalog-120a-main-breaker-153120'],b=h['catalog-120a-main-breaker-253120'];assert.equal(a.w,74);assert.equal(b.w,86);assert.equal(a.ports[0].role,'input');assert.equal(a.ports[1].role,'output');assert.equal(a.ports[0].label,'BAT · battery / line');assert.ok(b.ports.every(p=>p.role==='unverified'));assert.ok(Math.abs(h.breaker.w-73.70281142)<.00001);assert.equal(h.breaker.verifiedEnvelope,true);assert.equal(h.breaker.verifiedPorts,false);assert.ok(h.breaker.ports.every(p=>p.role==='unverified')); });
test('all new measured/schematic anchors remain within stated device envelopes',()=>{for(const [id,d]of Object.entries(h)){if(!d.ports)continue;assert.equal(new Set(d.ports.map(p=>p.id)).size,d.ports.length,id);for(const p of d.ports){assert.ok(p.x>=0&&p.x<=d.w);assert.ok(p.y>=0&&p.y<=d.h);}}});


test('each RSL model has a distinct vendor-sized beacon and one paired input',()=>{
 for(const [type,w,height] of [['catalog-robot-signal-light-855pb-b12me522',45,72],['catalog-robot-signal-light-am-3583',57,82]]){
  const d=h[type];
  assert.deepEqual([d.w,d.h],[w,height]);
  assert.ok(d.outline.length>4);
  assert.deepEqual(d.ports.map(p=>[p.id,p.marking,p.role,p.conductors]),[['signal','RSL','input',2]]);
  if(type.endsWith('b12me522')){
   assert.deepEqual(d.ports[0].pins.map(p=>p.label),['Lb','N']);
   assert.deepEqual([d.fixedJumper[0],d.fixedJumper.at(-1)],[[.41,.93],[.59,.93]]);
  }else assert.equal(d.fixedJumper,undefined);
  assert.ok(d.retiredPorts.some(p=>p.id==='power'));
 }
});

test('153120 stud corners and mounting bores are distinct in the top view',async()=>{
 const type='catalog-120a-main-breaker-153120',part=h[type];
 const [bat,aux]=part.ports;
 const [left,right]=part.holes;
 assert.ok(bat.x<aux.x&&bat.y<aux.y);
 assert.deepEqual([bat.x,bat.y,aux.x,aux.y],[left.x,right.y,right.x,left.y]);
 const {renderComponentArt}=await import('../dist/component-art.js');
 const svg=renderComponentArt(part,type);
 for(const feature of ['trip-button','reset-lever','terminal-cover'])assert.ok(svg.includes('data-art-feature="'+feature+'"'));
 for(const port of part.ports)assert.ok(svg.includes(`data-art-port="${port.id}" transform="translate(${port.x} ${port.y})`));
});

test('SW-005 exposes the CAD jack layout and the paired DC supply',async()=>{
 const {library}=await import('../dist/library.js');
 const {renderComponentArt}=await import('../dist/component-art.js');
 const type='brainboxes-sw-005',part=library[type];
 const ethernet=part.ports.filter(p=>p.kind==='ethernet');
 assert.deepEqual(ethernet.map(p=>[p.id,p.dy]),[
  ['eth1',-1],['eth2',-1],['eth3',1],['eth4',1],['eth5',1]
 ]);
 assert.deepEqual(part.connectionClasses[0].ports,ethernet.map(p=>p.id));
 const power=part.ports.find(p=>p.kind==='power');
 assert.deepEqual(part.electrical,{voltageMin:5,voltageMax:30});
 assert.equal(power.conductors,2);
 assert.deepEqual(power.pins.map(p=>p.label),['+V','−V']);
 assert.equal(part.holes.length,4);
 const svg=renderComponentArt(part,type);
 for(const port of part.ports)assert.ok(svg.includes(`data-art-port="${port.id}"`));
});
