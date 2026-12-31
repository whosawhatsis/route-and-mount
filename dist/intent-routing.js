import {eraseRouteLoops,routeIntersection} from './route-loops.js?v=1';

// A saved point is a constraint, not a request to store the two elbows
// that happen to connect it today. Only the returned drawing has those elbows.
const EPS=1e-6;
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const axis=(a,b)=>Math.abs(a[0]-b[0])<EPS?1:0;
const direction=(a,b)=>{const k=axis(a,b);return (k+1)*Math.sign(b[k]-a[k]);};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const elbow=point=>({point,kind:'elbow',generated:true,locked:false,sourceIndex:null});

function spans(a,b,grid,radius){
 const choices=[];
 const add=points=>{
  const path=points.filter((p,i)=>!i||!same(points[i-1],p));
  if(path.length<2)return;
  let cost=0,previous=0;
  for(let i=1;i<path.length;i++){
   const dir=direction(path[i-1],path[i]);
   if(dir===-previous)return;
   cost+=distance(path[i-1],path[i]);
   if(previous&&dir!==previous)cost+=grid;
   previous=dir;
  }
  choices.push({path,cost,first:direction(path[0],path[1]),last:previous});
 };
 if(Math.abs(a[0]-b[0])<EPS||Math.abs(a[1]-b[1])<EPS){
  add([a,b]);
  const k=1-axis(a,b),step=Math.max(grid,2*radius);
  for(const sign of [-1,1]){
   const p=[...a],q=[...b];
   p[k]=q[k]=Math.round((a[k]+sign*step)/grid)*grid;
   add([a,p,q,b]);
  }
 }
 else{
  add([a,[b[0],a[1]],b]);
  add([a,[a[0],b[1]],b]);
 }
 // A dogleg is available when both simple elbows would reverse a lead.
 for(const k of [0,1]){
  if(Math.abs(a[1-k]-b[1-k])<EPS)continue;
  const step=Math.max(grid,2*radius);
  for(const at of [(a[k]+b[k])/2,Math.min(a[k],b[k])-step,Math.max(a[k],b[k])+step]){
   const p=[...a],q=[...b];
   p[k]=q[k]=Math.round(at/grid)*grid;
   add([a,p,q,b]);
  }
 }
 return choices;
}

function crosses(previous,path,exit){
 // Test each candidate against the already routed legs, including the
 // connector's initial lead. Adjacent legs may share their endpoint.
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];
  for(let state=previous;state;state=state.previous){
   const points=state.path;
   for(let j=1;j<points.length;j++){
    const hit=routeIntersection(a,b,points[j-1],points[j]);
    if(hit&&!(i===1&&state===previous&&j===points.length-1&&same(a,hit)))return true;
   }
  }
  for(let j=1;j<exit.length;j++){
   const hit=routeIntersection(a,b,exit[j-1],exit[j]);
   if(hit&&!(i===path.length-1&&j===1&&same(b,hit)))return true;
  }
 }
 return false;
}

// Retain the cheapest approach from each direction to avoid a greedy reversal.
function joinIntents(anchors,{grid,radius,startDirection=0,endDirection=0,entry=[],exit=[],posture,quality}){
 let states=[{cost:0,last:startDirection,anchor:anchors[0],path:entry}];
 for(let i=1;i<anchors.length;i++){
  const a=anchors[i-1],b=anchors[i];
  if(same(a.point,b.point)){
   if(b.sourceIndex!==null)states=states.map(s=>({...s,anchor:b}));
   continue;
  }
  const next=new Map();
  for(const choice of spans(a.point,b.point,grid,radius)){
   for(const previous of states){
    if(previous.last===-choice.first||i===anchors.length-1&&choice.last===-endDirection)continue;
    const loop=crosses(previous,choice.path,exit);
    const wrongPosture=i===1&&posture&&Math.abs(choice.first)!==(posture==='horizontal-first'?1:2);
    let cost=previous.cost+choice.cost+(loop?1e8:0)+(wrongPosture?0.01:0)+(previous.last&&previous.last!==choice.first?grid:0)
     +(i===anchors.length-1&&endDirection&&endDirection!==choice.last?grid:0);
    if(quality){
     const points=[...choice.path];
     for(let state=previous;state;state=state.previous)points.unshift(...state.path.slice(0,-1));
     if(i===anchors.length-1)points.push(...exit.slice(1));
     cost=quality(points)+(loop?1e9:0)+(wrongPosture?0.01:0);
    }
    if(next.has(choice.last)&&next.get(choice.last).cost<=cost)continue;
    next.set(choice.last,{last:choice.last,cost,previous,anchor:b,path:choice.path,elbows:choice.path.slice(1,-1)});
   }
  }
  if(!next.size)return null;
  states=[...next.values()];
 }
 let state=states.reduce((a,b)=>a.cost<=b.cost?a:b);
 const path=[];
 while(state){
  path.push(state.anchor);
  for(const p of (state.elbows||[]).reverse())path.push(elbow(p));
  state=state.previous;
 }
 return path.reverse();
}

