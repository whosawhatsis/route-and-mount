import {endpoint} from './orthogonal.js?v=12';
import {gaugeAllowed,protectionType} from './fuse-rules.js?v=12';
import {rawDefinition} from './custom-parts.js?v=12';
import {bankDefinition} from './harness.js?v=12';
import {connectionClasses,portsCompatible} from './connections.js?v=12';
const same=(a,b)=>a?.part===b?.part&&a?.port===b?.port;
function info(project,library,end){const part=project.parts.find(p=>p.id===end?.part);if(!part)return{};const def=part.type==='connector-bank'?bankDefinition(part):rawDefinition(part,library),port=def.ports.find(p=>p.id===end.port);return{part,def,port,cls:connectionClasses(def).find(c=>c.ports.includes(end.port))};}
export function endpointOccupants(project,end,exclude){return project.wires.flatMap(w=>w.id===exclude?[]:['from','to'].filter(k=>same(w[k],end)).map(k=>({wire:w.id,end:k})));}
export function terminationError(project,library,wire,end,target){
 const other=wire[end==='from'?'to':'from'],a=info(project,library,other),b=info(project,library,target),old=info(project,library,wire[end]);
 if(!b.port||b.port.unresolved||b.port.protocol==='trunk')return 'Choose a real circuit connector.';
 if(same(other,target)||other?.part===target.part)return 'Choose a different component.';
 if(!portsCompatible(a.port,b.port))return 'Connector signal types or protocols do not match.';
 if(a.cls&&b.cls)return 'Two distribution outputs cannot terminate the same circuit.';
 if(a.port.role&&a.port.role===b.port.role)return 'Choose an input and output, not matching directions.';
 if(wire.harness&&old.part?.board!==b.part.board)return 'Detach the trunk before moving its endpoint to another board.';
 if(b.cls){if(wire.awg&&!gaugeAllowed(wire.awg,wire.breakerAmps,protectionType(b.part.type,target.port)))return 'Wire gauge is too small for the protection at this output.';if(wire.breakerAmps&&b.cls.maxCurrent&&wire.breakerAmps>b.cls.maxCurrent)return 'The fuse exceeds this output rating.';
  if(wire.fromClass?.class&&wire.fromClass.class!=='breaker-compatible'&&end==='from'&&b.cls.id!==wire.fromClass.class)return 'Keep this circuit in its assigned output class.';
  if(wire.policy&&old.cls&&old.cls.id!==b.cls.id)return 'Keep the required power feed in its protected class.';
 }else if(old.cls&&end==='from')return 'A protected source must remain on a distribution output.';
 return null;
}
// Move the elbow at the end of a parallel connector lead. The next run
// keeps its axis, and all subsequent control points stay where they are.
export function relocateWireEnd(project,library,wire,end,target){
 const points=wire.harness?(end==='from'?wire.harness.fromPoints:wire.harness.toPoints):wire.points;
 const breaks=wire.harness?(end==='from'?wire.harness.fromBreaks:wire.harness.toBreaks):wire.breaks;
 const index=end==='from'?0:(points?.length??0)-1;
 const first=points?.[index];
 if(first?.type==='waypoint'&&!breaks?.includes(end==='from'?0:points.length)&&wire[end]?.port&&project.boards?.length){
  const old=endpoint(project,library,wire[end]),next=endpoint(project,library,target);
  const axis=Math.abs(old.direction[0])<1e-6?1:Math.abs(old.direction[1])<1e-6?0:-1;
  if(axis>=0&&Math.abs(old.direction[axis]-next.direction[axis])<1e-6){
   const along=axis?'y':'x',across=axis?'x':'y';
   if(Math.abs(first[across]-old.position[1-axis])<1e-6&&
     (first[along]-old.position[axis])*old.direction[axis]>0&&
     (first[along]-next.position[axis])*next.direction[axis]>0){
    const step=end==='from'?1:-1;
    for(let i=index;i>=0&&i<points.length;i+=step){
     const point=points[i];
     if(point.type!=='waypoint'||Math.abs(point[across]-old.position[1-axis])>=1e-6)break;
     if(i!==index&&breaks?.includes(end==='from'?i:i+1))break;
     point[across]=next.position[1-axis];
    }
   }
  }
 }
 wire[end]={...target};
 if(end==='from'&&wire.fromClass)wire.fromClass.part=target.part;
}
export function moveWireEnd(source,library,{wireId,end,target}){
 const project=structuredClone(source),wire=project.wires.find(w=>w.id===wireId);if(!wire||!['from','to'].includes(end))throw Error('Choose an existing wire end.');
 const error=terminationError(project,library,wire,end,target);if(error)throw Error(error);
 const old={...wire[end]},occupants=endpointOccupants(project,target,wire.id);if(occupants.length>1)throw Error('Multiple wires occupy this connector; select the intended wire first.');
 let pickedUp=null;
 if(occupants.length){const next=occupants[0],displaced=project.wires.find(w=>w.id===next.wire),error=terminationError(project,library,displaced,next.end,old);if(error)throw Error('Cannot exchange endpoints: '+error);relocateWireEnd(project,library,displaced,next.end,old);pickedUp=next;}
 relocateWireEnd(project,library,wire,end,target);
 return{project,pickedUp};
}
