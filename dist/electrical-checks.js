import {connectionClasses} from './connections.js?v=55';
import {minimumGauge,protectionType} from './fuse-rules.js?v=13';
import {batteryConnectorGauges,batteryEndpointError} from './battery-feeds.js?v=3';
import {policyRecipes,policySources} from './power-policies.js?v=13';
import {canNetworks} from './can-devices.js?v=18';
import {rawDefinition} from './custom-parts.js?v=12';

const canGuide='https://frcdocs.wpilib.org/en/latest/docs/hardware/hardware-basics/can-wiring-basics.html';
const mainBreaker=p=>p.type==='breaker'||p.type.startsWith('catalog-120a-main-breaker-');
const mainPD=def=>def?.ports.some(p=>p.id==='battery-positive');
const portKey=e=>JSON.stringify([e.part,e.port]);

export function electricalChecks(project,library){
 const issues=[],season=project.season??2027;
 const parts=new Map(project.parts.map(p=>[p.id,p]));
 const defs=new Map(project.parts.map(p=>[p.id,rawDefinition(p,library)]));
 const feeds=project.wires.filter(w=>w.kind==='power');
 const add=(rule,message,ids,wire,source,reference)=>{
  const published=season===2026&&rule;
  const label=reference||(published?'2026 '+rule:rule?'2027 planning · 2026 '+rule:'2027 planning');
  issues.push({ids:[...new Set(ids)],wire:wire?.id,message,reference:label,source:source||policySources.manual2026});
 };
 const pd=project.parts.filter(p=>mainPD(defs.get(p.id)));
 const batteries=project.parts.filter(p=>batteryConnectorGauges[p.type]);
 const breakers=project.parts.filter(mainBreaker);
 const main=[...batteries,...breakers,...pd];
 if(main.length){
  for(const [name,devices] of [['battery connector',batteries],['main breaker',breakers],['main power distribution device',pd]]){
   if(devices.length!==1)add('R609','Use one '+name+' in the main power path.',(devices.length?devices:main).map(p=>p.id));
  }
  if(batteries.length===1&&breakers.length===1&&pd.length===1){
   const [battery,breaker,distribution]=[batteries[0],breakers[0],pd[0]];
   const expected=[[battery,'positive',breaker,null],[breaker,null,distribution,'battery-positive'],[battery,'negative',distribution,'battery-negative']];
   const used=new Set();
   for(const [from,a,to,b] of expected){
    const match=feeds.filter(w=>[[w.from,w.to],[w.to,w.from]].some(([u,v])=>u.part===from.id&&v.part===to.id&&(!a||u.port===a)&&(!b||v.port===b)));
    const ids=[from.id,to.id];
    if(match.length!==1){
     add('R609',from.name+' → '+to.name+' · Connect one '+(a==='negative'?'negative return':'positive lead')+'.',ids,match[0]);
     continue;
    }
    const w=match[0],terminal=[w.from,w.to].find(e=>e.part===breaker.id);
    const error=batteryEndpointError(project,w.from,w.to);
    if(error||terminal&&used.has(terminal.port))add('R609',error||'Use separate LINE and LOAD terminals on the main breaker.',ids,w);
    if(terminal)used.add(terminal.port);
    if(Number(w.awg)>6||w.construction&&w.construction!=='single')add('R609','Use a single 6 AWG or larger main power conductor.',ids,w);
   }
  }
 }
 const branches=new Map();
 for(const wire of feeds){
  for(const [end,load] of [[wire.from,wire.to],[wire.to,wire.from]]){
   const source=parts.get(end.part),def=defs.get(end.part);
   if(!source||!def||!end.port)continue;
   const classes=connectionClasses(def).filter(c=>c.kind==='power'&&c.ports.includes(end.port));
   if(!classes.length)continue;
   const cls=classes.find(c=>c.id!=='protected-unswitched')||classes[0];
   const entries=branches.get(portKey(end))||[];
   entries.push({wire,source,load,cls,end});
   branches.set(portKey(end),entries);
  }
 }
 const totals=new Map();
 for(const entries of branches.values()){
  const {source,cls,end,wire}=entries[0],ids=[source.id,...entries.map(e=>e.load.part)];
  const channel=source.name+' / '+end.port;
  const ratings=new Set(entries.map(e=>e.wire.breakerAmps));
  const rating=Number(wire.breakerAmps);
  const current=entries.reduce((sum,e)=>sum+(Number(e.wire.currentA)||0),0);
  const type=protectionType(source.type,end.port);
  if(entries.length>1)add('R618',channel+' · Multiple direct connections share this terminal. Check the splice and branch protection.',ids,wire);
  if(ratings.size>1)add('R621',channel+' · Conflicting protection ratings on one channel.',ids,wire);
  if(!Number.isFinite(rating)||rating<=0||rating>40)add('R621',channel+' · Specify the branch protection rating.',ids,wire);
  else{
   const pneumatic=entries.length===1&&/pneumatic hub|pneumatic control module/i.test(defs.get(entries[0].load.part)?.name||'');
   const exception=source.type==='pdh'&&type==='fuse'&&rating===20&&pneumatic;
   if(cls.maxCurrent&&rating>cls.maxCurrent&&!exception)add(type==='fuse'?'R620':'R621',channel+' · '+rating+' A exceeds the '+cls.maxCurrent+' A channel limit.',ids,wire);
   const limit=minimumGauge(rating,type);
   for(const entry of entries)if(limit&&Number(entry.wire.awg)>limit)
    add('R622',channel+' · '+rating+' A '+type+' needs '+limit+' AWG or larger. Check any factory lead exception.',[source.id,entry.load.part],entry.wire);
  }
  if(current>0){
   const total=totals.get(source.id)||{current:0,ids:[source.id]};
   total.current+=current;total.ids.push(...ids.slice(1));totals.set(source.id,total);
   const limit=Math.min(rating||Infinity,cls.maxCurrent||Infinity);
   if(current>limit)add(null,channel+' · Declared load '+current.toFixed(1)+' A exceeds '+limit+' A.',ids,wire,policySources.wiring,'Load estimate · WPILib');
  }
  if(cls.supportsActuators===false&&entries.some(e=>/motor control|motor|actuator/i.test(defs.get(e.load.part)?.category||'')))
   add('R621',channel+' · Use an unswitched output for the actuator.',ids,wire);
 }
 for(const [id,total] of totals){
  if(parts.get(id).type==='rev-mini-power-module'&&total.current>40)
   add(null,parts.get(id).name+' · Declared output load '+total.current.toFixed(1)+' A exceeds 40 A.',total.ids,null,'https://docs.revrobotics.com/ion-control/mpm/specs','Load estimate · REV');
 }
 for(const part of project.parts){
  const recipe=policyRecipes.find(r=>r.default&&r.season===season&&r.targetTypes.includes(part.type));
  if(!recipe)continue;
  const radio=recipe.targetPort==='power';
  const incoming=feeds.filter(w=>[w.from,w.to].some(e=>e.part===part.id&&e.port===recipe.targetPort));
  const rule=radio&&part.type!=='catalog-vh-109-radio-v2'?'R616–R617':null;
  const source=rule?policySources.manual2026:radio?policySources.radioV2:policySources.productionSystemcore;
  if(!incoming.length){
   add(rule,part.name+' · '+(radio?'Check the direct DC feed or verify a supported power injector.':'Connect the PWR/BRIDGE power input.'),[part.id],null,source);
   continue;
  }
  for(const w of incoming){
   const end=w.to.part===part.id?w.from:w.to;
   const branch=branches.get(portKey(end));
   const sourcePart=parts.get(end.part);
   const valid=branch&&mainPD(defs.get(end.part))&&branch[0].cls.id!=='switched'&&branch.length===1;
   const sharedPdp=radio&&sourcePart.type==='catalog-power-distribution-panel'&&end.port==='aux-pcm'&&Number(w.breakerAmps)===20;
   if(sharedPdp&&branch.length<=2&&branch.every(e=>e.wire===w||/pneumatic control module/i.test(defs.get(e.load.part)?.name||'')))continue;
   if(!valid||Number(w.breakerAmps)!==recipe.breakerAmps)
    add(rule,part.name+' · '+(season===2027?'Planning target: ':'')+'Use a dedicated, unswitched main PD output with '+recipe.breakerAmps+' A protection.',[part.id,sourcePart.id],w,source);
  }
 }
 for(const bus of canNetworks(project,library).buses){
  if(bus.hosts.length!==1)continue;
  if(bus.members.every(m=>m.degree===2))
   add(null,bus.label+' · Open the CAN loop and terminate the two ends.',bus.members.map(m=>m.part.id),null,canGuide,'CAN · WPILib');
  const ends=bus.members.filter(m=>m.degree===1&&m.part!==bus.hosts[0]);
  for(const {part} of ends){
   if(part.type==='can-termination-resistor'||['pdh','catalog-power-distribution-panel'].includes(part.type))continue;
   const wire=project.wires.find(w=>w.kind==='can'&&[w.from,w.to].some(e=>e.part===part.id));
   add(null,bus.label+' · Check for a 120 Ω terminator at '+part.name+'.',[part.id],wire,canGuide,'CAN · WPILib');
  }
  for(const {part,degree} of bus.members){
   if(degree===2&&['pdh','catalog-power-distribution-panel'].includes(part.type))
    add(null,bus.label+' · Check that the termination jumper on '+part.name+' is OFF between devices.',[part.id],null,canGuide,'CAN · WPILib');
   if(degree===2&&part===bus.hosts[0])
    add(null,bus.label+' · Check the built-in termination at the CAN host. Place the host at one end.',[part.id],null,canGuide,'CAN · WPILib');
   if(degree>2)
    add(null,bus.label+' · Check the CAN branch at '+part.name+'. Use a daisy chain.',[part.id],null,canGuide,'CAN · WPILib');
  }
 }
 return issues;
}
