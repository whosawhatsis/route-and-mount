import {rawDefinition} from './custom-parts.js?v=12';
import {canCapabilities,validateCANSettings} from './can-devices.js?v=14';
import {bankDefinition,circuitBreakouts,createTrunk} from './harness.js?v=31';
import {connectionClasses,portsCompatible,breakerRatings,buildConnections} from './connections.js?v=54';
import {autorouteProject,endpoint} from './orthogonal.js?v=56';
import {overlap,rectangle,transform} from './geometry.js?v=12';
import {harnessWirePieces} from './harness-routing.js?v=53';
const clone=x=>structuredClone(x),fail=m=>{throw Error(m);};
const text=(v,label)=>{if(typeof v!=='string'||!v.trim()||v.length>120)fail(`${label} must contain 1–120 characters.`);return v;};
const finite=(v,label)=>{if(!Number.isFinite(v)||Math.abs(v)>1e6)fail(`${label} must be a finite coordinate within ±1,000,000 mm.`);return v;};
const def=(p,library)=>p.type==='connector-bank'?bankDefinition(p):rawDefinition(p,library);
const allIds=p=>new Set([...p.boards,...p.parts,...p.wires,...(p.trunks||[]),...(p.externalConnections||[])].map(x=>x.id));
function allocator(p){const used=allIds(p);return(prefix,explicit)=>{prefix=prefix.slice(0,105);let value=explicit||prefix,i=2;while(!explicit&&used.has(value))value=`${prefix}-${i++}`;text(value,'ID');if(used.has(value))fail(`ID ${value} already exists.`);used.add(value);return value;};}
function movePoints(points,oldBoard,newBoard,dx,dy){
 return(points||[]).map(n=>{
  if(Array.isArray(n))return[n[0]+dx,n[1]+dy];
  const point=clone(n);
  if(point.board===oldBoard)point.board=newBoard;
  if(point.type!=='via'){
   point.x+=dx;point.y+=dy;
   if(point.leadTurn)point.leadTurn=[point.leadTurn[0]+dx,point.leadTurn[1]+dy];
   if(point.leadMerge)point.leadMerge+=`:${newBoard}`;
  }
  return point;
 });
}
const portFor=(p,library,end)=>def(p,library)?.ports.find(t=>t.id===end.port&&!t.unresolved);
export function validateExternalConnections(project,library){
 const items=project.externalConnections||[];if(!Array.isArray(items)||items.length>3000)fail('External connections must be an array of at most 3,000 stubs.');
 const used=new Set([...project.boards,...project.parts,...project.wires,...(project.trunks||[])].map(x=>x.id));
 for(const s of items){text(s.id,'External connection ID');if(used.has(s.id))fail(`Duplicate external connection ID ${s.id}.`);used.add(s.id);text(s.name,'External connection name');if(!['power','can','ethernet','signal'].includes(s.kind)||!['from','to'].includes(s.direction)||!['6','10','12','14','16','18','20','22','24'].includes(String(s.awg)))fail('Invalid external connection type, direction or gauge.');if(s.construction!==undefined&&!['single','pair','twisted','triple'].includes(s.construction))fail('Invalid external construction.');if(s.breakerAmps!==undefined&&!breakerRatings.includes(s.breakerAmps))fail('Invalid external branch breaker.');
  const p=project.parts.find(p=>p.id===s.local?.part);if(!p)fail('External connection local component is missing.');const d=def(p,library),port=portFor(p,library,s.local);
  if(!port){if(s.local.port!==undefined||s.direction!=='from'||s.kind!=='power'||!s.fromClass||s.fromClass.part!==p.id||!s.breakerAmps)fail('External connection needs a live local port or pending power output class.');const classes=connectionClasses(d);if(!classes.some(c=>c.kind==='power'&&c.maxCurrent>=s.breakerAmps&&(s.fromClass.class==='breaker-compatible'||c.id===s.fromClass.class)))fail('External output class is not breaker-compatible.');}
  else if(port.kind!==s.kind)fail('External connection kind differs from its local port.');
  if(s.localBank!==undefined){const b=project.parts.find(p=>p.id===s.localBank.part);const bp=b&&portFor(b,library,s.localBank);if(!b||b.type!=='connector-bank'||b.board!==p.board||!bp||bp.kind!==s.kind||String(bp.awg)!==String(s.awg)||!s.breakout||!Array.isArray(s.breakout.points)||!Array.isArray(s.breakout.breaks))fail('External bank breakout is invalid.');if(s.breakout.points.length>1000)fail('External breakout has too many points.');for(const n of s.breakout.points){if(!n||!['waypoint','via'].includes(n.type))fail('External breakout point is invalid.');finite(n.x,'Breakout X');finite(n.y,'Breakout Y');if(n.type==='via'&&(!project.boards.some(b=>b.id===n.board)||!Number.isFinite(n.diameter)||n.diameter<=0||n.diameter>500))fail('External breakout pass-through is invalid.');}if(s.breakout.breaks.some(i=>!Number.isInteger(i)||i<0||i>s.breakout.points.length)||s.breakout.routing!==undefined&&s.breakout.routing!=='orthogonal')fail('External breakout routing is invalid.');}
  if(s.fromClass!==undefined&&(s.direction!=='from'||s.fromClass.part!==p.id||typeof s.fromClass.class!=='string'))fail('Invalid external output class.');
  if(!s.originalRemote||typeof s.originalRemote.part!=='string'||(s.originalRemote.port!==undefined&&typeof s.originalRemote.port!=='string'))fail('External connection needs its original remote descriptor.');
  if(s.cable!==undefined&&(s.cable.protocol!=='cannect'||s.cable.conductors!==8||typeof s.cable.type!=='string'))fail('Invalid external cable descriptor.');
 }
 return project;
}
export function duplicateBoard(source,library,options){
 let p=clone(source);const original=p.boards.find(b=>b.id===options.boardId);if(!original)fail('Choose an existing board to duplicate.');
 if(p.boards.length>=100)fail('Project already has 100 boards.');const allocate=allocator(p),board=clone(original);board.id=allocate(original.id+'-copy',options.id);board.name=text(options.name??(original.name.slice(0,115)+' copy'),'Board name');
 const xs=original.outline.map(q=>q[0]);board.x=finite(options.x??Math.max(...p.boards.flatMap(b=>b.outline.map(q=>b.x+q[0])))+50-Math.min(...xs),'Board X');board.y=finite(options.y??original.y,'Board Y');const dx=board.x-original.x,dy=board.y-original.y;
 const offset=options.canIdOffset;if(offset!==undefined&&(!Number.isInteger(offset)||Math.abs(offset)>62))fail('CAN ID offset must be an integer from −62 to 62.');
 const report={boardId:board.id,parts:[],wires:[],external:[],canIds:[],assignedPower:[],trunks:[]},parts=source.parts.filter(q=>q.board===original.id),map=new Map(),wireMap=new Map(),usedCan=new Map();
 for(const part of p.parts)if(Number.isInteger(part.canId)){const bus=part.canBus?.trim()||'CAN';if(!usedCan.has(bus))usedCan.set(bus,new Set());usedCan.get(bus).add(part.canId);}
 for(const old of parts){const part=clone(old);part.id=allocate(old.id+'-copy');part.board=board.id;map.set(old.id,part.id);if(canCapabilities(def(old,library),old.type).fixedCanId!==undefined){part.canId=canCapabilities(def(old,library),old.type).fixedCanId;}else if(canCapabilities(def(old,library),old.type).addressable){validateCANSettings(old,library);const caps=canCapabilities(def(old,library),old.type),bus=old.canBus?.trim()||caps.defaultBus;if(!usedCan.has(bus))usedCan.set(bus,new Set());const used=usedCan.get(bus);let next=offset===undefined?Array.from({length:caps.maxId-caps.minId+1},(_,i)=>i+caps.minId).find(n=>!used.has(n)):(old.canId??0)+offset;if(next===undefined||next<caps.minId||next>caps.maxId||used.has(next))fail(`No free CAN ID for ${old.name} on ${bus}; choose another offset or free an ID.`);part.canId=next;used.add(next);report.canIds.push({part:part.id,sourcePart:old.id,from:old.canId??null,to:next,bus});}p.parts.push(part);report.parts.push(part.id);}
 const localPoints=points=>movePoints(points,original.id,board.id,dx,dy).map(point=>{
  if(point.bundlePoint){const mapped=map.get(point.bundlePoint);if(mapped)point.bundlePoint=mapped;else delete point.bundlePoint;}
  return point;
 });
 const addStub=(old,local,direction,remote)=>{const s={id:allocate(old.id+'-external-copy'),name:(old.name||old.id).slice(0,120),kind:old.kind,awg:String(old.awg),local:{...clone(local),part:map.get(local.part)},direction,originalRemote:clone(remote)};for(const key of ['construction','breakerAmps','colors','od','bendRadius','slack','cable','currentA','voltage','policy'])if(old[key]!==undefined)s[key]=clone(old[key]);if(direction==='from'&&old.fromClass)s.fromClass={...clone(old.fromClass),part:s.local.part};if(direction==='to'&&(old.fromClass||old.sourceClass))s.sourceClass=clone(old.fromClass||old.sourceClass);if(old.harness){const ends=circuitBreakouts(source,old),bank=direction==='from'?ends.from:ends.to,section=direction==='from'?'from':'to';s.localBank={...bank,part:map.get(bank.part)};s.breakout={points:movePoints(old.harness[section+'Points'],original.id,board.id,dx,dy),breaks:clone(old.harness[section+'Breaks']||[]),...(old.harness[section+'Routing']?{routing:old.harness[section+'Routing']}:{})};s.originalTrunk=old.harness.trunk;}else if(old.localBank){s.localBank={...clone(old.localBank),part:map.get(old.localBank.part)};s.breakout={...clone(old.breakout),points:movePoints(old.breakout?.points,original.id,board.id,dx,dy)};s.originalTrunk=old.originalTrunk;s.inlineBreakout=old.inlineBreakout;}else if(!old.breaks?.length&&old.points){
  const ordered=direction==='to'?old.points:[...old.points].reverse();
  const cut=ordered.findIndex(n=>n.bundlePoint&&map.has(n.bundlePoint)&&
   source.parts.find(p=>p.id===n.bundlePoint)?.inlineConnector?.wireIds.includes(old.id));
  if(cut>=0){
   const bank=source.parts.find(p=>p.id===ordered[cut].bundlePoint),index=bank.inlineConnector.wireIds.indexOf(old.id),slot=bank.bank.slots.find((slot,i)=>
    bank.inlineConnector.slotIds?slot.id===bank.inlineConnector.slotIds[index]:i===index);
   if(slot){
    const localNodes=ordered.slice(cut+1).filter(n=>n.x!==ordered[cut].x||n.y!==ordered[cut].y);
    s.localBank={part:map.get(bank.id),port:slot.id+'-in'};
    const points=localPoints(direction==='to'?localNodes:localNodes.reverse());
    for(const point of points)if(point.type==='waypoint')point.board=board.id;
    s.breakout={points,breaks:[]};
    s.inlineBreakout=true;
   }
  }
 }p.externalConnections??=[];p.externalConnections.push(s);report.external.push(s.id);};
 for(const old of source.wires){const a=map.has(old.from.part),b=map.has(old.to.part);if(a&&b){const w=clone(old);w.id=allocate(old.id+'-copy');wireMap.set(old.id,w.id);w.from.part=map.get(old.from.part);w.to.part=map.get(old.to.part);if(w.fromClass)w.fromClass.part=w.from.part;w.points=localPoints(w.points);if(w.bankBreakout){w.bankBreakout.bank=map.get(w.bankBreakout.bank)||w.bankBreakout.bank;w.bankBreakout.points=movePoints(w.bankBreakout.points,original.id,board.id,dx,dy);}delete w.harness;delete w.routeFailed;delete w.routeDiagnostic;p.wires.push(w);report.wires.push(w.id);}else if(a||b)addStub(old,a?old.from:old.to,a?'from':'to',a?old.to:old.from);}
 for(const old of source.trunks||[])if(map.has(old.fromBank)&&map.has(old.toBank)&&old.wireIds.every(id=>wireMap.has(id))){const trunk=clone(old);trunk.id=allocate(old.id+'-copy');trunk.fromBank=map.get(old.fromBank);trunk.toBank=map.get(old.toBank);trunk.wireIds=old.wireIds.map(id=>wireMap.get(id));trunk.points=movePoints(old.points,original.id,board.id,dx,dy);if(old.inlineOriginalPoints)trunk.inlineOriginalPoints=movePoints(old.inlineOriginalPoints,original.id,board.id,dx,dy);p.trunks??=[];p.trunks.push(trunk);for(const oldId of old.wireIds){const oldWire=source.wires.find(w=>w.id===oldId),wire=p.wires.find(w=>w.id===wireMap.get(oldId));wire.harness={...clone(oldWire.harness),trunk:trunk.id};for(const section of ['from','to'])wire.harness[section+'Points']=movePoints(oldWire.harness[section+'Points'],original.id,board.id,dx,dy);}}
 for(const old of source.externalConnections||[])if(map.has(old.local.part))addStub(old,old.local,old.direction,old.originalRemote);
 p.boards.push(board);
 const assignedSlots=assignCopiedPower(p,library,report);
 for(const old of parts.filter(part=>part.type==='connector-bank')){
  const part=p.parts.find(part=>part.id===map.get(old.id)),slots=assignedSlots.get(part.id)??new Map();
  for(const [i,id] of (old.inlineConnector?.wireIds??[]).entries()){
   const copied=wireMap.get(id),slot=old.inlineConnector.slotIds?.[i]??old.bank.slots[i]?.id;
   if(copied&&slot)slots.set(slot,copied);
  }
  const slotIds=part.bank.slots.map(s=>s.id).filter(id=>slots.has(id));
  if(slotIds.length)part.inlineConnector={wireIds:slotIds.map(id=>slots.get(id)),...(slotIds.length<part.bank.slots.length?{slotIds}:{})};
  else delete part.inlineConnector;
 }
 if(p.parts.length>1000||p.wires.length>3000)fail('Duplicated module exceeds project component or wire limits.');
 const completed=completeCopiedTrunks(p,library,{bankIds:report.parts});
 p=completed.project;report.trunks=completed.trunks;
 validateExternalConnections(p,library);return{project:p,report};

}
function powerInput(d,p){if(connectionClasses(d).length||/batter(?:y|ies)/i.test(`${d.category||''} ${d.name||''}`))return false;if(['input','power-input'].includes(p.role)||p.direction==='input')return true;return /^(power|power-in|power-input|input|vin|v-in|bridge|12v-in|24v-in)$/i.test(p.id)||/(?:power|supply|voltage|12v|24v)\s*(?:input|in)\b/i.test(p.label||'');}
function world(project,part,d,port){const board=project.boards.find(b=>b.id===part.board),a=(part.angle||0)*Math.PI/180,w=part.w??d.w,h=part.h??d.h,x=part.side==='back'?w-port.x*w/d.w:port.x*w/d.w,y=port.y*h/d.h;return[board.x+part.x+x*Math.cos(a)-y*Math.sin(a),board.y+part.y+x*Math.sin(a)+y*Math.cos(a)];}
function copiedPowerOptions(project,library,stub){
 const original=project.parts.find(p=>p.id===stub.originalRemote.part);
 const originalDef=original&&def(original,library),originalPort=originalDef?.ports.find(p=>p.id===stub.originalRemote.port);
 if(stub.kind!=='power'||stub.direction!=='to'||!stub.breakerAmps||!originalPort)return [];
 const originalClass=connectionClasses(originalDef).find(c=>c.kind==='power'&&c.ports.includes(originalPort.id));
 if(!originalClass)return [];
 const requestedClass=stub.sourceClass?.class;
 const classId=requestedClass&&requestedClass!=='breaker-compatible'?requestedClass:originalClass.id;
 const origin=world(project,original,originalDef,originalPort);
 const occupied=new Set(project.wires.flatMap(w=>[w.from,w.to].map(e=>e.part+':'+e.port)));
 const local=project.parts.find(p=>p.id===stub.local.part),localPort=portFor(local,library,stub.local),candidates=[];
 for(const part of project.parts){
  if(part.board===local.board)continue;
  const d=def(part,library),output=connectionClasses(d).find(c=>c.kind==='power'&&c.id===classId);
  if(!output||!Number.isFinite(output.maxCurrent)||output.maxCurrent<stub.breakerAmps)continue;
  for(const port of d.ports){
   if(port.unresolved||!output.ports.includes(port.id)||occupied.has(part.id+':'+port.id)||!portsCompatible(localPort,port))continue;
   const xy=world(project,part,d,port);
   candidates.push({part:part.id,port:port.id,score:Math.hypot(xy[0]-origin[0],xy[1]-origin[1]),samePart:part.id===original.id});
  }
 }
 return candidates.sort((a,b)=>Number(b.samePart)-Number(a.samePart)||a.score-b.score||a.part.localeCompare(b.part)||a.port.localeCompare(b.port));
}

