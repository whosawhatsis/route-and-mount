// Planning CAN addresses. Setting these fields does not reprogram physical hardware.
export const canAddressSources={rev:'https://docs.revrobotics.com/brushless/spark-max/control-interfaces',ctre:'https://v6.docs.ctr-electronics.com/_/downloads/en/stable/pdf/'};
const defaults={minId:0,maxId:62,defaultBus:'CAN'};
const text=(def,type)=>`${type||''} ${def?.name||''} ${def?.short||''}`.toLowerCase().replace(/[-_]/g,' ');
const known=[
 [/spark\s*(?:max|flex|lite)/,'rev:motor-controller','REV SPARK motor controller'],
 [/talon\s*fxs/,'ctre:talon-fxs','CTRE Talon FXS'],[/talon\s*srx/,'ctre:talon-srx','CTRE Talon SRX'],[/talon\s*fx\b|kraken\s*x(?:44|60)|falcon\s*500/,'ctre:talon-fx','CTRE Talon FX integral controller'],
 [/victor\s*spx/,'ctre:victor-spx','CTRE Victor SPX'],
 [/power\s*distribution\s*hub|\bpdh\b/,'rev:power-distribution','REV power distribution'],
 [/power\s*distribution\s*panel|\bpdp\b/,'ctre:power-distribution','CTRE power distribution'],
 [/pneumatic\s*hub|\bph\b/,'rev:pneumatics','REV pneumatics'],[/pneumatics?\s*control\s*module|\bpcm\b/,'ctre:pneumatics','CTRE pneumatics'],
 [/servo\s*hub/,'rev:servo-hub','REV Servo Hub'],[/pigeon\s*2/,'ctre:pigeon2','CTRE Pigeon2'],[/pigeon/,'ctre:pigeon','CTRE Pigeon'],[/cancoder|can\s*coder/,'ctre:cancoder','CTRE CANcoder'],[/candi\b|can\s*di\b/,'ctre:candi','CTRE CANdi'],[/canrange|can\s*range/,'ctre:canrange','CTRE CANrange'],[/canifier/,'ctre:canifier','CTRE CANifier'],
 [/thrifty\s*nova/,'thrifty:motor-controller','Thrifty Nova'],[/venom/,'playingwithfusion:venom','Venom integral controller']
];
export function canCapabilities(def={},type=''){
 const name=text(def,type),no=reason=>({...defaults,addressable:false,addressNamespace:null,reason});
 if(def.canAddressable===false)return no('Definition explicitly excludes device addressing.');
 if(/system\s*core|motion\s*core|canivore/.test(name))return no('CAN host/interface: its buses are named separately from device IDs.');
 if(/cannect|can\s*nect|connector\s*bank|harness\s*exit|harness\s*entry|canender|can\s*ender|termination\s*resistor|can\s*adapter/.test(name)||/connectors?|harness/i.test(def.category||''))return no('Passive connector, wiring adapter, or termination device.');
 if(/power\s*distribution\s*panel\s*(?:2(?:\s*0)?|ii)\b|\bpdp\s*2\b/.test(name))return no('PDP2 has no CAN interface.');
 if(/nav\s*x/.test(name)&&def.canAddressable!==true)return no('No verified addressable CAN interface for this navX model.');
 const rawCAN=(def.ports||[]).some(p=>p.kind==='can'&&!p.unresolved&&p.protocol!=='cannect');
 if(!rawCAN&&def.canAddressable!==true)return no('No raw CAN device port is modeled.');
 const match=known.find(([pattern])=>pattern.test(name));
 if(match)return{...defaults,addressable:true,addressNamespace:match[1],namespaceVerified:false,reason:match[2],limitVerified:/^ctre:/.test(match[1]),note:'0–62 is the workbench planning range. Check vendor firmware limits; collision grouping is advisory, not a full CAN arbitration-ID validator.'};
 const maker=String(def.maker||'unknown').trim().toLowerCase(),model=String(type||def.name||'unknown').trim().toLowerCase();
 return{...defaults,addressable:true,addressNamespace:`unverified:${maker}:${model}`,namespaceVerified:false,limitVerified:false,reason:'CAN-capable device; verify that this model accepts a configurable ID and confirm its vendor range.',note:'Unknown device capability and namespace are provisional.'};
}
function definition(part,library){return library?.[part.type];}
export function validateCANSettings(part,library){
 const hasId=part.canId!==undefined,hasBus=part.canBus!==undefined;
 if(!hasId&&!hasBus)return part;
 const def=definition(part,library);
 if(!def)throw new Error('Unknown component type for CAN settings: '+part.type);
 const cap=canCapabilities(def,part.type);
 if(!cap.addressable)throw new Error('This component does not have a configurable CAN device ID: '+cap.reason);
 if(hasId&&(!Number.isInteger(part.canId)||part.canId<cap.minId||part.canId>cap.maxId))throw new Error(`CAN ID must be an integer from ${cap.minId} to ${cap.maxId}.`);
 if(hasBus&&(typeof part.canBus!=='string'||!part.canBus.trim()||part.canBus.length>80||/[\u0000-\u001f\u007f]/.test(part.canBus)))throw new Error('CAN bus must be a nonempty name of at most80 characters without control characters.');
 return part;
}
// CAN wires retain their logical endpoints through inline connectors and trunks.
export function canNetworks(project,library){
 const parts=new Map((project.parts||[]).map(p=>[p.id,p]));
 const nodes=new Map(),networks=new Map();
 function node(end){
  const part=parts.get(end?.part);
  if(!part||!end.port)return;
  const def=definition(part,library),name=text(def,part.type);
  const systemcore=/system\s*core/.test(name),canivore=/canivore/.test(name);
  const host=systemcore||canivore;
  const port=def?.ports?.find(port=>port.id===end.port);
  if(host&&port?.kind!=='can')return;
  // A bank can carry multiple independent CAN circuits, one per slot.
  const key=JSON.stringify([part.id,host||part.type==='connector-bank'?end.port:null]);
  if(!nodes.has(key))nodes.set(key,{part,neighbors:new Set(),
   label:host?(systemcore?`${part.name||def.name} · ${port.label||port.id}`:part.name||def.name):null});
  return key;
 }
 for(const wire of project.wires||[]){
  if(wire.kind!=='can'&&wire.cable?.protocol!=='cannect')continue;
  const a=node(wire.from),b=node(wire.to);
  if(a&&b){nodes.get(a).neighbors.add(b);nodes.get(b).neighbors.add(a);}
 }
 const visited=new Set(),conflicts=[];
 for(const key of nodes.keys()){
  if(visited.has(key)||!nodes.get(key).neighbors.size)continue;
  const group=[],pending=[key];
  while(pending.length){
   const current=pending.pop();
   if(visited.has(current))continue;
   visited.add(current);group.push(current);
   pending.push(...nodes.get(current).neighbors);
  }
  const hosts=group.filter(id=>nodes.get(id).label);
  const label=hosts.length===1?nodes.get(hosts[0]).label:hosts.length?'Multiple CAN host ports':'Unassigned CAN bus';
  const network={key:hosts.length===1?hosts[0]:group.sort()[0],label};
  for(const id of group){
   const part=nodes.get(id).part;
   if(canCapabilities(definition(part,library),part.type).addressable)networks.set(part.id,network);
  }
  if(hosts.length>1)conflicts.push({severity:'warning',code:'multiple-can-hosts',
   partIds:[...new Set(hosts.map(id=>nodes.get(id).part.id))],
   message:`CAN host ports share a wired network: ${hosts.map(id=>nodes.get(id).label).join(', ')}.`});
 }
 return {networks,conflicts};
}

