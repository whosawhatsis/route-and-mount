import {solveImplicit,solvedControls,endpoint} from './orthogonal.js?v=66';
import {buildCornerRoute} from './corner-routing.js?v=62';
const EPS=1e-8;
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s];
const unit=(a,b)=>{const l=distance(a,b);return l>EPS?[(b[0]-a[0])/l,(b[1]-a[1])/l]:[0,0];};
const number=n=>Math.abs(n)<1e-9?'0':String(Number(n.toFixed(6)));
const xy=p=>p.map(number).join(' ');

export function wireSpec(w){
 const jacketed=w.kind==='ethernet'||w.cable?.protocol==='cannect';
 const gauge=jacketed?6:Number(w.awg??(w.kind==='power'?12:22));
 const bare=0.127*92**((36-gauge)/39);
 // shortcut: 0.5 mm insulation wall and 4× OD are planning assumptions; use the actual wire datasheet for fabrication.
 const od=Number.isFinite(w.od)&&w.od>0?w.od:bare+1;
 const construction=jacketed?'single':w.construction??(w.kind==='power'?'pair':w.kind==='can'?'twisted':'single');
 const count=construction==='triple'?3:construction==='pair'||construction==='twisted'?2:1,paired=count>1,twisted=construction==='twisted',gap=.3;
 const defaults=w.kind==='power'?['#ed625e','#18212b']:w.kind==='can'?['#f3d851','#4ebd79']:w.kind==='ethernet'?['#73b9f5']:['#b89cf5'];
 const fallback=count===3?['#ed625e','#18212b','#f2f4f7']:paired?[defaults[0],defaults[1]??defaults[0]]:[defaults[0]];
 const colors=Array.from({length:count},(_,i)=>w.colors?.[i]??fallback[i]);
 const minRadius=Number.isFinite(w.bendRadius)&&w.bendRadius>0?w.bendRadius:4*od;
 return{bare,od,colors,count,paired,twisted,gap,minRadius,centerRadius:minRadius+(count-1)*(od+gap)/2,assumedOD:!(Number.isFinite(w.od)&&w.od>0),assumedRadius:!(Number.isFinite(w.bendRadius)&&w.bendRadius>0)};
}