function assignCopiedPower(project,library,report){
 const assignedSlots=new Map();
 const stubs=project.externalConnections?.filter(s=>report.external.includes(s.id))??[];
 for(const stub of stubs){
  for(const {part,port} of copiedPowerOptions(project,library,stub)){
   let wire;
   try{
    const built=buildConnections(project,library,[{
     name:stub.name,from:{part,port},to:stub.local,kind:stub.kind,awg:stub.awg,
     breakerAmps:stub.breakerAmps,construction:stub.construction,slack:stub.slack,currentA:stub.currentA,voltage:stub.voltage
    }],{assign:false});
    wire=built.project.wires.at(-1);
   }catch{continue;}
   for(const key of ['colors','od','bendRadius','cable'])if(stub[key]!==undefined)wire[key]=clone(stub[key]);
   if(stub.inlineBreakout){
    const bank=project.parts.find(p=>p.id===stub.localBank.part);
    const approach={...wire,to:{part:bank.id,port:'trunk'}};
    const routed=autorouteProject({...project,wires:[approach]},library,{direct:true,clearance:2,bundle:false}).project.wires[0];
    if(routed.routeFailed)continue;
    const {position}=endpoint(project,library,approach.to);
    const d=bankDefinition(bank),center=world(project,bank,d,{x:d.w/2,y:d.h/2}),point=([x,y])=>({type:'waypoint',x,y});
    wire.points=[...routed.points,point(position),{...point(center),board:bank.board,bundlePoint:bank.id},...stub.breakout.points];
    wire.routing='orthogonal';
    if(!assignedSlots.has(bank.id))assignedSlots.set(bank.id,new Map());
    const slot=bank.bank.slots.find(s=>s.id+'-in'===stub.localBank.port);
    assignedSlots.get(bank.id).set(slot.id,wire.id);
   }else if(stub.localBank){
    wire.bankBreakout={...clone(stub.breakout),bank:stub.localBank.part,port:stub.localBank.port,direction:stub.direction,originalTrunk:stub.originalTrunk};
   }else{
    wire=autorouteProject({...project,wires:[wire]},library,{direct:true,clearance:2,bundle:false}).project.wires[0];
   }
   project.wires.push(wire);
   project.externalConnections=project.externalConnections.filter(s=>s.id!==stub.id);
   report.external=report.external.filter(id=>id!==stub.id);
   report.wires.push(wire.id);report.assignedPower.push({wireId:wire.id,part,port});
   break;
  }
 }
 return assignedSlots;
}

