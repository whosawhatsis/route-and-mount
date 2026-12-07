import test from 'node:test';
import assert from 'node:assert/strict';
import {snapRouteCorner} from '../dist/route-loops.js';
import {moveCorner} from '../dist/corner-editing.js';
import {collapseRouteLoops,simplifyRoutePoints} from '../dist/route-editing.js';

test('dragging a corner onto an unchanged off-grid run snaps and erases its loop',()=>{
 const points=[[60,3],[60,30],[30,30],[30,20],[90,20],[90,-30]];
 const from=[0,3],to=[110,-30];
 const target=snapRouteCorner([31,6],[[from,points[0]]],10);
 assert.deepEqual(target,[30,3]);
 const moved=moveCorner(points,3,target,{fromAnchor:from,toAnchor:to}).points;
 const wire={points:moved.map(([x,y])=>({type:'waypoint',x,y})),breaks:[]};
 assert.ok(collapseRouteLoops(wire,from,to));
 simplifyRoutePoints(wire,from,to);
 assert.deepEqual(wire.points.map(({x,y})=>[x,y]),[[90,3],[90,-30]]);
});
