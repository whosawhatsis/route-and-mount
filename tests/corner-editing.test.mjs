import test from 'node:test';import assert from 'node:assert/strict';import {moveCorner} from '../dist/corner-editing.js';
const p=(x,y,extra={})=>({type:'waypoint',x,y,...extra});
const cardinal=nodes=>{for(let i=1;i<nodes.length;i++)assert.ok(nodes[i][0]===nodes[i-1][0]||nodes[i][1]===nodes[i-1][1],JSON.stringify(nodes));};
test('moving a right-angle corner adjusts adjacent ordinary points while preserving outer axes',()=>{const points=[p(10,0,{id:'a'}),p(10,10,{id:'b'}),p(20,10,{id:'c'})],before=structuredClone(points),r=moveCorner(points,1,[15,15],{fromAnchor:[0,0],toAnchor:[20,20]});assert.deepEqual(points,before);assert.deepEqual(r.points,[p(15,0,{id:'a'}),p(15,15,{id:'b'}),p(20,15,{id:'c'})]);assert.equal(r.index,1);cardinal([[0,0],...r.points.map(n=>[n.x,n.y]),[20,20]]);});
test('locked neighbors stay fixed and receive visible bridge elbows',()=>{const points=[p(0,0),p(10,0),p(10,10)],r=moveCorner(points,1,[20,5],{lockedIndices:[0,2]});assert.deepEqual(r.points[0],points[0]);assert.deepEqual(r.points.at(-1),points[2]);assert.equal(r.index,2);assert.deepEqual(r.points[r.index],p(20,5));cardinal(r.points.map(n=>[n.x,n.y]));assert.equal(r.points.length,5);});
test('source and destination anchors stay fixed when the only explicit corner moves',()=>{const r=moveCorner([p(10,0,{id:'keep'})],0,[15,5],{fromAnchor:[0,0],toAnchor:[10,10]});assert.equal(r.index,1);assert.equal(r.points[r.index].id,'keep');cardinal([[0,0],...r.points.map(n=>[n.x,n.y]),[10,10]]);});
test('a moved via converts global target to board coordinates and retains via state',()=>{const via={type:'via',board:'b',x:10,y:10,diameter:12,side:'back'},r=moveCorner([p(100,210),via,p(110,230)],1,[115,215],{boards:[{id:'b',x:100,y:200}]});assert.deepEqual(r.points[r.index],{...via,x:15,y:15});assert.deepEqual(via,{type:'via',board:'b',x:10,y:10,diameter:12,side:'back'});});
test('neighboring vias are never repositioned and collinear outer runs do not become diagonal',()=>{const via={type:'via',board:'b',x:0,y:0,diameter:8},r=moveCorner([via,p(10,0),p(10,10)],1,[20,5],{boards:[{id:'b',x:0,y:0}],lockedIndices:[2]});assert.deepEqual(r.points[0],via);cardinal(r.points.map(n=>[n.x,n.y]));const s=moveCorner([p(0,0),p(10,0),p(20,0)],1,[10,5],{fromAnchor:[-10,0],toAnchor:[30,0]});cardinal([[-10,0],...s.points.map(n=>[n.x,n.y]),[30,0]]);});
test('invalid and generated controls are rejected without mutating inputs',()=>{const points=[p(1,2,{generated:true})];assert.throws(()=>moveCorner(points,0,[3,4]),/locked/);assert.throws(()=>moveCorner([p(0,0)],0,[NaN,3]),/finite/);assert.throws(()=>moveCorner([p(0,0)],9,[1,2]),/existing/);assert.throws(()=>moveCorner([{type:'via',board:'missing',x:0,y:0}],0,[1,2]),/missing board/);});

test('first corner slides along its connector normal while its neighbor shares the changed axis',()=>{const r=moveCorner([p(3,0),p(60,0),p(60,80)],0,[30,-100],{fromAnchor:[3,50],fromDirection:[0,-1],minLead:20,toAnchor:[100,80]});assert.equal(r.points[0].x,3);assert.equal(r.points[0].y,-100);assert.equal(r.points[1].y,-100);cardinal([[3,50],...r.points.map(n=>[n.x,n.y]),[100,80]]);});

test('either end of a vertical run moves all its collinear controls horizontally',()=>{
 const points=[p(120,100),p(120,130),p(120,170),p(120,200),p(250,200)];
 const context={fromAnchor:[50,100],fromDirection:[1,0],toAnchor:[250,300],toDirection:[0,-1],minLead:10,grid:10};
 for(const index of [0,3]){
  const {points:moved}=moveCorner(points,index,[150,points[index].y],context);
  assert.deepEqual(moved,[p(150,100),p(150,130),p(150,170),p(150,200),p(250,200)]);
 }
});


test('diagonal connector escape moves along the exact outward normal to a grid line',()=>{
 const d=[Math.SQRT1_2,Math.SQRT1_2];
 const r=moveCorner([p(10,10),p(10,40),p(70,40)],0,[26,28],{fromAnchor:[0,0],fromDirection:d,minLead:7,grid:10,toAnchor:[70,80]});
 assert.ok(Math.abs(r.points[r.index].x-r.points[r.index].y)<1e-8);
 assert.equal(r.points[r.index].x,30);
});
