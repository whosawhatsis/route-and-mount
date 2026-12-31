import {intentControls} from './intent-routing.js?v=62';
import {eraseRouteLoops} from './route-loops.js?v=1';
// Legacy routes retain their control polygons. New manual points use the
// independent intent solver and derive the intervening bends at render time.
const EPS=1e-8;
const xy=(p,label)=>{if(!Array.isArray(p)||p.length!==2||p.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6))throw Error(`${label} needs two finite XY coordinates within ±1,000,000 mm.`);return[...p];};
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const spacing=g=>{if(!Number.isFinite(g)||g<=0||g>20000)throw Error('Grid spacing must be positive and no greater than 20,000 mm.');return g;};
const normal=d=>{if(d===undefined||d===null)return null;xy(d,'Connector direction');const n=Math.hypot(...d);return n<EPS?null:d.map(v=>v/n);};
export function endpointEscape(position,direction,grid=12.7,{lead,minRadius=0}={}){
 const pos=xy(position,'Connector position'),g=spacing(grid),dir=normal(direction);if(!Number.isFinite(minRadius)||minRadius<0||lead!==undefined&&(!Number.isFinite(lead)||lead<0))throw Error('Lead and minimum bend radius must be finite and non-negative.');
 if(!dir)return{points:[pos],escape:[...pos],gridJoin:[...pos],warnings:['Connector exit direction is unspecified; its endpoint has no generated normal escape.']};
 const reach=Math.max(lead??(minRadius||g),minRadius,EPS*10),candidates=[];
 for(let axis=0;axis<2;axis++){if(Math.abs(dir[axis])<EPS)continue;const sign=Math.sign(dir[axis]),at=pos[axis]+dir[axis]*reach;let k=sign>0?Math.ceil((at-EPS)/g):Math.floor((at+EPS)/g),t=(k*g-pos[axis])/dir[axis];if(t<reach-EPS||t<EPS){k+=sign;t=(k*g-pos[axis])/dir[axis];}candidates.push({axis,k,t});}
 candidates.sort((a,b)=>a.t-b.t||a.axis-b.axis);const hit=candidates[0],escape=pos.map((n,i)=>n+dir[i]*hit.t);escape[hit.axis]=hit.k*g;
 const join=[...escape],points=[pos,escape],warnings=[];
 if(Math.abs(dir[0])>EPS&&Math.abs(dir[1])>EPS){const adapter=escape.map(n=>Math.round(n/g)*g);if(!same(escape,adapter)){points.push(adapter);join.splice(0,2,...adapter);}warnings.push('Rotated connector exit follows its exact normal to a grid line before joining global X/Y routing.');}
 return{points,escape:[...escape],gridJoin:[...join],warnings};
}
export function directConnectorStraight(from,to,fromDirection,toDirection){
 const a=normal(fromDirection),b=normal(toDirection),delta=to.map((n,i)=>n-from[i]);
 return !!(a&&b&&Math.abs(delta[0]*a[1]-delta[1]*a[0])<EPS&&
  Math.abs(delta[0]*b[1]-delta[1]*b[0])<EPS&&
  delta[0]*a[0]+delta[1]*a[1]>EPS&&delta[0]*b[0]+delta[1]*b[1]<-EPS);
}
// A perpendicular pair of cardinal connector rays determines both coordinates.
export function directConnectorCorner(from,to,fromDirection,toDirection,minRadius=0){
 const a=normal(fromDirection),b=normal(toDirection);
 const axis=d=>!d?-1:Math.abs(d[0])<EPS?1:Math.abs(d[1])<EPS?0:-1;
 const x=axis(a),y=axis(b);
 if(x<0||y<0||x===y)return null;
 const corner=[...from];corner[x]=to[x];
 const legs=[(corner[x]-from[x])*a[x],(corner[y]-to[y])*b[y]];
 return legs.every(length=>length>EPS&&length+EPS>=minRadius)?corner:null;
}
// Extend a cardinal connector's straight lead past any sub-grid sideways step.
function alignConnectorLead(points,controls,indices,direction,grid,{open=false}={}){
 const dir=normal(direction);
 if(points.length<2||!dir||dir.every(n=>Math.abs(n)>EPS))return;
 const axis=Math.abs(dir[0])>EPS?0:1,transverse=1-axis,origin=points[0][transverse];
 let turn=1;
 while(turn+1<points.length&&Math.abs(points[turn+1][transverse]-origin)<EPS)turn++;
 while(turn+1<points.length){
  const corner=points[turn];
  let cross=turn+1;
  while(cross+1<points.length&&Math.abs(points[cross+1][axis]-corner[axis])<EPS)cross++;
  const offset=points[cross][transverse]-origin;
  if(Math.abs(offset)+EPS>=grid)break;
  if(cross+1===points.length){
   if(open){points.splice(turn+1);controls.splice(turn+1);indices.splice(turn+1);}
   break;
  }
  if(Math.abs(points[cross+1][transverse]-points[cross][transverse])>=EPS)break;
  let resume=cross+1;
  while(resume+1<points.length&&Math.abs(points[resume+1][transverse]-points[cross][transverse])<EPS)resume++;
  const ahead=(points[resume][axis]-corner[axis])*dir[axis]>EPS;
  if(!controls[resume].endpoint&&ahead){
   // Keep the next turn, moving only its coordinate across the connector's normal.
   points[resume][transverse]=origin;
   controls[resume].point[transverse]=origin;
   const count=resume-turn;
   points.splice(turn,count);controls.splice(turn,count);indices.splice(turn,count);
   continue;
  }
  // Both connector alignments are fixed, or the route doubles back. Use a full
  // grid offset and return to the original lane along the next straight leg.
  const sign=Math.sign(offset)||1;
  const outside=points[cross][transverse]+sign*grid;
  const lane=(sign>0?Math.ceil(outside/grid-EPS):Math.floor(outside/grid+EPS))*grid;
  const midpoint=(corner[axis]+points[resume][axis])/2,gridMidpoint=Math.round(midpoint/grid)*grid;
  const middle=Math.abs(gridMidpoint-midpoint)<Math.abs(midpoint-corner[axis])-EPS?gridMidpoint:midpoint;
  const elbow=(along,across)=>axis===0?[along,across]:[across,along];
  const detour=[elbow(corner[axis],lane),elbow(middle,lane),elbow(middle,points[cross][transverse])];
  points.splice(turn+1,cross-turn,...detour);
  controls.splice(turn+1,cross-turn,...detour.map(point=>({point:[...point],kind:'elbow',generated:true,locked:false,sourceIndex:null})));
  indices.splice(turn+1,cross-turn,null,null,null);
  break;
 }
}

