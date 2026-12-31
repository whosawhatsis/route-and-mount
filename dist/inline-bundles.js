import {transform} from './geometry.js?v=63';
import {findWireBundles} from './wire-bundles.js?v=25';
import {createConnectorBank,createTrunk,bankDefinition,powerpole,canUsePowerpole} from './harness.js?v=51';

const EPS=.05;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const close=(a,b)=>distance(a,b)<EPS;
const node=([x,y])=>({type:'waypoint',x,y});
const face=([x,y])=>Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'bottom':'top');
const orderKey=b=>JSON.stringify([b.side,...[...b.wireIds].sort()]);

function projectPoint(a,b,p){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
 const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;
 return {point:[a[0]+t*dx,a[1]+t*dy],t};
}

export function bundleHit(bundle,p){
 let best=null;
 for(const span of bundle.sections||[bundle]){
  for(let i=1;i<span.points.length;i++){
   const a=span.points[i-1],b=span.points[i],{point}=projectPoint(a,b,p),d=distance(point,p);
   if(!best||d<best.distance)best={span,point,distance:d,direction:b.map((n,j)=>n-a[j])};
  }
 }
 return best;
}

export function setLaneOrder(project,bundle,wireId,index,initial=bundle.wireIds){
 const order=initial.filter(id=>id!==wireId);
 order.splice(index,0,wireId);
 (project.bundleLaneOrder??={})[orderKey(bundle)]=order;
}

export function applyLaneOrder(project,bundle,gap=.6){
 const order=project.bundleLaneOrder?.[orderKey(bundle)];
 if(!Array.isArray(order)||order.length!==bundle.members.length||new Set(order).size!==order.length||
  !order.every(id=>bundle.wireIds.includes(id)))return bundle;
 const byId=new Map(bundle.members.map(m=>[m.wireId,m]));
 bundle.laneReference??=bundle.members[0].wireId;
 let cursor=-bundle.totalWidth/2;
 bundle.members=order.map(id=>{
  const {width}=byId.get(id),offset=cursor+width/2;
  cursor+=width+gap;
  return{wireId:id,width,offset};
 });
 bundle.wireIds=[...order];
 if(bundle.commonWireIds)bundle.commonWireIds=order.filter(id=>bundle.commonWireIds.includes(id));
 for(const section of bundle.sections||[]){
  section.laneReference??=section.members[0]?.wireId;
  section.members=bundle.members.filter(m=>section.wireIds.includes(m.wireId));
  section.wireIds=section.members.map(m=>m.wireId);
 }
 return bundle;
}

// Interpolate the two selected points into the route without moving its corners.
function cutRoute(points,p){
 let cut=null;
 for(let i=1;i<points.length;i++){
  const {point,t}=projectPoint(points[i-1],points[i],p);
  if(!close(point,p))continue;
  const index=i-1+t;
  if(cut&&Math.abs(cut.index-index)>1e-6)return null;
  cut={index};
 }
 return cut;
}

function clean(points){
 const result=[];
 for(const p of points){
  if(result.length&&close(result.at(-1),p))continue;
  const a=result.at(-2),b=result.at(-1);
  if(a&&close(projectPoint(a,p,b).point,b))result.pop();
  result.push(p);
 }
 return result;
}

function splitRoute(points,a,b){
 points=points.filter((p,i)=>!i||!close(p,points[i-1]));
 const first=cutRoute(points,a),last=cutRoute(points,b);
 if(!first||!last||Math.abs(first.index-last.index)<1e-6)return null;
 const reversed=first.index>last.index,lo=reversed?last:first,hi=reversed?first:last;
 const middle=clean([reversed?b:a,...points.filter((_,i)=>i>lo.index&&i<hi.index),reversed?a:b]);
 return{
  reversed,
  middle:reversed?[...middle].reverse():middle,
  before:points.filter((_,i)=>i>0&&i<lo.index).map(node),
  after:points.filter((_,i)=>i>hi.index&&i<points.length-1).map(node)
 };
}

