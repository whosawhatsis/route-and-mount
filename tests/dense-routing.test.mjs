import test from 'node:test';
import assert from 'node:assert/strict';
import {makeExample} from '../dist/examples.js';
import {library} from '../dist/library.js';
import {nearestEdgeDirection,endpoint} from '../dist/orthogonal.js';
import {transform,validateProject} from '../dist/geometry.js';
import {findWireBundles} from "../dist/wire-bundles.js";
import {rectilinearLanes} from "../dist/rectilinear-lanes.js";
import {routePlan} from '../dist/routing.js';
import {harnessRoutePlan} from '../dist/harness-routing.js';
import {trunkRoute} from '../dist/harness-ui.js';
import {prepopulatePower} from '../dist/power-policies.js';
import {bundleRadiusOverrides} from '../dist/bundle-radius.js';

function pose(project,end){
 const part=project.parts.find(p=>p.id===end.part),board=project.boards.find(b=>b.id===part.board),d=library[part.type],port=d.ports.find(p=>p.id===end.port);
 return{point:transform([port.x,port.y],board.x+part.x,board.y+part.y,part.angle),direction:transform(nearestEdgeDirection(port,d),0,0,part.angle)};
}
test('dense autoroutes retain straight normal leads, implicit grid controls and valid physical radii',()=>{
 const {project,report}=makeExample('dense'),routed=new Set(report.routed),routes=[];
 assert.deepEqual(report.failed,[]);assert.equal(routed.size,31);assert.equal(routed.size+report.failed.length,project.wires.length);
 for(const w of project.wires){
  if(!routed.has(w.id)){assert.equal(w.routeFailed,true);assert.ok(w.routeDiagnostic);continue;}
  const a=pose(project,w.from),b=pose(project,w.to),plan=routePlan(w,a.point,b.point,project.boards,'front','front',{project,library,fromDirection:a.direction,toDirection:b.direction,grid:12.7});
  assert.deepEqual(plan.violations,[],w.name);
  for(const run of plan.runs){
   assert.ok(!(run.routingWarnings||[]).some(m=>/diagonal|reverses/.test(m)),w.name);
   const first=run.corners[0],last=run.corners.at(-1);
   if(first){const v=first.start.map((n,i)=>n-a.point[i]);assert.ok(v[0]*a.direction[0]+v[1]*a.direction[1]>=5,w.name+' source straight lead');assert.ok(Math.abs(v[0]*a.direction[1]-v[1]*a.direction[0])<1e-5);}
   if(last){const v=last.end.map((n,i)=>n-b.point[i]);assert.ok(v[0]*b.direction[0]+v[1]*b.direction[1]>=5,w.name+' destination straight lead');assert.ok(Math.abs(v[0]*b.direction[1]-v[1]*b.direction[0])<1e-5);}
   routes.push({wireId:w.id,side:run.side,points:run.controlPoints,width:plan.spec.od*plan.spec.count+plan.spec.gap*(plan.spec.count-1),radius:plan.spec.centerRadius});
  }
 }
 const bundles=findWireBundles(routes.map(r=>({...r,points:r.points.slice(1,-1)})),{grid:12.7});
 assert.ok(bundles.length>0,'Dense board should still have usable shared bundles');
 for(const r of routes){
  const lane=rectilinearLanes(r.wireId,r.points,bundles,{referenceRoutes:routes,side:r.side});
  assert.ok(lane.slice(1).every((p,i)=>Math.abs(p[0]-lane[i][0])<1e-6||Math.abs(p[1]-lane[i][1])<1e-6),r.wireId);
 }
 const radii=bundleRadiusOverrides(routes,{grid:12.7});
 for(const w of project.wires.filter(w=>routed.has(w.id))){const a=pose(project,w.from),b=pose(project,w.to),base=routePlan(w,a.point,b.point,project.boards,'front','front',{project,library,fromDirection:a.direction,toDirection:b.direction}),bundled=routePlan(w,a.point,b.point,project.boards,'front','front',{project,library,fromDirection:a.direction,toDirection:b.direction,cornerRadii:radii.get(w.id)});
  assert.deepEqual(bundled.runs[0].controlPoints[0],base.runs[0].controlPoints[0]);
  assert.deepEqual(bundled.runs[0].controlPoints.at(-1),base.runs[0].controlPoints.at(-1));
  assert.deepEqual(w.points,[]);
  assert.deepEqual(bundled.violations,[],w.name);
  for(const c of bundled.runs[0].corners)if(!radii.get(w.id)?.has('front:'+c.vertex.map(n=>Number(n.toFixed(6))).join(','))){
   if(c.compound)assert.ok(c.radius>=base.spec.centerRadius-1e-5,'Compound curves honor the larger adjacent radius');
   else assert.ok(Math.abs(c.radius-base.spec.centerRadius)<1e-5,'Unshared bends retain their own radius');
  }
 }
});

test('Basic swerve loads as a complete, independently editable four-module example',()=>{
 const source=makeExample('basic-swerve').project;
 const project=validateProject(structuredClone(source),library);
 prepopulatePower(project,library);
 assert.equal(project.name,'Basic swerve');
 assert.equal(project.boards.length,6);
 assert.equal(project.parts.length,31);
 assert.equal(project.wires.length,36);
 assert.equal(project.trunks.length,5);
 assert.deepEqual(project,source);
 for(const w of project.wires){
  const a=endpoint(project,library,w.from),b=endpoint(project,library,w.to);
  const plan=w.harness?harnessRoutePlan(project,w,library):routePlan(w,a.position,b.position,project.boards,'front','front',{
   project,library,fromDirection:a.direction,toDirection:b.direction
  });
  assert.ok(plan.runs.length&&plan.runs.every(run=>!run.blocked),w.name);
  assert.deepEqual(plan.violations,[],w.name);
 }
 for(const t of project.trunks){
  const route=trunkRoute(project,t,{library});
  assert.equal(route.blocked,false);
  assert.deepEqual(route.violations,[]);
 }
 project.parts[0].name='Edited';
 assert.deepEqual(makeExample('basic-swerve').project,source);
});
