// A connector fan-in keeps each port normal fixed and shares a straight grid run.
export function leadBundleGeometry(leads,grid){
 const {along,sign}=leads[0],across=1-along;
 const coordinates=leads.map(lead=>lead.port[across]);
 const middle=(Math.min(...coordinates)+Math.max(...coordinates))/2;
 const center=Math.round(middle/grid)*grid;
 const radius=Math.max(...leads.map(lead=>lead.radius));
 const join=Math.ceil(Math.max(...leads.map(lead=>sign*lead.port[along]+radius))/grid)*grid;
 const split=Math.floor(Math.min(...leads.map(lead=>sign*lead.turn[along]-2*radius))/grid)*grid;
 const spacing=Math.ceil(2*radius/grid)*grid;
 const tiers=coordinates.map(lane=>coordinates.filter(other=>
  (other-center)*(lane-center)>0&&Math.abs(other-center)<Math.abs(lane-center)).length);
 if(split-join-2*Math.max(...tiers)*spacing<Math.max(grid,2*radius))return null;
 const point=(depth,lane)=>along===0?[sign*depth,lane]:[lane,sign*depth];
 return {center,points:coordinates.map((lane,i)=>{
  if(lane===center)return [point(join,center)];
  const inset=tiers[i]*spacing;
  return [point(join+inset,lane),point(join+inset,center),
   point(split-inset,center),point(split-inset,lane)];
 })};
}
