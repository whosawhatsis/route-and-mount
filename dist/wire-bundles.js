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
// A circuit with two passes through the same span has no unambiguous lane.
function recordPass(members,pass){
 if(members.has(pass.wireId))members.set(pass.wireId,null);
 else members.set(pass.wireId,pass);
}
const stableNumber=n=>String(Number(n.toFixed(6)));
const sameMembers=(a,b)=>a.members.length===b.members.length&&a.members.every((m,i)=>m.wireId===b.members[i].wireId&&m.width===b.members[i].width);
const traceMatch=(a,b,tolerance=.05)=>a.length===b.length&&(a.every((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])<=tolerance)?1:a.every((p,i)=>Math.hypot(p[0]-b[b.length-1-i][0],p[1]-b[b.length-1-i][1])<=tolerance)?-1:0);
const pathFor=points=>'M'+points.map(p=>p.map(stableNumber).join(' ')).join(' L');
const hashText=text=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return(h>>>0).toString(36);};
// Find a matching contiguous trace even when the shared endpoints split long straight edges.
function subtraceMatch(input,target,tolerance=.05){
 const locations=point=>{const found=[];for(let i=1;i<input.length;i++){const a=input[i-1],b=input[i],dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy,t=length?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length)):0,q=[a[0]+t*dx,a[1]+t*dy];if(Math.hypot(q[0]-point[0],q[1]-point[1])<=tolerance&&!found.some(p=>Math.abs(p.index-(i-1+t))<EPS))found.push({index:i-1+t,point:q});}return found;};
 for(const orientation of[1,-1]){const expected=orientation===1?target:[...target].reverse(),starts=locations(expected[0]),ends=locations(expected.at(-1));for(const start of starts)for(const end of ends){if(end.index-start.index<EPS)continue;const between=input.filter((_,i)=>i>start.index+EPS&&i<end.index-EPS),points=clean([start.point,...between,end.point]);if(traceMatch(points,clean(expected),tolerance)!==1)continue;return{orientation,points,before:input.filter((_,i)=>i<start.index-EPS),after:input.filter((_,i)=>i>end.index+EPS)};}}
 return null;
}
function sharedCurveCores(traces,tolerance){
 const quantum=Math.max(tolerance,1e-6),key=p=>p.map(v=>Math.round(v/quantum)).join(','),edges=new Map();
 for(const trace of traces)for(let i=1;i<trace.points.length;i++){let a=trace.points[i-1],b=trace.points[i];if(Math.abs(a[0]-b[0])<EPS||Math.abs(a[1]-b[1])<EPS)continue;let ka=key(a),kb=key(b);if(ka===kb)continue;if(ka>kb){[a,b]=[b,a];[ka,kb]=[kb,ka];}const id=trace.side+':'+ka+':'+kb;let edge=edges.get(id);if(!edge){edge={a:[...a],b:[...b],ka,kb,side:trace.side,members:new Map()};edges.set(id,edge);}recordPass(edge.members,{wireId:trace.wireId,width:trace.width});}
 for(const edge of edges.values())for(const [id,member] of edge.members)if(!member)edge.members.delete(id);
 const shared=[...edges.values()].filter(e=>e.members.size>1),used=new Set(),cores=[];
 for(const seed of shared){if(used.has(seed))continue;used.add(seed);const points=[seed.a,seed.b],ids=[seed.ka,seed.kb],memberKey=[...seed.members.keys()].sort().join('\0');let changed=true;while(changed){changed=false;for(const beginning of[true,false]){const end=beginning?ids[0]:ids.at(-1),matches=shared.filter(e=>!used.has(e)&&e.side===seed.side&&[...e.members.keys()].sort().join('\0')===memberKey&&(e.ka===end||e.kb===end));if(matches.length!==1)continue;const edge=matches[0],other=edge.ka===end?edge.kb:edge.ka,point=edge.ka===end?edge.b:edge.a;used.add(edge);if(beginning){ids.unshift(other);points.unshift(point);}else{ids.push(other);points.push(point);}changed=true;}}
  cores.push({side:seed.side,points,members:[...seed.members.values()]});
 }
 return cores;
}
/** Shared spans form continuous bundles; sections record circuits joining and leaving. */
export function findWireBundles(routes,{grid,gap=.6,tolerance=.05}={}){
 if(!Array.isArray(routes)||routes.length>2000)throw Error('Use at most 2,000 bundle routes.');
 if(!Number.isFinite(gap)||gap<0||!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw Error('Bundle gap and coincidence tolerance must be non-negative finite distances.');
 if(grid!==undefined&&(!Number.isFinite(grid)||grid<=0))throw Error('Bundle grid must be positive.');
 const groups=[],curves=[],traces=[],order=new Map();
 routes.forEach((route,index)=>{
  if(typeof route.wireId!=='string'||!route.wireId)throw Error('Every bundle route needs a wireId.');
  if(!Number.isFinite(route.width)||route.width<=0)throw Error(`Bundle route ${route.wireId} needs a positive width.`);
  if(!order.has(route.wireId))order.set(route.wireId,index);
  const points=clean(route.points),side=route.side||'front';traces.push({wireId:route.wireId,width:route.width,side,points});
  if(points.some((p,i)=>i&&Math.abs(p[0]-points[i-1][0])>EPS&&Math.abs(p[1]-points[i-1][1])>EPS)){let curve=curves.find(g=>g.side===side&&traceMatch(points,g.points,tolerance));if(!curve){curve={side,points,members:new Map()};curves.push(curve);}recordPass(curve.members,{wireId:route.wireId,width:route.width});}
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
   for(const s of group.segments)if(s.start<mid&&s.end>mid)recordPass(active,s);
   const passes=[...active.values()].filter(Boolean);
   if(passes.length<2)continue;
   const members=passes.sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)).map(s=>({wireId:s.wireId,width:s.width})),totalWidth=members.reduce((s,m)=>s+m.width,0)+gap*(members.length-1);let cursor=-totalWidth/2;
   for(const m of members){m.offset=cursor+m.width/2;cursor+=m.width+gap;}
   const span={axis:group.axis,side:group.side,coordinate:group.coordinate,start,end,members,totalWidth};const previous=spans.at(-1);
   if(previous&&Math.abs(previous.end-start)<EPS&&sameMembers(previous,span))previous.end=end;else spans.push(span);
  }
  const chains=[];
  for(const span of spans){const chain=chains.at(-1),previous=chain?.at(-1);if(previous&&Math.abs(previous.end-span.start)<EPS&&previous.members.some(m=>span.members.some(n=>n.wireId===m.wireId)))chain.push(span);else chains.push([span]);}
  for(const chain of chains){
   const union=new Map();for(const section of chain)for(const member of section.members){const previous=union.get(member.wireId);if(!previous||previous.width<member.width)union.set(member.wireId,{wireId:member.wireId,width:member.width});}
   const members=[...union.values()].sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)),totalWidth=members.reduce((n,m)=>n+m.width,0)+gap*(members.length-1);let cursor=-totalWidth/2;for(const member of members){member.offset=cursor+member.width/2;cursor+=member.width+gap;}
   const memberById=new Map(members.map(m=>[m.wireId,m])),sections=chain.map(section=>{const local=section.members.map(m=>({...memberById.get(m.wireId)})),points=[xy(section.axis,section.coordinate,section.start),xy(section.axis,section.coordinate,section.end)];return{axis:section.axis,side:section.side,coordinate:section.coordinate,start:section.start,end:section.end,points,path:pathFor(points),wireIds:local.map(m=>m.wireId),members:local,totalWidth,occupiedWidth:local.reduce((n,m)=>n+m.width,0)+gap*(local.length-1)};}),span={axis:group.axis,side:group.side,coordinate:group.coordinate,start:chain[0].start,end:chain.at(-1).end,members,totalWidth,sections};
   span.wireIds=members.map(m=>m.wireId);span.commonWireIds=span.wireIds.filter(id=>sections.every(section=>section.wireIds.includes(id)));span.points=[xy(span.axis,span.coordinate,span.start),xy(span.axis,span.coordinate,span.end)];span.path=pathFor(span.points);span.lanePolicy='reserved-union';span.laneNote='Union lane slots remain centered on the bundle centerline; unused slots stay reserved after a circuit leaves.';span.id='bundle:'+encodeURIComponent(span.side)+':'+span.axis+':'+[span.coordinate,span.start,span.end].map(stableNumber).join(':')+':'+span.wireIds.map(encodeURIComponent).join(',');if(grid!==undefined){span.grid=grid;span.onGrid=Math.abs(span.coordinate/grid-Math.round(span.coordinate/grid))<=tolerance/grid;}bundles.push(span);
  }
 }
 for(const curve of curves)for(const [id,member] of curve.members)if(!member)curve.members.delete(id);
 const polylines=curves.filter(c=>c.members.size>1).map(c=>{const members=[...c.members.values()].sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)),totalWidth=members.reduce((n,m)=>n+m.width,0)+gap*(members.length-1);let cursor=-totalWidth/2;for(const m of members){m.offset=cursor+m.width/2;cursor+=m.width+gap;}const wireIds=members.map(m=>m.wireId),path=pathFor(c.points);return{id:'bundle:'+encodeURIComponent(c.side)+':polyline:'+hashText(path)+':'+wireIds.map(encodeURIComponent).join(','),axis:'polyline',commonWireIds:[...wireIds],side:c.side,points:c.points.map(p=>[...p]),path,wireIds,members,totalWidth,...(grid!==undefined?{grid}:{})};});
 for(const core of sharedCurveCores(traces,tolerance)){
  if(polylines.some(parent=>parent.side===core.side&&core.members.every(m=>parent.wireIds.includes(m.wireId))&&subtraceMatch(parent.points,core.points,tolerance)))continue;
  const members=core.members.sort((a,b)=>order.get(a.wireId)-order.get(b.wireId)),wireIds=members.map(m=>m.wireId),path=pathFor(core.points);polylines.push({axis:'polyline',side:core.side,points:core.points,path,members,wireIds,commonWireIds:[...wireIds],_curveCore:true,_basePoints:core.points.map(p=>[...p])});
 }
 const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=tolerance;
 // Only tangent-connected shared legs can extend a partial curved core; a crossing cannot.
 for(const parent of polylines.filter(p=>p._curveCore)){const taken=new Set();let changed=true;while(changed){changed=false;for(const bundle of bundles){if(taken.has(bundle)||bundle.side!==parent.side||!bundle.wireIds.some(id=>parent.wireIds.includes(id)))continue;for(const beginning of[true,false]){const endpoint=beginning?parent.points[0]:parent.points.at(-1),neighbor=beginning?parent.points[1]:parent.points.at(-2),matching=near(bundle.points[0],endpoint)?0:near(bundle.points[1],endpoint)?1:-1;if(matching<0)continue;const far=bundle.points[1-matching],u=beginning?[endpoint[0]-far[0],endpoint[1]-far[1]]:[far[0]-endpoint[0],far[1]-endpoint[1]],v=beginning?[neighbor[0]-endpoint[0],neighbor[1]-endpoint[1]]:[endpoint[0]-neighbor[0],endpoint[1]-neighbor[1]],dot=(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v));if(dot<.8)continue;if(beginning)parent.points.unshift([...far]);else parent.points.push([...far]);taken.add(bundle);changed=true;break;}}}parent.path=pathFor(parent.points);}
 // Extend a curved parent with local joins that lie on its existing cardinal legs.
 const consumed=new Set();
 const covers=(curve,section)=>curve.points.some((p,i)=>{if(!i||axisOf(curve.points[i-1],p)!==section.axis)return false;const n=section.axis==='x'?0:1;return Math.abs(p[1-n]-section.coordinate)<=tolerance&&Math.min(p[n],curve.points[i-1][n])<=section.start+EPS&&Math.max(p[n],curve.points[i-1][n])>=section.end-EPS;});
 for(const parent of polylines){
  const attached=bundles.filter(bundle=>!consumed.has(bundle)&&bundle.side===parent.side&&bundle.wireIds.some(id=>parent.wireIds.includes(id))&&(bundle.sections||[bundle]).every(section=>covers(parent,section)));
  const baseIds=[...parent.wireIds],basePoints=parent._basePoints||parent.points;if(!attached.length&&!parent._curveCore)continue;
  for(const bundle of attached)consumed.add(bundle);
  const union=new Map(parent.members.map(m=>[m.wireId,{wireId:m.wireId,width:m.width}]));for(const bundle of attached)for(const m of bundle.members){const old=union.get(m.wireId);if(!old||old.width<m.width)union.set(m.wireId,{wireId:m.wireId,width:m.width});}
  parent.members=[...union.values()].sort((a,b)=>order.get(a.wireId)-order.get(b.wireId));parent.totalWidth=parent.members.reduce((n,m)=>n+m.width,0)+gap*(parent.members.length-1);let cursor=-parent.totalWidth/2;for(const member of parent.members){member.offset=cursor+member.width/2;cursor+=member.width+gap;}
  const byId=new Map(parent.members.map(m=>[m.wireId,m])),local=attached.flatMap(b=>b.sections||[b]),sections=[];
  const appendSection=section=>{const previous=sections.at(-1);if(previous&&previous.wireIds.join('\0')===section.wireIds.join('\0')){previous.points.push(...section.points.slice(1));previous.path=pathFor(previous.points);if(previous.axis===section.axis&&previous.axis!=='polyline'&&Math.abs(previous.coordinate-section.coordinate)<=tolerance){previous.start=Math.min(previous.start,section.start);previous.end=Math.max(previous.end,section.end);}else{previous.axis='polyline';delete previous.coordinate;delete previous.start;delete previous.end;}}else sections.push(section);};
  for(let i=1;i<parent.points.length;i++){
   const a=parent.points[i-1],b=parent.points[i],axis=axisOf(a,b),n=axis==='x'?0:1;
   if(!axis){const members=baseIds.map(id=>({...byId.get(id)}));appendSection({axis:'polyline',side:parent.side,points:[[...a],[...b]],path:pathFor([a,b]),wireIds:[...baseIds],members,totalWidth:parent.totalWidth});continue;}
   const coordinate=a[1-n],start=Math.min(a[n],b[n]),end=Math.max(a[n],b[n]),candidates=local.filter(s=>s.axis===axis&&Math.abs(s.coordinate-coordinate)<=tolerance&&s.start<end-EPS&&s.end>start+EPS),cuts=[...new Set([a[n],b[n],...candidates.flatMap(s=>[s.start,s.end]).filter(t=>t>start+EPS&&t<end-EPS)])].sort((x,y)=>Math.sign(b[n]-a[n])*(x-y));
   for(let j=1;j<cuts.length;j++){const first=cuts[j-1],last=cuts[j],middle=(first+last)/2,active=new Set(covers({points:basePoints},{axis,coordinate,start:Math.min(first,last),end:Math.max(first,last)})?baseIds:[]);for(const section of candidates)if(section.start<middle&&section.end>middle)for(const id of section.wireIds)active.add(id);const members=parent.members.filter(m=>active.has(m.wireId)).map(m=>({...m})),points=[xy(axis,coordinate,first),xy(axis,coordinate,last)];appendSection({axis,normalSign:(axis==='x'?1:-1)*Math.sign(last-first),side:parent.side,coordinate,start:Math.min(first,last),end:Math.max(first,last),points,path:pathFor(points),wireIds:members.map(m=>m.wireId),members,totalWidth:parent.totalWidth,occupiedWidth:members.reduce((sum,m)=>sum+m.width,0)+gap*(members.length-1)});}
  }
  parent.sections=sections;parent.wireIds=parent.members.map(m=>m.wireId);parent.commonWireIds=parent.wireIds.filter(id=>sections.every(s=>s.wireIds.includes(id)));parent.lanePolicy='reserved-union';parent.laneNote='Union lane slots remain centered on the bundle centerline; unused slots stay reserved after a circuit leaves.';parent.id='bundle:'+encodeURIComponent(parent.side)+':polyline:'+hashText(parent.path)+':'+parent.wireIds.map(encodeURIComponent).join(',');delete parent._curveCore;delete parent._basePoints;
 }
 return [...polylines,...bundles.filter(b=>!consumed.has(b))];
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
/** Reserved union lanes taper only at each circuit’s own shared entry and exit. */
export function applyBundleLanes(wireId,input,bundles,{minRadius=0,side}={}){
 if(!Number.isFinite(minRadius)||minRadius<0)throw Error('Bundle minimum bend radius must be non-negative.');
 let points=clean(input);const out=[],violations=[],curved=new Set(),seenViolations=new Set(),append=p=>{if(!out.length||!same(out.at(-1),p))out.push(p);};
 if(points.length<2)return{points,violations};
 for(const bundle of bundles){if(bundle.axis!=='polyline'||side!==undefined&&bundle.side!==side||!bundle.members.some(m=>m.wireId===wireId))continue;const orientation=traceMatch(points,bundle.points),subtrace=orientation?{orientation,points,before:[],after:[]}:subtraceMatch(points,bundle.points);if(subtrace){const result=polylineLanes(wireId,subtrace.points,bundle,subtrace.orientation,minRadius);points=[...subtrace.before,...result.points,...subtrace.after];violations.push(...result.violations);curved.add(bundle);}}
 append(points[0]);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],axis=axisOf(a,b);if(!axis){append(b);continue;}const n=axis==='x'?0:1,delta=b[n]-a[n],direction=Math.sign(delta),coordinate=a[1-n];
  const spans=[];
  for(const bundle of bundles){if(curved.has(bundle)||side!==undefined&&bundle.side!==side)continue;const member=bundle.members.find(m=>m.wireId===wireId);if(!member||Math.abs(member.offset)<EPS)continue;const localSections=(bundle.sections||[bundle]).filter(s=>s.axis===axis&&Math.abs(s.coordinate-coordinate)<=.050001&&(s.wireIds||s.members.map(m=>m.wireId)).includes(wireId)).sort((a,b)=>a.start-b.start),participation=[];for(const section of localSections){const previous=participation.at(-1);if(previous&&Math.abs(previous.end-section.start)<EPS&&previous.normalSign===(section.normalSign??1))previous.end=section.end;else participation.push({start:section.start,end:section.end,normalSign:section.normalSign??1});}for(const interval of participation){const start=Math.max(Math.min(a[n],b[n]),interval.start),end=Math.min(Math.max(a[n],b[n]),interval.end);if(end-start<=.1)continue;spans.push({bundle,member:{...member,offset:member.offset*interval.normalSign},start,end,joins:localSections.flatMap(s=>[s.start,s.end]).filter(t=>t>start&&t<end)});}}
  if(!spans.length){append(b);continue;}
  const cuts=new Set([a[n],b[n]]),profiles=[];
  for(const span of spans){
   const length=span.end-span.start,required=Math.sqrt(6*Math.abs(span.member.offset)*minRadius),ramp=Math.min(length/2,Math.max(required,Math.min(8,length/3))),steps=Math.max(8,Math.min(128,Math.ceil(ramp/1.5)));
   if(required>length/2+EPS&&!seenViolations.has(span.bundle.id)){seenViolations.add(span.bundle.id);violations.push({bundleId:span.bundle.id,wireId,reason:'insufficient-bend-space',required:minRadius,availableLength:length,requiredTransitionLength:required*2,message:'Shared span is too short to separate these lanes at the specified minimum bend radius.'});}
   for(const join of span.joins||[])cuts.add(join);cuts.add((span.start+span.end)/2);for(let j=0;j<=steps;j++){cuts.add(span.start+ramp*j/steps);cuts.add(span.end-ramp*j/steps);}profiles.push({...span,ramp});
  }
  const sorted=[...cuts].sort((x,y)=>direction*(x-y));
  for(const t of sorted){if(direction*(t-a[n])<-EPS||direction*(b[n]-t)<-EPS)continue;let offset=0;for(const s of profiles)if(t>=s.start-EPS&&t<=s.end+EPS){const fraction=Math.min(1,Math.max(0,(t-s.start)/s.ramp),Math.max(0,(s.end-t)/s.ramp));offset=s.member.offset*smooth(fraction);break;}const p=xy(axis,coordinate,t);p[1-n]+=offset;append(p);}
 }
 // Keep attachment points exact, even if their span is shared with another wire.
 out[0]=[...input[0]];out[out.length-1]=[...input.at(-1)];return{points:out,violations};
}
