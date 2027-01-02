import {batteryFeed} from './battery-feeds.js?v=3';
import {eraseRouteLoops,routeIntersection} from './route-loops.js?v=1';
import {buildCornerRoute,directConnectorCorner,directConnectorStraight,endpointEscape} from './corner-routing.js?v=62';
import {rawDefinition} from './custom-parts.js?v=12';
import {bankDefinition} from './harness.js?v=49';
import {harnessWirePieces} from './harness-routing.js?v=64';
import {bounds,contains,rectangle,transform} from './geometry.js?v=64';
import {resolveNode,routePlan,roundedRoute,wireSpec} from './routing.js?v=64';
const EPS=1e-7;
const equal=(a,b)=>Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])<EPS;
const norm=d=>{const l=Math.hypot(...(d||[0,0]));return l>EPS?d.map(n=>Math.abs(n/l)<EPS?0:n/l):[0,0];};
const add=(p,d,n)=>[p[0]+d[0]*n,p[1]+d[1]*n];
const dist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
export function nearestEdgeDirection(port,definition){
 if(port.fixedExit)return norm([port.dx||0,port.dy||0]);
 const edges=[{d:[-1,0],n:Math.abs(port.x)},{d:[1,0],n:Math.abs(definition.w-port.x)},{d:[0,-1],n:Math.abs(port.y)},{d:[0,1],n:Math.abs(definition.h-port.y)}];
 const closest=Math.min(...edges.map(e=>e.n)),prior=norm([port.dx||0,port.dy||0]);
 return[...(edges.find(e=>Math.abs(e.n-closest)<EPS&&dot(e.d,prior)>1-EPS)||edges.find(e=>Math.abs(e.n-closest)<EPS)).d];
}
export function portExitDirections(port,definition,angle,position,toward){
 const preferred=nearestEdgeDirection(port,definition);
 if(!port.cornerExit)return [preferred];
 const horizontal=[port.x<definition.w/2?-1:1,0],vertical=[0,port.y<definition.h/2?-1:1];
 const exits=preferred[0]?[horizontal,vertical]:[vertical,horizontal];
 if(toward){
  const delta=toward.map((n,i)=>n-position[i]);
  const score=local=>dot(transform(local,0,0,angle),delta);
  if(score(exits[1])>score(exits[0])+EPS)exits.reverse();
 }
 return exits;
}
function box(o,padding){
 const b=Array.isArray(o)?bounds(o):o.outline?bounds(o.outline):o;
 if(![b.minX,b.minY,b.maxX,b.maxY].every(Number.isFinite))throw Error('Routing obstacles need finite bounds.');
 return{minX:b.minX-padding,minY:b.minY-padding,maxX:b.maxX+padding,maxY:b.maxY+padding,id:o.id};
}
const inside=(p,b)=>p[0]>b.minX+EPS&&p[0]<b.maxX-EPS&&p[1]>b.minY+EPS&&p[1]<b.maxY-EPS;
function collides(a,b,obstacles,ignore=[]){
 return obstacles.some(o=>{
  if(ignore.includes(o.id))return false;
  if(inside(a,o)||inside(b,o))return true;
  if(Math.abs(a[0]-b[0])<EPS)return a[0]>o.minX+EPS&&a[0]<o.maxX-EPS&&Math.max(a[1],b[1])>o.minY+EPS&&Math.min(a[1],b[1])<o.maxY-EPS;
  if(Math.abs(a[1]-b[1])<EPS)return a[1]>o.minY+EPS&&a[1]<o.maxY-EPS&&Math.max(a[0],b[0])>o.minX+EPS&&Math.min(a[0],b[0])<o.maxX-EPS;
  // Only a rotated component's exact-normal escape may be diagonal.
  const n=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]).some(p=>inside(p,o));
 });
}
function compact(points,protectedPoints=[]){
 const out=[];for(const p of points){if(out.length&&equal(p,out.at(-1)))continue;while(out.length>1){const a=out.at(-2),b=out.at(-1);if(protectedPoints.some(p=>equal(p,b)))break;const u=[b[0]-a[0],b[1]-a[1]],v=[p[0]-b[0],p[1]-b[1]];if(Math.abs(u[0]*v[1]-u[1]*v[0])<EPS&&dot(u,v)>0)out.pop();else break;}out.push([...p]);}return out;
}
class Heap{
 constructor(){this.a=[];this.order=0;}
 push(value,priority){const item={value,priority,order:this.order++},a=this.a;let i=a.length;a.push(item);while(i){const p=(i-1)>>1;if(this.compare(a[p],item)<=0)break;a[i]=a[p];i=p;}a[i]=item;}
 compare(a,b){return a.priority-b.priority||a.order-b.order;}
 pop(){const a=this.a;if(!a.length)return null;const first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&this.compare(a[c+1],a[c])<0)c++;if(this.compare(last,a[c])<=0)break;a[i]=a[c];i=c;}a[i]=last;}return first.value;}
 get size(){return this.a.length;}
}
function routeLeg(start,end,obstacles,options={}){
 if(equal(start,end))return[start,end];
 const corridors=options.corridors||[],margin=Math.max(20,options.margin||40),all=[start,end];
 const xs=[start[0],end[0]],ys=[start[1],end[1]],radius=options.minRadius||0;
 if(radius)for(const p of[start,end])for(const delta of[-2*radius,2*radius]){xs.push(p[0]+delta);ys.push(p[1]+delta);}
 for(const o of obstacles){xs.push(o.minX,o.maxX);ys.push(o.minY,o.maxY);all.push([o.minX,o.minY],[o.maxX,o.maxY]);}
 for(const c of corridors){if(Array.isArray(c)&&c.length>=2){xs.push(c[0][0],c.at(-1)[0]);ys.push(c[0][1],c.at(-1)[1]);}}
 const outer=bounds(all);xs.push(outer.minX-margin,outer.maxX+margin);ys.push(outer.minY-margin,outer.maxY+margin);
 const unique=a=>[...new Set(a.flatMap(n=>options.grid?[Math.floor((n+EPS)/options.grid)*options.grid,Math.ceil((n-EPS)/options.grid)*options.grid]:[n]).concat(start,end).map(n=>+n.toFixed(6)))].sort((a,b)=>a-b),X=unique(xs),Y=unique(ys),W=X.length;
 if(X.length*Y.length>50000)throw Error('Routing grid is too large. Route a smaller selection.');
 const sx=X.indexOf(+start[0].toFixed(6)),sy=Y.indexOf(+start[1].toFixed(6)),ex=X.indexOf(+end[0].toFixed(6)),ey=Y.indexOf(+end[1].toFixed(6)),startNode=sy*W+sx,endNode=ey*W+ex;
 const valid=new Map(),point=id=>[X[id%W],Y[Math.floor(id/W)]],isValid=id=>{if(valid.has(id))return valid.get(id);const p=point(id),v=!obstacles.some(o=>inside(p,o))&&(!options.allowedPoint||options.allowedPoint(p));valid.set(id,v);return v;};
 if(!isValid(startNode)||!isValid(endNode))return null;
 const heading=v=>Math.abs(v[0])>EPS?(v[0]>0?1:2):Math.abs(v[1])>EPS?(v[1]>0?3:4):0;
 const axis=h=>h<3?1:2,opposite=(a,b)=>a&&b&&axis(a)===axis(b)&&a!==b;
 const stateKey=(node,h,run,turned)=>`${node}:${h}:${radius?Math.min(radius*2,run).toFixed(6):0}:${radius&&turned?1:0}`;
 const initialHeading=options.startDirection?heading(options.startDirection):0,initialRun=radius?options.fromTravel||0:0;
 const q=new Heap(),cost=new Map(),parent=new Map(),locations=new Map(),startKey=stateKey(startNode,initialHeading,initialRun,false);cost.set(startKey,0);locations.set(startKey,point(startNode));q.push({key:startKey,g:0,node:startNode,h:initialHeading,run:initialRun,turned:false},dist(start,end)*.55);
 const corridorFactor=(a,b)=>corridors.some(c=>{const p=c[0],r=c.at(-1);return Math.abs(a[0]-b[0])<EPS&&Math.abs(p[0]-r[0])<EPS&&Math.abs(a[0]-p[0])<EPS&&Math.min(a[1],b[1])>=Math.min(p[1],r[1])-EPS&&Math.max(a[1],b[1])<=Math.max(p[1],r[1])+EPS||Math.abs(a[1]-b[1])<EPS&&Math.abs(p[1]-r[1])<EPS&&Math.abs(a[1]-p[1])<EPS&&Math.min(a[0],b[0])>=Math.min(p[0],r[0])-EPS&&Math.max(a[0],b[0])<=Math.max(p[0],r[0])+EPS;})?.65:1;
 while(q.size){
  const current=q.pop(),key=current.key;if(current.g!==cost.get(key))continue;const node=current.node,a=point(node);
  if(node===endNode){
   const finalHeading=options.endDirection?heading(options.endDirection.map(n=>-n)):0,hasFinalTurn=finalHeading&&current.h&&axis(finalHeading)!==axis(current.h);
   if(hasFinalTurn&&radius&&(current.run+EPS<(current.turned?2*radius:radius)||(options.toTravel||0)+EPS<radius))continue;
   if(opposite(current.h,finalHeading))continue;
   const result=[];let k=key;while(k!==undefined){result.push(locations.get(k));k=parent.get(k);}return compact(result.reverse());
  }
  const x=node%W,y=Math.floor(node/W),neighbors=[];if(x>0)neighbors.push(node-1);if(x<W-1)neighbors.push(node+1);if(y>0)neighbors.push(node-W);if(y<Y.length-1)neighbors.push(node+W);
  for(const next of neighbors){
   const b=point(next),v=[b[0]-a[0],b[1]-a[1]],nextHeading=heading(v),nextAxis=axis(nextHeading),isTurn=current.h&&nextAxis!==axis(current.h);
   if(opposite(current.h,nextHeading))continue;
   if(isTurn&&radius&&current.run+EPS<(current.turned?2*radius:radius))continue;
   if(node===startNode&&options.startDirection&&dot(v,options.startDirection)<-EPS)continue;
   if(next===endNode&&options.endDirection&&dot(v,options.endDirection)>EPS)continue;
   if(!isValid(next)||collides(a,b,obstacles))continue;
   if(options.allowedPoint){const n=Math.max(1,Math.ceil(dist(a,b)/4));let legal=true;for(let i=1;i<n;i++)if(!options.allowedPoint([a[0]+v[0]*i/n,a[1]+v[1]*i/n])){legal=false;break;}if(!legal)continue;}
   let overlapCost=0;for(const o of options.occupied||[]){const p=o.a,r=o.b,parallel=nextAxis===1?Math.abs(p[1]-r[1])<EPS:Math.abs(p[0]-r[0])<EPS;if(!parallel)continue;const normal=nextAxis===1?Math.abs(a[1]-p[1]):Math.abs(a[0]-p[0]),required=(options.halfWidth||0)+o.halfWidth+1;if(normal>=required-EPS)continue;const k=nextAxis===1?0:1,span=Math.max(0,Math.min(Math.max(a[k],b[k]),Math.max(p[k],r[k]))-Math.max(Math.min(a[k],b[k]),Math.min(p[k],r[k])));overlapCost+=span*3;}
   const run=isTurn?dist(a,b):Math.min(radius*2,current.run+dist(a,b)),turned=current.turned||!!isTurn,nextKey=stateKey(next,nextHeading,run,turned),g=current.g+dist(a,b)*corridorFactor(a,b)+overlapCost+(isTurn?(options.bendPenalty??12):0);
   if(g+EPS<(cost.get(nextKey)??Infinity)){cost.set(nextKey,g);parent.set(nextKey,key);locations.set(nextKey,b);q.push({key:nextKey,g,node:next,h:nextHeading,run,turned},g+dist(b,end)*.55);}
  }
 }
 return null;
}
export function orthogonalRoute(input,options={}){
 if(!Array.isArray(input)||input.length<2||input.length>1002||input.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v))))throw Error('Orthogonal routing needs 2–1,002 finite XY points.');
 const points=input.map(p=>[...p]),warnings=[],padding=Number(options.clearance??0);if(!Number.isFinite(padding)||padding<0)throw Error('Routing clearance must be non-negative.');
 const obstacles=(options.obstacles||[]).map(o=>box(o,padding)),from=norm(options.fromDirection),to=norm(options.toDirection),lead=Math.max(.1,options.lead??20),fromLead=Math.max(.1,options.fromLead??lead),toLead=Math.max(.1,options.toLead??lead),hasFrom=Math.hypot(...from)>EPS,hasTo=Math.hypot(...to)>EPS;
 const start=points[0],end=points.at(-1),escape=hasFrom?add(start,from,fromLead):start,entry=hasTo?add(end,to,toLead):end;
 if(hasFrom&&from[0]&&from[1]||hasTo&&to[0]&&to[1])warnings.push('Rotated connector exits retain an exact-normal escape; the remaining route uses global X/Y directions.');
 let blocked=false;
 if(hasFrom&&collides(start,escape,obstacles,options.fromIgnore||[])){blocked=true;warnings.push('Source connector escape is obstructed.');}
 if(hasTo&&collides(entry,end,obstacles,options.toIgnore||[])){blocked=true;warnings.push('Destination connector escape is obstructed.');}
 const targets=[escape,...points.slice(1,-1),entry],out=[start];if(hasFrom)out.push(escape);
 for(let i=0;i<targets.length-1;i++){
  const a=targets[i],b=targets[i+1],leg=routeLeg(a,b,obstacles,{...options,startDirection:i===0&&hasFrom?from:null,endDirection:i===targets.length-2&&hasTo?to:null,fromTravel:i===0?fromLead:0,toTravel:i===targets.length-2?toLead:0});
  if(leg)out.push(...leg.slice(1));else{blocked=true;warnings.push(`No clear orthogonal path for span ${i+1}.`);out.push([b[0],a[1]],b);}
 }
 if(hasTo)out.push(end);
 return{points:compact(out,points.slice(1,-1)),blocked,warnings:[...new Set(warnings)]};
}
function placedDefinition(part,library){
 const d=part.type==='connector-bank'?bankDefinition(part):rawDefinition(part,library);if(!d)throw Error(`Unknown part type ${part.type}.`);const w=part.w??d.w,h=part.h??d.h,back=part.side==='back',fx=x=>back?w-x*w/d.w:x*w/d.w;
 return{...d,w,h,outline:(d.outline||rectangle(d.w,d.h)).map(([x,y])=>[fx(x),y*h/d.h]),ports:d.ports.map(p=>({...p,x:fx(p.x),y:p.y*h/d.h,dx:back?-(p.dx||0):p.dx||0,dy:p.dy||0}))};
}
export function endpoint(project,library,end,toward){
 const part=project.parts.find(p=>p.id===end.part),board=part&&project.boards.find(b=>b.id===part.board);if(!part||!board)throw Error('Connection refers to a missing component or board.');
 const d=placedDefinition(part,library),port=d.ports.find(p=>p.id===end.port);if(!port)throw Error(`${part.name}: connector ${end.port} does not exist.`);
 const position=transform([port.x,port.y],board.x+part.x,board.y+part.y,part.angle);
 return{part,board,d,port,position,...endpointExits({part,d,port,position},toward)[0]};
}

