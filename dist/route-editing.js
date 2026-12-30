import {eraseRouteLoops} from './route-loops.js?v=1';

const EPS=1e-6;
const finiteXY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function resolveNode(node,boards){if(!node||!Number.isFinite(node.x)||!Number.isFinite(node.y)||!['waypoint','via'].includes(node.type))throw Error('Route points must be finite waypoints or board pass-throughs.');if(node.type!=='via')return[node.x,node.y];const board=boards.find(b=>b.id===node.board);if(!board||!Number.isFinite(board.x)||!Number.isFinite(board.y))throw Error(`Route pass-through board "${node.board}" does not exist.`);return[board.x+node.x,board.y+node.y];}
function ownershipBoundary(nodes,index){const node=nodes[index];for(const neighbor of[nodes[index-1],nodes[index+1]]){if(!neighbor||neighbor.type==='via'&&node.board===undefined)continue;if((node.board!==undefined||neighbor.board!==undefined)&&node.board!==neighbor.board)return true;}return false;}
/** Remove redundant ordinary route nodes without changing breaks, vias or reversals. */
export function simplifyRoutePoints(wire,fromXY,toXY,boards=[]){
 if(!finiteXY(fromXY)||!finiteXY(toXY))throw Error('Route simplification needs finite source and destination XY coordinates.');
 const nodes=wire.points||[];if(!Array.isArray(nodes))throw Error('Route points must be an array.');
 const coordinates=nodes.map(n=>resolveNode(n,boards)),breaks=wire.breaks||[];if(!Array.isArray(breaks)||breaks.some(i=>!Number.isInteger(i)||i<0||i>nodes.length))throw Error('Route breaks must refer to valid route segments.');
 const remaining=[...nodes],positions=[...coordinates];let remapped=[...breaks],removed=0,index=0;
 while(index<remaining.length){
  const node=remaining[index];if(node.explicit||node.type==='via'||node.bundlePoint||node.leadMerge||node.locked||node.generated||remapped.includes(index)||remapped.includes(index+1)||ownershipBoundary(remaining,index)){index++;continue;}
  const a=index?positions[index-1]:fromXY,b=positions[index],c=index+1<positions.length?positions[index+1]:toXY,u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],first=Math.hypot(...u),second=Math.hypot(...v),duplicate=first<=EPS||second<=EPS,collinear=Math.abs(u[0]*v[1]-u[1]*v[0])<=EPS*Math.max(1,first+second),forward=u[0]*v[0]+u[1]*v[1]>0;
  if(!duplicate&&!(collinear&&forward)){index++;continue;}
  remaining.splice(index,1);positions.splice(index,1);remapped=remapped.map(edge=>edge>index?edge-1:edge);removed++;index=Math.max(0,index-1);
 }
 if(removed){wire.points=remaining;if(wire.breaks!==undefined||remapped.length)wire.breaks=remapped;delete wire.routing;delete wire.routeFailed;delete wire.routeDiagnostic;}
 return{removed,wire};
}

// Keep pass-throughs, length breaks, and board ownership boundaries as anchors.
export function collapseRouteLoops(wire,from,to,boards=[]){
 const nodes=wire.points||[],broken=new Set(wire.breaks||[]);
 const entries=[{point:from},...nodes.map(node=>({point:resolveNode(node,boards),node})),{point:to}];
 const result=[],breaks=[];
 let start=0,cuts=0;
 const appendRun=(end)=>{
  const run=entries.slice(start,end+1);
  const erased=eraseRouteLoops(run,{
   preserveStart:true,preserveEnd:true,
   canCut:(kept,at,next)=>!kept.slice(at+1).some(e=>e.node?.bundlePoint)&&new Set([...kept.slice(at),next].filter(e=>e.node).map(e=>e.node.board??null)).size<=1
  });
  cuts+=erased.cuts;
  const clean=erased.entries.map(e=>e.join?{point:e.point,node:{type:'waypoint',x:e.point[0],y:e.point[1],
   ...(e.join[0].node?.board&&e.join[0].node.board===e.join[1].node?.board?{board:e.join[0].node.board}:{})}}:e);
  if(result.at(-1)===clean[0])clean.shift();
  result.push(...clean);
 };
 for(let i=0;i+1<entries.length;i++){
  if(broken.has(i)){appendRun(i);breaks.push(result.length-1);start=i+1;}
  else if(entries[i+1].node?.type==='via'){appendRun(i+1);start=i+1;}
 }
 appendRun(entries.length-1);
 if(cuts){
  delete wire.routing;delete wire.routeFailed;delete wire.routeDiagnostic;
  wire.points=result.slice(1,-1).map(e=>e.node);
  wire.breaks=breaks;
 }
 return cuts;
}

