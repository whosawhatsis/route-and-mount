import {findWireBundles} from './wire-bundles.js?v=9';
const EPS=1e-7,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=.050001;
function disjoint(n){const parents=Array.from({length:n},(_,i)=>i),find=i=>parents[i]===i?i:(parents[i]=find(parents[i]));return{find,join:(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[b]=a;}};}
const axis=(a,b)=>Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])>EPS?'y':Math.abs(a[1]-b[1])<EPS&&Math.abs(a[0]-b[0])>EPS?'x':null;
/** Shared centerline radii reserve the full union of conductor lanes. No route,
 * corner, minimum-radius setting or logical circuit is mutated by this pass. */
export function bundleRadiusOverrides(routes,{grid,gap=.6}={}){
 if(!Array.isArray(routes))throw Error('Bundle radius input must be an array of routes.');
 for(const route of routes)if(!Number.isFinite(route.radius)||route.radius<0)throw Error('Every bundle route needs a finite non-negative centerline bend radius.');
 const bundles=findWireBundles(routes,{grid,gap});if(!bundles.length)return new Map();
 const radii=new Map(),widths=new Map(),order=[];
 for(const route of routes){if(!radii.has(route.wireId))order.push(route.wireId);radii.set(route.wireId,Math.max(radii.get(route.wireId)||0,route.radius));widths.set(route.wireId,Math.max(widths.get(route.wireId)||0,route.width));}
 const corners=new Map();
 for(const route of routes){const points=route.points.filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>EPS),key=JSON.stringify([route.side||'front',route.wireId]),list=corners.get(key)||[];
  for(let i=1;i<points.length-1;i++){const a=axis(points[i-1],points[i]),b=axis(points[i],points[i+1]);if(a&&b&&a!==b)list.push(points[i]);}corners.set(key,list);
 }
 const connected=disjoint(bundles.length),buckets=new Map(),quantum=.05;
 for(let i=0;i<bundles.length;i++){const bundle=bundles[i];for(const point of[bundle.points[0],bundle.points.at(-1)]){const x=Math.round(point[0]/quantum),y=Math.round(point[1]/quantum);
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const prior of buckets.get(`${bundle.side}:${x+dx}:${y+dy}`)||[]){if(prior.index===i||!near(point,prior.point))continue;const other=bundles[prior.index],common=bundle.wireIds.filter(id=>other.wireIds.includes(id));if(!common.length)continue;
    const sameAxis=bundle.axis===other.axis&&bundle.axis!=='polyline',turn=common.some(id=>(corners.get(JSON.stringify([bundle.side,id]))||[]).some(p=>near(p,point)));
    if(sameAxis||turn)connected.join(i,prior.index);
   }
   const key=`${bundle.side}:${x}:${y}`,bucket=buckets.get(key)||[];bucket.push({index:i,point});buckets.set(key,bucket);
  }}
 const components=new Map();for(let i=0;i<bundles.length;i++){const key=connected.find(i),members=components.get(key)||new Set();for(const id of bundles[i].wireIds)members.add(id);components.set(key,members);}
 // A wire may participate in separate shared spans or on both board faces. A
 // per-wire override is global, so propagate the maximum to its other members
 // without repeatedly adding lane allowances or combining disconnected widths.
 const participants=[...new Set(bundles.flatMap(b=>b.wireIds))],indices=new Map(participants.map((id,i)=>[id,i])),wireGroups=disjoint(participants.length),requirements=[];
 for(const members of components.values()){const ids=[...members],unionWidth=ids.reduce((sum,id)=>sum+widths.get(id),0)+gap*(ids.length-1),radius=Math.max(...ids.map(id=>radii.get(id)))+unionWidth/2;for(let i=1;i<ids.length;i++)wireGroups.join(indices.get(ids[0]),indices.get(ids[i]));requirements.push({ids,radius});}
 const maximum=new Map();for(const {ids,radius} of requirements){const key=wireGroups.find(indices.get(ids[0]));maximum.set(key,Math.max(maximum.get(key)||0,radius));}
 return new Map(order.filter(id=>indices.has(id)).map(id=>[id,maximum.get(wireGroups.find(indices.get(id)))]));
}
