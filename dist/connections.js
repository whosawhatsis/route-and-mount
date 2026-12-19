import {batteryEndpointError,applyBatteryFeed} from './battery-feeds.js?v=3';
import {minimumGauge,protectionType,gaugeAllowed} from './fuse-rules.js?v=13';
import {rawDefinition} from './custom-parts.js?v=12';
import {bankDefinition} from './harness.js?v=14';
const KINDS=['power','can','ethernet','signal'];
const GAUGES=['4','6','10','12','14','16','18','20','22','24'];
const CONSTRUCTIONS=['single','pair','twisted','triple'];
const MAX_REQUESTS=1000;
export const breakerRatings=[5,10,15,20,25,30,40];
const fail=(message,line)=>{throw Error((line?`Line ${line}: `:'')+message);};
const text=(value,label,line)=>{if(typeof value!=='string'||!value.trim()||value.length>120)fail(`${label} must be non-empty text (up to 120 characters).`,line);return value.trim();};

/** CANnect RJ45 carries CAN and sensor power; it is not raw CAN or Ethernet. */
export function portsCompatible(a,b){return !!a&&!!b&&a.kind===b.kind&&((a.protocol==='cannect'||b.protocol==='cannect')?a.protocol==='cannect'&&b.protocol==='cannect':true);}

/** Only explicitly interchangeable outputs belong in a class; unlike ratings stay separate. */
export function connectionClasses(def){
 const live=(def.ports||[]).filter(p=>!p.unresolved),channels=live.filter(p=>/^ch\d+$/.test(p.id)&&p.kind==='power');
 if(Array.isArray(def.connectionClasses))return def.connectionClasses.map(c=>({...c,ports:c.ports.filter(id=>live.some(p=>p.id===id))})).filter(c=>c.ports.length);
 const make=(id,label,ports,maxCurrent)=>({id,label,ports:ports.map(p=>p.id),kind:'power',exclusive:true,...(maxCurrent?{maxCurrent,voltage:12}:{}),note:'Port assignment groups do not replace fuse, gauge or season-rule checks.'});
 if(def.name==='Power Distribution Hub'||def.short==='REV PDH')return[
  make('high-current','High-current outputs (0–19, up to 40 A)',channels.filter(p=>Number(p.id.slice(2))<20),40),
  make('low-current','Low-current outputs (20–22, up to 15 A)',channels.filter(p=>[20,21,22].includes(Number(p.id.slice(2)))),15),
  {...make('switched','Switched output (23, non-actuator)',channels.filter(p=>p.id==='ch23'),15),supportsActuators:false}
 ].filter(c=>c.ports.length);
 if(def.name==='Power Distribution Panel')return[
  make('high-current','40 A bank (0–7)',channels.filter(p=>Number(p.id.slice(2))<8),40),
  make('medium-current','30 A bank (8–15)',channels.filter(p=>Number(p.id.slice(2))>=8&&Number(p.id.slice(2))<16),30)
 ].filter(c=>c.ports.length);
 const groups=new Map();
 for(const p of live){const name=p.connectionClass||p.class;if(typeof name==='string'){if(!groups.has(name))groups.set(name,[]);groups.get(name).push(p);}}
 if(groups.size)return [...groups].map(([id,ports])=>({id,label:id,ports:ports.map(p=>p.id),kind:ports[0].kind,exclusive:true}));
 // Unrated generic outputs remain a separate, explicitly unverified class.
 return channels.length?[{...make('outputs','Branch outputs (verify ratings)',channels),requiresVerification:true}]:[];
}

