import {bankDefinition} from './harness.js?v=51';
const port=(id,label,x,y,kind)=>({id,label,x,y,kind});
const power=(w,h)=>[port('power','12V input',w/2,h,'power')];
export const kinds={power:{label:'Power',color:'#ef835f',awg:'12'},can:{label:'CAN',color:'#e6c859',awg:'22'},ethernet:{label:'Ethernet',color:'#73b9f5',awg:'24'},signal:{label:'Signal',color:'#b89cf5',awg:'22'}};
// shortcut: library shapes and connector locations are schematic; verify vendor CAD before fabrication.
export const library={
 systemcore:{name:'SystemCore',maker:'Limelight',category:'Control',w:135.5,h:71.5,color:'#a8c1b2',accuracy:'Provisional envelope · schematic ports',source:'https://docs.wpilib.org/en/latest/docs/software/systemcore-info/systemcore-introduction.html',ports:[...power(135.5,71.5),...Array.from({length:5},(_,i)=>port(`can${i}`,`CAN ${i}`,20+i*23,0,'can')),port('eth','Ethernet',135.5,35,'ethernet'),port('io','Smart I/O',0,35,'signal')]},
 pdh:{name:'Power Distribution Hub',short:'REV PDH',maker:'REV',category:'Power',w:225.425,h:111.125,color:'#b19bdd',accuracy:'Vendor body dimensions · schematic ports',source:'https://docs.revrobotics.com/ion-control/pdh/specs',ports:[port('battery','Battery input',0,55,'power'),...Array.from({length:20},(_,i)=>port(`ch${i}`,`Channel ${i}`,20+(i%10)*20,i<10?0:111.125,'power')),port('can','CAN',225.425,55,'can')]},
 sparkmax:{name:'SPARK MAX',maker:'REV',category:'Motor control',w:35,h:70,color:'#b19bdd',accuracy:'Vendor nominal envelope · schematic ports',source:'https://www.revrobotics.com/rev-11-2158/',ports:[...power(35,70),port('can','CAN',17.5,0,'can'),port('motor','Motor output',35,35,'power'),port('encoder','Encoder',0,35,'signal')]},
 sparkflex:{name:'SPARK Flex',maker:'REV',category:'Motor control',w:38,h:89,color:'#b19bdd',accuracy:'Approximate envelope · schematic ports',source:'https://www.revrobotics.com/',ports:[...power(38,89),port('can','CAN',19,0,'can'),port('motor','Motor output',38,45,'power')]},
 ph:{name:'Pneumatic Hub',maker:'REV',category:'Pneumatics',w:89,h:89,color:'#b19bdd',accuracy:'Approximate envelope · schematic ports',source:'https://www.revrobotics.com/',ports:[...power(89,89),port('can','CAN',44,0,'can'),port('compressor','Compressor',89,44,'power'),port('solenoid','Solenoids',0,44,'signal')]},
 rpm:{name:'Radio Power Module',short:'REV RPM',maker:'REV',category:'Power',w:57,h:44,color:'#b19bdd',accuracy:'Approximate envelope · schematic ports',source:'https://www.revrobotics.com/',ports:[...power(57,44),port('poe','PoE output',57,22,'ethernet'),port('eth','Ethernet',0,22,'ethernet')]},
 radio:{name:'VH-109 Radio',maker:'Vivid Hosting',category:'Networking',w:100,h:70,color:'#73b9f5',accuracy:'Approximate envelope · schematic ports',source:'https://docs.wpilib.org/en/latest/docs/controls-overviews/control-system-hardware.html',ports:[...power(100,70),port('eth','Ethernet',0,35,'ethernet'),port('poe','PoE',100,35,'ethernet')]},
 canivore:{name:'CANivore',maker:'CTRE',category:'Control',w:60,h:40,color:'#ef835f',accuracy:'Approximate envelope · schematic ports',source:'https://docs.wpilib.org/en/latest/docs/controls-overviews/control-system-hardware.html',ports:[...power(60,40),port('can','CAN FD',30,0,'can'),port('usb','USB / signal',0,20,'signal')]},
 pigeon:{name:'Pigeon 2',maker:'CTRE',category:'Sensors',w:38,h:38,color:'#ef835f',accuracy:'Approximate envelope · schematic ports',source:'https://docs.wpilib.org/en/latest/docs/controls-overviews/control-system-hardware.html',ports:[...power(38,38),port('can','CAN',19,0,'can')]},
 breaker:{name:'120A Main Breaker',maker:'Generic',category:'Power',w:90,h:40,color:'#ef835f',accuracy:'Approximate envelope · schematic ports',ports:[port('in','Battery side',0,20,'power'),port('out','Distribution side',90,20,'power')]},
 battery:{name:'12V Robot Battery',maker:'Generic',category:'Power',w:181,h:76,color:'#ef835f',accuracy:'Approximate envelope · schematic ports',ports:[port('out','Battery connector',181,38,'power')]},
 exit:{name:'Harness Exit',maker:'Layout anchor',category:'Routing',w:26,h:26,color:'#8fa3b8',accuracy:'Virtual off-board connection point',ports:[port('power','Power',0,13,'power'),port('can','CAN',13,0,'can'),port('signal','Signal',26,13,'signal')]}
};
function legacyDemo(){return{version:1,name:'Split-board concept',boards:[{id:'board-main',name:'Main electronics',x:0,y:0,width:457.2,height:457.2,shape:'rectangle',outline:[[0,0],[457.2,0],[457.2,457.2],[0,457.2]],holes:[]},{id:'board-control',name:'Control & network',x:508,y:0,width:254,height:457.2,shape:'rectangle',outline:[[0,0],[254,0],[254,457.2],[0,457.2]],holes:[]}],parts:[{id:'pdh-1',type:'pdh',name:'Power distribution',board:'board-main',x:105,y:75,angle:0},{id:'breaker-1',type:'breaker',name:'Main breaker',board:'board-main',x:35,y:280,angle:0},{id:'spark-1',type:'sparkmax',name:'Intake motor',board:'board-main',x:210,y:270,angle:0},{id:'spark-2',type:'sparkmax',name:'Elevator motor',board:'board-main',x:310,y:270,angle:0},{id:'core-1',type:'systemcore',name:'SystemCore',board:'board-control',x:55,y:80,angle:0},{id:'radio-1',type:'radio',name:'Field radio',board:'board-control',x:70,y:250,angle:0}],wires:[{id:'wire-1',name:'SystemCore power',kind:'power',awg:'18',slack:50,from:{part:'pdh-1',port:'ch19'},to:{part:'core-1',port:'power'},points:[[305,220],[630,220]]},{id:'wire-2',name:'Motor CAN',kind:'can',awg:'22',slack:30,from:{part:'core-1',port:'can0'},to:{part:'spark-1',port:'can'},points:[[583,45],[390,45],[390,240],[227.5,240]]},{id:'wire-3',name:'Radio network',kind:'ethernet',awg:'24',slack:50,from:{part:'core-1',port:'eth'},to:{part:'radio-1',port:'eth'},points:[[730,115],[730,225],[558,225],[558,285]]}]};}

