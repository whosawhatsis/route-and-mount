import {validateSource} from './cad-source.js?v=9';
import {applyBatteryFeed,batteryEndpointError} from './battery-feeds.js?v=3';
import {rawDefinition} from './custom-parts.js?v=12';
import {validateExternalConnections} from './board-duplication.js?v=37';
import {validateCANSettings} from './can-devices.js?v=18';
import {bankDefinition,validateHarnesses} from './harness.js?v=51';
import {connectionClasses,portsCompatible} from './connections.js?v=55';
export const rectangle=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const length=points=>points.slice(1).reduce((n,p,i)=>n+distance(points[i],p),0);
export const bounds=points=>({minX:Math.min(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),maxX:Math.max(...points.map(p=>p[0])),maxY:Math.max(...points.map(p=>p[1]))});
export function contains(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const a=poly[i],b=poly[j];if(pointSegment(p,a,b)<1e-6)return true;
 if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
}return inside;}
export function pointSegment(p,a,b){const d=(b[0]-a[0])**2+(b[1]-a[1])**2,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/d)):0;return distance(p,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function intersects(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8;}
export function overlap(a,b){return a.some(p=>contains(p,b))||b.some(p=>contains(p,a))||a.some((p,i)=>b.some((q,j)=>intersects(p,a[(i+1)%a.length],q,b[(j+1)%b.length])));}
export const transform=(p,x,y,angle)=>{const a=angle*Math.PI/180;return[x+p[0]*Math.cos(a)-p[1]*Math.sin(a),y+p[0]*Math.sin(a)+p[1]*Math.cos(a)];};
export function fits(poly,outline,holes=[]){return poly.every(p=>contains(p,outline))&&!poly.some((p,i)=>outline.some((q,j)=>intersects(p,poly[(i+1)%poly.length],q,outline[(j+1)%outline.length])))&&!holes.some(h=>overlap(poly,h));}
export function groupContours(contours){
 if(!contours.length||contours.length>200)throw Error('Import 1–200 closed contours. Export outlines without hatch fills or construction geometry.');
 const clean=contours.map(poly=>{
  const p=poly.filter((v,i)=>!i||distance(v,poly[i-1])>1e-6);if(p.length>1&&distance(p[0],p.at(-1))<1e-5)p.pop();
  if(p.length<3||p.length>10000||p.some(v=>v.length!==2||v.some(n=>!Number.isFinite(n)||Math.abs(n)>1e7)))throw Error('Invalid or excessively large outline.');
  const area=Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*v[1],0));if(area<1e-4)throw Error('An outline has zero area.');return p;
 });
 const parents=clean.map((p,i)=>clean.map((q,j)=>j!==i&&p.every(v=>contains(v,q))?j:-1).filter(j=>j>=0));
 const depths=parents.map(p=>p.length);return clean.flatMap((p,i)=>depths[i]%2?[]:[{outline:p,holes:clean.filter((q,j)=>depths[j]===depths[i]+1&&parents[j].includes(i))}]);
}
// shortcut: ASCII DXF model-space contours only; add a CAD kernel when STEP solids are needed.
export function parseDXF(text,unitScale=1){
 const lines=text.replace(/\r/g,'').split('\n');const pairs=[];for(let i=0;i+1<lines.length;i+=2){const c=Number(lines[i].trim());if(!Number.isInteger(c))throw Error('Not an ASCII DXF file.');pairs.push([c,lines[i+1].trim()]);}
 const start=pairs.findIndex((p,i)=>p[0]===2&&p[1]==='ENTITIES'&&pairs[i-1]?.[1]==='SECTION');if(start<0)throw Error('DXF has no ENTITIES section. Export a 2D sketch as ASCII DXF.');
 const entities=[];let current;for(let i=start+1;i<pairs.length;i++){const [c,v]=pairs[i];if(c===0){if(v==='ENDSEC')break;current={type:v,data:[]};entities.push(current);}else if(current)current.data.push([c,v]);}
 const paths=[],segments=[];const val=(e,c,def=0)=>Number(e.data.find(p=>p[0]===c)?.[1]??def);
 const arc=(center,r,a,sweep)=>{const n=Math.max(12,Math.min(1440,Math.ceil(Math.abs(sweep)*Math.sqrt(r*unitScale/.08))));return Array.from({length:n+1},(_,i)=>[center[0]+r*Math.cos(a+sweep*i/n),center[1]+r*Math.sin(a+sweep*i/n)]);};
 const exported=entities.some(e=>e.data.some(([c,v])=>c===8&&v==='BOARD_OUTLINE'))&&entities.some(e=>e.data.some(([c,v])=>c===8&&/^(COMPONENT_|CHANNEL_|ETCH_|LIGHTENING$)/.test(v)));
 for(const e of entities){
  if(exported&&!e.data.some(([c,v])=>c===8&&['BOARD_OUTLINE','BOARD_CUTOUT'].includes(v)))continue;
  if(e.data.some(([c,v])=>c===67&&Number(v)===1))continue;
  if(e.type==='LWPOLYLINE'){
   const vertices=[];for(const[c,v]of e.data){if(c===10)vertices.push({p:[Number(v),0],bulge:0});else if(c===20&&vertices.length)vertices.at(-1).p[1]=Number(v);else if(c===42&&vertices.length)vertices.at(-1).bulge=Number(v);}
   if(vertices.length<2)throw Error('Empty DXF polyline.');const closed=!!(val(e,70)&1),p=[];
   for(let i=0;i<vertices.length;i++){const {p:a,bulge:b}=vertices[i],next=vertices[(i+1)%vertices.length].p;p.push(a);if(b&&(closed||i<vertices.length-1)){const chord=distance(a,next),theta=4*Math.atan(b),cx=(a[0]+next[0])/2-(next[1]-a[1])*(1-b*b)/(4*b),cy=(a[1]+next[1])/2+(next[0]-a[0])*(1-b*b)/(4*b);p.push(...arc([cx,cy],chord*(1+b*b)/(4*Math.abs(b)),Math.atan2(a[1]-cy,a[0]-cx),theta).slice(1,-1));}}
   (closed?paths:segments).push(p);
  }else if(e.type==='LINE')segments.push([[val(e,10),val(e,20)],[val(e,11),val(e,21)]]);
  else if(e.type==='CIRCLE'||e.type==='ARC'){
   const r=val(e,40);if(r<=0)throw Error('Invalid DXF radius.');let a=val(e,50)*Math.PI/180,sweep=e.type==='CIRCLE'?Math.PI*2:((val(e,51)-val(e,50)+360)%360)*Math.PI/180;
   (e.type==='CIRCLE'?paths:segments).push(arc([val(e,10),val(e,20)],r,a,sweep));
  }else if(!['POINT'].includes(e.type))throw Error(`DXF entity ${e.type} is not supported. Export/explode to LINE, ARC, CIRCLE or LWPOLYLINE outlines.`);
 }
 while(segments.length){let path=segments.shift();while(distance(path[0],path.at(-1))>0.01){let index=segments.findIndex(p=>distance(p[0],path.at(-1))<0.01||distance(p.at(-1),path.at(-1))<0.01);if(index<0)throw Error('DXF contains open contours. Join and close sketch outlines before export.');let next=segments.splice(index,1)[0];if(distance(next.at(-1),path.at(-1))<0.01)next.reverse();path.push(...next.slice(1));}paths.push(path);}
 return groupContours(paths.map(p=>p.map(([x,y])=>[x*unitScale,-y*unitScale||0])));
}
function validFabrication(settings){
 if(!settings||!['lighten','etch','channels'].every(k=>typeof settings[k]==='boolean'))return false;
 if(!['diameter','web','margin'].every(k=>Number.isFinite(settings[k])&&settings[k]>=1&&settings[k]<=200))return false;
 if(['laser','laminate','diagram'].some(k=>settings[k]!==undefined&&typeof settings[k]!=='boolean'))return false;
 if(settings.kerf!==undefined&&(!Number.isFinite(settings.kerf)||settings.kerf<0||settings.kerf>5))return false;
 if(settings.face!==undefined&&!['front','back'].includes(settings.face))return false;
 const widths=settings.widths;
 return widths===undefined||!!widths&&typeof widths==='object'&&!Array.isArray(widths)&&Object.entries(widths).every(([k,v])=>/^(?:4|6|10|12|14|16|18|20|22|24|cable|trunk)$/.test(k)&&Number.isFinite(v)&&v>=.1&&v<=100);
}
export function validateProject(data,library){
 const fail=()=>{throw Error('Invalid project file. Current layout has been preserved.');};
 if(!data||![1,2].includes(data.version)||!Array.isArray(data.boards)||!Array.isArray(data.parts)||!Array.isArray(data.wires)||!data.boards.length||data.boards.length>100||data.parts.length>1000||data.wires.length>3000)fail();
 if(data.gridSpacing!==undefined&&(!Number.isFinite(data.gridSpacing)||data.gridSpacing<=0||data.gridSpacing>20000))fail();
 const ids=new Set(),id=o=>{if(typeof o.id!=='string'||ids.has(o.id))fail();ids.add(o.id);};const num=n=>{if(!Number.isFinite(n)||Math.abs(n)>1e6)fail();};const point=p=>{if(!Array.isArray(p)||p.length!==2)fail();p.forEach(num);};
 const name=n=>{if(typeof n!=='string'||n.length>120)fail();};
 data.boards.forEach(b=>{id(b);name(b.name);num(b.x);num(b.y);if(b.thickness!==undefined){num(b.thickness);if(b.thickness<=0||b.thickness>100)fail();}if(!['rectangle','cad'].includes(b.shape))fail();if(b.cadSource!==undefined&&!validateSource(b.cadSource))fail();if(b.fabrication!==undefined&&!validFabrication(b.fabrication))fail();if(!Array.isArray(b.holes))fail();groupContours([b.outline,...b.holes]);if(b.shape==='rectangle'&&(!Number.isFinite(b.width)||!Number.isFinite(b.height)||b.width<=0||b.height<=0))fail();});
 data.parts.forEach(p=>{id(p);if(p.breakerTerminals!==undefined&&!['unverified','in-is-line','out-is-line'].includes(p.breakerTerminals))fail();const device=rawDefinition(p,library);if(device.controlInterfaces&&!device.controlInterfaces.includes('can')){delete p.canId;delete p.canBus;}validateCANSettings(p,library);name(p.name);if(!rawDefinition(p,library)||!data.boards.some(b=>b.id===p.board))fail();if(p.legacyPortIds!==undefined&&(!Array.isArray(p.legacyPortIds)||p.legacyPortIds.some(k=>!rawDefinition(p,library).retiredPorts?.some(t=>t.id===k))))fail();num(p.x);num(p.y);num(p.angle);if(p.side!==undefined&&!['front','back'].includes(p.side))fail();for(const k of['w','h'])if(p[k]!==undefined){num(p[k]);if(p[k]<=0)fail();}});
 data.wires.forEach(w=>{id(w);name(w.name);if(!['power','can','ethernet','signal'].includes(w.kind)||!['4','6','10','12','14','16','18','20','22','24'].includes(String(w.awg))||!Array.isArray(w.points)||w.points.length>1000)fail();w.points.forEach(n=>{if(data.version===1){point(n);return;}if(!n||!['waypoint','via'].includes(n.type))fail();num(n.x);num(n.y);if(n.type==='via'){if(!data.boards.some(b=>b.id===n.board))fail();num(n.diameter);if(n.diameter<=0||n.diameter>500)fail();}});
 if(w.bankBreakout!==undefined){const b=w.bankBreakout;if(!b||w.harness||!['from','to'].includes(b.direction)||!Array.isArray(b.points)||!Array.isArray(b.breaks)||b.points.length>1000)fail();const bank=data.parts.find(p=>p.id===b.bank),local=data.parts.find(p=>p.id===w[b.direction]?.part);if(!bank||bank.type!=='connector-bank'||!local||bank.board!==local.board)fail();const port=bankDefinition(bank).ports.find(p=>p.id===b.port&&p.bankRole==='internal');if(!port||port.kind!==w.kind)fail();for(const n of b.points){if(!n||!['waypoint','via'].includes(n.type))fail();num(n.x);num(n.y);if(n.type==='via'){if(!data.boards.some(x=>x.id===n.board))fail();num(n.diameter);if(n.diameter<=0||n.diameter>500)fail();}}if(b.breaks.some(i=>!Number.isInteger(i)||i<0||i>b.points.length))fail();}
 if(w.currentA!==undefined&&(!Number.isFinite(w.currentA)||w.currentA<0))fail();
 if(w.od!==undefined){num(w.od);if(w.od<0.1||w.od>50)fail();}if(w.bendRadius!==undefined){num(w.bendRadius);if(w.bendRadius<0.1||w.bendRadius>1000)fail();}
 if(w.construction!==undefined&&!['single','pair','twisted','triple'].includes(w.construction))fail();if(w.colors!==undefined&&(!Array.isArray(w.colors)||(w.colors.length<1||w.colors.length>3)||w.colors.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c))))fail();
 if(w.cable!==undefined){const c=w.cable;if(!c||typeof c.type!=='string'||c.type.length>40||c.protocol!=='cannect'||c.conductors!==8||!Array.isArray(c.carries)||c.carries.length!==2||!c.carries.includes('can')||!c.carries.includes('sensor-power'))fail();}if(w.policy!==undefined){const p=w.policy;if(!p||typeof p.id!=='string'||p.id.length>120||!['rule','pending','vendor-guidance'].includes(p.status)||typeof p.note!=='string'||p.note.length>4000||typeof p.source!=='string'||p.source.length>2048||!/^https:\/\//.test(p.source))fail();}if(w.breaks!==undefined&&(!Array.isArray(w.breaks)||w.breaks.some(i=>!Number.isInteger(i)||i<0||i>w.points.length)))fail();if(w.breakerAmps!==undefined&&![5,10,15,20,25,30,40].includes(w.breakerAmps))fail();if(w.fromClass!==undefined&&(!w.fromClass||w.fromClass.part!==w.from?.part||typeof w.fromClass.class!=='string'))fail();for(const end of[w.from,w.to]){const p=data.parts.find(p=>p.id===end?.part);if(!p)fail();if(w.kind==='power'&&end.port==='motor'&&['catalog-falcon-500','catalog-venom-motor'].includes(p.type))end.port='power';const def=p.type==='connector-bank'?bankDefinition(p):rawDefinition(p,library);if(end===w.from&&end.port===undefined&&w.fromClass&&w.breakerAmps){const classes=connectionClasses(def);const eligible=classes.filter(c=>c.kind==='power'&&c.maxCurrent>=w.breakerAmps);if(w.kind!=='power'||!eligible.some(c=>w.fromClass.class==='breaker-compatible'||c.id===w.fromClass.class))fail();continue;}if(!def.ports.some(port=>port.id===end.port)){if(!def.retiredPorts?.some(port=>port.id===end.port))fail();p.legacyPortIds=[...new Set([...(p.legacyPortIds||[]),end.port])];}}if(w.from?.port){const a=data.parts.find(p=>p.id===w.from.part),b=data.parts.find(p=>p.id===w.to.part),ap=(a.type==='connector-bank'?bankDefinition(a):rawDefinition(a,library)).ports.find(p=>p.id===w.from.port),bp=(b.type==='connector-bank'?bankDefinition(b):rawDefinition(b,library)).ports.find(p=>p.id===w.to.port);if(ap&&bp&&!portsCompatible(ap,bp))fail();}num(w.slack);if(w.slack<0||w.slack>10000)fail();});
 if(data.version===1){for(const w of data.wires)w.points=w.points.map(([x,y])=>({type:'waypoint',x,y}));data.version=2;}
 for(const b of data.boards)b.thickness??=3.2;for(const p of data.parts)p.side??='front';for(const w of data.wires)w.breaks??=[];
 for(const w of data.wires){const error=batteryEndpointError(data,w.from,w.to,{allowLegacyBreaker:true});if(error)throw Error(error);applyBatteryFeed(data,w);}
 validateHarnesses(data,library);
 // Migrate cached autorouter bends without losing physical stations or
 // changing the endpoints of a schematic length break.
 const discardGuides=(points,breaks,routing)=>{
  if(!points?.length)return;
  for(let i=points.length-1;i>=0;i--){
   const n=points[i];
   if(n.type!=='waypoint'||n.explicit||n.bundlePoint||n.leadMerge||n.locked||breaks?.includes(i)||breaks?.includes(i+1))continue;
   if(!n.implicit&&routing!=='orthogonal')continue;
   points.splice(i,1);
   breaks?.forEach((index,j)=>{if(index>i)breaks[j]--;});
  }
 };
 for(const w of data.wires){
  discardGuides(w.points,w.breaks,w.routing);
  const b=w.bankBreakout;
  if(b)discardGuides(b.points,b.breaks,b.routing);
  if(w.harness)for(const section of ['from','to']){
   const h=w.harness;
   discardGuides(h[section+'Points'],h[section+'Breaks'],h[section+'Routing']);
  }
 }
 for(const t of data.trunks||[])discardGuides(t.points,t.breaks,t.routing);
 const paired=new Set((data.trunks||[]).flatMap(t=>[t.fromBank,t.toBank]));
 for(const part of data.parts){
  const bank=part.bank;
  if(part.type!=='connector-bank'||!bank||bank.connectionType||!bank.slots?.length||
   !bank.slots.every(slot=>!slot.connector||slot.connector==='powerpole'))continue;
  const attached=paired.has(part.id);
  const anchor=def=>{
   const port=attached?def.ports.find(p=>p.id==='trunk'):{x:def.w/2,y:def.h/2};
   return transform([part.side==='back'?def.w-port.x:port.x,port.y],0,0,part.angle);
  };
  const old=anchor(bankDefinition(part));
  bank.connectionType='powerpole';
  bank.mated=!!part.inlineConnector&&!attached;
  const next=anchor(bankDefinition(part));
  part.x+=old[0]-next[0];
  part.y+=old[1]-next[1];
 }
 validateExternalConnections(data,library);return data;
}