function placeBank(bank,board,point,worldFace,paired){
 const localFace=bank.side==='back'&&['left','right'].includes(worldFace)?(worldFace==='left'?'right':'left'):worldFace;
 bank.bank.face=localFace;
 bank.angle=0;
 const def=bankDefinition(bank),port=def.ports.find(p=>p.id==='trunk');
 const x=bank.side==='back'?def.w-port.x:port.x;
 bank.x=point[0]-board.x-(paired?x:def.w/2);
 bank.y=point[1]-board.y-(paired?port.y:def.h/2);
}

function fitInlinePoint(point,direction,wireIds,routes,side,depth=powerpole.matedDepth){
 const axis=Math.abs(direction[0])>=Math.abs(direction[1])?0:1,across=1-axis;
 let low=-Infinity,high=Infinity;
 for(const wireId of wireIds){
  let fit=null;
  for(const run of routes.filter(r=>r.wireId===wireId&&r.side===side)){
   const controls=clean(run.points),margin=depth/2+(run.radius||0);
   for(let i=1;i<controls.length;i++){
    const a=controls[i-1],b=controls[i];
    if(Math.abs(a[across]-point[across])>=EPS||Math.abs(b[across]-point[across])>=EPS)continue;
    const start=Math.min(a[axis],b[axis]),end=Math.max(a[axis],b[axis]);
    if(point[axis]<start-EPS||point[axis]>end+EPS)continue;
    if(end-start>=2*margin)fit=[start+margin,end-margin];
   }
  }
  if(!fit)return null;
  low=Math.max(low,fit[0]);high=Math.min(high,fit[1]);
 }
 if(low>high)return null;
 return point.map((n,i)=>i===axis?Math.max(low,Math.min(high,n)):n);
}

// An unpaired inline connector is anchored to the shared circuit centerline.
export function slideInlineConnector(bank,board,bundles,point,allowed,routes){
 let closest=null;
 for(const bundle of bundles){
  if(bundle.side!==bank.side)continue;
  for(const span of bundle.sections||[bundle]){
   if(!bank.inlineConnector.wireIds.every(id=>span.wireIds.includes(id)))continue;
   const hit=bundleHit(span,point);
   if(!hit)continue;
   const position=bank.bank.connectionType===powerpole.type?fitInlinePoint(hit.point,hit.direction,bank.inlineConnector.wireIds,routes,bank.side):hit.point;
   if(position&&allowed(position)&&(!closest||distance(point,position)<closest.distance)){
    closest={...hit,point:position,distance:distance(point,position)};
   }
  }
 }
 if(!closest)return false;
 const span=closest.direction,direction=Math.abs(span[0])>=Math.abs(span[1])?[1,0]:[0,1];
 bank.angle=0;
 placeBank(bank,board,closest.point,face(direction),false);
 return true;
}

function hasOtherAlignedWires(path,ids,routes,side){
 const groups=findWireBundles(routes);
 return groups.some(group=>group.side===side&&(group.sections||[group]).some(span=>{
  if(!span.wireIds.some(id=>!ids.includes(id))||!span.wireIds.some(id=>ids.includes(id)))return false;
  const axis=span.axis==='x'?0:span.axis==='y'?1:-1;
  return axis>=0&&path.slice(1).some((b,i)=>{
   const a=path[i];
   return Math.abs(a[1-axis]-span.coordinate)<EPS&&Math.abs(b[1-axis]-span.coordinate)<EPS&&
    Math.min(Math.max(a[axis],b[axis]),span.end)-Math.max(Math.min(a[axis],b[axis]),span.start)>EPS;
  });
 }));
}

