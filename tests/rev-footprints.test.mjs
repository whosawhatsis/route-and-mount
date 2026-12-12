import test from 'node:test';
import assert from 'node:assert/strict';
import {revFootprints,migratePdhChannelNumbering} from '../dist/rev-footprints.js';
const near=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('REV CAD envelopes include modeled terminal and wire protrusions',()=>{
 near(revFootprints.pdh.w,227.125);near(revFootprints.pdh.h,112.7252);
 near(revFootprints.sparkmax.w,81.25);near(revFootprints.sparkmax.h,34.5);
 near(revFootprints['catalog-spark-lite'].w,68.125);near(revFootprints['catalog-spark-lite'].h,38.1);
});
test('PDH mounting grid and actual distinct channel positions are retained',()=>{
 const d=revFootprints.pdh;assert.equal(d.holes.length,4);near(d.holes[2].x-d.holes[0].x,215.9);near(Math.abs(d.holes[1].y-d.holes[0].y),101.6);
 assert.equal(d.ports.find(p=>p.id==='ch10').y,d.h);
 assert.equal(d.ports.find(p=>p.id==='ch9').y,0);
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

test('saved PDH output assignments move to the new ID at the same physical location',()=>{
 const previousTop=[19,18,17,16,15,14,13,12,11,10];
 const previousBottom=[0,1,2,3,4,5,6,7,8,9];
 const sorted=edge=>revFootprints.pdh.ports.filter(p=>/^ch([0-9]|1[0-9])$/.test(p.id)&&p.y===edge).sort((a,b)=>a.x-b.x);
 const after={};
 for(const [edge,old] of [[0,previousTop],[revFootprints.pdh.h,previousBottom]]){
  sorted(edge).forEach((p,i)=>{after['ch'+old[i]]=p.id;});
 }
 const wires=Object.keys(after).map(port=>({from:{part:'hub',port},to:{part:'other',port},points:[{x:24,y:48}],breakerAmps:40}));
 wires.push({from:{part:'main',port:'out'},to:{part:'hub',port:'battery-positive'},points:[{x:50,y:60}]});
 const stubs=[{local:{part:'hub',port:'ch4'},originalRemote:{part:'other',port:'ch4'}}];
 const data={parts:[{id:'hub',type:'pdh'}],wires,externalConnections:stubs};
 const expected=structuredClone(data);
 for(const w of expected.wires.slice(0,20))w.from.port=after[w.from.port];
 expected.externalConnections[0].local.port='ch14';
 expected.pdhChannelNumbering=1;
 assert.deepEqual(migratePdhChannelNumbering(data),expected);
 assert.deepEqual(migratePdhChannelNumbering(data),expected);
 assert.equal(sorted(0).at(-1).id,'ch0');
 assert.equal(sorted(revFootprints.pdh.h).at(-1).id,'ch19');
 assert.deepEqual(revFootprints.pdh.ports.find(p=>p.id==='battery').pins.map(pin=>pin.label),['+','−']);
 const [positive,negative]=revFootprints.pdh.ports.find(p=>p.id==='battery').pins;
 assert.ok(positive.y>negative.y);
});