// Finish a copied bank only once all its slots have compatible source circuits.
export function completeCopiedTrunks(source,library,{bankIds}={}){
 let project=source;
 const trunks=[],allocate=allocator(source);
 for(const id of bankIds??source.parts.filter(p=>p.type==='connector-bank').map(p=>p.id)){
  const local=project.parts.find(p=>p.id===id);
  if(local?.type!=='connector-bank'||!local.bank.slots.length)continue;
  const wires=local.bank.slots.map(slot=>project.wires.find(w=>w.bankBreakout?.bank===id&&w.bankBreakout.port===slot.id+'-in'));
  if(wires.some(w=>!w?.from.port||w.bankBreakout.direction!=='to'))continue;
  const sourceBoard=project.parts.find(p=>p.id===wires[0].from.part)?.board;
  if(!sourceBoard||sourceBoard===local.board||wires.some(w=>project.parts.find(p=>p.id===w.from.part)?.board!==sourceBoard))continue;
  const original=(project.trunks||[]).find(t=>t.id===wires[0].bankBreakout.originalTrunk)||
   (project.trunks||[]).find(t=>[t.fromBank,t.toBank].some(bank=>id.startsWith(bank+'-copy')));
  if(!original)continue;
  const originalLocal=[original.fromBank,original.toBank].find(bank=>id.startsWith(bank+'-copy'));
  const template=project.parts.find(p=>p.id===(originalLocal===original.fromBank?original.toBank:original.fromBank));
  if(!template||template.board!==sourceBoard)continue;
  if(project.parts.length>=1000||(project.trunks?.length??0)>=500)break;
  const remote={...clone(template),id:allocate(template.id+'-copy'),name:(template.name.slice(0,110)+' copy'),
   bank:{...clone(template.bank),mated:false,slots:clone(local.bank.slots)}};
  delete remote.inlineConnector;
  const mateId=allocate(original.id+'-copy'),newName=original.name.slice(0,110)+' copy';
  const shape=bankDefinition(remote),tangent=transform(shape.housingVertical?[0,1]:[1,0],0,0,remote.angle);
  const step=(shape.housingVertical?shape.h:shape.w)+8;
  const polygon=part=>{
   const d=def(part,library),board=project.boards.find(b=>b.id===part.board);
   return(d.outline??rectangle(d.w,d.h)).map(([x,y])=>transform([part.side==='back'?(part.w??d.w)-x*(part.w??d.w)/d.w:x*(part.w??d.w)/d.w,y*(part.h??d.h)/d.h],board.x+part.x,board.y+part.y,part.angle));
  };
  const occupied=project.parts.filter(p=>(p.side||'front')===(remote.side||'front')).map(polygon);
  for(let i=1;i<=16;i++){
   const along=Math.ceil(i/2)*(i%2?1:-1)*step;
   remote.x=template.x+tangent[0]*along;remote.y=template.y+tangent[1]*along;
   const footprint=polygon(remote);
   if(occupied.some(poly=>overlap(poly,footprint)))continue;
   const result=createTrunk({...project,parts:[...project.parts,remote]},{
    id:mateId,name:newName,fromBank:remote.id,toBank:local.id,wireIds:wires.map(w=>w.id),
    bendRadius:original.bendRadius,slack:original.slack
   });
   const candidate=result.project,copyBank=candidate.parts.find(p=>p.id===local.id),powerBank=candidate.parts.find(p=>p.id===remote.id);
   copyBank.bank.mated=false;
   if(template.inlineConnector){
    const members={wireIds:[...result.trunk.wireIds]};
    copyBank.inlineConnector=clone(members);powerBank.inlineConnector=clone(members);
   }
   const copied=candidate.wires.filter(w=>w.harness?.trunk===mateId);
   const pieces=copied.map(w=>harnessWirePieces(candidate,w)[0]);
   const routed=autorouteProject({...candidate,wires:pieces},library,{direct:true,clearance:2,bundle:false});
   if(routed.report.failed.length)continue;
   copied.forEach((w,i)=>{
    const piece=routed.project.wires[i];
    Object.assign(w.harness,{fromPoints:piece.points,fromBreaks:piece.breaks,fromRouting:piece.routing});
   });
   project=candidate;trunks.push(mateId);break;
  }
 }
 return{project,trunks};
}

