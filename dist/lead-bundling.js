// A connector fan-in keeps each port normal fixed and shares a straight grid run.
export function leadBundleGeometry(leads,grid){
 const {along,sign}=leads[0],across=1-along;
 const coordinates=leads.map(lead=>lead.port[across]);
 const middle=(Math.min(...coordinates)+Math.max(...coordinates))/2;
 const center=Math.round(middle/grid)*grid;
 const radius=Math.max(...leads.map(lead=>lead.radius));
 const join=Math.ceil(Math.max(...leads.map(lead=>sign*lead.port[along]+radius))/grid)*grid;
 const split=Math.floor(Math.min(...leads.map(lead=>sign*lead.turn[along]-radius))/grid)*grid;
 const point=(depth,lane)=>along===0?[sign*depth,lane]:[lane,sign*depth];
 const existingTurn=sign*leads[0].turn[along];
 // When all the wires turn onto the same run, feed that turn directly.
 const direction=Math.sign((leads[0].next?.[across]??center)-center);
 if(direction&&existingTurn-join>=Math.max(grid,2*radius)&&leads.every(lead=>
  lead.next&&Math.abs(sign*lead.turn[along]-existingTurn)<1e-6&&
  Math.abs(lead.next[along]-lead.turn[along])<1e-6&&
  (lead.next[across]-center)*direction>radius&&
  (lead.next[across]-lead.turn[across])*direction>0)){
  return {center,reuseTurn:true,points:coordinates.map(lane=>[
   ...(lane===center?[]:[point(join,lane),point(join,center)]),point(existingTurn,center)
  ])};
 }
 const spacing=Math.ceil(radius/grid)*grid;
 const tiers=coordinates.map(lane=>coordinates.filter(other=>
  (other-center)*(lane-center)>0&&Math.abs(other-center)<Math.abs(lane-center)).length);
 if(split-join-2*Math.max(...tiers)*spacing<Math.min(grid,2*radius)){
  // Short leads can share the run until their individual transverse exit.
  // Their old first turn is replaced, not approached through a return dogleg.
  if(leads.some(lead=>!lead.next||sign*lead.turn[along]-join<grid/2||
   Math.abs(lead.next[along]-lead.turn[along])>1e-6))return null;
  return {center,reuseTurn:true,points:leads.map((lead,i)=>[
   ...(coordinates[i]===center?[]:[point(join,coordinates[i]),point(join,center)]),
   point(sign*lead.turn[along],center)
  ])};
 }
 return {center,points:coordinates.map((lane,i)=>{
  if(lane===center)return [point(join,center)];
  const inset=tiers[i]*spacing;
  return [point(join+inset,lane),point(join+inset,center),
   point(split-inset,center),point(split-inset,lane)];
 })};
}
