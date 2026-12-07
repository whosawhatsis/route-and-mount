import {gaugeAllowed,protectionType} from './fuse-rules.js?v=11';
import {rawDefinition} from './custom-parts.js?v=11';
import {bankDefinition} from './harness.js?v=11';
import {connectionClasses,portsCompatible} from './connections.js?v=11';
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
export function moveWireEnd(source,library,{wireId,end,target}){
 const project=structuredClone(source),wire=project.wires.find(w=>w.id===wireId);if(!wire||!['from','to'].includes(end))throw Error('Choose an existing wire end.');
 const error=terminationError(project,library,wire,end,target);if(error)throw Error(error);
 const old={...wire[end]},occupants=endpointOccupants(project,target,wire.id);if(occupants.length>1)throw Error('Multiple wires occupy this connector; select the intended wire first.');
 let pickedUp=null;
 if(occupants.length){const next=occupants[0],displaced=project.wires.find(w=>w.id===next.wire),error=terminationError(project,library,displaced,next.end,old);if(error)throw Error('Cannot exchange endpoints: '+error);displaced[next.end]=old;pickedUp=next;}
 wire[end]={...target};if(wire.fromClass&&end==='from')wire.fromClass.part=target.part;
 return{project,pickedUp};
}
