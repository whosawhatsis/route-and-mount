import {contains,intersects,pointSegment} from './geometry.js?v=64';

const error=()=>new Error('The kerf would collapse or intersect a contour. Reduce the kerf or check the drawing for narrow features.');
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const edges=points=>points.map((a,i)=>[a,points[(i+1)%points.length]]);
const area=points=>edges(points).reduce((sum,[a,b])=>sum+cross(a,b),0)/2;

// Offset the supporting lines and intersect neighbors. The signed area
// determines the outside, independent of the winding used by the CAD tool.
function offset(points,amount){
 const winding=Math.sign(area(points));
 if(!winding)throw error();
 const normals=edges(points).map(([a,b])=>{
  const x=b[0]-a[0],y=b[1]-a[1],length=Math.hypot(x,y);
  if(!length)throw error();
  return [winding*y/length,-winding*x/length];
 });
 const result=points.map(([x,y],i)=>{
  const a=normals[(i+normals.length-1)%normals.length],b=normals[i];
  const denominator=1+a[0]*b[0]+a[1]*b[1];
  if(denominator<.02)throw error();
  return [x+amount*(a[0]+b[0])/denominator,y+amount*(a[1]+b[1])/denominator];
 });
 if(Math.sign(area(result))!==winding)throw error();
 const segments=edges(result),original=edges(points);
 for(const [i,[a,b]] of segments.entries()){
  const [u,v]=original[i];
  if((b[0]-a[0])*(v[0]-u[0])+(b[1]-a[1])*(v[1]-u[1])<=0)throw error();
  for(let j=i+2;j<segments.length;j++){
   if(i===0&&j===segments.length-1)continue;
   const [c,d]=segments[j];
   if(Math.max(a[0],b[0])+1e-7<Math.min(c[0],d[0])||Math.max(c[0],d[0])+1e-7<Math.min(a[0],b[0])||
      Math.max(a[1],b[1])+1e-7<Math.min(c[1],d[1])||Math.max(c[1],d[1])+1e-7<Math.min(a[1],b[1]))continue;
   if(intersects(a,b,c,d)||pointSegment(a,c,d)<1e-7||pointSegment(c,a,b)<1e-7)throw error();
  }
  // A narrow neck can disappear even if the offset edges still run forward.
  if(amount<0&&(!contains(a,points)||original.some(([c,d])=>pointSegment(a,c,d)<-amount-1e-7)))throw error();
 }
 return result;
}

export function laserCuts(items,kerf){
 if(!Number.isFinite(kerf)||kerf<0||kerf>5)throw Error('Enter the full laser kerf in millimeters, from 0 to 5.');
 const cuts=[];
 for(const item of items){
  if(item.layer.startsWith('COMPONENT_')||item.layer.startsWith('CHANNEL_'))continue;
  if(item.text!==undefined)cuts.push(item);
  else if(item.d){
   if(item.d<=kerf)throw Error('The kerf is wider than a hole. Reduce the kerf or enlarge the hole.');
   cuts.push({...item,d:item.d-kerf});
  }else{
   const amount=item.layer==='BOARD_OUTLINE'?kerf/2:-kerf/2;
   cuts.push({...item,points:kerf?offset(item.points,amount):item.points});
  }
 }
 // Keep internal cuts ahead of the perimeter for cutters using file order.
 return [...cuts.filter(p=>p.layer!=='BOARD_OUTLINE'),...cuts.filter(p=>p.layer==='BOARD_OUTLINE')];
}