export function connectorLeadPreview(input,direction,grid){
 const points=input.map(p=>[...p]),controls=points.map(point=>({point:[...point]}));
 alignConnectorLead(points,controls,[],direction,grid,{open:true});
 return points;
}

// Collapse a short perpendicular jog between two forward-running parallel legs.
function collapseShortJogs(points,controls,indices,grid){
 const axis=(a,b)=>Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])>EPS?1:
  Math.abs(a[1]-b[1])<EPS&&Math.abs(a[0]-b[0])>EPS?0:-1;
 const movable=i=>controls[i]?.kind==='corner'||controls[i]?.kind==='elbow';
 for(let i=1;i+2<points.length;i++){
  if(!movable(i)||!movable(i+1))continue;
  const [a,b,c,d]=points.slice(i-1,i+3),jog=axis(b,c),run=1-jog;
  if(jog<0||Math.abs(c[jog]-b[jog])>grid+EPS||axis(a,b)!==run||axis(c,d)!==run||
     (b[run]-a[run])*(d[run]-c[run])<=0)continue;
  const canMove=(index,neighbor,value)=>movable(index)&&axis(points[index],neighbor)===jog&&
   (points[index][jog]-neighbor[jog])*(value-neighbor[jog])>EPS;
  const move=(index,value)=>{points[index][jog]=value;controls[index].point[jog]=value;};
  if(canMove(i+2,points[i+3]||d,a[jog]))move(i+2,a[jog]);
  else if(canMove(i-1,points[i-2]||a,d[jog]))move(i-1,d[jog]);
  else continue;
  points.splice(i,2);controls.splice(i,2);indices.splice(i,2);
  i=Math.max(0,i-3);
 }
}

