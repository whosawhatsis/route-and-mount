// Hand routes are explicit control polygons. Only connector/grid adapters are
// generated; user corners are never searched, simplified, or silently rewritten.
const EPS=1e-8;
const xy=(p,label)=>{if(!Array.isArray(p)||p.length!==2||p.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6))throw Error(`${label} needs two finite XY coordinates within ±1,000,000 mm.`);return[...p];};
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const spacing=g=>{if(!Number.isFinite(g)||g<=0||g>20000)throw Error('Grid spacing must be positive and no greater than 20,000 mm.');return g;};
const normal=d=>{if(d===undefined||d===null)return null;xy(d,'Connector direction');const n=Math.hypot(...d);return n<EPS?null:d.map(v=>v/n);};
export function endpointEscape(position,direction,grid=12.7,{lead,minRadius=0}={}){
 const pos=xy(position,'Connector position'),g=spacing(grid),dir=normal(direction);if(!Number.isFinite(minRadius)||minRadius<0||lead!==undefined&&(!Number.isFinite(lead)||lead<0))throw Error('Lead and minimum bend radius must be finite and non-negative.');
 if(!dir)return{points:[pos],escape:[...pos],gridJoin:[...pos],warnings:['Connector exit direction is unspecified; its endpoint has no generated normal escape.']};
 const reach=Math.max(lead??Math.max(10,minRadius*1.5),minRadius?minRadius+5:0,EPS*10),candidates=[];
 for(let axis=0;axis<2;axis++){if(Math.abs(dir[axis])<EPS)continue;const sign=Math.sign(dir[axis]),at=pos[axis]+dir[axis]*reach;let k=sign>0?Math.ceil((at-EPS)/g):Math.floor((at+EPS)/g),t=(k*g-pos[axis])/dir[axis];if(t<reach-EPS||t<EPS){k+=sign;t=(k*g-pos[axis])/dir[axis];}candidates.push({axis,k,t});}
 candidates.sort((a,b)=>a.t-b.t||a.axis-b.axis);const hit=candidates[0],escape=pos.map((n,i)=>n+dir[i]*hit.t);escape[hit.axis]=hit.k*g;
 const join=escape.map(n=>Math.round(n/g)*g),points=[pos,escape],warnings=[];
 if(minRadius&&!same(escape,join)){const axis=1-hit.axis,sign=Math.sign(join[axis]-escape[axis])||1,distance=2*minRadius+5;join[axis]=(sign>0?Math.ceil((escape[axis]+distance)/g):Math.floor((escape[axis]-distance)/g))*g;}
 if(!same(escape,join)){points.push(join);warnings.push('Off-grid connector exit uses a generated axis-aligned adapter to the grid.');}
 if(Math.abs(dir[0])>EPS&&Math.abs(dir[1])>EPS)warnings.push('Rotated connector exit follows its exact normal to a grid line; its generated grid adapter is an explicit exception to global X/Y routing.');
 return{points,escape:[...escape],gridJoin:[...join],warnings};
}
export function buildCornerRoute(fromXY,toXY,corners=[],{fromDirection,toDirection,grid=12.7,lead,minRadius=0}={}){
 if(!Array.isArray(corners)||corners.length>1000)throw Error('Use at most 1,000 explicit routing corners.');
 const explicit=corners.map((p,i)=>xy(p,`Corner ${i+1}`)),from=endpointEscape(fromXY,fromDirection,grid,{lead,minRadius}),to=endpointEscape(toXY,toDirection,grid,{lead,minRadius}),points=[],sourceIndices=[],controls=[];
 const add=(point,kind,endpoint,index=null)=>{const generated=kind!=='corner';if(generated&&points.length&&same(points.at(-1),point))return;points.push([...point]);sourceIndices.push(index);controls.push({point:[...point],kind,generated,locked:generated,...(endpoint?{endpoint}:{}),...(index===null?{}:{sourceIndex:index})});};
 from.points.forEach((p,i)=>add(p,i===0?'endpoint':i===1?'escape':'grid-join','from'));
 explicit.forEach((p,i)=>add(p,'corner',null,i));
 [...to.points].reverse().forEach((p,i,array)=>add(p,i===array.length-1?'endpoint':i===array.length-2?'escape':'grid-join','to'));
 const warnings=[...from.warnings,...to.warnings],invalidSegments=[];
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],start=controls[i-1],end=controls[i],normalEscape=(start.kind==='endpoint'&&end.kind==='escape'&&start.endpoint===end.endpoint)||(start.kind==='escape'&&end.kind==='endpoint'&&start.endpoint===end.endpoint);if(!same(a,b)&&Math.abs(a[0]-b[0])>EPS&&Math.abs(a[1]-b[1])>EPS&&!normalEscape){invalidSegments.push({index:i-1,reason:'diagonal',fromSourceIndex:sourceIndices[i-1],toSourceIndex:sourceIndices[i]});warnings.push('A segment between explicit controls is diagonal; move or add a visible corner to make it orthogonal.');}}
 for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];if(Math.abs(u[0]*v[1]-u[1]*v[0])<EPS&&u[0]*v[0]+u[1]*v[1]<-EPS)warnings.push('A control point reverses the route; move or remove that visible corner.');}
 return{points,controlPoints:points.map(p=>[...p]),controls,sourceIndices,fromEscape:from,toEscape:to,invalidSegments,warnings:[...new Set(warnings)]};
}
// Commit these preview points to the model on click. Existing route rendering
// never calls this helper or invents another elbow between saved user corners.
export function nextCornerPath(last,cursor,posture='horizontal-first',grid=12.7){
 const a=xy(last,'Last corner'),p=xy(cursor,'Pointer position'),g=spacing(grid),end=p.map(n=>Math.round(n/g)*g);let horizontal;
 if(['horizontal-first','horizontal','x'].includes(posture))horizontal=true;else if(['vertical-first','vertical','y'].includes(posture))horizontal=false;else throw Error('Routing posture must be horizontal-first or vertical-first.');
 const elbow=horizontal?[end[0],a[1]]:[a[0],end[1]],points=[a];if(!same(a,elbow)&&!same(elbow,end))points.push(elbow);if(!same(points.at(-1),end))points.push(end);
 return{points,cursor:end,corner:points.length===3?[...elbow]:null,posture:horizontal?'horizontal-first':'vertical-first'};
}
