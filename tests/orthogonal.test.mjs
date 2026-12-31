import test from 'node:test';
import assert from 'node:assert/strict';
import {nearestEdgeDirection,orthogonalRoute,autorouteProject,handRouteConflict,endpoint} from '../dist/orthogonal.js';
import {routePlan} from '../dist/routing.js';
const cardinal=points=>points.slice(1).every((p,i)=>Math.abs(p[0]-points[i][0])<1e-6||Math.abs(p[1]-points[i][1])<1e-6);
const crosses=(a,b,o)=>Math.abs(a[0]-b[0])<1e-6?a[0]>o.minX&&a[0]<o.maxX&&Math.min(a[1],b[1])<o.maxY&&Math.max(a[1],b[1])>o.minY:a[1]>o.minY&&a[1]<o.maxY&&Math.min(a[0],b[0])<o.maxX&&Math.max(a[0],b[0])>o.minX;
test('nearest edge normals ignore the schematic top-entry direction',()=>{
 const d={w:100,h:40};assert.deepEqual(nearestEdgeDirection({x:90,y:15,dx:0,dy:-1},d),[1,0]);
 assert.deepEqual(nearestEdgeDirection({x:20,y:20,dx:0,dy:1},d),[0,1]);
});
test('manual routing preserves exact normal exits and all other segments are XY',()=>{
 const r=orthogonalRoute([[0,0],[50,40],[100,100]],{fromDirection:[1,0],toDirection:[0,-1],lead:15});
 assert.equal(r.blocked,false);assert.equal(cardinal(r.points),true);assert.ok(r.points[1][0]>0);assert.equal(r.points[1][1],0);assert.equal(r.points.at(-2)[0],100);assert.ok(r.points.at(-2)[1]<100);
 assert.ok(r.points.some(p=>p[0]===50&&p[1]===40));
});
test('obstacles are avoided deterministically instead of showing a false successful diagonal',()=>{
 const obstacle={minX:35,minY:-10,maxX:65,maxY:30};const opts={obstacles:[obstacle],clearance:5,fromDirection:[1,0],toDirection:[-1,0],lead:15};
 const a=orthogonalRoute([[0,0],[100,0]],opts),b=orthogonalRoute([[0,0],[100,0]],opts);assert.equal(a.blocked,false);assert.equal(cardinal(a.points),true);assert.deepEqual(a,b);assert.ok(!a.points.slice(1).some((p,i)=>crosses(a.points[i],p,obstacle)));
});
test('obstructed endpoint escape is reported as blocked',()=>{
 const r=orthogonalRoute([[0,0],[100,100]],{fromDirection:[1,0],lead:30,obstacles:[{minX:10,minY:-10,maxX:20,maxY:10}]});assert.equal(r.blocked,true);assert.match(r.warnings.join(' '),/escape/);
});
test('arbitrary rotated exits stay perpendicular before entering the XY route',()=>{
 const v=Math.SQRT1_2,r=orthogonalRoute([[0,0],[100,100]],{fromDirection:[v,v],toDirection:[-1,0],lead:20});assert.equal(r.blocked,false);assert.ok(Math.abs(r.points[1][0]-r.points[1][1])<1e-6);assert.ok(r.warnings.some(w=>w.includes('Rotated')));assert.equal(cardinal(r.points.slice(1)),true);
});
test('bundle corridors bias a parallel route without crossing an obstacle',()=>{
 const opts={fromDirection:[1,0],toDirection:[-1,0],lead:10,corridors:[[[10,20],[90,20]]],obstacles:[{minX:35,minY:-5,maxX:65,maxY:5}]};const r=orthogonalRoute([[0,0],[100,0]],opts);assert.equal(r.blocked,false);assert.equal(cardinal(r.points),true);
});
const lib={box:{w:30,h:20,ports:[{id:'right',x:30,y:10,kind:'power'},{id:'left',x:0,y:10,kind:'power'}]}};
function project(){return{version:2,boards:[{id:'b',x:0,y:0,outline:[[0,0],[300,0],[300,200],[0,200]],holes:[]}],parts:[{id:'a',name:'A',type:'box',board:'b',x:20,y:50,angle:0,side:'front'},{id:'b',name:'B',type:'box',board:'b',x:200,y:100,angle:0,side:'front'},{id:'obstacle',name:'Obstacle',type:'box',board:'b',x:120,y:65,angle:0,side:'front'}],wires:[{id:'w',name:'Power',kind:'power',awg:'18',from:{part:'a',port:'right'},to:{part:'b',port:'left'},points:[],breaks:[]}]};}
function controls(project,library=lib,grid=10){
 const w=project.wires[0],a=endpoint(project,library,w.from),b=endpoint(project,library,w.to);
 const plan=routePlan(w,a.position,b.position,project.boards,'front','front',{
  project,library,fromDirection:a.direction,toDirection:b.direction,grid
 });
 assert.deepEqual(plan.violations,[]);
 return plan.runs[0].controlPoints;
}
test('autorouter respects actual scaled/mirrored connector poses and does not mutate input',()=>{
 const p=project(),original=structuredClone(p),r=autorouteProject(p,lib,{clearance:2});assert.deepEqual(p,original);assert.deepEqual(r.report.routed,['w']);assert.equal(r.report.failed.length,0);assert.deepEqual(r.project.wires[0].points,[]);assert.equal(cardinal(controls(r.project,lib,12.7)),true);
});
test('vias, breaks and opposite-side connections are preserved and reported',()=>{
 const p=project();p.wires[0].breaks=[0];assert.equal(autorouteProject(p,lib).report.failed.length,1);const {routeFailed,routeDiagnostic,...preserved}=autorouteProject(p,lib).project.wires[0];assert.equal(routeFailed,true);assert.match(routeDiagnostic,/Preserved/);assert.deepEqual(preserved,p.wires[0]);
 p.wires[0].breaks=[];p.parts[1].side='back';assert.match(autorouteProject(p,lib).report.failed[0].reason,/Opposite-side/);
});
test('bad coordinates and excessive grids fail with useful messages',()=>{assert.throws(()=>orthogonalRoute([[NaN,0],[1,1]]),/finite/);assert.throws(()=>orthogonalRoute([[0,0],[1,1]],{clearance:-1}),/clearance/);});
test('near-aligned facing connectors use a full-radius S detour instead of tiny elbows',()=>{
 const radius=12,r=orthogonalRoute([[0,0],[4,70]],{fromDirection:[0,1],toDirection:[0,-1],fromLead:radius+.01,toLead:radius+.01,minRadius:radius});
 assert.equal(r.blocked,false);assert.equal(cardinal(r.points),true);assert.ok(r.points.some(p=>Math.abs(p[0])>=radius*2));
});
test('bundling prefers a separate parallel lane to an occupied centerline',()=>{
 const r=orthogonalRoute([[0,0],[100,0]],{fromDirection:[1,0],toDirection:[-1,0],lead:15,halfWidth:2,occupied:[{a:[15,0],b:[85,0],halfWidth:2}],corridors:[[[15,5],[85,5]],[[15,-5],[85,-5]]]});
 assert.equal(r.blocked,false);assert.ok(r.points.some(p=>Math.abs(p[1])>=5));assert.equal(cardinal(r.points),true);
});

