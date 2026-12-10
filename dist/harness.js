// PP15/45 standard housing dimensions from Anderson's housing drawing, in mm.
export const powerpole={type:'powerpole',pitch:7.9,depth:24.6,matedDepth:41.2,
 source:'https://www.andersonpower.com/content/dam/app/ecommerce/product-pdfs/PP-Pak/ds-pp1545.pdf#page=1'};
export function canUsePowerpole(w){
 return kinds.includes(w.kind)&&!w.cable&&(!w.construction||['pair','twisted','triple'].includes(w.construction));
}
export function powerpoleColors(slot){
 if(slot.conductors===1)return [slot.kind==='ethernet'?'#73b9f5':'#b89cf5'];
 return slot.kind==='can'?['#f3d851','#4ebd79']:slot.conductors===3?['#ed625e','#18212b','#f2f4f7']:['#ed625e','#18212b'];
}
const clone=x=>structuredClone(x),fail=m=>{throw Error(m);};
const kinds=['power','can'],wireKinds=[...kinds,'ethernet','signal'],gauges=['4','6','10','12','14','16','18','20','22','24'];
const find=(items,id,label)=>items.find(x=>x.id===id)||fail(`${label} "${id}" does not exist.`);
const unique=(ids,label)=>{if(new Set(ids).size!==ids.length)fail(`${label} must not contain duplicates.`);};
const number=(v,label,positive=false)=>{if(!Number.isFinite(v)||(positive?v<=0:v<0))fail(`${label} must be ${positive?'positive':'non-negative'}.`);};
const nextId=(p,prefix)=>{const used=new Set([...(p.parts||[]),...(p.wires||[]),...(p.trunks||[]),...(p.boards||[])].map(x=>x.id));let i=1;while(used.has(prefix+i))i++;return prefix+i;};
function config(value){if(!value||typeof value!=='object'||Array.isArray(value))fail('Bank configuration must be an object.');const b=value.bank===undefined?value:value.bank;if(!b||typeof b!=='object'||Array.isArray(b))fail('Bank configuration must be an object.');if(b.slots!==undefined&&!Array.isArray(b.slots))fail('Bank slots must be an array.');return{slots:clone(b.slots??[]),face:b.face??'right',pitch:b.pitch??15.9,depth:b.depth??27.8,...(b.reverseSlots===true?{reverseSlots:true}:{}),...(b.connectionType?{connectionType:b.connectionType,mated:!!b.mated}:{})};}
const label=(value,name,optional=false)=>{if(optional&&value===undefined)return;if(typeof value!=='string'||value.length>120)fail(`${name} must be text up to 120 characters.`);};
function checkBank(part){
 const b=config(part);if(b.connectionType&&![powerpole.type,'zip-tie'].includes(b.connectionType))fail('Choose a supported wire-to-wire connector type.');if(!['left','right','top','bottom'].includes(b.face))fail(`${part.id||'Bank'} has an invalid mating face.`);number(b.pitch,'Bank pitch',true);number(b.depth,'Bank depth',true);if(b.pitch>1000||b.depth>1000)fail('Bank pitch and depth must be at most 1000 mm.');if(b.slots.length>64)fail('Bank slots must contain at most 64 circuits.');label(part.name,'Bank label',true);for(const slot of b.slots)if(!slot||typeof slot!=='object')fail('Bank slots must be objects.');unique(b.slots.map(s=>s.id),'Bank slot IDs');
 for(const s of b.slots){if(typeof s.id!=='string'||!s.id.trim()||s.id.length>80)fail('Bank slots need non-empty IDs up to 80 characters.');label(s.label,'Slot label',true);if(s.connector!==undefined&&!['powerpole','molex-sl','jst-ph','generic-pair'].includes(s.connector))fail(`Slot ${s.id} has an unsupported paired connector.`);if(s.conductors!==undefined&&s.conductors!==2&&!(s.kind==='power'&&s.conductors===3)&&!(b.connectionType==='zip-tie'&&s.conductors===1))fail('Invalid connector conductor count.');if(!(b.connectionType==='zip-tie'?wireKinds:kinds).includes(s.kind))fail(`Slot ${s.id} must be power or CAN.`);if(!gauges.includes(String(s.awg)))fail(`Slot ${s.id} needs a supported AWG.`);}return b;
}
export function bankDefinition(partOrConfig){
 const b=checkBank(partOrConfig),vertical=['left','right'].includes(b.face),physical=b.connectionType===powerpole.type,tied=b.connectionType==='zip-tie',
  single=physical&&b.slots.length===1,pitch=physical?powerpole.pitch:b.pitch,
  columns=single?(b.slots[0].conductors||2):Math.max(1,b.slots.length),
  span=columns*pitch,depth=physical?(b.mated?powerpole.matedDepth:powerpole.depth):tied?3:b.depth,w=vertical?depth:span,h=vertical?span:depth;
 const outward={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]}[b.face],ports=[],retiredPorts=[];
 b.slots.forEach((slot,i)=>{
  const t=single?span/2:((b.reverseSlots?b.slots.length-1-i:i)+.5)*pitch,dx=-outward[0],dy=-outward[1],x=vertical?(dx>0?w:0):t,y=vertical?t:(dy>0?h:0);
  const colors=powerpoleColors(slot),labels=slot.kind==='can'?['CAN H','CAN L']:slot.conductors===3?['U','V','W']:['+','−'];
  const pins=colors.map((color,j)=>{
   const offset=(j-(colors.length-1)/2)*(physical?(single?pitch:0):3);
   const ids=slot.kind==='can'?['H','L']:slot.conductors===3?['U','V','W']:['positive','negative'];
   return{id:ids[j],label:labels[j],color,x:x+(vertical?0:offset),y:y+(vertical?offset:0)};
  });
  ports.push({id:slot.id+'-in',label:`${slot.label||slot.id} · board`,x,y,dx,dy,kind:slot.kind,awg:String(slot.awg),
   conductors:colors.length,bankRole:'internal',connector:physical?powerpole.type:slot.connector||'powerpole',pins});
  retiredPorts.push({id:slot.id+'-out',label:'Retired individual trunk contact',x:vertical?(outward[0]>0?w:0):t,y:vertical?t:(outward[1]>0?h:0),dx:outward[0],dy:outward[1],kind:slot.kind,bankRole:'retired',unresolved:true});
 });
 ports.push({id:'trunk',label:`Combined trunk · ${b.slots.length} circuits`,x:vertical?(outward[0]>0?w:0):w/2,y:vertical?h/2:(outward[1]>0?h:0),
  dx:outward[0],dy:outward[1],kind:'signal',bankRole:'trunk',protocol:'trunk',connector:'combined-trunk',
  conductors:b.slots.reduce((n,s)=>n+(s.conductors||2),0)});
 const housingColors=physical?(b.reverseSlots?[...b.slots].reverse():b.slots).flatMap(s=>single?powerpoleColors(s):powerpoleColors(s).slice(0,1)):null;
 return{name:partOrConfig.name||'Removable connector bank',category:'Connectors',w,h,ports,retiredPorts,color:'#a6afb9',
  outline:[[0,0],[w,0],[w,h],[0,h]],housingColors,housingPitch:pitch,housingVertical:vertical,
  accuracy:tied?'Zip tie · bundle point':physical?'Anderson PP15/45 housing dimensions':'Schematic paired connector bank · provisional assembly dimensions',
  verifiedEnvelope:physical,verifiedPorts:false,geometryNote:physical?'Standard PP15/45 housings. Confirm contact compatibility with the actual wire.':'15.9 mm pitch / 27.8 mm depth defaults are provisional planning dimensions.'};

}
// On one board, logical from/to maps deterministically to bank A/B.
function orientation(p,w,a,b){const source=find(p.parts,w.from.part,'Wire source'),target=find(p.parts,w.to.part,'Wire destination');if(source.board===a.board&&target.board===b.board)return a.board===b.board&&w.harness?.inlineReversed===true;if(source.board===b.board&&target.board===a.board)return true;fail(`Circuit ${w.id} must connect the two bank boards.`);}
function banks(p,t){const a=find(p.parts,t.fromBank,'From bank'),b=find(p.parts,t.toBank,'To bank');if(a.type!=='connector-bank'||b.type!=='connector-bank')fail('Trunk endpoints must be connector-bank components.');if(a.id===b.id)fail('Trunk endpoints must be distinct connector-bank components.');return[a,b];}
function mapSlots(p,t){const [a,b]=banks(p,t),slotIds=t.wireIds.map((_,i)=>a.bank?.slots?.[i]?.id||b.bank?.slots?.[i]?.id||'slot-'+(i+1));for(const bank of [a,b]){const prior=bank.bank?.slots||[];bank.bank={...config(bank),slots:t.wireIds.map((id,i)=>{const w=find(p.wires,id,'Circuit');return{id:slotIds[i],label:w.name||w.id,kind:w.kind,awg:String(w.awg??(w.kind==='power'?12:22)),connector:prior[i]?.connector||'powerpole',...(bank.bank.connectionType==='zip-tie'&&(!kinds.includes(w.kind)||w.cable||w.construction==='single')?{conductors:1}:w.construction==='triple'?{conductors:3}:{})};})};}for(let i=0;i<t.wireIds.length;i++){const w=find(p.wires,t.wireIds[i],'Circuit');orientation(p,w,a,b);const old=w.harness;const saved=w.bankBreakout;if(saved&&![a.id,b.id].includes(saved.bank))fail(`Circuit ${w.id} has a preserved breakout; use its copied connector bank.`);w.harness={...clone(old||{}),trunk:t.id,slot:slotIds[i],fromPoints:clone(old?.fromPoints||[]),toPoints:clone(old?.toPoints||[]),fromBreaks:clone(old?.fromBreaks||[]),toBreaks:clone(old?.toBreaks||[])};if(saved){const reversed=orientation(p,w,a,b),section=saved.bank===(reversed?b.id:a.id)?'from':'to';w.harness[section+'Points']=clone(saved.points||[]);w.harness[section+'Breaks']=clone(saved.breaks||[]);if(saved.routing)w.harness[section+'Routing']=saved.routing;delete w.bankBreakout;}}}
function routeArrays(points,breaks,label,project){if(!Array.isArray(points)||!Array.isArray(breaks))fail(`${label} points and breaks must be arrays.`);if(points.length>1000||breaks.length>1000)fail(`${label} route arrays must contain at most 1000 entries.`);for(const p of points){if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>1e6||Math.abs(p.y)>1e6||!['waypoint','via'].includes(p.type))fail(`${label} has an invalid route point.`);if(p.type==='via'){find(project.boards,p.board,'Via board');if(!Number.isFinite(p.diameter)||p.diameter<=0||p.diameter>500)fail(`${label} via diameter must be positive and at most 500 mm.`);}}for(const b of breaks)if(!Number.isInteger(b)||b<0||b>points.length)fail(`${label} has an invalid break index.`);}
export function validateHarnesses(project,library){
 const trunks=project.trunks??[];if(!Array.isArray(trunks))fail('Project trunks must be an array.');if(trunks.length>500)fail('Project trunks must contain at most 500 entries.');for(const t of trunks)if(!t||typeof t!=='object')fail('Trunks must be objects.');unique(trunks.map(t=>t.id),'Trunk IDs');const members=new Set(),usedBanks=new Set();
 for(const part of project.parts.filter(p=>p.type==='connector-bank')){checkBank(part);find(project.boards,part.board,'Bank board');}
 for(const t of trunks){if(typeof t.id!=='string'||!t.id.trim()||t.id.length>120)fail('Trunks need non-empty IDs up to 120 characters.');label(t.name,'Trunk label');if([...project.parts,...project.wires,...project.boards].some(x=>x.id===t.id))fail(`Trunk ID ${t.id} collides with an existing project object.`);const[a,b]=banks(project,t);for(const bank of[a,b]){if(usedBanks.has(bank.id))fail(`Bank ${bank.id} is already occupied by a trunk.`);usedBanks.add(bank.id);}if(!Array.isArray(t.wireIds)||t.wireIds.length>64)fail(`Trunk ${t.id} must have zero to 64 circuits.`);unique(t.wireIds,'Trunk circuit IDs');
  if(t.labelPosition!==undefined){
   const {fraction,offset}=t.labelPosition||{};
   if(!Number.isFinite(fraction)||fraction<0||fraction>1||!Number.isFinite(offset)||Math.abs(offset)>10000)fail('Invalid trunk label position.');
  }
  routeArrays(t.points,t.breaks,`Trunk ${t.id}`,project);if(t.lengthMM!==null)number(t.lengthMM,'Trunk length',true);number(t.slack,'Trunk slack');if(t.bendRadius!==undefined&&t.bendRadius!==null)number(t.bendRadius,'Trunk bend radius',true);
  const slotsA=checkBank(a).slots,slotsB=checkBank(b).slots;if(slotsA.length!==t.wireIds.length||slotsB.length!==t.wireIds.length)fail(`Trunk ${t.id} circuit and bank slot counts differ.`);
  t.wireIds.forEach((id,i)=>{if(members.has(id))fail(`Circuit ${id} is already in another trunk.`);members.add(id);const w=find(project.wires,id,'Circuit');if(a.bank.connectionType!=='zip-tie'||b.bank.connectionType!=='zip-tie'){if(!canUsePowerpole(w))fail(`Circuit ${id} must be a power circuit or raw CAN pair.`);}if(library&&(a.bank.connectionType!=='zip-tie'||b.bank.connectionType!=='zip-tie'))for(const end of[w.from,w.to]){const part=find(project.parts,end.part,'Circuit endpoint'),port=library[part.type]?.ports?.find(p=>p.id===end.port);if(port?.protocol==='cannect')fail(`Circuit ${id} requires a paired power or raw CAN port.`);}orientation(project,w,a,b);const x=slotsA[i],y=slotsB[i];if(x.id!==y.id||x.kind!==w.kind||y.kind!==w.kind||String(x.awg)!==String(y.awg)||String(x.awg)!==String(w.awg??(w.kind==='power'?12:22)))fail(`Circuit ${id} slot order, kind or gauge does not match both banks.`);if(w.harness?.trunk!==t.id||w.harness?.slot!==x.id)fail(`Circuit ${id} has an invalid harness mapping.`);routeArrays(w.harness.fromPoints,w.harness.fromBreaks,`${id} source leg`,project);routeArrays(w.harness.toPoints,w.harness.toBreaks,`${id} destination leg`,project);});
 }
 for(const w of project.wires){if(w.harness&&!members.has(w.id))fail(`Circuit ${w.id} references a missing trunk.`);for(const end of[w.from,w.to])if(end?.port==='trunk'&&project.parts.find(p=>p.id===end.part)?.type==='connector-bank')fail('Combined trunk ports are for cable assemblies, not ordinary circuits.');}return project;
}
export function createConnectorBank(source,options){
 const p=clone(source),id=options.id||nextId(p,'bank-');if([...(p.parts||[]),...(p.wires||[]),...(p.boards||[]),...(p.trunks||[])].some(x=>x.id===id))fail(`ID ${id} already exists.`);find(p.boards,options.board,'Bank board');
 const bank={id,name:options.name||'Connector bank',type:'connector-bank',board:options.board,x:options.x??0,y:options.y??0,angle:options.angle??0,side:options.side||'front',bank:config(options.bank||{})};checkBank(bank);p.parts.push(bank);validateHarnesses(p);return{project:p,bank};
}
export function createTrunk(source,options){
 const p=clone(source),id=options.id||nextId(p,'trunk-');if([...(p.parts||[]),...(p.wires||[]),...(p.boards||[]),...(p.trunks||[])].some(x=>x.id===id))fail(`ID ${id} already exists.`);const t={id,name:options.name||'Removable trunk',fromBank:options.fromBank,toBank:options.toBank,wireIds:clone(options.wireIds||[]),points:clone(options.points||[]),breaks:clone(options.breaks||[]),lengthMM:options.lengthMM??null,slack:options.slack??0,...(options.bendRadius==null?{}:{bendRadius:options.bendRadius})};
 const[a,b]=banks(p,t);if(a.bank?.slots?.length&&b.bank?.slots?.length&&a.bank.slots.some((slot,i)=>slot.id!==b.bank.slots[i]?.id))fail('Both banks must use matching ordered slot IDs.');for(const bank of[a,b]){if((p.trunks||[]).some(old=>[old.fromBank,old.toBank].includes(bank.id)))fail(`Bank ${bank.id} is already occupied by a trunk.`);const slots=checkBank(bank).slots;if(slots.length&&(slots.length!==t.wireIds.length||slots.some((s,i)=>{const w=find(p.wires,t.wireIds[i],'Circuit');return s.kind!==w.kind||String(s.awg)!==String(w.awg??(w.kind==='power'?12:22));})))fail(`Bank ${bank.id} slots are incompatible with the requested circuit order.`);}
 for(const id of t.wireIds)if(find(p.wires,id,'Circuit').harness)fail(`Circuit ${id} already belongs to a trunk.`);p.trunks??=[];p.trunks.push(t);mapSlots(p,t);validateHarnesses(p);return{project:p,trunk:t};
}
export function detachTrunk(source,trunkId){
 const p=clone(source),trunk=find(p.trunks||[],trunkId,'Trunk');
 const pair=banks(p,trunk),rerouted=trunk.inlineOriginalPoints&&JSON.stringify(trunk.inlineOriginalPoints)!==JSON.stringify(trunk.points);
 const contact=bank=>{
  const def=bankDefinition(bank),port=def.ports.find(port=>port.id==='trunk');
  return{def,x:bank.side==='back'?def.w-port.x:port.x,y:port.y};
 };
 if(rerouted&&(!trunk.breaks?.length)&&!trunk.points.some(p=>p.type==='via')){
  const contacts=pair.map(bank=>{
   const {x,y}=contact(bank),board=find(p.boards,bank.board,'Bank board'),angle=(bank.angle||0)*Math.PI/180;
   return{type:'waypoint',x:board.x+bank.x+x*Math.cos(angle)-y*Math.sin(angle),y:board.y+bank.y+x*Math.sin(angle)+y*Math.cos(angle)};
  });
  const shared=[contacts[0],...trunk.points,contacts[1]];
  for(const wire of p.wires.filter(w=>w.harness?.trunk===trunkId)){
   const {fromPoints,toPoints,fromBreaks,toBreaks}=wire.harness;
   if(fromBreaks.length||toBreaks.length||fromPoints.length+toPoints.length+shared.length>1000)continue;
   const center=orientation(p,wire,...pair)?[...shared].reverse():shared;
   wire.points=clone([...fromPoints,...center,...toPoints]);
   wire.breaks=[];
   delete wire.routing;
  }
 }
 p.trunks=p.trunks.filter(t=>t.id!==trunkId);
 for(const bank of pair){
  if(!bank.inlineConnector)continue;
  const {x,y,def}=contact(bank);
  if(bank.bank.connectionType===powerpole.type)bank.bank.mated=true;
  const standalone=bankDefinition(bank);
  bank.x+=x-standalone.w/2;
  bank.y+=y-standalone.h/2;
 }
 for(const w of p.wires)if(w.harness?.trunk===trunkId)delete w.harness;
 validateHarnesses(p);return{project:p,trunk};
}
export function reorderTrunk(source,trunkId,wireIds){const p=clone(source),trunk=find(p.trunks||[],trunkId,'Trunk');if(!Array.isArray(wireIds))fail('Circuit order must be an array.');unique(wireIds,'Circuit order');if(wireIds.length!==trunk.wireIds.length||wireIds.some(id=>!trunk.wireIds.includes(id)))fail('New order must contain exactly the existing trunk circuits.');trunk.wireIds=clone(wireIds);mapSlots(p,trunk);validateHarnesses(p);return{project:p,trunk};}
export function circuitBreakouts(project,wireOrId){const w=typeof wireOrId==='string'?find(project.wires,wireOrId,'Circuit'):wireOrId;if(!w.harness)return null;const trunk=find(project.trunks||[],w.harness.trunk,'Trunk'),[a,b]=banks(project,trunk),reversed=orientation(project,w,a,b),inner=part=>({part:part.id,port:w.harness.slot+'-in'});return{trunk:trunk.id,slot:w.harness.slot,reversed,from:inner(reversed?b:a),to:inner(reversed?a:b),fromBank:inner(a),toBank:inner(b)};}

