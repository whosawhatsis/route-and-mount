import test from 'node:test';
import assert from 'node:assert/strict';
import {moveBoardWithRoutes,rotateBoardWithRoutes} from '../dist/board-routing.js';
const waypoint=(x,y,extra={})=>({type:'waypoint',x,y,...extra});
const rect=(id,x=0,y=0)=>({id,x,y,width:100,height:100,outline:[[0,0],[100,0],[100,100],[0,100]],holes:[]});
function fixture(){return{boards:[rect('a'),rect('b',200)],parts:[{id:'pa',board:'a'},{id:'pb',board:'b'},{id:'ba',board:'a'},{id:'bb',board:'b'}],wires:[],trunks:[],externalConnections:[]};}
const wire=(id,points,from='pa',to='pb')=>({id,from:{part:from},to:{part:to},points,routing:'orthogonal',routeFailed:true,routeDiagnostic:'stale'});
test('cross-board waypoints move with their containing board and gap points stay global',()=>{const p=fixture();p.wires=[wire('w',[waypoint(30,20),waypoint(150,20),waypoint(230,20)])];const w=p.wires[0];assert.equal(moveBoardWithRoutes(p,'a',10,15),p);assert.deepEqual(w.points.map(n=>[n.x,n.y,n.board]),[[40,35,'a'],[150,20,null],[230,20,'b']]);assert.equal(w.routing,undefined);assert.equal(w.routeFailed,undefined);assert.equal(p.parts[0].board,'a');assert.equal(p.boards[0].x,10);});
test('same-board routes including off-outline points travel together while vias stay local',()=>{const p=fixture(),via={type:'via',board:'a',x:30,y:30,diameter:12};p.wires=[wire('local',[waypoint(150,-25),waypoint(30,20),via],'pa','ba')];moveBoardWithRoutes(p,'a',20,10);assert.deepEqual(p.wires[0].points.slice(0,2).map(n=>[n.x,n.y]),[[170,-15],[50,30]]);assert.deepEqual(via,{type:'via',board:'a',x:30,y:30,diameter:12});});
test('holes do not claim cross-board points; overlapping boards prefer endpoint ownership',()=>{const p=fixture();p.boards[0].holes=[[[20,20],[40,20],[40,40],[20,40]]];p.boards.unshift(rect('overlap'));p.wires=[wire('w',[waypoint(30,30),waypoint(10,10)])];moveBoardWithRoutes(p,'a',5,0);assert.equal(p.wires[0].points[0].board,'overlap');assert.equal(p.wires[0].points[0].x,30);assert.equal(p.wires[0].points[1].board,'a');assert.equal(p.wires[0].points[1].x,15);const q=fixture();q.boards[0].holes=p.boards[1].holes;q.wires=[wire('hole',[waypoint(30,30)])];moveBoardWithRoutes(q,'a',5,0);assert.equal(q.wires[0].points[0].board,null);});
test('explicit ownership is respected and repeated moves do not capture global gap points',()=>{const p=fixture();p.wires=[wire('w',[waypoint(30,20,{board:'b'}),waypoint(150,20),waypoint(20,20,{board:null})])];moveBoardWithRoutes(p,'a',100,0);assert.deepEqual(p.wires[0].points.map(n=>n.x),[30,150,20]);moveBoardWithRoutes(p,'a',200,10);assert.deepEqual(p.wires[0].points.map(n=>n.x),[30,150,20]);moveBoardWithRoutes(p,'b',210,20);assert.deepEqual(p.wires[0].points.map(n=>[n.x,n.y]),[[40,40],[150,20],[20,20]]);});
test('harness legs, copied bank breakouts, external stubs and trunk board spans move',()=>{const p=fixture(),w=wire('w',[waypoint(10,10)]);w.harness={fromPoints:[waypoint(-50,120,{board:null})],toPoints:[waypoint(400,120)],fromRouting:'orthogonal',toRouting:'orthogonal'};const copy=wire('copy',[]);copy.bankBreakout={bank:'ba',direction:'from',points:[waypoint(-80,-50)],routing:'orthogonal'};p.wires=[w,copy];p.externalConnections=[{local:{part:'pa'},localBank:{part:'ba'},breakout:{points:[waypoint(-100,200)],routing:'orthogonal'}}];p.trunks=[{fromBank:'ba',toBank:'bb',points:[waypoint(40,40),waypoint(150,40),waypoint(240,40)],routing:'orthogonal'}];moveBoardWithRoutes(p,'a',10,20);assert.deepEqual(w.harness.fromPoints[0],waypoint(-40,140,{board:'a'}));assert.equal(w.harness.toPoints[0].x,400);assert.equal(w.harness.fromRouting,undefined);assert.equal(w.harness.toRouting,'orthogonal');assert.equal(copy.bankBreakout.points[0].x,-70);assert.equal(copy.bankBreakout.routing,undefined);assert.equal(p.externalConnections[0].breakout.points[0].x,-90);assert.equal(p.externalConnections[0].breakout.routing,undefined);assert.deepEqual(p.trunks[0].points.map(n=>n.x),[50,150,240]);});
test('inferred ownership survives multiple sequential moves of both boards',()=>{const p=fixture();p.wires=[wire('w',[waypoint(20,20),waypoint(220,20)])];moveBoardWithRoutes(p,'a',100,0);moveBoardWithRoutes(p,'a',200,0);moveBoardWithRoutes(p,'b',0,100);assert.deepEqual(p.wires[0].points.map(n=>[n.x,n.y,n.board]),[[220,20,'a'],[20,120,'b']]);});
test('invalid explicit ownership or board coordinates fail before mutation',()=>{const p=fixture();p.wires=[wire('w',[waypoint(20,20),waypoint(30,30,{board:'missing'})])];const before=structuredClone(p);assert.throws(()=>moveBoardWithRoutes(p,'a',10,0),/unknown board/);assert.deepEqual(p,before);assert.throws(()=>moveBoardWithRoutes(p,'a',NaN,0),/finite/);assert.deepEqual(p,before);});

test('quarter-turn rotates a board around its center with its components, vias and attached route controls',()=>{
 const p=fixture(),b=p.boards[0],part=p.parts[0];
 Object.assign(b,{shape:'rectangle',width:120,height:80,outline:[[0,0],[120,0],[120,80],[0,80]],holes:[[[10,10],[20,10],[20,20],[10,20]]]});
 Object.assign(part,{x:20,y:30,angle:45});
 Object.assign(p.parts[2],{x:20,y:10,angle:0});
 p.wires=[wire('rotated',[waypoint(20,30,{leadTurn:[30,40]}),{type:'via',board:'a',x:35,y:25,diameter:8},waypoint(170,60,{board:null})])];
 rotateBoardWithRoutes(p,'a');
 assert.deepEqual([b.x,b.y,b.width,b.height],[20,-20,80,120]);
 assert.deepEqual([part.x,part.y,part.angle],[50,20,135]);
 assert.deepEqual(b.holes[0][0],[70,10]);
 assert.deepEqual(p.wires[0].points,[waypoint(70,0,{leadTurn:[60,10],board:'a'}),{type:'via',board:'a',x:55,y:35,diameter:8},waypoint(170,60,{board:null})]);
 rotateBoardWithRoutes(p,'a',-1);
 assert.deepEqual([part.x,part.y,part.angle],[20,30,45]);
 assert.deepEqual([b.x,b.y,b.width,b.height],[0,0,120,80]);
});