export function intentControls(from,to,explicit,{grid,minRadius,posture,fromClearance=0,toClearance=0,quality}){
 const endpoint=(point,side)=>({point,kind:'endpoint',endpoint:side,sourceIndex:null,generated:true,locked:true});
 const lead=(p,side)=>({...elbow(p),kind:'escape',endpoint:side});
 const start=from.points[0],end=to.points[0];
 const nodes=explicit.map(({point,index})=>({point,sourceIndex:index,kind:'corner',generated:false,locked:false}));
 const leadControls=(escape,side,clearance)=>{
  const origin=escape.points[0],ray=escape.points[1];
  if(!ray)return [];
  const length=distance(ray,origin),unit=ray.map((v,k)=>(v-origin[k])/length);
  const saved=[];
  let last=0;
  while(nodes.length){
   const node=side==='from'?nodes[0]:nodes.at(-1);
   const v=node.point.map((n,k)=>n-origin[k]),reach=v[0]*unit[0]+v[1]*unit[1];
   if(Math.abs(v[0]*unit[1]-v[1]*unit[0])>EPS||reach<=last+EPS)break;
   saved.push(side==='from'?nodes.shift():nodes.pop());
   last=reach;
   if(last>=minRadius+clearance-EPS)break;
  }
  if(last>=minRadius+clearance-EPS)return saved;
  // A pin can set the departure line directly. A fixed grid escape here
  // would overshoot a nearby pin and force a return bend.
  const neighbor=side==='from'?nodes[0]:nodes.at(-1);
  if(quality&&neighbor&&Math.abs(unit[0]*unit[1])<EPS){
   const k=Math.abs(unit[0])>EPS?0:1;
   const reach=(neighbor.point[k]-origin[k])*unit[k];
   if(reach>=minRadius+clearance-EPS&&reach>last+EPS){
    const turn=[...origin];turn[k]=neighbor.point[k];
    return [...saved,lead(turn,side)];
   }
  }
  return [...saved,...escape.points.slice(1).map(p=>lead(p,side))];
 };
 const forward=leadControls(from,'from',fromClearance);
 const backward=leadControls(to,'to',toClearance).reverse();
 const a=forward.at(-1)||endpoint(start,'from'),b=backward[0]||endpoint(end,'to');
 const dir=(p,q)=>p&&q&&(Math.abs(p[0]-q[0])<EPS||Math.abs(p[1]-q[1])<EPS)?direction(p,q):0;
 const entry=[start,...forward.map(c=>c.point)],exit=[...backward.map(c=>c.point),end];
 const joined=joinIntents([a,...nodes,b],{grid,radius:minRadius,entry,exit,posture,quality,
  startDirection:dir(entry.at(-2),a.point),endDirection:dir(b.point,exit[1])});
 if(!joined)return null;
 const controls=[...(forward.length?[endpoint(start,'from'),...forward.slice(0,-1)]:[]),...joined,
  ...(backward.length?[...backward.slice(1),endpoint(end,'to')]:[])];
 // An escape that continues straight through a longer lead is not a bend.
 for(let i=controls.length-2;i>0;i--){
  const c=controls[i];
  if(!c.generated)continue;
  const a=controls[i-1].point,b=c.point,d=controls[i+1].point;
  if(Math.abs((b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0]))<EPS&&
   (b[0]-a[0])*(d[0]-b[0])+(b[1]-a[1])*(d[1]-b[1])>0)controls.splice(i,1);
 }
 // Only erase an accidental crossing if no deliberate point is lost.
 const clean=eraseRouteLoops(controls,{preserveStart:true,preserveEnd:true,
  canCut:(kept,i)=>!kept.slice(i+1).some(c=>c.sourceIndex!==null||c.endpoint)});
 return clean.entries.map(c=>c.join?elbow(c.point):c);
}
