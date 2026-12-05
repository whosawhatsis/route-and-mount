const EPS=1e-6;
const finiteXY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function resolveNode(node,boards){if(!node||!Number.isFinite(node.x)||!Number.isFinite(node.y)||!['waypoint','via'].includes(node.type))throw Error('Route points must be finite waypoints or board pass-throughs.');if(node.type!=='via')return[node.x,node.y];const board=boards.find(b=>b.id===node.board);if(!board||!Number.isFinite(board.x)||!Number.isFinite(board.y))throw Error(`Route pass-through board "${node.board}" does not exist.`);return[board.x+node.x,board.y+node.y];}
function ownershipBoundary(nodes,index){const node=nodes[index];for(const neighbor of[nodes[index-1],nodes[index+1]]){if(!neighbor||neighbor.type==='via'&&node.board===undefined)continue;if((node.board!==undefined||neighbor.board!==undefined)&&node.board!==neighbor.board)return true;}return false;}
/** Remove redundant ordinary route nodes without changing breaks, vias or reversals. */
export function simplifyRoutePoints(wire,fromXY,toXY,boards=[]){
 if(!finiteXY(fromXY)||!finiteXY(toXY))throw Error('Route simplification needs finite source and destination XY coordinates.');
 const nodes=wire.points||[];if(!Array.isArray(nodes))throw Error('Route points must be an array.');
 const coordinates=nodes.map(n=>resolveNode(n,boards)),breaks=wire.breaks||[];if(!Array.isArray(breaks)||breaks.some(i=>!Number.isInteger(i)||i<0||i>nodes.length))throw Error('Route breaks must refer to valid route segments.');
 const remaining=[...nodes],positions=[...coordinates];let remapped=[...breaks],removed=0,index=0;
 while(index<remaining.length){
  const node=remaining[index];if(node.type==='via'||remapped.includes(index)||remapped.includes(index+1)||ownershipBoundary(remaining,index)){index++;continue;}
  const a=index?positions[index-1]:fromXY,b=positions[index],c=index+1<positions.length?positions[index+1]:toXY,u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],first=Math.hypot(...u),second=Math.hypot(...v),duplicate=first<=EPS||second<=EPS,collinear=Math.abs(u[0]*v[1]-u[1]*v[0])<=EPS*Math.max(1,first+second),forward=u[0]*v[0]+u[1]*v[1]>0;
  if(!duplicate&&!(collinear&&forward)){index++;continue;}
  remaining.splice(index,1);positions.splice(index,1);remapped=remapped.map(edge=>edge>index?edge-1:edge);removed++;index=Math.max(0,index-1);
 }
 if(removed){wire.points=remaining;if(wire.breaks!==undefined||remapped.length)wire.breaks=remapped;delete wire.routing;delete wire.routeFailed;delete wire.routeDiagnostic;}
 return{removed,wire};
}
