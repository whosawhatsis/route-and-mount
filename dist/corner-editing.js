// Edits explicit controls only. Returned elbows are visible, editable waypoints.
const EPS=1e-8;
const xy=(p,label)=>{const a=Array.isArray(p)?p:[p?.x,p?.y];if(a.length!==2||a.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6))throw Error(`${label} requires finite XY coordinates within ±1,000,000 mm.`);return[...a];};
const aligned=(a,b)=>!a||!b||Math.abs(a[0]-b[0])<EPS||Math.abs(a[1]-b[1])<EPS;
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
export function moveCorner(points,index,globalXY,{boards=[],fromAnchor,toAnchor,lockedIndices=[],fromDirection,toDirection,minLead=0,grid}={}){
 if(!Array.isArray(points)||points.length>1000||!Number.isInteger(index)||index<0||index>=points.length)throw Error('Choose an existing corner from at most1,000 explicit points.');
 if(!Array.isArray(lockedIndices)||lockedIndices.some(i=>!Number.isInteger(i)||i<0||i>=points.length))throw Error('Locked corner indices must refer to existing points.');
 const result=structuredClone(points),target=xy(globalXY,'New corner'),locked=new Set(lockedIndices);
 const constrain=(anchor,d)=>{if(!anchor||!d)return;const a=xy(anchor,'Connector');if(Math.abs(d[0])<EPS){target[0]=a[0];target[1]=a[1]+Math.sign(d[1])*Math.max(minLead,(target[1]-a[1])*Math.sign(d[1]));}else if(Math.abs(d[1])<EPS){target[1]=a[1];target[0]=a[0]+Math.sign(d[0])*Math.max(minLead,(target[0]-a[0])*Math.sign(d[0]));}else{
  const norm=Math.hypot(...d),dir=d.map(n=>n/norm),reach=Math.max(minLead,(target[0]-a[0])*dir[0]+(target[1]-a[1])*dir[1]);
  const t=grid?Math.min(...dir.map((v,i)=>((v>0?Math.ceil((a[i]+reach*v)/grid):Math.floor((a[i]+reach*v)/grid))*grid-a[i])/v)):reach;
  target.splice(0,2,...a.map((n,i)=>n+dir[i]*t));
 }};
 if(points[index]?.explicit&&!points[index].bundlePoint&&!points[index].locked&&!points[index].generated&&!locked.has(index)){
  result[index]={...result[index],x:target[0],y:target[1]};
  return {points:result,index};
 }
 if(index===0)constrain(fromAnchor,fromDirection);if(index===points.length-1)constrain(toAnchor,toDirection);
 if(grid&&index===0&&fromDirection&&fromDirection.some(n=>Math.abs(n)<EPS)){const axis=Math.abs(fromDirection[0])<EPS?1:0,sign=Math.sign(fromDirection[axis]);target[axis]=(sign>0?Math.ceil(target[axis]/grid):Math.floor(target[axis]/grid))*grid;}
 if(grid&&index===points.length-1&&toDirection&&toDirection.some(n=>Math.abs(n)<EPS)){const axis=Math.abs(toDirection[0])<EPS?1:0,sign=Math.sign(toDirection[axis]);target[axis]=(sign>0?Math.ceil(target[axis]/grid):Math.floor(target[axis]/grid))*grid;}
 const boardFor=p=>{const b=boards.find(b=>b.id===p.board);if(!b)throw Error('Via refers to a missing board.');return b;};
 const global=p=>{const a=xy(p,'Corner');if(p?.type!=='via')return a;const b=boardFor(p);return xy([a[0]+(b.x||0),a[1]+(b.y||0)],'Via global position');};
 const original=points.map(global),from=fromAnchor==null?null:xy(fromAnchor,'Source anchor'),to=toAnchor==null?null:xy(toAnchor,'Destination anchor');
 const setGlobal=(i,p)=>{if(Array.isArray(result[i]))result[i]=[...p];else{let a=p;if(result[i].type==='via'){const b=boardFor(result[i]);a=[p[0]-(b.x||0),p[1]-(b.y||0)];}result[i]={...result[i],x:a[0],y:a[1]};}};
 const fixed=i=>locked.has(i)||points[i]?.bundlePoint||points[i]?.locked===true||points[i]?.generated===true;
 if(fixed(index))throw Error('This corner is locked and cannot be moved.');
 setGlobal(index,target);
 let before=null,after=null;
 for(const step of[-1,1]){
  const ni=index+step,hasNeighbor=ni>=0&&ni<points.length,neighbor=hasNeighbor?original[ni]:step<0?from:to;
  if(!neighbor)continue;
  const old=original[index],horizontal=Math.abs(old[1]-neighbor[1])<EPS||Math.abs(old[0]-neighbor[0])>=Math.abs(old[1]-neighbor[1]);
  const across=horizontal?1:0,chain=[];
  let next=ni;
  while(next>=0&&next<points.length&&!fixed(next)&&points[next]?.type!=='via'){
   if(next!==ni&&Math.abs(original[next][across]-old[across])>=EPS)break;
   chain.push(next);next+=step;
  }
  const outer=next>=0&&next<points.length?original[next]:step<0?from:to;
  if(chain.length){
   const candidate=original[chain.at(-1)].map((n,j)=>j===across?target[j]:n);
   if(aligned(candidate,outer)){
    for(const i of chain)setGlobal(i,original[i].map((n,j)=>j===across?target[j]:n));
    continue;
   }
  }
  const endpointDirection=step<0?fromDirection:toDirection;
  if(!hasNeighbor&&endpointDirection&&endpointDirection.every(n=>Math.abs(n)>EPS))continue;
  if(aligned(neighbor,target))continue;
  const elbow=horizontal?[target[0],neighbor[1]]:[neighbor[0],target[1]];
  if(same(elbow,neighbor)||same(elbow,target))continue;
  const node={type:'waypoint',x:elbow[0],y:elbow[1]};if(step<0)before=node;else after=node;
 }
 let movedIndex=index;
 if(before){result.splice(index,0,before);movedIndex++;}
 if(after)result.splice(movedIndex+1,0,after);
 if(result.length>1000)throw Error('Corner edit would exceed1,000 explicit routing points.');
 return{points:result,index:movedIndex};
}
