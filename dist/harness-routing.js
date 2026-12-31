import {rawDefinition} from './custom-parts.js?v=12';
import {bankDefinition,circuitBreakouts} from './harness.js?v=49';
import {transform} from './geometry.js?v=63';
import {routePlan,wireSpec} from './routing.js?v=63';
import {nearestEdgeDirection} from './orthogonal.js?v=65';

// A trunk is one removable assembly. Only its board-side breakouts are physical
// XY routes; the gap between board drawings never supplies a cable measurement.
export function harnessWirePieces(project,wire){
 const mapping=circuitBreakouts(project,wire);if(!mapping)return[];
 const used=new Set(project.wires.map(w=>w.id));
 const piece=(section,from,to)=>{let id=`${wire.id}::breakout:${section}`;while(used.has(id))id+=':';used.add(id);const out={...structuredClone(wire),id,from:structuredClone(from),to:structuredClone(to),points:structuredClone(wire.harness[section+'Points']||[]),breaks:structuredClone(wire.harness[section+'Breaks']||[])};delete out.harness;delete out.routing;delete out.routeFailed;delete out.routeDiagnostic;if(wire.harness[section+'Routing'])out.routing=wire.harness[section+'Routing'];return out;};
 return[piece('from',wire.from,mapping.from),piece('to',mapping.to,wire.to)];
}
function pose(project,library,end){
 const part=project.parts.find(p=>p.id===end.part),board=project.boards.find(b=>b.id===part?.board);if(!part||!board)throw Error('Harness endpoint refers to a missing component or board.');
 const base=part.type==='connector-bank'?bankDefinition(part):rawDefinition(part,library);if(!base)throw Error(`Unknown component type ${part.type}.`);
 const w=part.w??base.w,h=part.h??base.h,back=part.side==='back',fx=x=>back?w-x*w/base.w:x*w/base.w;
 const def={...base,w,h,ports:base.ports.map(p=>({...p,x:fx(p.x),y:p.y*h/base.h,dx:back?-(p.dx||0):p.dx,dy:p.dy}))},port=def.ports.find(p=>p.id===end.port);if(!port)throw Error(`Harness connector ${end.port} does not exist.`);
 return{position:transform([port.x,port.y],board.x+part.x,board.y+part.y,part.angle||0),direction:transform(nearestEdgeDirection(port,def),0,0,part.angle||0),clearance:part.bank?.connectionType==='powerpole'?5:0,side:part.side||'front'};
}
export function harnessRoutePlan(project,wire,library,{cornerRadii,grid=project.gridSpacing||12.7}={}){
 const pieces=harnessWirePieces(project,wire);if(!pieces.length)throw Error('Circuit is not grouped through a harness trunk.');
 const trunk=project.trunks.find(t=>t.id===wire.harness.trunk),plans=pieces.map((piece,i)=>{const from=pose(project,library,piece.from),to=pose(project,library,piece.to),section=i?'to':'from';return{section,wire:piece,plan:routePlan(piece,from.position,to.position,project.boards,from.side,to.side,{fromDirection:from.direction,toDirection:to.direction,fromClearance:from.clearance,toClearance:to.clearance,grid,cornerRadii,project,library})};});
 const breakoutLength=plans.reduce((n,p)=>n+p.plan.knownLength,0),trunkPhysicalLength=Number.isFinite(trunk.lengthMM)&&trunk.lengthMM>0?trunk.lengthMM:null;
 return{spec:wireSpec(wire),runs:plans.flatMap(({section,wire:piece,plan})=>plan.runs.map(run=>({...run,section,fromEndpoint:piece.from,toEndpoint:piece.to,pointCount:piece.points.length}))),segments:plans.flatMap(({section,plan})=>plan.segments.map(s=>({...s,section}))),violations:plans.flatMap(({section,plan})=>plan.violations.map(v=>({...v,section}))),sideMismatch:plans.some(p=>p.plan.sideMismatch),hasVias:plans.some(p=>p.plan.hasVias),viaLength:plans.reduce((n,p)=>n+p.plan.viaLength,0),unknown:trunkPhysicalLength===null||plans.some(p=>p.plan.unknown),knownLength:breakoutLength+(trunkPhysicalLength??0),breakoutLength,trunkPhysicalLength,trunkSlack:trunk.slack||0,pieces:plans,lengthBasis:'Measured board-side breakouts plus specified physical trunk length; board drawing separation excluded'};
}