export function updateTrunkCircuits(source,trunkId,wireIds){
 const p=clone(source),trunk=find(p.trunks||[],trunkId,'Trunk'),[a,b]=banks(p,trunk);
 if(!Array.isArray(wireIds)||wireIds.length<1||wireIds.length>64)fail('A trunk must contain one to64 paired circuits.');unique(wireIds,'Trunk circuit IDs');
 if([a,b].some(bank=>bank.bank.connectionType==='zip-tie')&&
  (wireIds.length!==trunk.wireIds.length||wireIds.some(id=>!trunk.wireIds.includes(id))))
  fail('Bundle membership is fixed by the two physical points.');
 const previous=new Map(trunk.wireIds.map((id,i)=>[id,clone(a.bank.slots[i])]));
 for(const id of wireIds){const w=find(p.wires,id,'Circuit');if(!kinds.includes(w.kind)||w.cable?.protocol==='cannect'||(w.construction&&!['pair','twisted','triple'].includes(w.construction)))fail(`Circuit ${id} must be a power circuit or raw CAN pair.`);if(w.harness&&w.harness.trunk!==trunk.id)fail(`Circuit ${id} already belongs to another trunk.`);orientation(p,w,a,b);}
 for(const id of trunk.wireIds)if(!wireIds.includes(id)){const w=find(p.wires,id,'Circuit');if(w.harness?.trunk===trunk.id)delete w.harness;}
 const used=new Set(wireIds.filter(id=>previous.has(id)).map(id=>previous.get(id).id));let n=1;
 const slots=wireIds.map(id=>{const w=find(p.wires,id,'Circuit'),prior=previous.get(id);let slotId=prior?.id;if(!slotId){while(used.has('slot-'+n))n++;slotId='slot-'+n++;used.add(slotId);}return{id:slotId,label:w.name||w.id,kind:w.kind,awg:String(w.awg??(w.kind==='power'?12:22)),connector:prior?.connector||'powerpole',...(w.construction==='triple'?{conductors:3}:{})};});
 a.bank={...config(a),slots:clone(slots)};b.bank={...config(b),slots:clone(slots)};trunk.wireIds=clone(wireIds);mapSlots(p,trunk);validateHarnesses(p);return{project:p,trunk};
}