export function changeBundlePointType(project,bank,type){
 const paired=(project.trunks||[]).some(t=>t.fromBank===bank.id||t.toBank===bank.id);
 if(type===powerpole.type&&bank.inlineConnector.wireIds.some(id=>{
  const wire=project.wires.find(w=>w.id===id);
  return wire&&!canUsePowerpole(wire);
 }))throw Error('Powerpole points need paired power, three-phase, or raw CAN circuits.');
 const anchor=def=>{
  const p=paired?def.ports.find(p=>p.id==='trunk'):{x:def.w/2,y:def.h/2};
  const x=bank.side==='back'?def.w-p.x:p.x,angle=bank.angle*Math.PI/180;
  return [x*Math.cos(angle)-p.y*Math.sin(angle),x*Math.sin(angle)+p.y*Math.cos(angle)];
 };
 const before=anchor(bankDefinition(bank));
 bank.bank.connectionType=type;
 bank.bank.mated=!paired;
 bank.name=type==='zip-tie'?'Zip tie':'Inline Powerpole';
 const after=anchor(bankDefinition(bank));
 bank.x+=before[0]-after[0];bank.y+=before[1]-after[1];
}

function inlineSlotOrder(bank){
 const order=bank.inlineConnector.wireIds;
 return bank.bank.reverseSlots?[...order].reverse():order;
}

function orderAlongInlinePath(bank,direction){
 const axis=Math.abs(direction[0])>=Math.abs(direction[1])?0:1;
 const sign=(axis===0?1:-1)*Math.sign(direction[axis])*(axis===1&&bank.side==='back'?-1:1);
 const order=inlineSlotOrder(bank);
 return sign<0?[...order].reverse():order;
}

// Keep the existing corner at the end of a breakout aligned to its housing.
function alignBreakout(points,bank,board,slotId,cut,fromEnd){
 const def=bankDefinition(bank),port=def.ports.find(p=>p.id===slotId+'-in');
 const across=def.housingVertical?'y':'x',coordinate=across==='y'?board.y+bank.y+port.y:
  board.x+bank.x+(bank.side==='back'?def.w-port.x:port.x);
 const controls=fromEnd?[...points].reverse():points;
 const n=across==='x'?0:1;
 for(const point of controls){
  if(Math.abs(point[across]-cut[n])>=EPS)break;
  point[across]=coordinate;
 }
 return points;
}