function endpointExits({part,d,port,position},toward){
 return portExitDirections(port,d,part.angle,position,toward).map(([dx,dy])=>({
  direction:transform([dx,dy],0,0,part.angle),
  edgeDistance:dx===-1?port.x:dx===1?d.w-port.x:dy===-1?port.y:d.h-port.y
 }));
}
function autorouteHarnesses(input,library,options){
 const expanded=structuredClone(input),mapping=new Map(),wanted=options.wireIds?new Set(options.wireIds):null,selected=[];
 expanded.wires=input.wires.flatMap(w=>{const pieces=w.harness?harnessWirePieces(input,w):[structuredClone(w)];for(let i=0;i<pieces.length;i++){mapping.set(pieces[i].id,{id:w.id,section:w.harness?(i?'to':'from'):null});if(!wanted||wanted.has(w.id))selected.push(pieces[i].id);}return pieces;});
 const routed=autorouteProject(expanded,library,{...options,wireIds:selected,_breakoutsExpanded:true}),project=structuredClone(input),byId=new Map(routed.project.wires.map(w=>[w.id,w])),success=new Set(routed.report.routed),failures=new Map(routed.report.failed.map(f=>[f.id,f.reason])),report={routed:[],failed:[],assigned:[],warnings:routed.report.warnings.map(v=>({...v,id:mapping.get(v.id)?.id||v.id,section:mapping.get(v.id)?.section}))};
 project.wires=project.wires.map(w=>{if(wanted&&!wanted.has(w.id))return w;if(!w.harness)return byId.get(w.id)||w;const pieces=harnessWirePieces(input,w),failed=[];for(let i=0;i<pieces.length;i++){const section=i?'to':'from',piece=byId.get(pieces[i].id);if(success.has(pieces[i].id)){w.harness[section+'Points']=piece.points;w.harness[section+'Breaks']=piece.breaks;w.harness[section+'Routing']=piece.routing;}else failed.push(`${section} breakout: ${failures.get(pieces[i].id)||'Route was not completed.'}`);}if(failed.length){w.routeFailed=true;w.routeDiagnostic=failed.join(' ');}else{delete w.routeFailed;delete w.routeDiagnostic;}return w;});
 for(const w of input.wires){if(wanted&&!wanted.has(w.id))continue;const ids=[...mapping].filter(([,m])=>m.id===w.id).map(([id])=>id),failed=ids.filter(id=>!success.has(id));if(failed.length)report.failed.push({id:w.id,reason:failed.map(id=>`${mapping.get(id).section?mapping.get(id).section+' breakout: ':''}${failures.get(id)||'Route was not completed.'}`).join(' ')});else report.routed.push(w.id);}
 return{project,report};
}
function gridEscape(end,target,grid,radius,padding,signOverride,extra=0,relaxed=false){
 const out=endpointEscape(end.position,end.direction,grid,{lead:Math.max(Math.max(end.edgeDistance,0)+padding,radius+5,radius+(end.clearance||0))+extra,minRadius:radius}),points=out.points.map(p=>[...p]);
 if(points.length===2&&!points[1].every(n=>Math.abs(n/grid-Math.round(n/grid))<1e-6))points.push([...points[1]]);
 if(points.length>2){const escape=points[1],axis=Math.abs(escape[0]/grid-Math.round(escape[0]/grid))<1e-6?1:0,sign=signOverride||Math.sign(target.position[axis]-escape[axis])||1,join=[...escape],distance=relaxed?grid:Math.max(2*radius+.01,grid);join[axis]=sign>0?Math.ceil((escape[axis]+distance)/grid)*grid:Math.floor((escape[axis]-distance)/grid)*grid;points[2]=join;}
 const previous=points.at(-2),join=points.at(-1),direction=norm([join[0]-previous[0],join[1]-previous[1]]);return{points,join,direction,travel:Math.hypot(join[0]-previous[0],join[1]-previous[1]),warnings:out.warnings};
}
function routedGridCandidate(a,b,obstacles,settings){
 const {grid,minRadius:radius,clearance:padding,relaxed}=settings;
 const blockers=new Set();
 let last='No clear grid path between connector escapes.';
 const expanded=obstacles.map(o=>box(o,padding));
 const offsets=[[0,0],[1,0],[0,1],[1,1],[2,0],[0,2],[2,1],[1,2],[2,2]];
 for(const [fromStep,toStep] of offsets)
 for(const signs of[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]){
  const from=gridEscape(a,b,grid,radius,padding,signs[0],fromStep*grid,relaxed),to=gridEscape(b,a,grid,radius,padding,signs[1],toStep*grid,relaxed);
  let blocked=false;
  for(const [escape,own] of[[from,a.part.id],[to,b.part.id]])for(let i=1;i<escape.points.length;i++){const hit=expanded.find(o=>collides(escape.points[i-1],escape.points[i],[o],i===1?[own]:[]));if(hit){blockers.add(hit.id);blocked=true;break;}}
  if(blocked){last='Connector normal/grid escape is obstructed.';continue;}
  const core=routeLeg(from.join,to.join,expanded,{...settings,minRadius:relaxed?0:radius,startDirection:from.direction,endDirection:to.direction,fromTravel:from.travel,toTravel:to.travel});if(!core)continue;
  const points=compact([...from.points,...core.slice(1),...to.points.slice(0,-1).reverse()],[from.points[1],to.points[1]]);
  const rounded=roundedRoute(points,radius);if(rounded.violations.length){last='Insufficient room for minimum-radius connector/grid adapters.';continue;}
  const warnings=[...new Set([...from.warnings,...to.warnings])];
  if(settings.accept&&!settings.accept(points,warnings))continue;
  return{points,blocked:false,warnings};
 }
 return{points:[],blocked:true,warnings:[last+(blockers.size?' Blocking footprints: '+[...blockers].join(', ')+'.':'')]};
}
export function routingObstacles(project,library,side){
 const parts=project.parts.filter(p=>(p.side||'front')===side).map(p=>{
  const board=project.boards.find(v=>v.id===p.board),d=placedDefinition(p,library);
  const outline=d.outline.map(q=>transform(q,board.x+p.x,board.y+p.y,p.angle));
  return{...bounds(outline),id:p.id,name:p.name};
 });
 const holes=project.boards.flatMap(board=>(board.holes||[]).map(hole=>({
  ...bounds(hole.map(p=>[p[0]+board.x,p[1]+board.y])),id:board.id+'-hole',name:'a board cutout'
 })));
 return [...parts,...holes];
}