export function suggestExternalConnections(project,library,{boardId}={}){
 validateExternalConnections(project,library);const occupied=new Set(project.wires.map(w=>w.from?.port?`${w.from.part}:${w.from.port}`:'')),trunkBanks=new Set((project.trunks||[]).flatMap(t=>[t.fromBank,t.toBank]));
 return(project.externalConnections||[]).filter(s=>!boardId||project.parts.find(p=>p.id===s.local.part)?.board===boardId).map(s=>{
  const local=project.parts.find(p=>p.id===s.local.part),localDef=def(local,library),port=portFor(local,library,s.local)||{kind:s.kind},localPos=world(project,local,localDef,port.x!==undefined?port:{x:localDef.w/2,y:localDef.h/2}),candidates=[];
  for(const part of project.parts){if(part.id===local.id||part.board===local.board||trunkBanks.has(part.id))continue;const d=def(part,library);if(!d)continue;const classes=connectionClasses(d),classPorts=new Set(classes.flatMap(c=>c.ports)),exclusive=new Set(classes.filter(c=>c.exclusive!==false).flatMap(c=>c.ports));
   const add=(end,p,reason,label)=>{const xy=world(project,part,d,p),score=Math.abs(xy[0]-localPos[0])+Math.abs(xy[1]-localPos[1]);candidates.push({...end,score,label:`${part.name} / ${label}`,reason});};
   if(s.direction==='to'&&s.kind==='power'&&s.breakerAmps)for(const c of classes){const free=c.ports.map(id=>d.ports.find(p=>p.id===id)).filter(p=>p&&!p.unresolved&&!occupied.has(`${part.id}:${p.id}`)&&portsCompatible(port,p));if((!s.sourceClass||s.sourceClass.class==='breaker-compatible'||c.id===s.sourceClass.class)&&c.kind==='power'&&c.maxCurrent>=s.breakerAmps&&(!s.currentA||c.maxCurrent>=s.currentA)&&(!s.voltage||!c.voltage||s.voltage===c.voltage)&&free.length){const nearest=free.toSorted((a,b)=>{const x=world(project,part,d,a),y=world(project,part,d,b);return Math.abs(x[0]-localPos[0])+Math.abs(x[1]-localPos[1])-Math.abs(y[0]-localPos[0])-Math.abs(y[1]-localPos[1]);})[0];add({part:part.id,class:c.id},nearest,`Eligible ${s.breakerAmps} A output class; assignment remains pending.`,c.label||c.id);}}
   for(const target of d.ports||[]){if(target.unresolved||!portsCompatible(port,target)||(target.awg!==undefined&&String(target.awg)!==String(s.awg))||exclusive.has(target.id)&&occupied.has(`${part.id}:${target.id}`))continue;if(s.kind==='power'&&(classPorts.has(target.id)||s.direction==='to'||!powerInput(d,target)))continue;add({part:part.id,port:target.id},target,s.kind==='can'?'Compatible CAN connector; verify bus topology and termination.':'Compatible connector type; verify direction, ratings and cable details.',target.label||target.id);}
  }
  candidates.sort((a,b)=>a.score-b.score||a.part.localeCompare(b.part)||(a.port||a.class).localeCompare(b.port||b.class));return{id:s.id,stubId:s.id,boardId:local.board,candidates};
 });
}