export function addInlineConnector(source,{boardId,side,point,direction,wireIds,routes,connectionType=powerpole.type}){
 const board=source.boards.find(b=>b.id===boardId);
 const wires=wireIds.map(id=>source.wires.find(w=>w.id===id));
 if(!board||wires.length<1||wires.some(w=>!w||w.harness||w.bankBreakout||connectionType!=='zip-tie'&&!canUsePowerpole(w)))
  throw Error('Choose aligned wires compatible with this bundle point.');
 point=fitInlinePoint(point,direction,wireIds,routes,side,connectionType==='zip-tie'?3:powerpole.matedDepth);
 if(!point)throw Error('Choose a straight span with room for the connector and both wire bend radii.');
 const slots=wires.map((w,i)=>({id:'slot-'+(i+1),kind:w.kind,awg:w.awg,label:w.name,connector:powerpole.type,...(!['power','can'].includes(w.kind)||w.cable||w.construction==='single'?{conductors:1}:w.construction==='triple'?{conductors:3}:{})}));
 const {project,bank}=createConnectorBank(source,{name:connectionType==='zip-tie'?'Zip tie':'Inline connector',board:boardId,side,bank:{slots,connectionType,mated:true,pitch:Math.max(4,...routes.filter(r=>wireIds.includes(r.wireId)).map(r=>(r.width||0)+.6))}});
 bank.inlineConnector={wireIds:[...wireIds]};
 placeBank(bank,board,point,face(direction),false);
 for(const peer of project.parts.filter(p=>p!==bank&&p.side===side&&p.inlineConnector&&
  wireIds.length===p.inlineConnector.wireIds.length&&wireIds.every(id=>p.inlineConnector.wireIds.includes(id))&&
  !project.trunks?.some(t=>t.fromBank===p.id||t.toBank===p.id))){
  // A two-end trunk cannot consume an existing third fixture or a via/break.
  // Leave the new connector inline and preserve every original circuit.
  if(wires.some(w=>w.breaks?.length||w.points?.some(n=>n.type==='via'||n.bundlePoint&&n.bundlePoint!==peer.id))||
   project.parts.some(p=>p!==peer&&p!==bank&&p.inlineConnector?.wireIds.some(id=>wireIds.includes(id))))continue;
  const peerBoard=project.boards.find(b=>b.id===peer.board),def=bankDefinition(peer);
  const origin=transform([def.w/2,def.h/2],peerBoard.x+peer.x,peerBoard.y+peer.y,peer.angle);
  if(distance(origin,point)<(connectionType==='zip-tie'&&peer.bank.connectionType==='zip-tie'?6:powerpole.matedDepth))continue;
  const spans=wires.map(w=>{
   const pieces=routes.filter(r=>r.wireId===w.id);
   return pieces.length===1&&pieces[0].side===side?splitRoute(pieces[0].points,origin,point):null;
  });
  const shared=spans[0]?.middle;
  if(!shared||spans.some(s=>!s||s.middle.length!==shared.length||s.middle.some((p,i)=>!close(p,shared[i]))))continue;
  if((connectionType==='zip-tie'||peer.bank.connectionType==='zip-tie')&&hasOtherAlignedWires(shared,wireIds,routes,side))continue;
  const reverse=spans[0].reversed,a=reverse?bank:peer,b=reverse?peer:bank,path=reverse?[...shared].reverse():shared;
  const partBy=id=>project.parts.find(p=>p.id===id);
  if(wires.some(w=>![a.board,b.board].includes(partBy(w.from.part).board)||![a.board,b.board].includes(partBy(w.to.part).board)||
   a.board!==b.board&&partBy(w.from.part).board===partBy(w.to.part).board))continue;
  if(a.board!==b.board&&wires.some((w,i)=>(spans[i].reversed!==reverse)!==(partBy(w.from.part).board===b.board)))continue;
  const firstDirection=path[1].map((n,i)=>n-path[0][i]),lastDirection=path.at(-1).map((n,i)=>n-path.at(-2)[i]);
  const physicalA=inlineSlotOrder(a),physicalB=inlineSlotOrder(b);
  const sameOrder=(left,right)=>left.every((id,i)=>id===right[i]);
  // If the ends deliberately have different lane orders, keep both inline connectors.
  if(!sameOrder(orderAlongInlinePath(a,firstDirection),orderAlongInlinePath(b,lastDirection)))continue;
  const logical=[...a.inlineConnector.wireIds];
  a.bank.reverseSlots=!sameOrder(logical,physicalA);
  b.bank.reverseSlots=!sameOrder(logical,physicalB);
  const otherSlots=new Map(b.inlineConnector.wireIds.map((id,i)=>[id,b.bank.slots[i]]));
  b.bank.slots=logical.map((id,i)=>({...otherSlots.get(id),id:a.bank.slots[i].id}));
  a.inlineConnector.wireIds=[...logical];b.inlineConnector.wireIds=[...logical];
  a.bank.mated=false;b.bank.mated=false;
  placeBank(a,project.boards.find(x=>x.id===a.board),path[0],face(path[1].map((n,i)=>n-path[0][i])),true);
  placeBank(b,project.boards.find(x=>x.id===b.board),path.at(-1),face(path.at(-2).map((n,i)=>n-path.at(-1)[i])),true);
  // The shared span may contain derived elbows. Only transfer actual
  // constraints to the trunk and its two breakouts.
  const saved=wires.flatMap(w=>w.points.filter(n=>!n.bundlePoint&&!n.leadMerge));
  const constraints=(points,nodes=saved)=>points.flatMap(p=>{
   const pin=nodes.find(n=>close([n.x,n.y],p));
   return pin?[structuredClone(pin)]:[];
  });
  const result=createTrunk(project,{name:a.bank.connectionType==='zip-tie'||b.bank.connectionType==='zip-tie'?'Wire bundle':'Inline trunk',fromBank:a.id,toBank:b.id,wireIds:logical,points:constraints(path.slice(1,-1))});
  result.trunk.inlineOriginalPoints=structuredClone(result.trunk.points);
  for(let i=0;i<wires.length;i++){
   const wire=result.project.wires.find(w=>w.id===wires[i].id),span=spans[i];
   const fromBank=span.reversed?bank:peer,toBank=span.reversed?peer:bank;
   const fromCut=span.reversed?point:origin,toCut=span.reversed?origin:point;
   if(wire.points.every(n=>n.explicit||n.bundlePoint)){
    const pins=wire.points.filter(n=>n.explicit);
    wire.harness.fromPoints=constraints(span.before,pins);
    wire.harness.toPoints=constraints(span.after,pins);
   }else{
    wire.harness.fromPoints=alignBreakout(span.before,fromBank,project.boards.find(b=>b.id===fromBank.board),wire.harness.slot,fromCut,true);
    wire.harness.toPoints=alignBreakout(span.after,toBank,project.boards.find(b=>b.id===toBank.board),wire.harness.slot,toCut,false);
   }
   if(a.board===b.board&&span.reversed!==reverse)wire.harness.inlineReversed=true;
  }
  return{...result,bank};
 }
 return{project,bank};
}