export function handRouteConflict(project,library,wire,grid){
 const anchor=n=>n&&resolveNode(n,project.boards);
 const start=endpoint(project,library,wire.from),end=endpoint(project,library,wire.to);
 const a={...start,...endpointExits(start,anchor(wire.points[0])||end.position)[0]};
 const b={...end,...endpointExits(end,anchor(wire.points.at(-1))||start.position)[0]};
 const side=a.part.side||'front',endSide=b.part.side||'front';
 const plan=routePlan(wire,a.position,b.position,project.boards,side,endSide,{fromDirection:a.direction,toDirection:b.direction,grid});
 if(plan.sideMismatch)return 'Add a pass-through before routing to the other board face.';
 const {od,count,gap}=plan.spec,padding=(od*count+gap*(count-1))/2;
 for(const run of plan.runs){
  const points=run.samples;
  for(const part of routingObstacles(project,library,run.side)){
   const obstacle=box(part,padding);
   let start=0,end=points.length-1;
   if(run.startIndex===0&&part.id===a.part.id)while(start<end&&inside(points[start],obstacle))start++;
   if(run.endIndex===wire.points.length+1&&part.id===b.part.id)while(end>start&&inside(points[end],obstacle))end--;
   for(let i=start;i<end;i++)if(collides(points[i],points[i+1],[obstacle]))return `Route around ${part.name} before finishing this wire.`;
  }
 }
 return null;
}