export function validateCopyAssignments(project,partIds,library){
 const copied=new Set(partIds),used=new Set();for(const p of project.parts)if(!copied.has(p.id)&&Number.isInteger(p.canId))used.add(JSON.stringify([p.canBus?.trim()||'CAN',p.canId]));
 for(const p of project.parts.filter(p=>copied.has(p.id))){validateCANSettings(p,library);if(p.canId===undefined||canCapabilities(def(p,library),p.type).fixedCanId!==undefined)continue;const key=JSON.stringify([p.canBus?.trim()||'CAN',p.canId]);if(used.has(key))throw Error(`CAN ID ${p.canId} is already used on ${p.canBus||'CAN'}. Choose a unique copied ID.`);used.add(key);}return project;
}

export function proposeBoardCopies(source,library,{boardId,count=1}){
 if(!Number.isInteger(count)||count<1||count>99)throw Error('Enter a whole number of copies from 1 to 99.');
 if(source.boards.length+count>100)throw Error(`Only ${100-source.boards.length} more boards fit in this project.`);
 const board=source.boards.find(b=>b.id===boardId);if(!board)throw Error('Select a board to duplicate.');
 let project=source;const reports=[],partIds=[];
 for(let i=0;i<count;i++){const result=duplicateBoard(project,library,{boardId,name:board.name.slice(0,106)+(count>1?' copy '+(i+1):' copy')});project=result.project;reports.push(result.report);partIds.push(...result.report.parts);}
 return{project,reports,partIds};
}
