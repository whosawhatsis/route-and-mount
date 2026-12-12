import test from 'node:test';
import assert from 'node:assert/strict';
import {revFootprints} from '../dist/rev-footprints.js';
const near=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('REV CAD envelopes include modeled terminal and wire protrusions',()=>{
 near(revFootprints.pdh.w,227.125);near(revFootprints.pdh.h,112.7252);
 near(revFootprints.sparkmax.w,81.25);near(revFootprints.sparkmax.h,34.5);
 near(revFootprints['catalog-spark-lite'].w,68.125);near(revFootprints['catalog-spark-lite'].h,38.1);
});
test('PDH mounting grid and actual distinct channel positions are retained',()=>{
 const d=revFootprints.pdh;assert.equal(d.holes.length,4);near(d.holes[2].x-d.holes[0].x,215.9);near(Math.abs(d.holes[1].y-d.holes[0].y),101.6);
 assert.equal(d.ports.find(p=>p.id==='ch0').y,d.h);
 assert.equal(d.ports.find(p=>p.id==='ch19').y,0);
 for(let i=0;i<24;i++)assert.ok(d.ports.some(p=>p.id==='ch'+i));
 assert.equal(d.ports.filter(p=>p.id.startsWith('can')).length,2);
 assert.equal(new Set(d.ports.map(p=>`${p.x},${p.y}`)).size,d.ports.length);
});
test('all CAD ports are inside full envelope and define entry vectors',()=>{
 for(const d of Object.values(revFootprints))for(const p of d.ports){assert.ok(p.x>=0&&p.x<=d.w+.001&&p.y>=0&&p.y<=d.h+.001,p.id);assert.ok([p.dx,p.dy].every(Number.isFinite));}
 assert.equal(revFootprints.sparkmax.holes.length,0);assert.equal(revFootprints['catalog-spark-lite'].holes.length,0);
});
test('SPARK Flex separates rigid controller from motor and long stock leads',()=>{
 const d=revFootprints.sparkflex;near(d.w,65.91);near(d.h,50.8);assert.equal(d.holes.length,6);assert.ok(d.ports.some(p=>p.id==='can-out'));assert.equal(d.ports.find(p=>p.id==='motor').conductors,3);
 assert.ok(d.provenance.includes('ITEM_DEFINED_TRANSFORMATION'));assert.ok(d.provenance.includes('radius30mm'));
 const left=d.holes.find(h=>h.x<5),right=d.holes.find(h=>h.x>55);near(right.x-left.x,50.8);assert.equal(left.thread,'10-32');
});
