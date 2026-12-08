import {offsetPolyline} from './routing.js?v=13';
const EPS=1e-7,smooth=t=>t*t*t*(10+t*(-15+6*t));
// Fan measured contact spacing into the planned lane on the straight exit,
// rather than replacing one endpoint and creating a diagonal at the connector.
function attach(points,pin,direction,fanLength=Infinity){
 if(!pin||!direction||points.length<2)return points;
 const size=Math.hypot(...direction);if(size<EPS)return points;const d=direction.map(n=>n/size),origin=points[0],delta=pin.map((n,i)=>n-origin[i]);let end=0;
 for(let i=1;i<points.length;i++){const v=points[i].map((n,j)=>n-origin[j]);if(Math.abs(v[0]*d[1]-v[1]*d[0])>1e-5||v[0]*d[0]+v[1]*d[1]<EPS)break;end=i;}
 if(!end)return[[...pin],...points.slice(1)];
 const available=Math.hypot(points[end][0]-origin[0],points[end][1]-origin[1]),reach=Math.min(available,fanLength),lead=Math.min(5,reach/3),steps=Math.max(8,Math.min(256,Math.ceil(reach/1.5))),out=[];
 for(let i=0;i<=steps;i++){const t=i/steps,at=t*reach,fade=at<=lead?1:1-smooth((at-lead)/(reach-lead));out.push(origin.map((n,j)=>n+d[j]*at+delta[j]*fade));}
 out[0]=[...pin];return[...out,...points.slice(reach<available?end:end+1)];
}
export function conductorTrace(samples,offset,{fromPin,toPin,fromDirection,toDirection,fanLength}={}){
 let points=offsetPolyline(samples,offset);points=attach(points,fromPin,fromDirection,fanLength);points=attach([...points].reverse(),toPin,toDirection,fanLength).reverse();return points;
}