export function buildCornerRoute(fromXY,toXY,corners=[],{fromDirection,toDirection,grid=12.7,lead,minRadius=0,fromClearance=0,toClearance=0,pruneLoops=false,preserveCorners=false,intent=false,posture,quality}={}){
 if(!Array.isArray(corners)||corners.length>1000)throw Error('Use at most 1,000 explicit routing corners.');
 const explicit=corners.map((p,i)=>({point:xy(p,`Corner ${i+1}`),index:i})),from=endpointEscape(fromXY,fromDirection,grid,{lead:fromClearance?Math.max(lead??0,minRadius+fromClearance):lead,minRadius}),to=endpointEscape(toXY,toDirection,grid,{lead:toClearance?Math.max(lead??0,minRadius+toClearance):lead,minRadius}),points=[],controls=[],sourceIndices=[];
 const add=(p,kind,index=null,endpoint=null)=>{if(points.length&&same(points.at(-1),p))return;points.push([...p]);sourceIndices.push(index);controls.push({point:[...p],kind,generated:index===null,locked:kind==='endpoint',sourceIndex:index,...(endpoint?{endpoint}:{})});};
 if(!explicit.length&&directConnectorStraight(fromXY,toXY,fromDirection,toDirection)){
  add(fromXY,'endpoint',null,'from');add(toXY,'endpoint',null,'to');
  return{points,controlPoints:points.map(p=>[...p]),controls,sourceIndices,fromEscape:from,toEscape:to,invalidSegments:[],warnings:[]};
 }
 const direct=directConnectorCorner(fromXY,toXY,fromDirection,toDirection,minRadius);
 if(direct&&Math.hypot(direct[0]-fromXY[0],direct[1]-fromXY[1])+EPS>=minRadius+fromClearance&&
  Math.hypot(direct[0]-toXY[0],direct[1]-toXY[1])+EPS>=minRadius+toClearance&&(!explicit.length||explicit.length===1&&same(explicit[0].point,direct))){
  add(fromXY,'endpoint',null,'from');
  add(direct,'corner',explicit[0]?.index??null);
  add(toXY,'endpoint',null,'to');
  return {points,controlPoints:points.map(p=>[...p]),controls,sourceIndices,fromEscape:from,toEscape:to,invalidSegments:[],warnings:[]};
 }
 if(intent){
  const anchors=explicit.filter(c=>!same(c.point,fromXY)&&!same(c.point,toXY));
  const result=intentControls(from,to,anchors,{grid,minRadius,posture,fromClearance,toClearance,quality});
  if(result)return{points:result.map(c=>c.point),controlPoints:result.map(c=>[...c.point]),controls:result,
   sourceIndices:result.map(c=>c.sourceIndex),fromEscape:from,toEscape:to,invalidSegments:[],
   warnings:[...new Set([...from.warnings,...to.warnings])].filter(m=>!m.includes('unspecified'))};
 }
 const normalHint=(p,origin,d)=>{if(!p||!d)return false;const v=p.map((n,i)=>n-origin[i]);return Math.abs(v[0]*d[1]-v[1]*d[0])<EPS&&v[0]*d[0]+v[1]*d[1]>EPS;};
 const secureLead=(origin,d,clearance)=>{
  if(!clearance||!d)return;
  const first=explicit[0]?.point;
  if(!normalHint(first,origin,d)||Math.hypot(first[0]-origin[0],first[1]-origin[1])+EPS>=minRadius+clearance)return;
  const axis=Math.abs(d[0])>1-EPS?0:Math.abs(d[1])>1-EPS?1:-1;
  if(axis<0){explicit.shift();return;}
  const coordinate=first[axis],target=origin[axis]+d[axis]*(minRadius+clearance);
  for(const {point} of explicit){if(Math.abs(point[axis]-coordinate)>EPS)break;point[axis]=target;}
 };
 secureLead(fromXY,fromDirection,fromClearance);
 explicit.reverse();secureLead(toXY,toDirection,toClearance);explicit.reverse();
 const fromSaved=normalHint(explicit[0]?.point,fromXY,fromDirection)?explicit.shift():null,toSaved=normalHint(explicit.at(-1)?.point,toXY,toDirection)?explicit.pop():null;
 if(fromSaved){from.points=[xy(fromXY,'Source'),fromSaved.point];from.escape=fromSaved.point;from.gridJoin=fromSaved.point;}
 if(toSaved){to.points=[xy(toXY,'Destination'),toSaved.point];to.escape=toSaved.point;to.gridJoin=toSaved.point;}
 const appendSpan=(p,kind,index=null,endpoint=null,outgoing=null)=>{
  const a=points.at(-1),previous=points.at(-2);if(!a){add(p,kind,index,endpoint);return;}const incoming=previous?a.map((n,i)=>n-previous[i]):null;
  const candidates=[];if(Math.abs(a[0]-p[0])<EPS||Math.abs(a[1]-p[1])<EPS)candidates.push([a,p]);else candidates.push([a,[a[0],p[1]],p],[a,[p[0],a[1]],p]);
  const margin=Math.max(grid,2*minRadius+grid);for(const sign of[-1,1]){const x=Math.round((sign>0?Math.max(a[0],p[0])+margin:Math.min(a[0],p[0])-margin)/grid)*grid,y=Math.round((sign>0?Math.max(a[1],p[1])+margin:Math.min(a[1],p[1])-margin)/grid)*grid;candidates.push([a,[x,a[1]],[x,p[1]],p],[a,[a[0],y],[p[0],y],p]);}
  const reverse=(u,v)=>u&&v&&Math.abs(u[0]*v[1]-u[1]*v[0])<EPS&&u[0]*v[0]+u[1]*v[1]<-EPS;
  const valid=candidates.map(c=>c.filter((q,i)=>!i||!same(q,c[i-1]))).filter(c=>{let last=incoming;for(let i=1;i<c.length;i++){const v=c[i].map((n,j)=>n-c[i-1][j]);if(reverse(last,v))return false;last=v;}return !reverse(last,outgoing);});
  valid.sort((a,b)=>a.length-b.length||a.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-a[i][0],p[1]-a[i][1]),0)-b.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-b[i][0],p[1]-b[i][1]),0));
  const chosen=valid[0]||candidates[0];for(const q of chosen.slice(1,-1))add(q,'elbow');add(p,kind,index,endpoint);
 };
 from.points.forEach((p,i)=>add(p,i?'escape':'endpoint',i&&fromSaved?fromSaved.index:null,'from'));
 for(const c of explicit)appendSpan(c.point,'corner',c.index);
 const reverse=[...to.points].reverse();for(let i=0;i<reverse.length;i++){const p=reverse[i];if(i===0)appendSpan(p,reverse.length===1?'endpoint':'escape',toSaved?toSaved.index:null,'to',reverse[1]?.map((n,j)=>n-p[j]));else add(p,i===reverse.length-1?'endpoint':'escape',null,'to');}

 // Keep the two normal leads of a tight offset. Its intermediate control
 // span can be shorter than a grid cell because the ports fix both lanes.
 const tightOffset=points.length===4&&fromSaved&&toSaved&&
  Math.abs(fromDirection[0]*toDirection[1]-fromDirection[1]*toDirection[0])<EPS&&
  Math.hypot(points[1][0]-points[2][0],points[1][1]-points[2][1])<2*minRadius;
 if(!preserveCorners&&!tightOffset){
 collapseShortJogs(points,controls,sourceIndices,grid);
 alignConnectorLead(points,controls,sourceIndices,fromDirection,grid);
 points.reverse();controls.reverse();sourceIndices.reverse();
 alignConnectorLead(points,controls,sourceIndices,toDirection,grid);
 points.reverse();controls.reverse();sourceIndices.reverse();
 }
 // A diagonal normal can intersect the next grid lane directly. Remove the
 // short adapter when its two bends would overlap and the ray reaches that lane.
 const blendExit=direction=>{
  const d=normal(direction);
  if(!d||d.some(n=>Math.abs(n)<EPS)||points.length<4)return;
  const [origin,first]=points;
  if(!normalHint(first,origin,d))return;
  const trim=(u,v)=>minRadius*Math.tan(Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])))/2);
  for(let j=2;j<Math.min(points.length-1,5);j++){
   const adapter=points[j],next=points[j+1];
   if(controls[j].protected||controls[j].bankStation||Math.hypot(adapter[0]-points[j-1][0],adapter[1]-points[j-1][1])>=2*minRadius)break;
   const axis=Math.abs(adapter[0]-next[0])<EPS?0:Math.abs(adapter[1]-next[1])<EPS?1:-1;
   if(axis<0)continue;
   const t=(adapter[axis]-origin[axis])/d[axis],intersection=origin.map((n,i)=>n+d[i]*t),along=1-axis;
   const outgoing=normal(next.map((n,i)=>n-adapter[i])),required=trim(d,outgoing);
   const remaining=(next[along]-intersection[along])*outgoing[along];
   const after=points[j+2],nextTrim=after?trim(outgoing,normal(after.map((n,i)=>n-next[i]))):0;
   if(t<Math.max(minRadius,required)-EPS||remaining<required+nextTrim-EPS)continue;
   points[1]=intersection;controls[1].point=[...intersection];
   points.splice(2,j-1);controls.splice(2,j-1);sourceIndices.splice(2,j-1);
   break;
  }
 };
 if(!preserveCorners){
  blendExit(fromDirection);
  points.reverse();controls.reverse();sourceIndices.reverse();
  blendExit(toDirection);
  points.reverse();controls.reverse();sourceIndices.reverse();
 }
 const routeControls=pruneLoops?eraseRouteLoops(controls,{preserveStart:!!fromDirection,preserveEnd:!!toDirection,canCut:(kept,i,next)=>!kept.slice(i+1).some(c=>c.endpoint||c.protected)||next.endpoint==='to'&&kept.slice(i+1).every(c=>c.endpoint==='to')}).entries.map(c=>
  c.join?{point:c.point,kind:'elbow',generated:true,locked:false,sourceIndex:null}:c):controls;
 if(pruneLoops&&!preserveCorners){
  points.splice(0,points.length,...routeControls.map(c=>[...c.point]));
  controls.splice(0,controls.length,...routeControls);
  sourceIndices.splice(0,sourceIndices.length,...routeControls.map(c=>c.sourceIndex));
  blendExit(fromDirection);
  points.reverse();controls.reverse();sourceIndices.reverse();
  blendExit(toDirection);
  points.reverse();controls.reverse();sourceIndices.reverse();
  routeControls.splice(0,routeControls.length,...controls);
 }
 return{points:routeControls.map(c=>c.point),controlPoints:routeControls.map(c=>[...c.point]),controls:routeControls,
  sourceIndices:routeControls.map(c=>c.sourceIndex),fromEscape:from,toEscape:to,invalidSegments:[],
  warnings:[...new Set([...from.warnings,...to.warnings])].filter(m=>!m.includes('unspecified'))};
}
// Commit these preview points to the model on click. Existing route rendering
// never calls this helper or invents another elbow between saved user corners.
export function nextCornerPath(last,cursor,posture='horizontal-first',grid=12.7){
 const a=xy(last,'Last corner'),p=xy(cursor,'Pointer position'),g=spacing(grid),end=p.map(n=>Math.round(n/g)*g);let horizontal;
 if(['horizontal-first','horizontal','x'].includes(posture))horizontal=true;else if(['vertical-first','vertical','y'].includes(posture))horizontal=false;else throw Error('Routing posture must be horizontal-first or vertical-first.');
 const elbow=horizontal?[end[0],a[1]]:[a[0],end[1]],points=[a];if(!same(a,elbow)&&!same(elbow,end))points.push(elbow);if(!same(points.at(-1),end))points.push(end);
 return{points,cursor:end,corner:points.length===3?[...elbow]:null,posture:horizontal?'horizontal-first':'vertical-first'};
}
