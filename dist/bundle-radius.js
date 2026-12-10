import {findWireBundles} from './wire-bundles.js?v=25';
const EPS=1e-7,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=.050001;
const axis=(a,b)=>Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])>EPS?'y':Math.abs(a[1]-b[1])<EPS&&Math.abs(a[0]-b[0])>EPS?'x':null;
/** Shared centerline radii reserve the full union of conductor lanes. No route,
 * corner, minimum-radius setting or logical circuit is mutated by this pass. */
export function bundleRadiusOverrides(routes,{grid,gap=.6,bundles}={}){
 if(!Array.isArray(routes))throw Error('Bundle radius input must be an array of routes.');
 for(const route of routes)if(!Number.isFinite(route.radius)||route.radius<0)throw Error('Every bundle route needs a finite non-negative centerline bend radius.');
 return localCornerRadii(routes,bundles??findWireBundles(routes,{grid,gap}),gap);
}

// Radius belongs to a shared physical corner, not to every bend on every wire
// connected somewhere to the same bundle network.
function localCornerRadii(routes,bundles,gap){
 const sites=[],spans=bundles.flatMap(b=>b.sections||[b]);
 for(const route of routes){const points=route.points.filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>EPS);
  // Inline ties and lane joins can add controls on a straight leg.
  // Only a change in direction affects the space available to round a bend.
  for(let i=points.length-2;i>0;i--){
   const a=points[i-1],p=points[i],b=points[i+1],run=axis(a,p),n=run==='x'?0:1;
   if(run&&run===axis(p,b)&&(p[n]-a[n])*(b[n]-p[n])>0)points.splice(i,1);
  }
  for(let i=1;i<points.length-1;i++){const p=points[i],before=axis(points[i-1],p),after=axis(p,points[i+1]);if(!before||!after||before===after)continue;
   const attached=spans.filter(b=>b.side===(route.side||'front')&&b.wireIds.includes(route.wireId)&&b.points.some(q=>near(q,p)));if(!attached.length)continue;
   const legs=[points[i-1],points[i+1]].map(q=>[Math.sign(q[0]-p[0]),Math.sign(q[1]-p[1])].join(',')).sort().join(';');
   let site=sites.find(s=>s.side===(route.side||'front')&&s.legs===legs&&near(s.point,p));if(!site){site={side:route.side||'front',legs,point:p,members:new Map(),corners:[],capacity:Infinity};sites.push(site);}
   for(const b of attached)for(const m of b.members)site.members.set(m.wireId,Math.max(site.members.get(m.wireId)||0,m.width));
   site.corners.push(route);site.capacity=Math.min(site.capacity,Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])/(i>1?2:1),Math.hypot(p[0]-points[i+1][0],p[1]-points[i+1][1])/(i<points.length-2?2:1));
  }
 }
 const result=new Map();for(const site of sites){if(new Set(site.corners.map(r=>r.wireId)).size<2)continue;const width=[...site.members.values()].reduce((s,w)=>s+w,0)+gap*(site.members.size-1),minimum=Math.max(...routes.filter(r=>site.members.has(r.wireId)&&site.side===(r.side||'front')).map(r=>r.radius)),required=minimum+width/2,radius=Math.min(required,site.capacity),key=site.side+':'+site.point.map(n=>Number(n.toFixed(6))).join(',');
  for(const r of site.corners){if(!result.has(r.wireId))result.set(r.wireId,new Map());result.get(r.wireId).set(key,{radius,required,minimum});}
 }
 return result;
}
