import {solveImplicit,solvedControls} from './orthogonal.js?v=65';
import {twistedPairGeometry} from './twisted-pair.js?v=13';
import {conductorTrace} from './conductor-geometry.js?v=64';
import {powerpole,bankDefinition,createConnectorBank,createTrunk,detachTrunk,updateTrunkCircuits,validateHarnesses} from './harness.js?v=51';
import {roundedRoute,wireSpec,resolveNode,offsetPolyline} from './routing.js?v=63';
import {buildCornerRoute} from './corner-routing.js?v=62';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDefault=n=>`${Math.round(n)} mm`,by=(list,id)=>list.find(x=>x.id===id),trunkOf=(p,t)=>typeof t==='string'?by(p.trunks||[],t):t;
export function trunkPresetPoints(preset={}){const span=preset.points??preset.sharedSpan??[],points=Array.isArray(span)?span:span?.points??(span?.from&&span?.to?[span.from,span.to]:null);if(!Array.isArray(points))throw Error('Trunk preset route must be an array of points.');return points.map(p=>Array.isArray(p)?{type:'waypoint',x:p[0],y:p[1]}:{type:'waypoint',...structuredClone(p)});}
export const trunkMapFilename=t=>(String(t.name||t.id).replace(/[^a-z0-9_-]+/gi,'-').slice(0,70)||'trunk')+'-pin-map.csv';
export function trunkPinMapCSV(p,value){const t=trunkOf(p,value),a=by(p.parts,t.fromBank),b=by(p.parts,t.toBank),quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';return[['Position','Slot','Circuit','Kind','AWG','Breaker A','Bank A','Bank B','Contacts','Connector'],...t.wireIds.map((id,i)=>{const w=by(p.wires,id),s=a.bank.slots[i];return[i+1,s.id,w.name||id,w.kind,w.awg,w.breakerAmps||'',a.name,b.name,w.kind==='power'?'+ / -':'CAN H / CAN L',s.connector||'powerpole'];})].map(row=>row.map(quote).join(',')).join('\r\n');}
export function renderTrunkList(project,selected,fmt=fmtDefault){return(project.trunks||[]).map(t=>`<button class="harness-list-item ${selected?.kind==='trunk'&&selected.id===t.id?'active':''}" data-choose-trunk="${esc(t.id)}"><strong>${esc(t.name)}</strong><span>${t.wireIds.length} pairs · ${t.lengthMM===null?'length unknown':esc(fmt(t.lengthMM))}</span></button>`).join('')||'<p class="muted">No removable trunks yet. Group circuits between two connector banks to keep their connector order together.</p>';}
export function trunkInspector(project,value,fmt=fmtDefault,library){const t=trunkOf(project,value);if(!t)return'';const a=by(project.parts,t.fromBank),b=by(project.parts,t.toBank),route=trunkRoute(project,t,{library});return`<h2>Trunk</h2><label class="field">Name<input data-field="name" maxlength="120" value="${esc(t.name)}"></label><p class="muted">Removable cable assembly · ${t.wireIds.length} ordered pairs</p><p>${esc(a.name)} → ${esc(b.name)}</p><p>Physical trunk: <strong>${t.lengthMM===null?'Unknown':esc(fmt(t.lengthMM))}</strong><br>Assembly slack: ${esc(fmt(t.slack||0))}</p><p class="muted">Three separate assemblies: source breakout, removable trunk, destination breakout. Physical trunk length is independent of the drawing.</p><p>Minimum trunk bend radius: <strong>${esc(fmt(route.spec.minRadius))}</strong> · ${route.spec.assumedRadius?(route.spec.inline?'largest member-wire minimum; lane width adds to the centerline radius':'planning assumption: six cable diameters or at least 30 mm'):'configured minimum, bounded by the largest member-wire minimum'}. Cable diameter: ${esc(fmt(route.spec.diameter))}.</p><p class="muted">Drag corner handles; midpoint adds a corner; double-click removes a corner. Endpoint escape adapters are generated and locked.</p>${route.warnings.length?`<p class="error">${route.warnings.map(esc).join('<br>')}</p>`:''}<div class="actions"><button data-route-trunk-from="${esc(t.fromBank)}">Reroute from ${esc(a.name)}</button><button data-route-trunk-from="${esc(t.toBank)}">Reroute from ${esc(b.name)}</button><button data-clear-trunk-points="${esc(t.id)}">Clear trunk corners</button></div><table class="harness-map"><thead><tr><th>Slot</th><th>Circuit</th><th>Pair</th></tr></thead><tbody>${t.wireIds.map((id,i)=>{const w=by(project.wires,id);return`<tr><td>${esc(a.bank.slots[i].id)}</td><td>${esc(w.name||id)}</td><td>${w.kind==='can'?'CAN H/L':'+/−'} · ${esc(w.awg)} AWG${w.breakerAmps?' · '+esc(w.breakerAmps)+' A':''}</td></tr>`;}).join('')}</tbody></table><div class="actions"><button data-edit-trunk="${esc(t.id)}">Edit trunk / order</button><button data-download-trunk="${esc(t.id)}">Download pin map</button><button data-detach-trunk="${esc(t.id)}">Ungroup trunk into wires</button></div>`;}
export function renderBankArt(def,part){
 if(part.bank.connectionType==='zip-tie'){
  const vertical=def.housingVertical,x=vertical?def.w/2:def.w,y=vertical?def.h:def.h/2;
  return `<g class="bank-art" pointer-events="none"><rect width="${def.w}" height="${def.h}" rx="1" fill="#64727d" stroke="#bdc9d2" stroke-width=".5"/><rect x="${x-1.4}" y="${y-1.4}" width="2.8" height="2.8" rx=".5" fill="#aebac3"/><title>Zip tie</title></g>`;
 }
 if(def.housingColors?.length)return `<g class="bank-art" pointer-events="none">${def.housingColors.map((color,i)=>{
  const offset=(part.side==='back'&&!def.housingVertical?def.housingColors.length-1-i:i)*def.housingPitch,x=def.housingVertical?0:offset,y=def.housingVertical?offset:0,w=def.housingVertical?def.w:def.housingPitch,h=def.housingVertical?def.housingPitch:def.h;
  const housing=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".8" fill="${color}" stroke="#8495a5" stroke-width=".45"/>`;
  const extension=part.inlineConnector&&!part.bank.mated?inlineMateDepth:0;
  const mate=def.ports.find(p=>p.id==='trunk');
  return housing(x,y,w,h)+(extension?def.housingVertical?
   housing(mate.dx<0?-extension:def.w,y,extension,h):
   housing(x,mate.dy<0?-extension:def.h, w,extension):'');

 }).join('')}${part.bank.mated?`<path d="${def.housingVertical?`M${def.w/2} 0v${def.h}`:`M0 ${def.h/2}h${def.w}`}" stroke="#18212b" stroke-width="1"/>`:''}</g>`;
 return`<g class="bank-art" pointer-events="none"><rect x="1" y="1" width="${def.w-2}" height="${def.h-2}" rx="2" fill="#33404d" stroke="#acb8c4" stroke-width=".6"/>${def.ports.filter(p=>p.bankRole==='trunk').map(p=>`<g><circle cx="${p.x}" cy="${p.y}" r="2.4" fill="${p.bankRole==='trunk'?'#8fb4c7':p.kind==='can'?'#e2ce58':'#e96763'}"/>${(p.pins||[]).map(pin=>`<circle cx="${pin.x}" cy="${pin.y}" r="1.1" fill="${esc(pin.color)}" stroke="#8996a4" stroke-width=".25"/>`).join('')}<text transform="rotate(${-part.angle} ${def.w/2} ${p.dy?p.y+(p.dy>0?-5:6):p.y+1})" x="${def.w/2}" y="${p.dy?p.y+(p.dy>0?-5:6):p.y+1}" text-anchor="middle" fill="#edf2f7" font-size="3">${esc(p.bankRole==='trunk'?p.label:p.id)}</text></g>`).join('')}</g>`;}
const inlineMateDepth=powerpole.matedDepth-powerpole.depth;
export function matingPose(project,id){const part=by(project.parts,id),board=by(project.boards,part.board),d=bankDefinition(part),ports=d.ports.filter(p=>p.bankRole==='trunk');const sample=ports.length?{x:ports.reduce((s,p)=>s+p.x,0)/ports.length,y:ports.reduce((s,p)=>s+p.y,0)/ports.length,dx:ports[0].dx,dy:ports[0].dy}:{x:d.w,y:d.h/2,dx:1,dy:0};const w=part.w??d.w,h=part.h??d.h;if(part.inlineConnector&&part.bank.connectionType===powerpole.type&&!part.bank.mated){
 sample.x+=sample.dx*inlineMateDepth;sample.y+=sample.dy*inlineMateDepth;
 }sample.x=sample.x*w/d.w;sample.y=sample.y*h/d.h;if(part.side==='back'){sample.x=w-sample.x;sample.dx=-sample.dx;}const r=(part.angle||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return{xy:[(board.x||0)+(part.x||0)+sample.x*c-sample.y*s,(board.y||0)+(part.y||0)+sample.x*s+sample.y*c],dir:[sample.dx*c-sample.dy*s,sample.dx*s+sample.dy*c]};}
export function powerpoleContacts(project,part,slotId,side){
 if(part.bank?.connectionType!==powerpole.type)return [];
 const def=bankDefinition(part),slot=def.ports.find(p=>p.id===slotId+'-in');
 if(!slot)return [];
 const mate=def.ports.find(p=>p.id==='trunk'),board=by(project.boards,part.board);
 const w=part.w??def.w,h=part.h??def.h,angle=part.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 return slot.pins.map(pin=>{
  let x=(side==='trunk'&&mate.dx?mate.x:pin.x)*w/def.w;
  let y=(side==='trunk'&&mate.dy?mate.y:pin.y)*h/def.h;
  if(side==='trunk'&&part.inlineConnector&&!part.bank.mated){
   x+=mate.dx*inlineMateDepth*w/def.w;y+=mate.dy*inlineMateDepth*h/def.h;
  }
  if(part.side==='back')x=w-x;
  return [board.x+part.x+x*c-y*s,board.y+part.y+x*s+y*c];
 });
}

function jacketPath(samples,trimStart,trimEnd){
 const lengths=[0];
 for(let i=1;i<samples.length;i++)lengths.push(lengths[i-1]+Math.hypot(samples[i][0]-samples[i-1][0],samples[i][1]-samples[i-1][1]));
 const end=lengths.at(-1)-trimEnd;
 if(end<=trimStart)return '';
 const points=[];
 for(let i=1;i<samples.length;i++){
  const lo=Math.max(trimStart,lengths[i-1]),hi=Math.min(end,lengths[i]),span=lengths[i]-lengths[i-1];
  if(hi<=lo||!span)continue;
  const point=d=>samples[i-1].map((n,j)=>n+(samples[i][j]-n)*(d-lengths[i-1])/span);
  if(!points.length)points.push(point(lo));
  points.push(point(hi));
 }
 return points.length?'M'+points.map(p=>p.join(' ')).join(' L'):'';
}
export function trunkRoute(project,value,{grid=project.gridSpacing??12.7,library,obstacles}={}){
 const t=trunkOf(project,value);if(!t)throw Error('Trunk does not exist.');
 const a=matingPose(project,t.fromBank),b=matingPose(project,t.toBank),nodes=(t.points||[]).map(p=>{const r=resolveNode(p,project.boards);return r.xy||r;}),members=t.wireIds.map(id=>wireSpec(by(project.wires,id)));
 const conductors=members.flatMap(s=>s.colors.map(color=>({color,width:s.od})));
 const ends=[by(project.parts,t.fromBank),by(project.parts,t.toBank)],inline=ends.every(bank=>bank.inlineConnector);
 const diameter=Math.max(5,conductors.reduce((n,c)=>n+c.width+.3,0)+1.5);
 const memberMinimum=Math.max(0,...members.map(s=>s.minRadius));
 const minRadius=Math.max(memberMinimum,t.bendRadius??(inline?memberMinimum:Math.max(30,6*diameter)));
 const spec={diameter,od:diameter,minRadius,centerRadius:minRadius+diameter/2,assumedRadius:t.bendRadius==null,inline,memberMinimum};
 const delta=b.xy.map((n,i)=>n-a.xy[i]);
 const straight=!nodes.length&&[a.dir,b.dir].every((dir,i)=>Math.abs(delta[0]*dir[1]-delta[1]*dir[0])<1e-6&&(delta[0]*dir[0]+delta[1]*dir[1])*(i?-1:1)>0);
 const clearance=part=>part.bank.connectionType==='powerpole'?5:0;
 const pose=(p,i)=>({position:p.xy,direction:p.dir,part:ends[i],edgeDistance:0,clearance:clearance(ends[i])});
 const dynamic=!t.breaks?.length&&(t.points||[]).every(p=>p.explicit);
 const result=dynamic&&solveImplicit({...t,spec,points:t.points||[]},pose(a,0),pose(b,1),
  {project,library,obstacles,grid,trunk:true,side:ends[0].side||'front'});
 const blocked=dynamic&&!result;
 const route=dynamic?solvedControls(result||{points:[a.xy,...nodes,b.xy],warnings:[]},t.points||[]):buildCornerRoute(a.xy,b.xy,nodes,{
  intent:t.points?.some(p=>p.explicit),fromDirection:straight?undefined:a.dir,toDirection:straight?undefined:b.dir,
  grid,minRadius:spec.centerRadius,fromClearance:clearance(ends[0]),toClearance:clearance(ends[1]),pruneLoops:!t.breaks?.length
 });
 const curve=blocked?{path:'M'+route.points.join(' L'),samples:route.points,length:0,corners:[],violations:[]}:roundedRoute(route.controlPoints,spec.centerRadius);
 const violations=[...route.invalidSegments,...curve.violations],warnings=[...route.warnings];
 if(dynamic&&!result)warnings.push('No clear trunk path with the required bend radius.');
 if(curve.violations.length)warnings.push('Some trunk corners have insufficient space for the minimum cable bend radius.');
 const logical=[a.xy,...nodes,b.xy],breakMarkers=(t.breaks||[]).flatMap(i=>{const x=logical[i],y=logical[i+1];return x&&y?[{index:i,point:[(x[0]+y[0])/2,(x[1]+y[1])/2]}]:[];});
 return{...route,curve,blocked,spec,members,conductors,tied:ends.some(bank=>bank.bank.connectionType==='zip-tie'),violations,warnings:[...new Set(warnings)],breakMarkers};
}
function labelSegments(samples){
 const legs=[];let length=0;
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i],dx=b[0]-a[0],dy=b[1]-a[1],span=Math.hypot(dx,dy);
  if(!span)continue;
  legs.push({a,dx,dy,span,start:length});length+=span;
 }
 return{legs,length};
}
export function trunkLabelPlacement(route,point){
 const {legs,length}=labelSegments(route.curve.samples);
 let best=null,distance=Infinity;
 for(const {a,dx,dy,span,start} of legs){
  const x=point[0]-a[0],y=point[1]-a[1];
  const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(span*span)));
  const px=x-dx*t,py=y-dy*t,gap=Math.hypot(px,py);
  if(gap>=distance)continue;
  distance=gap;best={fraction:(start+t*span)/length,offset:Math.max(-10000,Math.min(10000,(dx*py-dy*px)/span))};
 }
 return best;
}
export function trunkLabelAnchor(route,position){
 const {legs,length}=labelSegments(route.curve.samples);
 if(!legs.length)return route.curve.samples[0]??[0,0];
 const station=length*(position?.fraction??.5),leg=legs.find(l=>station<=l.start+l.span)??legs.at(-1);
 const t=(station-leg.start)/leg.span,x=leg.a[0]+t*leg.dx,y=leg.a[1]+t*leg.dy;
 if(!position)return[x,y-route.spec.diameter/2-15];
 return[x-leg.dy*position.offset/leg.span,y+leg.dx*position.offset/leg.span];
}
export function renderTrunkLabelSVG(t,route,selected,fmt=fmtDefault){
 const [x,y]=trunkLabelAnchor(route,t.labelPosition),active=selected?.kind==='trunk'&&selected.id===t.id;
 const caption=`${t.name} · ${t.wireIds.length} pairs`,estimated=caption.length*2.9,width=Math.max(134,Math.min(340,estimated+14));
 const detail=route.tied?'Secured bundle · '+fmt(route.curve.length):'Schematic removable · '+(t.lengthMM===null?'// length unknown':fmt(t.lengthMM));
 return `<g data-trunk-label="${esc(t.id)}" data-trunk="${esc(t.id)}" transform="translate(${x} ${y})" style="cursor:grab">
  <title>Drag the label. Edit the name in the trunk inspector.</title>
  <rect x="${-width/2}" y="-13" width="${width}" height="27" rx="4" fill="#14212e" stroke="${active?'#8bdcc2':'#708295'}"/>
  <text text-anchor="middle" y="-2" fill="#e6edf4" font-size="5"${estimated>width-14?` textLength="${width-14}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(caption)}</text>
  <text text-anchor="middle" y="7" fill="#aebfce" font-size="4.3">${esc(detail)}</text></g>`;
}
export function renderTrunkSVG(project,value,selected,fmt=fmtDefault,{route,label=true}={}){const t=trunkOf(project,value);if(!t)return'';route??=trunkRoute(project,t);const width=route.spec.diameter,curve=route.curve;try{const active=selected?.kind==='trunk'&&selected.id===t.id;const a=by(project.parts,t.fromBank),b=by(project.parts,t.toBank);
 if(route.blocked)return '<g data-trunk="'+esc(t.id)+'" class="trunk-assembly"><path d="'+curve.path+'" stroke="#8bdcc2" stroke-dasharray="3 5" fill="none"/><title>No clear route with this bend radius</title></g>';
 const fromPins=t.wireIds.flatMap((_,i)=>powerpoleContacts(project,a,a.bank.slots[i].id,'trunk'));
 const toPins=t.wireIds.flatMap((_,i)=>powerpoleContacts(project,b,b.bank.slots[i].id,'trunk'));
 const fromDirection=matingPose(project,a.id).dir,toDirection=matingPose(project,b.id).dir;
 const jacket=fromPins.length||toPins.length?jacketPath(curve.samples,fromPins.length?24:0,toPins.length?24:0):curve.path;
 const pinOrder=pins=>{
  const first=pins[0],last=pins.at(-1),normal=[-fromDirection[1],fromDirection[0]];
  return first&&last?Math.sign((last[0]-first[0])*normal[0]+(last[1]-first[1])*normal[1]):0;
 };
 const laneSign=pinOrder(fromPins)||1;
 let lane=-route.conductors.reduce((n,c)=>n+c.width+.3,0)/2,pinIndex=0;
 const crossings=[];
 const makeStrand=(points,color,width)=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${esc(color)}" stroke-width="${width}" pointer-events="none"/>`;
 const strand=(samples,offset,color,width)=>{
  const fromPin=fromPins[pinIndex],toPin=toPins[pinIndex++];
  const points=fromPin||toPin?conductorTrace(samples,offset,{fromPin,toPin,fromDirection,toDirection,fanLength:24}):offsetPolyline(samples,offset);
  return {color,svg:makeStrand(points,color,width)};
 };
 const strands=route.members.flatMap((member,memberIndex)=>{
  const pitch=member.od+.3,count=member.count;
  const first=lane+member.od/2;lane+=count*pitch;
  if(!member.twisted)return member.colors.map((color,i)=>strand(curve.samples,(first+i*pitch)*laneSign,color,member.od));
  const center=offsetPolyline(curve.samples,(first+pitch/2)*laneSign);
  const twist=twistedPairGeometry(center,{offset:pitch/2,straightEnds:[fromPins.length?24:0,toPins.length?24:0]});
  const index=i=>laneSign>0?1-i:i;
  for(const crossing of twist.crossings){
   const part=twist.traces[crossing.over].slice(crossing.fromIndex,crossing.toIndex+1);
   const path='M'+part.map(p=>p.join(',')).join(' L'),over=index(crossing.over);
   crossings.push(`<g class="twist-crossing" data-trunk-pair="${memberIndex}" data-over="${over}" pointer-events="none"><path class="twist-crossing-shadow" d="${path}" stroke-width="${member.od+.6}"/><path class="conductor" d="${path}" stroke="${esc(member.colors[over])}" stroke-width="${member.od}"/></g>`);
  }
  return member.colors.map((color,i)=>strand(twist.traces[index(i)],0,color,member.od));
 });
 if(route.spec.inline)strands.sort((a,b)=>Number(a.color==='#ed625e')-Number(b.color==='#ed625e'));
 return`<g data-trunk="${esc(t.id)}" class="trunk-assembly"><path d="${jacket}" fill="none" stroke="${active?'#8bdcc2':'#56697b'}" stroke-width="${width+2}" stroke-linecap="round"/><path d="${jacket}" fill="none" stroke="#273646" stroke-width="${width}" stroke-linecap="round"/>${strands.map(s=>s.svg).join('')}${crossings.join('')}<path d="${curve.path}" fill="none" stroke="transparent" stroke-width="${Math.max(width+8,16)}" pointer-events="stroke"/>${route.breakMarkers.map(m=>`<g class="trunk-break" transform="translate(${m.point[0]},${m.point[1]})"><path d="M-5-7L-1 7M1-7L5 7" stroke="#e9bf65" stroke-width="2"/><title>Schematic length break; physical trunk length is independent</title></g>`).join('')}${label?renderTrunkLabelSVG(t,route,selected,fmt):''}</g>`;}catch{
  return `<g data-trunk="${esc(t.id)}" class="trunk-assembly"><title>${esc(t.name)} · Contact detail unavailable</title><path d="${curve.path}" fill="none" stroke="#8bdcc2" stroke-width="${width}" stroke-linecap="round"/></g>`;
 }}