test('autorouted control corners use perpendicular exits and grid intersections after their adapters',()=>{
 const p=project(),r=autorouteProject(p,lib,{clearance:2,grid:10});assert.deepEqual(r.report.routed,['w']);const points=controls(r.project);assert.equal(points[1][1],60);assert.ok(points[1][0]>50);assert.equal(points.at(-2)[1],110);assert.ok(points.at(-2)[0]<200);assert.ok(points.slice(2,-2).every(p=>p.every(n=>Math.abs(n/10-Math.round(n/10))<1e-5)));assert.equal(cardinal(points),true);
});
test('rounding preserves a visible perpendicular connector lead outside the component body',async()=>{
 const {roundedRoute,wireSpec}=await import('../dist/routing.js');const p=project(),r=autorouteProject(p,lib,{clearance:2,grid:10});assert.deepEqual(r.report.routed,['w']);const w=r.project.wires[0],rr=roundedRoute(controls(r.project),wireSpec(w).centerRadius);
 assert.equal(rr.violations.length,0);assert.ok(rr.corners[0].start[0]-50>=5);assert.equal(rr.corners[0].start[1],60);assert.ok(200-rr.corners.at(-1).end[0]>=5);
});

test('initial routing uses two bends for a clear offset pair of facing connectors',()=>{
 const p=project();p.parts.pop();
 const {project:r,report}=autorouteProject(p,lib,{direct:true,bundle:false,grid:10,clearance:2});
 assert.deepEqual(report.routed,['w']);
 assert.deepEqual(r.wires[0].points,[]);
 const w=r.wires[0];
 assert.deepEqual(controls(r).slice(1,-1),[[120,60],[120,110]]);
 const a=endpoint(r,lib,w.from),b=endpoint(r,lib,w.to);
 const handles=()=>routePlan(w,a.position,b.position,r.boards,'front','front',{
  fromDirection:a.direction,toDirection:b.direction,grid:10
 }).runs[0].controls.slice(1,-1);
 assert.deepEqual(handles().map(c=>c.generated),[true,true]);
 delete w.routing;
 assert.deepEqual(handles().map(c=>c.generated),[true,true]);
});
test('an obstructed connector stays unrouted when there is no safe initial path',()=>{
 const p=project();
 Object.assign(p.parts[2],{x:50,y:50});
 const {project:r,report}=autorouteProject(p,lib,{direct:true,bundle:false,grid:10,clearance:2});
 assert.equal(report.failed.length,1);
 assert.equal(r.wires[0].routeFailed,true);
 assert.deepEqual(r.wires[0].points,[]);
});

