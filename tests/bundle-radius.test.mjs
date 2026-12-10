import test from 'node:test';
import assert from 'node:assert/strict';
import {bundleRadiusOverrides} from '../dist/bundle-radius.js';
const route=(wireId,points,width=3,radius=12,side='front')=>({wireId,points,width,radius,side});
test('power and CAN sharing an L receive one radius that protects the outer reserved lanes',()=>{
 const p=[route('power',[[0,0],[100,0],[100,100]],8,30),route('can',[[0,0],[100,0],[100,100]],3,8)],copy=structuredClone(p),r=bundleRadiusOverrides(p,{grid:10,gap:1});assert.deepEqual(r.get('power').get('front:100,0'),r.get('can').get('front:100,0'));assert.ok(r.get('power').get('front:100,0').required>=30+(8+3+1)/2);assert.deepEqual(p,copy);
});
test('sharing one straight leg does not enlarge a separate, unshared corner',()=>{
 const r=bundleRadiusOverrides([route('through',[[0,0],[100,0],[100,100]],4,20),route('joins-horizontal',[[0,0],[100,0]],2,8),route('joins-vertical',[[100,0],[100,100]],6,15)],{gap:1});assert.equal(r.size,0);
});
test('different board faces, simple crossings and unrelated wires receive no radius override',()=>{
 const r=bundleRadiusOverrides([route('front',[[0,0],[100,0]],3,10),route('back',[[0,0],[100,0]],3,10,'back'),route('cross',[[50,-50],[50,50]],3,10),route('alone',[[200,200],[300,200]],3,10)]);assert.equal(r.size,0);
});
test('reversed traces share a common radius while a nonshared circuit is untouched',()=>{
 const r=bundleRadiusOverrides([route('a',[[0,0],[100,0],[100,100]],4,20),route('b',[[100,100],[100,0],[0,0]],2,5),route('c',[[200,200],[300,200]],20,100)]);assert.deepEqual(r.get('a').get('front:100,0'),r.get('b').get('front:100,0'));assert.ok(r.get('a').get('front:100,0').required>=23);assert.equal(r.has('c'),false);
});
test('invalid widths, grids or radii cannot produce an invalid override',()=>{assert.throws(()=>bundleRadiusOverrides([route('a',[[0,0],[10,0]],3,NaN)]),/radius/);assert.throws(()=>bundleRadiusOverrides([route('a',[[0,0],[10,0]],0,10)]),/width/);assert.throws(()=>bundleRadiusOverrides([],{grid:0}),/grid/);});

test('local bundle corners do not propagate their radius through every circuit on the board',()=>{
 const routes=[route('a',[[0,0],[100,0],[100,100],[200,100]],8,20),route('b',[[20,0],[100,0],[100,80]],4,8),route('c',[[100,60],[100,100],[200,100]],2,5)];
 const local=bundleRadiusOverrides(routes,{gap:1});
 assert.ok(local.get('a') instanceof Map);
 assert.equal(local.get('a').get('front:100,0').required,26.5);
 assert.equal(local.get('a').get('front:100,0').radius,local.get('b').get('front:100,0').radius);
 assert.equal(local.get('a').get('front:100,100').required,25.5);
 assert.equal(local.get('b').has('front:100,100'),false);
 assert.equal(local.get('c').has('front:100,0'),false);
});

test('straight controls near a shared corner do not limit the bend radius',()=>{
 const points=[[0,0],[99,0],[100,0],[100,1],[100,100]];
 const r=bundleRadiusOverrides([route('cable',points,6,24),route('wire',points,2,6)]);
 assert.equal(r.get('cable').get('front:100,0').radius,r.get('cable').get('front:100,0').required);
});