export function installHarnessUI(api){
 if(document.getElementById('harness-dialog'))throw Error('Harness UI is already installed.');
 const dialog=document.createElement('dialog');dialog.id='harness-dialog';dialog.className='wide-dialog harness-dialog';document.body.append(dialog);let mode='bank',editing=null,order=[],trunkPreset={};
 const p=()=>api.getProject(),error=e=>{dialog.querySelector('[data-harness-error]').textContent=e.message||String(e);},field=name=>dialog.querySelector(`[name="${name}"]`),value=name=>field(name).value;
 const options=(list,chosen)=>list.map(x=>`<option value="${esc(x.id)}" ${x.id===chosen?'selected':''}>${esc(x.name||x.id)}</option>`).join('');
 const heading=(title,body)=>{dialog.innerHTML=`<div class="dialog-heading"><h2>${title}</h2><button type="button" data-harness-close aria-label="Close harness dialog">×</button></div><form id="harness-form">${body}<p class="error" role="alert" data-harness-error></p><div class="actions"><button type="submit" class="primary">Save ${mode==='bank'?'connector bank':'trunk'}</button><button type="button" data-harness-close>Cancel</button></div></form>`;};
 const select=(name,label,html)=>`<label class="field">${label}<select name="${name}">${html}</select></label>`,input=(name,label,v,type='text',extra='')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${esc(v)}" ${extra}></label>`;
 function openBank(id){mode='bank';editing=id||null;const part=id?by(p().parts,id):null;if(id&&!part)return;const bank=part?.bank||{slots:[],face:'right',pitch:15.9,depth:27.8},used=(p().trunks||[]).some(t=>[t.fromBank,t.toBank].includes(id));heading(part?'Configure connector bank':'Add connector bank',`<div class="harness-fields">${input('name','Name',part?.name||'Connector bank','text','maxlength="120" required')}${select('board','Board',options(p().boards,part?.board))}${select('face','Mating face / placement edge',options(['right','left','top','bottom'].map(id=>({id})),bank.face))}${select('side','Mounting side',options(['front','back'].map(id=>({id})),part?.side||'front'))}${select('connectionType','Wire-to-wire connector',options([{id:'powerpole',name:'Anderson Powerpole PP15/45'},...(part&&!bank.connectionType?[{id:'legacy',name:'Existing schematic footprint'}]:[])],bank.connectionType||(part?'legacy':'powerpole')))}${input('power','Power pairs',bank.slots.filter(s=>s.kind==='power').length||(!part?4:0),'number',`min="0" max="64" ${used?'disabled':''}`)}${input('can','CAN pairs',bank.slots.filter(s=>s.kind==='can').length,'number',`min="0" max="64" ${used?'disabled':''}`)}${select('defaultConnector','Connector for new slots',options(['powerpole','molex-sl','jst-ph','generic-pair'].map(id=>({id})), 'powerpole'))}${input('pitch','Schematic pitch (mm)',bank.pitch,'number','min="0.1" max="1000" step="0.1" required')}${input('depth','Schematic depth (mm)',bank.depth,'number','min="0.1" max="1000" step="0.1" required')}</div><p class="muted">Powerpole footprints use Anderson PP15/45 housing dimensions. Schematic dimensions apply to legacy banks. ${used?'Change pair count by editing this trunk’s selected circuits; both banks will stay matched.':''}</p>${part?`<div class="harness-slot-labels">${bank.slots.map((s,i)=>input('slot-'+i,s.id+' · '+s.kind+' / '+s.awg+' AWG',s.label||s.id,'text','maxlength="120"')+select('connector-'+i,'Paired connector',options(['powerpole','molex-sl','jst-ph','generic-pair'].map(id=>({id})),s.connector||'powerpole'))).join('')}</div>`:''}`);if(part)field('board').disabled=true;if(!dialog.open)dialog.showModal();}
 const eligible=(a,b)=>p().wires.filter(w=>['power','can'].includes(w.kind)&&(!w.harness||w.harness.trunk===editing)&&!w.cable&&(!w.construction||['pair','twisted','triple'].includes(w.construction))).filter(w=>{const x=by(p().parts,w.from.part)?.board,y=by(p().parts,w.to.part)?.board;return x===a&&y===b||x===b&&y===a;});
 function availableBanks(board,selected){const occupied=new Set((p().trunks||[]).filter(t=>t.id!==editing).flatMap(t=>[t.fromBank,t.toBank]));return'<option value="">Create bank at board edge</option>'+options(p().parts.filter(x=>x.type==='connector-bank'&&x.board===board&&!occupied.has(x.id)),selected);}
 function circuitRows(){const existing=editing?by(p().trunks||[],editing):null,a=value('fromBoard'),b=value('toBoard'),candidates=eligible(a,b);order=order.filter(id=>candidates.some(w=>w.id===id));dialog.querySelector('[data-trunk-pair-count]').textContent=order.length+' selected pairs · both banks update together';const ids=[...order,...candidates.map(w=>w.id).filter(id=>!order.includes(id))];dialog.querySelector('[data-harness-circuits]').innerHTML=ids.map(id=>{const w=by(p().wires,id),chosen=order.includes(id),i=order.indexOf(id);return`<div class="harness-circuit-row"><label><input type="checkbox" data-harness-wire="${esc(id)}" ${chosen?'checked':''} ><span>${chosen?i+1+'. ':''}${esc(w.name||id)} <small>${w.kind} · ${esc(w.awg)} AWG${!w.from.port?' · output pending':''}</small></span></label><button type="button" data-harness-move="${esc(id)}" data-direction="-1" ${i<=0?'disabled':''} aria-label="Move ${esc(w.name||id)} up">↑</button><button type="button" data-harness-move="${esc(id)}" data-direction="1" ${i<0||i===order.length-1?'disabled':''} aria-label="Move ${esc(w.name||id)} down">↓</button></div>`;}).join('')||'<p class="muted">No eligible power / raw CAN pairs between these board selections. Add logical circuits first; output assignments may remain pending.</p>';}
 function openTrunk(id,preset={}){trunkPreset=structuredClone(preset);mode='trunk';editing=id||null;const t=id?by(p().trunks||[],id):null;if(id&&!t)return;order=t?[...t.wireIds]:[...(preset.wireIds||[])];const a=by(p().parts,t?.fromBank||preset.fromBank)?.board||preset.fromBoard||p().boards[0]?.id,b=by(p().parts,t?.toBank||preset.toBank)?.board||preset.toBoard||p().boards.find(x=>x.id!==a)?.id||a;if(!a||!b){api.notify?.('Add a board before creating a removable trunk.');return;}heading(t?'Edit removable trunk':'Create removable trunk',`${input('name','Name',t?.name||'Removable trunk','text','maxlength="120" required')}<div class="harness-fields">${select('fromBoard','From board',options(p().boards,a))}${select('toBoard','To board',options(p().boards,b))}${select('fromBank','From connector bank',availableBanks(a,t?.fromBank||preset.fromBank))}${select('toBank','To connector bank',availableBanks(b,t?.toBank||preset.toBank))}${input('length','Physical trunk length (mm)',t?.lengthMM??'','number','min="0.1" step="0.1" placeholder="Unknown"')}${input('radius','Minimum trunk bend radius (mm)',t?.bendRadius??'','number','min="0.1" step="0.1" placeholder="Automatic"')}${input('slack','Assembly slack (mm)',t?.slack||0,'number','min="0" step="0.1" required')}</div><p class="muted">Add or remove circuits, then order them. Both bank pair counts and connector order update together. Power and CAN use paired slots. Three-phase motor circuits use a three-contact slot. Creating a trunk does not assign distribution outputs or measure the distance between board drawings.</p><p class="muted" data-trunk-pair-count></p><div data-harness-circuits></div>`);if(t)for(const name of['fromBoard','toBoard','fromBank','toBank'])field(name).disabled=true;circuitRows();if(!dialog.open)dialog.showModal();}
 function placeBank(project,boardId,face,name,bank={slots:[],face,connectionType:powerpole.type},placement){if(placement){if(!Number.isFinite(placement.x)||!Number.isFinite(placement.y))throw Error('Connector bank position must have finite local coordinates.');const chosenFace=placement.face||face;return createConnectorBank(project,{name,board:boardId,x:placement.x,y:placement.y,side:placement.side||'front',bank:{...bank,face:chosenFace}});}const board=by(project.boards,boardId),outline=board.outline||[[0,0],[board.width||400,board.height||300]],xs=outline.map(x=>x[0]),ys=outline.map(x=>x[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys),d=bankDefinition(bank);return createConnectorBank(project,{name,board:boardId,x:face==='right'?right-d.w-12:left+12,y:face==='bottom'?bottom-d.h-12:top+12,bank});}
 dialog.addEventListener('change',event=>{try{const name=event.target.name;if(mode==='trunk'&&['fromBoard','toBoard'].includes(name)){order=[];trunkPreset={};field('fromBank').innerHTML=availableBanks(value('fromBoard'));field('toBank').innerHTML=availableBanks(value('toBoard'));circuitRows();}const id=event.target.dataset.harnessWire;if(id){order=event.target.checked?[...order,id]:order.filter(x=>x!==id);circuitRows();}}catch(e){error(e);}});
 dialog.addEventListener('click',event=>{if(event.target.closest('[data-harness-close]'))dialog.close();const button=event.target.closest('[data-harness-move]');if(button){const i=order.indexOf(button.dataset.harnessMove),j=i+Number(button.dataset.direction);if(i>=0&&j>=0&&j<order.length)[order[i],order[j]]=[order[j],order[i]];circuitRows();}});
 dialog.addEventListener('submit',event=>{event.preventDefault();try{let next=structuredClone(p()),selection;if(mode==='bank'){const part=editing?by(next.parts,editing):null,used=(next.trunks||[]).some(t=>[t.fromBank,t.toBank].includes(editing)),power=Number(value('power')),can=Number(value('can'));if(!Number.isInteger(power)||!Number.isInteger(can)||power<0||can<0||power+can>64)throw Error('Choose zero to 64 paired slots in total.');let slots=part?.bank.slots||[];if(!used&&(slots.filter(s=>s.kind==='power').length!==power||slots.filter(s=>s.kind==='can').length!==can))slots=[...Array.from({length:power},()=>({kind:'power',awg:'12'})),...Array.from({length:can},()=>({kind:'can',awg:'22'}))].map((s,i)=>({...s,id:'slot-'+(i+1),label:'Circuit '+(i+1),connector:value('defaultConnector')}));slots=slots.map((s,i)=>({...s,label:field('slot-'+i)?.value||s.label||s.id,connector:field('connector-'+i)?.value||s.connector||value('defaultConnector')}));const type=value('connectionType'),bank={slots,face:value('face'),pitch:Number(value('pitch')),depth:Number(value('depth')),...(type==='powerpole'?{connectionType:type,mated:part?.bank.mated??false}:{})};if(part){part.name=value('name');part.side=value('side');part.bank=bank;if(used){const trunk=next.trunks.find(t=>[t.fromBank,t.toBank].includes(part.id)),peer=by(next.parts,trunk.fromBank===part.id?trunk.toBank:trunk.fromBank);peer.bank.slots.forEach((slot,i)=>slot.connector=slots[i].connector);if(bank.connectionType)peer.bank={...peer.bank,connectionType:bank.connectionType,mated:false};}selection={kind:'part',id:part.id};}else{const result=placeBank(next,value('board'),value('face'),value('name'),bank);next=result.project;result.bank.side=value('side');selection={kind:'part',id:result.bank.id};}}else{if(!order.length)throw Error('Select at least one circuit for the trunk.');const length=value('length').trim()===''?null:Number(value('length')),slack=Number(value('slack')),radius=value('radius').trim()===''?undefined:Number(value('radius'));if(editing){const trunk=by(next.trunks,editing);trunk.name=value('name');trunk.lengthMM=length;trunk.slack=slack;if(radius===undefined)delete trunk.bendRadius;else trunk.bendRadius=radius;next=updateTrunkCircuits(next,editing,order).project;selection={kind:'trunk',id:editing};}else{let a=value('fromBank'),b=value('toBank');if(!a){const out=placeBank(next,value('fromBoard'),'right',value('name').slice(0,118)+' A',undefined,trunkPreset.bankPositions?.from);next=out.project;a=out.bank.id;}if(!b){const out=placeBank(next,value('toBoard'),'left',value('name').slice(0,118)+' B',undefined,trunkPreset.bankPositions?.to);next=out.project;b=out.bank.id;}const out=createTrunk(next,{name:value('name'),fromBank:a,toBank:b,wireIds:order,lengthMM:length,slack,bendRadius:radius,points:trunkPresetPoints(trunkPreset)});next=out.project;selection={kind:'trunk',id:out.trunk.id};}}validateHarnesses(next,api.library);api.commit(next,selection);dialog.close();}catch(e){error(e);}});
 document.addEventListener('click',event=>{const button=event.target.closest('[data-choose-trunk],[data-bank-config],[data-edit-trunk],[data-detach-trunk],[data-download-trunk]');if(!button)return;try{if(button.hasAttribute('data-bank-config'))openBank(button.dataset.bankConfig);else if(button.dataset.editTrunk)openTrunk(button.dataset.editTrunk);else if(button.dataset.chooseTrunk)api.select('trunk',button.dataset.chooseTrunk);else if(button.dataset.detachTrunk){api.commit(detachTrunk(p(),button.dataset.detachTrunk).project,null);if(dialog.open)dialog.close();}else if(button.dataset.downloadTrunk){const t=by(p().trunks||[],button.dataset.downloadTrunk),url=URL.createObjectURL(new Blob([trunkPinMapCSV(p(),t)],{type:'text/csv'})),link=document.createElement('a');link.href=url;link.download=trunkMapFilename(t);link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}catch(e){if(dialog.open)error(e);else api.notify?.(e.message);}});
 document.getElementById('bank-open')?.addEventListener('click',()=>openBank());document.getElementById('trunk-open')?.addEventListener('click',()=>openTrunk());document.getElementById('harness-example')?.addEventListener('click',()=>api.loadExample?.());return{openBank,openTrunk};
}