test('a hand-routed segment that crosses a component is rejected before saving',()=>{
 const p=project();p.parts[1].y=50;p.parts[2].y=50;
 const w=p.wires[0];
 w.points=[{type:'waypoint',x:60,y:60},{type:'waypoint',x:190,y:60}];
 assert.match(handRouteConflict(p,lib,w,10),/Route around Obstacle/);
 p.parts[2].side='back';
 assert.equal(handRouteConflict(p,lib,w,10),null);
});

test('facing ports shift the middle segment to the nearest clear grid line when blocked',()=>{
 const p=project();
 Object.assign(p.parts[2],{x:105,y:75});
 const options={direct:true,bundle:false,grid:10,clearance:2};
 const route=()=>controls(autorouteProject(p,lib,options).project).slice(1,-1);
 const expected=[[150,60],[150,110]];
 assert.deepEqual(route(),expected);
 [p.wires[0].from,p.wires[0].to]=[p.wires[0].to,p.wires[0].from];
 assert.deepEqual(route(),[...expected].reverse());
});

test('facing ports with a sub-grid offset get two implicit corners and a full-radius S-curve',()=>{
 const p=project();
 p.parts=p.parts.filter(part=>part.id!=='obstacle');
 p.parts[1].y=54;
 p.wires[0].bendRadius=20;
 const result=autorouteProject(p,lib,{grid:10,clearance:2,bundle:false});
 assert.deepEqual(result.report.failed,[]);
 const wire=result.project.wires[0],a=endpoint(p,lib,wire.from),b=endpoint(p,lib,wire.to);
 assert.deepEqual(wire.points,[]);
 const [,first,last]=controls(result.project);
 assert.equal(first[0],last[0]);
 assert.equal(first[1],a.position[1]);
 assert.equal(last[1],b.position[1]);
 const plan=routePlan(wire,a.position,b.position,p.boards,'front','front',{fromDirection:a.direction,toDirection:b.direction,grid:10});
 assert.deepEqual(plan.violations,[]);
 assert.equal(plan.runs[0].controlPoints.length,4);
 assert.equal((plan.runs[0].path.match(/ A/g)||[]).length,2);
});

