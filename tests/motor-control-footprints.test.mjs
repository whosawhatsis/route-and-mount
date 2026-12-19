import test from 'node:test';
import assert from 'node:assert/strict';
import {library,demo} from '../dist/library.js';
import {canCapabilities,canIdIssues,syncCANSettings} from '../dist/can-devices.js';
import {validateProject} from '../dist/geometry.js';
import {renderComponentArt} from '../dist/component-art.js';

const pwmOnly=['catalog-spark','catalog-talon','catalog-victor-sp','catalog-koors40'];
const dualCAN=['sparkmax','sparkflex','catalog-spark-lite','catalog-talon-fxs','catalog-talon-srx','catalog-victor-spx','catalog-thrifty-nova','catalog-falcon-500','catalog-kraken-x44','catalog-kraken-x60'];
const singleCAN=['catalog-venom-integral-controller','catalog-venom-motor','catalog-koors40-can'];

test('all motor controllers have vendor control references and appropriate CAN capabilities',()=>{
 for(const [id,def] of Object.entries(library).filter(([id,d])=>d.category==='Motor control'||id==='catalog-falcon-500'||id==='catalog-venom-motor')){
  assert.match(def.controlSource,/^https:\/\//,id);
  assert.ok(def.controlInterfaces.length,id);
  assert.equal(canCapabilities(def,id).addressable,def.controlInterfaces.includes('can'),id);
  assert.equal(def.ports.some(p=>p.id==='pwm'),def.controlInterfaces.includes('pwm'),id);
  const art=renderComponentArt(def,id);
  for(const p of def.ports){assert.ok(art.includes(`data-art-port="${p.id}"`),`${id}.${p.id}`);assert.ok(p.x>=0&&p.x<=def.w&&p.y>=0&&p.y<=def.h,`${id}.${p.id}: outside footprint`);}
 }
 for(const id of pwmOnly){const d=library[id];assert.equal(d.ports.filter(p=>p.kind==='can').length,0,id);assert.ok(d.retiredPorts.some(p=>p.id==='can'&&p.unresolved));}
 for(const id of dualCAN){const d=library[id],ports=d.ports.filter(p=>p.kind==='can');assert.deepEqual(ports.map(p=>p.id),['can','can-out'],id);assert.notDeepEqual([ports[0].x,ports[0].y],[ports[1].x,ports[1].y],id);assert.ok(ports.every(p=>p.connector||p.pigtail),id);}
 for(const id of singleCAN)assert.equal(library[id].ports.filter(p=>p.kind==='can').length,1,id);
 assert.equal(library['catalog-thrifty-nova'].ports.some(p=>p.id==='pwm'),false);
});

test('PWM-only imports remove stale IDs and retain impossible old CAN wires for repair',()=>{
 const project=demo(),board=project.boards[0];
 const device={id:'old-pwm',type:'catalog-spark',board:board.id,x:10,y:10,angle:0,name:'Original Spark',canId:5,canBus:'old'};
 project.parts.push(device);
 const host=project.parts.find(p=>p.type==='systemcore');
 project.wires.push({id:'old-can',name:'old incorrect CAN',kind:'can',awg:'22',slack:50,points:[],breaks:[],from:{part:host.id,port:'can2'},to:{part:device.id,port:'can'}});
 const restored=validateProject(project,library);
 const part=restored.parts.find(p=>p.id===device.id);
 assert.equal(part.canId,undefined);assert.equal(part.canBus,undefined);
 assert.ok(part.legacyPortIds.includes('can'));
 assert.ok(restored.wires.some(w=>w.id==='old-can'));
 assert.ok(!canIdIssues(restored,library).some(i=>i.partIds?.includes(device.id)));
});

test('a dual-mode motor requires CAN ID for CAN control but not when wired for PWM',()=>{
 const parts=[{id:'ctrl',name:'Controller',type:'sparkmax'},{id:'src',type:'systemcore',name:'Core'}];
 const wire=(kind,port)=>({kind,from:{part:'src',port:kind==='can'?'can0':'io'},to:{part:'ctrl',port}});
 const project={parts,wires:[]};
 assert.ok(canIdIssues(project,library).some(i=>i.code==='missing-can-id'));
 project.wires=[wire('signal','pwm')];syncCANSettings(project,library);
 assert.ok(!canIdIssues(project,library).some(i=>i.code==='missing-can-id'));
 project.wires.push(wire('can','can'));
 assert.ok(canIdIssues(project,library).some(i=>i.code==='motor-control-conflict'));
});