export function roundedRoute(input,radius,{cornerRadii,side='front'}={}){
 if(!Array.isArray(input)||input.length>1008||input.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v))))throw Error('Route points must be finite XY coordinates (maximum 1,008).');
 if(!Number.isFinite(radius)||radius<0)throw Error('Bend radius must be finite and non-negative.');
 const points=[],indices=[];
 input.forEach((p,i)=>{if(!points.length||distance(points.at(-1),p)>EPS){points.push([...p]);indices.push(i);}});
 for(let i=points.length-2;i>0;i--){const a=points[i-1],b=points[i],c=points[i+1],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];if(Math.abs(u[0]*v[1]-u[1]*v[0])<EPS&&u[0]*v[0]+u[1]*v[1]>0){points.splice(i,1);indices.splice(i,1);}}
 if(!points.length)return{path:'',samples:[],length:0,violations:[],corners:[]};
 if(points.length===1)return{path:'M'+xy(points[0]),samples:[points[0]],length:0,violations:[],corners:[]};
 const corners=Array(points.length).fill(null),violations=[];
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],u=unit(a,b),v=unit(b,c),dot=Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])),turn=Math.acos(dot),cross=u[0]*v[1]-u[1]*v[0];
  if(turn<EPS)continue;
  if(Math.PI-turn<1e-6){violations.push({index:indices[i],radius:0,required:radius,reason:'u-turn'});continue;}
  const tangent=Math.tan(turn/2),override=cornerRadii?.get(side+':'+b.map(n=>Number(n.toFixed(6))).join(',')),required=Math.max(radius,override?.required??radius),requested=Math.max(radius,override?.radius??radius);
  corners[i]={index:indices[i],vertex:b,u,v,turn,sign:Math.sign(cross),tangent,required,trim:requested*tangent};
 }
 // Two close orthogonal corners are one compound curve. Reserve their
 // tangency distances on the neighboring straight legs before fitting fillets.
 const compound=new Map();
 for(let i=1;i+2<points.length;i++){
  const a=corners[i],b=corners[i+1];
  if(!a||!b||Math.abs(a.turn-Math.PI/2)>EPS||Math.abs(b.turn-Math.PI/2)>EPS)continue;
  const r=Math.max(a.required,b.required,a.trim/a.tangent,b.trim/b.tangent),offset=distance(a.vertex,b.vertex);
  if(r<EPS||offset>=2*r-EPS)continue;
  const reverse=a.sign===b.sign;
  const angle=Math.acos(reverse ? .5+offset/(4*r) : 1-offset/(2*r));
  const trim=(reverse?2:1)*r*Math.sin(angle);
  if(trim+(corners[i-1]?.trim??0)>distance(points[i-1],points[i])+EPS||
     trim+(corners[i+2]?.trim??0)>distance(points[i+1],points[i+2])+EPS)continue;
  compound.set(i,{a,b,r,angle,trim,reverse});
  corners[i]={trim};
  corners[++i]={trim};
 }
 // Each reduction can only free space on neighboring legs, so a single pass cannot introduce an overlap.
 for(let i=0;i<points.length-1;i++){
  const a=corners[i],b=corners[i+1],sum=(a?.trim??0)+(b?.trim??0),available=distance(points[i],points[i+1]);
  if(sum<=available||sum<=EPS)continue;
  const minTrim=c=>c?Math.min(c.trim,c.tangent===undefined?c.trim:c.required*c.tangent):0;
  const minA=minTrim(a),minB=minTrim(b),minimum=minA+minB;
  if(minimum<=available){
   const excessFraction=(available-minimum)/(sum-minimum);
   if(a)a.trim=minA+(a.trim-minA)*excessFraction;
   if(b)b.trim=minB+(b.trim-minB)*excessFraction;
  }else{
   const ratio=available/minimum;
   if(a)a.trim=minA*ratio;
   if(b)b.trim=minB*ratio;
  }
 }
 let path='M'+xy(points[0]),samples=[[...points[0]]],total=0,last=points[0];
 const line=p=>{if(distance(last,p)>EPS){path+=' L'+xy(p);total+=distance(last,p);samples.push([...p]);last=p;}};
 const arc=(direction,r,turn,sign)=>{
  const start=last,center=add(start,[-direction[1]*sign,direction[0]*sign],r);
  const angle=Math.atan2(start[1]-center[1],start[0]-center[0]);
  const point=t=>[center[0]+r*Math.cos(angle+sign*t),center[1]+r*Math.sin(angle+sign*t)];
  const end=point(turn);
  path+=` A${number(r)} ${number(r)} 0 ${turn>Math.PI?1:0} ${sign>0?1:0} ${xy(end)}`;total+=r*turn;
  const step=Math.max(.25,Math.min(2,r/8)),count=Math.min(720,Math.max(3,Math.ceil(r*turn/step)));
  for(let j=1;j<=count;j++)samples.push(j===count?end:point(turn*j/count));
  last=end;
  return {center,end};
 };
 const rendered=[];
 for(let i=1;i<points.length-1;i++){
  const pair=compound.get(i);
  if(pair){
   const {a,b,r,angle,trim,reverse}=pair,start=add(a.vertex,a.u,-trim);
   const sign=reverse?-a.sign:a.sign,cos=Math.cos(angle),sin=Math.sin(angle)*sign;
   const tangent=[a.u[0]*cos-a.u[1]*sin,a.u[0]*sin+a.u[1]*cos];
   line(start);
   const first=arc(a.u,r,angle,sign);
   let exit={start:first.end,...arc(tangent,r,reverse?Math.PI+2*angle:angle,-sign)};
   if(reverse){
    const start=last,direction=[-a.u[0]*cos-a.u[1]*sin,-a.u[1]*cos+a.u[0]*sin];
    exit={start,...arc(direction,r,angle,sign)};
   }
   rendered.push({...a,trim,radius:r,compound:true,start,...first},
    {...b,trim,radius:r,compound:true,...exit});
   i++;continue;
  }
  const c=corners[i];
  if(!c||c.trim<EPS){line(points[i]);continue;}
  const r=c.trim/c.tangent,start=add(c.vertex,c.u,-c.trim);
  line(start);
  rendered.push({...c,radius:r,start,...arc(c.u,r,c.turn,c.sign)});
  if(r+1e-6<c.required)violations.push({index:c.index,radius:r,required:c.required,reason:'insufficient-space'});
 }
 line(points.at(-1));
 return{path,samples,length:total,violations,corners:rendered};
}

export function offsetPolyline(points,offset){
 if(!points.length)return[];
 return points.map((p,i)=>{
  const before=i?unit(points[i-1],p):unit(p,points[i+1]??p),after=i<points.length-1?unit(p,points[i+1]):before;
  let tangent=[before[0]+after[0],before[1]+after[1]],l=Math.hypot(...tangent);
  if(l<EPS){tangent=after;l=Math.hypot(...tangent);}
  if(l<EPS)return[...p];
  const normal=[-tangent[1]/l,tangent[0]/l];
  const alignment=Math.max(.25,normal[0]*(-after[1])+normal[1]*after[0]);
  return add(p,normal,offset/alignment);
 });
}