test('a 4 AWG breaker circuit can leave the same corner through either adjacent edge',async()=>{
 const {library}=await import('../dist/library.js');
 const p=project(),wire=p.wires[0];
 p.parts[0]={...p.parts[0],type:'catalog-120a-main-breaker-153120',x:120,y:110};
 p.parts[2].side='back';
 Object.assign(wire,{awg:'4',construction:'single',from:{part:'a',port:'in'}});
 const options={direct:true,bundle:false,grid:10,clearance:2};
 const start=endpoint(p,library,wire.from).position;
 const parts={...library,...lib};
 for(const {x,y,direction} of [{x:20,y:90,direction:[-1,0]},{x:125,y:10,direction:[0,-1]}]){
  Object.assign(p.parts[1],{x,y});
  wire.to.port='right';
  const {project:r,report}=autorouteProject(p,parts,options);
  assert.deepEqual(report.failed,[]);
  const w=r.wires[0],first=controls(r,parts)[1];
  const a=endpoint(r,parts,w.from,first),b=endpoint(r,parts,w.to);
  assert.deepEqual(a.direction,direction);
  assert.ok(first.some((n,i)=>(n-start[i])*direction[i]>0));
  assert.equal(routePlan(w,a.position,b.position,r.boards,'front','front',{
   fromDirection:a.direction,toDirection:b.direction,grid:10
  }).violations.length,0);
 }
 Object.assign(p.parts[2],{x:115,y:82,side:'front'});
 const result=autorouteProject(p,parts,options);
 assert.deepEqual(result.report.failed,[]);
 const first=controls(result.project,parts)[1];
 assert.deepEqual(endpoint(p,parts,wire.from,first).direction,[-1,0]);
});

test('moving an obstacle recomputes a path without changing the serialized wire',()=>{
 const p=project(),{project:r}=autorouteProject(p,lib,{grid:10});
 const saved=JSON.stringify(r),before=controls(r);
 assert.deepEqual(controls(JSON.parse(saved)),before);
 r.parts[2].x=155;
 assert.notDeepEqual(controls(r),before);
 assert.deepEqual(controls(r).slice(1,-1),[[120,60],[120,110]]);
 assert.deepEqual(r.wires,JSON.parse(saved).wires);
});

test('a moving pinned wire shifts the free middle leg without creating a pin',()=>{
 const p=project();
 p.parts.pop();
 p.parts.push({...p.parts[0],id:'c',x:60,y:75},{...p.parts[1],id:'d',x:135,y:75});
 const peer={...p.wires[0],id:'peer',from:{part:'c',port:'right'},to:{part:'d',port:'left'},
  points:[{type:'waypoint',x:110,y:85,explicit:true}]};
 p.wires.push(peer);
 const before=controls(p);
 assert.ok(before[1][0]>135);
 p.parts[2].y=p.parts[3].y=130;
 peer.points[0].y=140;
 assert.equal(controls(p)[1][0],120);
 assert.deepEqual(p.wires[0].points,[]);
});
test('an impossible pin remains editable without inventing a tight elbow',()=>{
 const p=project(),w=p.wires[0],a=endpoint(p,lib,w.from),b=endpoint(p,lib,w.to);
 w.points=[{type:'waypoint',x:132,y:70,explicit:true}];
 const plan=routePlan(w,a.position,b.position,p.boards,'front','front',{
  project:p,library:lib,fromDirection:a.direction,toDirection:b.direction,grid:10
 });
 assert.ok(plan.runs[0].blocked);
 assert.equal(plan.runs[0].controls[1].sourceIndex,1);
 assert.equal(plan.runs[0].corners.length,0);
 assert.ok(plan.unknown);
});

test('autoroute keeps deliberate pins and the file restores only those pins',()=>{
 const p=project();
 p.parts.pop();
 const pin={type:'waypoint',x:120,y:60,explicit:true};
 p.wires[0].points=[pin];
 const {project:r,report}=autorouteProject(p,lib,{grid:10});
 assert.deepEqual(report.failed,[]);
 assert.deepEqual(r.wires[0].points,[pin]);
 assert.deepEqual(controls(r),controls(JSON.parse(JSON.stringify(r))));
 assert.ok(controls(r).some(([x,y])=>x===pin.x&&y===pin.y));
});
