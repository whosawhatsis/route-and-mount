import test from 'node:test';
import assert from 'node:assert/strict';
import {moveRouteWithParts} from '../dist/route-editing.js';
import {applyBatteryFeed,batteryEndpointError} from '../dist/battery-feeds.js';
import {autorouteProject,endpoint,solveImplicit} from '../dist/orthogonal.js';
import {terminationError} from '../dist/endpoint-editing.js';
import {wireSpec} from '../dist/routing.js';
import {library} from '../dist/library.js';

test('perpendicular motion carries the first corner and forward motion pushes it only at the radius limit',()=>{
 const points=[[0,0],[40,0],[40,50],[110,50],[110,90]];
 const move=delta=>moveRouteWithParts(points,{delta,fromDirection:[1,0],minLead:10});
 assert.deepEqual(move([0,20]).slice(1),[[40,20],[40,50],[110,50],[110,90]]);
 assert.deepEqual(move([20,0]),points);
 assert.deepEqual(move([36,0]).slice(1),[[46,0],[46,50],[110,50],[110,90]]);
 assert.deepEqual(moveRouteWithParts(points,{delta:[7,8],selected:[2,3]}).slice(2,4),[[47,58],[117,58]]);
});

test('both battery sizes enforce single-conductor polarity, path, and gauge through the main breaker',()=>{
 for(const [type,awg] of [['battery-sb50','6'],['battery-sb120','4']]){
  const ends=(part,port)=>({part,port});
  const positive=ends('battery','positive'),negative=ends('battery','negative'),line=ends('breaker','in'),load=ends('breaker','out');
  const supply=ends('pdh','battery-positive'),ground=ends('pdh','battery-negative');
  const project={parts:[{id:'battery',type},{id:'breaker',type:'breaker',breakerTerminals:'in-is-line'},{id:'pdh',type:'pdh'}],
   wires:[[positive,line],[load,supply],[negative,ground]].map(([from,to])=>({from,to,kind:'power',awg:'12'}))};
  assert.deepEqual(library[type].ports.map(p=>[p.polarity,p.connector,p.conductors]),[['+','pigtail',1],['−','pigtail',1]]);
  assert.match(batteryEndpointError(project,positive,supply),/LINE/);
  assert.match(batteryEndpointError(project,negative,line),/directly/);
  assert.match(batteryEndpointError(project,line,supply),/LOAD/);
  for(const [a,b] of [[ground,line],[ground,load],[ground,supply]]){
   assert.match(batteryEndpointError(project,a,b),/main breaker LOAD|battery connector negative/);
   assert.match(batteryEndpointError(project,b,a),/main breaker LOAD|battery connector negative/);
  }
  assert.equal(batteryEndpointError(project,ground,negative),null);
  const unassigned=structuredClone(project);
  delete unassigned.parts[1].breakerTerminals;
  assert.match(terminationError(unassigned,library,project.wires[0],'from',supply),/same polarity on a battery connector/);
  assert.match(terminationError(unassigned,library,project.wires[1],'to',positive),/same polarity on power distribution/);
  for(const [i,wire] of project.wires.entries()){
   assert.equal(batteryEndpointError(project,wire.from,wire.to),null);
   applyBatteryFeed(project,wire);
   assert.equal(wire.awg,awg);assert.equal(wireSpec(wire).count,1);
   assert.deepEqual(wireSpec(wire).colors,[i===2?'#18212b':'#ed625e']);
  }
 }
});


test('battery feeds can route around the edge of their board when clearance inside is too tight',()=>{
 const project={
  boards:[{id:'b',x:0,y:0,outline:[[0,0],[410,0],[410,300],[0,300]]}],
  parts:[
   {id:'battery',type:'battery-sb50',board:'b',x:60,y:90,angle:0},
   {id:'pdh',type:'pdh',board:'b',x:170,y:170,angle:0},
   {id:'breaker',type:'breaker',board:'b',x:170,y:20,angle:0,breakerTerminals:'in-is-line'}
  ],
  wires:[
   ['battery','positive','breaker','in'],
   ['battery','negative','pdh','battery-negative'],
   ['breaker','out','pdh','battery-positive']
  ].map(([a,b,c,d],i)=>({id:String(i),kind:'power',from:{part:a,port:b},to:{part:c,port:d},points:[]}))
 };
 project.wires.forEach(w=>applyBatteryFeed(project,w));
 const {project:routed,report}=autorouteProject(project,library,{grid:12.7,clearance:2,direct:true,bundle:false});
 assert.deepEqual(report.failed,[]);
 assert.ok(routed.wires.every(w=>w.routing==='orthogonal'&&w.awg==='6'&&w.construction==='single'));
 const wire=routed.wires[1];
 const path=solveImplicit(wire,endpoint(routed,library,wire.from),endpoint(routed,library,wire.to),{project:routed,library});
 assert.ok(path.points.some(p=>p[0]>410));
});