// Shift the shared straight section with the connector and join it back to
// the existing routes with the same two bends on each side.
export function reshapeInlineConnector(project,bank,board,origin,target,routes,allowed){
 const horizontal=['left','right'].includes(bank.bank.face),axis=horizontal?0:1,across=1-axis;
 const ids=bank.inlineConnector.wireIds;
 const wires=ids.map(id=>project.wires.find(w=>w.id===id));
 if(wires.some(w=>!w||w.harness||w.bankBreakout||w.breaks?.length||w.points.some(p=>p.type==='via')))return false;
 const runs=ids.map(id=>routes.filter(r=>r.wireId===id));
 if(runs.some(r=>r.length!==1||r[0].side!==bank.side))return false;
 const radius=Math.max(...runs.map(([run])=>run.radius||0));
 const shift=target[across]-origin[across];
 if(Math.abs(shift)<EPS||bank.bank.connectionType==='zip-tie'&&Math.abs(shift)<2*radius)return false;
 let low=-Infinity,high=Infinity;
 const sections=[];
 for(const [run] of runs){
  const controls=clean(run.points);
  const i=controls.findIndex((b,i)=>i>0&&Math.abs(b[across]-origin[across])<EPS&&
   Math.abs(controls[i-1][across]-origin[across])<EPS&&
   origin[axis]>=Math.min(b[axis],controls[i-1][axis])-EPS&&origin[axis]<=Math.max(b[axis],controls[i-1][axis])+EPS);
  if(i<0)return false;
  sections.push({controls,i});
  low=Math.max(low,Math.min(controls[i-1][axis],controls[i][axis])+2*radius);
  high=Math.min(high,Math.max(controls[i-1][axis],controls[i][axis])-2*radius);
 }
 const shape=bankDefinition(bank),margin=(horizontal?shape.w:shape.h)/2+radius;
 const xy=(along,cross)=>horizontal?[along,cross]:[cross,along];
 // Reuse the adjacent bends whenever the span already has a free corner at both ends.
 const reuse=sections.every(({controls,i})=>i>=2&&i+1<controls.length&&
  [[i-2,i-1],[i+1,i]].every(([prior,next])=>{
   const a=controls[prior],b=controls[next],d=b[across]-a[across];
   return Math.abs(a[axis]-b[axis])<EPS&&Math.sign(d)*(d+shift)>=radius;
  }));
 if(reuse){
  const start=Math.max(...sections.map(({controls,i})=>Math.min(controls[i-1][axis],controls[i][axis])))+margin;
  const end=Math.min(...sections.map(({controls,i})=>Math.max(controls[i-1][axis],controls[i][axis])))-margin;
  if(start<=end){
   const center=xy(Math.max(start,Math.min(end,target[axis])),target[across]);
   if(!allowed(center))return false;
   for(const [j,{controls,i}] of sections.entries()){
    const wire=wires[j],original=wire.points;
    wire.points=controls.slice(1,-1).map((p,k)=>{
     const q=[...p],old=original.find(n=>close([n.x,n.y],p));
     if(k===i-2||k===i-1)q[across]+=shift;
     return {...old,...node(q)};
    });
    delete wire.routing;
   }
   placeBank(bank,board,center,face(horizontal?[1,0]:[0,1]),false);
   return true;
  }
 }
 if(high-low<2*margin||Math.abs(shift)<2*radius)return false;
 const center=Math.max(low+margin,Math.min(high-margin,target[axis]));
 const a=xy(center-margin,origin[across]),b=xy(center+margin,origin[across]);
 const shifted=[a,xy(center-margin,target[across]),xy(center+margin,target[across]),b];
 if(!shifted.every(allowed)||!allowed(xy(center,target[across])))return false;
 const splits=runs.map(([run])=>splitRoute(run.points,a,b));
 if(splits.some(s=>!s||s.before.length+s.after.length+4>1000))return false;
 for(const [i,wire] of wires.entries()){
  const {before,after,reversed}=splits[i];
  wire.points=[...before,...(reversed?[...shifted].reverse():shifted).map(node),...after];
  delete wire.routing;
 }
 placeBank(bank,board,xy(center,target[across]),face(horizontal?[1,0]:[0,1]),false);
 return true;
}