// Try the clear routes with the fewest bends before building the routing graph.
function simpleRoutes(a,b,obstacles,grid,radius,padding,peers){
 const {position:from,direction:f}=a,{position:to,direction:t}=b;
 if(directConnectorStraight(from,to,f,t))return[[from,to]];
 const corner=directConnectorCorner(from,to,f,t,radius);
 if(corner&&[a,b].every(e=>Math.hypot(e.position[0]-corner[0],e.position[1]-corner[1])>=radius+(e.clearance||0)-EPS))return[[from,corner,to]];
 const axis=Math.abs(f[1])<EPS?0:Math.abs(f[0])<EPS?1:-1;
 if(axis<0||Math.abs(t[axis])<1-EPS||Math.abs(from[1-axis]-to[1-axis])<EPS)return[];
 let low=-Infinity,high=Infinity;
 for(const endpoint of [a,b]){
  const sign=Math.sign(endpoint.direction[axis]);
  const limit=endpoint.position[axis]+sign*Math.max(radius+5,endpoint.edgeDistance+padding,radius+(endpoint.clearance||0));
  if(sign>0)low=Math.max(low,limit);
  else high=Math.min(high,limit);
 }
 if(low>high+EPS){
  const mid=(from[axis]+to[axis])/2;
  if([a,b].some(e=>Math.abs(mid-e.position[axis])<radius+(e.clearance||0)-EPS))return[];
  low=high=mid;
 }
 const min=axis?'minY':'minX',max=axis?'maxY':'maxX';
 const midpoint=(from[axis]+to[axis])/2;
 const values=[low,high,midpoint,...obstacles.flatMap(o=>[o[min],o[max]])];
 for(const segment of peers)for(const p of segment)values.push(p[axis]-grid,p[axis]+grid);
 const gridLines=new Set(values.filter(Number.isFinite).flatMap(n=>[Math.floor(n/grid+EPS)*grid,Math.ceil(n/grid-EPS)*grid]));
 const candidates=[...gridLines].filter(n=>n>=low-EPS&&n<=high+EPS);
 if(!candidates.length&&Number.isFinite(low)&&Number.isFinite(high))candidates.push((low+high)/2);
 // Facing leads have equal total length anywhere between the ports.
 // Break that tie by choosing the grid line closest to their midpoint.
 const length=n=>Math.abs(n-from[axis])+Math.abs(n-to[axis]);
 candidates.sort((x,y)=>length(x)-length(y)||Math.abs(x-midpoint)-Math.abs(y-midpoint)||x-y);
 return candidates.map(n=>[from,from.map((v,i)=>i===axis?n:v),to.map((v,i)=>i===axis?n:v),to]);
}
// A manually placed run has priority over a free route. Solve its geometry
// independently so draw order, pointer history and cache order cannot affect it.
function pinnedRuns(project,library,w,side,grid,boxes){
 const occupied=[];
 for(const peer of project.wires){
  if(peer.id===w.id||peer.harness||peer.bankBreakout||peer.breaks?.length||
   !peer.points?.some(n=>n.explicit)||!peer.points.every(n=>n.explicit)||!peer.from.port||!peer.to.port)continue;
  const a=endpoint(project,library,peer.from),b=endpoint(project,library,peer.to);
  if((a.part.side||'front')!==side||(b.part.side||'front')!==side)continue;
  const path=solveImplicit(peer,a,b,{project,library,grid,side,obstacles:boxes,ignorePeers:true});
  if(!path)continue;
  for(let i=1;i<path.points.length;i++)occupied.push([path.points[i-1],path.points[i]]);
 }
 return occupied;
}

