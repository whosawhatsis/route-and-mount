import test from 'node:test';import assert from 'node:assert/strict';import {twistedPairGeometry as twist} from '../dist/twisted-pair.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('crossings have alternating depth and exact shared centers/windows on a straight route',()=>{const g=twist([[0,0],[36,0]],{offset:2,pitch:12,maxStep:1.5});assert.deepEqual(g.crossings.map(c=>c.distance),[3,9,15,21,27,33]);assert.deepEqual(g.crossings.map(c=>c.over),[0,1,0,1,0,1]);for(const c of g.crossings){assert.deepEqual(g.traces[0][c.index],g.traces[1][c.index]);near(g.traces[0][c.index][0],c.distance);assert.ok(c.fromIndex<c.index&&c.toIndex>c.index);near(g.traces[0][c.fromIndex][0],c.distance-1.5);near(g.traces[0][c.toIndex][0],c.distance+1.5);}});
test('phase follows total arc length continuously across polyline legs',()=>{const g=twist([[0,0],[4,0],[4,8]],{offset:2,pitch:12,maxStep:1});assert.deepEqual(g.crossings.map(c=>c.distance),[3,9]);assert.deepEqual(g.traces[0][g.crossings[1].index],[4,5]);assert.deepEqual(g.traces[1][g.crossings[1].index],[4,5]);near(g.traces[0].at(-1)[0],2);near(g.traces[1].at(-1)[0],6);});
test('curved route preserves alternation, coincident crossings, and opposite offsets',()=>{const samples=Array.from({length:33},(_,i)=>[20*Math.cos(i*Math.PI/64),20*Math.sin(i*Math.PI/64)]),g=twist(samples,{offset:1.2,pitch:8});assert.ok(g.crossings.length>4);for(let i=0;i<g.crossings.length;i++){const c=g.crossings[i];assert.equal(c.over,i%2);near(g.traces[0][c.index][0],g.traces[1][c.index][0]);near(g.traces[0][c.index][1],g.traces[1][c.index][1]);}for(let i=0;i<g.traces[0].length;i++){const a=g.traces[0][i],b=g.traces[1][i];assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<=2.4+1e-9);assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite));}});
test('short and duplicate-point paths are bounded and never mutate input',()=>{const p=[[0,0],[0,0],[1,0]],before=structuredClone(p),g=twist(p,{offset:1});assert.deepEqual(p,before);assert.equal(g.crossings.length,0);assert.deepEqual(twist([],{}),{traces:[[],[]],crossings:[]});assert.deepEqual(twist([[4,5],[4,5]],{}).traces,[[[4,5]],[[4,5]]]);assert.ok(g.traces.flat(2).every(Number.isFinite));const u=twist([[0,0],[2,0],[0,0]],{});assert.ok(u.traces.flat(2).every(Number.isFinite));});
test('invalid/unbounded inputs fail before allocating huge geometry',()=>{for(const p of [[[NaN,0]],[[0,Infinity]],[[1e10,0]],'route'])assert.throws(()=>twist(p));for(const options of [{pitch:0},{maxStep:0},{offset:-1},{pitch:Infinity},{window:-1}])assert.throws(()=>twist([[0,0],[1,0]],options));assert.throws(()=>twist([[0,0],[1000000,0]],{}),/100000/);assert.throws(()=>twist(Array.from({length:20001},()=>[0,0])));});

test('a trunk helix leaves straight terminal fans and reaches the same lane order at both ends',()=>{
 const g=twist([[0,0],[100,0]],{offset:2,pitch:12,straightEnds:[24,24]});
 assert.ok(g.crossings.length>4);
 assert.ok(g.crossings.every(c=>c.distance>24&&c.distance<76));
 for(const [i,trace] of g.traces.entries()){
  const lane=i?-2:2;
  assert.ok(trace.filter(([x])=>x<=24||x>=76).every(([,y])=>Math.abs(y-lane)<1e-7));
  near(trace[0][1],lane);
  near(trace.at(-1)[1],lane);
 }
});