// Catalog identities follow the manual/announcements; placeholder geometry is explicitly separate.
import {officialInventory} from './official-inventory.js?v=12';
const aliases={'SPARK MAX':'sparkmax','SPARK Flex':'sparkflex','Power Distribution Hub':'pdh','Pneumatic Hub':'ph','Radio Power Module':'rpm','CANivore':'canivore','VH-109 Radio V1.0':'radio','120A Main Breaker CB185-120':'breaker','Systemcore 4 GB':'systemcore','EnerSys NP18-12':'battery'};
const templates={
 'Motor control':{w:60,h:40,ports:[...power(60,40),port('can','CAN / control',30,0,'can'),port('motor','Motor output',60,20,'power')]},
 'Power distribution':{w:180,h:110,ports:[port('battery','Battery input',0,55,'power'),...Array.from({length:8},(_,i)=>port(`ch${i}`,`Output ${i}`,20+i*20,110,'power')),port('can','CAN',180,55,'can')]},
 'Circuit protection':{w:30,h:20,ports:[port('in','Input',0,10,'power'),port('out','Output',30,10,'power')]},
 'Motors':{w:60,h:60,ports:[port('motor','Motor power',30,60,'power'),port('control','Control / encoder',30,0,'signal')]},
 'Batteries':{w:181,h:76,ports:[port('out','Battery connector',181,38,'power')]},
 'Connectors':{w:30,h:20,ports:[port('in','Connection A',0,10,'power'),port('out','Connection B',30,10,'power')]},
 'Networking':{w:100,h:70,ports:[...power(100,70),port('eth','Ethernet A',0,35,'ethernet'),port('eth2','Ethernet B',100,35,'ethernet')]},
 'Servo':{w:40,h:20,ports:[port('servo','PWM / servo',20,0,'signal')]},
 'Control':{w:80,h:50,ports:[...power(80,50),port('signal','Signal',0,25,'signal'),port('can','CAN',40,0,'can')]}
};
for(const item of officialInventory){
 const key=aliases[item.name]||'catalog-'+item.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
 const known=library[key];let model=known;
 if(!model&&/^Systemcore [24] GB$/.test(item.name))model=library.systemcore;
 if(!model){const template=templates[item.category]||{w:60,h:40,ports:[...power(60,40),port('signal','Signal / control',30,0,'signal')]};model={...template,ports:structuredClone(template.ports),color:'#8fa3b8',accuracy:'Placeholder envelope · schematic ports'};}
 library[key]={...model,...item,geometrySource:model.source,short:known?.short,name:item.name,catalog:true,verifiedEnvelope:['pdh','sparkmax'].includes(key),accuracy:['pdh','sparkmax'].includes(key)?model.accuracy:/^Systemcore [24] GB$/.test(item.name)?'Provisional envelope · schematic ports':'Placeholder envelope · schematic ports'};
}
import {vendorFootprints} from './vendor-footprints.js?v=12';
import {revFootprints} from './rev-footprints.js?v=14';
import {radioFootprints,portCorrections} from './radio-footprints.js?v=13';
for(const[key,fp]of Object.entries({...vendorFootprints,...revFootprints,...radioFootprints})){
 if(!library[key])continue;const prior=library[key],retiredPorts=prior.ports.filter(p=>!fp.ports.some(n=>n.id===p.id)).map(p=>({...p,x:p.x*fp.w/prior.w,y:p.y*fp.h/prior.h,label:'Obsolete schematic anchor: '+p.label,unresolved:true}));library[key]={...prior,...fp,retiredPorts,source:prior.source,geometrySource:fp.cadSource,provenance:fp.provenance||fp.geometryNote};
}
for(const[key,patch]of Object.entries(portCorrections)){
 const d=library[key];if(!d)continue;const retired=d.ports.filter(p=>(patch.retire||[]).includes(p.id)).map(p=>({...p,label:'Obsolete grouped connector: '+p.label,unresolved:true}));
 d.ports=[...d.ports.filter(p=>!(patch.retire||[]).includes(p.id)&&!patch.ports.some(q=>q.id===p.id)),...patch.ports];d.retiredPorts=[...(d.retiredPorts||[]),...retired];d.portSource=patch.source;
}
library.pdh.connectionClasses=[
 {id:'high-current',label:'High-current outputs (0–19)',ports:Array.from({length:20},(_,i)=>'ch'+i),kind:'power',maxCurrent:40,voltage:12,exclusive:true},
 {id:'low-current',label:'Low-current outputs (20–22)',ports:['ch20','ch21','ch22'],kind:'power',maxCurrent:15,voltage:12,exclusive:true},
 {id:'switched',label:'Switched output (23)',ports:['ch23'],kind:'power',maxCurrent:15,voltage:12,exclusive:true,supportsActuators:false},
 {id:'protected-unswitched',label:'Protected unswitched feed (10 A)',ports:Array.from({length:23},(_,i)=>'ch'+i),kind:'power',maxCurrent:10,voltage:12,exclusive:true}
];
if(library['catalog-power-distribution-panel'])library['catalog-power-distribution-panel'].connectionClasses=[
 {id:'high-current',label:'40 A bank (0–7)',ports:Array.from({length:8},(_,i)=>'ch'+i),kind:'power',maxCurrent:40,voltage:12,exclusive:true},
 {id:'medium-current',label:'30 A bank (8–15)',ports:Array.from({length:8},(_,i)=>'ch'+(i+8)),kind:'power',maxCurrent:30,voltage:12,exclusive:true},
 {id:'protected-unswitched',label:'Dedicated protected feed (10 A)',ports:Array.from({length:16},(_,i)=>'ch'+i),kind:'power',maxCurrent:10,voltage:12,exclusive:true}
];
// Production Systemcore power moved to Bridge; old alpha anchors remain only for migration.
for(const key of ['systemcore','catalog-systemcore-2-gb']){
 const d=library[key];if(!d)continue;
 const alpha=d.ports.find(p=>p.id==='power');
 if(alpha)d.retiredPorts.push({...alpha,label:'Removed alpha POWER connector — reconnect to Bridge',unresolved:true});
 d.ports=d.ports.filter(p=>p.id!=='power').map(p=>p.id==='bridge'?{...p,kind:'power',label:'Bridge / power input',positionBasis:'Alpha CAD Bridge opening; production cable/pinout needs verification'}:p);
 d.verifiedPorts=false;d.accuracy='Vendor CAD envelope · alpha connector geometry; production Bridge power requires verification';
 d.portSource='https://www.firstinspires.org/community-blog/control-system-update-first-tech-challenge-edition';
}
import {additionalParts} from './additional-parts.js?v=13';
for(const [key,value] of Object.entries(additionalParts))library[key]={...value,supplemental:true};
for(const d of Object.values(library))for(const p of d.ports){
 if(/VH-109/.test(d.name)&&p.kind==='ethernet')p.connector='RJ45';
 if(d.short==='REV PDH'&&/^ch\d+$/.test(p.id))p.connector='WAGO';
 if(!p.connector&&/lead pair|lead group|case exit/i.test(p.label||''))p.pigtail=true;
}
import {miniPowerModule} from './mini-power-module.js?v=13';
library['rev-mini-power-module']=miniPowerModule;
import {cancoderParts} from './cancoder.js?v=13';
Object.assign(library,cancoderParts);
import {currentFootprints} from './current-footprints.js?v=12';
for(const [key,fp] of Object.entries(currentFootprints)){
 const old=library[key];if(!old)continue;
 const retired=fp.ports?old.ports.filter(p=>!fp.ports.some(q=>q.id===p.id)).map(p=>({...p,unresolved:true,label:'Retired revision anchor: '+p.label})):[];
 library[key]={...old,...fp,retiredPorts:[...(old.retiredPorts||[]),...retired]};
}
for(const key of ['systemcore','catalog-systemcore-2-gb']){
 for(const p of library[key].ports){
  if(p.id==='rsl')Object.assign(p,{label:'RSL · Robot Signal Light output',marking:'RSL',role:'output',conductors:2,construction:'pair'});
  else if(p.id==='bridge')p.marking='BRIDGE';
  else if(p.id==='link')p.marking='LINK';
  else if(p.id==='eth')p.marking='ETH';
  else if(p.id==='io')p.marking='SMART I/O';
  else if(/^io\d$/.test(p.id))p.marking=p.id.toUpperCase();
  else if(p.id==='i2c')p.marking='I²C';
  else if(/^i2c\d$/.test(p.id))p.marking='I²C'+p.id.at(-1);
  else if(/^(can|usb)\d$/.test(p.id))p.marking=p.id.toUpperCase();
 }
}
import {customParts,rawDefinition} from './custom-parts.js?v=12';
import {hardwareAdditions} from './hardware-additions.js?v=18';
Object.assign(library,customParts);
for(const [key,value] of Object.entries(hardwareAdditions))library[key]={...library[key],...value,geometrySource:value.geometrySource||value.source||library[key]?.geometrySource,source:library[key]?.catalog?library[key].source:value.source||library[key]?.source,name:library[key]?.catalog?library[key].name:value.name||library[key]?.name};
// Limelight 4 drawing: four through-bores on 72 × 40 mm centers.
const ll4=library.limelight4;
ll4.holes=[-36,36].flatMap(dx=>[-20,20].map(dy=>({x:ll4.w/2+dx,y:ll4.h/2+dy,d:5.11})));
for(const [model,width] of [[44,47.4],[60,63.5]]){
 const part=library['catalog-kraken-x'+model],height=75,scale=model/60;
 const source=`https://docs.wcproducts.com/welcome/electronics/kraken-x${model}/kraken-x${model}-motor/overview-and-features/physical-specifications`;
 const rearPort=(id,label,kind,offsetY,offsetX,labels,role)=>{
  const x=width/2,y=height/2+offsetY*scale;
  return {...port(id,label,x,y,kind),dx:0,dy:1,fixedExit:true,entryZ:1,hitRadius:1.6,role,conductors:2,connector:'ring terminal',
   pins:labels.map((label,i)=>({label,x:x+offsetX[i]*scale,y}))};
 };
 const can=rearPort('can','CAN H/L · 1','can',17,[-6.2,6.2],['H','L'],'bidirectional');
 // Two cable landing points share the same physical CAN screw pair.
 const canOut={...can,id:'can-out',label:'CAN H/L · 2',x:can.x+6.2*scale,sharedTerminal:'can',marking:'2'};
 can.marking='1';
 Object.assign(part,{category:'Motor control',w:width,h:height,color:'#d1a050',geometrySource:source,cadSource:source,
  verifiedEnvelope:true,accuracy:'Vendor envelope · rear terminal positions estimated from illustration',
  mountingNote:'Factory mounting holes are on the shaft face. This footprint shows the wiring face. Enter a custom pattern for a separate motor mount.',
  ports:[rearPort('power','12 V power input','power',12,[13.7,-13.7],['+','−'],'input'),
   can,canOut]});
}
for(const [id,part] of Object.entries(library)){
 const kraken=/^catalog-kraken-x(?:44|60)$/.test(id);
 const round=(part.category==='Motors'&&!/linear-actuator/.test(id))||/talon-fx-integral-controller|venom-integral-controller/.test(id);
 if(!kraken&&!round)continue;
 const {w,h}=part,x=w/2,y=h/2;
 const radius=kraken?Math.min(w*(id.endsWith('44')?44/47.4:60/63.5),h*.86)/2:Math.min(w,h)*.49;
 const angle=kraken?Math.atan2(.82,-.57):0;
 const arc=2*Math.PI-(kraken?2*(angle-Math.PI/2):0);
 part.outline=Array.from({length:64},(_,i)=>{
  const a=angle+arc*i/(kraken?63:64);
  return [x+radius*Math.cos(a),y+radius*Math.sin(a)];
 });
 if(kraken)part.outline.push([x+radius*.25,y+radius*1.115],[x-radius*.25,y+radius*1.115]);
 part.motorRear=kraken?'kraken':'round';
}
for(const [model,awg,w,h,pitch,source] of [
 ['SB50','6',48,36.6,19.05,'https://www.connex-electronics.com/html/products/anderson/pdfs/992.pdf'],
 ['SB120','4',63.5,46.4,25.4,'https://www.andersonpower.com/content/dam/ideal-anderson-power-dotcom/product-assets/default/data-sheets/ds-sb120.pdf']
]){
 const old=library['catalog-anderson-'+model.toLowerCase()+'-connector'];
 old.legacyOnly=true;
 library['battery-'+model.toLowerCase()]={...old,legacyOnly:false,name:'Anderson '+model+' battery connector',
  short:model+' · '+awg+' AWG',category:'Battery connectors',w,h,source,geometrySource:source,
  catalog:false,supplemental:true,verifiedEnvelope:true,accuracy:'Anderson housing drawing · schematic lead exits',ports:[
   {...port('positive','Battery + · to main breaker',w,(h-pitch)/2,'power'),role:'output',polarity:'+',conductors:1,connector:'pigtail',pigtail:true},
   {...port('negative','Battery − · to power distribution',w,(h+pitch)/2,'power'),role:'output',polarity:'−',conductors:1,connector:'pigtail',pigtail:true}
  ]};
}
for(const [id,def] of Object.entries(library)){
 if(id==='battery'||def.category==='Batteries'||id==='catalog-sb50-sb120-adapter')def.legacyOnly=true;
}
for(const def of Object.values(library)){
 const battery=def.ports?.find(p=>p.id==='battery');
 if(!battery)continue;
 // Keep the original paired inlet for existing projects.
 def.ports=[...def.ports,...['positive','negative'].map((polarity,i)=>{
  const pin=battery.pins?.[i];
  return {...battery,id:'battery-'+polarity,label:i?'Battery − · return':'Battery + · from main breaker',
   x:pin?.x??battery.x,y:pin?.y??battery.y+(i?5:-5),pins:undefined,conductors:1,polarity:i?'−':'+',role:'input'};
 })];
}
library['can-termination-resistor']={name:'CAN terminating resistor (120 Ω, ¼ W)',short:'CAN terminator',maker:'Generic axial resistor',category:'CAN & wiring',color:'#d8c49d',w:10,h:4,outline:[[0,0],[10,0],[10,4],[0,4]],supplemental:true,canAddressable:false,accuracy:'Typical axial 6.5 × 2.5 mm body plus lead allowance',source:'https://docs.wpilib.org/en/stable/docs/hardware/hardware-basics/can-wiring-basics.html',geometrySource:'https://www.vishay.com/docs/28724/mrs16m25.pdf',ports:[{...port('can','CAN H/L',5,4,'can'),dx:0,dy:1,fixedExit:true,hitRadius:2,role:'bidirectional',conductors:2,pins:[{label:'H',x:0,y:2},{label:'L',x:10,y:2}]}]};
library['connector-bank']={name:'Connector bank',maker:'Custom assembly',category:'Connectors',color:'#77c7bb',w:27.8,h:31.8,ports:[],accuracy:'Configurable connector-bank assembly · verify housings and mount',supplemental:true};
// Gallery removal marks retain import compatibility while hiding placement choices.
for(const id of [
 'catalog-battery-mart-sla-12v18','catalog-duracell-ultra-dura12-18nb','battery',
 'catalog-enersys-np18-12b','catalog-enersys-np18-12bfr','catalog-interstate-batteries-bsl1116',
 'catalog-mk-battery-es17-12','catalog-panasonic-lc-rd-1217','catalog-power-patrol-sla1116',
 'catalog-power-sonic-ps-12180nb','catalog-sigma-sp12-18','catalog-universal-battery-ub12180',
 'catalog-werker-battery-wka12-18nb','catalog-yuasa-np18-12b',
 'catalog-talon-fx-integral-controller-','catalog-cots-sensor-with-integral-motor'
])Object.assign(library[id],{legacyOnly:true,retiredFromCatalog:true});
// Retain definitions for saved layouts and dedicated routing tools.
for(const id of [
 'catalog-atc-ato-blade-fuse', 'catalog-atm-blade-fuse', 'catalog-atm-circuit-breaker',
 'catalog-ctre-ato-auto-resetting-breaker', 'catalog-non-polarized-motor-noise-capacitor', 'catalog-pwm-shunt-resistor',
 'catalog-rev-ato-auto-resetting-breaker', 'catalog-snap-action-at2-a', 'catalog-snap-action-mx5-a',
 'catalog-snap-action-mx5-l', 'catalog-snap-action-vb3-a', 'catalog-thrifty-breaker-10a',
 'catalog-thrifty-breaker-20a', 'catalog-thrifty-breaker-30a', 'catalog-thrifty-breaker-40a',
 'catalog-anderson-sb120-connector', 'catalog-anderson-sb50-connector', 'connector-bank',
 'catalog-cots-connector-splice', 'catalog-cots-slip-ring', 'catalog-insulated-terminal-block',
 'catalog-molex-sl-can-adapter-cable', 'catalog-molex-sl-connector', 'catalog-molex-sl-rsl-adapter-cable',
 'catalog-sb50-sb120-adapter', 'catalog-systemcore-power-input-cable', 'catalog-om5p-ac-radio',
 'catalog-om5p-an-radio', 'catalog-spike-h-bridge-relay', 'exit',
])Object.assign(library[id],{legacyOnly:true,retiredFromCatalog:true});
// Offer one placement model while retaining the original variant IDs for existing layouts.
const mainBreakerType='catalog-120a-main-breaker-153120';
const mainBreakerVariants=Object.entries(library).filter(([id])=>id==='breaker'||id.startsWith('catalog-120a-main-breaker-'));
const mainBreaker=library[mainBreakerType];
mainBreaker.short='120 A Main Breaker';
mainBreaker.partNumbers=mainBreakerVariants.map(([,variant])=>variant.partNumbers).join(', ');
mainBreaker.geometryNote+=' This catalog entry uses the OptiFuse 153120 footprint; verify mounting and studs against the breaker you own.';
for(const [id,variant] of mainBreakerVariants){
 if(id!==mainBreakerType)Object.assign(variant,{legacyOnly:true,retiredFromCatalog:true});
}
import {auditMotorControllers} from './motor-control-footprints.js?v=2';
auditMotorControllers(library);
import {auditPowerDistribution} from "./power-distribution-footprints.js?v=1";
auditPowerDistribution(library);
export function definition(p){
 const d=p.type==='connector-bank'?{...library[p.type],...bankDefinition(p)}:rawDefinition(p,library),w=p.w??d.w,h=p.h??d.h,custom=w!==d.w||h!==d.h,back=p.side==='back',fx=x=>back?w-x*w/d.w:x*w/d.w;
 return{...d,w,h,verifiedEnvelope:d.verifiedEnvelope&&!custom,verifiedPorts:d.verifiedPorts&&!custom,accuracy:custom?'Custom scaled envelope · connector positions scaled':d.accuracy,outline:d.outline?.map(([x,y])=>[fx(x),y*h/d.h]),bodyOutline:d.bodyOutline?.map(([x,y])=>[fx(x),y*h/d.h]),holes:d.holes?.map(t=>({...t,x:fx(t.x),y:t.y*h/d.h})),ports:[...d.ports,...(d.retiredPorts||[]).filter(t=>p.legacyPortIds?.includes(t.id))].map(t=>{if(p.type==='breaker'&&['in-is-line','out-is-line'].includes(p.breakerTerminals)&&['in','out'].includes(t.id)){const input=(t.id==='in')===(p.breakerTerminals==='in-is-line');t={...t,role:input?'input':'output',label:input?'BAT / LINE · battery input (user assigned)':'AUX / LOAD · distribution output (user assigned)'};}return({...t,x:fx(t.x),y:t.y*h/d.h,dx:back?-(t.dx||0):t.dx||0,dy:t.dy||0,physicalSocket:t.physicalSocket?{...t.physicalSocket,x:fx(t.physicalSocket.x),y:t.physicalSocket.y*h/d.h}:undefined,pins:t.pins?.map(pin=>({...pin,x:fx(pin.x),y:pin.y*h/d.h}))});})};
}

export function demo(){
 const d=legacyDemo();d.version=2;
 for(const b of d.boards)b.thickness=3.2;
 for(const p of d.parts){p.side='front';if(p.type==='breaker')p.type='catalog-120a-main-breaker-153120';}
 for(const w of d.wires){w.points=w.points.map(([x,y])=>({type:'waypoint',x,y}));w.breaks=[];}
 const power=d.wires[0];power.from.port='ch20';power.breakerAmps=10;power.to.port='bridge';power.points=[[280,230],[420,230],[420,200],[615,200],[615,40],[581,40]].map(([x,y])=>({type:'waypoint',x,y}));power.breaks=[3];
 const can=d.wires[1];can.points[0]={type:'via',board:'board-control',x:75,y:45,diameter:12};can.points[2]={type:'via',board:'board-main',x:390,y:240,diameter:12};can.breaks=[1];
 const network=d.wires[2];network.points[1]={type:'via',board:'board-control',x:210,y:190,diameter:14};d.parts.find(p=>p.id==='radio-1').side='back';
 return d;
}
