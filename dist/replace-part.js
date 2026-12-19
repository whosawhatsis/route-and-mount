import {connectionClasses,portsCompatible} from './connections.js?v=12';
import {canCapabilities} from './can-devices.js?v=16';

function role(port){
 if(port.role)return port.role;
 if(port.kind!=='power')return;
 if(port.id==='motor'||/motor output/i.test(port.label))return port.id==='motor'&&!/output|phase/i.test(port.label)?'input':'output';
 if(port.id==='power'||/power input|supply input/i.test(port.label))return 'input';
}

function conductorCount(port){
 return port.conductors??(port.kind==='ethernet'?8:port.kind==='power'||port.kind==='can'?2:1);
}

export function replacementPorts(project,part,oldDef,nextDef){
 const requirements=new Map(),classes=connectionClasses(nextDef);
 const add=(end,wire,source)=>{
  if(end?.part!==part.id)return true;
  const required=source&&wire.fromClass?.class;
  if(required&&!classes.some(c=>(required==='breaker-compatible'?c.kind==='power':c.id===required)&&(!wire.breakerAmps||c.maxCurrent>=wire.breakerAmps)))return false;
  if(!end.port)return !!required;
  const previous=requirements.get(end.port)||[];
  previous.push({required,amps:source?wire.breakerAmps:undefined});
  requirements.set(end.port,previous);
  return true;
 };
 for(const wire of project.wires)if(!add(wire.from,wire,true)||!add(wire.to,wire,false))return null;
 for(const stub of project.externalConnections||[])if(!add(stub.local,stub,stub.direction==='from'))return null;
 const choices=new Map();
 for(const [id,uses] of requirements){
  const old=oldDef.ports.find(p=>p.id===id);
  if(!old)return null;
  const oldRole=role(old),oldCount=conductorCount(old);
  const options=nextDef.ports.filter(p=>{
   if(p.unresolved||!portsCompatible(old,p)||conductorCount(p)!==oldCount)return false;
   const nextRole=role(p);
   if(oldRole&&oldRole!=='bidirectional'&&nextRole!==oldRole)return false;
   if(old.kind==='signal'&&old.connector&&old.connector!==p.connector)return false;
   return uses.every(({required,amps})=>!required&&!amps||classes.some(c=>c.ports.includes(p.id)&&
    (!required||required==='breaker-compatible'||c.id===required)&&(!amps||c.maxCurrent>=amps)));
  });
  options.sort((a,b)=>Number(b.id===id)-Number(a.id===id));
  choices.set(id,options.map(p=>p.id));
 }
 const assigned=new Map();
 function assign(old,seen){
  for(const next of choices.get(old)){
   if(seen.has(next))continue;
   seen.add(next);
   if(!assigned.has(next)||assign(assigned.get(next),seen)){assigned.set(next,old);return true;}
  }
  return false;
 }
 for(const id of [...choices.keys()].sort((a,b)=>choices.get(a).length-choices.get(b).length)){
  if(!assign(id,new Set()))return null;
 }
 return new Map([...assigned].map(([next,old])=>[old,next]));
}

export function replacePart(project,part,type,nextDef,oldDef,ports){
 const next=structuredClone(project),replacement=next.parts.find(p=>p.id===part.id);
 replacement.type=type;
 if(part.name===oldDef.name)replacement.name=nextDef.name;
 for(const field of ['w','h','legacyPortIds','switch','breakerTerminals','mounting'])delete replacement[field];
 const cap=canCapabilities(nextDef,type);
 if(!cap.addressable){delete replacement.canId;delete replacement.canBus;}
 else if(replacement.canId!==undefined&&(replacement.canId<cap.minId||replacement.canId>cap.maxId))delete replacement.canId;
 const remap=end=>{
  if(end?.part===part.id&&ports.has(end.port))end.port=ports.get(end.port);
 };
 const names=new Map(project.parts.map(p=>[p.id,p.name]));
 for(const wire of next.wires){
  if(wire.from.part!==part.id&&wire.to.part!==part.id)continue;
  const from=names.get(wire.from.part),to=names.get(wire.to.part);
  if(from&&to&&wire.name===`${from} to ${to}`){
   wire.name=`${wire.from.part===part.id?replacement.name:from} to ${wire.to.part===part.id?replacement.name:to}`;
  }
  remap(wire.from);remap(wire.to);
  delete wire.routing;delete wire.routeFailed;delete wire.routeDiagnostic;
  if(wire.harness){delete wire.harness.fromRouting;delete wire.harness.toRouting;}
  if(wire.bankBreakout)delete wire.bankBreakout.routing;
 }
 for(const stub of next.externalConnections||[])remap(stub.local);
 return next;
}