export function canIdIssues(project,library){
 const {networks,conflicts:issues}=canNetworks(project,library),groups=new Map();
 for(const part of project.parts||[]){
  try{validateCANSettings(part,library);}catch(error){issues.push({severity:'error',code:'invalid-can-settings',part:part.id,partIds:[part.id],message:error.message});continue;}
  if(part.canId===undefined)continue;
  const cap=canCapabilities(definition(part,library),part.type);
  if(!cap.addressable)continue;
  const network=networks.get(part.id),bus=network?.label||part.canBus?.trim()||cap.defaultBus;
  const key=JSON.stringify([network?.key||bus,cap.addressNamespace,part.canId]);
  const group=groups.get(key)||{bus,namespace:cap.addressNamespace,canId:part.canId,parts:[]};group.parts.push(part);groups.set(key,group);
 }
 for(const group of groups.values())if(group.parts.length>1)issues.push({severity:'warning',code:'possible-can-id-collision',bus:group.bus,canId:group.canId,addressNamespace:group.namespace,partIds:group.parts.map(p=>p.id),message:`Possible CAN ID conflict: ${group.parts.map(p=>p.name||p.id).join(', ')} use ID${group.canId} on bus ${group.bus}. Verify vendor device-class addressing; this is an advisory grouping.`});
 return issues;
}
