import {offsetPolyline} from './routing.js?v=13';
const EPS=1e-7,smooth=t=>t*t*t*(10+t*(-15+6*t));
// Fan measured contact spacing into the planned lane on the straight exit,
// rather than replacing one endpoint and creating a diagonal at the connector.
function attach(points,pin,direction,fanLength=Infinity,centerline=points){
 if(!pin||!direction||points.length<2)return points;
 const size=Math.hypot(...direction);if(size<EPS)return points;const d=direction.map(n=>n/size),origin=points[0],delta=pin.map((n,i)=>n-origin[i]);let end=0;
 for(let i=1;i<points.length;i++){const v=centerline[i].map((n,j)=>n-centerline[0][j]);if(Math.abs(v[0]*d[1]-v[1]*d[0])>1e-5||v[0]*d[0]+v[1]*d[1]<EPS)break;end=i;}
 if(!end)return[[...pin],...points.slice(1)];
 const available=Math.hypot(centerline[end][0]-centerline[0][0],centerline[end][1]-centerline[0][1]),reach=Math.min(available,fanLength),lead=Math.min(5,reach/3),steps=Math.max(8,Math.min(256,Math.ceil(reach/1.5))),out=[];
 for(let i=0;i<=steps;i++){const t=i/steps,at=t*reach,fade=at<=lead?1:1-smooth((at-lead)/(reach-lead));out.push(origin.map((n,j)=>n+d[j]*at+delta[j]*fade));}
 out[0]=[...pin];return[...out,...points.slice(reach<available?end:end+1)];
}
export function conductorTrace(samples,offset,{fromPin,toPin,fromDirection,toDirection,fanLength}={}){
 let points=offsetPolyline(samples,offset);
 points=attach(points,fromPin,fromDirection,fanLength,samples);
 return attach([...points].reverse(),toPin,toDirection,fanLength).reverse();
}


// Only adjust the traversal through this housing. Another leg passing nearby
// must not be attracted to a contact or bent through a connector sidewall.
export function fanThroughInlineBank(trace,{center,normal,tangent,depth,contacts},index){
 const pin=contacts[index];
 if(!pin)return trace;
 const project=(p,d)=>(p[0]-center[0])*d[0]+(p[1]-center[1])*d[1];
 const target=project(pin,tangent),along=trace.map(p=>project(p,normal)),across=trace.map(p=>project(p,tangent));
 let nearest=Infinity,first=-1,last=-1;
 const straight=i=>Math.abs(across[i+1]-across[i])<.05&&Math.abs(along[i+1]-along[i])>EPS;
 for(let i=0;i<trace.length-1;i++){
  if(!straight(i)||along[i]*along[i+1]>EPS)continue;
  const sign=Math.sign(along[i+1]-along[i]);
  let lo=i,hi=i+1;
  while(lo>0&&straight(lo-1)&&(along[lo]-along[lo-1])*sign>0)lo--;
  while(hi<trace.length-1&&straight(hi)&&(along[hi+1]-along[hi])*sign>0)hi++;
  if(Math.min(along[lo],along[hi])>-depth+EPS||Math.max(along[lo],along[hi])<depth-EPS||Math.abs(across[i])>=nearest)continue;
  nearest=Math.abs(across[i]);first=lo;last=hi;
 }
 if(first<0)return trace;
 const sign=Math.sign(along[last]-along[first]),start=sign*along[first],end=sign*along[last];
 const before=Math.max(start,-depth-18),after=Math.min(end,depth+18);
 const stations=[start,before,-depth,depth,after,end];
 for(let i=1;i<8;i++)stations.push(before+(-depth-before)*i/8,depth+(after-depth)*i/8);
 stations.sort((a,b)=>a-b);
 const lane=across[first],result=stations.filter((x,i)=>!i||x-stations[i-1]>EPS).map(x=>{
  const blend=x< -depth?smooth((x-before)/Math.max(EPS,-depth-before)):x>depth?smooth((after-x)/Math.max(EPS,after-depth)):1;
  const offset=lane+(target-lane)*Math.max(0,blend);
  return center.map((n,j)=>n+normal[j]*x*sign+tangent[j]*offset);
 });
 return [...trace.slice(0,first),...result,...trace.slice(last+1)];
}
