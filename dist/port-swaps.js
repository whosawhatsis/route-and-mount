import {relocateWireEnd} from './endpoint-editing.js?v=56';
import {rawDefinition} from './custom-parts.js?v=12';
import {bankDefinition} from './harness.js?v=14';
import {connectionClasses,portsCompatible} from './connections.js?v=12';
const definition=(p,library)=>p.type==='connector-bank'?bankDefinition(p):rawDefinition(p,library);
const partFor=(project,id)=>{const p=project.parts.find(p=>p.id===id);if(!p)throw Error('Unknown component: '+id);return p;};
const primaryClass=(d,id)=>connectionClasses(d).find(c=>c.ports.includes(id)&&!['protected-unswitched','breaker-compatible'].includes(c.id));
function sameGroup(d,a,b){if(!a||!b||a.unresolved||b.unresolved||!portsCompatible(a,b))return false;if(a.role&&b.role&&a.role!==b.role)return false;if(a.equivalenceGroup||b.equivalenceGroup)return !!a.equivalenceGroup&&a.equivalenceGroup===b.equivalenceGroup;const c=primaryClass(d,a.id);return !!c&&c.ports.includes(b.id);}
export function equivalentPorts(project,library,partId,portId){
 const part=partFor(project,partId),d=definition(part,library);if(!d)throw Error('Unknown component type: '+part.type);const source=d.ports.find(p=>p.id===portId);if(!source||source.unresolved)throw Error('Choose a live component port.');
 return d.ports.filter(p=>p.id===source.id||sameGroup(d,source,p)).map(p=>structuredClone(p));
}
function validateMove(project,library,wire,end,target,d){
 const other=wire[end==='from'?'to':'from'],part=partFor(project,other.part),otherDef=definition(part,library),op=otherDef.ports.find(p=>p.id===other.port&&!p.unresolved);
 if(op&&!portsCompatible(target,op))throw Error('The replacement port has an incompatible connector protocol.');
 if(target.kind!==wire.kind)throw Error('The replacement port does not carry this connection type.');
 const cls=primaryClass(d,target.id);
 if(wire.kind==='power'&&cls){if(!Number.isFinite(wire.breakerAmps)||!Number.isFinite(cls.maxCurrent)||wire.breakerAmps>cls.maxCurrent||wire.currentA!==undefined&&wire.currentA>cls.maxCurrent||wire.voltage!==undefined&&cls.voltage!==undefined&&wire.voltage!==cls.voltage)throw Error('The replacement output does not meet the branch breaker, current or voltage rating.');const otherCategory=otherDef.category;if(cls.supportsActuators===false&&['Motor control','Motors','Servo power','Servo','Actuators','Pneumatics'].includes(otherCategory))throw Error('The replacement output is not suitable for an actuator.');}
 if(end==='from'&&wire.fromClass){const requested=wire.fromClass.class;if(requested!=='breaker-compatible'&&!connectionClasses(d).some(c=>c.id===requested&&c.ports.includes(target.id)))throw Error('The replacement port violates the selected or required feed class.');}
 if(end==='from'&&wire.policy&&/radio|vh109|systemcore/i.test(wire.policy.id||'')){const protectedClass=connectionClasses(d).find(c=>c.id==='protected-unswitched');if(protectedClass&&!protectedClass.ports.includes(target.id))throw Error('The required feed must remain on a protected unswitched output.');}
}
export function swapEquivalentPort(source,library,{wireId,end,port}){
 if(!['from','to'].includes(end))throw Error('Choose the from or to endpoint.');const project=structuredClone(source),wire=project.wires.find(w=>w.id===wireId);if(!wire)throw Error('Unknown connection: '+wireId);const endpoint=wire[end];if(!endpoint?.port)throw Error('Assign the endpoint before swapping its port.');
 const part=partFor(project,endpoint.part),d=definition(part,library),old=endpoint.port,choices=equivalentPorts(project,library,part.id,old),target=choices.find(p=>p.id===port);if(!target)throw Error('Replacement port is not electrically equivalent to the current port.');
 const report={wireId,end,from:old,to:port,swapped:[]};if(old===port)return{project,report};
 validateMove(project,library,wire,end,target,d);
 const occupants=project.wires.flatMap(w=>['from','to'].filter(e=>w[e]?.part===part.id&&w[e].port===port).map(e=>({wire:w,end:e})));
 if(occupants.length>1)throw Error('Multiple connections occupy the replacement port; resolve them before swapping.');
 if(occupants.length){const occupied=occupants[0];if(occupied.wire.id===wire.id)throw Error('Cannot swap two endpoints of the same connection.');const original=d.ports.find(p=>p.id===old);validateMove(project,library,occupied.wire,occupied.end,original,d);relocateWireEnd(project,library,occupied.wire,occupied.end,{part:part.id,port:old});report.swapped.push({wireId:occupied.wire.id,end:occupied.end,from:port,to:old});}
 relocateWireEnd(project,library,wire,end,{part:part.id,port});return{project,report};
}