export function resolveNode(node,boards){
 if(Array.isArray(node))return[node[0],node[1]];
 if(node.type!=='via')return[node.x,node.y];
 const board=boards.find(b=>b.id===node.board);if(!board)throw Error('Via refers to a missing board.');
 return[board.x+node.x,board.y+node.y];
}

function routeThroughStations(points,stations,options){
 if(!stations.length)return buildCornerRoute(points[0],points.at(-1),points.slice(1,-1),options);
 const controls=[],warnings=[];
 const ends=[{index:0,direction:options.fromDirection,clearance:options.fromClearance},...stations,
  {index:points.length-1,direction:options.toDirection?.map(n=>-n),clearance:options.toClearance}];
 for(let i=1;i<ends.length;i++){
  const a=ends[i-1],b=ends[i],start=points[a.index],stop=points[b.index];
  const section=buildCornerRoute(start,stop,points.slice(a.index+1,b.index),{
   ...options,fromDirection:a.direction,toDirection:b.direction?.map(n=>-n),
   fromClearance:a.clearance,toClearance:b.clearance,pruneLoops:true
  });
  warnings.push(...section.warnings);
  for(const [j,c] of section.controls.entries()){
   if(i>1&&j===0)continue;
   if(i<ends.length-1&&j===section.controls.length-1){
    controls.push({...c,sourceIndex:b.index-1,kind:'corner',endpoint:undefined,generated:false,locked:true,bankStation:true});
   }else{
    controls.push({...c,bankLead:c.endpoint==='from'&&i>1||c.endpoint==='to'&&i<ends.length-1,sourceIndex:c.sourceIndex===null?null:a.index+c.sourceIndex,
     endpoint:c.endpoint==='from'&&i===1||c.endpoint==='to'&&i===ends.length-1?c.endpoint:undefined});
   }
  }
 }
 return{controls,points:controls.map(c=>c.point),sourceIndices:controls.map(c=>c.sourceIndex),warnings,invalidSegments:[]};
}