// Only the endpoint poses and deliberate points constrain the result. The
// same search is used for preview, reopening, and the Autoroute command.
export function solveImplicit(w,start,end,{project,library,side='front',grid=12.7,clearance=2,trunk=false,obstacles,cornerRadii,ignorePeers=false}={}){
 const spec=trunk?w.spec:wireSpec(w),radius=spec.centerRadius;
 const halfWidth=trunk?spec.diameter/2:(spec.od*spec.count+spec.gap*(spec.count-1))/2;
 const padding=clearance+halfWidth+radius*.3;
 const boxes=obstacles??(project&&library?routingObstacles(project,library,side):[]);
 const expanded=boxes.map(o=>box(o,padding)),physical=boxes.map(o=>box(o,clearance+halfWidth));
 const sameBoard=!trunk&&start.board&&start.board.id===end.board?.id;
 const onBoard=p=>contains([p[0]-start.board.x,p[1]-start.board.y],start.board.outline);
 const allowed=sameBoard&&!(project&&batteryFeed(project,w))&&onBoard(start.position)&&onBoard(end.position)
  ?p=>onBoard(p)&&!(start.board.holes||[]).some(h=>contains([p[0]-start.board.x,p[1]-start.board.y],h)):null;
 const pins=(w.points||[]).filter(n=>n.explicit).map(n=>[n.x,n.y]);
 const peers=project&&library&&!ignorePeers?pinnedRuns(project,library,w,side,grid,boxes):[];
 const key=JSON.stringify([peers,side,!!allowed,start.position,end.position,start.direction,end.direction,start.part.id,end.part.id,
  start.clearance,end.clearance,start.edgeDistance,end.edgeDistance,grid,clearance,radius,halfWidth,trunk,pins,w.posture,
  boxes,sameBoard?start.board:null,cornerRadii&&[...cornerRadii]]);
 if(implicitCache.has(key))return implicitCache.get(key);
 if(pins.some(p=>physical.some(o=>inside(p,o))))return null;
 const exits=(e,toward)=>e.port?endpointExits(e,toward):[e];
 let best=null;
 for(const from of exits(start,pins[0]||end.position))for(const to of exits(end,pins.at(-1)||start.position)){
  const a={...start,...from},b={...end,...to};
  const crossings=points=>{
   let count=0;
   for(let i=1;i<points.length;i++)for(const [p,q] of peers){
    const u=points[i-1],v=points[i];
    // Coincident parallel runs are intentional bundle candidates.
    if(Math.abs((v[0]-u[0])*(q[1]-p[1])-(v[1]-u[1])*(q[0]-p[0]))<EPS)continue;
    const hit=routeIntersection(u,v,p,q);
    if(hit&&!equal(hit,a.position)&&!equal(hit,b.position))count++;
   }
   return count;
  };
  const accept=(points,warnings=[])=>{
   const curve=roundedRoute(points,radius,{cornerRadii,side});
   if(curve.violations.length||eraseRouteLoops(points.map(point=>({point}))).cuts)return false;
   if(allowed&&curve.samples.some(p=>!allowed(p)))return false;
   for(const o of physical){
    let first=0,last=curve.samples.length-1;
    if(o.id===a.part.id)while(first<last&&inside(curve.samples[first],o))first++;
    if(o.id===b.part.id)while(last>first&&inside(curve.samples[last],o))last--;
    const span=curve.samples.slice(first,last+1);
    if(span.some(p=>inside(p,o))||span.slice(1).some((p,i)=>collides(span[i],p,[o])))return false;
   }
   const hits=crossings(points);
   if(!best||curve.corners.length<best.bends||curve.corners.length===best.bends&&
    (hits<best.hits||hits===best.hits&&curve.length<best.length-EPS))
    best={points,warnings,bends:curve.corners.length,length:curve.length,hits};
   return true;
  };
  const simple=pins.length?[]:simpleRoutes(a,b,expanded,grid,radius,padding,peers);
  let clear=false;
  for(const points of simple){
   if(!points.slice(1).every((p,i)=>!collides(points[i],p,expanded,
    [...(i===0?[a.part.id]:[]),...(i===points.length-2?[b.part.id]:[])])))continue;
   if(accept(points)){clear=true;if(!best.hits)break;}
  }
  if(clear)continue;
  const quality=points=>{
   const curve=roundedRoute(points,radius,{cornerRadii,side});
   const blocked=curve.samples.some(p=>physical.some(o=>o.id!==a.part.id&&o.id!==b.part.id&&inside(p,o)));
   return (curve.violations.length||blocked?1e8:0)+curve.corners.length*1000+crossings(points)*100+curve.length;
  };
  const options={intent:true,grid,minRadius:radius,quality,fromDirection:a.direction,toDirection:b.direction,
   fromClearance:a.clearance,toClearance:b.clearance,posture:w.posture};
  if(pins.length){
   for(const score of [quality,undefined]){
    const route=buildCornerRoute(a.position,b.position,pins,{...options,quality:score});
    if(pins.every(pin=>route.points.some(p=>equal(p,pin))))accept(route.points,route.warnings);
   }
   if(best)continue;
  }
  // A blocked span can take a detour without pinning the detour's bends.
  for(const relaxed of [false,true]){
   const settings={grid,clearance:padding,minRadius:radius,relaxed,bendPenalty:1000,allowedPoint:allowed};
   if(pins.length){
    const from=gridEscape(a,b,grid,radius,padding,0,0,relaxed),to=gridEscape(b,a,grid,radius,padding,0,0,relaxed);
    const targets=[from.join,...pins,to.join],points=[...from.points];
    for(let i=1;i<targets.length;i++){
     const leg=routeLeg(targets[i-1],targets[i],expanded,{...settings,minRadius:relaxed?0:radius,
      startDirection:i===1?from.direction:null,endDirection:i===targets.length-1?to.direction:null,
      fromTravel:from.travel,toTravel:to.travel});
     if(!leg)break;
     points.push(...leg.slice(1));
     if(i===targets.length-1&&accept(compact([...points,...to.points.slice(0,-1).reverse()],pins)))break;
    }
    if(best)break;
   }else{
    const result=routedGridCandidate(a,b,boxes,{...settings,accept});
    if(!result.blocked)break;
   }
  }
 }
 if(implicitCache.size>=256)implicitCache.delete(implicitCache.keys().next().value);
 implicitCache.set(key,best);
 return best;
}
const implicitCache=new Map();

