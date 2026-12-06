import test from 'node:test';
import assert from 'node:assert/strict';
import {bundleRadiusOverrides} from '../dist/bundle-radius.js';
const route=(wireId,points,width=3,radius=12,side='front')=>({wireId,points,width,radius,side});
test('power and CAN sharing an L receive one radius that protects the outer reserved lanes',()=>{
 const p=[route('power',[[0,0],[100,0],[100,100]],8,30),route('can',[[0,0],[100,0],[100,100]],3,8)],copy=structuredClone(p),r=bundleRadiusOverrides(p,{grid:10,gap:1});assert.equal(r.get('power'),r.get('can'));assert.ok(r.get('power')>=30+(8+3+1)/2);assert.deepEqual(p,copy);
});
test('partial membership across a corner reserves the union of both straight groups',()=>{
 const r=bundleRadiusOverrides([route('through',[[0,0],[100,0],[100,100]],4,20),route('joins-horizontal',[[0,0],[100,0]],2,8),route('joins-vertical',[[100,0],[100,100]],6,15)],{gap:1});assert.equal(r.get('through'),27);assert.equal(r.get('joins-horizontal'),27);assert.equal(r.get('joins-vertical'),27);
});
test('different board faces, simple crossings and unrelated wires receive no radius override',()=>{
 const r=bundleRadiusOverrides([route('front',[[0,0],[100,0]],3,10),route('back',[[0,0],[100,0]],3,10,'back'),route('cross',[[50,-50],[50,50]],3,10),route('alone',[[200,200],[300,200]],3,10)]);assert.equal(r.size,0);
});
test('reversed traces share a common radius while a nonshared circuit is untouched',()=>{
 const r=bundleRadiusOverrides([route('a',[[0,0],[100,0],[100,100]],4,20),route('b',[[100,100],[100,0],[0,0]],2,5),route('c',[[200,200],[300,200]],20,100)]);assert.equal(r.get('a'),r.get('b'));assert.ok(r.get('a')>=23);assert.equal(r.has('c'),false);
});
test('invalid widths, grids or radii cannot produce an invalid override',()=>{assert.throws(()=>bundleRadiusOverrides([route('a',[[0,0],[10,0]],3,NaN)]),/radius/);assert.throws(()=>bundleRadiusOverrides([route('a',[[0,0],[10,0]],0,10)]),/width/);assert.throws(()=>bundleRadiusOverrides([],{grid:0}),/grid/);});