export function routePlan(w,fromXY,toXY,boards,fromSide='front',toSide='front',entry={}){
 const spec=wireSpec(w),nodes=w.points??[],points=[fromXY,...nodes.map(n=>resolveNode(n,boards)),toXY],broken=new Set(w.breaks??[]),segments=[],runs=[],violations=[];
 let side=fromSide,active=null,viaLength=0;
 const flush=()=>{if(!active)return;const fromDirection=active.startIndex===0?entry.fromDirection:undefined,toDirection=active.endIndex===nodes.length+1?entry.toDirection:undefined,grid=entry.grid??entry.project?.gridSpacing??12.7;
 const onGrid=p=>p.every(n=>Math.abs(n/grid-Math.round(n/grid))<1e-5),recognize=(list,d)=>{if(!d||Math.hypot(...d)<EPS||list.length<3)return 0;const a=list[0],p=list[1],v=[p[0]-a[0],p[1]-a[1]],l=Math.hypot(...v),dl=Math.hypot(...d);if(l<EPS||Math.abs(v[0]*d[1]-v[1]*d[0])>1e-5*l*dl||v[0]*d[0]+v[1]*d[1]<=0)return 0;if(onGrid(p))return 1;const q=list[2];if(list.length<4||!onGrid(q)||Math.abs(p[0]-q[0])>1e-5&&Math.abs(p[1]-q[1])>1e-5)return 0;return 2;};
 // Recognize saved normal/grid escapes even after editing removes the autorouter
 // marker. They are visible locked controls, never a second generated dogleg.
 const fromCount=recognize(active.points,fromDirection),toCount=recognize([...active.points].reverse(),toDirection);
 const stations=active.points.flatMap((point,index)=>{
  if(index===0||index===active.points.length-1)return [];
  const bank=entry.stations?.get(nodes[active.startIndex+index-1]?.bundlePoint);
  if(!bank)return [];
  const dot=p=>(p[0]-point[0])*bank.direction[0]+(p[1]-point[1])*bank.direction[1];
  const incoming=active.points.slice(0,index).reverse().map(dot).find(n=>Math.abs(n)>EPS);
  const outgoing=active.points.slice(index+1).map(dot).find(n=>Math.abs(n)>EPS);
  const sign=Math.sign(incoming===undefined?outgoing??1:-incoming);
  return[{index,direction:bank.direction.map(n=>n*sign),clearance:bank.clearance}];
 });
 const dynamic=!stations.length&&!w.breaks?.length&&nodes.every(n=>n.explicit)&&fromDirection&&toDirection;
 let routed;
 if(dynamic){
  const pose=(end,position,direction,clearance)=>entry.project&&entry.library&&end?
   {...endpoint(entry.project,entry.library,end),position,clearance}:{
    position,direction,clearance,part:{id:end?.part},edgeDistance:0
   };
  const start=pose(w.from,fromXY,fromDirection,entry.fromClearance),end=pose(w.to,toXY,toDirection,entry.toClearance);
  const result=solveImplicit(w,start,end,{...entry,grid,side:active.side});
  if(result)routed=solvedControls(result,nodes);
  else{
   routed=solvedControls({points:active.points,warnings:['No clear path with the required bend radius.']},nodes);
   routed.blocked=true;
  }
 }else{
  routed=routeThroughStations(active.points,stations,{fromDirection,toDirection,grid,lead:entry.lead??spec.centerRadius,minRadius:spec.centerRadius,
   fromClearance:active.startIndex===0?entry.fromClearance:0,toClearance:active.endIndex===nodes.length+1?entry.toClearance:0,
   posture:w.posture,intent:entry.intent||nodes.slice(active.startIndex,active.endIndex-1).some(n=>n.explicit)&&!nodes.some(n=>n.leadMerge),
   pruneLoops:w.routing!=='orthogonal'&&!nodes.some(n=>n.bundlePoint),preserveCorners:nodes.some(n=>n.bundlePoint||n.leadMerge)});
 }
 const sourceIndices=routed.sourceIndices.map((i,j)=>j===0?active.startIndex:j===routed.points.length-1?active.endIndex:i===null?null:active.startIndex+i+1);
 const controls=routed.controls.map((c,i)=>{
  const index=sourceIndices[i],offset=index===null?null:index-active.startIndex;
  const from=offset>0&&offset<=fromCount,to=offset!==null&&offset>=active.points.length-1-toCount&&offset<active.points.length-1;
  const control={...c,sourceIndex:index};
  if(!dynamic&&(from||to))Object.assign(control,{generated:false,locked:false,kind:from?(offset===1?'escape':'grid-join'):(offset===active.points.length-2?'escape':'grid-join'),endpoint:from?'from':'to'});
  return control;
 });
 const warnings=routed.warnings.filter(m=>!m.includes('unspecified')&&(!m.includes('diagonal')||routed.invalidSegments.some(s=>!(fromCount&&s.index===0)&&!(toCount&&s.index===routed.points.length-2))));
 if(fromCount&&fromDirection?.every(n=>Math.abs(n)>EPS)||toCount&&toDirection?.every(n=>Math.abs(n)>EPS))warnings.push('Rotated connector exits preserve an exact-normal segment before the global X/Y grid.');
 if(!dynamic&&w.routing==='orthogonal'&&routed.points.length!==3&&active.points.slice(fromCount+1,active.points.length-toCount-1).some(p=>!onGrid(p)))warnings.push('Existing routed controls are off the selected grid; autoroute again to use grid-aligned escapes.');
 const rounded=routed.blocked?{path:'M'+routed.points.map(xy).join(' L'),samples:[],length:0,corners:[],violations:[]}:
  roundedRoute(routed.points,spec.centerRadius,{cornerRadii:entry.cornerRadii,side:active.side});
 const checks=rounded.violations.map(v=>({...v,index:sourceIndices[v.index]??active.startIndex,controlIndex:v.index,point:routed.points[v.index]}));
 runs.push({...active,...rounded,blocked:!!routed.blocked,controlPoints:routed.points.map(p=>[...p]),controls,sourceIndices,routingWarnings:warnings,violations:checks});
 violations.push(...checks);
 active=null;
 };
 for(let i=0;i<points.length-1;i++){
  const isBroken=broken.has(i);segments.push({index:i,from:points[i],to:points[i+1],side,broken:isBroken});
  if(isBroken)flush();
  else if(active){active.points.push(points[i+1]);active.endIndex=i+1;}
  else active={points:[points[i],points[i+1]],side,startIndex:i,endIndex:i+1};
  const destination=nodes[i];
  if(destination?.type==='via'){
   flush();const board=boards.find(b=>b.id===destination.board);viaLength+=Number.isFinite(board?.thickness)&&board.thickness>0?board.thickness:3.2;
   side=side==='front'?'back':'front';
  }
 }
 flush();
 return{runs,knownLength:runs.reduce((n,r)=>n+r.length,0)+viaLength,unknown:runs.some(r=>r.blocked)||segments.some(s=>s.broken),viaLength,sideMismatch:side!==toSide,segments,spec,violations,hasVias:viaLength>0,lengthBasis:'2D rounded centerline plus board thickness; excludes out-of-plane bends and connector tails'};
}