// Keep one fixed waypoint per wire at every unpaired physical bundle point.
export function syncBundlePoints(project,positionOf){
 const paired=new Set((project.trunks||[]).flatMap(t=>[t.fromBank,t.toBank]));
 const points=new Map(project.parts.filter(p=>p.inlineConnector&&!paired.has(p.id)).map(p=>[p.id,p]));
 for(const wire of project.wires){
  for(let i=wire.points.length-1;i>=0;i--){
   const id=wire.points[i].bundlePoint;
   if(!id||points.get(id)?.inlineConnector.wireIds.includes(wire.id))continue;
   delete wire.points[i].bundlePoint;
  }
  for(const [id,bank] of points){
   if(!bank.inlineConnector.wireIds.includes(wire.id)||wire.harness||wire.breaks?.length)continue;
   const from=positionOf(wire.from),to=positionOf(wire.to);
   if(!from||!to||wire.points.some(p=>p.type==='via'))continue;
   const board=project.boards.find(b=>b.id===bank.board),def=bankDefinition(bank),rad=bank.angle*Math.PI/180;
   const center=[board.x+bank.x+(def.w*Math.cos(rad)-def.h*Math.sin(rad))/2,board.y+bank.y+(def.w*Math.sin(rad)+def.h*Math.cos(rad))/2];
   const existing=wire.points.find(p=>p.bundlePoint===id);
   if(existing){[existing.x,existing.y]=center;continue;}
   if(wire.points.length>=1000)continue;
   const controls=[from,...wire.points.map(p=>[p.x,p.y]),to];
   let best=Infinity,index=0;
   for(let i=1;i<controls.length;i++){
    const gap=distance(center,projectPoint(controls[i-1],controls[i],center).point);
    if(gap<best){best=gap;index=i-1;}
   }
   wire.points.splice(index,0,{...node(center),bundlePoint:id});
  }
 }
}
