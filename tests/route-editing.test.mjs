import test from 'node:test';
import assert from 'node:assert/strict';
import {collapseRouteLoops,materializeRouteRun,simplifyRoutePoints} from '../dist/route-editing.js';
const wp=(x,y,extra={})=>({type:'waypoint',x,y,...extra});
test('removes duplicate and forward-collinear waypoints, preserving endpoints',()=>{const wire={points:[wp(0,0),wp(20,0),wp(20,0),wp(40,0),wp(60,0)],breaks:[],routing:'orthogonal',routeFailed:true,routeDiagnostic:'old'};const result=simplifyRoutePoints(wire,[0,0],[80,0]);assert.equal(result.wire,wire);assert.equal(result.removed,5);assert.deepEqual(wire.points,[]);assert.equal(wire.routing,undefined);assert.equal(wire.routeFailed,undefined);});
test('keeps actual corners, U-turns and reversals',()=>{const points=[wp(40,0),wp(20,0),wp(20,30),wp(60,30)],wire={points:structuredClone(points),breaks:[]};assert.equal(simplifyRoutePoints(wire,[0,0],[60,60]).removed,0);assert.deepEqual(wire.points,points);});
test('retains points adjacent to a wire break and remaps later break indexes',()=>{const wire={points:[wp(10,0),wp(20,0),wp(30,0),wp(40,0),wp(50,0)],breaks:[3]};assert.equal(simplifyRoutePoints(wire,[0,0],[60,0]).removed,3);assert.deepEqual(wire.points,[wp(30,0),wp(40,0)]);assert.deepEqual(wire.breaks,[1]);});
test('preserves endpoint break semantics and separate run boundaries',()=>{const wire={points:[wp(10,0),wp(20,0),wp(30,0)],breaks:[0,3]};assert.equal(simplifyRoutePoints(wire,[0,0],[40,0]).removed,1);assert.deepEqual(wire.points,[wp(10,0),wp(30,0)]);assert.deepEqual(wire.breaks,[0,2]);});
test('vias remain board-local and retain side changes while redundant ordinary points simplify',()=>{const via={type:'via',board:'board',x:20,y:0,diameter:12},wire={points:[wp(110,50),via,wp(130,50)],breaks:[]};const result=simplifyRoutePoints(wire,[100,50],[140,50],[{id:'board',x:100,y:50}]);assert.equal(result.removed,2);assert.deepEqual(wire.points,[via]);assert.equal(wire.points[0],via);});
test('keeps board-ownership transitions, including explicit global gap nodes',()=>{const wire={points:[wp(10,0,{board:'a'}),wp(20,0,{board:null}),wp(30,0,{board:'b'})],breaks:[]};assert.equal(simplifyRoutePoints(wire,[0,0],[40,0]).removed,0);const same={points:[wp(10,0,{board:'a'}),wp(20,0,{board:'a'})],breaks:[]};assert.equal(simplifyRoutePoints(same,[0,0],[30,0]).removed,2);});
test('invalid pass-throughs, endpoints and breaks fail without modifying wire metadata',()=>{const wire={points:[wp(10,0),{type:'via',board:'missing',x:20,y:0}],breaks:[],routing:'orthogonal'},original=structuredClone(wire);assert.throws(()=>simplifyRoutePoints(wire,[0,0],[30,0]),/board/);assert.deepEqual(wire,original);assert.throws(()=>simplifyRoutePoints(wire,[NaN,0],[30,0]),/finite/);const broken={points:[wp(10,0)],breaks:[4]};assert.throws(()=>simplifyRoutePoints(broken,[0,0],[20,0]),/break/);});
test('no-op simplification leaves route metadata and point array identity intact',()=>{const wire={points:[wp(0,10)],breaks:[],routing:'orthogonal'},points=wire.points;assert.equal(simplifyRoutePoints(wire,[0,0],[10,10]).removed,0);assert.equal(wire.points,points);assert.equal(wire.routing,'orthogonal');});

test('dropping onto an earlier straight run removes the loop and leaves a clean corner',()=>{
 const wire={points:[wp(40,0),wp(40,30),wp(20,30),wp(20,-20),wp(80,-20)],breaks:[]};
 assert.equal(collapseRouteLoops(wire,[0,0],[80,-50]),1);
 assert.deepEqual(wire.points,[wp(20,0),wp(20,-20),wp(80,-20)]);
});
test('a corner dropped on an earlier corner and a collinear backtrack collapse',()=>{
 const wire={points:[wp(20,0),wp(60,0),wp(60,30),wp(20,30),wp(20,0),wp(80,0),wp(45,0)],breaks:[]};
 assert.equal(collapseRouteLoops(wire,[0,0],[45,-40]),2);
 simplifyRoutePoints(wire,[0,0],[45,-40]);
 assert.deepEqual(wire.points,[wp(45,0)]);
});
test('loop erasure leaves vias and breaks intact and does not shortcut across them',()=>{
 const via={type:'via',board:'b',x:10,y:0,diameter:12};
 const wire={points:[wp(40,0),wp(40,30),wp(20,30),wp(20,-20),wp(80,-20),via,wp(100,0),wp(20,0)],breaks:[5]};
 assert.equal(collapseRouteLoops(wire,[0,0],[20,-50],[{id:'b',x:80,y:0}]),1);
 assert.deepEqual(wire.points,[wp(20,0),wp(20,-20),wp(80,-20),via,wp(100,0),wp(20,0)]);
 assert.deepEqual(wire.breaks,[3]);
});

test('materializing a displayed bend preserves break boundaries and waypoint metadata',()=>{
 const wire={points:[wp(10,0),wp(40,35,{board:'b'}),wp(70,35)],breaks:[0,3]};
 const run={startIndex:1,endIndex:3,controls:[
  {point:[10,0],sourceIndex:1},{point:[40,0],sourceIndex:null},{point:[40,35],sourceIndex:2},{point:[70,35],sourceIndex:3}
 ]};
 assert.equal(materializeRouteRun(wire,run,1),1);
 assert.deepEqual(wire.points,[wp(10,0),wp(40,0),wp(40,35,{board:'b'}),wp(70,35)]);
 assert.deepEqual(wire.breaks,[0,4]);
});