// Only the point the user picked is saved. The segment index refers to
// its second rendered control, including generated connector escapes.
export function insertIntent(wire,run,segment,position){
 const next=run.controls.slice(segment).find(c=>c.sourceIndex!==null);
 const index=Math.min(run.endIndex-1,Math.max(run.startIndex,(next?.sourceIndex??run.endIndex)-1));
 if(wire.points.length>=1000)throw Error('This route has reached its corner limit.');
 const [x,y]=position;
 wire.points.splice(index,0,{type:'waypoint',x,y,explicit:true});
 wire.breaks=(wire.breaks||[]).map(i=>i>index?i+1:i);
 return index;
}

// A point deliberately dropped on its own run shortens that run. Never
// remove a pass-through, connector station or a schematic break.
export function collapseIntent(wire,index,run,controlIndex){
 const node=wire.points[index];
 if(!node?.explicit||!run)return 0;
 const points=run.controls,position=[node.x,node.y];
 let best=null;
 for(let i=1;i<points.length;i++){
  if(i===controlIndex||i===controlIndex+1)continue;
  const a=points[i-1].point,b=points[i].point;
  const vertical=Math.abs(a[0]-b[0])<EPS,k=vertical?1:0;
  if(!vertical&&Math.abs(a[1]-b[1])>=EPS)continue;
  if(Math.abs(position[1-k]-a[1-k])>=EPS||position[k]<Math.min(a[k],b[k])-EPS||position[k]>Math.max(a[k],b[k])+EPS)continue;
  const before=i<controlIndex;
  const boundary=before?points.slice(0,i).reverse().find(c=>c.sourceIndex!==null):points.slice(i).find(c=>c.sourceIndex!==null);
  if(!boundary)continue;
  const neighbor=boundary.sourceIndex-1;
  const start=before?neighbor+1:index+1,end=before?index:neighbor;
  if(end<=start||wire.points.slice(start,end).some(p=>p.type==='via'||p.bundlePoint||p.leadMerge||p.locked||p.board!==node.board))continue;
  if((wire.breaks||[]).some(b=>b>=start&&b<=end))continue;
  if(!best||end-start>best.end-best.start)best={start,end};
 }
 if(!best)return 0;
 const count=best.end-best.start;
 wire.points.splice(best.start,count);
 wire.breaks=(wire.breaks||[]).map(b=>b>best.end?b-count:b);
 return count;
}

// Turn the visible controls of one continuous run into editable waypoints.
export function materializeRouteRun(wire,run,controlIndex){
 const {startIndex,endIndex,controls}=run;
 const oldCount=endIndex-startIndex-1;
 const implicit=wire.routing==='orthogonal'||wire.points.some(p=>p.implicit);
 const interior=controls.slice(1,-1).map(control=>{
  const source=control.sourceIndex===null?null:wire.points[control.sourceIndex-1];
  const point={...source,type:'waypoint',x:control.point[0],y:control.point[1]};
  if(implicit&&!point.explicit)point.implicit=true;
  return point;
 });
 const slot=controlIndex-1;
 if(slot<0||slot>=interior.length)throw Error('Choose a corner inside the route run.');
 if(wire.points.length-oldCount+interior.length>1000)throw Error('This route has reached its corner limit.');
 wire.points=[...wire.points.slice(0,startIndex),...interior,...wire.points.slice(startIndex+oldCount)];
 const delta=interior.length-oldCount;
 wire.breaks=(wire.breaks||[]).map(i=>i>=endIndex?i+delta:i);
 return startIndex+slot;
}

// A moved connector carries its normal exit sideways; forward motion only
// carries the first transverse leg once the remaining lead reaches its radius.
export function moveRouteWithParts(input,{delta,selected=[],fromDirection,toDirection,minLead=0}){
 const points=input.map(p=>[...p]),moved=new Set(selected);
 for(const i of moved)points[i]=points[i].map((n,axis)=>n+delta[axis]);
 const follow=(direction,step)=>{
  if(!direction||!direction.some(n=>Math.abs(n)<EPS))return;
  const along=Math.abs(direction[0])>.99?0:1,across=1-along,sign=Math.sign(direction[along]);
  if(!sign)return;
  const endpoint=step===1?0:points.length-1,port=input[endpoint];
  let bend=endpoint+step;
  while(bend+step!==endpoint&&bend+step>=0&&bend+step<input.length&&
   Math.abs(input[bend+step][across]-port[across])<EPS)bend+=step;
  if(bend<=0||bend>=points.length-1)return;
  const cross=port[across]+delta[across],limit=port[along]+delta[along]+sign*minLead;
  const was=points[bend][along],axialPush=sign*Math.max(0,sign*(limit-was));
  for(let i=endpoint+step;i!==bend+step;i+=step)points[i][across]=cross;
  if(Math.abs(axialPush)<EPS)return;
  for(let i=bend;i>0&&i<points.length-1&&Math.abs(input[i][along]-input[bend][along])<EPS;i+=step)
   points[i][along]=was+axialPush;
 };
 follow(fromDirection,1);follow(toDirection,-1);
 return points;
}
