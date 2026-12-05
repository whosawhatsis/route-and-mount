// Display lanes are derived from shared route centerlines. Logical routes stay unchanged.
const EPS=1e-7;
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const axisOf=(a,b)=>Math.abs(a[1]-b[1])<EPS&&Math.abs(a[0]-b[0])>.1?'x':Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])>.1?'y':null;
const xy=(axis,coordinate,t)=>axis==='x'?[t,coordinate]:[coordinate,t];
function clean(points){
 if(!Array.isArray(points)||points.length>20000||points.some(p=>!finitePoint(p)))throw Error('Bundle routes need at most 20,000 finite XY samples.');
 const out=[];for(const p of points){if(out.length&&same(p,out.at(-1)))continue;while(out.length>1){const a=out.at(-2),b=out.at(-1),u=[b[0]-a[0],b[1]-a[1]],v=[p[0]-b[0],p[1]-b[1]];if(Math.abs(u[0]*v[1]-u[1]*v[0])<EPS&&u[0]*v[0]+u[1]*v[1]>0)out.pop();else break;}out.push([...p]);}return out;
}
const stableNumber=n=>String(Number(n.toFixed(6)));
const sameMembers=(a,b)=>a.members.length===b.members.length&&a.members.every((m,i)=>m.wireId===b.members[i].wireId&&m.width===b.members[i].width);
const traceMatch=(a,b,tolerance=.05)=>a.length===b.length&&(a.every((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])<=tolerance)?1:a.every((p,i)=>Math.hypot(p[0]-b[b.length-1-i][0],p[1]-b[b.length-1-i][1])<=tolerance)?-1:0);
const pathFor=points=>'M'+points.map(p=>p.map(stableNumber).join(' ')).join(' L');
const hashText=text=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return(h>>>0).toString(36);};
/** Partition coincident cardinal spans, rather than grouping wires that merely cross. */
export function findWireBundles(routes,{grid,gap=.6,tolerance=.05}={}){
 if(!Array.isArray(routes)||routes.length>2000)throw Error('Use at most 2,000 bundle routes.');
 if(!Number.isFinite(gap)||gap<0||!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw Error('Bundle gap and coincidence tolerance must be non-negative finite distances.');
 if(grid!==undefined&&(!Number.isFinite(grid)||grid<=0))throw Error('Bundle grid must be positive.');
 const groups=[],curves=[],order=new Map();
 routes.forEach((route,index)=>{
  if(typeof route.wireId!=='string'||!route.wireId)throw Error('Every bundle route needs a wireId.');
  if(!Number.isFinite(route.width)||route.width<=0)throw Error(`Bundle route ${route.wireId} needs a positive width.`);
  if(!order.has(route.wireId))order.set(route.wireId,index);
  const points=clean(route.points),side=route.side||'front';
  if(points.some((p,i)=>i&&Math.abs(p[0]-points[i-1][0])>EPS&&Math.abs(p[1]-points[i-1][1])>EPS)){let curve=curves.find(g=>g.side===side&&traceMatch(points,g.points,tolerance));if(!curve){curve={side,points,members:new Map()};curves.push(curve);}const prior=curve.members.get(route.wireId);if(!prior||prior.width<route.width)curve.members.set(route.wireId,{wireId:route.wireId,width:route.width});}
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],axis=axisOf(a,b);if(!axis)continue;const n=axis==='x'?0:1,coordinate=a[1-n],start=Math.min(a[n],b[n]),end=Math.max(a[n],b[n]);
   let group=groups.find(g=>g.axis===axis&&g.side===side&&Math.abs(g.coordinate-coordinate)<=tolerance);
   if(!group){group={axis,side,coordinate,segments:[]};groups.push(group);}group.segments.push({wireId:route.wireId,width:route.width,start,end});
  }
 });
 const bundles=[];
 for(const group of groups){
  const boundaries=[...new Set(group.segments.flatMap(s=>[s.start,s.end]))].sort((a,b)=>a-b),spans=[];
  for(let i=1;i<boundaries.length;i++){
   const start=boundaries[i-1],end=boundaries[i];if(end-start<=.1)continue;const mid=(start+end)/2,active=new Map();
   for(const s of group.segments)if(s.start<mid&&s.end>mid){const prior=active.get(s.wireId);if(!prior||prior.width<s.width)active.set(s.wireId,s);}
   if(active.size<2)continue;
   const members=[...active.values()].sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)).map(s=>({wireId:s.wireId,width:s.width})),totalWidth=members.reduce((s,m)=>s+m.width,0)+gap*(members.length-1);let cursor=-totalWidth/2;
   for(const m of members){m.offset=cursor+m.width/2;cursor+=m.width+gap;}
   const span={axis:group.axis,side:group.side,coordinate:group.coordinate,start,end,members,totalWidth};const previous=spans.at(-1);
   if(previous&&Math.abs(previous.end-start)<EPS&&sameMembers(previous,span))previous.end=end;else spans.push(span);
  }
  for(const span of spans){span.wireIds=span.members.map(m=>m.wireId);span.points=[xy(span.axis,span.coordinate,span.start),xy(span.axis,span.coordinate,span.end)];span.path='M'+span.points.map(p=>p.map(stableNumber).join(' ')).join(' L');span.id='bundle:'+encodeURIComponent(span.side)+':'+span.axis+':'+[span.coordinate,span.start,span.end].map(stableNumber).join(':')+':'+span.wireIds.map(encodeURIComponent).join(',');if(grid!==undefined){span.grid=grid;span.onGrid=Math.abs(span.coordinate/grid-Math.round(span.coordinate/grid))<=tolerance/grid;}bundles.push(span);}
 }
 const polylines=curves.filter(c=>c.members.size>1).map(c=>{const members=[...c.members.values()].sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)),totalWidth=members.reduce((n,m)=>n+m.width,0)+gap*(members.length-1);let cursor=-totalWidth/2;for(const m of members){m.offset=cursor+m.width/2;cursor+=m.width+gap;}const wireIds=members.map(m=>m.wireId),path=pathFor(c.points);return{id:'bundle:'+encodeURIComponent(c.side)+':polyline:'+hashText(path)+':'+wireIds.map(encodeURIComponent).join(','),axis:'polyline',side:c.side,points:c.points.map(p=>[...p]),path,wireIds,members,totalWidth,...(grid!==undefined?{grid}:{})};});
 // A full curved trace supersedes its straight subsets for the same members.
 return [...polylines,...bundles.filter(b=>!polylines.some(c=>c.side===b.side&&b.wireIds.every(id=>c.wireIds.includes(id))&&c.points.some((p,i)=>{if(!i||axisOf(c.points[i-1],p)!==b.axis)return false;const n=b.axis==='x'?0:1;return Math.abs(p[1-n]-b.coordinate)<=tolerance&&Math.min(p[n],c.points[i-1][n])<=b.start+EPS&&Math.max(p[n],c.points[i-1][n])>=b.end-EPS;})))];
}
// Quintic smoothstep has zero first and second derivatives at both ends.
const smooth=t=>t*t*t*(10+t*(-15+6*t));
function polylineLanes(wireId,points,bundle,orientation,minRadius){
 const member=bundle.members.find(m=>m.wireId===wireId),offset=member.offset*orientation,distances=[0];for(let i=1;i<points.length;i++)distances.push(distances.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const length=distances.at(-1),required=Math.sqrt(6*Math.abs(offset)*minRadius),ramp=Math.min(length/2,Math.max(required,Math.min(8,length/3))),cuts=new Set(distances),violations=[];
 if(required>length/2+EPS)violations.push({bundleId:bundle.id,wireId,reason:'insufficient-bend-space',required:minRadius,availableLength:length,requiredTransitionLength:required*2,message:'Shared curved trace is too short to separate lanes at the specified minimum bend radius.'});
 for(let i=1;i<distances.length;i++)if(distances[i]-distances[i-1]>10)cuts.add((distances[i-1]+distances[i])/2);const steps=Math.max(8,Math.min(128,Math.ceil(ramp/1.5)));for(let i=0;i<=steps;i++){cuts.add(ramp*i/steps);cuts.add(length-ramp*i/steps);}const sorted=[...cuts].sort((a,b)=>a-b),result=[];
 const direction=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return d>EPS?[(b[0]-a[0])/d,(b[1]-a[1])/d]:[0,0];};
 let segment=0;for(const distance of sorted){while(segment<points.length-2&&distance>distances[segment+1]+EPS)segment++;const a=points[segment],b=points[segment+1],span=distances[segment+1]-distances[segment],fraction=span?(distance-distances[segment])/span:0,p=[a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];let tangent=direction(a,b),alignment=1;
  const vertex=Math.abs(distance-distances[segment])<EPS?segment:Math.abs(distance-distances[segment+1])<EPS?segment+1:-1;
  if(vertex>0&&vertex<points.length-1){const before=direction(points[vertex-1],points[vertex]),after=direction(points[vertex],points[vertex+1]),sum=[before[0]+after[0],before[1]+after[1]],magnitude=Math.hypot(...sum);if(magnitude>EPS){tangent=sum.map(v=>v/magnitude);alignment=Math.max(.25,tangent[0]*after[0]+tangent[1]*after[1]);}}
  const factor=ramp>EPS?smooth(Math.min(1,Math.max(0,distance/ramp),Math.max(0,(length-distance)/ramp))):0,lane=offset*factor/alignment;result.push([p[0]-tangent[1]*lane,p[1]+tangent[0]*lane]);
 }
 result[0]=[...points[0]];result[result.length-1]=[...points.at(-1)];let smallest=Infinity;
 for(let i=1;i<result.length-1;i++){const a=result[i-1],b=result[i],c=result[i+1],ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),ac=Math.hypot(c[0]-a[0],c[1]-a[1]),cross=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));if(cross>EPS&&ab>EPS&&bc>EPS)smallest=Math.min(smallest,ab*bc*ac/(2*cross));}
 if(smallest<minRadius-.05)violations.push({bundleId:bundle.id,wireId,reason:'minimum-bend-radius',required:minRadius,actualRadius:smallest,message:'An offset lane follows a bend tighter than the specified minimum radius.'});return{points:result,violations};
}
/** Offset only shared extents, easing back to the exact centerline at every boundary. */
export function applyBundleLanes(wireId,input,bundles,{minRadius=0,side}={}){
 if(!Number.isFinite(minRadius)||minRadius<0)throw Error('Bundle minimum bend radius must be non-negative.');
 const points=clean(input),out=[],violations=[],seenViolations=new Set(),append=p=>{if(!out.length||!same(out.at(-1),p))out.push(p);};
 if(points.length<2)return{points,violations};
 for(const bundle of bundles){if(bundle.axis!=='polyline'||side!==undefined&&bundle.side!==side||!bundle.members.some(m=>m.wireId===wireId))continue;const orientation=traceMatch(points,bundle.points);if(orientation)return polylineLanes(wireId,points,bundle,orientation,minRadius);}
 append(points[0]);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],axis=axisOf(a,b);if(!axis){append(b);continue;}const n=axis==='x'?0:1,delta=b[n]-a[n],direction=Math.sign(delta),coordinate=a[1-n];
  const spans=[];
  for(const bundle of bundles){if(side!==undefined&&bundle.side!==side)continue;if(bundle.axis!==axis||Math.abs(bundle.coordinate-coordinate)>.050001)continue;const member=bundle.members.find(m=>m.wireId===wireId);if(!member||Math.abs(member.offset)<EPS)continue;const start=Math.max(Math.min(a[n],b[n]),bundle.start),end=Math.min(Math.max(a[n],b[n]),bundle.end);if(end-start<=.1)continue;spans.push({bundle,member,start,end});}
  if(!spans.length){append(b);continue;}
  const cuts=new Set([a[n],b[n]]),profiles=[];
  for(const span of spans){
   const length=span.end-span.start,required=Math.sqrt(6*Math.abs(span.member.offset)*minRadius),ramp=Math.min(length/2,Math.max(required,Math.min(8,length/3))),steps=Math.max(8,Math.min(128,Math.ceil(ramp/1.5)));
   if(required>length/2+EPS&&!seenViolations.has(span.bundle.id)){seenViolations.add(span.bundle.id);violations.push({bundleId:span.bundle.id,wireId,reason:'insufficient-bend-space',required:minRadius,availableLength:length,requiredTransitionLength:required*2,message:'Shared span is too short to separate these lanes at the specified minimum bend radius.'});}
   cuts.add((span.start+span.end)/2);for(let j=0;j<=steps;j++){cuts.add(span.start+ramp*j/steps);cuts.add(span.end-ramp*j/steps);}profiles.push({...span,ramp});
  }
  const sorted=[...cuts].sort((x,y)=>direction*(x-y));
  for(const t of sorted){if(direction*(t-a[n])<-EPS||direction*(b[n]-t)<-EPS)continue;let offset=0;for(const s of profiles)if(t>=s.start-EPS&&t<=s.end+EPS){const fraction=Math.min(1,Math.max(0,(t-s.start)/s.ramp),Math.max(0,(s.end-t)/s.ramp));offset=s.member.offset*smooth(fraction);break;}const p=xy(axis,coordinate,t);p[1-n]+=offset;append(p);}
 }
 // Keep attachment points exact, even if their span is shared with another wire.
 out[0]=[...input[0]];out[out.length-1]=[...input.at(-1)];return{points:out,violations};
}
