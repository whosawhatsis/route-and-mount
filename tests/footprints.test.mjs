import test from 'node:test';
import assert from 'node:assert/strict';
import {vendorFootprints} from '../dist/vendor-footprints.js';
test('Systemcore production CAD footprint preserves envelope and mounting grid',()=>{
 const f=vendorFootprints.systemcore;assert.equal(f.w,135.5);assert.equal(f.h,71.5);
 assert.equal(f.holes[1].x-f.holes[0].x,128);assert.equal(f.holes[2].y-f.holes[0].y,64);
 assert.equal(f.ports.filter(p=>/^can\d$/.test(p.id)).length,5);assert.ok(f.cadSource.endsWith('SYSTEMCORE_SIMPLIFIED_STEP.step'));
});
test('Talon FXS uses full mounting flange, terminal axes, and three motor phases',()=>{
 const f=vendorFootprints['catalog-talon-fxs'];assert.equal(f.w,114.3);assert.equal(f.holes.length,2);assert.ok(Math.abs(f.holes[1].x-f.holes[0].x-101.6)<1e-8);
 const power=f.ports.find(p=>p.id==='power'),can=f.ports.find(p=>p.id==='can'),motor=f.ports.find(p=>p.id==='motor');
 assert.notEqual(power.x,can.x);assert.equal(motor.pins.length,3);assert.equal(motor.conductors,3);assert.equal(power.pins[0].polarity,'positive');assert.equal(can.pins[0].polarity,'high');
});
test('every emitted vendor anchor is finite and within the declared envelope',()=>{
 for(const f of Object.values(vendorFootprints))for(const p of f.ports){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(p.x>=0&&p.x<=f.w);assert.ok(p.y>=0&&p.y<=f.h);assert.equal(Math.hypot(p.dx,p.dy),1);}
});