function endpoint(value,label,line,allowClass){
 let e=value;
 if(typeof e==='string'){
  const raw=e.trim(),colon=raw.lastIndexOf(':'),dot=raw.lastIndexOf('.'),at=Math.max(colon,dot);
  if(at<1){if(!allowClass)fail(`${label} must use part.port.`,line);e={part:raw};}
  else{if(at===raw.length-1)fail(`${label} needs a port after its separator.`,line);const pin=raw.slice(at+1).trim();e={part:raw.slice(0,at).trim(),...(pin.startsWith('@')?{class:pin.slice(1)}:{port:pin})};}
 }
 if(!e||typeof e!=='object'||Array.isArray(e))fail(`${label} must be an endpoint.`,line);
 const part=text(e.part,`${label} part`,line),port=e.port===undefined?undefined:text(e.port,`${label} port`,line),cls=e.class===undefined?undefined:text(e.class,`${label} class`,line);
 if((port&&cls)||(!allowClass&&(!port||cls)))fail(`${label} needs ${allowClass?'a part and at most one port or output class':'one concrete port'}.`,line);
 return{part,...(port?{port}:cls?{class:cls}:{})};
}
function normalize(request,index){
 if(!request||typeof request!=='object'||Array.isArray(request))fail(`Connection ${index+1} must be an object.`);
 const line=request.sourceLine,from=endpoint(request.from,'Source',line,true),to=endpoint(request.to,'Destination',line,false);
 const r={name:request.name===undefined?`${from.part} to ${to.part}`:text(request.name,'Connection name',line),from,to};
 if(r.name.length>120)fail('Connection name is too long.',line);
 for(const key of ['kind','awg','construction'])if(request[key]!==undefined&&request[key]!=='')r[key]=String(request[key]);
 if(r.kind&&!KINDS.includes(r.kind))fail(`Unknown connection kind ${r.kind}.`,line);
 if(r.awg&&!GAUGES.includes(r.awg))fail(`Unsupported wire gauge ${r.awg}.`,line);
 if(r.construction&&!CONSTRUCTIONS.includes(r.construction))fail(`Unknown wire construction ${r.construction}.`,line);
 for(const key of ['slack','currentA','voltage'])if(request[key]!==undefined&&request[key]!==''){const n=Number(request[key]);if(!Number.isFinite(n)||n<0||n>10000)fail(`${key} must be a number between 0 and 10000.`,line);r[key]=n;}
 if(request.breakerAmps!==undefined&&request.breakerAmps!==''){const n=Number(request.breakerAmps);if(!breakerRatings.includes(n))fail('breakerAmps must be one of '+breakerRatings.join(', ')+' A.',line);r.breakerAmps=n;}
 if(request.id!==undefined)r.id=text(request.id,'Connection ID',line);
 if(line)r.sourceLine=line;
 return r;
}
function csvRows(input){
 const rows=[];let row=[],field='',quoted=false,afterQuote=false,line=1,rowLine=1;
 for(let i=0;i<=input.length;i++){
  const c=input[i]??'\n';
  if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else{if(i===input.length)fail('Unclosed CSV quote.',rowLine);field+=c;if(c==='\n')line++;}continue;}
  if(c==='"'){if(field.trim()||afterQuote)fail('Unexpected CSV quote.',line);field='';quoted=true;continue;}
  if(c===','||c==='\n'){row.push(field.trim());field='';afterQuote=false;if(c==='\n'){if(row.some(Boolean)&&!row[0].startsWith('#'))rows.push({fields:row,line:rowLine});row=[];line++;rowLine=line;}continue;}
  if(c==='\r')continue;if(afterQuote&&!/\s/.test(c))fail('Unexpected text after a CSV quote.',line);field+=c;
 }
 return rows;
}
export function parseConnectionText(input,format='auto'){
 if(typeof input!=='string'||input.length>2e6)fail('Connection text must be smaller than 2 MB.');
 const value=input.replace(/^\uFEFF/,'').trim();if(!value)return[];
 if(format==='auto')format=/^[\[{]/.test(value)?'json':'csv';let requests;
 if(format==='json'){
  let data;try{data=JSON.parse(value);}catch(error){fail('Invalid connection JSON: '+error.message);}
  requests=Array.isArray(data)?data:data?.connections;
  if(!Array.isArray(requests))fail('JSON must be an array or an object containing a connections array.');
 }else if(format==='csv'){
  const rows=csvRows(value);if(!rows.length)return[];const header=rows.shift().fields.map(v=>v.toLowerCase());
  if(new Set(header).size!==header.length)fail('CSV header has duplicate columns.');
  for(const required of ['from','to'])if(!header.includes(required))fail(`CSV header needs a ${required} column.`);
  const allowed=['name','from','to','kind','awg','construction','slack','currenta','voltage','breakeramps'];for(const h of header)if(!allowed.includes(h))fail(`Unknown CSV column ${h}.`);
  requests=rows.map(row=>{if(row.fields.length!==header.length)fail(`Expected ${header.length} CSV fields, found ${row.fields.length}.`,row.line);const r={sourceLine:row.line};header.forEach((h,i)=>{if(row.fields[i]!=='')r[h==='currenta'?'currentA':h==='breakeramps'?'breakerAmps':h]=row.fields[i];});return r;});
 }else fail('Choose auto, json or csv format.');
 if(requests.length>MAX_REQUESTS)fail(`Use at most ${MAX_REQUESTS} connections at once.`);
 return requests.map(normalize);
}

function partFor(project,ref,line){
 const id=project.parts.find(p=>p.id===ref);if(id)return id;const matches=project.parts.filter(p=>p.name===ref);
 if(matches.length===1)return matches[0];if(matches.length>1)fail(`Part name "${ref}" is ambiguous; use its ID (${matches.map(p=>p.id).join(', ')}).`,line);fail(`No part named or identified by "${ref}".`,line);
}
function portFor(def,id,label,line){const p=def.ports.find(p=>p.id===id&&!p.unresolved);if(!p)fail(`${label} has no live port "${id}". Use one of: ${def.ports.filter(p=>!p.unresolved).map(p=>p.id).join(', ')}.`,line);return p;}
function position(project,part,port,def){
 const b=project.boards.find(b=>b.id===part.board);if(!b)throw Error(`Part ${part.id} has no board.`);
 const w=part.w??def.w,h=part.h??def.h,x=part.side==='back'?w-port.x*w/def.w:port.x*w/def.w,y=port.y*h/def.h,a=(part.angle||0)*Math.PI/180;
 return[b.x+part.x+x*Math.cos(a)-y*Math.sin(a),b.y+part.y+x*Math.sin(a)+y*Math.cos(a)];
}
const exclusiveKey=(part,port)=>`${part}\u0000${port}`;
function checkRating(request,cls,line){if(request.breakerAmps!==undefined&&cls.maxCurrent!==undefined&&request.breakerAmps>cls.maxCurrent)fail(`The ${request.breakerAmps} A breaker exceeds the ${cls.id} class maximum ${cls.maxCurrent} A.`,line);if(request.currentA!==undefined&&cls.maxCurrent!==undefined&&request.currentA>cls.maxCurrent)fail(`Requested ${request.currentA} A exceeds the ${cls.id} class maximum ${cls.maxCurrent} A.`,line);if(request.voltage!==undefined&&cls.voltage!==undefined&&request.voltage!==cls.voltage)fail(`Requested ${request.voltage} V does not match the ${cls.voltage} V output class.`,line);}
// Rectangular Hungarian assignment: each row gets a distinct permitted column, minimizing total XY Manhattan length.
function minimumAssignment(cost){
 const n=cost.length,m=cost[0]?.length||0;if(n>m)throw Error('Not enough free outputs for this output class.');if(!n)return[];
 const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
 for(let i=1;i<=n;i++){
  p[0]=i;let j0=0;const minv=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
  do{used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;for(let j=1;j<=m;j++)if(!used[j]){const cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}
   if(!Number.isFinite(delta)||delta>=1e14)throw Error('No compatible free-output assignment exists.');
   for(let j=0;j<=m;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minv[j]-=delta;j0=j1;
  }while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);
 }
 const result=Array(n);for(let j=1;j<=m;j++)if(p[j])result[p[j]-1]=j-1;
 if(result.some((j,i)=>cost[i][j]>=1e14))throw Error('No compatible free-output assignment exists.');return result;
}

export function buildConnections(source,library,requests,options={}){
 if(!source||!Array.isArray(source.parts)||!Array.isArray(source.wires)||!Array.isArray(source.boards))fail('A project with boards, parts and wires is required.');
 if(!Array.isArray(requests)||requests.length>MAX_REQUESTS)fail(`Use an array of at most ${MAX_REQUESTS} connections.`);
 const project=structuredClone(source),normalized=requests.map(normalize),report={added:0,assigned:[],warnings:[]};if(options.replace)project.wires=[];
 const classPorts=new Map();for(const p of project.parts){const def=p.type==='connector-bank'?bankDefinition(p):rawDefinition(p,library);if(!def)fail(`Unknown component type ${p.type}.`);classPorts.set(p.id,new Set(connectionClasses(def).flatMap(c=>c.ports)));}
 const occupied=new Set();for(const w of project.wires)for(const e of [w.from,w.to])if(classPorts.get(e.part)?.has(e.port))occupied.add(exclusiveKey(e.part,e.port));
 const pending=normalized.map((r,index)=>{
  const from=partFor(project,r.from.part,r.sourceLine),to=partFor(project,r.to.part,r.sourceLine),fromDef=from.type==='connector-bank'?bankDefinition(from):rawDefinition(from,library),toDef=to.type==='connector-bank'?bankDefinition(to):rawDefinition(to,library),toPort=portFor(toDef,r.to.port,to.name,r.sourceLine),classes=connectionClasses(fromDef);
  const actuator=['Motor control','Motors','Servo power','Servo','Actuators','Pneumatics'].includes(toDef.category);
  if(r.breakerAmps){const protection=protectionType(from.type,r.from.port||'');if(!r.awg)r.awg=String(minimumGauge(r.breakerAmps,protection));else if(!gaugeAllowed(r.awg,r.breakerAmps,protection))fail(`Wire ${r.awg} AWG is too small for the ${r.breakerAmps} A ${protection}; use ${minimumGauge(r.breakerAmps,protection)} AWG or larger.`,r.sourceLine);}
  let fromPort,cls;
  if(r.from.port){
   fromPort=portFor(fromDef,r.from.port,from.name,r.sourceLine);const fixedClass=classes.find(c=>c.ports.includes(fromPort.id));
   if(fixedClass){if(fixedClass.kind==='power'&&r.breakerAmps===undefined)fail(`Specify breakerAmps for ${from.name}.${fromPort.id}.`,r.sourceLine);checkRating(r,fixedClass,r.sourceLine);if(fixedClass.supportsActuators===false&&actuator)fail(`${fixedClass.id} is a non-actuator output class; choose a suitable actuator output for ${to.name}.`,r.sourceLine);if(!Number.isFinite(fixedClass.maxCurrent))report.warnings.push(`${from.name}.${fromPort.id}: output rating is unverified; check the specified breaker against vendor documentation.`);}
  }else{
   const classId=r.from.class||'breaker-compatible';
   if(classId==='breaker-compatible'){
    if(r.breakerAmps===undefined)fail(`Specify breakerAmps before leaving ${from.name}'s output port unassigned.`,r.sourceLine);
    const eligible=classes.filter(c=>c.kind==='power'&&Number.isFinite(c.maxCurrent)&&c.maxCurrent>=r.breakerAmps&&(r.currentA===undefined||r.currentA<=c.maxCurrent)&&(r.voltage===undefined||c.voltage===undefined||r.voltage===c.voltage)&&!(c.supportsActuators===false&&actuator));
    if(!eligible.length)fail(`${from.name} has no verified output class compatible with the ${r.breakerAmps} A breaker and destination. Specify a verified port or correct the breaker.`,r.sourceLine);
    cls={id:'breaker-compatible',label:'Breaker-compatible outputs',kind:'power',ports:[...new Set(eligible.flatMap(c=>c.ports))],exclusive:true};
   }else{
    cls=classes.find(c=>c.id===classId);if(!cls)fail(`${from.name} has no output class "${classId}".`,r.sourceLine);
    if(cls.kind==='power'){if(r.breakerAmps===undefined)fail(`Specify breakerAmps for ${from.name}.@${classId}.`,r.sourceLine);if(!Number.isFinite(cls.maxCurrent))fail(`${from.name}.@${classId} has no verified breaker capacity. Specify a verified port rather than requesting automatic output assignment.`,r.sourceLine);}
    checkRating(r,cls,r.sourceLine);
   }
  }
  if(cls?.supportsActuators===false&&actuator)fail(`${cls.id} is a non-actuator output class; choose a suitable actuator output for ${to.name}.`,r.sourceLine);
  const kind=r.kind||fromPort?.kind||cls.kind;if(kind!==toPort.kind||(fromPort&&fromPort.kind!==kind)||(cls&&cls.kind!==kind))fail(`Connection "${r.name}" joins incompatible port kinds (${fromPort?.kind||cls.kind} to ${toPort.kind}).`,r.sourceLine);
  if(cls){cls={...cls,ports:cls.ports.filter(id=>portsCompatible(portFor(fromDef,id,from.name,r.sourceLine),toPort))};if(!cls.ports.length)fail(`Connection \"${r.name}\" has no compatible connector protocols in output class ${cls.id}.`,r.sourceLine);}
  if(fromPort&&!portsCompatible(fromPort,toPort))fail(`Connection \"${r.name}\" joins incompatible connector protocols; CANnect RJ45 requires another CANnect port, not raw CAN or Ethernet.`,r.sourceLine);
  if(from.id===to.id&&fromPort?.id===toPort.id)fail('A port cannot connect to itself.',r.sourceLine);
  for(const [part,port] of [[from,fromPort],[to,toPort]])if(port&&classPorts.get(part.id).has(port.id)){const key=exclusiveKey(part.id,port.id);if(occupied.has(key))fail(`${part.name}.${port.id} is already assigned.`,r.sourceLine);occupied.add(key);}
  return{r,index,from,to,fromDef,toDef,fromPort,toPort,cls,kind};
 });
 const groups=new Map();for(const row of pending.filter(x=>x.cls&&options.assign===true)){if(!groups.has(row.from.id))groups.set(row.from.id,[]);groups.get(row.from.id).push(row);}
 for(const [part,rows] of groups){
  const ids=[...new Set(rows.flatMap(row=>row.cls.ports))].filter(id=>!occupied.has(exclusiveKey(part,id))),def=rows[0].fromDef;
  if(rows.length>ids.length)fail(`${rows[0].from.name}: ${rows.length} class connections need outputs, but only ${ids.length} compatible outputs are free.`,rows[0].r.sourceLine);
  const cost=rows.map(row=>ids.map(id=>{
   if(!row.cls.ports.includes(id))return 1e15;
   const port=portFor(def,id,row.from.name,row.r.sourceLine);
   if(!portsCompatible(port,row.toPort))return 1e15;
   if(options.costForPort!==undefined){
    if(typeof options.costForPort!=='function')fail('costForPort must be a function.');
    const value=options.costForPort({project,request:row.r,fromPart:row.from,fromPort:port,toPart:row.to,toPort:row.toPort,fromDef:def,toDef:row.toDef});
    if(value===Infinity)return 1e15;
    if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>=1e14)fail('Output route cost must be a non-negative finite number below 1e14, or Infinity for an infeasible route.',row.r.sourceLine);
    return value;
   }
   const a=position(project,row.from,port,def),b=position(project,row.to,row.toPort,row.toDef);return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
  }));
  let assignment;try{assignment=minimumAssignment(cost);}catch(error){fail(`${rows[0].from.name}: ${error.message}`,rows[0].r.sourceLine);}
  rows.forEach((row,i)=>{row.fromPort=portFor(def,ids[assignment[i]],row.from.name,row.r.sourceLine);occupied.add(exclusiveKey(part,row.fromPort.id));row.assignment={name:row.r.name,part,class:row.cls.id,port:row.fromPort.id,to:{part:row.to.id,port:row.toPort.id}};report.assigned.push(row.assignment);if(row.cls.requiresVerification)report.warnings.push(`${row.from.name}: verify ratings of the generic ${row.cls.id} class.`);});
 }
 const usedIds=new Set([...project.boards,...project.parts,...project.wires].map(o=>o.id));let serial=1;
 for(const row of pending){const {r,from,to,fromPort,toPort,cls,kind}=row;let id=r.id;if(id&&usedIds.has(id))fail(`Connection ID "${id}" already exists.`,r.sourceLine);if(!id){do{id='connection-'+serial++;}while(usedIds.has(id));}usedIds.add(id);if(row.assignment)row.assignment.wireId=id;
  const w={id,name:r.name,kind,awg:r.awg||({power:'12',can:'22',ethernet:'24',signal:'22'}[kind]),slack:r.slack??50,from:{part:from.id,...(fromPort?{port:fromPort.id}:{})},to:{part:to.id,port:toPort.id},points:[],breaks:[]};
  const construction=r.construction??fromPort?.construction??toPort.construction??(fromPort?.conductors===3?'triple':undefined);
  if(construction)w.construction=construction;
  const wireColors=fromPort?.colors??toPort.colors;if(wireColors)w.colors=[...wireColors];
  if(fromPort?.protocol==='cannect'){w.construction='single';w.cable={type:fromPort.cable||toPort.cable||'CAT5e',protocol:'cannect',conductors:8,carries:['can','sensor-power']};}
  if(cls)w.fromClass={part:from.id,class:cls.id};if(r.breakerAmps!==undefined)w.breakerAmps=r.breakerAmps;if(r.currentA!==undefined)w.currentA=r.currentA;if(r.voltage!==undefined)w.voltage=r.voltage;
  const batteryError=batteryEndpointError(project,w.from,w.to);if(batteryError)fail(batteryError,r.sourceLine);
  project.wires.push(w);report.added++;
 }
 report.pending=pending.filter(row=>row.cls&&!row.fromPort).length;for(const w of project.wires){const error=batteryEndpointError(project,w.from,w.to,{allowLegacyBreaker:true});if(error)throw Error(error);applyBatteryFeed(project,w);}
 return{project,report};
}

export function reassignClassOutputs(source,library,options={}){
 const selected=new Set(options.wireIds||source.wires.map(w=>w.id)),classWires=source.wires.filter(w=>selected.has(w.id)&&w.fromClass);
 if(!classWires.length)return{project:structuredClone(source),report:{added:0,assigned:[],warnings:[]}};
 const base=structuredClone(source);base.wires=base.wires.filter(w=>!classWires.some(c=>c.id===w.id));
 const requests=classWires.map(w=>({id:w.id,name:w.name,from:{part:w.fromClass.part||w.from.part,class:w.fromClass.class||w.fromClass.id},to:w.to,kind:w.kind,awg:w.awg,construction:w.construction,slack:w.slack,currentA:w.currentA,voltage:w.voltage,breakerAmps:w.breakerAmps}));
 const result=buildConnections(base,library,requests,{assign:true,costForPort:options.costForPort});const fresh=new Map(result.project.wires.filter(w=>selected.has(w.id)).map(w=>[w.id,w]));
 result.project.wires=source.wires.map(w=>fresh.has(w.id)?{...structuredClone(w),from:fresh.get(w.id).from,fromClass:fresh.get(w.id).fromClass}:structuredClone(w));
 result.report.added=0;return result;
}
