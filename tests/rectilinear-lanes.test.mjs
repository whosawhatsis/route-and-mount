import test from 'node:test';import assert from 'node:assert/strict';import {findWireBundles} from '../dist/wire-bundles.js';import {rectilinearLanes,snapBundleCoordinate} from '../dist/rectilinear-lanes.js';
const cardinal=p=>p.slice(1).every((q,i)=>Math.abs(q[0]-p[i][0])<1e-6||Math.abs(q[1]-p[i][1])<1e-6);
test('bundle lanes continue straight from corner to corner, including beyond each shared span',()=>{
 const routes=[{wireId:'a',side:'front',width:4,points:[[0,-30],[0,0],[20,0],[100,0],[100,100]]},
  {wireId:'b',side:'front',width:2,points:[[20,-30],[20,0],[75,0],[75,130]]}];
 const bundles=findWireBundles(routes),p=rectilinearLanes('a',routes[0].points,bundles,{referenceRoutes:routes});
 assert.ok(cardinal(p));assert.equal(p.length,4);
 assert.ok(Math.abs(p[1][1])>0);
 assert.equal(p[1][1],p[2][1]);
 assert.deepEqual([p[1][0],p[2][0]],[0,100]);
 assert.deepEqual(p[0],[0,-30]);assert.deepEqual(p.at(-1),[100,100]);
});

test('dragged wire runs snap to overlapping off-grid runs on the same board face',()=>{
 const run={id:'power',side:'front',axis:'x',from:[20,40],to:[120,40]},can={wireId:'can',side:'front',points:[[10,10],[10,43],[100,43],[100,80]]};
 assert.equal(snapBundleCoordinate(44,10,run,[can]),43);
 assert.equal(snapBundleCoordinate(44,10,run,[{...can,side:'back'}]),40);
});

test('an off-grid connector lead is a snap target and stays fixed when the other wire takes a lane',()=>{
 const lead={wireId:'lead',side:'front',width:4,points:[[10,43],[100,43],[100,80]]};
 const moving={wireId:'moving',side:'front',width:2,points:[[20,10],[20,43],[85,43],[85,90]]};
 const run={id:moving.wireId,side:'front',axis:'x',from:[20,40],to:[85,40]};
 assert.equal(snapBundleCoordinate(44,10,run,[lead]),43);
 assert.equal(snapBundleCoordinate(44,10,run,[{...lead,points:[...lead.points].reverse()}]),43);
 const routes=[lead,moving],bundles=findWireBundles(routes,{grid:10});
 assert.deepEqual(bundles.map(b=>b.wireIds),[['lead','moving']]);
 assert.deepEqual(rectilinearLanes('lead',lead.points,bundles,{referenceRoutes:routes}),lead.points);
 const lane=rectilinearLanes('moving',moving.points,bundles,{referenceRoutes:routes});
 assert.ok(cardinal(lane));
 assert.ok(Math.abs(lane[1][1]-43)>3);
 assert.equal(lane[1][1],lane[2][1]);
});

test('thin and thick wires follow concentric arcs around the same shared corner',async()=>{
 const {bundleRadiusOverrides}=await import('../dist/bundle-radius.js');
 const {roundedRoute}=await import('../dist/routing.js');
 const routes=[
  {wireId:'power',side:'front',width:8,radius:30,points:[[0,-90],[0,0],[100,0],[100,100],[190,100]]},
  {wireId:'can',side:'front',width:3,radius:8,points:[[210,85],[100,85],[100,0],[20,0],[20,-100]]}
 ];
 const bundles=findWireBundles(routes),shared=bundleRadiusOverrides(routes,{bundles});
 const curves=routes.map(route=>{
  const laneRadii=new Map(),points=rectilinearLanes(route.wireId,route.points,bundles,{
   side:route.side,referenceRoutes:routes,sharedRadii:shared.get(route.wireId),laneRadii
  });
  return roundedRoute(points,route.radius,{cornerRadii:laneRadii});
 });
 const bends=curves.map(curve=>curve.corners[1]);
 assert.ok(Math.hypot(...bends[0].center.map((n,i)=>n-bends[1].center[i]))<1e-6);
 assert.ok(bends[0].radius>=routes[0].radius&&bends[1].radius>=routes[0].radius);
 assert.ok(Math.abs(Math.abs(bends[0].radius-bends[1].radius)-6.1)<1e-6);
 assert.equal(curves[1].corners[0].radius,routes[1].radius,'an unshared corner keeps its own radius');
});

test('an inside Ethernet lane keeps its radius beside a shorter thin-wire bend',async()=>{
 const {bundleRadiusOverrides}=await import('../dist/bundle-radius.js');
 const {roundedRoute}=await import('../dist/routing.js');
 const thin={wireId:'thin',side:'front',width:3,radius:5,points:[[70,-55],[70,0],[100,0],[100,22],[150,22]]};
 const cable={wireId:'ethernet',side:'front',width:6,radius:24,points:[[0,-90],[0,0],[100,0],[100,100],[190,100]]};
 const routes=[thin,cable],bundles=findWireBundles(routes),shared=bundleRadiusOverrides(routes,{bundles});
 assert.ok(shared.get(cable.wireId).get('front:100,0').radius<cable.radius);
 const laneRadii=new Map();
 const points=rectilinearLanes(cable.wireId,cable.points,bundles,{
  referenceRoutes:routes,sharedRadii:shared.get(cable.wireId),laneRadii,minimumRadius:cable.radius
 });
 const curve=roundedRoute(points,cable.radius,{cornerRadii:laneRadii}),bend=curve.corners[1];
 assert.ok(bend.vertex[0]<100&&bend.vertex[1]>0,'Ethernet is the inside lane');
 assert.ok(bend.radius>=cable.radius-1e-6);
 assert.deepEqual(curve.violations,[]);
});
