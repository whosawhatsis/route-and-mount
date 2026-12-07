// Waypoint XY is global even when waypoint.board records its physical owner.
const EPS=1e-7;
function pointSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy,t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function contains(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(pointSegment(p,a,b)<EPS)return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function onBoard(point,board){const p=[point.x-(board.x||0),point.y-(board.y||0)],outline=board.outline||[[0,0],[board.width,0],[board.width,board.height],[0,board.height]];return contains(p,outline)&&!(board.holes||[]).some(hole=>contains(p,hole));}
const clear=owner=>{delete owner.routing;delete owner.routeFailed;delete owner.routeDiagnostic;};
/** Mutates and returns project. Vias remain board-local; ordinary waypoint XY stays global. */
export function moveBoardWithRoutes(project,boardId,x,y){
 const board=project.boards?.find(b=>b.id===boardId);if(!board)throw Error(`Board "${boardId}" does not exist.`);if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Board position must be finite XY coordinates.');
 const dx=x-board.x,dy=y-board.y;if(!dx&&!dy)return project;
 const parts=new Map(project.parts.map(p=>[p.id,p])),boardIds=new Set(project.boards.map(b=>b.id)),partBoard=end=>parts.get(end?.part)?.board,entries=[],clearOwners=new Set(),harnessMarkers=[];
 const add=(points,owner,endBoards=[],knownBoard)=>{if(!Array.isArray(points))return;const preferred=[...new Set(endBoards.filter(Boolean))];entries.push({points,owner,preferred,knownBoard});if(preferred.includes(boardId)||knownBoard===boardId)clearOwners.add(owner);};
 for(const wire of project.wires||[]){const from=partBoard(wire.from),to=partBoard(wire.to);add(wire.points,wire,[from,to]);
  if(wire.harness){for(const [section,local] of [['from',from],['to',to]]){add(wire.harness[section+'Points'],wire,[local],local);if(local===boardId)harnessMarkers.push([wire.harness,section+'Routing']);}}
  if(wire.bankBreakout){const breakout=wire.bankBreakout,local=parts.get(breakout.bank)?.board||(breakout.direction==='from'?from:to);add(breakout.points,breakout,[local],local);if(local===boardId)clearOwners.add(wire);}
 }
 for(const stub of project.externalConnections||[]){const local=partBoard(stub.localBank)||partBoard(stub.local);if(stub.breakout){add(stub.breakout.points,stub.breakout,[local],local);if(local===boardId)clearOwners.add(stub);}}
 for(const trunk of project.trunks||[]){const from=parts.get(trunk.fromBank)?.board,to=parts.get(trunk.toBank)?.board;add(trunk.points,trunk,[from,to]);if(trunk.inlineOriginalPoints)add(trunk.inlineOriginalPoints,trunk,[from,to]);}
 // Check imported explicit ownership before changing any coordinate or owner metadata.
 for(const {points} of entries)for(const point of points){if(!point||point.type==='via')continue;if(!Number.isFinite(point.x)||!Number.isFinite(point.y))throw Error('Route waypoints need finite global XY coordinates.');if(point.board!==undefined&&point.board!==null&&(typeof point.board!=='string'||!boardIds.has(point.board)))throw Error(`Waypoint refers to unknown board "${point.board}".`);}
 const moved=new WeakSet();
 for(const {points,owner,preferred,knownBoard} of entries){
  for(const point of points){
   if(point.type==='via'){if(point.board===boardId)clearOwners.add(owner);continue;}
   let ownership;
   if(knownBoard)ownership=knownBoard; // Physical harness legs stay with their board, including off-outline spans.
   else if(point.board!==undefined)ownership=point.board;
   else if(preferred.length===1)ownership=preferred[0];
   else {const candidates=project.boards.filter(b=>onBoard(point,b));ownership=preferred.find(id=>candidates.some(b=>b.id===id))||candidates[0]?.id||null;}
   point.board=ownership;
   if(ownership===boardId){if(!moved.has(point)){point.x+=dx;point.y+=dy;moved.add(point);}clearOwners.add(owner);}
  }
 }
 board.x=x;board.y=y;for(const owner of clearOwners)clear(owner);for(const [owner,key] of harnessMarkers)delete owner[key];return project;
}
