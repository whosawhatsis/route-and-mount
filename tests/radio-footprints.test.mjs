import test from 'node:test';
import assert from 'node:assert/strict';
import {radioFootprints} from '../dist/radio-footprints.js';
import {renderComponentArt,distributionProtectionArt} from '../dist/component-art.js';
test('VH109 variants have four independent RJ45 anchors and one paired DC input',()=>{
 for(const d of Object.values(radioFootprints)){
  assert.equal(d.ports.filter(p=>p.kind==='ethernet').length,4);
  assert.equal(d.ports.length,5);
  assert.equal(new Set(d.ports.map(p=>p.id)).size,5);
  assert.equal(d.ports.find(p=>p.id==='power').pins.length,2);
  for(const p of d.ports){assert.ok(p.x>=0&&p.x<=d.w+.0001);assert.ok(p.y>=0&&p.y<=d.h);assert.equal(Math.abs(p.dx)+Math.abs(p.dy),1);}
 }
});
test('radio aspect ratios and end port placement follow separate vendor CAD models',()=>{
 const a=radioFootprints.radio,b=radioFootprints['catalog-vh-109-radio-v2'];
 assert.equal(a.w,117.2);assert.equal(b.w,121.4);assert.equal(b.h,52);
 assert.ok(a.w/a.h>2);assert.ok(b.w/b.h>2);
 for(const d of [a,b]){assert.equal(d.ports.filter(p=>p.kind==='ethernet'&&p.x===0).length,2);assert.equal(d.ports.filter(p=>p.kind==='ethernet'&&p.dx===1).length,2);}
 assert.equal(a.ports.find(p=>p.id==='eth').y,25.99476281739);
 assert.equal(b.ports.find(p=>p.id==='eth').y,24.25);
});
test('vector art follows only actual footprint connectors and contains no external assets',()=>{
 const d=radioFootprints.radio,svg=renderComponentArt(d,'radio');
 assert.equal((svg.match(/data-art-port=/g)||[]).length,5);
 assert.ok(!/image|https?:|href=/.test(svg));
 assert.equal(renderComponentArt({w:20,h:20,ports:[]},'unknown'),'');
});
import {portCorrections} from '../dist/radio-footprints.js';
test('SystemCore exposes six separate SmartIO sockets and two I2C sockets',()=>{
 const p=portCorrections.systemcore.ports;
 assert.equal(p.filter(p=>p.id.startsWith('io')).length,6);
 assert.equal(p.filter(p=>p.id.startsWith('i2c')).length,2);
 assert.equal(new Set(p.map(p=>p.x.toFixed(4))).size,8);
 assert.ok(p.every(p=>p.entryZ===1));
 assert.deepEqual(portCorrections.systemcore.retire,['io','i2c']);
 assert.ok(p[1].x>p[0].x);assert.ok(Math.abs(p[1].x-p[0].x-7.17)<.01);
});
test('older PDP has separate CAN pairs and three auxiliary power pairs at actual 5mm terminal pitch',()=>{
 const d=portCorrections['catalog-power-distribution-panel'];
 assert.equal(d.ports.filter(p=>p.kind==='can').length,2);
 assert.equal(d.ports.filter(p=>p.kind==='power').length,3);
 for(const p of d.ports)assert.equal(p.pins.length,2);
 const power=d.ports.filter(p=>p.kind==='power');
 assert.ok(Math.abs(power[0].pins[0].y-power[0].pins[1].y-5)<1e-8);
 assert.ok(Math.abs(power[0].y-power[1].y-10)<1e-8);
 assert.equal(power[0].sharedFuse,power[1].sharedFuse);
 assert.equal(power[2].maxCurrent,10);
 assert.ok(d.ports.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});

test('hardware-specific art aligns protection and jacks with the footprint', async()=>{
 const {library}=await import('../dist/library.js');
 const pdh=renderComponentArt(library.pdh,'pdh');
 assert.equal((pdh.match(/data-protection-slot="breaker"/g)||[]).length,20);
 assert.equal((pdh.match(/data-protection-slot="fuse"/g)||[]).length,4);
 assert.match(pdh,/data-art-port="ch10" transform="translate\(19\.375 112\.7252\) rotate\(180\)"/);
 assert.match(pdh,/data-art-port="ch9"[^>]*rotate\(0\)/);
 assert.match(pdh,/data-art-feature="voltage-display".*<text x="192.5"[^>]*>8\.8\.8<\/text>/);
 assert.doesNotMatch(pdh,/<text[^>]*transform="rotate/);
 assert.match(pdh,/>BATTERY VOLTAGE<\/text>/);
 assert.match(pdh,/>REV<\/text>/);
 const port=library.pdh.ports.find(p=>p.id==='ch20');
 const fuse=distributionProtectionArt(port,90,{label:'10 A',color:'#df4437'},10,'Branch');
 assert.match(fuse,/transform="rotate\(-90\)"[\s\S]*>10A<\/text>/);
 for(const type of ['limelight4','limelight3','limelight3g','limelight3a','swyft-cannect-inject-v2','swyft-cannect-direct-v2']){
  const svg=renderComponentArt(library[type],type);
  assert.equal((svg.match(/data-art-port=/g)||[]).length,library[type].ports.length);
  assert.equal(svg.includes('heatsink-fins'),type==='limelight4');
  assert.doesNotMatch(svg,/<image|https?:/);
 }
});

test('every catalog device has artwork available to the gallery',async()=>{
 const {library}=await import('../dist/library.js');
 for(const [type,part] of Object.entries(library)){
  const svg=renderComponentArt(part,type);
  assert.match(svg,/class="component-art"/,type);
  assert.doesNotMatch(svg,/NaN|Infinity|<image/,type);
 }
});


test('motor artwork uses a circular wire-end view',async()=>{
 const {library}=await import('../dist/library.js');
 for(const id of ['catalog-cim','catalog-falcon-500','catalog-kraken-x60','catalog-talon-fx-integral-controller-']){
  const svg=renderComponentArt(library[id],id);
  assert.match(svg,/data-art-model="motor-rear"/);
  assert.match(svg,/<circle cx=/);
  assert.equal((svg.match(/data-art-port=/g)||[]).length,library[id].ports.length);
 }
});


test('Kraken rear cap has Talon FX branding, a flat terminal extension and all route anchors',async()=>{
 const {library}=await import('../dist/library.js');
 for(const model of ['44','60']){
  const id='catalog-kraken-x'+model,svg=renderComponentArt(library[id],id);
  assert.match(svg,/data-art-feature="kraken-terminal-flat"/);
  assert.doesNotMatch(svg,/<text[^>]*transform="rotate/);
  assert.match(svg,/TALON<\/tspan><tspan[^>]*> FX/);
  assert.ok(svg.includes('KRAKEN X'+model));
  for(const port of library[id].ports)assert.ok(svg.includes(`data-art-port="${port.id}" transform="translate(${port.x} ${port.y})`));
 }
});

test('Kraken routing starts at the rear terminal pair center and exits toward the flat',async()=>{
 const {library}=await import('../dist/library.js');
 const {endpoint}=await import('../dist/orthogonal.js');
 for(const model of [44,60]){
  const type='catalog-kraken-x'+model,def=library[type];
  const project={boards:[{id:'board',x:10,y:20}],parts:[{id:'motor',type,board:'board',x:5,y:6,angle:0}]};
  const can=def.ports.filter(p=>p.kind==='can');
  assert.deepEqual(can.map(p=>p.id),['can','can-out']);
  assert.notEqual(can[0].x,can[1].x);
  assert.deepEqual(can[1].pins,can[0].pins);
  assert.equal(can[1].sharedTerminal,'can');
  for(const p of def.ports){
   const pose=endpoint(project,library,{part:'motor',port:p.id});
   assert.ok(Math.abs(pose.position[0]-(p.x+15))<1e-9);
   assert.ok(Math.abs(pose.position[1]-(p.y+26))<1e-9);
   assert.deepEqual(pose.direction,[0,1]);
   assert.ok(p.y<def.h);
   const terminal=p.sharedTerminal?def.ports.find(t=>t.id===p.sharedTerminal):p;
   assert.ok(Math.abs((p.pins[0].x+p.pins[1].x)/2-terminal.x)<1e-9);
   assert.ok(p.pins.every(pin=>pin.y===p.y));
  }
 }
});


test('Kraken X44 and X60 can be daisy chained on one SystemCore CAN bus',async()=>{
 const {library}=await import('../dist/library.js');
 const {canNetworks}=await import('../dist/can-devices.js');
 const {portsCompatible}=await import('../dist/connections.js');
 const parts=[
  {id:'core',type:'systemcore',name:'Core'},
  {id:'drive',type:'catalog-kraken-x60'},
  {id:'steer',type:'catalog-kraken-x44'}
 ];
 const wires=[
  {kind:'can',from:{part:'core',port:'can0'},to:{part:'drive',port:'can'}},
  {kind:'can',from:{part:'drive',port:'can-out'},to:{part:'steer',port:'can'}}
 ];
 for(const wire of wires){
  const port=end=>library[parts.find(p=>p.id===end.part).type].ports.find(p=>p.id===end.port);
  assert.ok(portsCompatible(port(wire.from),port(wire.to)));
 }
 const {networks}=canNetworks({parts,wires},library);
 assert.equal(networks.get('drive'),networks.get('steer'));
 assert.equal(networks.get('drive').label,'Core · CAN 0');
});
