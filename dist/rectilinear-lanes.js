const EPS=1e-6,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const radiusKey=(side,point)=>side+':'+point.map(n=>Number(n.toFixed(6))).join(',');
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
export function rectilinearLanes(wireId,input,bundles,{side='front',referenceRoutes=[],sharedRadii,laneRadii,minimumRadius=0}={}){
 const points=[];
 for(const p of input){
  if(points.length&&near(points.at(-1),p))continue;
  const a=points.at(-2),b=points.at(-1),ax=a&&axis(a,b);
  if(ax&&axis(b,p)===ax){
   const n=ax==='x'?0:1;
   if((b[n]-a[n])*(p[n]-b[n])>0)points.pop();
  }
  points.push(p);
 }
 const segments=[],sections=bundles.flatMap(bundle=>bundle.sections||[bundle]);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],ax=axis(a,b);
  if(!ax||i===1||i===points.length-1){segments.push({a:[...a],b:[...b],axis:ax});continue;}
  const n=ax==='x'?0:1,coordinate=a[1-n],low=Math.min(a[n],b[n]),high=Math.max(a[n],b[n]);
  let best=0,offset=0;
  for(const span of sections){
   if(span.side!==side||span.axis!==ax||Math.abs(span.coordinate-coordinate)>=.05)continue;
   const member=span.members.find(m=>m.wireId===wireId),start=Math.max(low,span.start),end=Math.min(high,span.end);
   if(!member||end-start<=best+EPS)continue;
   const middle=(start+end)/2;
   const anchor=span.members.find(m=>referenceRoutes.some(route=>{
    if(route.wireId!==m.wireId||route.side!==side||route.points.length<2)return false;
    const points=route.points;
    return [[points[0],points[1]],[points.at(-1),points.at(-2)]].some(([p,q])=>
     axis(p,q)===ax&&Math.abs(p[1-n]-coordinate)<.05&&
     Math.min(span.end,Math.max(p[n],q[n]))-Math.max(span.start,Math.min(p[n],q[n]))>EPS);
   }));
   best=end-start;offset=(member.offset-(anchor?.offset??0))*bundleLaneSign(span,ax==='x'?[middle,coordinate]:[coordinate,middle],referenceRoutes);
  }
  const shift=p=>p.map((v,j)=>j===n?v:v+offset);
  segments.push({a:shift(a),b:shift(b),axis:ax});
 }
 const out=[],add=p=>{if(!out.length||!near(out.at(-1),p))out.push([...p]);};if(!segments.length)return input.map(p=>[...p]);add(input[0]);
 for(let i=0;i<segments.length;i++){
  const s=segments[i],prior=segments[i-1];
  if(prior?.axis&&s.axis&&prior.axis!==s.axis){
   const corner=prior.axis==='x'?[s.a[0],prior.b[1]]:[prior.b[0],s.a[1]];
   if(out.length&&near(out.at(-1),prior.b))out.pop();
   add(corner);
   const vertex=points[i],shared=sharedRadii?.get(radiusKey(side,vertex));
   if(shared&&laneRadii){
    const normal=prior.axis==='x'?1:0;
    const inward=(corner[normal]-vertex[normal])*Math.sign(points[i+1][normal]-vertex[normal]);
    // Prefer a common arc center, but let this lane open up independently
    // when the shared radius would bend it too tightly.
    laneRadii.set(radiusKey(side,corner),{
     radius:Math.max(minimumRadius,shared.radius-inward),required:minimumRadius
    });
   }
  }else add(s.a);
  add(s.b);
 }
 add(input.at(-1));return out;
}

// Align a moved run with a nearby overlapping run, including off-grid runs.
export function snapBundleCoordinate(target,grid,run,routes){
 const axisIndex=run.axis==='x'?0:1,normal=1-axisIndex;
 const low=Math.min(run.from[axisIndex],run.to[axisIndex]),high=Math.max(run.from[axisIndex],run.to[axisIndex]);
 let best=Math.round(target/grid)*grid,distance=grid/2;
 for(const route of routes){
  if(route.wireId===run.id||route.side!==run.side)continue;
  for(let i=1;i<route.points.length;i++){
   const a=route.points[i-1],b=route.points[i];
   if(axis(a,b)!==run.axis||Math.min(high,Math.max(a[axisIndex],b[axisIndex]))-Math.max(low,Math.min(a[axisIndex],b[axisIndex]))<=EPS)continue;
   const gap=Math.abs(a[normal]-target);
   if(gap<=distance){best=a[normal];distance=gap;}
  }
 }
 return best;
}
