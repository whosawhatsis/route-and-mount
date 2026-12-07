const EPS=1e-6,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const axis=(a,b)=>Math.abs(a[1]-b[1])<EPS?'x':Math.abs(a[0]-b[0])<EPS?'y':null;
// Offset complete shared control segments. Miter intersections keep corners
// square; rounding is applied once, after these display-only lane controls.
export function rectilinearLanes(wireId,input,bundles,{side='front',referenceRoutes=[]}={}){
 const segments=[];
 for(let i=1;i<input.length;i++){
  const a=input[i-1],b=input[i],ax=axis(a,b);if(!ax||near(a,b)){segments.push({a:[...a],b:[...b],axis:ax});continue;}
  const n=ax==='x'?0:1,coordinate=a[1-n],sign=Math.sign(b[n]-a[n]),low=Math.min(a[n],b[n]),high=Math.max(a[n],b[n]),candidates=bundles.flatMap(bundle=>bundle.sections||[bundle]).filter(s=>s.side===side&&s.axis===ax&&Math.abs(s.coordinate-coordinate)<.05&&s.members.some(m=>m.wireId===wireId)&&s.start<high-EPS&&s.end>low+EPS),cuts=[...new Set([a[n],b[n],...candidates.flatMap(s=>[s.start,s.end]).filter(t=>t>low+EPS&&t<high-EPS)])].sort((x,y)=>sign*(x-y));
  for(let j=1;j<cuts.length;j++){const middle=(cuts[j-1]+cuts[j])/2,span=candidates.find(s=>s.start<middle&&s.end>middle),member=span?.members.find(m=>m.wireId===wireId);let offset=member?.offset||0;
   if(span){const reference=referenceRoutes.find(r=>r.wireId===span.members[0].wireId&&(r.side||'front')===side),rp=reference?.points||[];for(let k=1;k<rp.length;k++){if(axis(rp[k-1],rp[k])!==ax||Math.abs(rp[k][1-n]-coordinate)>.05||middle<Math.min(rp[k-1][n],rp[k][n])-EPS||middle>Math.max(rp[k-1][n],rp[k][n])+EPS)continue;offset*= (ax==='x'?1:-1)*Math.sign(rp[k][n]-rp[k-1][n]);break;}}
   const point=t=>ax==='x'?[t,coordinate+offset]:[coordinate+offset,t];segments.push({a:point(cuts[j-1]),b:point(cuts[j]),axis:ax});
  }
 }
 const out=[],add=p=>{if(!out.length||!near(out.at(-1),p))out.push([...p]);};if(!segments.length)return input.map(p=>[...p]);add(input[0]);
 for(let i=0;i<segments.length;i++){const s=segments[i],prior=segments[i-1];if(prior&&prior.axis&&s.axis&&prior.axis!==s.axis){const corner=prior.axis==='x'?[s.a[0],prior.b[1]]:[prior.b[0],s.a[1]];if(out.length&&near(out.at(-1),prior.b))out.pop();add(corner);}else add(s.a);add(s.b);}
 add(input.at(-1));return out;
}

// Admit a bundle only if all its members can enter, turn and leave it at
// their required radii. A rejected coincidence stays an individual route.
export function fitRectilinearBundles(routes,bundles,round){
 const accepted=[];
 const spanLength=b=>b.points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-b.points[i][0],p[1]-b.points[i][1]),0);
 for(const bundle of [...bundles].sort((a,b)=>spanLength(b)-spanLength(a))){
  const trial=[...accepted,bundle];
  const fits=routes.filter(r=>r.side===bundle.side&&bundle.wireIds.includes(r.wireId)).every(r=>{
   const points=rectilinearLanes(r.wireId,r.points,trial,{side:r.side,referenceRoutes:routes});
   return points.length<=1008&&round(points,r.radius).violations.length===0;
  });
  if(fits)accepted.push(bundle);
 }
 return accepted;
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
