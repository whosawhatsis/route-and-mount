const EPS=1e-6;
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;
const axis=(a,b)=>Math.abs(a[1]-b[1])<EPS&&Math.abs(a[0]-b[0])>=EPS?0:
 Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])>=EPS?1:-1;
const within=(n,a,b)=>n>=Math.min(a,b)-EPS&&n<=Math.max(a,b)+EPS;

export function routeIntersection(a,b,c,d){
 const u=axis(a,b),v=axis(c,d);
 if(u<0||v<0)return null;
 if(u!==v){
  const p=u===0?[c[0],a[1]]:[a[0],c[1]];
  return within(p[u],a[u],b[u])&&within(p[v],c[v],d[v])?p:null;
 }
 if(Math.abs(a[1-u]-c[1-u])>=EPS)return null;
 const low=Math.max(Math.min(a[u],b[u]),Math.min(c[u],d[u]));
 const high=Math.min(Math.max(a[u],b[u]),Math.max(c[u],d[u]));
 if(high<low-EPS)return null;
 const p=[...a];
 p[u]=Math.max(low,Math.min(high,d[u]));
 return p;
}

// Chronologically erase loops from a continuous rectilinear run. Entries keep
// their identity so callers can retain saved waypoints and corner metadata.
export function eraseRouteLoops(entries,{preserveStart=false,preserveEnd=false,canCut=()=>true}={}){
 const kept=[];
 let cuts=0;
 for(const [index,entry] of entries.entries()){
  const d=entry.point;
  while(kept.length>=2){
   const c=kept.at(-1).point;
   let cut=false;
   for(let i=0;i<kept.length-1;i++){
    const a=kept[i].point,b=kept[i+1].point,p=routeIntersection(a,b,c,d);
    if(!p||near(p,c)&&i===kept.length-2||
      preserveStart&&i===0&&near(p,a)||
      preserveEnd&&index===entries.length-1&&near(p,d)||
      !canCut(kept,i,entry))continue;
    if(near(p,a))kept.splice(i+1);
    else if(near(p,b))kept.splice(i+2);
    else kept.splice(i+1,kept.length-i-1,{point:p,join:[kept[i],kept[i+1]]});
    cuts++;
    cut=true;
    break;
   }
   if(!cut)break;
  }
  if(kept.length&&near(kept.at(-1).point,d)&&cuts){
   if(index===entries.length-1)kept[kept.length-1]=entry;
  }else kept.push(entry);
 }
 return{entries:kept,cuts};
}

// Prefer a nearby non-adjacent corner or its straight run over grid rounding.
export function snapRouteCorner(pointer,segments,grid){
 let best=null,distance=grid/2;
 for(const [a,b] of segments){
  const dim=axis(a,b);
  if(dim<0)continue;
  const point=[...a];
  point[dim]=Math.max(Math.min(a[dim],b[dim]),Math.min(Math.max(a[dim],b[dim]),pointer[dim]));
  const gap=Math.hypot(pointer[0]-point[0],pointer[1]-point[1]);
  if(gap<=distance){best={point,dim,a,b};distance=gap;}
 }
 if(!best)return pointer.map(n=>Math.round(n/grid)*grid);
 const {point,dim,a,b}=best;
 const corner=[a,b].find(p=>near(point,p)||Math.hypot(pointer[0]-p[0],pointer[1]-p[1])<=grid/2);
 if(corner)return [...corner];
 const t=Math.round(point[dim]/grid)*grid;
 if(within(t,a[dim],b[dim]))point[dim]=t;
 return point;
}
