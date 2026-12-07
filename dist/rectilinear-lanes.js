const EPS=1e-6,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const axis=(a,b)=>Math.abs(a[1]-b[1])<EPS?'x':Math.abs(a[0]-b[0])<EPS?'y':null;
export function bundleLaneSign(span,point,referenceRoutes){
 const n=span.axis==='x'?0:1,reference=span.laneReference||span.members[0]?.wireId;
 for(const route of referenceRoutes){
  if(route.wireId!==reference||route.side!==span.side)continue;
  for(let i=1;i<route.points.length;i++){
   const a=route.points[i-1],b=route.points[i];
   if(axis(a,b)===span.axis&&Math.abs(b[1-n]-span.coordinate)<.05&&
    point[n]>=Math.min(a[n],b[n])-EPS&&point[n]<=Math.max(a[n],b[n])+EPS)return (n===0?1:-1)*Math.sign(b[n]-a[n]);
  }
 }
 return 1;
}
// Offset complete shared control segments. Miter intersections keep corners
// square; rounding is applied once, after these display-only lane controls.
export function rectilinearLanes(wireId,input,bundles,{side='front',referenceRoutes=[]}={}){
 const segments=[];
 for(let i=1;i<input.length;i++){
  const a=input[i-1],b=input[i],ax=axis(a,b);if(!ax||near(a,b)){segments.push({a:[...a],b:[...b],axis:ax});continue;}
  const n=ax==='x'?0:1,coordinate=a[1-n],sign=Math.sign(b[n]-a[n]),low=Math.min(a[n],b[n]),high=Math.max(a[n],b[n]),candidates=bundles.flatMap(bundle=>bundle.sections||[bundle]).filter(s=>s.side===side&&s.axis===ax&&Math.abs(s.coordinate-coordinate)<.05&&s.members.some(m=>m.wireId===wireId)&&s.start<high-EPS&&s.end>low+EPS),cuts=[...new Set([a[n],b[n],...candidates.flatMap(s=>[s.start,s.end]).filter(t=>t>low+EPS&&t<high-EPS)])].sort((x,y)=>sign*(x-y));
  for(let j=1;j<cuts.length;j++){const middle=(cuts[j-1]+cuts[j])/2,span=candidates.find(s=>s.start<middle&&s.end>middle),member=span?.members.find(m=>m.wireId===wireId);let offset=member?.offset||0;
   if(span)offset*=bundleLaneSign(span,ax==='x'?[middle,coordinate]:[coordinate,middle],referenceRoutes);
   const point=t=>ax==='x'?[t,coordinate+offset]:[coordinate+offset,t];segments.push({a:point(cuts[j-1]),b:point(cuts[j]),axis:ax});
  }
 }
 const out=[],add=p=>{if(!out.length||!near(out.at(-1),p))out.push([...p]);};if(!segments.length)return input.map(p=>[...p]);add(input[0]);
 for(let i=0;i<segments.length;i++){const s=segments[i],prior=segments[i-1];if(prior&&prior.axis&&s.axis&&prior.axis!==s.axis){const corner=prior.axis==='x'?[s.a[0],prior.b[1]]:[prior.b[0],s.a[1]];if(out.length&&near(out.at(-1),prior.b))out.pop();add(corner);}else add(s.a);add(s.b);}
 add(input.at(-1));return out;
}

// Align a moved run with a nearby overlapping run, including off-grid runs.
export function snapBundleCoordinate(target,grid,run,routes){
 const axisIndex=run.axis==='x'?0:1,normal=1-axisIndex;
 const low=Math.min(run.from[axisIndex],run.to[axisIndex]),high=Math.max(run.from[axisIndex],run.to[axisIndex]);
 let best=Math.round(target/grid)*grid,distance=grid/2;
 for(const route of routes){
  if(route.wireId===run.id||route.side!==run.side)continue;
  for(let i=2;i<route.points.length-1;i++){
   const a=route.points[i-1],b=route.points[i];
   if(axis(a,b)!==run.axis||Math.min(high,Math.max(a[axisIndex],b[axisIndex]))-Math.max(low,Math.min(a[axisIndex],b[axisIndex]))<=EPS)continue;
   const gap=Math.abs(a[normal]-target);
   if(gap<=distance){best=a[normal];distance=gap;}
  }
 }
 return best;
}