export function solvedControls(result,nodes){
 const {points,warnings}=result;
 const controls=points.map((point,i)=>{
  const endpoint=i===0?'from':i===points.length-1?'to':undefined;
  const index=endpoint?-1:nodes.findIndex(n=>equal([n.x,n.y],point));
  return {point,endpoint,kind:endpoint?'endpoint':index<0?'elbow':'corner',
   sourceIndex:index<0?null:index,generated:index<0,locked:!!endpoint};
 });
 return{points,controls,controlPoints:points,sourceIndices:controls.map(c=>c.sourceIndex),warnings,invalidSegments:[]};
}

export function autorouteProject(input,library,options={}){
 if(!options._breakoutsExpanded&&input.wires.some(w=>w.harness))return autorouteHarnesses(input,library,options);
 const project=structuredClone(input),report={routed:[],failed:[],assigned:[],warnings:[]},wanted=options.wireIds?new Set(options.wireIds):null,clearance=options.clearance??2;

 for(const w of project.wires){
  if(wanted&&!wanted.has(w.id))continue;
  delete w.routeFailed;delete w.routeDiagnostic;const failRoute=reason=>{w.routeFailed=true;w.routeDiagnostic=reason;report.failed.push({id:w.id,reason});};
  try{
   if(w.points?.some(n=>n.bundlePoint)){failRoute('Preserved physical bundle points. Edit the route outside the bundled section.');continue;}
   if(w.bankBreakout){failRoute('Preserved copied board breakout; group this circuit through its copied connector bank to complete a removable trunk.');continue;}
   if(w.points?.some(n=>n.type==='via')||w.breaks?.length){failRoute('Preserved existing pass-throughs or schematic length breaks; hand-route these layer transitions.');continue;}
   const start=endpoint(project,library,w.from),end=endpoint(project,library,w.to),side=start.part.side||'front';
   if(side!==(end.part.side||'front')){failRoute('Opposite-side connectors require an explicit pass-through.');continue;}
   const result=solveImplicit(w,start,end,{...options,project,library,side,clearance,grid:options.grid??project.gridSpacing});
   const sameBoard=start.board.id===end.board.id;
   if(!result){failRoute('No clear path with the required bend radius.');continue;}
   w.points=(w.points||[]).filter(n=>n.explicit);w.breaks=[];w.routing='orthogonal';
   report.routed.push(w.id);report.warnings.push(...result.warnings.map(message=>({id:w.id,message})));
   if(!sameBoard)report.warnings.push({id:w.id,message:'Inter-board layout distance is a plan estimate; use a schematic length break if panels are not physically registered.'});
  }catch(error){failRoute(error.message);}
 }
 return{project,report};
}
