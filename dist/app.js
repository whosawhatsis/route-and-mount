import {electricalChecks} from './electrical-checks.js?v=2';
import {assemblyTable,boardScope} from './assembly-sheet.js?v=1';
import {placementDiagram,printPlacement} from './placement-diagram.js?v=6';
import {laminate,defaultChannelWidth} from './laminate.js?v=7';
import {cadGeometry,validPath} from './cad-source.js?v=9';
import {fabrication,fabricationDxf,fabricationSvg} from './fabrication.js?v=10';
import {installGithubPilot} from './github-pilot.js?v=5';
import {readLocalProjects,storeLocalProject} from './local-projects.js?v=1';
import {drillHoles,fasteners,mountingHoles,readMountPattern,validateMounting} from './mounting.js?v=11';
import {applyBatteryFeed,batteryFeed,batteryConnectorGauges} from './battery-feeds.js?v=3';
import {bundleRadiusOverrides} from './bundle-radius.js?v=51';
import {leadBundleGeometry} from './lead-bundling.js?v=43';
import {replacementPorts,replacePart} from './replace-part.js?v=43';
import {addInlineConnector,applyLaneOrder,bundleHit,setLaneOrder,slideInlineConnector,reshapeInlineConnector,changeBundlePointType,syncBundlePoints} from './inline-bundles.js?v=62';
import {rectilinearLanes,snapBundleCoordinate,bundleLaneSign} from './rectilinear-lanes.js?v=51';
import {minimumGauge,gaugeAllowed,selectFuse,protectionType,fuseAppearance} from './fuse-rules.js?v=13';
import {moveWireEnd,relocateWireEnd,terminationError,endpointOccupants} from './endpoint-editing.js?v=65';
import {conductorTrace,fanThroughInlineBank} from './conductor-geometry.js?v=65';
import {moveCorner} from './corner-editing.js?v=37';
import {equivalentPorts,swapEquivalentPort} from './port-swaps.js?v=22';
import {rawDefinition} from './custom-parts.js?v=12';
import {twistedPairGeometry} from './twisted-pair.js?v=12';
import {rotationRingRadius,rotationAtPointer,nextRotationSnap} from './rotation.js?v=12';
import {attachPartToBoard} from './board-placement.js?v=23';
import {collapseRouteLoops,insertIntent,materializeRouteRun,moveRouteWithParts,simplifyRoutePoints} from './route-editing.js?v=55';
import {eraseRouteLoops,snapRouteCorner} from './route-loops.js?v=1';
import {completeCopiedTrunks} from './board-duplication.js?v=37';
import {moveBoardWithRoutes,rotateBoardWithRoutes} from './board-routing.js?v=61';
import {findWireBundles} from './wire-bundles.js?v=25';
import {installModuleUI,renderExternalList} from './module-ui.js?v=35';
import {canCapabilities,validateCANSettings,canIdIssues,canNetworks,syncCANSettings,canBadgePositions,motorUsesPWM} from './can-devices.js?v=18';
import {makeHarnessExample} from './harness-example.js?v=22';
import {canUsePowerpole,circuitBreakouts,createTrunk,reorderTrunk,updateTrunkCircuits,detachTrunk,validateHarnesses} from './harness.js?v=51';
import {harnessRoutePlan,harnessWirePieces} from './harness-routing.js?v=64';
import {installHarnessUI,renderTrunkList,trunkInspector,renderBankArt,renderTrunkSVG,trunkRoute,powerpoleContacts,matingPose,renderTrunkLabelSVG,trunkLabelAnchor,trunkLabelPlacement} from './harness-ui.js?v=67';
import {connectorGlyphSVG,connectorType,connectorLegend} from './connector-symbols.js?v=15';
import {prepopulatePower} from './power-policies.js?v=13';
import {library,kinds,demo,definition} from './library.js?v=73';
import {rectangle,bounds,contains,overlap,fits,transform,length,pointSegment,parseDXF,validateProject as validateLayout} from './geometry.js?v=64';
import {routePlan,wireSpec,roundedRoute,offsetPolyline,resolveNode} from './routing.js?v=64';
import {nearestEdgeDirection,portExitDirections,autorouteProject,handRouteConflict} from './orthogonal.js?v=66';
import {renderComponentArt,renderFixedJumper,distributionProtectionArt} from './component-art.js?v=72';
import {makeExample} from './examples.js?v=26';
import {reassignClassOutputs,portsCompatible} from './connections.js?v=55';
import {registerAgentTools} from './agent-control.js?v=68';
import {parseSVG} from './import-svg.js?v=22';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),id=()=>crypto.randomUUID();
import {migratePdhChannelNumbering} from './rev-footprints.js?v=14';
function validateProject(data,parts){
 const validated=validateLayout(data,parts);
 for(const part of validated.parts)validateMounting(part.mounting);
 validated.pdhChannelNumbering=1;
 return syncCANSettings(validated,parts);
}
let project=validateProject(makeExample('basic-swerve').project,library),selected=null,tool='select',placing=null,draft=null,drag=null,view=[-65,-65,892,587],history=[],future=[],tab='parts',units=localStorage.getItem('fw-units')||'in',layer='both',viaMode=false,reconnecting=null,pickupRollback=null,saveTimer,wireSection='from',wireBundles=[],routingBundles=[],routingReferences=[],sharedBendRadii=new Map(),lastRoutePointTap=null,lastBundleTap=null,lastWireTap=null;
let projectId,projectDirty=false;
try{
 const stored=readLocalProjects(localStorage);
 const entry=stored.projects.find(item=>item.id===stored.active);
 if(entry)project=validateProject(migratePdhChannelNumbering(entry.project),library);
 projectId=entry?.id||'first-project';
 storeLocalProject(localStorage,projectId,project);
}catch(error){
 // A failed write still leaves the restored layout available for download.
 $('#save-state').textContent=projectId?'Local storage unavailable':'Could not restore local design';
}
$('#units').value=units;
const svg=$('#canvas'),factor=()=>units==='in'?25.4:1,fmt=n=>`${(n/factor()).toFixed(units==='in'?2:1)} ${units}`,inputNum=n=>(n/factor()).toFixed(3).replace(/\.?0+$/,''),snap=n=>$('#snap').checked?Math.round(n/Number($('#grid').value))*Number($('#grid').value):n;
const boardBy=id=>project.boards.find(b=>b.id===id),partBy=id=>project.parts.find(p=>p.id===id),wireBy=id=>project.wires.find(w=>w.id===id);
function chosen(){return selected?(selected.kind==='wires'?project.wires.filter(w=>selected.wires.includes(w.id)):selected.kind==='parts'?project.parts.filter(p=>selected.ids.includes(p.id)):selected.kind==='part'?partBy(selected.id):selected.kind==='board'?boardBy(selected.id):selected.kind==='bundle'?wireBundles.find(b=>b.id===selected.id):selected.kind==='trunk'?(project.trunks||[]).find(t=>t.id===selected.id):wireBy(selected.id)):null;}
function snapshot(){history.push(JSON.stringify(project));if(history.length>60)history.shift();future=[];}
function flushProjectSave(){
 if(!projectDirty)return;
 clearTimeout(saveTimer);saveTimer=undefined;
 try{
  if(!projectId)throw Error('Local project storage could not be opened.');
  storeLocalProject(localStorage,projectId,pickupRollback||project);
  projectDirty=false;
  $('#save-state').textContent='Saved on this device';
 }catch(error){
  $('#save-state').textContent='Local save failed · download a copy';
  throw error;
 }
}
function save(){
 if(pickupRollback)return;
 projectDirty=true;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(()=>{try{flushProjectSave();}catch{/* Status is shown in the header. */}},150);
}
window.addEventListener?.('pagehide',()=>{try{flushProjectSave();}catch{/* Keep the existing autosave. */}});
function update(){for(const w of project.wires)applyBatteryFeed(project,w);syncBundlePoints(project,portPosition);prepopulatePower(project,library);syncCANSettings(project,library);save();render();}
function toast(message){const el=$('#toast');el.textContent=message;el.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.style.display='none',4500);}
function status(message){$('#status').textContent=message;}
function globalPart(p){const b=boardBy(p.board);return{x:b.x+p.x,y:b.y+p.y};}
function portPosition(end){const p=partBy(end.part),def=definition(p),port=def.ports.find(t=>t.id===end.port);if(!port)return null;const g=globalPart(p);return transform([port.x,port.y],g.x,g.y,p.angle);}
function contactPositions(end){const p=partBy(end.part),t=definition(p).ports.find(t=>t.id===end.port),g=globalPart(p);return t?.pins?.map(pin=>transform([pin.x,pin.y],g.x,g.y,p.angle));}
function routeEditor(w,section=wireSection){
 if(w.bankBreakout&&!w._sectionView){const b=w.bankBreakout,a=b.direction==='from',bank={part:b.bank,port:b.port};return{...w,_sectionView:true,_owner:w,harness:undefined,bankBreakout:undefined,from:a?w.from:bank,to:a?bank:w.to,get points(){return b.points;},set points(v){b.points=v;},get breaks(){return b.breaks;},set breaks(v){b.breaks=v;},get routing(){return b.routing;}};}
 if(!w.harness||w._sectionView)return w;
 const ends=circuitBreakouts(project,w),a=section==='from';
 return{...w,_sectionView:true,_owner:w,harness:undefined,from:a?w.from:ends.to,to:a?ends.from:w.to,
 get points(){return w.harness[section+'Points'];},set points(v){w.harness[section+'Points']=v;},
 get breaks(){return w.harness[section+'Breaks'];},set breaks(v){w.harness[section+'Breaks']=v;},
 get routing(){return w.harness[section+'Routing'];},set routing(v){w.harness[section+'Routing']=v;}};
}
function clearRoute(w){w=w._owner||w;delete w.routing;delete w.routeFailed;delete w.routeDiagnostic;if(w.bankBreakout)delete w.bankBreakout.routing;if(w.harness){delete w.harness.fromRouting;delete w.harness.toRouting;}}
function wirePoints(w,section=wireSection){w=routeEditor(w,section);return[portPosition(w.from),...w.points.map(n=>resolveNode(n,project.boards)),portPosition(w.to)];}
function portDirection(end,toward){
 const p=partBy(end.part),d=definition(p),t=d.ports.find(t=>t.id===end.port);
 return t?transform(portExitDirections(t,d,p.angle,portPosition(end),toward)[0],0,0,p.angle):[0,0];
}
function wireDirection(w,end){
 const from=end==='from',node=from?w.points[0]:w.points.at(-1);
 return portDirection(w[end],node?resolveNode(node,project.boards):portPosition(w[from?'to':'from']));
}
function pending(w){return !portPosition(w.from)||!portPosition(w.to);}
function inlineStations(w){
 const stations=new Map();
 for(const n of w.points??[]){
  if(!n.bundlePoint||stations.has(n.bundlePoint))continue;
  const bank=partBy(n.bundlePoint);
  if(bank?.bank?.connectionType!=='powerpole'||!bank.inlineConnector?.wireIds.includes(w.id)||bankTrunk(bank.id))continue;
  const d=definition(bank),axis=d.housingVertical?[1,0]:[0,1];
  stations.set(bank.id,{direction:transform(axis,0,0,bank.angle),clearance:(d.housingVertical?d.w:d.h)/2+2});
 }
 return stations;
}
function rawPlan(w,cornerRadii){if(w.routeFailed&&!w.points?.length&&!w.harness&&!w.bankBreakout)return{runs:[],segments:[],violations:[],spec:wireSpec(w),unknown:true,knownLength:0,unrouted:true};if(w.bankBreakout){const e=routeEditor(w);if(portPosition(e.from)&&portPosition(e.to)){const p=routePlan(e,portPosition(e.from),portPosition(e.to),project.boards,partBy(e.from.part).side||'front',partBy(e.to.part).side||'front',{fromDirection:wireDirection(e,'from'),toDirection:wireDirection(e,'to'),grid:Number($('#grid').value),project,library,cornerRadii});p.unknown=true;p.runs.forEach(r=>{r.fromEndpoint=e.from;r.toEndpoint=e.to;r.pointCount=e.points.length;});return p;}}if(w.harness&&!pending(w))return harnessRoutePlan(project,w,library,{cornerRadii,grid:Number($('#grid').value)});if(pending(w))return{runs:[],segments:[],violations:[],spec:wireSpec(w),unknown:true,knownLength:0,pending:true};return routePlan(w,portPosition(w.from),portPosition(w.to),project.boards,partBy(w.from.part).side||'front',partBy(w.to.part).side||'front',{fromDirection:wireDirection(w,'from'),toDirection:wireDirection(w,'to'),grid:Number($('#grid').value),project,library,cornerRadii,stations:inlineStations(w)});}
function unbundledPlan(w){return rawPlan(w);}
function plan(w){const original=unbundledPlan(w);if(!routingBundles.length||!original.runs.length)return original;let delta=0;const p={...original,runs:original.runs.map(run=>{if(run.blocked)return run;const laneRadii=new Map(),controls=rectilinearLanes(w.id,run.controlPoints||run.points,routingBundles,{side:run.side,referenceRoutes:routingReferences,sharedRadii:sharedBendRadii.get(w.id),laneRadii,minimumRadius:original.spec.centerRadius});if(controls.length>1008)return run;const lane=run.controls?.some(c=>c.bankStation)?controls:eraseRouteLoops(controls.map(point=>({point})),{preserveStart:true,preserveEnd:true}).entries.map(e=>e.point);const curve=roundedRoute(lane,original.spec.centerRadius,{cornerRadii:laneRadii,side:run.side});if(curve.violations.length&&!run.violations.length)return run;delta+=curve.length-run.length;return{...run,...curve,laneControls:lane,controls:run.controls,controlPoints:run.controlPoints,sourceIndices:run.sourceIndices,routingWarnings:[...(run.routingWarnings||[]),...curve.violations.map(()=> 'Bundle needs more room for its minimum-radius rectilinear lane corners.')]};})};p.knownLength+=delta;p.violations=p.runs.flatMap(run=>run.violations);return p;}
function lengthLabel(w){if(w.routeFailed&&!w.points?.length&&!w.harness&&!w.bankBreakout)return 'Unrouted · hand routing required';if(w.bankBreakout)return 'Copied breakout · new trunk required';if(pending(w))return 'Unassigned output · autoroute to assign';const p=plan(w);return (p.unknown?'Known runs: ':'Plan: ')+fmt(p.knownLength)+(p.unknown?' + unknown':'');}
function sideClass(side){return side==='back'?'back-side':'';}
function sideOpacity(side){return layer==='both'||layer===side?1:.16;}
function viaNodes(){return project.wires.flatMap(w=>(w.harness?[...w.harness.fromPoints,...w.harness.toPoints]:w.bankBreakout?w.bankBreakout.points:w.points).filter(n=>n.type==='via')).concat((project.externalConnections||[]).flatMap(s=>(s.breakout?.points||[]).filter(n=>n.type==='via')));}
function circlePoly(x,y,d){return Array.from({length:32},(_,i)=>[x+Math.cos(i*Math.PI/16)*d/2,y+Math.sin(i*Math.PI/16)*d/2]);}
function insertNode(w,index,node){clearRoute(w);w=routeEditor(w);w.points.splice(index,0,node);w.breaks=(w.breaks||[]).flatMap(i=>i<index?[i]:i===index?[i,i+1]:[i+1]);}
function removeNode(w,index){clearRoute(w);w=routeEditor(w);w.points.splice(index,1);w.breaks=[...new Set((w.breaks||[]).map(i=>i>index?i-1:i))];}
function boardAt(pos,allowCutouts=false){return project.boards.findLast(b=>contains([pos[0]-b.x,pos[1]-b.y],b.outline)&&(allowCutouts||!b.holes.some(h=>contains([pos[0]-b.x,pos[1]-b.y],h))));}
function placementBoard(point){
 const inside=boardAt(point);
 if(inside)return inside;
 let nearest,min=Infinity;
 for(const board of project.boards){
  const local=[point[0]-board.x,point[1]-board.y];
  const distance=Math.min(...board.outline.map((a,i)=>pointSegment(local,a,board.outline[(i+1)%board.outline.length])));
  if(distance<min){nearest=board;min=distance;}
 }
 return nearest;
}
function addVia(pos){const b=boardAt(pos,true);if(!b){toast('Choose a pass-through position on a board.');return;}
 const node={type:'via',board:b.id,x:snap(pos[0]-b.x),y:snap(pos[1]-b.y),diameter:12};
 if(draft){draft.points.push(node);viaMode=false;draft.side=draft.side==='front'?'back':'front';$('#layer').value=layer=draft.side;render();status('Pass-through added. Continue routing on the '+draft.side+'.');}
 else if(selected?.kind==='wire'){snapshot();const w=routeEditor(chosen()),pts=wirePoints(w);let index=0,best=Infinity;for(let i=0;i<pts.length-1;i++){const d=pointSegment(pos,pts[i],pts[i+1]);if(d<best){index=i;best=d;}}insertNode(w,index,node);viaMode=false;update();}else toast('Start or select a route before adding a pass-through.');
}
function partPoly(p,local=false){const def=definition(p),g=local?{x:p.x,y:p.y}:globalPart(p);return (def.outline||rectangle(def.w,def.h)).map(q=>transform(q,g.x,g.y,p.angle));}
function checkCircuitName(w){
 return [w.from,w.to].map(end=>{
  const part=partBy(end.part),port=definition(part).ports.find(p=>p.id===end.port);
  return `${part.name}${port?' / '+port.label:''}`;
 }).join(' → ');
}
let activeIssue=null,layoutIssues=[],isolatedBoard=null;
function issues(){
 const list=canIdIssues(project,library).map(i=>({ids:i.partIds,message:i.message}));
 list.push(...electricalChecks(project,library));
 for(const p of project.parts){
  const b=boardBy(p.board);
  if(!p.inlineConnector&&[...b.holes,...viaNodes().filter(n=>n.board===b.id).map(n=>circlePoly(n.x,n.y,n.diameter))].some(h=>overlap(partPoly(p,true),h)))
   list.push({ids:[p.id],message:`${p.name} overlaps a cutout or pass-through on ${b.name}.`});
 }
 for(let i=0;i<project.parts.length;i++)for(let j=i+1;j<project.parts.length;j++){
  const a=project.parts[i],b=project.parts[j];
  if((a.side||'front')===(b.side||'front')&&overlap(partPoly(a),partPoly(b)))list.push({ids:[a.id,b.id],message:`${a.name} overlaps ${b.name}.`});
 }
 for(const w of project.wires){
  const name=checkCircuitName(w);
  const add=(message,markers,section)=>list.push({wire:w.id,markers,section,message:`${name}: ${message}`});
  if(w.routeFailed)add(w.routeDiagnostic||'Needs manual routing.');
  if(pending(w)){add('output is unassigned. Autoroute to assign an eligible connector.',[portPosition(w.to)].filter(Boolean));continue;}
  for(const end of[w.from,w.to]){
   const p=partBy(end.part);
   if(definition(p).ports.find(t=>t.id===end.port)?.unresolved)add('obsolete schematic connector; reconnect this endpoint.',[portPosition(end)].filter(Boolean));
  }
  const p=plan(w);
  for(const section of w.harness?['from','to']:[undefined]){
   const runs=p.runs.filter(run=>run.section===section||!w.harness);
   const warnings=new Set(runs.flatMap(run=>run.routingWarnings||[]));
   for(const message of warnings){
    if(!message.startsWith('Rotated connector exit')&&!message.startsWith('Bundle needs more room for its minimum-radius'))add(message,undefined,section);
   }
   const violations=runs.flatMap(run=>run.violations.map(v=>v.point||(run.laneControls||run.controlPoints)[v.controlIndex??v.index]));
   if(violations.length)add(`${violations.length} bend(s) below the selected minimum radius.`,violations.filter(Boolean),section);
  }
  if(p.sideMismatch)add('destination is on the other side; add or remove a pass-through.',[portPosition(w.to)].filter(Boolean));
  for(const n of (w.harness?[...w.harness.fromPoints,...w.harness.toPoints]:w.points).filter(n=>n.type==='via')){
   const b=boardBy(n.board),poly=circlePoly(n.x,n.y,n.diameter),markers=[resolveNode(n,project.boards)];
   if(!fits(poly,b.outline))add('pass-through is too close to the board edge.',markers);
   const spec=wireSpec(w);
   if(n.diameter<spec.od*spec.count+spec.gap*(spec.count-1))add('pass-through is narrower than the wire bundle.',markers);
  }
 }
 for(const t of project.trunks||[]){
  const route=trunkRoute(project,t,{library,grid:Number($('#grid').value)});
  if(route.violations.length)list.push({trunk:t.id,markers:route.violations.map(v=>v.point).filter(Boolean),message:`${t.name}: ${route.violations.length} trunk bend(s) below the selected minimum radius.`});
  for(const warning of route.warnings)list.push({trunk:t.id,message:`${t.name}: ${warning}`});
 }
 return list;
}
function issueGeometry(issue){
 const outlines=(issue.ids||[]).map(id=>partPoly(partBy(id))),paths=[],points=outlines.flat();
 const markers=[...(issue.markers||[])];
 if(issue.trunk){
  const route=trunkRoute(project,issue.trunk,{library,grid:Number($('#grid').value)});
  paths.push(route.curve.path);points.push(...route.controlPoints);
 }
 if(issue.wire){
  const w=wireBy(issue.wire),ends=[portPosition(w.from),portPosition(w.to)].filter(Boolean);
  if(issue.reference)markers.push(...ends);
  if(!pending(w)&&!w.routeFailed){
   const p=plan(w);
   for(const run of p.runs){paths.push(run.path);points.push(...(run.laneControls||run.controlPoints||run.points));}
   for(const seg of p.segments.filter(s=>s.broken)){paths.push(`M${seg.from} L${seg.to}`);points.push(seg.from,seg.to);}
  }else if(ends.length===2){
   paths.push(`M${ends[0]} L${ends[1]}`);points.push(...ends);
  }
  if(!points.length&&!markers.length)markers.push(...ends);
 }
 return {paths:[...outlines.map(poly=>svgPath([poly])),...paths],markers,points};
}
function focusIssue(index){
 const issue=layoutIssues[index];
 if(!issue)return;
 isolatedBoard=null;
 if(issue.wire||issue.trunk){
  selected=issue.wire?{kind:'wire',id:issue.wire}:{kind:'trunk',id:issue.trunk};
  wireSection=issue.section||'from';
  renderInspector();
 }
 if(issue.reference&&!issue.wire&&issue.ids?.length){
  selected={kind:'part',id:issue.ids[0]};
  renderInspector();
 }
 activeIssue={index,message:issue.message};
 const geometry=issueGeometry(issue),points=geometry.markers.length?geometry.markers:geometry.points;
 if(points.length){
  const bb=bounds(points),[x,y,w,h]=view;
  if(bb.minX<x+15||bb.maxX>x+w-15||bb.minY<y+15||bb.maxY>y+h-15){
   const scale=Math.max(1,(bb.maxX-bb.minX+60)/w,(bb.maxY-bb.minY+60)/h);
   view=[(bb.minX+bb.maxX-w*scale)/2,(bb.minY+bb.maxY-h*scale)/2,w*scale,h*scale];
  }
 }
 renderCanvas();
 $('#checks').querySelector(`[data-layout-issue="${index}"]`)?.focus({preventScroll:true});
}
function svgPath(contours){return contours.map(poly=>'M'+poly.map(p=>p.join(',')).join('L')+'Z').join(' ');}
function previewWireEnd(run,port,end,cursor,radius){
 const direction=portDirection(port),axis=Math.abs(direction[0])<1e-6?1:Math.abs(direction[1])<1e-6?0:-1;
 const points=(run.laneControls||run.controlPoints||run.points).map(p=>[...p]);
 if(axis<0||points.length<3||!direction[axis])return run;
 if(end==='to')points.reverse();
 const across=1-axis,start=points[0][across];
 const firstTurn=points.findIndex(p=>Math.abs(p[across]-start)>1e-6)-1;
 if(firstTurn<1)return run;
 for(let i=0;i<=firstTurn;i++)points[i][across]=cursor[across];
 const sign=direction[axis],limit=points[1][axis]-sign*Math.min(radius,Math.abs(points[1][axis]-run.controlPoints.at(end==='from'?0:-1)[axis]));
 points[0][axis]=sign*Math.min(sign*cursor[axis],sign*limit);
 if(end==='to')points.reverse();
 return{...run,...roundedRoute(points,radius)};
}

function inlineContactFans(w,run){
 if(w.harness)return [];
 const fans=[];
 for(const bank of project.parts){
  const index=bank.inlineConnector?.wireIds.indexOf(w.id)??-1;
  if(index<0||bank.bank.connectionType!=='powerpole'||bank.side!==run.side||bankTrunk(bank.id))continue;
  const def=definition(bank),g=globalPart(bank),center=transform([def.w/2,def.h/2],g.x,g.y,bank.angle);
  const horizontal=def.housingVertical,normal=transform(horizontal?[1,0]:[0,1],0,0,bank.angle);
  const tangent=[-normal[1],normal[0]],depth=(horizontal?def.w:def.h)/2;
  const controls=run.controlPoints||run.points;
  const segment=controls.findIndex((b,i)=>{
   if(!i)return false;
   const a=controls[i-1],v=b.map((n,j)=>n-a[j]);
   return Math.abs(v[0]*tangent[0]+v[1]*tangent[1])<.05&&pointSegment(center,a,b)<.05;
  });
  if(segment<1)continue;
  const contacts=powerpoleContacts(project,bank,bank.inlineConnector.slotIds?.[index]??bank.bank.slots[index]?.id,'board');
  const forward=controls[segment].map((n,i)=>n-controls[segment-1][i]);
  if(contacts.length)fans.push({center,normal,tangent,depth,contacts,forward});
 }
 return fans;
}


function surfaceTerminal(end,side){
 const part=partBy(end?.part);
 if(!part||!end.port||(part.side||'front')!==side)return null;
 const def=definition(part),port=def.ports.find(p=>p.id===end.port),outline=def.outline||rectangle(def.w,def.h);
 if(!port)return null;
 const point=[port.x,port.y];
 return contains(point,outline)&&outline.every((a,i)=>pointSegment(point,a,outline[(i+1)%outline.length])>1e-5)?part.id:null;
}

function blockedWireMarkup(w,path,section,active){
 const title=esc(w.name+' · '+(w.routeDiagnostic||'No clear route')+' · Click to select or drag to add a corner');
 return `<g data-wire="${esc(w.id)}" class="wire-group unrouted-wire" data-blocked-route="${section||'from'}">
  <title>${title}</title>
  <path class="route-hit" d="${path}" pointer-events="stroke"/>
  <path d="${path}" fill="none" stroke="${active?'#9be4bc':kinds[w.kind].color}" stroke-width="${active?2:1.5}" stroke-dasharray="3 5" opacity="${active?1:.85}" pointer-events="none"/>
 </g>`;
}

function renderWire(w,bendMarkers,joiningId,surfaces,printSide){
 if(pending(w)&&!w.bankBreakout)return '';
 const active=selected?.kind==='wire'&&selected.id===w.id;
 // Paint dashed hit areas after ordinary wires and bundles, below ports.
 const blocked=surfaces?.blocked&&wireBy(w.id)===w?surfaces.blocked:null;
 if(w.routeFailed&&!w.points?.length&&!w.harness&&!w.bankBreakout){
  const markup=blockedWireMarkup(w,'M'+portPosition(w.from)+' L'+portPosition(w.to),null,active);
  if(!blocked)return markup;
  blocked.push(markup);
  return '';
 }
 const pp=plan(w),spec=pp.spec,selectedWire=selected?.id===w.id||selected?.wires?.includes(w.id)||joiningId===w.id,loose=reconnecting?.wire===w.id?reconnecting:null;
 let out=`<g data-wire="${esc(w.id)}" class="wire-group${loose?' picked-up-wire':''}"><title>${esc(w.name)} · ${w.awg} AWG · ${esc(lengthLabel(w))}</title>`;
 for(const original of pp.runs){
  if(printSide&&(original.blocked||(original.side||'front')!==printSide))continue;
  if(original.blocked){
   const markup=blockedWireMarkup(w,original.path,original.section,active&&(!w.harness||wireSection===original.section));
   if(blocked)blocked.push(markup);
   else out+=markup;
   continue;
  }
  const fromLoose=loose?.end==='from'&&(!original.section||original.section==='from');
  const toLoose=loose?.end==='to'&&(!original.section||original.section==='to');
  const atFrom=fromLoose&&original.startIndex===0,atTo=toLoose&&original.endIndex===(original.pointCount??w.points.length)+1;
  const end=atFrom?'from':atTo?'to':null,run=end&&loose.cursor?previewWireEnd(original,w[end],end,loose.cursor,spec.centerRadius):original;
  const offset=spec.paired?(spec.od+spec.gap)/2:0;
  const parts=surfaces?new Set([
   !atFrom&&run.startIndex===0?surfaceTerminal(run.fromEndpoint||w.from,run.side):null,
   !atTo&&run.endIndex===(run.pointCount??w.points.length)+1?surfaceTerminal(run.toEndpoint||w.to,run.side):null
  ].filter(Boolean)):new Set();
  const surfaceId=parts.size?'surface-wire-'+surfaces.next++:null;
  for(const id of parts){
   if(!surfaces.parts.has(id))surfaces.parts.set(id,[]);
   surfaces.parts.get(id).push(surfaceId);
  }
  out+=`<g class="${sideClass(run.side)}" style="opacity:${printSide?1:sideOpacity(run.side)}"><path class="route-hit" d="${run.path}"/>`;
  if(surfaceId)out+=`<g id="${surfaceId}" class="${sideClass(run.side)}">`;
  if(selectedWire)out+=`<path class="route-selected" d="${run.path}" stroke-width="${spec.od*spec.count+4}"/>`;
  const twist=spec.twisted?twistedPairGeometry(run.samples,{offset,pitch:12}):null;
  const fans=inlineContactFans(w,run);
  const entry=run.fromEndpoint||w.from,exit=run.toEndpoint||w.to;
  const poleDirection=fans[0]?.forward||
   (partBy(entry.part)?.bank?.connectionType==='powerpole'?portDirection(entry):
    partBy(exit.part)?.bank?.connectionType==='powerpole'?portDirection(exit).map(n=>-n):null);
  const stacked=w.kind==='power'&&spec.count===2&&poleDirection;
  const ordering=stacked?(Math.abs(poleDirection[0])>.5?Math.sign(poleDirection[0]):-Math.sign(poleDirection[1])):1;
  const conductorOffset=i=>(i-(spec.count-1)/2)*(spec.od+spec.gap)*ordering;
  const traces=twist?twist.traces:spec.paired?Array.from({length:spec.count},(_,i)=>offsetPolyline(run.samples,conductorOffset(i))):[run.samples];
  for(const i of stacked?[1,0]:traces.keys()){
   let trace=traces[i].map(p=>[...p]);
   const fromPins=!atFrom&&run.startIndex===0?contactPositions(run.fromEndpoint||w.from):null,toPins=!atTo&&run.endIndex===(run.pointCount??w.points.length)+1?contactPositions(run.toEndpoint||w.to):null;
   if(!twist&&(fromPins?.[i]||toPins?.[i])){const attached=conductorTrace(run.samples,conductorOffset(i),{fromPin:fromPins?.[i],toPin:toPins?.[i],fromDirection:portDirection(run.fromEndpoint||w.from),toDirection:portDirection(run.toEndpoint||w.to)});trace.splice(0,trace.length,...attached);}else{if(fromPins?.[i])trace[0]=fromPins[i];if(toPins?.[i])trace[trace.length-1]=toPins[i];}
   for(const fan of fans)trace=fanThroughInlineBank(trace,fan,i);
   traces[i]=trace;
   if(!twist&&(fromPins?.[i]||toPins?.[i])){const path='M'+trace.map(p=>p.join(',')).join(' L');out+=`<path class="conductor-outline" d="${path}" stroke-width="${spec.od+.6}"/><path class="conductor" d="${path}" stroke="${spec.colors[i]}" stroke-width="${spec.od}"/>`;}
   else{const path=trace.map(p=>p.join(',')).join(' ');out+=`<polyline class="conductor-outline" points="${path}" stroke-width="${spec.od+.6}"/><polyline class="conductor" points="${path}" stroke="${spec.colors[i]}" stroke-width="${spec.od}"/>`;}
  }
  if(twist&&!fans.length)for(const crossing of twist.crossings){const points=traces[crossing.over].slice(crossing.fromIndex,crossing.toIndex+1).map(p=>p.join(',')).join(' ');out+=`<g class="twist-crossing" data-over="${crossing.over}" pointer-events="none"><polyline class="twist-crossing-shadow" points="${points}" stroke-width="${spec.od+.6}"/><polyline class="conductor" points="${points}" stroke="${spec.colors[crossing.over]}" stroke-width="${spec.od}"/></g>`;}
  out+=surfaceId?'</g></g>':'</g>';
 }
 for(const seg of pp.segments.filter(s=>s.broken&&!printSide)){const [a,b]=[seg.from,seg.to],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];out+=`<g class="length-break"><path class="route-hit" d="M${a.join(',')} L${b.join(',')}"/><path class="break-guide" d="M${a.join(',')} L${b.join(',')}"/><g transform="translate(${mid.join(' ')})"><rect x="-42" y="-12" width="84" height="24" rx="3"/><path d="M-36,0 l5,-5 l-3,10 l5,-5"/><text x="4" y="3">LENGTH BREAK</text></g><title>Unknown physical span — excluded from route length</title></g>`;}
 for(const run of pp.runs){
  if(layer!=='both'&&layer!==run.side)continue;
  for(const v of run.violations){
   const p=v.point||(run.laneControls||run.controlPoints)[v.controlIndex??v.index];
   if(p)bendMarkers.push({p,id:w.id,section:run.section,name:checkCircuitName(w),actual:v.radius,required:v.required});
  }
 }
 return out+'</g>';
}

function editableWireRuns(w){
 const editable=w.routeFailed?{...w,routeFailed:false}:w;
 return unbundledPlan(editable).runs.filter(run=>!w.harness||run.section===wireSection);
}

function midpointMarkup(a,b,index,trunk,stroke,scale,attributes=''){
 const point=a.point.map((n,i)=>(n+b.point[i])/2);
 const span=length([a.point,b.point]);
 if(span*scale<4)return '';
 const radius=Math.min(span/3,Math.max(3,4/scale));
 return `<g class="route-midpoint" ${attributes}data-${trunk?'trunk-':''}midpoint="${index}" data-x="${point[0]}" data-y="${point[1]}"><circle cx="${point[0]}" cy="${point[1]}" r="${radius}" fill="#1a2734" stroke="${stroke}" stroke-width="1"/><title>Drag to add a routing corner</title></g>`;
}

function bankGripMarkup(bank,scale){
 const d=definition(bank),g=globalPart(bank),offset=Math.max(6,12/scale);
 const horizontal=['left','right'].includes(bank.bank?.face);
 const edge=horizontal?[d.w/2,0]:[d.w,d.h/2];
 const handle=horizontal?[edge[0],-offset]:[edge[0]+offset,edge[1]];
 const center=transform(handle,g.x,g.y,bank.angle),anchor=transform(edge,g.x,g.y,bank.angle);
 const [x,y]=center,gripScale=1/scale;
 return `<path d="M${anchor} L${center}" class="bank-grip-stem"/><g class="bank-grip" data-bank-grip="${esc(bank.id)}" transform="translate(${x} ${y}) scale(${gripScale})"><title>Drag ${esc(bank.name)}</title><rect x="-10" y="-8" width="20" height="16" rx="4"/><path d="M-4 -2H4 M-4 2H4"/></g>`;
}

let spaceHeld=false,spacePanned=false,placementPointer=null,pointerOnCanvas=false;
function previewArt(def,type){
 const art=renderComponentArt(def,type);
 if(art)return art+renderFixedJumper(def);
 const size=Math.min(def.w,def.h);
 return `<path d="${svgPath([def.outline||rectangle(def.w,def.h)])}" fill="#2c3b49" stroke="${esc(def.color)}" stroke-width="${size*.045}"/>${
  def.ports.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="${size*.055}" fill="${kinds[p.kind].color}"/>`).join('')}`;
}
function placementAt(point){
 const def=library[placing],board=placementBoard(point);
 const x=point[0]-def.w/2,y=point[1]-def.h/2;
 return board?{board,x:snap(x-board.x),y:snap(y-board.y)}:{board:null,x,y};
}
function selectionBox(a,b){
 return {x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])};
}

function segmentIntersectsBox(a,b,{x,y,w,h}){
 let start=0,end=1;
 for(const [axis,low,high] of [[0,x,x+w],[1,y,y+h]]){
  const delta=b[axis]-a[axis];
  if(!delta){if(a[axis]<low||a[axis]>high)return false;continue;}
  const u=(low-a[axis])/delta,v=(high-a[axis])/delta;
  start=Math.max(start,Math.min(u,v));end=Math.min(end,Math.max(u,v));
  if(start>end)return false;
 }
 return true;
}

function closestBundleWire(hit,pos){
 const {span,point,direction}=hit,along=Math.abs(direction[0])>=Math.abs(direction[1])?0:1;
 const offset=(pos[1-along]-point[1-along])*bundleLaneSign({...span,axis:along===0?'x':'y',coordinate:point[1-along]},point,routingReferences);
 return span.members.reduce((best,m)=>!best||Math.abs(m.offset-offset)<Math.abs(best.offset-offset)?m:best,null)?.wireId;
}

function sharedCornerEntries(point,side,wireIds,reference){
 const arms=(controls,i)=>{
  const a=controls[i-1].point,b=controls[i+1].point;
  if(Math.abs((a[0]-point[0])*(b[1]-point[1])-(a[1]-point[1])*(b[0]-point[0]))<1e-6)return null;
  return [a,b].map(p=>p.map((n,j)=>Math.sign(Math.round((n-point[j])*1e5))).join(',')).sort().join(';');
 };
 const entries=[];
 for(const w of project.wires){
  if(wireIds&&!wireIds.includes(w.id))continue;
  for(const run of unbundledPlan(w).runs){
   if(run.side!==side)continue;
   const controls=run.controls,controlIndex=controls.findIndex((c,i)=>i>0&&i+1<controls.length&&length([point,c.point])<1e-5);
   if(controlIndex<0)continue;
   const edit=routeEditor(w,run.section||wireSection),node=edit.points[controls[controlIndex].sourceIndex-1];
   if(node?.bundlePoint||node?.type==='via')continue;
   const directions=arms(controls,controlIndex);
   if(directions)entries.push({w,run,controlIndex,directions});
  }
 }
 const match=entries.find(e=>e.w.id===reference)?.directions||entries[0]?.directions;
 return entries.filter(e=>e.directions===match);
}

function moveSharedCorner(gesture,pos){
 if(!gesture.edits){
  snapshot();
  gesture.edits=gesture.entries.map(({w,run,controlIndex})=>{
   const edit=routeEditor(w,run.section||wireSection),control=run.controls[controlIndex];
   const index=control.sourceIndex===null?insertIntent(edit,run,controlIndex,control.point):control.sourceIndex-1;
   edit.points[index].explicit=true;
   const context={fromAnchor:portPosition(edit.from),toAnchor:portPosition(edit.to),
    fromDirection:wireDirection(edit,'from'),toDirection:wireDirection(edit,'to'),minLead:wireSpec(w).centerRadius,grid:Number($('#grid').value)};
   return {w,edit,index,points:structuredClone(edit.points),breaks:[...edit.breaks],context};
  });
 }
 const grid=Number($('#grid').value),target=pos.map(n=>Math.round(n/grid)*grid);
 const delta=pos.map((n,i)=>Math.abs(n-gesture.start[i]));
 for(const axis of [0,1])if(delta[1-axis]>3*delta[axis])target[axis]=gesture.point[axis];
 for(const {w,edit,index,points,breaks,context} of gesture.edits){
  const result=moveCorner(points,index,target,{boards:project.boards,...context});
  clearRoute(w);edit.points=result.points;
  edit.breaks=cornerBreaks(breaks,index,result.index,result.points.length-points.length);
 }
 renderCanvas();
}

function selectedRouteCorners(box){
 const wires=project.wires.flatMap(w=>unbundledPlan(w).runs.flatMap((run,index)=>
  layer!=='both'&&layer!==run.side?[]:run.controls.flatMap((c,i)=>{
   if(i===0||i===run.controls.length-1||!segmentIntersectsBox(c.point,c.point,box))return [];
   const edit=routeEditor(w,run.section||wireSection),node=edit.points[c.sourceIndex-1];
   return node?.type==='via'||node?.bundlePoint||c.generated?[]:[{wire:w.id,run:index,index:i,point:c.point}];
  })));
 const trunks=(project.trunks||[]).flatMap(t=>{
  if(layer!=='both'&&partBy(t.fromBank).side!==layer&&partBy(t.toBank).side!==layer)return [];
  return t.points.flatMap((n,index)=>{
   const point=resolveNode(n,project.boards);
   return n.type!=='via'&&segmentIntersectsBox(point,point,box)?[{trunk:t.id,index,point}]:[];
  });
 });
 return [...wires,...trunks];
}

function partMoveGesture(ids,corners,start){
 const routes=[];
 for(const w of project.wires){
  const members=corners.filter(c=>c.wire===w.id);
  const plan=unbundledPlan(w);
  for(const [index,run] of plan.runs.entries()){
   const edit=routeEditor(w,run.section||wireSection);
   const from=ids.includes(edit.from.part)&&run.startIndex===0?wireDirection(edit,'from'):null;
   const to=ids.includes(edit.to.part)&&run.endIndex===edit.points.length+1?wireDirection(edit,'to'):null;
   const selected=members.filter(c=>c.run===index).map(c=>c.index);
   if((from||to||selected.length)&&run.controls.length>2)
    routes.push({id:w.id,run,from,to,selected,radius:plan.spec.centerRadius});
  }
 }
 return {kind:'move-selection',ids,routes,start,trunkCorners:corners.filter(c=>c.trunk)};
}

function translateSelection(gesture,delta){
 for(const id of gesture.ids){const p=partBy(id);p.x+=delta[0];p.y+=delta[1];}
 for(const {trunk,index} of gesture.trunkCorners){
  const n=project.trunks.find(t=>t.id===trunk)?.points[index];
  if(n){n.x+=delta[0];n.y+=delta[1];}
 }
 for(const {id,run,from,to,selected,radius} of [...gesture.routes].reverse()){
  const w=wireBy(id),edit=routeEditor(w,run.section||wireSection);
  if(edit.points.every(n=>n.explicit)){
   for(const i of selected){
    const n=edit.points[run.controls[i].sourceIndex-1];
    if(n&&!n.bundlePoint){n.x+=delta[0];n.y+=delta[1];}
   }
   clearRoute(w);continue;
  }
  const start=materializeRouteRun(edit,run,1);
  const points=moveRouteWithParts(run.controlPoints,{delta,selected,fromDirection:from,toDirection:to,minLead:radius});
  for(const [i,[x,y]] of points.slice(1,-1).entries())Object.assign(edit.points[start+i],{x,y});
  clearRoute(w);
 }
}

function previewSelectionMove(gesture){
 const saved={project,routingBundles,wireBundles,routingReferences,sharedBendRadii};
 try{
  project=structuredClone(project);translateSelection(gesture,gesture.delta);renderCanvas();
 }finally{({project,routingBundles,wireBundles,routingReferences,sharedBendRadii}=saved);}
}

function boardResizeEdges(b){
 const {minX,minY,maxX,maxY}=bounds(b.outline),id=esc(b.id);
 return [['left',minX,minY,minX,maxY],['right',maxX,minY,maxX,maxY],
  ['top',minX,minY,maxX,minY],['bottom',minX,maxY,maxX,maxY]].map(([edge,x1,y1,x2,y2])=>
  `<line data-resize-board="${id}" data-edge="${edge}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="9" vector-effect="non-scaling-stroke" style="cursor:${x1===x2?'ew':'ns'}-resize"><title>Drag to resize board</title></line>`).join('');
}

function resizeBoard(gesture,pos){
 const {id,edge,start,box}=gesture,board=boardBy(id);
 const x=edge==='left'||edge==='right',axis=x?0:1,min=edge==='left'||edge==='top';
 const field=x?(min?'minX':'maxX'):(min?'minY':'maxY'),other=x?(min?'maxX':'minX'):(min?'maxY':'minY');
 const raw=box[field]+snap(pos[axis]-start[axis]),limit=box[other]+(min?-5:5),value=min?Math.min(raw,limit):Math.max(raw,limit);
 const {minX,minY,maxX,maxY}={...box,[field]:value};
 board.outline=[[minX,minY],[maxX,minY],[maxX,maxY],[minX,maxY]];
 board.width=maxX-minX;board.height=maxY-minY;
 renderCanvas();
}

function portMarking(part,def,port,hasFuse,labels=[]){
 if(port.unresolved)return '';
 const name=port.label.split(' · ')[0];
 const role=port.role==='input'?'IN':port.role==='output'?'OUT':'';
 const label=port.polarity||port.marking||(hasFuse?'':name.length<=12?name:role);
 if(!label)return '';
 const i2c=port.marking&&port.id.startsWith('i2c');
 const [dx,dy]=i2c?[0,1]:port.marking&&(port.dx||port.dy)?[port.dx||0,port.dy||0]:nearestEdgeDirection(port,def);
 const offset=port.polarity?5:def.fixedJumper?12:7;
 const [px,py]=transform([port.x,port.y],0,0,part.angle);
 const [nx,ny]=transform([dx,dy],0,0,part.angle);
 const candidates=[];
 for(const size of [4,3.5,3])for(const extra of [0,4,8])for(const shift of [0,-4,4,-8,8]){
  const depth=offset+Math.abs(nx)*label.length*size*.29+extra;
  const cx=px-nx*depth-ny*shift,cy=py-ny*depth+nx*shift;
  const box={minX:cx-label.length*size*.32,maxX:cx+label.length*size*.32,minY:cy-size*.7,maxY:cy+size*.7};
  candidates.push({cx,cy,box,size,shift,extra,distance:Math.hypot(cx-px,cy-py)+(4-size)*5});
 }
 const overlap=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minY<b.maxY&&a.maxY>b.minY;
 candidates.sort((a,b)=>a.distance-b.distance);
 const chosen=candidates.find(c=>!labels.some(b=>overlap(c.box,b)))||candidates[0];
 labels.push(chosen.box);
 const [x,y]=transform([chosen.cx,chosen.cy],0,0,-part.angle);
 const leader=chosen.shift||chosen.extra?`<path class="port-label-leader" d="M${port.x} ${port.y} L${x} ${y}"/>`:'';
 return `${leader}<text class="port-role" style="font-size:${chosen.size}px" transform="rotate(${-part.angle} ${x} ${y})" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${esc(label)}</text>`;
}

function toggleIsolation(){
 if(isolatedBoard){
  isolatedBoard=null;
  fitView();
  return;
 }
 const board=selected?.kind==='board'?chosen():selected?.kind==='part'?boardBy(chosen().board):null;
 if(!board){toast('Select a board or one of its components to isolate it.');return;}
 isolatedBoard=board.id;activeIssue=null;
 const scope=boardScope(project,board.id);
 const points=board.outline.map(([x,y])=>[x+board.x,y+board.y]);
 for(const p of project.parts)if(scope.parts.has(p.id))points.push(...partPoly(p));
 for(const w of project.wires)if(scope.wires.has(w.id)){
  for(const run of plan(w).runs)points.push(...(run.controlPoints||run.points));
 }
 for(const t of project.trunks||[])if(scope.trunks.has(t.id))points.push(...trunkRoute(project,t,{library}).controlPoints);
 const box=bounds(points),rect=svg.getBoundingClientRect();
 const width=Math.max(box.maxX-box.minX+100,(box.maxY-box.minY+100)*rect.width/rect.height);
 const height=width*rect.height/rect.width;
 view=[(box.minX+box.maxX-width)/2,(box.minY+box.maxY-height)/2,width,height];
 renderCanvas();
}
function renderCanvas(alignment=null,exporting=false){
 if(isolatedBoard&&!boardBy(isolatedBoard))isolatedBoard=null;
 const scope=!exporting&&isolatedBoard?boardScope(project,isolatedBoard):null;
 const dim=(markup,visible)=>!scope||visible?markup:'<g class="isolation-muted">'+markup+'</g>';
 if(!exporting){
  $('#isolate-board').textContent=scope?'Show all':'Isolate board';
  $('#isolate-board').setAttribute('aria-pressed',String(!!scope));
  $('#rule-season').value=String(project.season??2027);
 }
 const sharpRoutes=[];for(const w of project.wires){const p=unbundledPlan(w);for(const run of p.runs)if(!run.blocked&&(run.controlPoints||run.points).length<=20000)sharpRoutes.push({wireId:w.id,side:run.side,points:run.controlPoints||run.points,width:p.spec.od*p.spec.count+p.spec.gap*(p.spec.count-1),radius:p.spec.centerRadius});}routingReferences=sharpRoutes;
 const gridSpacing=Number($('#grid').value);
 // A tight lane transition is a layout warning, not a reason to hide a shared route.
 routingBundles=findWireBundles(sharpRoutes,{grid:gridSpacing}).map(b=>applyLaneOrder(project,b));
 if(alignment)previewLanePlacement(alignment,sharpRoutes,gridSpacing);
 sharedBendRadii=bundleRadiusOverrides(sharpRoutes,{bundles:routingBundles});
 const oldBundle=selected?.kind==='bundle'?wireBundles.find(b=>b.id===selected.id):null;
 wireBundles=routingBundles;if(oldBundle&&!wireBundles.some(b=>b.id===selected.id)){const candidates=wireBundles.filter(b=>b.side===oldBundle.side&&b.axis===oldBundle.axis&&b.wireIds.some(id=>oldBundle.wireIds.includes(id))&&(b.axis==='polyline'?b.points.some(p=>oldBundle.points.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05)):Math.abs(b.coordinate-oldBundle.coordinate)<.05&&Math.min(b.end,oldBundle.end)>Math.max(b.start,oldBundle.start)));candidates.sort((a,b)=>b.wireIds.filter(id=>oldBundle.wireIds.includes(id)).length-a.wireIds.filter(id=>oldBundle.wireIds.includes(id)).length);if(candidates[0])selected.id=candidates[0].id;}
 const problems=exporting?[]:(layoutIssues=issues()),invalid=new Set(problems.flatMap(x=>x.ids||[]));const grid=Number($('#grid').value);
 if(!exporting){svg.setAttribute('viewBox',view.join(' '));svg.style.cursor=spaceHeld?'grab':placing?'copy':(draft||reconnecting)?'crosshair':'default';}
 let out=`<defs><pattern id="grid-pattern" width="${grid}" height="${grid}" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r=".65" fill="#3a4a5b"/></pattern></defs><rect x="${view[0]}" y="${view[1]}" width="${view[2]}" height="${view[3]}" fill="url(#grid-pattern)"/>`;
 for(const b of project.boards){const bb=bounds(b.outline),sel=selected?.id===b.id;out+=`<g ${scope&&b.id!==isolatedBoard?'class="isolation-muted" ':''}transform="translate(${b.x} ${b.y})"><path data-board="${esc(b.id)}" class="board-shape ${sel?'selected':''}" d="${svgPath([b.outline,...b.holes])}" fill-rule="evenodd"/><text data-board="${esc(b.id)}" data-board-drag="true" class="board-title" x="${bb.minX}" y="${bb.minY-16}">${esc(b.name)}</text><text class="dimension" x="${bb.minX}" y="${bb.maxY+17}">${esc(fmt(bb.maxX-bb.minX))} × ${esc(fmt(bb.maxY-bb.minY))}</text>${b.shape==='rectangle'?boardResizeEdges(b):''}</g>`;}
 const activeTrunk=selected?.kind==='trunk'?chosen():null,orderedTrunks=(project.trunks||[]).filter(t=>t!==activeTrunk);
 if(activeTrunk)orderedTrunks.push(activeTrunk);
 let trunkLabels='';
 for(const t of orderedTrunks){
  const route=trunkRoute(project,t,{library});
  out+=dim(renderTrunkSVG(project,t,selected,fmt,{route,label:false}),scope?.trunks.has(t.id));
  trunkLabels+=dim(renderTrunkLabelSVG(t,route,selected,fmt),scope?.trunks.has(t.id));
 }
 const bendMarkers=[],surfaces={next:0,parts:new Map(),blocked:[]};
 for(const w of project.wires){
  const visible=scope?.wires.has(w.id);
  const before=surfaces.blocked.length;
  out+=dim(renderWire(w,bendMarkers,alignment?.placement?alignment.id:null,surfaces),visible);
  for(let i=before;i<surfaces.blocked.length;i++)surfaces.blocked[i]=dim(surfaces.blocked[i],visible);
 }
 for(const stub of project.externalConnections||[]){
  const wire=externalStubWire(stub);
  if(wire)out+=dim(renderWire(wire,bendMarkers,null,surfaces).replaceAll('data-wire=', 'data-external='),scope?.local.has(stub.local.part));
 }
 const visibleBends=[];
 for(const marker of bendMarkers){
  if(scope&&!scope.wires.has(marker.id))continue;
  const entry=visibleBends.find(({p})=>length([p,marker.p])<11);
  if(entry){entry.warnings.push(marker);continue;}
  visibleBends.push({p:marker.p,warnings:[marker]});
 }
 for(const {p,warnings} of exporting?[]:visibleBends){
  const title=warnings.map(w=>`${w.name}: ${fmt(w.actual)} bend vs ${fmt(w.required)} required`).join(' · ');
  out+=`<circle class="bend-warning" data-bend-warning="${esc(warnings[0].id)}" data-bend-section="${esc(warnings[0].section||'from')}" cx="${p[0]}" cy="${p[1]}" r="4"><title>${esc(title)}. Move the adjacent corners farther apart.</title></circle>`;
 }
 for(const b of wireBundles){
  if(scope&&!b.wireIds.some(id=>scope.wires.has(id)))continue;
  const active=selected?.id===b.id||alignment?.placement?.bundle.id===b.id;
  const guide=active&&b.points.length<=1008?roundedRoute(
   eraseRouteLoops(b.points.map(point=>({point}))).entries.map(e=>e.point),
   Math.max(0,...routingReferences.filter(r=>r.side===b.side&&b.wireIds.includes(r.wireId)).map(r=>r.radius))
  ).path:b.path;
 out+=`<g data-bundle="${esc(b.id)}" class="shared-bundle${alignment?.placement?.bundle.id===b.id?' joining-bundle':''}"><path d="${guide}" fill="none" stroke="transparent" stroke-width="${b.totalWidth+5}" pointer-events="${layer==='both'||layer===b.side?'stroke':'none'}"/><path d="${guide}" fill="none" stroke="${alignment?.placement?.bundle.id===b.id?'#9be4bc':'#a4c7cc'}" stroke-width="${alignment?.placement?.bundle.id===b.id?1.6:.4}" stroke-dasharray="2 3" opacity="${active?1:0}" pointer-events="none"/><title>Aligned wires · ${b.wireIds.length} wire sets · centered on route</title></g>`;
 }
 out+=surfaces.blocked.join('');
 for(const n of viaNodes()){const b=boardBy(n.board);if(scope&&b.id!==isolatedBoard)continue;out+=`<g class="via-marker" transform="translate(${b.x+n.x} ${b.y+n.y})"><circle r="${n.diameter/2}"/><path d="M-3,0 H3 M0,-3 V3"/><title>Pass-through · ${esc(fmt(n.diameter))} · ${esc(b.name)}</title></g>`;}
 // Draw the opposite face underneath the active face so its visible bodies
 // remain editable without intercepting foreground components.
 let trunkPorts='';
 const partsInPaintOrder=layer==='both'?project.parts:[...project.parts].sort((a,b)=>Number((a.side||'front')===layer)-Number((b.side||'front')===layer));
 for(const [partIndex,p] of partsInPaintOrder.entries()){const def=definition(p),g=globalPart(p),sel=selected?.id===p.id||selected?.kind==='parts'&&selected.ids.includes(p.id),side=p.side||'front',otherFace=layer!=='both'&&layer!==side,art=p.type==='connector-bank'?renderBankArt(def,p):$('#appearance').value==='illustrated'?renderComponentArt(def,p.type):'';
 out+=`<g data-part="${esc(p.id)}" transform="translate(${g.x} ${g.y}) rotate(${p.angle})" style="opacity:${sideOpacity(side)}" class="component ${scope&&!scope.parts.has(p.id)?'isolation-muted ':''}${otherFace?'opposite-face':''} ${sideClass(side)} ${sel?'selected':''} ${invalid.has(p.id)?'invalid':''}"><title>${esc(p.name)} · ${esc(def.accuracy)}</title><path class="part-body" d="${svgPath([def.outline||rectangle(def.w,def.h)])}" stroke="${def.color}"/>${art}${def.bodyOutline?`<path class="body-outline" d="${svgPath([def.bodyOutline])}"/>`:''}${(def.holes||[]).map(h=>`<circle class="mount-hole" cx="${h.x}" cy="${h.y}" r="${h.d/2}"/>`).join('')}<rect opacity="${art||def.motorRear?0:.65}" x="4" y="4" width="${Math.max(0,def.w-8)}" height="3" fill="${def.color}" rx="1"/><g transform="rotate(${-p.angle} ${def.w/2} ${def.h/2})"><text visibility="${art?'hidden':'visible'}" class="part-name" x="${def.w/2}" y="${def.h/2-1}" textLength="${Math.min(def.w-8,(def.short||def.name).length*5)}" lengthAdjust="spacingAndGlyphs">${esc(p.inlineConnector?'INLINE':def.short||def.name)}</text><text visibility="${art?'hidden':'visible'}" class="part-meta" x="${def.w/2}" y="${def.h/2+11}">${esc(def.maker.toUpperCase())}${side==='back'?' · BACK':''}</text></g>`;
 const surfaceRuns=surfaces.parts.get(p.id);
 if(surfaceRuns?.length){
  const clipId='device-surface-'+partIndex;
  out+=`<clipPath id="${clipId}"><path d="${svgPath([def.outline||rectangle(def.w,def.h)])}"/></clipPath><g class="device-surface-wires" clip-path="url(#${clipId})" pointer-events="none" aria-hidden="true">${surfaceRuns.map(id=>`<use href="#${id}" transform="rotate(${-p.angle}) translate(${-g.x} ${-g.y})"/>`).join('')}</g>`;
 }

 out+=renderFixedJumper(def);
 const fuseLabels=portFuseLabels(p,def),portLabels=[];
 for(const port of def.ports){if(port.id==='battery'&&def.ports.some(t=>t.id==='battery-positive')&&!project.wires.some(w=>[w.from,w.to].some(e=>e.part===p.id&&e.port==='battery')))continue;if(p.bank?.connectionType==='zip-tie'&&port.bankRole!=='trunk')continue;for(const pin of port.fixedExit?[]:port.pins||[])out+=`<circle class="terminal-pin" cx="${pin.x}" cy="${pin.y}" r="1.2"><title>${esc(port.label)} · ${esc(pin.label||'terminal')}</title></circle>`;const markup=`<g class="port ${portTargetState(p,port)} ${draft?.from.part===p.id&&draft?.from.port===port.id?'start':''}" data-port="${esc(port.id)}" data-part="${esc(p.id)}"><title>${esc(p.name)} · ${esc(port.label)} · ${kinds[port.kind].label}</title><circle cx="${port.x}" cy="${port.y}" r="${port.hitRadius??(def.verifiedPorts?3.5:7)}" fill="transparent" stroke="none"/>${p.bank?.connectionType==='zip-tie'?'':connectorGlyphSVG(port,{size:port.fixedExit?3:port.hitRadius?Math.min(7,port.hitRadius*2):7})}${fuseLabels.get(port.id)||''}${portMarking(p,def,port,fuseLabels.has(port.id),portLabels)}</g>`;
 if(port.protocol==='trunk'&&bankTrunk(p.id)){
  const active=bankTrunk(p.id).id===draft?.trunkId;
  if((!scope||scope.parts.has(p.id))&&(!otherFace||active))trunkPorts+=`<g transform="translate(${g.x} ${g.y}) rotate(${p.angle})">${markup}</g>`;
 }else out+=markup;}out+='</g>';
 }
 out+=trunkLabels+'<g class="trunk-ports">'+trunkPorts+'</g>';
 const badgeParts=partsInPaintOrder.filter(p=>(!scope||scope.parts.has(p.id))&&(layer==='both'||(p.side||'front')===layer)&&canCapabilities(definition(p),p.type).addressable&&!motorUsesPWM(project,p,library));
 const boxes=partsInPaintOrder.map(p=>({id:p.id,box:bounds(partPoly(p))}));
 const badges=canBadgePositions(boxes.filter(b=>badgeParts.some(p=>p.id===b.id)),boxes.map(b=>b.box));
 for(const p of badgeParts){
  const {x,y,w,h,anchor}=badges.get(p.id),cap=canCapabilities(definition(p),p.type),missing=p.canId===undefined;
  out+=`<g class="can-id-badge${missing?' missing':''}" data-can-id="${esc(p.id)}"><title>${esc(p.name)} · ${cap.fixedCanId!==undefined?'Fixed CAN ID':'Click to edit CAN ID'}</title><path d="M${anchor.join(',')} L${x},${y}" pointer-events="none"/><rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="2"/><text x="${x}" y="${y+1.8}" text-anchor="middle" pointer-events="none">CAN ${p.canId??'?'}</text></g>`;
 }
 if(selected?.kind==='board'||selected?.kind==='part'){
  const parts=selected.kind==='board'?project.parts.filter(p=>p.board===selected.id):[chosen()];
  for(const part of parts.filter(p=>p?.mounting)){
   const board=boardBy(part.board);
   try{
    for(const h of mountingHoles(part,definition(part)))out+=`<circle cx="${board.x+h.x}" cy="${board.y+h.y}" r="${h.d/2}" fill="#101821" stroke="#9be4bc" stroke-width=".8" pointer-events="none"/>`;
   }catch{/* The DXF export reports invalid mounting settings after a footprint edit. */}
  }
 }
 if(selected?.kind==='part'){const p=chosen(),d=definition(p),g=globalPart(p),c=transform([d.w/2,d.h/2],g.x,g.y,p.angle),radius=rotationRingRadius(d.w,d.h),h=transform([d.w/2,d.h/2-radius],g.x,g.y,p.angle),active=drag?.kind==='rotate';out+=`<g class="rotation-control ${active?'rotating':''}"><circle class="rotation-ring" cx="${c[0]}" cy="${c[1]}" r="${radius}" pointer-events="none"/>${Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,x=Math.sin(a),y=-Math.cos(a);return `<path class="rotation-tick" d="M${c[0]+x*(radius-4)},${c[1]+y*(radius-4)} L${c[0]+x*(radius+4)},${c[1]+y*(radius+4)}"/>`;}).join('')}<path d="M${c[0]},${c[1]} L${h[0]},${h[1]}"/><circle data-rotate-handle="true" cx="${h[0]}" cy="${h[1]}" r="6"/>${active?`<text class="rotation-readout" x="${c[0]}" y="${c[1]+radius+14}" text-anchor="middle">${p.angle}° · ${drag.step===1?'free 1°':'snap 45°'}</text>`:''}<title>Drag rotation handle: inside ring snaps to absolute 45°; outside rotates by 1°</title></g>`;}
 const canvasRect=svg.getBoundingClientRect(),pixelScale=Math.min(canvasRect.width/view[2],canvasRect.height/view[3]);
 // SVG paints and hit-tests in document order. Keep editable corners above
 // every midpoint, generated elbow, warning ring and selection overlay.
 let cornerHandles='';
 const w=selected?.kind==='wire'?wireBy(selected.id):null;
 if(w&&!pending(w)&&reconnecting?.wire!==w.id){
  const edit=routeEditor(w),runs=editableWireRuns(w);
  const displayed=plan(w).runs.filter(run=>!w.harness||run.section===wireSection);
  for(const [runIndex,run] of runs.entries()){
   const controls=run.controls||[];
   for(let i=1;i<controls.length-1;i++){
    const control=controls[i],point=control.point,index=control.sourceIndex===null?'':control.sourceIndex-1;
    if(edit.points[index]?.bundlePoint)continue;
    if(control.generated&&!displayed[runIndex]?.corners.some(c=>length([c.vertex,point])<1e-6))continue;
    const implicit=control.generated,style=implicit?' stroke="#adc5dc" stroke-dasharray="2 1" stroke-width="1.1"':'';
    const handle=`<circle class="route-handle" data-handle="${index}" data-route-run="${runIndex}" data-route-control="${i}" cx="${point[0]}" cy="${point[1]}" r="4" fill="${implicit?'#1b2c3d':kinds[w.kind].color}"${style}><title>${implicit?'Implicit bend · drag to pin':'Explicit point · drag to move · double-click to remove'}</title></circle>`;
    if(implicit)out+=handle;
    else cornerHandles+=handle;
   }
  }
  for(const [i,node] of edit.points.entries()){
   if(node.type!=='via'&&!edit.breaks?.includes(i)&&!edit.breaks?.includes(i+1))continue;
   const [x,y]=resolveNode(node,project.boards),via=node.type==='via';
   if(via)out+=`<circle class="via-bend-clearance" cx="${x}" cy="${y}" r="${wireSpec(w).centerRadius+node.diameter/2}"><title>Reserve bend clearance on both faces; Z bends are not measured</title></circle>`;
   out+=`<circle class="route-handle ${via?'via-handle':''}" data-handle="${i}" cx="${x}" cy="${y}" r="4" fill="${via?'#9be4bc':kinds[w.kind].color}"/>`;
  }
  for(const run of runs){
   const controls=run.controls||[];
   for(let i=1;i<controls.length;i++){
    const a=controls[i-1],b=controls[i];
    if(length([a.point,b.point])<1e-6)continue;
    const next=controls.slice(i).find(c=>c.sourceIndex!==null),index=next?Math.max(0,Math.min(edit.points.length,next.sourceIndex-1)):edit.points.length;
    out+=midpointMarkup(a,b,index,false,kinds[w.kind].color,pixelScale,
     `data-mid-run="${runs.indexOf(run)}" data-mid-segment="${i}" `);
   }
  }
 }
 for(const corner of selected?.corners||[]){
  const [x,y]=corner.point.map((n,i)=>n+(drag?.kind==='move-selection'?(drag.delta?.[i]??0):0));
  cornerHandles+=`<circle data-selected-corner="true" class="route-handle" cx="${x}" cy="${y}" r="${Math.max(4,5/pixelScale)}" fill="#9be4bc"><title>Drag selected corners and components</title></circle>`;
 }
 const activeBundle=selected?.kind==='bundle'?wireBundles.find(b=>b.id===selected.id):null;
 if(activeBundle){
  for(const point of activeBundle.points){
   if(sharedCornerEntries(point,activeBundle.side,activeBundle.wireIds).length<2)continue;
   cornerHandles+=`<circle data-shared-corner="${point.join(',')}" class="route-handle" cx="${point[0]}" cy="${point[1]}" r="${Math.max(4,6/pixelScale)}" fill="#9be4bc"><title>Drag shared corner</title></circle>`;
  }
 }
 if(selected?.kind==='trunk'&&!draft){
  const t=chosen(),route=trunkRoute(project,t,{library,grid:Number($('#grid').value)});
  for(let i=1;i<route.controls.length;i++){
   const a=route.controls[i-1],b=route.controls[i];
   const index=route.controls.slice(i).find(c=>c.sourceIndex!==null)?.sourceIndex??t.points.length;
   if(i<route.controls.length-1&&(!b.generated||route.curve.corners.some(c=>c.index===i))){
    const [x,y]=b.point;
    if(b.generated){
     out+='<circle class="route-handle trunk-handle" data-trunk-handle="'+index+'" data-implicit-x="'+x+'" data-implicit-y="'+y+'" cx="'+x+'" cy="'+y+'" r="4" fill="#1b2c3d" stroke="#adc5dc" stroke-dasharray="2 1"><title>Implicit bend · drag to pin</title></circle>';
    }else{
     cornerHandles+='<circle class="route-handle trunk-handle" data-trunk-handle="'+index+'" cx="'+x+'" cy="'+y+'" r="5"><title>Drag trunk point · double-click to remove</title></circle>';
    }
   }
   if(!route.blocked&&!(a.generated&&b.generated&&a.endpoint&&a.endpoint===b.endpoint))out+=midpointMarkup(a,b,index,true,'#9be4bc',pixelScale);
  }
 }
 if(draft&&draft.cursor){
  const pose=draftPose(draft.cursor),target=draft.cursor.map(snap);
  const preview=routePlan(draft,pose.xy,target,project.boards,partBy(draft.from.part).side||'front',draft.side,
   {fromDirection:pose.dir,grid:Number($('#grid').value),intent:true});
  for(const run of preview.runs){
   out+='<path d="'+run.path+'" fill="none" stroke="'+kinds[draft.kind].color+'" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" pointer-events="none"/>';
  }
  for(const n of draft.points){
   const [x,y]=resolveNode(n,project.boards);
   out+='<circle cx="'+x+'" cy="'+y+'" r="3" stroke="'+kinds[draft.kind].color+'" stroke-dasharray="2 1" fill="none" pointer-events="none"/>';
  }
 }
 if(!exporting&&pixelScale>0)for(const p of project.parts){
  if((!scope||scope.parts.has(p.id))&&p.type==='connector-bank'&&(layer==='both'||layer===(p.side||'front')))out+=bankGripMarkup(p,pixelScale);
 }
 if(placing&&placementPointer){
  const {board,x,y}=placementAt(placementPointer),def=library[placing];
  out+=`<g class="placement-ghost" opacity="${board?'.78':'.42'}" transform="translate(${(board?.x||0)+x} ${(board?.y||0)+y})">${previewArt(def,placing)}<path d="${svgPath([def.outline||rectangle(def.w,def.h)])}" fill="none" stroke="${board?'#9be4bc':'#ec8e83'}" stroke-width="1.5"/></g>`;
 }
 if(drag?.kind==='box'&&drag.current){
  const {x,y,w,h}=selectionBox(drag.start,drag.current);
  out+=`<rect class="selection-box" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
 }
 if(exporting)return out;
 const issue=layoutIssues[activeIssue?.index];
 if(issue&&issue.message===activeIssue.message){
  const {paths,markers}=issueGeometry(issue);
  out+=`<g class="issue-highlight" aria-hidden="true">${paths.map(d=>`<path d="${d}"/>`).join('')}${markers.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${Math.max(6,12/(pixelScale||1))}"/>`).join('')}</g>`;
 }else activeIssue=null;
 svg.innerHTML=out+cornerHandles;
 $('#zoom-level').textContent=Math.round(892/view[2]*100)+'%';$('#summary').textContent=`${project.boards.length} boards · ${project.parts.length} parts · ${project.wires.length} routes`;
 $('#via-tool').classList.toggle('active',viaMode);$('#mode-hint').textContent=reconnecting?'Click a matching connector to reconnect the selected route':viaMode?'Click a board to add a through-hole and switch route side':placing?`Place ${library[placing].name} · Esc cancels`:draft?'Click a matching port to finish · drag a bend afterward to pin it':'Drag background to select · Space + drag to pan';
 if(scope&&!draft&&!reconnecting&&!placing&&!viaMode)$('#mode-hint').textContent=boardBy(isolatedBoard).name+' · '+scope.wires.size+' connections · I to show all';
 $('#check-count').textContent=problems.length?`${problems.length} issues`:'Clear';
 const checks=(problems.length?problems.map((issue,index)=>`<button type="button" class="check warning check-item" data-layout-issue="${index}" aria-pressed="${activeIssue?.index===index}">△ ${esc(issue.message)}</button>${issue.source?`<a class="rule-source" href="${esc(issue.source)}" target="_blank" rel="noopener">${esc(issue.reference)} ↗</a>`:''}`).join(''):'<div class="check ok">✓ No issues found by these checks.</div>')+
  '<p class="note">'+(project.season===2026?'2026 published ratings.':'2027 planning uses 2026 ratings pending the season manual.')+
  ' Load totals include declared values only. Verify CAN termination jumpers on the hardware.</p>'+
  '<p class="note">Orange rings mark bends below their minimum radius. Hover for the required radius. Move adjacent corners farther apart to clear the warning.</p>';
 if($('#checks').innerHTML!==checks)$('#checks').innerHTML=checks;
}
function renderLists(){
 $('#external-list').innerHTML=renderExternalList(project);$('#suggest-externals').hidden=!(project.externalConnections||[]).length;
 $('#trunk-list').innerHTML=renderTrunkList(project,selected,fmt);
 $('#bundle-list').innerHTML=wireBundles.map((b,i)=>`<button class="harness-list-item" data-choose-bundle="${esc(b.id)}"><strong>Aligned wires ${i+1} · ${b.wireIds.length} wire sets</strong><span>${b.wireIds.map(id=>esc(wireBy(id)?.name||id)).join(' / ')}</span></button>`).join('');
 $('#board-count').textContent=project.boards.length;
 $('#board-list').innerHTML=project.boards.map(b=>`<button class="board-row ${selected?.id===b.id?'active':''}" data-choose-board="${esc(b.id)}"><strong>▱ ${esc(b.name)}</strong><small>${b.shape==='cad'?'CAD outline':'Rectangle'} · ${project.parts.filter(p=>p.board===b.id).length} parts${b.holes.length?` · ${b.holes.length} cutouts`:''}</small></button>`).join('');
 $('#route-list').innerHTML=project.wires.map(w=>`<button class="route-row ${selected?.id===w.id?'active':''}" data-choose-wire="${esc(w.id)}"><strong><span style="color:${kinds[w.kind].color}">⌁</span> ${esc(w.name)}</strong><small>${kinds[w.kind].label} · ${esc(lengthLabel(w))}</small></button>`).join('')||'<p class="muted">No routes yet. Click Route a wire, then choose a component port.</p>';
}
function selectField(label,name,value,options){return`<label class="field">${label}<select data-field="${name}">${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;}
function field(label,name,value,type='number',extra=''){return`<label class="field">${label}<input data-field="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;}
function renderInspector(){
 const o=chosen();let out='';
 if(selected?.wires?.length||selected?.corners?.length){
  const parts=selected.kind==='parts'?selected.ids.length:0;
  const count=selected.wires.length,bends=selected.corners?.length||0,wires=`${count} ${count===1?'wire':'wires'} selected${bends?` · ${bends} corners`:''}`;
  $('#inspector').innerHTML=`<div class="selection-name">${parts?`${parts} components selected · `:''}${wires}</div>${count>1?'<p class="muted">Right-click the canvas to zip tie the selected wires.</p>':''}`;return;
 }
 if(selected?.kind==='parts'){ $('#inspector').innerHTML=`<div class="selection-name">${o.length} components selected</div><p class="muted">Drag a selected component to move the selection.</p>`;return;}if(!o){$('#inspector').innerHTML=`<div class="empty-icon">⌖</div><div class="selection-name">Your electronics,<br>in place.</div><p class="muted">Select a component, board, or wire to edit its properties. Use the side selector for front/back routing.</p><div class="metric"><span>Assembly</span><strong>${project.boards.length} boards</strong></div><div class="metric"><span>Known route plans</span><strong>${esc(fmt(project.wires.reduce((n,w)=>n+plan(w).knownLength,0)))}</strong></div><p class="note">Start with the example or add your own boards. Changes save automatically in this browser. Save a project file to keep a portable copy.</p><button id="load-example" class="full">Reload example</button>`;return;}
 if(selected.kind==='part'){
 const def=definition(o);out=`<div class="selection-kind">${esc(def.category)}</div><div class="selection-name">${esc(def.name)}</div><div class="selection-subtitle">${esc(def.maker)} · ${esc(fmt(def.w))} × ${esc(fmt(def.h))}</div>${field('Label','name',o.name,'text','maxlength="80"')}<label class="field">Board<select data-field="board">${project.boards.map(b=>`<option value="${esc(b.id)}" ${b.id===o.board?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label><div class="two-col">${field(`X (${units})`,'x',inputNum(o.x),'number','step="any"')}${field(`Y (${units})`,'y',inputNum(o.y),'number','step="any"')}</div><div class="two-col">${field(`Envelope W (${units})`,'w',inputNum(def.w),'number','min="0.1" step="any" '+(def.verifiedPorts||o.type==='connector-bank'?'disabled':''))}${field(`Envelope H (${units})`,'h',inputNum(def.h),'number','min="0.1" step="any" '+(def.verifiedPorts||o.type==='connector-bank'?'disabled':''))}</div>${selectField('Mounting side','side',o.side||'front',[['front','Front'],['back','Back']])}${field('Rotation (degrees)','angle',o.angle,'number','step="1"')}<button id="rotate-drag" class="full">Rotate with handle</button><div class="actions"><button id="rotate">Rotate 45°</button><button id="duplicate">Duplicate</button><button id="delete" class="danger">Delete</button></div><p class="note">${esc(def.accuracy)}. ${!def.verifiedEnvelope?'Set the envelope from vendor CAD for meaningful clearance checks. ':''}${def.source?` <a href="${esc(def.source)}" target="_blank" rel="noopener">Catalog / reference</a>`:''}</p>${def.catalog?`<div class="catalog-status">${esc(def.status)} · ${esc(def.rule)}${def.nextSeason?`<br><span>${esc(def.nextSeason)}</span>`:''}</div><p class="note">${esc(def.partNumbers||'No part number specified')}${def.note?'<br>'+esc(def.note):''}${def.nextSeasonSource?`<br><a href="${esc(def.nextSeasonSource)}" target="_blank" rel="noopener">2027 announcement</a>`:''}</p>`:''}${def.cadSource?`<p class="note"><a href="${esc(def.cadSource)}" target="_blank" rel="noopener">Vendor CAD / drawing</a><br>${esc(def.provenance||'See CAD source for geometry provenance.')}<br>Connector group anchors are not complete pinout models. Z-facing entries and terminal fan-outs require clearance review.</p>`:''}<h2 style="margin:22px 0 10px">${def.verifiedPorts?'CAD connector positions':'Provisional connection anchors'}</h2>${pBankControls(o,def)}${breakerSettingsForm(o,def)}${switchSettingsForm(o,def)}${canSettingsForm(o,def)}${mountingControls(o,def)}${def.ports.map(t=>`<button class="port-option" data-start-port="${esc(t.id)}">${esc(t.label)}<small class="connector-type-label">${esc(connectorType(t))}</small><span style="color:${kinds[t.kind].color}">${kinds[t.kind].label}</span></button>`).join('')}`;
 }else if(selected.kind==='bundle'){out=bundleInspector(o);
 }else if(selected.kind==='trunk'){
  out=trunkInspector(project,o,fmt,library);
  if(draft?.trunk&&draft.trunkId===o.id){
   const mate=draft.from.part===o.fromBank?o.toBank:o.fromBank;
   out+=`<button data-finish-trunk-at="${esc(mate)}" class="full">Finish at ${esc(partBy(mate).name)}</button>`;
  }
 }else if(selected.kind==='board'){
 const bb=bounds(o.outline);out=`<div class="selection-kind">${o.shape==='cad'?'Imported CAD':'Rectangle board'}</div><div class="selection-name">${esc(o.name)}</div><div class="selection-subtitle">${esc(fmt(bb.maxX-bb.minX))} × ${esc(fmt(bb.maxY-bb.minY))}${o.holes.length?` · ${o.holes.length} cutouts`:''}</div>${field(`Board thickness (${units})`,'thickness',inputNum(o.thickness||3.2),'number','min="0.1" step="any"')}${field('Board name','name',o.name,'text','maxlength="80"')}<div class="two-col">${field(`Assembly X (${units})`,'x',inputNum(o.x),'number','step="any"')}${field(`Assembly Y (${units})`,'y',inputNum(o.y),'number','step="any"')}</div>${o.shape==='rectangle'?`<div class="two-col">${field(`Width (${units})`,'width',inputNum(o.width),'number','min="0.1" step="any"')}${field(`Height (${units})`,'height',inputNum(o.height),'number','min="0.1" step="any"')}</div>`:`${field('Scale outline by','scale',1,'number','min="0.001" step="any"')}<p class="note">Scale changes the outline, not component sizes. Check the dimensions against your CAD drawing.</p>`}${o.shape==='cad'?`<p class="note">${esc(o.cadSource?.path||o.cadSource?.file||'Local outline')}</p><button id="replace-cad" class="full">Replace CAD drawing</button>${o.cadSource?.path?'<button id="refresh-cad" class="full">Refresh from GitHub</button>':''}`:''}<button id="assembly-sheet" class="full">Assembly sheet</button><button id="export-board-drill" class="full">Fabrication · DXF / SVG</button><button id="rotate" class="full">Rotate board 90°</button><div class="module-copy-actions"><label class="field">Number of module copies<input id="module-copy-count" type="number" min="1" max="${100-project.boards.length}" step="1" value="1" required ${project.boards.length>=100?'disabled':''}></label><button id="review-module-copies" ${project.boards.length>=100?'disabled':''}>Review module copies</button></div><div class="actions"><button id="delete" class="danger" ${project.boards.length===1?'disabled':''}>Delete board</button></div><p class="note">Part positions are relative to this board. Moving the board carries its parts, attached wire spans, bends and vias. Cross-board gap points stay in assembly coordinates.</p>`;
 }else{
 const pp=plan(o),spec=pp.spec,edit=routeEditor(o),endLabel=end=>`${partBy(end.part).name} / ${definition(partBy(end.part)).ports.find(p=>p.id===end.port)?.label||o.fromClass?.class||'Unassigned output'}`;
 out=`<div class="selection-kind">${spec.paired?(spec.twisted?'Twisted pair':spec.count===3?'Three conductors':'Wire pair'):'Single cable'}</div><div class="selection-name">${esc(o.name)}</div>${field('Wire label','name',o.name,'text','maxlength="80"')}${o.harness?`<p class="note">Member ${esc(o.harness.slot)} of <button data-choose-trunk="${esc(o.harness.trunk)}">${esc((project.trunks||[]).find(t=>t.id===o.harness.trunk)?.name||'Trunk')}</button>. Original endpoints and circuit identity are preserved.</p>${selectField('Editable breakout','harnessSection',wireSection,[['from','Source harness'],['to','Destination harness']])}`:''}<div class="route-end">From: ${esc(endLabel(o.from))}<br>To: ${esc(endLabel(o.to))}</div>${equivalentPortFields(o)}<div class="actions"><button data-reconnect="from">Reconnect source</button><button data-reconnect="to">Reconnect destination</button></div>${o.kind==='power'?field('Branch breaker / fuse (A)','breakerAmps',o.breakerAmps??'','number','min="1" max="60" step="1" placeholder="Specify breaker"'):''}${o.cable?`<p class="note">${esc(o.cable.type)} · ${esc(o.cable.protocol)} · ${o.cable.conductors} conductors inside one jacket. Carries CAN and sensor power.</p>`:''}${o.policy?`<p class="note">${esc(o.policy.status||'Planning')} · ${esc(o.policy.note||'')}${o.policy.source?` <a href="${esc(o.policy.source)}" target="_blank" rel="noopener">Source</a>`:''}</p>`:''}<div class="actions"><button id="simplify-route" ${pending(o)?'disabled':''}>Simplify wire</button><button id="autoroute-selected">Autoroute this connection</button></div>${selectField('Construction','construction',o.construction||(o.kind==='can'?'twisted':o.kind==='power'?'pair':'single'),[['single','Single cable'],['pair','Parallel pair'],['twisted','Twisted pair'],['triple','Three conductors']])}${wireGaugeField(o)}
 ${pp.unrouted||pp.runs.some(run=>run.blocked&&(!o.harness||run.section===wireSection))?'<p class="error">No clear route. Drag the dashed span or its midpoint to place a corner. Move any obstructing parts or pins to make room for the bend radius.</p>':''}
 <div class="conductor-colors">${spec.colors.map((c,i)=>field('Conductor '+String.fromCharCode(65+i),'color'+i,c,'color')).join('')}</div>
 ${field('Insulated wire OD (mm)','od',spec.od.toFixed(2),'number','min="0.1" max="50" step="0.1"')}${field('Minimum inner wire bend radius (mm)','bendRadius',spec.minRadius.toFixed(2),'number','min="0.1" max="1000" step="0.5"')}
 <p class="note">${o.od?'Custom OD':'OD starts as AWG copper diameter + 1 mm insulation allowance'}. ${o.bendRadius?'Custom minimum radius':'Default 4 × OD is a planning assumption'}. Enter the wire manufacturer’s diameter and minimum bend radius. Widths are drawn to scale.</p>
 ${o.harness?`<div class="metric"><span>Source board harness</span><strong>${esc(fmt(pp.pieces?.[0].plan.knownLength||0))}</strong></div><div class="metric"><span>Removable trunk</span><strong>${pp.trunkPhysicalLength===null?'Unknown':esc(fmt(pp.trunkPhysicalLength||0))}</strong></div><div class="metric"><span>Destination harness</span><strong>${esc(fmt(pp.pieces?.[1].plan.knownLength||0))}</strong></div>`:''}
 ${o.kind==='power'&&!batteryFeed(project,o)?field('Declared load (A)','currentA',o.currentA??'','number','min="0" step="any" placeholder="Unknown"'):''}
 ${field(`Extra service length (${units})`,'slack',inputNum(o.slack),'number','min="0" step="any"')}
 <div class="metric"><span>${pp.unknown?'Known runs only':'Route plan per conductor'}</span><strong>${esc(fmt(pp.knownLength))}${pp.unknown?' + unknown':''}</strong></div><div class="metric"><span>${pp.unknown?'Cut length':'With service allowance'}</span><strong>${pp.unknown?'Not available':esc(fmt(pp.knownLength+o.slack+(pp.trunkSlack||0)))}</strong></div>
 <p class="note">Lengths follow rounded centerlines and include board thickness at pass-throughs. Pair offsets, twist lay, connector tails and 3D hole-entry bends and terminal fan-outs need allowance and clearance review. Pass-through clearance rings show the selected bend allowance on each face. ${pp.unknown?(o.harness?'Physical trunk length is unknown or a breakout has a length break; no total cut length is available.':'A schematic break omits physical length; this is not a cut list.'):''}</p>
 <button id="wire-via" class="full">Add board pass-through</button><button id="interboard-breaks" class="full">Mark inter-board spans schematic</button>
 <h2 style="margin:20px 0 10px">Route segments</h2>${pp.segments.filter(seg=>!o.harness||seg.section===wireSection).map(seg=>`<div class="segment-row"><span>${seg.index+1} · ${seg.side} ${seg.broken?'· unknown span':''}</span><button data-break="${seg.index}" aria-label="${seg.broken?'Measure':'Mark schematic break on'} segment ${seg.index+1}">${seg.broken?'Restore run':'Length break'}</button></div>`).join('')}
 ${edit.points.map((n,i)=>n.type==='via'?`<div class="via-inspector"><strong>Pass-through ${i+1} · ${esc(boardBy(n.board).name)}</strong><label class="field">Hole diameter (mm)<input type="number" min="1" max="500" step="1" value="${n.diameter}" data-via-diameter="${i}"></label><button data-remove-via="${i}">Remove pass-through</button></div>`:`<div class="segment-row"><span>Bend ${i+1}</span><button data-remove-via="${i}">Remove bend</button></div>`).join('')}
 <p class="note">Filled points stay where you put them. Dashed bends adjust automatically. Drag a bend to pin it, or click or drag a midpoint to add a point. Double-click a filled point or via to remove it. Simplify wire removes redundant bends and checks bend radius while keeping fixed route points. Back-side routes are dashed; board coordinates always use the front datum; back-mounted component geometry is mirrored.</p><div class="actions"><button id="clear-points">Direct route</button><button id="delete" class="danger">Delete</button></div>`;
 }
 $('#inspector').innerHTML=out;
}
function render(){project.gridSpacing??=Number($('#grid').value);$('#grid').value=String(project.gridSpacing);syncCANSettings(project,library);if(selected&&!chosen())selected=null;$('#project-name').textContent=project.name||'Untitled assembly';renderCanvas();renderLists();renderInspector();$('#undo').disabled=!history.length;$('#redo').disabled=!future.length;}
function renderLibrary(){
 if($('#connector-key'))$('#connector-key').innerHTML=connectorLegend.map(c=>`<span><svg viewBox="-8 -8 16 16" aria-hidden="true">${c.svg}</svg>${esc(c.label)}</span>`).join('');
 const q=$('#search').value.toLowerCase(),scope=$('#catalog-scope').value;let category='';
 const entries=Object.entries(library).filter(([key,d])=>{
  const scopeMatch=scope==='named'?(d.catalog||d.supplemental)&&!d.generic:scope==='current'?d.status==='2026 manual'&&!d.generic:scope==='next'?d.status==='2027 announced'||!!d.nextSeason:scope==='generic'?d.generic:scope==='verified'?d.verifiedPorts:!d.catalog;
  return !d.legacyOnly&&scopeMatch&&`${d.name} ${d.short||''} ${d.maker} ${d.category} ${d.partNumbers||''} ${d.rule||''}`.toLowerCase().includes(q);
 }).sort((a,b)=>{const order=['Control','Power distribution','Motor control','Networking','Power regulation','Circuit protection','Servo power','Pneumatics','Indicators','Motors','Battery connectors','Connectors','MXP accessories'];const rank=c=>order.includes(c)?order.indexOf(c):99;return rank(a[1].category)-rank(b[1].category)||a[1].category.localeCompare(b[1].category)||a[1].name.localeCompare(b[1].name);});
 $('#part-count').textContent=entries.length+' shown';
 $('#library').innerHTML=entries.map(([key,d])=>{let heading=d.category!==category?`<div class="category-title">${esc(d.category)}</div>`:'';category=d.category;return heading+`<button class="part-card ${placing===key?'chosen':''}" data-add="${key}" title="${esc(d.name+' · '+(d.partNumbers||'')+' · '+(d.accuracy||''))}"><svg class="part-icon" aria-hidden="true" viewBox="-2 -2 ${d.w+4} ${d.h+4}">${previewArt(d,key)}</svg><span><strong>${esc(d.short||d.name)}</strong><small>${d.verifiedPorts?'CAD · ':''}${d.status==='2027 announced'?'2027 announced':d.nextSeason?'2027 change':d.generic?'Generic allowance':d.customizable?'Customizable footprint':d.supplemental?'Vendor library · verify season':d.catalog?'2026 manual':'Layout aid'}${d.verifiedEnvelope?' · '+esc(fmt(d.w))+' × '+esc(fmt(d.h)):''}</small></span><span class="plus">＋</span></button>`;}).join('')||'<p class="muted">No matching parts.</p>';
}
function setTab(name){tab=name;for(const button of document.querySelectorAll('[data-tab]'))button.classList.toggle('active',button.dataset.tab===name);for(const name of['parts','boards','routes'])$('#'+name+'-panel').hidden=name!==tab;}
function setTool(name){if(pickupRollback){project=pickupRollback;pickupRollback=null;}tool=name;placing=null;draft=null;viaMode=false;reconnecting=null;renderLibrary();renderCanvas();}
function choose(kind,id){
 selected={kind,id};
 const wire=kind==='wire'&&wireBy(id);
 wireSection=wire?.harness?unbundledPlan(wire).runs.find(run=>run.blocked)?.section||'from':'from';
 render();
}
function pointer(event){const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());return[p.x,p.y];}
function startPort(part,port){placing=null;const p=partBy(part),t=definition(p).ports.find(p=>p.id===port);if(t.protocol==='trunk'){routeTrunkPort(part);return;}if(draft?.trunk){toast('Finish the trunk at another combined connector.');return;}if(t.unresolved){toast('This is a retired schematic anchor. Reconnect the route to a real connector.');return;}if(reconnecting){
 try{
  const wireId=reconnecting.wire,target={part,port};
  const result=pickupRollback?movePendingEnd(target):moveWireEnd(project,library,{wireId,end:reconnecting.end,target});
  if(!pickupRollback)snapshot();
  project=result.project;
  const wire=wireBy(wireId),retry=wire.routeFailed&&!wire.points?.length&&!wire.harness&&!wire.bankBreakout;
  const routed=retry?routeNewWire(wire):wire;
  if(retry)project.wires[project.wires.indexOf(wire)]=routed;
  reconnecting=result.pickedUp;
  if(!reconnecting){pickupRollback=null;tool='select';}
  selected={kind:'wire',id:reconnecting?.wire||wireId};update();
  if(reconnecting)status('Connected. Displaced wire end picked up; choose another highlighted port.');
  else if(routed.routeFailed)status('Connection is unrouted. '+routed.routeDiagnostic);
  else status(retry?'Wire routed. Drag corners to adjust it.':'Wire end moved; fuse and route corners retained.');
 }catch(error){toast(error.message);}
 return;
}if(!draft){draft={from:{part,port},kind:t.kind,construction:t.construction??(t.conductors===1?'single':t.conductors===3?'triple':t.conductors===2&&t.kind==='signal'?'pair':undefined),awg:batteryConnectorGauges[p.type]||(t.cornerExit?'4':kinds[t.kind].awg),...(t.protocol==='cannect'?{cable:{protocol:'cannect'}}:{}),side:p.side||'front',posture:Math.abs(portDirection({part,port})[0])>.5?'vertical-first':'horizontal-first',points:[]};status(`Routing ${kinds[t.kind].label}: choose a destination port.`);}else{
 if(draft.from.part===part&&draft.from.port===port)return;
 const sourcePort=definition(partBy(draft.from.part)).ports.find(p=>p.id===draft.from.port);const error=terminationError(project,library,draft,'to',{part,port});if(error){toast(error);return;}
 const protectionError=manualFeedOutputError(draft.from,{part,port});if(protectionError){toast(protectionError);return;}
 const points=draft.points.filter(p=>p.type==='via'),auto=!points.length;
 const from=partBy(draft.from.part),w={id:id(),name:`${from.name} to ${p.name}`,kind:draft.kind,construction:draft.construction??t.construction,awg:kinds[draft.kind].awg,slack:50,from:draft.from,to:{part,port},points,breaks:[],routing:'corners',posture:draft.posture};
 const wireColors=sourcePort.colors??t.colors;if(wireColors)w.colors=[...wireColors];
 if(sourcePort.protocol==='cannect'){w.construction='single';w.cable={type:sourcePort.cable||t.cable||'CAT5e',protocol:'cannect',conductors:8,carries:['can','sensor-power']};}
 finishManualWire(w,auto);}

 renderCanvas();
}
function bankTrunk(bankId){
 return (project.trunks||[]).find(t=>t.fromBank===bankId||t.toBank===bankId);
}

function activateCanvasPort(end){
 const component=partBy(end.part),trunk=bankTrunk(end.part);
 if(component.inlineConnector&&!trunk){choose('part',end.part);return;}
 const meta=definition(component).ports.find(p=>p.id===end.port);
 if(meta?.protocol==='trunk'||meta?.bankRole==='internal'&&trunk&&(reconnecting||draft&&!draft.trunk)){
  routeTrunkPort(end.part);return;
 }
 const linked=project.wires.filter(w=>[w.from,w.to].some(e=>e.part===end.part&&e.port===end.port));
 if(draft||reconnecting||(!trunk&&(!linked.length||linked.every(w=>w.policy&&!w.from.port&&w.to.part===end.part)))){
  startPort(end.part,end.port);return;
 }
 if(trunk){choose('trunk',trunk.id);return;}
 const w=linked.find(w=>w.id===selected?.id)||linked[0];
 setTool('select');selected={kind:'wire',id:w.id};
 const clicked=w.from.part===end.part&&w.from.port===end.port?'from':'to';
 const fixedFeed=batteryFeed(project,w);
 reconnecting={wire:w.id,end:fixedFeed?(clicked==='from'?'to':'from'):clicked};
 render();status(fixedFeed?'Opposite feed end picked up. Choose a highlighted terminal; Esc cancels.':'Wire end picked up. Click a highlighted port; Esc cancels.');
}
function beginBankDrag(component,pos,event,end=null){
 const d=definition(component),g=globalPart(component);
 const center=transform([d.w/2,d.h/2],g.x,g.y,component.angle);
 drag={kind:'bank',id:component.id,start:pos,client:[event.clientX,event.clientY],end,center,x:component.x,y:component.y};
 svg.setPointerCapture(event.pointerId);
 choose('part',component.id);
}

function supportsPowerpole(ids){
 return ids.every(id=>{
  const w=wireBy(id);
  return w&&canUsePowerpole(w)&&[w.from,w.to].every(end=>{
   const part=partBy(end.part);
   return !part||definition(part).ports.find(p=>p.id===end.port)?.protocol!=='cannect';
  });
 });
}

const canvasMenu=$('#canvas-menu');
function closeCanvasMenu(){canvasMenu.hidden=true;canvasMenu.replaceChildren();}

function openReplacePart(part){
 const oldDef=definition(part),dialog=$('#replace-dialog'),list=$('#replace-options');
 $('#replace-title').textContent='Replace '+part.name;
 list.replaceChildren();
 const candidates=Object.entries(library).filter(([type,def])=>type!==part.type&&!def.legacyOnly&&type!=='connector-bank')
  .map(([type,def])=>({type,def,ports:replacementPorts(project,part,oldDef,def)})).filter(c=>c.ports)
  .sort((a,b)=>Number(b.def.category===oldDef.category)-Number(a.def.category===oldDef.category)||a.def.name.localeCompare(b.def.name));
 for(const {type,def,ports} of candidates){
  const button=document.createElement('button');button.type='button';button.className='full';
  button.textContent=def.name+' · '+def.maker;
  button.addEventListener('click',()=>{
   try{
    const next=validateProject(replacePart(project,part,type,def,oldDef,ports),library);
    snapshot();project=next;dialog.close();selected={kind:'part',id:part.id};update();
    status(def.name+' placed with existing connections.');
   }catch(error){toast(error.message);}
  });
  list.append(button);
 }
 if(!candidates.length)list.textContent='No listed component matches all connected ports.';
 dialog.showModal();
}

function trunksAt(point,hitId){
 const {width,height}=svg.getBoundingClientRect(),scale=Math.min(width/view[2],height/view[3]);
 return (project.trunks||[]).filter(t=>{
  if(t.id===hitId)return true;
  const route=trunkRoute(project,t,{library,grid:Number($('#grid').value)});
  return route.curve.samples.some((p,i,s)=>i&&pointSegment(point,s[i-1],p)<=route.spec.diameter/2+6/scale);
 });
}

svg.addEventListener('contextmenu',event=>{
 closeCanvasMenu();
 const partTarget=event.target.closest('[data-bank-grip],[data-part]');
 const bank=partBy(partTarget?.dataset.bankGrip||partTarget?.dataset.part);
 const trunk=event.target.closest('[data-trunk]');
 const aligned=event.target.closest('[data-bundle]');
 const wire=event.target.closest('[data-wire]');
 const actions=[];
 const failed=wire&&wireBy(wire.dataset.wire);
 const unrouted=failed?.routeFailed&&!failed.points?.length&&!failed.harness&&!failed.bankBreakout;
 if(unrouted){
  actions.push(['Retry routing',()=>runAutoroute([failed.id]).catch(()=>{})],
   ['Remove unrouted connection',()=>{setTool('select');choose('wire',failed.id);removeSelected();}]);
 }
 if(!unrouted&&selected?.wires?.length>1&&!trunk&&!bank?.inlineConnector){
  const point=pointer(event),wireIds=[...selected.wires];
  actions.push(['Zip tie selected wires here',()=>tieSelectedWires(wireIds,point)]);
 }
 if(bank?.inlineConnector){
  const zip=bank.bank.connectionType==='zip-tie';
  if(!zip||supportsPowerpole(bank.inlineConnector.wireIds))
   actions.push([zip?'Convert to Powerpole':'Convert to zip tie',()=>convertBundlePoint(bank,zip?'powerpole':'zip-tie')]);
  actions.push([zip?'Remove zip tie':'Remove connector',()=>{choose('part',bank.id);removeSelected();}]);
 }else if(bank&&bank.type!=='connector-bank'){
  actions.push(['Replace',()=>openReplacePart(bank)]);
 }else if(trunk){
  const hitId=trunk.dataset.trunk;
  for(const t of trunksAt(pointer(event),hitId)){
   const label=`${t.name} (${partBy(t.fromBank).name} → ${partBy(t.toBank).name})`;
   actions.push([`Reroute ${label}`,()=>{setTool('select');routeTrunkPort(t.fromBank);}]);
  }
  actions.push(['Select shared route',()=>choose('trunk',hitId)],
   ['Ungroup shared route',()=>{choose('trunk',hitId);removeSelected();}]);
 }else if(!unrouted&&!partTarget&&(aligned||wire)){
  const pos=pointer(event),runs=aligned?wireBundles.filter(b=>b.id===aligned.dataset.bundle):singleWireSpans([wire.dataset.wire]);
  const match=runs.map(run=>({run,hit:bundleHit(run,pos)})).filter(x=>x.hit).sort((a,b)=>a.hit.distance-b.hit.distance)[0];
  if(match){
   actions.push(['Add zip tie here',()=>insertBundleConnector(match.run,match.hit,'zip-tie')]);
   if(supportsPowerpole(match.hit.span.wireIds))
    actions.push(['Add Powerpole here',()=>insertBundleConnector(match.run,match.hit,'powerpole')]);
  }
 }
 if(!actions.length)return;
 event.preventDefault();
 for(const [label,action] of actions){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;
  button.addEventListener('click',()=>{closeCanvasMenu();action();});
  canvasMenu.append(button);
 }
 canvasMenu.hidden=false;
 const {width,height}=canvasMenu.getBoundingClientRect();
 canvasMenu.style.left=Math.max(0,Math.min(event.clientX,window.innerWidth-width))+'px';
 canvasMenu.style.top=Math.max(0,Math.min(event.clientY,window.innerHeight-height))+'px';
 canvasMenu.firstElementChild.focus();
});
document.addEventListener('pointerdown',event=>{if(!canvasMenu.hidden&&!canvasMenu.contains(event.target))closeCanvasMenu();});
document.addEventListener('keydown',event=>{
 if(canvasMenu.hidden||event.key!=='Escape')return;
 event.preventDefault();event.stopImmediatePropagation();closeCanvasMenu();svg.focus();
},true);

svg.addEventListener('pointerdown',event=>{
 if(event.button!==0&&event.button!==1)return;const pos=pointer(event);svg.focus();const port=event.target.closest('[data-port]'),part=event.target.closest('[data-part]'),board=event.target.closest('[data-board]'),wire=event.target.closest('[data-wire]'),trunk=event.target.closest('[data-trunk]'),external=event.target.closest('[data-external]'),bundle=event.target.closest('[data-bundle]');
 if(spaceHeld||event.button===1){
  event.preventDefault();spacePanned=spaceHeld;drag={kind:'pan',start:pos};
  svg.setPointerCapture(event.pointerId);return;
 }
 const canBadge=event.target.closest('[data-can-id]');
 if(canBadge&&!draft&&!reconnecting&&!placing){
  const p=partBy(canBadge.dataset.canId),cap=canCapabilities(definition(p),p.type);
  choose('part',p.id);
  if(cap.fixedCanId===undefined){
   const input=$('#can-id-input'),editor=$('#can-id-editor');
   editor.dataset.part=p.id;$('#can-id-title').textContent=p.name+' CAN ID';
   input.value=p.canId??'';input.min=cap.minId;input.max=cap.maxId;
   editor.showModal();input.focus();input.select?.();
  }
  return;
 }
 const grip=event.target.closest('[data-bank-grip]');
 if(grip&&event.button===0){
  event.preventDefault();
  beginBankDrag(partBy(grip.dataset.bankGrip),pos,event);return;
 }
 if(draft?.trunk){
  const target=trunkDraftTarget(pos,port?.dataset);
  if(target)routeTrunkPort(target);
  else {commitDraftCorner(pos);renderCanvas();}
  return;
 }
 if(placing){const {board,x,y}=placementAt(pos);if(!board){toast('Add a board to the project before placing components.');return;}snapshot();const p={id:id(),type:placing,name:library[placing].name,board:board.id,x,y,angle:0,side:layer==='back'?'back':'front'};project.parts.push(p);selected={kind:'part',id:p.id};setTool('select');update();status(p.name+' placed.');return;}

 if(viaMode){addVia(pos);return;}if(external&&!draft){moduleUI.reviewExternal(undefined,external.dataset.external);return;}
 const blocked=wire?.dataset.blockedRoute;
 if(blocked&&!draft&&!reconnecting&&!event.shiftKey){
  const owner=wireBy(wire.dataset.wire);
  selected={kind:'wire',id:owner.id};wireSection=blocked;
  const runs=editableWireRuns(owner);
  let nearest=Infinity;
  for(const run of runs){
   for(let i=1;i<run.controls.length;i++){
    const d=pointSegment(pos,run.controls[i-1].point,run.controls[i].point);
    if(d>=nearest)continue;
    nearest=d;
    drag={kind:'handle',id:owner.id,midRun:run,midSegment:i,insertion:pos,fromPath:true,
     start:pos,client:[event.clientX,event.clientY]};
   }
  }
  if(drag)svg.setPointerCapture(event.pointerId);
  render();status('Unrouted span. Drag the dashed line or its midpoint to place a corner.');return;
 }
 const warning=event.target.closest('[data-bend-warning]');
 const wireHandle=event.target.closest('[data-handle]'),trunkHandle=event.target.closest('[data-trunk-handle]');
 const midpoint=event.target.closest('[data-midpoint]'),trunkMid=event.target.closest('[data-trunk-midpoint]');
 if(!port&&!warning&&!wireHandle&&!trunkHandle&&!midpoint&&!trunkMid&&!draft&&!reconnecting){
  const bank=nearestTrunkBank(pos,project.parts.filter(p=>p.type==='connector-bank'&&bankTrunk(p.id)&&
   (layer==='both'||layer===(p.side||'front'))));
  if(bank){beginBankDrag(partBy(bank),pos,event,{part:bank,port:'trunk'});return;}
 }
 const label=event.target.closest('[data-trunk-label]');
 if(label&&!draft&&!reconnecting){
  const t=project.trunks.find(t=>t.id===label.dataset.trunkLabel);
  const route=trunkRoute(project,t,{library}),anchor=trunkLabelAnchor(route,t.labelPosition);
  drag={kind:'trunk-label',id:t.id,route,before:t.labelPosition,start:pos,anchor,client:[event.clientX,event.clientY]};
  svg.setPointerCapture(event.pointerId);choose('trunk',t.id);return;
 }
 const component=partBy(port?.dataset.part||part?.dataset.part);
 if(event.button===0&&component?.type==='connector-bank'&&!draft&&!reconnecting){
  const end=port&&(layer==='both'||layer===(component.side||'front'))?{part:component.id,port:port.dataset.port}:null;
  beginBankDrag(component,pos,event,end);return;
 }
 if(port&&(layer==='both'||layer===(component?.side||'front'))){
  const end={part:port.dataset.part,port:port.dataset.port};
  if(component.type==='pdh'&&!draft&&!reconnecting){
   const occupants=endpointOccupants(project,end);
   if(occupants.length===1){
    const {wire,end:which}=occupants[0],w=wireBy(wire);
    const lead=unbundledPlan(w).runs.map(run=>componentLead(w,run,which))
     .find(candidate=>candidate?.endpoint.part===end.part&&candidate.endpoint.port===end.port);
    if(lead){
     drag={kind:'connector-lead',lead,start:pos,port:end,client:[event.clientX,event.clientY]};
     svg.setPointerCapture(event.pointerId);return;
    }
   }
  }
  activateCanvasPort(end);return;
 }

 const resize=event.target.closest('[data-resize-board]');
 if(event.button===0&&resize&&!draft&&!reconnecting){
  const b=boardBy(resize.dataset.resizeBoard);selected={kind:'board',id:b.id};
  snapshot();drag={kind:'resize-board',id:b.id,edge:resize.dataset.edge,start:pos,box:bounds(b.outline)};
  svg.setPointerCapture(event.pointerId);render();return;
 }
 if(event.button===0&&event.target.closest('[data-selected-corner]')&&selected?.corners?.length&&!draft&&!reconnecting){
  drag=partMoveGesture(selected.ids||[],selected.corners,pos);
  svg.setPointerCapture(event.pointerId);return;
 }
 let warningHandle;
 if(event.button===0&&warning&&!draft&&!reconnecting){
  const w=wireBy(warning.dataset.bendWarning);
  if(!w)return;
  selected={kind:'wire',id:w.id};
  wireSection=warning.dataset.bendSection;
  const edit=routeEditor(w);
  let nearest=Infinity;
  for(const [routeRun,run] of editableWireRuns(w).entries()){
   const controls=run.controls||[];
   for(let i=1;i<controls.length-1;i++){
    const control=controls[i],index=control.sourceIndex-1;
    if(edit.points[index]?.bundlePoint||edit.points[index]?.locked||edit.points[index]?.generated)continue;

    const distance=length([control.point,pos]);
    if(distance>=nearest)continue;
    nearest=distance;
    warningHandle={dataset:{handle:control.sourceIndex===null?'':index,routeRun,routeControl:i}};
   }
  }
  if(!warningHandle){render();return;}
 }
 const sharedHandle=event.target.closest('[data-shared-corner]');
 if(event.button===0&&sharedHandle&&!draft&&!reconnecting){
  const bundle=wireBundles.find(b=>b.id===selected?.id);
  const point=sharedHandle.dataset.sharedCorner.split(',').map(Number);
  if(bundle){
   const entries=sharedCornerEntries(point,bundle.side,bundle.wireIds);
   if(entries.length>1){drag={kind:'shared-corner',entries,point,start:pos};svg.setPointerCapture(event.pointerId);return;}
  }
 }
 if(event.button===0&&event.shiftKey&&!draft&&!reconnecting&&(wire||bundle)){
  const item=wireBundles.find(b=>b.id===bundle?.dataset.bundle),hit=item&&bundleHit(item,pos);
  const id=wire?.dataset.wire||(hit&&closestBundleWire(hit,pos));
  if(id){
   const ids=selected?.wires||((selected?.kind==='wire')?[selected.id]:[]);
   const wires=ids.includes(id)?ids.filter(w=>w!==id):[...ids,id];
   selected=wires.length>1?{kind:'wires',wires}:wires.length?{kind:'wire',id:wires[0]}:null;
   event.preventDefault();render();return;
  }
 }
 if(event.button===0&&!warningHandle&&!part&&!draft&&!reconnecting&&!wireHandle&&!trunkHandle&&!midpoint&&!trunkMid&&!event.target.closest('[data-rotate-handle]')){
  const lead=hitConnectorLead(pos);
  if(lead){
   selected={kind:'wire',id:lead.w.id};
   drag={kind:'connector-lead',lead,start:pos};
   svg.setPointerCapture(event.pointerId);render();return;
  }
 }
 if(bundle&&!draft&&!reconnecting&&event.button===0&&!midpoint&&!wireHandle){
  const b=wireBundles.find(b=>b.id===bundle.dataset.bundle),hit=b&&bundleHit(b,pos);
  if(!hit)return;
  const now=performance.now(),tap=lastBundleTap;
  if(tap?.bundle===b.id&&now-tap.time<450&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<9){
   event.preventDefault();lastBundleTap=null;drag=null;insertBundleConnector(b,hit);return;
  }
  lastBundleTap={bundle:b.id,time:now,x:event.clientX,y:event.clientY};
  const coordinate=hit.span.axis==='x'?1:0,sign=bundleLaneSign(hit.span,hit.point,routingReferences),offset=(pos[coordinate]-hit.point[coordinate])*sign;
  const member=hit.span.members.reduce((best,m)=>!best||Math.abs(m.offset-offset)<Math.abs(best.offset-offset)?m:best,null);
  if(member&&['x','y'].includes(hit.span.axis)){
   drag={kind:'bundle-lane',bundle:b,wireId:member.wireId,order:[...b.wireIds],start:pos[coordinate],coordinate,sign,offset:member.offset};
   svg.setPointerCapture(event.pointerId);
  }
  choose('bundle',b.id);return;
 }
 if(draft){commitDraftCorner(pos);renderCanvas();return;}
 const handle=midpoint?null:warningHandle||wireHandle,rot=event.target.closest('[data-rotate-handle]');
 if(rot){const p=chosen(),d=definition(p),g=globalPart(p);snapshot();drag={kind:'rotate',id:p.id,center:transform([d.w/2,d.h/2],g.x,g.y,p.angle),radius:rotationRingRadius(d.w,d.h),step:45};svg.setPointerCapture(event.pointerId);return;}
 if(event.button===0&&(handle||midpoint||trunkHandle||trunkMid)){
  const trunk=!!(trunkHandle||trunkMid),owner=chosen(),target=trunk?(trunkHandle||trunkMid):(handle||midpoint);
  let index=Number(target.dataset.handle??target.dataset.midpoint??target.dataset.trunkHandle??target.dataset.trunkMidpoint);
  const run=target.dataset.routeRun===undefined?null:editableWireRuns(owner)[Number(target.dataset.routeRun)],controlIndex=Number(target.dataset.routeControl);
  const key=run?`${target.dataset.routeRun}:${controlIndex}`:index;
  const implicitTrunk=trunkHandle?.dataset.implicitX!==undefined;
  const corner=handle||trunkHandle,now=performance.now(),tap=lastRoutePointTap;
  if(corner&&tap?.wire===owner.id&&tap.index===key&&tap.section===(trunk?null:wireSection)&&
   now-tap.time<450&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<9){
   event.preventDefault();lastRoutePointTap=null;drag=null;
   if(implicitTrunk){status('Drag this bend to pin it.');return;}
   if(run){
    const c=run.controls[controlIndex];
    if(c.generated){status('This bend follows the adjacent points. Drag it to pin it.');return;}
    snapshot();
    index=c.sourceIndex-1;
   }else snapshot();
   if(trunk)removeTrunkCorner(owner,index);else removeNode(owner,index);
   update();status('Route point removed. Undo restores it.');return;
  }
  lastRoutePointTap=corner?{wire:owner.id,index:key,section:trunk?null:wireSection,time:now,x:event.clientX,y:event.clientY}:null;
  drag={kind:trunk?'trunk-handle':'handle',id:owner.id,index,run,controlIndex,start:pos,client:[event.clientX,event.clientY],
   insertion:implicitTrunk?[Number(target.dataset.implicitX),Number(target.dataset.implicitY)]:corner?null:[Number(target.dataset.x),Number(target.dataset.y)],implicitTrunk,midRun:target.dataset.midRun===undefined?null:editableWireRuns(owner)[Number(target.dataset.midRun)],midSegment:Number(target.dataset.midSegment)};
  svg.setPointerCapture(event.pointerId);if(warningHandle)render();return;
 }
 if(part&&selected?.kind==='parts'&&selected.ids.includes(part.dataset.part)){
  drag=partMoveGesture(selected.ids,selected.corners||[],pos);
 }else if(part){selected={kind:'part',id:part.dataset.part};drag=partMoveGesture([selected.id],[],pos);}
 else if(board){selected={kind:'board',id:board.dataset.board};if(event.target.hasAttribute('data-board-drag')){const b=chosen();snapshot();drag={kind:'board',id:b.id,start:pos,x:b.x,y:b.y};}}
 else if(wire){
  const id=wire.dataset.wire,now=performance.now(),tap=lastWireTap;
  if(event.button===0&&tap?.id===id&&now-tap.time<450&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<9){
   const hit=singleWireSpans([id]).map(run=>({side:run.side,hit:bundleHit(run,pos)})).filter(r=>r.hit).sort((a,b)=>a.hit.distance-b.hit.distance)[0];
   if(hit){event.preventDefault();lastWireTap=null;drag=null;insertBundleConnector(hit,hit.hit);return;}
  }
  lastWireTap={id,time:now,x:event.clientX,y:event.clientY};
  selected={kind:'wire',id};beginWireDrag(wireBy(id),pos);
 }
 else if(trunk){
  const hits=trunksAt(pos,trunk.dataset.trunk),current=selected?.kind==='trunk'?hits.findIndex(t=>t.id===selected.id):-1;
  selected={kind:'trunk',id:current<0?trunk.dataset.trunk:hits[(current+1)%hits.length].id};
  if(hits.length>1)status('Overlapping trunks. Click again to select the next one, or start rerouting at a bank.');
 }
 else selected=null;
 if(!drag&&!part&&!wire&&!trunk&&!external&&!bundle&&!event.target.hasAttribute('data-board-drag'))drag={kind:'box',start:pos,board:board?.dataset.board,passed:false,client:[event.clientX,event.clientY]};
 if(drag)svg.setPointerCapture(event.pointerId);render();
});
svg.addEventListener('pointermove',event=>{
 const pos=pointer(event);pointerOnCanvas=true;
 if(placing){placementPointer=pos;renderCanvas();}
 if(drag?.kind==='trunk-label'){
  if(!drag.changed&&Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])<4)return;
  const position=trunkLabelPlacement(drag.route,pos.map((n,i)=>n+drag.anchor[i]-drag.start[i]));
  if(position){drag.changed=true;drag.preview=position;
   const t=project.trunks.find(t=>t.id===drag.id);
   t.labelPosition=position;renderCanvas();
  }
  return;
 }
 if(drag?.kind==='box'){
  drag.passed||=Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])>=4;
  if(drag.passed){drag.current=pos;renderCanvas();}
  return;
 }
 if(drag?.kind==='move-selection'){
  const {start,ids}=drag,part=ids.length===1?partBy(ids[0]):null;
  drag.delta=pos.map((n,i)=>part?snap((i?part.y:part.x)+n-start[i])-(i?part.y:part.x):snap(n-start[i]));
  previewSelectionMove(drag);return;
 }
 if(drag?.kind==='resize-board'){resizeBoard(drag,pos);return;}

 if(reconnecting){const port=event.target.closest('[data-port]');reconnecting.cursor=port?portPosition(port.dataset)||pos:pos;renderCanvas();}if(draft){draft.cursor=pos;renderCanvas();}
 if(!drag)return;if(lastRoutePointTap&&Math.hypot(event.clientX-lastRoutePointTap.x,event.clientY-lastRoutePointTap.y)>9)lastRoutePointTap=null;
 if(drag.kind==='bundle-lane'){
  const offset=drag.offset+(pos[drag.coordinate]-drag.start)*drag.sign;
  const target=drag.bundle.members.reduce((best,m,i,list)=>Math.abs(m.offset-offset)<Math.abs(list[best].offset-offset)?i:best,0);
  const current=drag.slot??drag.order.indexOf(drag.wireId);
  if(target!==current){
   if(drag.slot===undefined)snapshot();
   drag.slot=target;lastBundleTap=null;
   persistLaneOrder(drag.bundle,drag.wireId,target,drag.order);renderCanvas();
  }
  return;
 }
 if(drag.kind==='bank'){
  if(!drag.moved){
   if(Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])<4)return;
   snapshot();drag.moved=true;
   const bank=partBy(drag.id);
   if(bank.inlineConnector&&!bankTrunk(bank.id)){
    drag.baseBank=structuredClone(bank);
    drag.baseWires=project.wires.filter(w=>bank.inlineConnector.wireIds.includes(w.id)).map(w=>structuredClone(w));
    drag.baseRoutes=routingReferences;
    drag.baseBundles=[...wireBundles,...singleWireSpans(bank.inlineConnector.wireIds)];
   }
   const trunk=bankTrunk(drag.id);
   if(trunk){
    drag.motion=partMoveGesture([bank.id],[],drag.start);
    drag.baseProject=structuredClone(project);
   }
   for(const w of project.wires)if(w.from.part===drag.id||w.to.part===drag.id||trunk&&w.harness?.trunk===trunk.id||w.bankBreakout?.bank===drag.id)clearRoute(w);
  }
  const bank=partBy(drag.id),delta=pos.map((n,i)=>n-drag.start[i]);
  if(drag.motion){
   project=structuredClone(drag.baseProject);
   const shift=[snap(drag.x+delta[0])-drag.x,snap(drag.y+delta[1])-drag.y];
   translateSelection(drag.motion,shift);
  }else if(bank.inlineConnector&&!bankTrunk(bank.id)){
   const board=boardBy(bank.board),point=drag.center.map((n,i)=>n+delta[i]);
   const allowed=()=>true;
   Object.assign(bank,structuredClone(drag.baseBank));
   for(const original of drag.baseWires)Object.assign(wireBy(original.id),original);
   const shifted=point.map(snap);
   if(!reshapeInlineConnector(project,bank,board,drag.center,shifted,drag.baseRoutes,allowed)){
    slideInlineConnector(bank,board,drag.baseBundles,point,allowed,drag.baseRoutes);
   }
  }else{
   bank.x=snap(drag.x+delta[0]);bank.y=snap(drag.y+delta[1]);
  }
  renderCanvas();return;
 }
 if(drag.kind==='pan'){const matrix=svg.getScreenCTM().inverse(),p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);view[0]+=drag.start[0]-p.x;view[1]+=drag.start[1]-p.y;renderCanvas();return;}
 if(drag.kind==='rotate'){const p=partBy(drag.id),d=definition(p),b=boardBy(p.board);const rotation=rotationAtPointer(drag.center,pos,drag.radius);p.angle=rotation.angle;drag.step=rotation.step;const delta=transform([d.w/2,d.h/2],0,0,p.angle);p.x=drag.center[0]-b.x-delta[0];p.y=drag.center[1]-b.y-delta[1];}
 else if(drag.kind==='connector-lead'){
  if(drag.port&&!drag.target&&Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])<2)return;
  drag.target=pos;previewConnectorLead(drag);return;
 }
 else if(drag.kind==='wire-run'){moveWireRun(drag,pos);return;}
 else if(drag.kind==='shared-corner'){
  if(length([pos,drag.start])>.5||drag.edits)moveSharedCorner(drag,pos);
  return;
 }
 else if(drag.kind==='trunk-handle'||drag.kind==='handle'){
  const trunk=drag.kind==='trunk-handle',owner=trunk?project.trunks.find(t=>t.id===drag.id):wireBy(drag.id),edit=trunk?owner:routeEditor(owner);
  if(!drag.changed){
   const travel=Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1]);
   if(travel>=1&&!trunk&&!drag.insertion&&drag.run&&!edit.points[drag.run.controls[drag.controlIndex].sourceIndex-1]?.explicit){
    const control=drag.run.controls[drag.controlIndex];
    if(travel>=4){
     const entries=sharedCornerEntries(control.point,drag.run.side,null,owner.id);
     if(entries.length>1){
      lastRoutePointTap=null;
      drag={kind:'shared-corner',entries,point:control.point,start:drag.start};
      moveSharedCorner(drag,pos);return;
     }
    }
    const lead=['from','to'].map(end=>componentLead(owner,drag.run,end)).find(candidate=>
     candidate&&length([control.point,candidate.turn])<1e-6);
    if(lead){
     const delta=pos.map((n,i)=>Math.abs(n-drag.start[i]));
     if(delta[1-lead.along]>delta[lead.along]&&connectorLeadPeers(lead).length){
      lastRoutePointTap=null;
      drag={kind:'connector-lead',lead,start:drag.start,target:pos};
      previewConnectorLead(drag);return;
     }
    }
   }
   if(!trunk&&drag.insertion&&drag.midRun&&!drag.midRun.blocked&&!drag.fromPath&&travel>=1){
    const controls=drag.midRun.controls,segment=drag.midSegment;
    const lead=segment===1?componentLead(owner,drag.midRun,'from'):segment===controls.length-1?componentLead(owner,drag.midRun,'to'):null;
    if(lead&&connectorLeadPeers(lead).length&&Math.abs(pos[1-lead.along]-drag.start[1-lead.along])>Math.abs(pos[lead.along]-drag.start[lead.along])){
     const gesture={kind:'connector-lead',lead,start:drag.start,target:pos};
     if(planConnectorLead(gesture,pos)?.edits){drag=gesture;previewConnectorLead(drag);return;}
    }
   }
   if(travel<(drag.insertion&&!drag.fromPath?1:4))return;
   snapshot();lastRoutePointTap=null;
   const dx=Math.abs(pos[0]-drag.start[0]),dy=Math.abs(pos[1]-drag.start[1]);
   const freeRun=drag.run&&(!edit.points.length||edit.points.some(n=>n.explicit)||drag.run.controls.length===3||dx<=3*dy&&dy<=3*dx);
   if(freeRun){
    const control=drag.run.controls[drag.controlIndex];
    drag.index=control.sourceIndex===null?insertIntent(edit,drag.run,drag.controlIndex,control.point):control.sourceIndex-1;
    edit.points[drag.index].explicit=true;
   }else if(drag.run)drag.index=materializeRouteRun(edit,drag.run,drag.controlIndex);
   if(trunk&&!drag.insertion&&edit.points[drag.index]){
    edit.points[drag.index].explicit=true;
   }
   if(drag.insertion){
    if(drag.midRun)drag.index=insertIntent(edit,drag.midRun,drag.midSegment,drag.insertion);
    else if(trunk){
     const [x,y]=drag.insertion;
     edit.points.splice(drag.index,0,{type:'waypoint',x,y,explicit:true});
     edit.breaks=insertBreaks(edit.breaks||[],drag.index);
    }
   }
   drag.nodes=structuredClone(edit.points);drag.breaks=[...(edit.breaks||[])];
   drag.context=trunk?trunkCornerContext(owner):cornerContext(owner);

   drag.snapSegments=cornerSnapSegments(drag);
   if(drag.run&&edit.points[drag.index].explicit){
    const controls=drag.run.controls;
    drag.snapSegments=controls.slice(1).flatMap((c,i)=>i===drag.controlIndex||i===drag.controlIndex-1?[]:[[controls[i].point,c.point]]);
   }
  }
  const grid=Number($('#grid').value),target=$('#snap').checked?snapRouteCorner(pos,drag.snapSegments,grid):[...pos];
  if(drag.insertion&&drag.midRun&&!drag.midRun.blocked&&!drag.fromPath&&$('#snap').checked){
   const a=drag.midRun.controls[drag.midSegment-1].point,b=drag.midRun.controls[drag.midSegment].point;
   const along=Math.abs(a[1]-b[1])<1e-6?0:Math.abs(a[0]-b[0])<1e-6?1:null;
   if(along!==null){
    const across=1-along,span={id:drag.id,axis:along===0?'x':'y',side:drag.midRun.side,from:a,to:b};
    const coordinate=snapBundleCoordinate(pos[across],grid,span,routingReferences);
    if(Math.abs(pos[across]-drag.start[across])>Math.abs(pos[along]-drag.start[along])){
     target[along]=drag.insertion[along];target[across]=coordinate;
     drag.alignment={...span,coordinate,desired:pos[across]};
    }
   }
  }
  if(drag.insertion&&length([target,drag.insertion])<.001)target.splice(0,2,...pos);
  if(!drag.insertion&&drag.nodes[drag.index].type!=='via'&&!drag.nodes[drag.index].explicit){
   const dx=Math.abs(pos[0]-drag.start[0]),dy=Math.abs(pos[1]-drag.start[1]),origin=resolveNode(drag.nodes[drag.index],project.boards);
   if(dx>dy*3)target[1]=origin[1];
   if(dy>dx*3)target[0]=origin[0];
   if(!trunk&&drag.run){
    const across=dx>dy*3?0:dy>dx*3?1:null,along=1-across;
    drag.alignment=null;
    if(across!==null){
     const neighbor=[drag.nodes[drag.index-1],drag.nodes[drag.index+1]]
      .filter(Boolean).map(n=>resolveNode(n,project.boards))
      .find(p=>Math.abs(p[across]-origin[across])<1e-6&&Math.abs(p[along]-origin[along])>1e-6);
     if(neighbor){
      const span={id:drag.id,axis:along===0?'x':'y',side:drag.run.side,from:origin,to:neighbor};
      const snapped=Math.round(pos[across]/grid)*grid,previous=drag.previousAlignment;
      if(target[across]===snapped){
       target[across]=previous?.placement&&Math.abs(pos[across]-previous.coordinate)<=previous.placement.range?
        previous.coordinate:snapBundleCoordinate(pos[across],grid,span,routingReferences);
      }
      drag.alignment={...span,coordinate:target[across],desired:pos[across]};
      drag.previousAlignment=drag.alignment;
     }
    }
   }
  }
  const result=moveCorner(drag.nodes,drag.index,target,{boards:project.boards,...drag.context});
  if(!trunk)clearRoute(owner);
  edit.points=result.points;edit.breaks=cornerBreaks(drag.breaks,drag.index,result.index,result.points.length-drag.nodes.length);
  drag.changed=true;
 }
 else if(drag.kind==='board'){const o=boardBy(drag.id),x=snap(drag.x+pos[0]-drag.start[0]),y=snap(drag.y+pos[1]-drag.start[1]);moveBoardWithRoutes(project,o.id,x,y);}
 renderCanvas(drag.alignment);
});
function endDrag(event){
 if(!drag)return;
 if(drag.kind==='trunk-label'){
  const gesture=drag;drag=null;
  if(!gesture.changed)return;
  const t=project.trunks.find(t=>t.id===gesture.id);
  if(gesture.before)t.labelPosition=gesture.before;else delete t.labelPosition;
  if(event?.type==='pointercancel'){render();return;}
  snapshot();t.labelPosition=gesture.preview;update();return;
 }
 if(drag.kind==='trunk-handle'&&drag.insertion&&!drag.implicitTrunk&&!drag.changed&&event?.type==='pointerup'){
  const t=project.trunks.find(t=>t.id===drag.id),[x,y]=drag.insertion;
  snapshot();t.points.splice(drag.index,0,{type:'waypoint',x,y,explicit:true});t.breaks=insertBreaks(t.breaks||[],drag.index);
  drag=null;update();return;
 }
 if(drag.kind==='handle'&&drag.insertion&&drag.midRun&&!drag.fromPath&&!drag.changed&&event?.type==='pointerup'){
  const gesture=drag,w=wireBy(gesture.id),edit=routeEditor(w);
  drag=null;snapshot();
  insertIntent(edit,gesture.midRun,gesture.midSegment,gesture.insertion);clearRoute(w);update();return;
 }
 if(drag.kind==='pan'){drag=null;return;}
 if(drag.kind==='resize-board'){
  if(event?.type==='pointercancel')resizeBoard(drag,drag.start);
  drag=null;update();return;
 }
 if(drag.kind==='move-selection'){
  const gesture=drag;drag=null;
  if(event?.type==='pointercancel'||!gesture.delta?.some(Boolean)){render();return;}
  snapshot();translateSelection(gesture,gesture.delta);
  if(gesture.ids.length===1){
   const p=partBy(gesture.ids[0]),d=definition(p),g=globalPart(p),target=boardAt(transform([d.w/2,d.h/2],g.x,g.y,p.angle));
   if(target&&p.board!==target.id)attachPartToBoard(project,p.id,target.id);
  }
  for(const corner of selected?.corners||[])corner.point=corner.point.map((n,i)=>n+gesture.delta[i]);
  update();return;
 }
 if(drag.kind==='shared-corner'){
  if(drag.edits&&event?.type!=='pointercancel'&&Number.isFinite(event?.clientX)&&Number.isFinite(event?.clientY))moveSharedCorner(drag,pointer(event));
  drag=null;update();return;
 }
 if(drag.kind==='connector-lead'){
  const gesture=drag,{target,port}=gesture;
  drag=null;
  if(event?.type==='pointercancel'){render();return;}
  if(target){
   const release=Number.isFinite(event?.clientX)&&Number.isFinite(event?.clientY)?pointer(event):target;
   const proposal=planConnectorLead(gesture,release);
   if(proposal?.edits){
    snapshot();applyConnectorLead(proposal);
    renderCanvas(proposal.alignment);commitLanePlacement(proposal.alignment);
    status('Aligned connector leads on a shared grid line.');
   }else if(proposal?.error)status(proposal.error);
   update();
  }
  else if(port)activateCanvasPort(port);
  else render();
  return;
 }
 if(drag.kind==='box'){
  const box=drag.current&&selectionBox(drag.start,drag.current);
  if(box&&event?.type!=='pointercancel'){
   const ids=project.parts.filter(part=>{
    if(layer!=='both'&&(part.side||'front')!==layer)return false;
    const rect=bounds(partPoly(part));
    return rect.minX<=box.x+box.w&&rect.maxX>=box.x&&rect.minY<=box.y+box.h&&rect.maxY>=box.y;
   }).map(part=>part.id);
   const wires=project.wires.filter(w=>{
    const route=plan(w),visible=run=>layer==='both'||layer===run.side;
    return route.runs.some(run=>visible(run)&&run.samples.some((b,i)=>i>0&&segmentIntersectsBox(run.samples[i-1],b,box)))||
     route.segments.some(run=>run.broken&&visible(run)&&segmentIntersectsBox(run.from,run.to,box));
   }).map(w=>w.id);
   const corners=selectedRouteCorners(box);
   selected=ids.length&&(wires.length||corners.length)?{kind:'parts',ids,wires,corners}:
    wires.length>1||corners.length?{kind:'wires',wires,corners}:
    wires.length?{kind:'wire',id:wires[0]}:ids.length>1?{kind:'parts',ids}:ids.length?{kind:'part',id:ids[0]}:null;
  }
  drag=null;render();return;
 }
 if(drag.kind==='bank'&&!drag.moved){
  const end=drag.end;drag=null;
  if(end&&event?.type!=='pointercancel')activateCanvasPort(end);
  return;
 }
 if(drag.kind==='bank'&&!bankTrunk(drag.id)){
  const p=partBy(drag.id),d=definition(p),g=globalPart(p),target=boardAt(transform([d.w/2,d.h/2],g.x,g.y,p.angle));
  if(target&&target.id!==p.board){
   const result=attachPartToBoard(project,p.id,target.id);
   status(`Attached ${p.name} to ${target.name}.`);
   if(result.releasedCircuits)toast(`${result.releasedCircuits} circuit(s) retain their endpoints and need a new trunk arrangement on this board.`);
  }
 }
 if(event?.type==='pointercancel'&&drag.changed&&['handle','trunk-handle'].includes(drag.kind)){
  drag=null;project=JSON.parse(history.pop());update();return;
 }
 if(drag.changed&&event?.type!=='pointercancel'){
  if(drag.kind==='wire-run'&&Number.isFinite(event?.clientX)&&Number.isFinite(event?.clientY))moveWireRun(drag,pointer(event));
  commitLanePlacement(drag.alignment);
 }
 if(drag.changed){
  const trunk=drag.kind==='trunk-handle',owner=trunk?project.trunks.find(t=>t.id===drag.id):wireBy(drag.id);
  const edit=trunk?owner:routeEditor(owner),route=trunk?trunkRoute(project,owner,{library,grid:Number($('#grid').value)}):null;
  const from=trunk?route.controls[0]?.point:portPosition(edit.from),to=trunk?route.controls.at(-1)?.point:portPosition(edit.to);
  if(from&&to){
   const cuts=edit.points.some(n=>n.explicit)?0:collapseRouteLoops(edit,from,to,project.boards);
   const {removed}=simplifyRoutePoints(edit,from,to,project.boards);
   if(cuts||removed)lastRoutePointTap=null;
   if(cuts)status('Collapsed the overlapping route into a continuous run.');
  }
 }
 if(['rotate','board'].includes(drag.kind))for(const w of project.wires)clearRoute(w);
 drag=null;update();
}
svg.addEventListener('pointerup',endDrag);svg.addEventListener('pointercancel',endDrag);

function zoom(scale,center){const c=center||[view[0]+view[2]/2,view[1]+view[3]/2],width=Math.min(20000,Math.max(80,view[2]*scale)),s=width/view[2];view=[c[0]-(c[0]-view[0])*s,c[1]-(c[1]-view[1])*s,width,view[3]*s];renderCanvas();}
svg.addEventListener('wheel',event=>{event.preventDefault();zoom(Math.exp(Math.max(-200,Math.min(200,event.deltaY))*.0015),pointer(event));},{passive:false});
function fitView(){const all=project.boards.flatMap(b=>b.outline.map(p=>[p[0]+b.x,p[1]+b.y])),bb=bounds([...all,...project.parts.flatMap(p=>partPoly(p))]),r=svg.getBoundingClientRect(),aspect=r.width/r.height;let w=bb.maxX-bb.minX+130,h=bb.maxY-bb.minY+130;if(w/h<aspect)w=h*aspect;else h=w/aspect;view=[(bb.minX+bb.maxX-w)/2,(bb.minY+bb.maxY-h)/2,w,h];renderCanvas();}
function undo(){if(pickupRollback){project=pickupRollback;pickupRollback=null;reconnecting=null;draft=null;update();return;}if(!history.length)return;future.push(JSON.stringify(project));project=JSON.parse(history.pop());draft=null;update();}
function redo(){if(!future.length)return;history.push(JSON.stringify(project));project=JSON.parse(future.pop());draft=null;update();}
async function confirmAction(message){$('#confirm-message').textContent=message;$('#confirm-dialog').showModal();return new Promise(resolve=>$('#confirm-dialog').addEventListener('close',()=>resolve($('#confirm-dialog').returnValue==='yes'),{once:true}));}
function releaseTrunks(predicate){for(const t of [...(project.trunks||[])])if(predicate(t))project=detachTrunk(project,t.id).project;}
async function removeSelected(){const o=chosen();if(!o||selected.kind==='parts'||selected.kind==='wires')return;
 if(selected.kind==='trunk'){snapshot();project=detachTrunk(project,o.id).project;}
 else if(selected.kind==='board'){
  if(project.boards.length===1)return;const parts=project.parts.filter(p=>p.board===o.id);
  if(parts.length&&!await confirmAction(`Delete ${o.name}, its ${parts.length} components and their routes? Related trunks will be detached. You can undo this.`))return;
  snapshot();const ids=new Set(parts.map(p=>p.id));releaseTrunks(t=>ids.has(t.fromBank)||ids.has(t.toBank)||t.wireIds.some(id=>{const w=wireBy(id);return ids.has(w.from.part)||ids.has(w.to.part);}));
  project.wires=project.wires.filter(w=>!ids.has(w.from.part)&&!ids.has(w.to.part)&&!w.points.some(n=>n.type==='via'&&n.board===o.id));project.externalConnections=(project.externalConnections||[]).filter(s=>!ids.has(s.local.part)&&!ids.has(s.localBank?.part));project.parts=project.parts.filter(p=>p.board!==o.id);project.boards=project.boards.filter(b=>b.id!==o.id);
 }else if(selected.kind==='part'){
  snapshot();releaseTrunks(t=>[t.fromBank,t.toBank].includes(o.id)||t.wireIds.some(id=>{const w=wireBy(id);return w.from.part===o.id||w.to.part===o.id;}));
  project.externalConnections=(project.externalConnections||[]).filter(s=>s.local.part!==o.id);for(const stub of project.externalConnections)if(stub.localBank?.part===o.id){delete stub.localBank;delete stub.breakout;delete stub.originalTrunk;}for(const wire of project.wires)if(wire.bankBreakout?.bank===o.id)delete wire.bankBreakout;project.parts=project.parts.filter(p=>p.id!==o.id);project.wires=project.wires.filter(w=>w.from.part!==o.id&&w.to.part!==o.id);
 }else{snapshot();releaseTrunks(t=>t.wireIds.includes(o.id));project.wires=project.wires.filter(w=>w.id!==o.id);}
 selected=null;update();
}
function duplicate(){const o=chosen();if(!o||!['part','board'].includes(selected.kind))return;if(selected.kind==='board'){moduleUI.reviewBoard(o.id);return;}snapshot();const n=structuredClone(o);n.id=id();n.name+=' copy';n.x+=25.4;n.y+=25.4;delete n.canId;project.parts.push(n);selected.id=n.id;update();}
function setPartAngle(p,angle){for(const w of project.wires)if(w.from.part===p.id||w.to.part===p.id)clearRoute(w);const def=definition(p),c=transform([def.w/2,def.h/2],p.x,p.y,p.angle);p.angle=angle;const delta=transform([def.w/2,def.h/2],0,0,p.angle);p.x=c[0]-delta[0];p.y=c[1]-delta[1];}
function rotate(){
 if(selected?.kind==='board'){snapshot();rotateBoardWithRoutes(project,selected.id);update();return;}
 if(selected?.kind!=='part')return;
 snapshot();setPartAngle(chosen(),nextRotationSnap(chosen().angle));update();
}

function commitField(event){
 if(selected?.kind==='trunk'&&event.target.dataset.field==='name'){
  const value=event.target.value.trim(),t=chosen();
  if(!value||value.length>120){toast('Enter a trunk name from 1 to 120 characters.');renderInspector();return;}
  if(value!==t.name){snapshot();t.name=value;update();}
  return;
 }
 const field=event.target.dataset.field,o=chosen();if(event.target.dataset.switchField&&o?.type==='ethernet-switch'){try{const next=structuredClone(project),p=next.parts.find(p=>p.id===o.id),key=event.target.dataset.switchField;p.switch={...definition(p).switch,[key]:key==='portCount'?Number(event.target.value):event.target.value};rawDefinition(p,library);const valid=validateProject(next,library);snapshot();project=valid;update();}catch(error){toast(error.message);renderInspector();}return;}if(event.target.dataset.swapEnd&&selected?.kind==='wire'){try{const result=swapEquivalentPort(project,library,{wireId:o.id,end:event.target.dataset.swapEnd,port:event.target.value});const next=validateProject(result.project,library);snapshot();project=next;update();}catch(error){toast(error.message);renderInspector();}return;}if(event.target.dataset.viaDiameter!==undefined&&o){const d=Number(event.target.value);if(d>0&&d<=500){snapshot();routeEditor(o).points[Number(event.target.dataset.viaDiameter)].diameter=d;update();}return;}if(field==='canBus')return;if(field==='canId'){const next=structuredClone(project),part=next.parts.find(p=>p.id===o.id);try{if(!event.target.value.trim())delete part.canId;else part.canId=Number(event.target.value);validateCANSettings(part,library);snapshot();project=next;update();}catch(error){toast(error.message);renderInspector();}return;}if(field==='harnessSection'){wireSection=event.target.value;render();return;}if(!field||!o)return;if(selected.kind==='trunk')return;let v=event.target.value;if(event.target.type==='number'){if(!v.trim()){toast('Enter a dimension.');renderInspector();return;}v=Number(v);if(!Number.isFinite(v)||Math.abs(v)>1e6||(['width','height','w','h','scale','thickness','od','bendRadius'].includes(field)&&v<=0)||(field==='slack'&&(v<0||v*factor()>10000))||(field==='od'&&(v<.1||v>50))||(field==='bendRadius'&&(v<.1||v>1000))||(field==='thickness'&&v*factor()>100)){toast('Enter a valid dimension.');renderInspector();return;}if(field==='breakerAmps'&&!connectionModel.breakerRatings.includes(v)){toast('Choose a supported 5–40 A branch breaker rating.');renderInspector();return;}if(['x','y','width','height','w','h','slack','thickness'].includes(field))v*=factor();}
 if(selected.kind==='wire'&&field==='currentA'){
  const value=event.target.value.trim();
  if(value&&(!Number.isFinite(Number(value))||Number(value)<0)){toast('Use a nonnegative load in amps.');renderInspector();return;}
  snapshot();
  if(value)o.currentA=Number(value);else delete o.currentA;
  update();return;
 }
 if(selected.kind==='wire'&&o.harness&&field==='awg'){toast('Detach the trunk before changing a circuit gauge and connector arrangement.');renderInspector();return;}
 snapshot();if(selected.kind==='part'||selected.kind==='board')for(const w of project.wires)clearRoute(w);if(/^color[012]$/.test(field)){o.colors=[...wireSpec(o).colors];o.colors[Number(field.at(-1))]=v;}else if(field==='angle'){setPartAngle(o,v);}else if(field==='awg'){if(!gaugeAllowed(v,o.breakerAmps,wireProtection(o))){toast('This wire is too small for the selected fuse / breaker.');renderInspector();return;}o.awg=v;delete o.od;delete o.bendRadius;}else if(field==='breakerAmps'){selectFuse(o,v,wireProtection(o));}else if(field==='scale'){o.outline=o.outline.map(p=>p.map(n=>n*v));o.holes=o.holes.map(h=>h.map(p=>p.map(n=>n*v)));if(o.cadSource){o.cadSource.scale*=v;o.cadSource.origin=o.cadSource.origin.map(n=>n*v);o.cadSource.offset=o.cadSource.offset.map(n=>n*v);}}else if(field==='board'){const result=attachPartToBoard(project,o.id,v);if(result.releasedCircuits)toast('Connections retained; regroup the affected trunk circuits for the new board.');}else{if(selected.kind==='board'&&['x','y'].includes(field))moveBoardWithRoutes(project,o.id,field==='x'?v:o.x,field==='y'?v:o.y);else o[field]=v;if(selected.kind==='board'&&['width','height'].includes(field)){const {minX,minY}=bounds(o.outline);o.outline=rectangle(o.width,o.height).map(([x,y])=>[x+minX,y+minY]);}}update();
}
$('#can-id-form').addEventListener('submit',event=>{
 event.preventDefault();
 const editor=$('#can-id-editor'),part=partBy(editor.dataset.part),input=$('#can-id-input');
 if(!part)return;
 choose('part',part.id);
 commitField({target:{dataset:{field:'canId'},value:String(input.value)}});
 editor.close();
});
$('#inspector').addEventListener('change',commitField);
$('#inspector').addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('input')){event.preventDefault();commitField(event);}});
for(const handle of document.querySelectorAll('[data-toggle-panel]')){
 const name=handle.dataset.togglePanel,panel=$('#'+handle.getAttribute('aria-controls'));
 const workspace=$('.workspace'),key='fw-panel-'+name,widthKey=key+'-width';
 const direction=name==='library'?1:-1,widthProperty='--'+name+'-width';
 const minWidth=140,maxWidth=640;
 let preferredWidth=Number(localStorage.getItem(widthKey))||null,resize=null,suppressClick=false;
 const setWidth=width=>{
  preferredWidth=width;
  if(width===null)workspace.style.removeProperty(widthProperty);
  else workspace.style.setProperty(widthProperty,width+'px');
 };
 const limitWidth=width=>{
  const canvasWidth=$('main').getBoundingClientRect().width;
  const reserve=workspace.getBoundingClientRect().width<=560?210:320;
  const available=panel.getBoundingClientRect().width+canvasWidth-reserve;
  return Math.round(Math.max(minWidth,Math.min(width,maxWidth,available)));
 };
 const setCollapsed=collapsed=>{
  panel.hidden=collapsed;
  workspace.classList.toggle(name+'-collapsed',collapsed);
  handle.setAttribute('aria-expanded',String(!collapsed));
  const label=name==='library'?'Library':'Inspector';
  handle.setAttribute('aria-label',(collapsed?'Show ':'Hide ')+label);
  handle.title=collapsed?'Show '+label:'Click to hide '+label+' · Drag to resize';
  handle.innerHTML=`<span aria-hidden="true">${(name==='library')===collapsed?'›':'‹'}</span>`;
 };
 if(preferredWidth!==null)setWidth(Math.max(minWidth,Math.min(maxWidth,preferredWidth)));
 setCollapsed(localStorage.getItem(key)==='collapsed');
 handle.addEventListener('click',event=>{
  if(suppressClick&&event.detail>0){suppressClick=false;return;}
  setCollapsed(!panel.hidden);
  localStorage.setItem(key,panel.hidden?'collapsed':'expanded');
 });
 const canResize=()=>!panel.hidden&&(name==='library'||window.innerWidth>850);
 handle.addEventListener('pointerdown',event=>{
  suppressClick=false;
  if(event.button!==0||resize||!canResize())return;
  resize={pointer:event.pointerId,x:event.clientX,width:panel.getBoundingClientRect().width,preferred:preferredWidth};
  handle.setPointerCapture(event.pointerId);
 });
 handle.addEventListener('pointermove',event=>{
  if(resize?.pointer!==event.pointerId)return;
  if(!resize.moved&&Math.abs(event.clientX-resize.x)<4)return;
  resize.moved=true;
  handle.classList.add('resizing');
  setWidth(limitWidth(resize.width+(event.clientX-resize.x)*direction));
 });
 function endResize(event){
  if(resize?.pointer!==event.pointerId)return;
  if(event.type==='pointerup'){
   suppressClick=Boolean(resize.moved);
   if(resize.moved)localStorage.setItem(widthKey,String(preferredWidth));
  }else if(resize.moved)setWidth(resize.preferred);
  resize=null;
  handle.classList.remove('resizing');
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,endResize);
 handle.addEventListener('keydown',event=>{
  const delta=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
  if(!delta||!canResize())return;
  event.preventDefault();event.stopPropagation();
  setWidth(limitWidth(panel.getBoundingClientRect().width+delta*direction*(event.shiftKey?40:10)));
  localStorage.setItem(widthKey,String(preferredWidth));
 });
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button)return;const d=button.dataset;
 if(d.layoutIssue!==undefined){focusIssue(Number(d.layoutIssue));return;}
 if(button.id==='isolate-board')return toggleIsolation();
 if(button.id==='assembly-sheet'&&selected?.kind==='board')return openFabrication(true);
 if(button.id==='save-project')return downloadProject();
 if(button.id==='project-name')return openLocalProjects(true);
 if(button.id==='open-local-projects')return openLocalProjects();
 if(button.id==='export-board-drill'&&selected?.kind==='board')return openFabrication();
 if(button.id==='replace-cad'&&selected?.kind==='board')return openCad(true);
 if(button.id==='refresh-cad'&&selected?.kind==='board')return refreshDrawings(true);
 if(button.id==='clear-mounting'&&selected?.kind==='part'){snapshot();delete chosen().mounting;update();return;}
 if(button.dataset.bundlePointType&&selected?.kind==='part'){
  const bank=chosen();
  convertBundlePoint(bank,button.dataset.bundlePointType);return;
 }
 if(button.dataset.completeCopiedTrunk){
  const result=completeCopiedTrunks(project,library,{bankIds:[button.dataset.completeCopiedTrunk]});
  if(!result.trunks.length){toast('Complete the bank’s pending connections and leave clearance around its power-side bank.');return;}
  snapshot();project=validateProject(result.project,library);selected={kind:'trunk',id:result.trunks[0]};update();return;
 }
 if(button.dataset.finishTrunkAt&&draft?.trunk){routeTrunkPort(button.dataset.finishTrunkAt);return;}
 if(button.dataset.routeTrunkFrom){setTool('select');routeTrunkPort(button.dataset.routeTrunkFrom);return;}
 if(button.dataset.clearTrunkPoints){const t=(project.trunks||[]).find(t=>t.id===button.dataset.clearTrunkPoints);if(t){snapshot();t.points=[];t.breaks=[];update();}return;}if(button.id==='review-module-copies'&&selected?.kind==='board'){moduleUI.reviewBoard(selected.id,Number($('#module-copy-count').value));return;}if(d.tab)setTab(d.tab);if(d.add){setTool('select');placementPointer=null;placing=d.add;renderLibrary();renderCanvas();status('Click a board to place '+library[placing].name+'.');}
 if(d.chooseBundle)choose('bundle',d.chooseBundle);if(d.chooseBoard)choose('board',d.chooseBoard);if(d.chooseWire)choose('wire',d.chooseWire);if(d.startPort)startPort(selected.id,d.startPort);if(d.reconnect){const wire=selected.id;setTool('select');reconnecting={wire,end:d.reconnect};toast('Click a matching real connector for this endpoint.');}if(d.break!==undefined&&selected?.kind==='wire'){snapshot();const w=routeEditor(chosen()),i=Number(d.break);w.breaks=w.breaks.includes(i)?w.breaks.filter(x=>x!==i):[...w.breaks,i];update();}if(d.removeVia!==undefined){snapshot();removeNode(chosen(),Number(d.removeVia));update();}
 const actions={'undo':undo,'redo':redo,'zoom-in':()=>zoom(.8),'zoom-out':()=>zoom(1.25),'fit':fitView,'rotate':rotate,'rotate-drag':()=>{svg.focus();toast('Drag the rotation handle. Inside the ring snaps to absolute 45°; outside allows 1° increments.');},'via-tool':()=>{if(!draft&&selected?.kind!=='wire'){toast('Start or select a route first.');return;}viaMode=!viaMode;renderCanvas();},'wire-via':()=>{viaMode=true;renderCanvas();},'interboard-breaks':()=>{const w=routeEditor(chosen()),segments=plan(w).segments.filter(s=>{const a=boardAt(s.from,true),b=boardAt(s.to,true);return a&&b&&a.id!==b.id;});if(!segments.length){toast('No segment directly joins two board outlines. Use the segment Length break buttons.');return;}snapshot();w.breaks=[...new Set([...w.breaks,...segments.map(s=>s.index)])];update();},'duplicate':duplicate,'delete':removeSelected,'simplify-route':simplifySelectedWire,'clear-points':()=>{snapshot();clearRoute(chosen());const e=routeEditor(chosen());e.points=[];e.breaks=[];update();},'add-board':()=>$('#board-dialog').showModal(),'import-board':()=>openCad(),'open-project':()=>$('#project-file').click(),'load-example':async()=>{if(await confirmAction('Replace this layout with the starter example? Save a project file first to keep a separate copy. You can undo this.')){snapshot();project=validateProject(demo(),library);selected=null;setTool('select');update();fitView();}},'sample-cad':loadShapedExample};actions[button.id]?.();if(button.classList.contains('close-dialog'))button.closest('dialog').close();
});
$('#search').addEventListener('input',renderLibrary);$('#catalog-scope').addEventListener('change',renderLibrary);$('#units').addEventListener('change',()=>{units=$('#units').value;localStorage.setItem('fw-units',units);renderLibrary();render();});$('#grid').addEventListener('change',()=>{project.gridSpacing=Number($('#grid').value);update();});$('#layer').addEventListener('change',()=>{layer=$('#layer').value;renderCanvas();});
$('#board-form').addEventListener('submit',event=>{event.preventDefault();const f=new FormData(event.target),scale=f.get('units')==='in'?25.4:1,w=Number(f.get('width'))*scale,h=Number(f.get('height'))*scale;if(!w||!h||w>20000||h>20000){toast('Use positive board dimensions up to 20,000 mm.');return;}const bb=bounds(project.boards.flatMap(b=>b.outline.map(p=>[p[0]+b.x,p[1]+b.y])));snapshot();const b={id:id(),name:f.get('name'),shape:'rectangle',x:bb.maxX+50,y:bb.minY,width:w,height:h,thickness:3.2,outline:rectangle(w,h),holes:[]};project.boards.push(b);selected={kind:'board',id:b.id};$('#board-dialog').close();setTab('boards');update();fitView();});
function openCad(replace=false){
 const form=$('#cad-form'),source=replace?chosen().cadSource:null,link=github.linked();
 form.reset();
 form.dataset.board=replace?chosen().id:'';
 $('#cad-error').textContent='';
 $('#cad-title').textContent=replace?'Replace board drawing':'Import CAD outlines';
 $('#cad-submit').textContent=replace?'Update board':'Import into assembly';
 form.elements.units.value=String(source?.scale||1);
 if(!form.elements.units.value&&source){form.elements.units.add(new Option(source.scale+' mm per unit',source.scale));form.elements.units.value=String(source.scale);}
 $('#cad-repo').hidden=!link;
 $('#cad-branch').textContent=link?link.repo+' · '+link.branch:'';
 form.elements.path.value=link&&source?.repo===link.repo&&source?.branch===link.branch?source.path||'':'';
 form.elements.file.required=!form.elements.path.value;
 $('#cad-dialog').showModal();
}
function parseDrawing(text,file,scale){
 if(!validPath(file))throw Error('Choose an SVG or ASCII DXF file.');
 return /\.svg$/i.test(file)?parseSVG(text,scale):parseDXF(text,scale);
}
function applyDrawing(board,contours,source){
 const next=cadGeometry(contours,source,board.cadSource?.index||0,board.cadSource);
 const parts=project.parts.filter(p=>p.board===board.id);
 const collisions=parts.filter(p=>fits(partPoly(p,true),board.outline,board.holes)&&!fits(partPoly(p,true),next.outline,next.holes));
 if(collisions.length)throw Error('The new outline or cutouts conflict with '+collisions.map(p=>p.name).join(', ')+'. Move these parts before updating.');
 const mounts=parts.flatMap(p=>mountingHoles(p,definition(p)));
 drillHoles(next,mounts,viaNodes().filter(v=>v.board===board.id));
 return next;
}
function addContours(contours,name,source){
 const bb=bounds(contours.flatMap(c=>c.outline)),existing=bounds(project.boards.flatMap(b=>b.outline.map(p=>[p[0]+b.x,p[1]+b.y])));
 if(project.boards.length+contours.length>100)throw Error('A project can have at most 100 boards.');
 const added=contours.map((c,i)=>{
  const own=bounds(c.outline),geometry=cadGeometry(contours,source||{file:name,scale:1},i);
  if(!source)delete geometry.cadSource;
  return {id:id(),name:name.slice(0,110)+(contours.length>1?' '+(i+1):''),shape:'cad',thickness:3.2,x:existing.maxX+50+own.minX-bb.minX,y:own.minY-bb.minY,...geometry};
 });
 snapshot();project.boards.push(...added);selected={kind:'board',id:added[0].id};setTab('boards');update();fitView();
 toast('Imported '+added.length+' board(s). Confirm dimensions in the inspector.');
}
$('#cad-form').querySelector('[name=file]')?.addEventListener('change',event=>{
 if(event.target.files.length)$('#cad-form').elements.path.value='';
});
$('#cad-form').querySelector('[name=path]')?.addEventListener('input',event=>{
 const file=$('#cad-form').elements.file;
 file.required=!event.target.value.trim();
 if(!file.required)file.value='';
});
$('#cad-form').addEventListener('submit',async event=>{
 event.preventDefault();
 const form=event.target,f=new FormData(form),file=f.get('file'),path=f.get('path').trim(),scale=Number(f.get('units')),active=project,board=boardBy(form.dataset.board);
 try{
  let text,source;
  if(path){
   const link=github.linked();
   if(!link||!validPath(path))throw Error('Choose a repository-relative SVG or DXF path in the linked design.');
   if(file.size)throw Error('Choose either a local file or a repository path.');
   const ref={repo:link.repo,branch:link.branch,path},value=await github.readCad(ref);
   source={...ref,file:path.split('/').at(-1),scale,sha:value.sha};text=value.text;
  }else{
   if(file.size>5e6)throw Error('Choose an outline file smaller than 5 MB.');
   text=await file.text();source={file:file.name,scale};
  }
  if(active!==project||!$('#cad-dialog').open)throw Error('The active design changed. Import the drawing again.');
  const contours=parseDrawing(text,source.file,scale);
  if(board){
   const next=applyDrawing(board,contours,source);
   snapshot();Object.assign(board,next);update();fitView();toast('Updated '+board.name+' with the existing layout and drawing datum.');
  }else addContours(contours,source.file.replace(/\.[^.]+$/,''),source);
  $('#cad-dialog').close();
 }catch(error){$('#cad-error').textContent=error.message;}
});
let refreshing=false;
async function refreshDrawings(manual=false){
 const link=github.linked();
 if(!link){if(manual)toast('Connect GitHub and open the linked layout to refresh its drawing.');return;}
 if(refreshing||drag||draft||reconnecting||$('#fabrication-dialog').open||$('#cad-dialog').open)return;
 const active=project,changes=[],cache=new Map();
 refreshing=true;
 try{
  for(const board of active.boards){
   const source=board.cadSource;
   if(!source?.path||source.repo!==link.repo||source.branch!==link.branch)continue;
   if(!cache.has(source.path))cache.set(source.path,await github.readCad(source));
   if(active!==project||drag||draft||reconnecting||board.cadSource!==source)return;
   const value=cache.get(source.path);
   if(value.sha===source.sha)continue;
   if(!value.text)throw Error('Refresh this drawing manually to reconcile its versions.');
   const next=applyDrawing(board,parseDrawing(value.text,source.path,source.scale),{...source,sha:value.sha});
   changes.push([board,next]);
  }
  if(active!==project||drag||draft||reconnecting||changes.some(([b])=>!project.boards.includes(b)))return;
  if(changes.length){
   snapshot();for(const [board,next] of changes)Object.assign(board,next);
   update();toast('Updated '+changes.length+' linked board(s) from GitHub.');
  }else if(manual)toast('Linked drawings are current.');
 }catch(error){toast('Drawing update paused. '+error.message);}
 finally{refreshing=false;}
}
function loadShapedExample(){addContours([{outline:[[0,0],[350,0],[350,100],[250,100],[250,300],[0,300]],holes:[[[40,150],[100,150],[100,220],[40,220]]]},{outline:rectangle(150,300).map(p=>[p[0]+400,p[1]]),holes:[]}],'Shaped panel');}
const projectMetadataId='first-wiring-project';
const projectFileLimit=10e6;
function openLocalProjects(renameOnly=false){
 try{
  try{flushProjectSave();}catch{/* Keep the draft in memory until the next write. */}
  $('#local-projects-title').textContent=renameOnly?'Rename project':'Local designs';
  $('#switch-local-project').hidden=renameOnly;
  $('#create-local-project').hidden=renameOnly;
  const stored=readLocalProjects(localStorage);
  $('#local-project-choice').innerHTML=stored.projects.map(item=>
   `<option value="${esc(item.id)}"${item.id===projectId?' selected':''}>${esc(item.project.name||'Untitled design')}</option>`
  ).join('');
  $('#local-project-name').value=project.name||'Untitled design';
  $('#new-local-project-name').value='';
  $('#local-project-error').textContent='';
  $('#local-projects-dialog').showModal();
  if(renameOnly){
   $('#local-project-name').focus();
   $('#local-project-name').select?.();
  }
 }catch(error){toast(error.message);}
}
function activateLocalProject(nextId,next){
 if(pickupRollback)throw Error('Finish placing the wire endpoint or press Escape before switching designs.');
 storeLocalProject(localStorage,nextId,next,{activate:true});
 projectId=nextId;
 project=next;
 isolatedBoard=null;
 history=[];future=[];selected=null;drag=null;
 closeCanvasMenu();
 setTool('select');update();fitView();
 $('#local-projects-dialog').close();
}
const github=installGithubPilot({
 refreshCad:refreshDrawings,
 getDesign:()=>({id:projectId,project}),
 flush:()=>{
  if(pickupRollback)throw Error('Finish placing the wire endpoint before using GitHub.');
  flushProjectSave();
 },
 openDesign:data=>{
  flushProjectSave();
  const nextId=id();
  activateLocalProject(nextId,validateProject(migratePdhChannelNumbering(data),library));
  return nextId;
 },
 notify:toast
});
window.setInterval?.(()=>{if(!document.hidden&&project.boards.some(b=>b.cadSource?.path))refreshDrawings();},60000);
$('#local-projects-dialog').addEventListener('submit',event=>{
 event.preventDefault();
 try{
  // Retry a failed autosave before replacing the active in-memory design.
  flushProjectSave();
  const action=event.target.id;
  if(action==='switch-local-project'){
   const nextId=$('#local-project-choice').value;
   if(nextId===projectId){$('#local-projects-dialog').close();return;}
   const entry=readLocalProjects(localStorage).projects.find(item=>item.id===nextId);
   if(!entry)throw Error('Choose a local design.');
   activateLocalProject(nextId,validateProject(migratePdhChannelNumbering(entry.project),library));
   return;
  }
  const name=$(action==='rename-local-project'?'#local-project-name':'#new-local-project-name').value.trim();
  if(!name||name.length>120)throw Error('Enter a design name of up to 120 characters.');
  if(action==='rename-local-project'){
   if(pickupRollback)throw Error('Finish placing the wire endpoint or press Escape before renaming.');
   storeLocalProject(localStorage,projectId,{...project,name});
   snapshot();project.name=name;render();
   $('#local-projects-dialog').close();
  }else{
   const {version,boards}=demo();
   const board={...boards[0],name:'Main board'};
   activateLocalProject(id(),validateProject({version,name,boards:[board],parts:[],wires:[]},library));
  }
 }catch(error){$('#local-project-error').textContent=error.message;}
});

function mountingControls(part,def){
 const m=part.mounting,holes=def.holes||[];
 const mode=m?.mode||(holes.length?'clearance':/^(radio|catalog-vh-109-radio-)/.test(part.type)?'zip-tie':'custom');
 const thread=holes.find(h=>h.thread)?.thread;
 const defaultFastener=thread?'#'+thread:(holes.length&&Math.min(...holes.map(h=>h.d))<3?'M2×0.4':'M3×0.5');
 const fastener=m?.fastener||defaultFastener;
 const rows=m?.pattern?.map(h=>[h.x,h.y,h.d].join(', ')).join('\n')||'';
 const modes=[['clearance','Screw clearance'],['tap','Tap drill'],['zip-tie','Zip-tie pair'],['custom','Custom mount']];
 const option=([value,label],current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
 const input=(label,name,value,placeholder='')=>`<label class="field">${label}<input name="${name}" type="number" step="any" value="${esc(value??'')}" placeholder="${esc(placeholder)}"></label>`;
 const details=holes.length
  ?`<details><summary>${holes.length} catalog mounting holes</summary><ul>${holes.map(h=>`<li>${h.x.toFixed(2)}, ${h.y.toFixed(2)} mm · Ø${h.d} mm${h.thread?' · #'+esc(h.thread):''}</li>`).join('')}</ul></details>`
  :'<p class="note">Catalog screw-hole measurements are unavailable. Enter your measured holes or use a zip-tie or custom pattern.</p>';
 return `<h2>Board mounting</h2>${details}${def.mountingNote?`<p class="note">${esc(def.mountingNote)}</p>`:''}<form id="component-mounting">
  <label class="field">Mounting method<select name="mode">${modes.map(o=>option(o,mode)).join('')}</select></label>
  <div data-mount-fields="screw" ${['clearance','tap'].includes(mode)?'':'hidden'}>
   <label class="field">Fastener<select name="fastener">${[...Object.keys(fasteners).map(name=>[name,name]),['custom','Custom diameter']].map(o=>option(o,fastener)).join('')}</select></label>
   ${input('Custom fastener outside diameter (mm)','major',m?.fastener==='custom'?m.major:'')}
   ${input('Board drill diameter override (mm)','override',m?.override,'Use size from fastener')}
  </div>
  <div data-mount-fields="zip-tie" ${mode==='zip-tie'?'':'hidden'}>
   ${input('Hole diameter (mm)','diameter',m?.mode==='zip-tie'?m.diameter:def.tiePositions?7:5)}
   ${input('Gap from case to hole edge (mm)','gap',m?.gap??2)}
   <label class="field">Positions along the case (%)<input name="along" value="${esc((m?.along||def.tiePositions||[50]).join(', '))}"></label>
   <p class="note">Enter one percentage per tie, separated by commas.</p>
  </div>
  <div data-mount-fields="pattern" ${mode==='zip-tie'?'hidden':''}>
   <label class="field">Custom hole pattern (mm)<textarea name="pattern" rows="4" placeholder="X, Y, diameter">${esc(rows)}</textarea></label>
   <p class="note">Use one X, Y, diameter row per hole. Start at the component’s unrotated top-left corner, with Y increasing down. Screw modes use listed diameters to check fit. Custom mode exports the listed diameters directly for brackets and adapters.</p>
  </div>
  <div class="actions"><button class="primary" type="submit">Apply board holes</button>${m?'<button type="button" id="clear-mounting">Remove board holes</button>':''}</div>
 </form>`;
}
$('#inspector').addEventListener('change',event=>{
 if(event.target.name!=='mode'||event.target.form?.id!=='component-mounting')return;
 const form=event.target.form,mode=event.target.value;
 for(const panel of form.querySelectorAll('[data-mount-fields]')){
  const key=panel.dataset.mountFields;
  panel.hidden=key==='screw'?!['clearance','tap'].includes(mode):key==='zip-tie'?mode!=='zip-tie':mode==='zip-tie';
 }
});
$('#inspector').addEventListener('submit',event=>{
 if(event.target.id!=='component-mounting'||selected?.kind!=='part')return;
 event.preventDefault();
 const part=chosen(),form=new FormData(event.target),mode=form.get('mode'),numeric=key=>Number(form.get(key));
 try{
  let mounting={mode};
  if(mode==='zip-tie')Object.assign(mounting,{diameter:numeric('diameter'),gap:numeric('gap'),along:form.get('along').split(',').map(v=>v.trim()?Number(v):NaN)});
  else{
   mounting.pattern=readMountPattern(form.get('pattern'));
   if(mode!=='custom'){
    const fastener=form.get('fastener'),preset=fasteners[fastener],override=form.get('override').trim()?numeric('override'):undefined;
    Object.assign(mounting,{fastener,major:preset?.[0]??numeric('major'),diameter:override??preset?.[mode==='tap'?2:1],override});
   }
  }
  mountingHoles({...part,mounting},definition(part));
  snapshot();part.mounting=mounting;update();
 }catch(error){toast(error.message);}
});
function diagramArtwork(board,side,parts,drills){
 let components='',wires='';
 for(const p of parts.filter(p=>(p.side||'front')===side)){
  const def=definition(p),art=p.type==='connector-bank'?renderBankArt(def,p):renderComponentArt(def,p.type);
  const fuses=portFuseLabels(p,def),labels=[];
  const ports=def.ports.filter(port=>!port.unresolved&&!(port.id==='battery'&&def.ports.some(t=>t.id==='battery-positive')));
  const terminals=ports.map(port=>connectorGlyphSVG(port,{size:port.fixedExit?3:5})+(fuses.get(port.id)||'')+portMarking(p,def,port,fuses.has(port.id),labels)).join('');
  const pilotMarks=p.mounting?'':(def.holes||[]).map(h=>'<circle cx="'+h.x+'" cy="'+h.y+'" r="'+h.d/2+'" fill="none" stroke="#172c43" stroke-width=".3" stroke-dasharray="1 .5"/>').join('');
  const label=p.name+(p.canId!==undefined?' · CAN '+p.canId:'');
  const size=Math.min(4.5,def.h*.18,def.w/Math.max(1,label.length)*1.45);
  components+='<g transform="translate('+p.x+' '+p.y+') rotate('+p.angle+')"><path d="'+svgPath([def.outline||rectangle(def.w,def.h)])+'" fill="#eef2f7" stroke="#243747" stroke-width=".4"/>'+
   '<g opacity=".68">'+art+renderFixedJumper(def)+'</g>'+terminals+pilotMarks+
   '<text x="'+def.w/2+'" y="'+def.h/2+'" transform="rotate('+(-p.angle)+' '+def.w/2+' '+def.h/2+')" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" fill="#142c40" stroke="white" stroke-width="1.2" paint-order="stroke" font-weight="bold">'+esc(label)+'</text></g>';
 }
 for(const w of [...project.wires,...(project.externalConnections||[]).map(externalStubWire).filter(Boolean)]){
  if(plan(w).runs.some(run=>!run.blocked&&(run.side||'front')===side))wires+=renderWire(w,[],null,null,side);
 }
 for(const t of project.trunks||[]){
  if((partBy(t.fromBank)?.side||'front')===side)wires+=renderTrunkSVG(project,t,null,fmt,{route:trunkRoute(project,t,{library}),label:false});
 }
 return placementDiagram(board,{side,components,wires,drills});
}
function laminateControls(form,routes){
 const side=form.elements.face.value;
 const widths={...chosen().fabrication?.widths};
 const fields=$('#channel-widths');
 for(const input of fields.querySelectorAll('input'))if(input.value&&input.validity.valid)widths[input.dataset.gauge]=Number(input.value);
 const gauges=new Map();
 for(const route of routes.filter(r=>r.side===side)){
  const defaultWidth=defaultChannelWidth(route);
  gauges.set(route.gauge,Math.max(defaultWidth,gauges.get(route.gauge)||0));
 }
 const keys=[...gauges.keys()].sort((a,b)=>(Number(a)||100)-(Number(b)||100));
 const signature=side+':'+keys.join(',');
 if(fields.dataset.keys!==signature){
  fields.dataset.keys=signature;
  fields.innerHTML=keys.map(key=>{
   const label=key==='trunk'?'Trunk':key==='cable'?'Ethernet / CANnect':key+' AWG';
   return '<label>'+label+'<input type="number" min=".1" max="100" step=".01" data-gauge="'+esc(key)+'" value="'+(widths[key]??Number(gauges.get(key).toFixed(2)))+'"></label>';
  }).join('')||'<p class="muted">No routed wires on this face.</p>';
 }
 for(const input of fields.querySelectorAll('input')){
  if(!input.value||!input.validity.valid)throw Error('Set every channel width to 0.1–100 mm.');
  widths[input.dataset.gauge]=Number(input.value);
 }
 return widths;
}
function fabricationPreview(){
 const board=chosen(),form=$('#fabrication-form');
 const parts=project.parts.filter(p=>p.board===board.id&&overlap(partPoly(p,true),board.outline));
 const footprints=parts.map(p=>({name:p.name,side:p.side,outline:partPoly(p,true)}));
 const mounts=project.parts.filter(p=>p.board===board.id).flatMap(p=>mountingHoles(p,definition(p)));
 const vias=viaNodes().filter(v=>v.board===board.id);
 const routes=[],unresolved=[],local=points=>points.map(([x,y])=>[x-board.x,y-board.y]);
 const diagram=form.elements.diagram.checked;
 const sheet=form.elements.laminate.checked;
 $('#diagram-print').hidden=!diagram;
 $('#assembly-print').hidden=!diagram;
 $('#assembly-table').hidden=!diagram;
 $('#laser-option').hidden=diagram;
 $('#fabrication-form').querySelector('[data-format="dxf"]').hidden=diagram;
 const laser=form.elements.laser.checked;
 $('#laminate-options').hidden=!sheet;
 $('#face-option').hidden=!sheet&&!diagram;
 $('#board-options').hidden=sheet||diagram;
 $('#layer-preview').hidden=sheet||diagram;
 $('#laser-options').hidden=!laser||diagram;
 $('#channel-option').hidden=$('#channel-note').hidden=laser;
 $('#fab-export-note').textContent=diagram?'Print at actual size. Use a sheet large enough for the board or tile the SVG across pages.':sheet?'Cut this sheet separately. Openings combine channels, existing cutouts and mounting holes.':laser?'Laser exports omit component outlines and channel guides.':'Exports include all enabled layers. Component outlines are references.';
 for(const w of [...project.wires,...(project.externalConnections||[]).map(externalStubWire).filter(Boolean)]){
  const route=plan(w),s=route.spec;
  if((!route.runs.length||route.runs.some(r=>r.blocked))&&[w.from,w.to].some(e=>partBy(e.part)?.board===board.id))unresolved.push(w.name);
  for(const run of route.runs)routes.push({points:local(run.samples),width:s.od*s.count+s.gap*(s.count-1),count:s.count,gap:s.gap,gauge:w.kind==='ethernet'||w.cable?.protocol==='cannect'?'cable':String(w.awg),side:run.side||'front'});
 }
 for(const t of project.trunks||[]){
  const route=trunkRoute(project,t,{library});
  routes.push({points:local(route.curve.samples),width:route.spec.diameter,side:partBy(t.fromBank)?.side||'front',gauge:'trunk'});
 }
 if(diagram){
  const side=form.elements.face.value;
  const drills=drillHoles(board,mounts,vias);
  const content=diagramArtwork(board,side,parts,drills);
  const table=assemblyTable(project,board,{plan,definition,fmt,side,issues:layoutIssues});
  $('#assembly-table').innerHTML=table;
  $('#fabrication-preview').innerHTML=content;
  $('#fabrication-count').textContent=drills.length+' mounting and pass-through marks'+(unresolved.length?' · Unrouted wires omitted: '+unresolved.join(', '):'');
  return {board,content,side,diagram,table};
 }
 if(laser&&!form.elements.kerf.value.trim())throw Error('Enter the full measured kerf, or zero for nominal dimensions.');
 if(sheet){
  const side=form.elements.face.value,kerf=laser?Number(form.elements.kerf.value):0;
  const bb=bounds(board.outline);
  const localRoutes=routes.filter(route=>{
   if(!route.points.length)return false;
   const b=bounds(route.points),margin=route.width/2+.5;
   return b.maxX+margin>=bb.minX&&b.minX-margin<=bb.maxX&&b.maxY+margin>=bb.minY&&b.minY-margin<=bb.maxY;
  });
  const widths=laminateControls(form,localRoutes);
  if(unresolved.length)throw Error('Finish routing '+unresolved.join(', ')+' before cutting this sheet.');
  const result=laminate(board,footprints,mounts,vias,localRoutes,{widths,side,kerf});
  const frame=result.frame;
  $('#fabrication-preview').innerHTML=fabricationSvg(frame,result.items,true);
  $('#fabrication-count').textContent=result.pieces+' laminate '+(result.pieces===1?'piece':'pieces')+' · '+result.channels.length+' channel contours'+(result.pieces>1?' · Align the separate pieces during lamination.':'');
  return {board:frame,items:result.items,laser,side,widths};
 }
 form.elements.view.querySelector('[value=channels]').disabled=laser;
 if(laser&&form.elements.view.value==='channels')form.elements.view.value='all';
 const view=form.elements.view.value;
 const options={laser,kerf:Number(form.elements.kerf.value),etch:form.elements.etch.checked,lighten:form.elements.lighten.checked,channels:form.elements.channels.checked};
 for(const key of ['diameter','web','margin'])options[key]=Number(form.elements[key].value);
 if(options.lighten&&unresolved.length)throw Error('Finish routing '+unresolved.join(', ')+' before generating lightening holes on this board.');
 const items=fabrication(board,footprints,mounts,vias,routes,options);
 const visible=items.filter(p=>view==='all'||p.layer.startsWith('BOARD_')||view==='mounting'&&!/^(ETCH|LIGHTENING|CHANNEL)/.test(p.layer)||view==='cuts'&&!/^(ETCH|COMPONENT|CHANNEL)/.test(p.layer)||view==='etch'&&p.layer.startsWith('ETCH')||view==='channels'&&p.layer.startsWith('CHANNEL'));
 $('#fabrication-preview').innerHTML=fabricationSvg(board,visible,true);
 $('#fabrication-count').textContent=mounts.length+' mounting holes · '+vias.length+' pass-through · '+items.filter(p=>p.layer==='LIGHTENING').length+' lightening holes';
 return {board,items,laser};
}
function refreshPreview(){
 try{
  $('#fabrication-error').textContent='';
  const result=fabricationPreview();
  for(const button of $('#fabrication-form').querySelectorAll('[data-format]'))button.disabled=false;
  return result;
 }catch(error){
  $('#fabrication-error').textContent=error.message;
  $('#fabrication-preview').replaceChildren();
  $('#fabrication-count').textContent='';
  for(const button of $('#fabrication-form').querySelectorAll('[data-format]'))button.disabled=true;
 }
}
function openFabrication(assembly=false){
 const form=$('#fabrication-form');
 form.reset();
 $('#channel-widths').replaceChildren();
 delete $('#channel-widths').dataset.keys;
 for(const [key,value] of Object.entries(chosen().fabrication||{})){
  const input=form.elements.namedItem(key);
  if(input?.type==='checkbox')input.checked=value;
  if(input?.type==='number'||key==='face')input.value=value;
 }
 if(assembly){
  form.elements.diagram.checked=true;
  form.elements.laminate.checked=false;
 }
 $('#fabrication-title').textContent=chosen().name+' · '+(assembly?'Assembly sheet':'Fabrication');
 $('#fabrication-dialog').showModal();refreshPreview();
}
$('#fabrication-form').addEventListener('change',event=>{
 const form=event.currentTarget;
 if(event.target.name==='diagram'&&event.target.checked)form.elements.laminate.checked=false;
 if(event.target.name==='laminate'&&event.target.checked)form.elements.diagram.checked=false;
 const result=refreshPreview();
 if(!result||event.target.name==='view')return;
 const settings={};
 for(const key of ['lighten','etch','channels','laser','laminate','diagram'])settings[key]=form.elements[key].checked;
 settings.face=form.elements.face.value;
 settings.widths=result.widths||chosen().fabrication?.widths||{};
 settings.kerf=Number(form.elements.kerf.value);
 for(const key of ['diameter','web','margin'])settings[key]=Number(form.elements[key].value);
 snapshot();chosen().fabrication=settings;save();
});
$('#fabrication-form').addEventListener('submit',event=>event.preventDefault());
$('#fabrication-form').addEventListener('click',event=>{
 const format=event.target.dataset.format;
 if(!format)return;
 const data=refreshPreview();
 if(!data)return;
 const {board,items,laser}=data;
 if(format==='print'||format==='assembly')return printPlacement(data.content,board,format==='assembly'?data.table:'');
 const content=data.content||(format==='dxf'?fabricationDxf(board,items):fabricationSvg(board,items,false,laser));
 const url=URL.createObjectURL(new Blob([content],{type:format==='dxf'?'application/dxf':'image/svg+xml'})),link=document.createElement('a');
 link.href=url;link.download=(board.name.replace(/[^a-z0-9_-]+/gi,'-')||'board')+(data.diagram?'-'+data.side+'-placement.':data.side?'-'+data.side+'-laminate.':laser?'-laser.':'-fabrication.')+format;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('#rule-season').addEventListener('change',event=>{
 const season=Number(event.target.value);
 if(![2026,2027].includes(season)||season===(project.season??2027))return;
 snapshot();project.season=season;activeIssue=null;save();render();
});
for(const key of ['wires','components']){
 const control=$('#show-'+key);
 control.addEventListener('change',()=>{
  svg.dataset[key]=control.value;
  if(control.value==='hidden'&&(key==='wires'?['wire','wires','bundle','trunk'].includes(selected?.kind):['part','parts'].includes(selected?.kind))){selected=null;render();}
 });
}
function layoutExport(){
 const previous={selected,view,layer,draft,drag,placing,reconnecting,routingReferences,routingBundles,wireBundles,sharedBendRadii};
 try{
  selected=draft=drag=placing=reconnecting=null;
  layer='both';
  const extents=[Infinity,Infinity,-Infinity,-Infinity];
  function include(points){
   for(const [x,y] of points){
    extents[0]=Math.min(extents[0],x);extents[1]=Math.min(extents[1],y);
    extents[2]=Math.max(extents[2],x);extents[3]=Math.max(extents[3],y);
   }
  }
  for(const b of project.boards)include(b.outline.map(([x,y])=>[x+b.x,y+b.y]));
  for(const p of project.parts)include(partPoly(p));
  for(const w of [...project.wires,...(project.externalConnections||[]).map(externalStubWire).filter(Boolean)]){
   for(const run of unbundledPlan(w).runs)include(run.samples);
  }
  for(const t of project.trunks||[])include(trunkRoute(project,t,{library}).curve.samples);
  const [x,y,right,bottom]=extents,margin=45;
  view=[x-margin,y-margin,right-x+2*margin,bottom-y+2*margin];
  const scale=1600/Math.max(view[2],view[3]);
  const background=`<rect x="${view[0]}" y="${view[1]}" width="${view[2]}" height="${view[3]}" fill="#101821"/>`;
  return {viewBox:view.join(' '),width:Math.max(1,Math.round(view[2]*scale)),height:Math.max(1,Math.round(view[3]*scale)),art:background+renderCanvas(null,true)};
 }finally{
  ({selected,view,layer,draft,drag,placing,reconnecting,routingReferences,routingBundles,wireBundles,sharedBendRadii}=previous);
 }
}
function projectFilename(name){
 const stem=(name||'').trim().replace(/\.svg$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]+/g,'-').replace(/[. ]+$/,'');
 return (stem||'Untitled assembly')+'.svg';
}
async function downloadProject(){
 if(pickupRollback){toast('Finish placing the picked-up endpoint, or press Esc, before saving.');return;}
 try{
  const json=JSON.stringify(project),name=project.name,layout=layoutExport();
  if(new Blob([json]).size>projectFileLimit)throw Error('The editable project exceeds 10 MB.');
  const stylesheet=await fetch($('link[rel="stylesheet"]').href);
  if(!stylesheet.ok)throw Error('Could not load the layout styles. Try saving again.');
  const style=await stylesheet.text();
  const drawing=document.createElementNS('http://www.w3.org/2000/svg','svg');
  drawing.setAttribute('viewBox',layout.viewBox);
  drawing.setAttribute('width',layout.width);
  drawing.setAttribute('height',layout.height);
  drawing.innerHTML=layout.art;
  const [title,metadata,styles]=['title','metadata','style'].map(tag=>document.createElementNS(drawing.namespaceURI,tag));
  title.textContent=name;
  metadata.setAttribute('id',projectMetadataId);
  metadata.textContent=json;
  styles.textContent=style;
  drawing.prepend(title,metadata,styles);
  const blob=new Blob([new XMLSerializer().serializeToString(drawing)],{type:'image/svg+xml'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=projectFilename(name);a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('Viewable and editable SVG project downloaded.');
 }catch(error){toast(error.message);}
}
function readProjectFile(text){
 if(!text.trimStart().startsWith('<'))return JSON.parse(text);
 // Read only metadata. Never attach the imported image or its DOM to the Workbench.
 const xml=new DOMParser().parseFromString(text,'image/svg+xml'),root=xml.documentElement;
 const node=root.localName==='svg'&&root.namespaceURI==='http://www.w3.org/2000/svg'&&
  Array.from(root.children).find(n=>n.localName==='metadata'&&n.id===projectMetadataId);
 if(!node)throw Error('This SVG does not contain an editable FIRST Wiring project.');
 if(new Blob([node.textContent]).size>projectFileLimit)throw Error('The embedded project exceeds 10 MB.');
 return JSON.parse(node.textContent);
}
$('#project-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>100e6)throw Error('Choose a project file under 100 MB.');const text=await file.text(),isSVG=text.trimStart().startsWith('<');if(!isSVG&&file.size>projectFileLimit)throw Error('Choose a JSON file under 10 MB or an SVG under 100 MB.');const loaded=validateProject(migratePdhChannelNumbering(readProjectFile(text)),library);if(await confirmAction('Open this project and replace the current layout? You can undo this.')){snapshot();project=loaded;selected=null;setTool('select');update();fitView();toast('Project opened.');}}catch(error){toast(error.message);}event.target.value='';});
document.addEventListener('keydown',event=>{if(event.target.closest('input,select,textarea,dialog'))return;const key=event.key.toLowerCase();if((event.metaKey||event.ctrlKey)&&key==='z'){event.preventDefault();event.shiftKey?redo():undo();return;}if(event.metaKey||event.ctrlKey||event.altKey)return;if(key===' '){
 if(event.target.dataset?.togglePanel||event.target.closest('button')&&!pointerOnCanvas)return;
 event.preventDefault();
 if(!spaceHeld){spaceHeld=true;spacePanned=false;svg.style.cursor='grab';}
 return;
 }if(key==='i'&&!event.repeat&&!draft&&!reconnecting){event.preventDefault();toggleIsolation();return;}
 if(key==='escape'){if(isolatedBoard&&!draft&&!reconnecting)toggleIsolation();else setTool('select');status('Ready');}if(key==='v')setTool('select');if(key==='f')fitView();if(key==='r')rotate();if(key==='delete'||key==='backspace'){event.preventDefault();removeSelected();}if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)&&selected&&['part','board'].includes(selected.kind)){event.preventDefault();snapshot();const o=chosen(),step=(event.shiftKey?10:1)*($('#snap').checked?Number($('#grid').value):1);const x=o.x+(key==='arrowright'?step:key==='arrowleft'?-step:0),y=o.y+(key==='arrowdown'?step:key==='arrowup'?-step:0);if(selected.kind==='board')moveBoardWithRoutes(project,o.id,x,y);else{o.x=x;o.y=y;}update();}});
document.addEventListener('keyup',event=>{
 if(event.key!==' '||!spaceHeld)return;
 spaceHeld=false;
 if(draft&&!spacePanned)draft.posture=draft.posture==='horizontal-first'?'vertical-first':'horizontal-first';
 renderCanvas();
});
window.addEventListener?.('blur',()=>{spaceHeld=false;spacePanned=false;});
svg.addEventListener('pointerleave',()=>{pointerOnCanvas=false;if(placing&&!drag){placementPointer=null;renderCanvas();}});
prepopulatePower(project,library);renderLibrary();render();requestAnimationFrame(fitView);
new ResizeObserver(()=>{const r=svg.getBoundingClientRect();if(r.width&&r.height){const centerY=view[1]+view[3]/2;view[3]=view[2]*r.height/r.width;view[1]=centerY-view[3]/2;renderCanvas();}}).observe(svg);

// Layout controls share the same project transaction and undo history.
async function runAutoroute(wireIds){
 try{status('Assigning outputs and routing…');
 const assigned=reassignClassOutputs(project,library,{wireIds});
 const result=autorouteProject(assigned.project,library,{wireIds,clearance:2,grid:Number($('#grid').value)});
 result.report.assigned=assigned.report.assigned;
 snapshot();project=validateProject(result.project,library);update();
 const summary=`${result.report.routed.length} routed; ${result.report.failed.length} need hand routing.`;status(summary);toast(summary);if((project.externalConnections||[]).length)moduleUI.reviewExternal();return result.report;
 }catch(error){toast(error.message);throw error;}
}
$('#appearance').value=localStorage.getItem('fw-appearance')||'illustrated';
$('#appearance').addEventListener('change',()=>{localStorage.setItem('fw-appearance',$('#appearance').value);renderCanvas();});
document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;
 if(b.id==='autoroute-all'||b.id==='autoroute-selected'){try{await runAutoroute(b.id==='autoroute-selected'?[selected.id]:undefined);}catch{}}
 if(b.id==='examples-open')$('#examples-dialog').showModal();
 if(b.dataset.example){try{const result=makeExample(b.dataset.example,false);snapshot();project=validateProject(result.project,library);selected=null;setTool('select');update();fitView();$('#examples-dialog').close();status(project.name+' loaded.');}catch(error){toast(error.message);}}
 if(b.id==='agent-open')$('#agent-dialog').showModal();
 if(b.id==='agent-run'){try{const result=await window.FIRSTWiring.execute('wiring_apply_actions',{actions:JSON.parse($('#agent-actions').value)});$('#agent-result').textContent=JSON.stringify(result,null,2);}catch(error){$('#agent-result').textContent=error.message;}}
 if(b.id==='agent-read-state')$('#agent-result').textContent=JSON.stringify(project,null,2);
 if(b.id==='agent-tool-help')$('#agent-result').textContent=JSON.stringify(window.FIRSTWiring.tools,null,2);
});
const agentTools=registerAgentTools({library,getProject:()=>project,getIssues:()=>issues().map(({ids=[],message})=>({ids,message})),commit:next=>{const validated=validateProject(next,library);snapshot();project=validated;update();},onRegistrationError:error=>{$('#agent-status').textContent='JavaScript action API available. Browser WebMCP registration: '+error.message;}});
window.FIRSTWiring=agentTools.control;
agentTools.ready.then(()=>{$('#agent-status').textContent=agentTools.registered?'WebMCP tools registered. JavaScript action API also available.':'JavaScript action API available at window.FIRSTWiring. This browser does not expose WebMCP.';});

// Connection-list editor: saving records circuits; only the explicit Autoroute action assigns outputs.
import * as connectionModel from './connections.js?v=55';
let connectionDraftRows=[],connectionBatchIds=[],connectionEditingExisting=false;
const connectionPart=ref=>partBy(ref)||project.parts.filter(p=>p.name===ref).length===1&&project.parts.find(p=>p.name===ref);
const connectionLivePorts=part=>part?definition(part).ports.filter(p=>!p.unresolved):[];
function connectionWireRequest(w){
 const auto=w.fromClass&&!w.fromClass.fixed;
 return{id:w.id,name:w.name,from:auto?{part:w.fromClass.part||w.from.part,class:w.fromClass.class||w.fromClass.id||'breaker-compatible'}:{...w.from},to:{...w.to},kind:w.kind,awg:w.awg,breakerAmps:w.breakerAmps,currentA:w.currentA,voltage:w.voltage,construction:w.construction,slack:w.slack};
}
function connectionRow(request={}){
 const source=connectionPart(request.from?.part)||(!request.from?project.parts.find(p=>connectionModel.connectionClasses(library[p.type]).length):null)||(!request.from?project.parts[0]:null);
 const destination=connectionPart(request.to?.part)||(!request.to?project.parts.find(p=>p.id!==source?.id&&library[p.type].category?.toLowerCase()==='motor control')||project.parts.find(p=>p.id!==source?.id):null);
 const classes=source?connectionModel.connectionClasses(library[source.type]):[];
 const choice=request.from?.class?(request.from.class==='breaker-compatible'?'':'@'+request.from.class):request.from?.port??(classes.length?'':connectionLivePorts(source)[0]?.id||'');
 const sourcePort=connectionLivePorts(source).find(p=>p.id===choice),kind=request.kind||sourcePort?.kind||classes.find(c=>'@'+c.id===choice)?.kind||(classes.length?'power':undefined);
 return{id:request.id,name:request.name||'',fromPart:source?.id||request.from?.part||'',fromChoice:choice,toPart:destination?.id||request.to?.part||'',toPort:request.to?.port||connectionLivePorts(destination).find(p=>!kind||p.kind===kind)?.id||'',kind:request.kind,awg:String(request.awg||({power:'12',can:'22',ethernet:'24',signal:'22'}[kind]||'12')),breakerAmps:request.breakerAmps===undefined?'':String(request.breakerAmps),currentA:request.currentA,voltage:request.voltage,construction:request.construction,slack:request.slack};
}
function connectionKind(row){const p=connectionPart(row.fromPart);return row.kind||connectionLivePorts(p).find(t=>t.id===row.fromChoice)?.kind||connectionModel.connectionClasses(library[p?.type]||{}).find(c=>'@'+c.id===row.fromChoice)?.kind||(connectionModel.connectionClasses(library[p?.type]||{}).length?'power':undefined);}
function connectionBranchClass(row){
 const p=connectionPart(row.fromPart);if(!p)return null;const classes=connectionModel.connectionClasses(library[p.type]).filter(c=>c.kind==='power');
 if(!row.fromChoice||row.fromChoice==='@breaker-compatible')return classes.length?{ports:classes.flatMap(c=>c.ports),maxCurrent:Math.max(...classes.map(c=>c.maxCurrent||0))||undefined}:null;
 return row.fromChoice.startsWith('@')?classes.find(c=>'@'+c.id===row.fromChoice):classes.find(c=>c.ports.includes(row.fromChoice));
}
function connectionPartOptions(value){const known=project.parts.some(p=>p.id===value);return(!known&&value?`<option value="${esc(value)}" selected>${esc(value)} · unresolved</option>`:'')+project.parts.map(p=>`<option value="${esc(p.id)}" ${p.id===value?'selected':''}>${esc(p.name)} (${esc(p.id)})</option>`).join('');}
function connectionOutputOptions(row){
 const p=connectionPart(row.fromPart),ports=connectionLivePorts(p),classes=p?connectionModel.connectionClasses(library[p.type]):[];
 const options=[...(classes.length?[['','Unassigned · choose on Autoroute']]:[]),...classes.map(c=>['@'+c.id,'Any '+c.label]),...ports.map(p=>[p.id,p.label+' ['+p.id+']'])];
 if(!options.some(([v])=>v===row.fromChoice))options.unshift([row.fromChoice,row.fromChoice?row.fromChoice+' · unresolved':'Choose an output']);
 return options.map(([v,label])=>`<option value="${esc(v)}" ${v===row.fromChoice?'selected':''}>${esc(label)}</option>`).join('');
}
function renderConnectionRows(){
 $('#connection-rows').innerHTML=connectionDraftRows.map((row,i)=>{
  const kind=connectionKind(row),ports=connectionLivePorts(connectionPart(row.toPart)).filter(p=>!kind||p.kind===kind),branch=connectionBranchClass(row);
  const toOptions=(!ports.some(p=>p.id===row.toPort)?`<option value="${esc(row.toPort)}" selected>${esc(row.toPort||'Choose an input')} · unresolved</option>`:'')+ports.map(p=>`<option value="${esc(p.id)}" ${p.id===row.toPort?'selected':''}>${esc(p.label)} [${esc(p.id)}]</option>`).join('');
  const ratings=connectionModel.breakerRatings.filter(a=>!branch?.maxCurrent||a<=branch.maxCurrent),breakerOptions='<option value="">'+(branch?'Required':'Not a branch output')+'</option>'+(!ratings.includes(Number(row.breakerAmps))&&row.breakerAmps?`<option value="${esc(row.breakerAmps)}" selected>${esc(row.breakerAmps)} A · check rating</option>`:'')+ratings.map(a=>`<option value="${a}" ${String(a)===row.breakerAmps?'selected':''}>${a} A</option>`).join('');
  return`<tr data-connection-row="${i}"><td><input data-connection-field="name" aria-label="Connection ${i+1} label" maxlength="120" value="${esc(row.name)}" placeholder="Circuit label"></td><td><select data-connection-field="fromPart" aria-label="Connection ${i+1} source component">${connectionPartOptions(row.fromPart)}</select></td><td><select data-connection-field="fromChoice" aria-label="Connection ${i+1} output or class">${connectionOutputOptions(row)}</select></td><td><select data-connection-field="breakerAmps" aria-label="Connection ${i+1} breaker amperage" ${branch?'required':'disabled'}>${breakerOptions}</select></td><td><select data-connection-field="toPart" aria-label="Connection ${i+1} destination component">${connectionPartOptions(row.toPart)}</select></td><td><select data-connection-field="toPort" aria-label="Connection ${i+1} destination port">${toOptions}</select></td><td><select data-connection-field="awg" aria-label="Connection ${i+1} gauge">${['4','6','10','12','14','16','18','20','22','24'].map(a=>`<option value="${a}" ${a===row.awg?'selected':''} ${gaugeAllowed(a,row.breakerAmps,rowProtection(row))?'':'disabled'}>${a}${gaugeAllowed(a,row.breakerAmps,rowProtection(row))?'':' · too small'}</option>`).join('')}</select></td><td><button data-connection-remove="${i}" aria-label="Remove connection ${i+1}">×</button></td></tr>`;
 }).join('');
}
function connectionRequests(){return connectionDraftRows.map(row=>({...(row.id?{id:row.id}:{}),...(row.name?{name:row.name}:{}),from:{part:row.fromPart,...(row.fromChoice.startsWith('@')?{class:row.fromChoice.slice(1)}:row.fromChoice?{port:row.fromChoice}:{})},to:{part:row.toPart,port:row.toPort},...(row.kind?{kind:row.kind}:{}),awg:row.awg,...(connectionBranchClass(row)&&row.breakerAmps?{breakerAmps:Number(row.breakerAmps)}:{}),...(row.currentA!==undefined?{currentA:row.currentA}:{}),...(row.voltage!==undefined?{voltage:row.voltage}:{}),...(row.construction?{construction:row.construction}:{}),...(row.slack!==undefined?{slack:row.slack}:{})}));}
function showConnectionMode(mode){$('#connection-grid').hidden=mode!=='list';$('#connection-text-panel').hidden=mode!=='text';$('#list-mode').classList.toggle('active',mode==='list');$('#text-mode').classList.toggle('active',mode==='text');}
function connectionHelp(){return 'Use part IDs or unique exact component labels. Endpoint syntax: part.port or part.@class. A bare source part leaves its output unassigned.\nPower-distribution branches require breakerAmps. Saving never chooses an unassigned output; press Autoroute explicitly.\n\n'+project.parts.map(p=>{const d=definition(p),classes=connectionModel.connectionClasses(d);return`${p.name} (${p.id})\n  Ports: ${connectionLivePorts(p).map(t=>t.id+' ['+t.kind+']').join(', ')}${classes.length?'\n  Classes: '+classes.map(c=>'@'+c.id+' ('+c.label+')').join(', '):''}`;}).join('\n\n');}
function openConnections(){
 if(!connectionDraftRows.length)connectionDraftRows=[connectionRow()];$('#connection-error').textContent='';$('#connection-help').textContent=connectionHelp();renderConnectionRows();
 $('#connection-report').textContent=`${project.wires.length} saved connections; ${project.wires.filter(w=>!w.from.port).length} awaiting output assignment. Edit existing circuits to review their breaker ratings.`;
 $('#connections-dialog').showModal();
}
function readConnectionsText(){try{const rows=connectionModel.parseConnectionText($('#connection-text').value);connectionDraftRows=rows.map(connectionRow);connectionEditingExisting=false;renderConnectionRows();showConnectionMode('list');$('#connection-error').textContent='';$('#connection-report').textContent=`Read ${rows.length} connection rows. Review breakers and press Add connections.`;}catch(error){$('#connection-error').textContent=error.message;}}
function restoreUnchangedConnectionRoutes(next,previous){
 const originals=new Map(previous.wires.map(w=>[w.id,w]));
 for(const w of next.wires){const old=originals.get(w.id);if(!old)continue;
  const sameClass=w.fromClass&&old.fromClass&&w.fromClass.part===old.fromClass.part&&w.fromClass.class===old.fromClass.class;
  if(!w.from.port&&sameClass&&w.breakerAmps===old.breakerAmps&&w.to.part===old.to.part&&w.to.port===old.to.port)w.from=structuredClone(old.from);
  if(w.from.part===old.from.part&&w.from.port===old.from.port&&w.to.part===old.to.part&&w.to.port===old.to.port&&w.kind===old.kind){w.points=structuredClone(old.points);w.breaks=structuredClone(old.breaks||[]);for(const key of ['colors','od','bendRadius','policy','cable','construction','harness','routing','routeFailed','routeDiagnostic'])if(old[key]!==undefined)w[key]=structuredClone(old[key]);}
 }
 return next;
}
$('#connections-open').addEventListener('click',openConnections);$('#netlist-open').addEventListener('click',openConnections);
$('#list-mode').addEventListener('click',()=>showConnectionMode('list'));$('#text-mode').addEventListener('click',()=>showConnectionMode('text'));
$('#connection-add-row').addEventListener('click',()=>{connectionDraftRows.push(connectionRow());renderConnectionRows();});
$('#connection-edit-existing').addEventListener('click',()=>{connectionDraftRows=project.wires.map(w=>connectionRow(connectionWireRequest(w)));connectionEditingExisting=true;$('#connection-replace').checked=true;renderConnectionRows();showConnectionMode('list');$('#connection-error').textContent='';$('#connection-report').textContent='Editing all existing connections. Routes are preserved when endpoints are unchanged. Supply any missing breaker ratings before saving.';});
$('#connection-rows').addEventListener('input',event=>{const row=event.target.closest('[data-connection-row]'),field=event.target.dataset.connectionField;if(row&&field==='name')connectionDraftRows[Number(row.dataset.connectionRow)].name=event.target.value;});
$('#connection-rows').addEventListener('change',event=>{
 const tr=event.target.closest('[data-connection-row]'),field=event.target.dataset.connectionField;if(!tr||!field)return;const row=connectionDraftRows[Number(tr.dataset.connectionRow)];row[field]=event.target.value;
 if(field==='fromPart'){const p=connectionPart(row.fromPart),classes=p?connectionModel.connectionClasses(library[p.type]):[];row.fromChoice=classes.length?'':connectionLivePorts(p)[0]?.id||'';row.breakerAmps='';row.kind=undefined;}
 if(field==='fromChoice')row.kind=undefined;
 if(field==='breakerAmps'&&Number(row.breakerAmps))row.awg=String(minimumGauge(row.breakerAmps,rowProtection(row)));
 if(['fromPart','fromChoice','toPart','breakerAmps'].includes(field)){const ports=connectionLivePorts(connectionPart(row.toPart)),kind=connectionKind(row);if(!ports.some(p=>p.id===row.toPort&&(!kind||p.kind===kind)))row.toPort=ports.find(p=>!kind||p.kind===kind)?.id||'';if(!connectionBranchClass(row))row.breakerAmps='';renderConnectionRows();}
});
$('#connection-rows').addEventListener('click',event=>{const button=event.target.closest('[data-connection-remove]');if(button){connectionDraftRows.splice(Number(button.dataset.connectionRemove),1);renderConnectionRows();}});
$('#connection-parse').addEventListener('click',readConnectionsText);
$('#connection-file').addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;try{if(file.size>2e6)throw Error('Choose a connection file smaller than 2 MB.');$('#connection-text').value=await file.text();readConnectionsText();}catch(error){$('#connection-error').textContent=error.message;}event.target.value='';});
$('#connection-template').addEventListener('click',()=>{const source=project.parts.find(p=>connectionModel.connectionClasses(library[p.type]).some(c=>c.id==='high-current')),target=project.parts.find(p=>p.id!==source?.id&&library[p.type].category?.toLowerCase()==='motor control');if(!source||!target){$('#connection-error').textContent='Add a distribution panel and motor controller to use this example.';return;}const input=connectionLivePorts(target).find(t=>t.id==='power');if(!input){$('#connection-error').textContent='This controller has no modeled power input.';return;}const quote=s=>'"'+String(s).replace(/"/g,'""')+'"';$('#connection-text').value='name,from,to,kind,awg,breakerAmps\n'+['Motor power',source.id,target.id+'.'+input.id,'power','12','40'].map(quote).join(',');showConnectionMode('text');});
$('#export-connections').addEventListener('click',()=>{const data={connections:project.wires.map(connectionWireRequest)},url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='first-wiring-connections.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#connection-report').textContent='Exported the saved project connection list. Automatic output classes stay unassigned when imported.';});
$('#connection-apply').addEventListener('click',()=>{
 try{const requests=$('#connection-text-panel').hidden?connectionRequests():connectionModel.parseConnectionText($('#connection-text').value),replace=$('#connection-replace').checked;if(!requests.length)throw Error('Add at least one connection row.');
  if(connectionEditingExisting&&!replace)throw Error('Keep Replace existing connections selected while editing the full circuit list.');
  const before=project,result=connectionModel.buildConnections(project,library,requests,{assign:false,replace});restoreUnchangedConnectionRoutes(result.project,before);validateProject(result.project,library);
  snapshot();project=result.project;selected=null;setTool('select');update();connectionBatchIds=replace?project.wires.map(w=>w.id):project.wires.filter(w=>!before.wires.some(p=>p.id===w.id)).map(w=>w.id);
  connectionDraftRows=[connectionRow()];connectionEditingExisting=false;$('#connection-replace').checked=false;renderConnectionRows();showConnectionMode('list');$('#connection-error').textContent='';const pending=project.wires.filter(w=>!w.from.port).length;$('#connection-report').textContent=`Saved ${result.report.added} connection${result.report.added===1?'':'s'}. ${pending} awaiting output assignment. Press Autoroute to choose outputs and lay out the wires.`;status('Connections saved. Unassigned outputs remain pending until Autoroute.');
 }catch(error){$('#connection-error').textContent=error.message;}
});
$('#connection-autoroute').addEventListener('click',async()=>{
 const button=$('#connection-autoroute');button.disabled=true;$('#connection-error').textContent='';
 try{if(typeof runAutoroute!=='function')throw Error('Autorouting is not available in this version.');const result=await runAutoroute(connectionBatchIds.length?connectionBatchIds:undefined),report=result?.report||result;$('#connection-report').textContent=report&&(typeof report.routed==='number'||Array.isArray(report.routed))?`Routed ${Array.isArray(report.routed)?report.routed.length:report.routed} connection${(Array.isArray(report.routed)?report.routed.length:report.routed)===1?'':'s'}; ${Array.isArray(report.failed)?report.failed.length:report.failed||0} need attention. See layout checks for unresolved routes.`:'Autoroute action completed. Review the routes and layout checks.';}
 catch(error){$('#connection-error').textContent=error.message;}finally{button.disabled=false;}
});
// End connection-list editor.

function simplifySelectedWire(){
 if(selected?.kind!=='wire')return;
 const w=chosen(),edit=routeEditor(w),from=portPosition(edit.from),to=portPosition(edit.to);
 if(!from||!to)return;
 const grid=Number($('#grid').value);
 const quality=wire=>{
  const p=unbundledPlan(wire),runs=p.runs.filter(run=>!wire.harness||run.section===wireSection);
  return {bends:runs.reduce((sum,run)=>sum+Math.max(0,run.controlPoints.length-2),0),
   violations:runs.flatMap(run=>run.violations).length,sideMismatch:p.sideMismatch};
 };
 const original=quality(w);
 const displayed=plan(w).runs.filter(run=>!w.harness||run.section===wireSection).flatMap(run=>run.violations).length;
 const trial=structuredClone(w),route=routeEditor(trial);
 const anchored=edit.breaks?.length||edit.points.some(n=>n.type==='via'||n.bundlePoint||n.board||n.leadMerge||n.locked);
 const cuts=anchored?0:collapseRouteLoops(route,from,to,project.boards);
 const {removed}=simplifyRoutePoints(route,from,to,project.boards);
 const cleaned=quality(trial);
 let best=(cuts||removed)&&cleaned.violations<=original.violations&&cleaned.bends<=original.bends&&
  (!cuts||!handRouteConflict(project,library,route,grid))?route:null;
 let score=best?cleaned:original;
 if(score.violations&&edit.points.length<=998&&!edit.points.some(n=>n.bundlePoint||n.leadMerge)&&!score.sideMismatch){
  const base=best?trial:w,baseEdit=routeEditor(base),context=cornerContext(w);
  const locked=baseEdit.points.flatMap((n,i)=>n.type==='via'||n.board||n.locked||n.generated||
   baseEdit.breaks?.includes(i)||baseEdit.breaks?.includes(i+1)?[i]:[]);
  const step=Math.max(grid,Math.ceil(wireSpec(w).centerRadius/grid)*grid);
  const bends=unbundledPlan(base).runs.filter(run=>!w.harness||run.section===wireSection)
   .flatMap(run=>run.violations.map(v=>run.controls[v.controlIndex]?.sourceIndex-1));
  for(const index of [...new Set(bends)].filter(i=>i>=0&&i<baseEdit.points.length&&!locked.includes(i)).slice(0,6)){
   const point=resolveNode(baseEdit.points[index],project.boards);
   for(const delta of [grid,-grid,step,-step])for(const axis of [0,1]){
    const candidate=structuredClone(base),e=routeEditor(candidate);
    const moved=moveCorner(e.points,index,point.map((n,i)=>i===axis?n+delta:n),{...context,lockedIndices:locked});
    if(moved.points.length!==e.points.length)continue;
    e.points=moved.points;
    if(candidate.harness)e.routing=undefined;
    else if(candidate.bankBreakout)delete candidate.bankBreakout.routing;
    else delete candidate.routing;
    const result=quality(candidate);
    if(result.violations>=score.violations||result.bends>score.bends||handRouteConflict(project,library,e,grid))continue;
    best=e;score=result;
   }
  }
 }
 if(!anchored&&!w.harness&&!w.bankBreakout&&!score.sideMismatch&&(w.routeFailed||score.bends>1||score.violations||displayed)){
  const routed=routeNewWire(w);
  if(!routed.routeFailed){
   const candidate=quality(routed);
   if(w.routeFailed||candidate.violations<score.violations||
      candidate.violations===score.violations&&candidate.bends<score.bends){
    best=routed;score=candidate;
   }
  }
 }
 if(!best){
  if(original.sideMismatch){toast('Add a pass-through to connect opposite faces.');return;}
  toast(original.violations||displayed||w.routeFailed?'No simpler clear route found for this bend radius.':'No redundant bends found.');
  return;
 }
 snapshot();
 edit.points=best.points;edit.breaks=best.breaks||[];
 if(w.harness){
  edit.routing=undefined;
  delete w.routeFailed;delete w.routeDiagnostic;
 }else clearRoute(w);
 if(best.routing==='orthogonal'&&!w.harness&&!w.bankBreakout)w.routing=best.routing;
 activeIssue=null;update();
 const remaining=plan(w).runs.some(run=>(!w.harness||run.section===wireSection)&&run.violations.length);
 toast(remaining?'Wire simplified. Some bends still need more room.':'Wire simplified. Undo restores the previous route.');
}

function routeNewWire(w){
 const result=autorouteProject({...project,wires:[w]},library,{grid:Number($('#grid').value),clearance:2,bundle:false,direct:true});
 return result.project.wires[0];
}

// Require branch protection before committing a hand-routed distribution circuit.
let manualCircuit=null,manualCircuitAuto=false;
function pendingManualFeed(a,b){
 return project.wires.find(w=>w.policy&&!w.from.port&&!w.harness&&w.kind==='power'&&
  [[a,b],[b,a]].some(([source,target])=>w.from.part===source.part&&w.to.part===target.part&&w.to.port===target.port));
}
function manualFeedClass(feed){
 return connectionModel.connectionClasses(definition(partBy(feed.from.part))).find(c=>c.id===feed.fromClass?.class);
}
function manualFeedOutputError(a,b){
 const feed=pendingManualFeed(a,b);
 if(!feed?.fromClass?.class)return;
 const source=a.part===feed.from.part?a:b;
 const required=manualFeedClass(feed);
 if(required?.ports.includes(source.port))return;
 const part=partBy(source.part),port=definition(part).ports.find(p=>p.id===source.port);
 return `${part.name} ${port?.label||source.port} cannot supply this feed. Choose a protected, unswitched output.`;
}
function finishManualWire(w,auto){
 applyBatteryFeed(project,w);

 const definitionAt=end=>definition(partBy(end.part));
 const branch=end=>connectionModel.connectionClasses(definitionAt(end)).some(c=>c.kind==='power'&&c.ports.includes(end.port));
 const role=end=>definitionAt(end).ports.find(p=>p.id===end.port)?.role;
 if(!branch(w.from)&&(branch(w.to)||role(w.to)==='output'||role(w.from)==='input')){
  [w.from,w.to]=[w.to,w.from];
  w.points.reverse();
  w.breaks=w.breaks.map(i=>w.points.length-i).reverse();
  w.name=`${partBy(w.from.part).name} to ${partBy(w.to.part).name}`;
 }
 if(!auto&&!branch(w.from)){
  const conflict=handRouteConflict(project,library,w,Number($('#grid').value));
  if(conflict){toast(conflict);return;}
 }
 setTool('select');
 if(branch(w.from)){
  const pendingFeed=pendingManualFeed(w.from,w.to);
  const portClass=connectionModel.connectionClasses(definitionAt(w.from)).find(c=>c.ports.includes(w.from.port));
  const max=Math.min(portClass?.maxCurrent??40,pendingFeed?manualFeedClass(pendingFeed)?.maxCurrent??40:40);
  const ratings=connectionModel.breakerRatings.filter(a=>a<=max);
  manualCircuit=w;manualCircuitAuto=auto;$('#manual-breaker').innerHTML='<option value="">Choose breaker / fuse</option>'+ratings.map(a=>`<option value="${a}">${a} A</option>`).join('');
  if(ratings.includes(pendingFeed?.breakerAmps))$('#manual-breaker').value=String(pendingFeed.breakerAmps);
  $('#manual-breaker-error').textContent='';$('#manual-breaker-dialog').showModal();return;
 }
 commitNewRoute(auto?routeNewWire(w):w);
}
$('#manual-breaker-form').addEventListener('submit',event=>{
 event.preventDefault();try{
  let w=manualCircuit;if(!w)return;selectFuse(w,Number($('#manual-breaker').value),wireProtection(w));
  const feed=pendingManualFeed(w.from,w.to),outputError=manualFeedOutputError(w.from,w.to);
  if(outputError)throw Error(outputError);
  const max=feed&&manualFeedClass(feed)?.maxCurrent;
  if(max&&w.breakerAmps>max)throw Error(`Choose a protection rating of ${max} A or less for this feed.`);
  if(manualCircuitAuto)w=routeNewWire(w);
  else{const conflict=handRouteConflict(project,library,w,Number($('#grid').value));if(conflict)throw Error(conflict);}
  const occupied=[...endpointOccupants(project,w.from),...endpointOccupants(project,w.to)],base=occupied.length?{...project,wires:project.wires.filter(x=>x.id!==occupied[0].wire)}:project;
  const checked=connectionModel.buildConnections(base,library,[w],{assign:false});
  const fresh=checked.project.wires.at(-1);Object.assign(fresh,{points:w.points,breaks:w.breaks,...(w.cable?{cable:w.cable}:{})});
  for(const key of ['routing','posture','routeFailed','routeDiagnostic'])if(w[key]!==undefined)fresh[key]=w[key];
  if(feed&&!endpointOccupants(project,w.from).length){
   const next=structuredClone(project),index=next.wires.findIndex(v=>v.id===feed.id);
   next.wires[index]={...feed,...fresh,id:feed.id,policy:feed.policy,fromClass:feed.fromClass};
   const validated=validateProject(next,library);
   snapshot();project=validated;selected={kind:'wire',id:feed.id};
   manualCircuit=null;$('#manual-breaker-dialog').close();update();status(fresh.routeFailed?'Protected feed saved. '+fresh.routeDiagnostic:'Protected feed routed.');return;
  }
  manualCircuit=null;$('#manual-breaker-dialog').close();commitNewRoute(fresh);
 }catch(error){$('#manual-breaker-error').textContent=error.message;}
});
$('#manual-breaker-dialog').addEventListener('close',()=>{manualCircuit=null;});

function pBankControls(part,def){
 const repair=part.type==='connector-bank'&&project.wires.some(w=>w.bankBreakout?.bank===part.id)
  ?`<button data-complete-copied-trunk="${esc(part.id)}" class="full">Complete copied trunk</button>`:'';
 const zip=part.bank?.connectionType==='zip-tie';
 const convert=part.inlineConnector&&(!zip||supportsPowerpole(part.inlineConnector.wireIds))?`<button data-bundle-point-type="${zip?'powerpole':'zip-tie'}" class="full">${zip?'Convert to Powerpole':'Convert to zip tie'}</button>`:'';
 return repair+convert+(part.type==='connector-bank'&&!zip?`<button data-bank-config="${esc(part.id)}" class="full">Configure connector bank</button>`:'')+(def.revisionMismatch?`<p class="note revision-warning">Vendor revision mismatch: ${esc(def.geometryNote||def.provenance||'Current production connector positions are not verified.')}${def.unmodeledConnectors?.length?'<br>Unmapped interfaces: '+esc(def.unmodeledConnectors.join(', ')):''}</p>`:'');}
const harnessUI=installHarnessUI({library,definition,getProject:()=>project,fmt,select:choose,commit:(next,selection)=>{for(const w of next.wires)clearRoute(w);const validated=validateProject(next,library);snapshot();project=validated;selected=selection||null;setTool('select');update();},loadExample:loadHarnessExample,notify:toast});

function loadHarnessExample(){try{const next=validateProject(makeHarnessExample(),library);snapshot();project=next;selected={kind:'trunk',id:'service-trunk'};setTool('select');setTab('routes');update();fitView();status('Five power pairs and one CAN pair through a replaceable trunk. Press Autoroute to assign power outputs and route the breakouts.');}catch(error){toast(error.message);}}

function canSettingsForm(part,def){const c=canCapabilities(def,part.type);return c.addressable?`<h2>CAN address</h2>${field('Planned CAN ID','canId',part.canId??'','number',`min="${c.minId}" max="${c.maxId}" step="1" placeholder="Unspecified" ${c.fixedCanId!==undefined?'readonly':''}`)}<label class="field">CAN bus name<input type="text" value="${esc(canNetworks(project,library).networks.get(part.id)?.label||'Not connected')}" readonly></label><p class="note">${esc(c.note||'Set the device address in its vendor tool to match this planned ID.')}</p>`:'';}
const moduleUI=installModuleUI({library,getProject:()=>project,notify:toast,fit:fitView,commit:(next,selection)=>{const validated=validateProject(next,library);snapshot();project=validated;selected=selection||null;setTool('select');update();}});

function externalStubWire(s){if(!s.localBank||!s.local.port)return null;return{id:s.id,name:s.name+' · external connection pending',kind:s.kind,awg:s.awg,construction:s.construction,colors:s.colors,od:s.od,bendRadius:s.bendRadius,slack:s.slack||0,from:s.direction==='from'?s.local:s.localBank,to:s.direction==='from'?s.localBank:s.local,points:s.breakout.points,breaks:s.breakout.breaks,routing:s.breakout.routing};}

function componentLead(w,run,end){
 const edit=routeEditor(w,run.section||wireSection),from=end==='from',endpoint=edit[end];
 if(from?run.startIndex!==0:run.endIndex!==edit.points.length+1)return null;
 const port=portPosition(endpoint),direction=portDirection(endpoint);
 if(!port||!direction||!direction.some(n=>Math.abs(n)<1e-6))return null;
 const along=Math.abs(direction[0])>.99?0:1,sign=Math.sign(direction[along]);
 const controls=from?run.controls:[...run.controls].reverse(),marker=edit.points.at(from?0:-1);
 const original=controls.filter(c=>c.sourceIndex==null||!edit.points[c.sourceIndex-1]?.leadMerge);
 let index=1;
 while(index+1<original.length&&Math.abs(original[index+1].point[1-along]-port[1-along])<1e-6)index++;
 if(marker?.leadTurn){
  original.splice(1,0,{point:marker.leadTurn,sourceIndex:null});index=1;
 }else if(marker?.leadMerge&&original[1]&&Math.abs(original[1].point[1-along]-port[1-along])>1e-6){
  // Older saved fan-ins reused a transverse turn without recording it.
  const fan=controls.slice(1).filter(c=>c.sourceIndex!=null&&edit.points[c.sourceIndex-1]?.leadMerge===marker.leadMerge);
  const last=fan.at(-1)?.point;
  if(last){
   const restored=[...port];restored[along]=last[along];
   original.splice(1,0,{point:restored,sourceIndex:null});index=1;
  }
 }
 const turn=original[index]?.point;
 if(!turn||Math.abs(turn[1-along]-port[1-along])>1e-6||(turn[along]-port[along])*sign<=5)return null;
 return {w,run,end,endpoint,port,turn,along,sign,group:marker?.leadMerge,original,turnIndex:index,next:original[index+1]?.point,radius:wireSpec(w).centerRadius};
}

function hitConnectorLead(pos){
 const rect=svg.getBoundingClientRect(),scale=Math.min(rect.width/view[2],rect.height/view[3]);
 let nearest=null,distance=7/scale;
 for(const w of project.wires)for(const run of unbundledPlan(w).runs){
  if(layer!=='both'&&layer!==run.side)continue;
  for(const end of ['from','to']){
   const lead=componentLead(w,run,end);
   if(!lead)continue;
   const inner=run.controls[end==='from'?1:run.controls.length-2].point;
   const along=lead.along,depth=(pos[along]-lead.port[along])*lead.sign;
   const length=(inner[along]-lead.port[along])*lead.sign;
   if(depth<=0||depth>=length)continue;
   const gap=Math.abs(pos[1-along]-lead.port[1-along]);
   if(gap<distance){nearest=lead;distance=gap;}
  }
 }
 return nearest;
}

function connectorLeadPeers(lead){
 const {along,port,turn}=lead,candidates=[];
 for(const w of project.wires)for(const run of unbundledPlan(w).runs){
  if(run.side!==lead.run.side)continue;
  for(const end of ['from','to']){
   const other=componentLead(w,run,end);
   if(other&&other.endpoint.part===lead.endpoint.part&&other.along===along&&other.sign===lead.sign)candidates.push(other);
  }
 }
 const overlap=other=>Math.min(Math.max(port[along],turn[along]),Math.max(other.port[along],other.turn[along]))-
  Math.max(Math.min(port[along],turn[along]),Math.min(other.port[along],other.turn[along]));
 return candidates.filter(other=>other.w.id!==lead.w.id&&overlap(other)>0);
}

function planConnectorLead(gesture,target){
 const {lead,start}=gesture,{port}=lead,across=1-lead.along,grid=Number($('#grid').value),coordinate=target[across];
 if(Math.abs(coordinate-start[across])<.5&&!gesture.match)return;
 const candidates=gesture.candidates??=connectorLeadPeers(lead);
 const peers=candidates
  .map(other=>({other,distance:Math.min(Math.abs(other.port[across]-coordinate),
   ...other.run.controls.filter(c=>c.sourceIndex!=null&&routeEditor(other.w,other.run.section||wireSection).points[c.sourceIndex-1]?.leadMerge).map(c=>Math.abs(c.point[across]-coordinate)))}))
  .sort((a,b)=>a.distance-b.distance);
 const latched=gesture.match;
 const peer=latched&&Math.abs(coordinate-latched.center)<=latched.range?latched.peer:peers.find(({other,distance})=>{
  if(distance<=grid/2)return true;
  const separation=other.port[across]-port[across],progress=(coordinate-port[across])/separation;
  // Dropping between the two leads should work even when their ports are off grid.
  return progress>=.45&&progress<=1;
 })?.other;
 if(!peer){gesture.match=null;return {error:'Drag this connector lead toward a parallel lead on the same component.'};}
 const group=peer.group||lead.group||(gesture.group??=id());
 const members=gesture.fixedMembers?[lead,...candidates]:[lead,peer,...candidates.filter(c=>c.group&&(c.group===peer.group||c.group===lead.group))];
 const leads=[...new Map(members.map(c=>[c.w.id,c])).values()];
 const layout=leadBundleGeometry(leads,grid);
 if(!layout)return {error:'These connector leads need more straight length for the shared bends.'};
 const width=leads.reduce((sum,{w})=>{const spec=wireSpec(w);return sum+spec.od*spec.count+spec.gap*(spec.count-1)+.6;},0);
 gesture.match={peer,center:layout.center,range:width/2+grid/2};
 const edits=leads.map((c,i)=>{
  const edit=routeEditor(c.w,c.run.section||wireSection),from=c.end==='from',first=c.run.startIndex,last=c.run.endIndex-1;
  const fan=layout.points[i].map(([x,y])=>({type:'waypoint',x,y,leadMerge:group}));
  if(layout.reuseTurn)fan[0].leadTurn=c.turn;
  const original=c.original.slice(c.turnIndex+Number(!!layout.reuseTurn),-1).map(({point:[x,y],sourceIndex})=>({...edit.points[sourceIndex-1],type:'waypoint',x,y}));
  const replacement=from?[...fan,...original]:[...fan,...original].reverse();
  return {c,first,last,replacement,count:edit.points.length};
 });
 if(edits.some(({count,first,last,replacement})=>count-last+first+replacement.length>1000)){
  return {error:'This route has reached its corner limit.'};
 }
 return {edits,alignment:{id:lead.w.id,axis:lead.along===0?'x':'y',side:lead.run.side,
  coordinate:layout.center,desired:coordinate,from:lead.port,to:lead.turn}};
}

function applyConnectorLead({edits}){
 for(const {c,first,last,replacement} of edits){
  const w=wireBy(c.w.id),edit=routeEditor(w,c.run.section||wireSection);
  edit.points=[...edit.points.slice(0,first),...replacement,...edit.points.slice(last)];
  edit.breaks=(edit.breaks||[]).map(i=>i>last?i+replacement.length-(last-first):i);
  clearRoute(w);
 }
}

function previewConnectorLead(gesture){
 const proposal=planConnectorLead(gesture,gesture.target);
 if(!proposal?.edits){renderCanvas();return;}
 const saved={project,routingBundles,wireBundles,routingReferences,sharedBendRadii};
 try{
  project=structuredClone(project);
  applyConnectorLead(proposal);renderCanvas(proposal.alignment);
 }finally{
  ({project,routingBundles,wireBundles,routingReferences,sharedBendRadii}=saved);
 }
}

function previewLanePlacement(alignment,routes,grid){
 const along=alignment.axis==='x'?0:1;
 const low=Math.min(alignment.from[along],alignment.to[along]),high=Math.max(alignment.from[along],alignment.to[along]);
 let best=null,shared=0;
 for(const bundle of routingBundles){
  if(bundle.side!==alignment.side||!bundle.wireIds.includes(alignment.id))continue;
  for(const span of bundle.sections||[bundle]){
   if(span.axis!==alignment.axis||Math.abs(span.coordinate-alignment.coordinate)>.05||!span.wireIds.includes(alignment.id))continue;
   const start=Math.max(low,span.start),end=Math.min(high,span.end);
   if(end-start>shared){shared=end-start;best={bundle,span,mid:(start+end)/2};}
  }
 }
 alignment.placement=null;
 if(!best)return;
 const {bundle,span,mid}=best,point=along===0?[mid,span.coordinate]:[span.coordinate,mid];
 const sign=bundleLaneSign(span,point,routes),offset=(alignment.desired-span.coordinate)*sign;
 const order=[...bundle.wireIds],member=bundle.members.find(m=>m.wireId===alignment.id);
 const peers=bundle.members.filter(m=>m!==member);
 let slot=0,distance=Infinity;
 for(let i=0,cursor=-bundle.totalWidth/2;i<=peers.length;i++){
  const gap=Math.abs(cursor+member.width/2-offset);
  if(gap<distance){slot=i;distance=gap;}
  if(i<peers.length)cursor+=peers[i].width+.6;
 }
 const scratch={};
 setLaneOrder(scratch,bundle,alignment.id,slot,order);
 applyLaneOrder(scratch,bundle);
 alignment.placement={bundle,order,slot,range:Math.max(grid/2,bundle.totalWidth/2+1)};
}

function commitLanePlacement(alignment){
 const placement=alignment?.placement;
 if(placement)persistLaneOrder(placement.bundle,alignment.id,placement.slot,placement.order);
}

function persistLaneOrder(bundle,id,slot,order){
 setLaneOrder(project,bundle,id,slot,order);
 const layout=applyLaneOrder(project,structuredClone(bundle)),paired=new Set();
 for(const bank of project.parts){
  const members=bank.inlineConnector?.wireIds;
  if(!members||bank.bank.connectionType!=='powerpole'||bank.side!==bundle.side||
    members.length!==layout.wireIds.length||!members.every(id=>layout.wireIds.includes(id)))continue;
  const def=definition(bank),origin=globalPart(bank),center=transform([def.w/2,def.h/2],origin.x,origin.y,bank.angle);
  const hit=bundleHit(layout,center),trunk=bankTrunk(bank.id);
  if(!hit||hit.distance>(trunk?powerpoleClearance(def):.05))continue;
  const along=Math.abs(hit.direction[0])>=Math.abs(hit.direction[1])?0:1;
  const axis=along===0?'x':'y';
  const sign=bundleLaneSign({...hit.span,axis,coordinate:hit.point[1-along]},hit.point,routingReferences)*
   (bank.side==='back'&&along===1?-1:1)*(bank.bank.reverseSlots?-1:1);
  const ids=sign<0?[...layout.wireIds].reverse():layout.wireIds;
  if(trunk){
   if(paired.has(trunk.id))continue;
   const current=project.trunks.find(t=>t.id===trunk.id);
   if(ids.every(id=>current.wireIds.includes(id))){
    project=reorderTrunk(project,trunk.id,ids).project;
    for(const bankId of [current.fromBank,current.toBank]){
     const part=partBy(bankId);if(part.inlineConnector)part.inlineConnector.wireIds=[...ids];
    }
   }
   paired.add(trunk.id);
  }else{
   const slotIds=bank.inlineConnector.slotIds;
   const slots=new Map(members.map((id,i)=>[id,slotIds?bank.bank.slots.find(s=>s.id===slotIds[i]):bank.bank.slots[i]]));
   bank.inlineConnector.wireIds=[...ids];
   if(slotIds){
    let index=0;
    bank.inlineConnector.slotIds=ids.map(id=>slots.get(id).id);
    bank.bank.slots=bank.bank.slots.map(s=>slotIds.includes(s.id)?slots.get(ids[index++]):s);
   }else bank.bank.slots=ids.map(id=>slots.get(id));
  }
 }
}

function powerpoleClearance(def){return Math.max(def.w,def.h)/2+4;}


function moveWireRun(run,pos){
 const w=wireBy(run.id),edit=routeEditor(w),perp=run.axis==='x'?1:0,grid=Number($('#grid').value);
 const desired=run.coordinate+pos[perp]-run.start[perp],previous=run.alignment;
 const coordinate=previous?.placement&&Math.abs(desired-previous.coordinate)<=previous.placement.range?
  previous.coordinate:snapBundleCoordinate(desired,grid,run,run.references);
 const delta=coordinate-run.coordinate;
 clearRoute(w);
 edit.points=run.nodes.map((n,i)=>run.indices.includes(i)?{...n,[perp?'y':'x']:n[perp?'y':'x']+delta}:{...n});
 edit.breaks=[...run.breaks];run.changed=true;
 run.alignment={id:run.id,axis:run.axis,side:run.side,from:run.from,to:run.to,coordinate,desired};
 renderCanvas(run.alignment);
}

function straightWireRuns(w,pos){
 const segments=[];
 for(const run of unbundledPlan(w).runs){
  const controls=run.controls||[];
  for(let i=1;i<controls.length;i++){
   const a=controls[i-1],b=controls[i],axis=Math.abs(a.point[1]-b.point[1])<.001?'x':Math.abs(a.point[0]-b.point[0])<.001?'y':null;
   if(!axis||Math.hypot(b.point[0]-a.point[0],b.point[1]-a.point[1])<=5)continue;
   const lead=i===1?componentLead(w,run,'from'):i===controls.length-1?componentLead(w,run,'to'):null;
   if(lead||!(a.generated&&b.generated&&a.endpoint&&a.endpoint===b.endpoint))segments.push({a,b,axis,run,lead,index:i,d:pointSegment(pos,a.point,b.point)});
  }
 }
 return segments.sort((a,b)=>a.d-b.d);
}

function beginWireDrag(w,pos){
 if(!w)return;
 const segment=straightWireRuns(w,pos)[0];
 if(!segment)return;
 if(segment.lead){drag={kind:'connector-lead',lead:segment.lead,start:pos};return;}

 if([segment.a,segment.b].some(c=>routeEditor(w,segment.run.section||wireSection).points[c.sourceIndex-1]?.bundlePoint))return;if(segment.run.section)wireSection=segment.run.section;const e=routeEditor(w),nodes=structuredClone(e.points),locked=new Set(cornerContext(w).lockedIndices);let breaks=[...(e.breaks||[])],ai=segment.a.sourceIndex-1,bi=segment.b.sourceIndex-1;const editable=i=>Number.isInteger(i)&&i>=0&&i<nodes.length&&!locked.has(i)&&nodes[i].type!=='via',aEditable=editable(ai),bEditable=editable(bi);snapshot();if(!aEditable){ai=Math.max(0,Math.min(nodes.length,Number.isInteger(bi)&&bi>=0?bi:nodes.length));nodes.splice(ai,0,{type:'waypoint',x:segment.a.point[0],y:segment.a.point[1],explicit:true});breaks=insertBreaks(breaks,ai);if(Number.isInteger(bi)&&bi>=ai)bi++;}if(!bEditable){bi=ai+1;nodes.splice(bi,0,{type:'waypoint',x:segment.b.point[0],y:segment.b.point[1],explicit:true});breaks=insertBreaks(breaks,bi);}drag={kind:'wire-run',references:routingReferences,id:w.id,start:pos,axis:segment.axis,side:segment.run.side,from:segment.a.point,to:segment.b.point,coordinate:segment.axis==='x'?segment.a.point[1]:segment.a.point[0],nodes,indices:[ai,bi],breaks};}

function singleWireSpans(ids){
 return ids.length===1?routingReferences.filter(r=>r.wireId===ids[0]).map(r=>({...r,wireIds:ids})):[];
}

function convertBundlePoint(bank,type){
 try{snapshot();changeBundlePointType(project,bank,type);update();}
 catch(error){toast(error.message);}
}

function inlineConnectorResult(bundle,hit,connectionType,routes=routingReferences){
 const board=placementBoard(hit.point);
 const direction=hit.direction,axis=Math.abs(direction[0])>=Math.abs(direction[1])?'x':'y';
 const span={...hit.span,axis,coordinate:hit.point[axis==='x'?1:0]};
 const sign=bundleLaneSign(span,hit.point,routes)*(bundle.side==='back'&&axis==='y'?-1:1);
 const wireIds=sign<0?[...hit.span.wireIds].reverse():hit.span.wireIds;
 if(connectionType==='powerpole'&&!supportsPowerpole(wireIds))throw Error('Powerpoles support power and raw CAN conductors. Use a zip tie for Ethernet or CANnect.');
 return addInlineConnector(project,{boardId:board.id,side:bundle.side,point:hit.point,direction,wireIds,routes,connectionType});
}

function commitInlineConnector(result){
 const next=validateProject(result.project,library);
 snapshot();project=next;
 selected=result.trunk?{kind:'trunk',id:result.trunk.id}:{kind:'part',id:result.bank.id};
 update();status(result.trunk?'Bundle created between the two points.':result.bank.bank.connectionType==='zip-tie'?'Zip tie added. Double-click another point to bind the intervening wires.':'Inline connector added.');
}

function insertBundleConnector(bundle,hit,connectionType=hit.span.wireIds.length>1||!supportsPowerpole(hit.span.wireIds)?'zip-tie':'powerpole'){
 try{commitInlineConnector(inlineConnectorResult(bundle,hit,connectionType));}catch(error){toast(error.message);}
}

function tieSelectedWires(ids,point){
 const original=project;
 let result;
 try{
  project=structuredClone(project);
  const wires=ids.map(wireBy);
  if(wires.some(w=>w.harness||w.bankBreakout))throw Error('Select wires outside existing trunks or connector banks.');
  const runs=wires.map(w=>straightWireRuns(w,point).filter(s=>layer==='both'||s.run.side===layer));
  const options=runs.flat().sort((a,b)=>a.d-b.d);
  const spansAcross=(s,ref)=>{
   const n=ref.axis==='x'?0:1,t=point[n];
   return s.axis===ref.axis&&s.run.side===ref.run.side&&
    t>=Math.min(s.a.point[n],s.b.point[n])&&t<=Math.max(s.a.point[n],s.b.point[n]);
  };
  const reference=options.find(ref=>runs.every(list=>list.some(s=>spansAcross(s,ref))));
  if(!reference)throw Error('Choose a point beside parallel sections of all selected wires on the same face.');
  const segments=runs.map(list=>list.find(s=>spansAcross(s,reference))),along=reference.axis==='x'?0:1,across=1-along;
  const lane=reference.a.point[across];
  if(segments.some(s=>s.lead&&Math.abs(s.a.point[across]-lane)>1e-5)){
   const [lead,...candidates]=segments.map(s=>s.lead);
   if(!lead||candidates.some(c=>!c||c.endpoint.part!==lead.endpoint.part||c.sign!==lead.sign))throw Error('Choose a point along the wire after its connector lead.');
   const peer=candidates.find(c=>Math.abs(c.port[across]-lead.port[across])>1e-5);
   const proposal=peer&&planConnectorLead({lead,candidates,start:lead.port,fixedMembers:true},peer.port);
   if(!proposal?.edits)throw Error(proposal?.error||'These connector leads have no room for a shared run.');
   applyConnectorLead(proposal);
  }else for(const [i,segment] of segments.entries()){
   if(Math.abs(segment.a.point[across]-lane)<1e-5)continue;
   const {run,index}=segment,w=wires[i],edit=routeEditor(w,run.section||wireSection);
   if(index<2||index>=run.controls.length-1||
    [segment.a,segment.b].some(c=>edit.points[c.sourceIndex-1]?.bundlePoint))throw Error('Choose a point along the wire after its connector lead.');
   const at=materializeRouteRun(edit,run,index),field=across?'y':'x';
   for(const node of edit.points.slice(at-1,at+1))node[field]=lane;
   clearRoute(w);
  }
  const routes=wires.flatMap(w=>{
   const p=unbundledPlan(w);
   return p.runs.map(run=>({wireId:w.id,side:run.side,points:run.controlPoints,width:p.spec.od*p.spec.count+p.spec.gap*(p.spec.count-1),radius:p.spec.centerRadius}));
  });
  const matches=findWireBundles(routes).map(b=>applyLaneOrder(project,b)).filter(b=>b.side===reference.run.side&&b.wireIds.length===ids.length)
   .map(bundle=>({bundle,hit:bundleHit(bundle,point)})).filter(({hit})=>hit?.span.wireIds.length===ids.length).sort((a,b)=>a.hit.distance-b.hit.distance);
  if(!matches[0])throw Error('There is no shared straight run for the selected wires at this point.');
  const {bundle,hit}=matches[0];
  result=inlineConnectorResult(bundle,hit,'zip-tie',routes);
 }catch(error){toast(error.message);}
 finally{project=original;}
 if(result)try{commitInlineConnector(result);}catch(error){toast(error.message);}
}

function bundleInspector(bundle){
 return `<div class="selection-kind">Aligned wires</div><h2>${bundle.wireIds.length} wire sets</h2>
 <p class="note">Drag a wire sideways to reorder the lanes. Right-click an aligned run to add a zip tie or Powerpole. Two points with the same wires throughout form a routable bundle.</p>
 ${bundle.members.map(m=>`<button class="full" data-choose-wire="${esc(m.wireId)}">${esc(wireBy(m.wireId)?.name||m.wireId)} · ${m.width.toFixed(1)} mm wide</button>`).join('')}`;
}

function switchSettingsForm(part,def){if(part.type!=='ethernet-switch')return'';const c=def.switch;return`<h2>Switch configuration</h2><label class="field">Ethernet port count<input data-switch-field="portCount" type="number" min="2" max="32" step="1" value="${c.portCount}"></label><label class="field">Ethernet port edge<select data-switch-field="portEdge">${['top','bottom','left','right'].map(edge=>`<option ${edge===c.portEdge?'selected':''}>${edge}</option>`).join('')}</select></label><label class="field">Supply label<input data-switch-field="voltageLabel" maxlength="80" value="${esc(c.voltageLabel)}"></label><label class="field">Power connector type<input data-switch-field="powerConnector" maxlength="80" value="${esc(c.powerConnector)}"></label><p class="note">Set the body width and height above to match your switch. This is a configurable planning footprint; verify connector positions and supply specifications against your hardware.</p>`;}
function equivalentPortFields(w){return['from','to'].map(end=>{const e=w[end];if(!e.port)return'';let options;try{options=equivalentPorts(project,library,e.part,e.port);}catch{return'';}if(options.length<2)return'';return`<label class="field">${end==='from'?'Source':'Destination'} equivalent port<select data-swap-end="${end}">${options.map(p=>`<option value="${esc(p.id)}" ${p.id===e.port?'selected':''}>${esc(p.label||p.id)}</option>`).join('')}</select></label>`;}).join('')+`<p class="note">Switching equivalent ports preserves all route corners. An occupied equivalent port exchanges the two connections.</p>`;}

function draftPose(toward=draft.cursor){
 if(draft.trunk)return matingPose(project,draft.from.part);
 const point=draft.points[0];
 return{xy:portPosition(draft.from),dir:portDirection(draft.from,point?resolveNode(point,project.boards):toward)};
}
function draftLastCorner(){
 return draft.points.length?resolveNode(draft.points.at(-1),project.boards):draftPose().xy;
}
function commitDraftCorner(pos){
 if(draft.points.length>=1000){toast('This route has reached its corner limit.');return;}
 const [x,y]=pos.map(snap);
 if(length([[x,y],draftLastCorner()])<1e-6||length([[x,y],draftPose().xy])<1e-6)return;
 draft.points.push({type:'waypoint',x,y,implicit:true});
}

function removeTrunkCorner(trunk,index){trunk.points.splice(index,1);trunk.breaks=[...new Set((trunk.breaks||[]).map(i=>i>index?i-1:i))];}

function insertBreaks(breaks,index){return breaks.flatMap(i=>i<index?[i]:i===index?[i,i+1]:[i+1]);}
function cornerBreaks(breaks,oldIndex,newIndex,added){let result=[...breaks];const before=newIndex-oldIndex;if(before)result=insertBreaks(result,oldIndex);if(added-before)result=insertBreaks(result,newIndex+1);return result;}
function cornerSnapSegments({nodes,index,breaks,context}){
 if(nodes[index]?.type==='via')return [];
 let low=index,high=index;
 while(low>=0&&!breaks.includes(low)&&(low===index||nodes[low]?.type!=='via'))low--;
 while(high<nodes.length&&!breaks.includes(high+1)&&(high===index||nodes[high]?.type!=='via'))high++;
 const point=i=>i<0?context.fromAnchor:i===nodes.length?context.toAnchor:resolveNode(nodes[i],project.boards);
 const segments=[];
 for(let i=low;i<high;i++){
  if(i===index||i===index-1||breaks.includes(i+1))continue;
  const a=point(i),b=point(i+1);
  if(a&&b)segments.push([a,b]);
 }
 return segments;
}
function cornerContext(w){const e=routeEditor(w);return{fromAnchor:portPosition(e.from),toAnchor:portPosition(e.to),fromDirection:wireDirection(e,'from'),toDirection:wireDirection(e,'to'),minLead:wireSpec(w).centerRadius,grid:Number($('#grid').value),lockedIndices:[]};}
function trunkCornerContext(t){const c=trunkRoute(project,t,{library,grid:Number($('#grid').value)}).controls;return{fromAnchor:c.filter(x=>x.endpoint==='from').at(-1)?.point,toAnchor:c.find(x=>x.endpoint==='to')?.point};}

function breakerSettingsForm(part,def){return part.type==='breaker'?`<h2>Breaker terminal roles</h2>${selectField('Battery / LINE terminal','breakerTerminals',part.breakerTerminals||'unverified',[['unverified','Unverified — match the terminal markings'],['in-is-line','Terminal A is BAT / LINE'],['out-is-line','Terminal B is BAT / LINE']])}<p class="note">The exact CB185 case dimensions are modeled. Match BAT/LINE and AUX/LOAD markings on the physical breaker before assigning roles; the CAD orientation does not establish their identity.</p>`:'';}

function wireProtection(w){return protectionType(partBy(w.from.part)?.type||'',w.from.port||'');}
function rowProtection(row){return protectionType(connectionPart(row.fromPart)?.type||'',row.fromChoice||'');}
function wireGaugeField(w){const feed=batteryFeed(project,w);if(feed)return `<p class="note">Battery feed · ${feed.awg} AWG · single conductor</p>`;if(w.kind==='ethernet'||w.cable?.protocol==='cannect')return '<p class="note">Single jacketed cable. Default diameter and bend radius use the 6 AWG wire model.</p>';return `<label class="field">Conductor gauge<select data-field="awg">${['4','6','10','12','14','16','18','20','22','24'].map(n=>`<option value="${n}" ${String(w.awg)===n?'selected':''} ${gaugeAllowed(n,w.breakerAmps,wireProtection(w))?'':'disabled'}>${n} AWG${gaugeAllowed(n,w.breakerAmps,wireProtection(w))?'':' · too small for protection'}</option>`).join('')}</select></label><p class="note">2026 R622 sizing · ${wireProtection(w)} circuit${w.breakerAmps?` · minimum ${minimumGauge(w.breakerAmps,wireProtection(w))} AWG`:''}. 2027 rules pending.</p>`;}
function portTargetState(part,port){const target={part:part.id,port:port.id};if(draft?.trunk){const t=(project.trunks||[]).find(t=>[t.fromBank,t.toBank].includes(part.id));return port.protocol==='trunk'&&part.id!==draft.from.part&&t?.id===draft.trunkId?'valid-target':'invalid-target';}if((reconnecting||draft)&&endpointOccupants(project,target,reconnecting?.wire).length>1)return 'invalid-target';if(reconnecting){const w=wireBy(reconnecting.wire);if(terminationError(project,library,w,reconnecting.end,target))return 'invalid-target';const occupant=endpointOccupants(project,target,w.id)[0];if(!pickupRollback&&occupant&&terminationError(project,library,wireBy(occupant.wire),occupant.end,w[reconnecting.end]))return 'invalid-target';return 'valid-target';}if(draft){const w={...draft,to:target};return terminationError(project,library,w,'to',target)||manualFeedOutputError(w.from,target)?'invalid-target':'valid-target';}return '';}
function portFuseLabels(part,def){
 const outputIds=new Set(connectionModel.connectionClasses(def).filter(c=>c.kind==='power').flatMap(c=>c.ports));
 const placed=[],labels=new Map();
 for(const port of def.ports){
  if(!outputIds.has(port.id))continue;
  const type=protectionType(part.type,port.id),breaker=type==='breaker';
  const wire=project.wires.find(w=>w.from.part===part.id&&w.from.port===port.id&&w.breakerAmps);
  const badge=wire?fuseAppearance(wire.breakerAmps,type):null;
  if((part.type==='pdh'||part.type==='rev-mini-power-module')&&$('#appearance').value==='illustrated'){
   labels.set(port.id,distributionProtectionArt(port,part.angle,badge,wire?.breakerAmps,wire?.name,part.type!=='pdh'));
   continue;
  }
  const width=breaker?13:9,height=breaker?8:6,[dx,dy]=nearestEdgeDirection(port,def);
  const [c,s]=transform([1,0],0,0,part.angle).map(Math.abs);
  const across=width*c+height*s,along=width*s+height*c;
  const clamp=(n,size,limit)=>Math.max(size/2,Math.min(limit-size/2,n));
  const x0=clamp(port.x-dx*(across/2+5),across,def.w),y0=clamp(port.y-dy*(along/2+5),along,def.h);
  let x=x0,y=y0;
  const step=(dx?across:along)+1;
  for(let lane=1;placed.some(b=>{const [tx,ty]=transform([x-b.x,y-b.y],0,0,part.angle);return Math.abs(tx)<(width+b.width)/2+.9&&Math.abs(ty)<(height+b.height)/2+.9;});lane++){
   const nextX=clamp(x0-dx*step*lane,across,def.w),nextY=clamp(y0-dy*step*lane,along,def.h);
   if(nextX===x&&nextY===y)break;
   x=nextX;y=nextY;
  }
  placed.push({x,y,width,height});
  labels.set(port.id,`<g class="port-fuse" transform="rotate(${-part.angle} ${x} ${y})" pointer-events="none"><rect x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="1.3" fill="${badge?.color||'#263545'}" stroke="${badge?'none':'#8495a5'}" stroke-width=".6"/>${badge?`<text x="${x}" y="${y}" dominant-baseline="central" text-anchor="middle" fill="#15202b" font-size="${breaker?5:4}" font-weight="bold">${wire.breakerAmps}A</text>`:''}<title>${badge?`${badge.label} · ${badge.name} · ${esc(wire.name)}`:`Empty ${type} slot`}</title></g>`);
 }
 return labels;
}
function commitNewRoute(w){const occupants=[...endpointOccupants(project,w.from),...endpointOccupants(project,w.to)];if(occupants.length>1){toast('Choose a connector with at most one existing wire.');return;}snapshot();if(occupants.length)pickupRollback=structuredClone(project);project.wires.push(w);selected={kind:'wire',id:w.id};reconnecting=occupants[0]||null;tool='select';update();status(reconnecting?'Connected. Existing wire end picked up; choose a highlighted free port. Esc cancels this new connection.':w.routeFailed?'Connection saved. '+w.routeDiagnostic:'Route added. Drag corners to adjust it.');}

function movePendingEnd(target){const next=structuredClone(project),w=next.wires.find(w=>w.id===reconnecting.wire),error=terminationError(next,library,w,reconnecting.end,target);if(error)throw Error(error);const occupants=endpointOccupants(next,target,w.id);if(occupants.length>1)throw Error('Choose a single wire endpoint.');relocateWireEnd(next,library,w,reconnecting.end,target);return{project:next,pickedUp:occupants[0]||null};}

function nearestTrunkBank(point,candidates){
 const {width,height}=svg.getBoundingClientRect(),scale=Math.min(width/view[2],height/view[3]);
 let closest=null,best=10/scale;
 for(const part of candidates){
  const d=Math.min(length([point,portPosition({part:part.id,port:'trunk'})]),length([point,matingPose(project,part.id).xy]));
  if(d<best){closest=part.id;best=d;}
 }
 return closest;
}

function trunkDraftTarget(point,port){
 const t=project.trunks?.find(t=>t.id===draft.trunkId);
 const candidates=(t?[t.fromBank,t.toBank].map(partBy):project.parts.filter(p=>p.type==='connector-bank'&&!p.inlineConnector&&!bankTrunk(p.id)))
  .filter(p=>p.id!==draft.from.part&&(t||layer==='both'||layer===(p.side||'front')));
 return port?.port==='trunk'&&candidates.some(p=>p.id===port.part)?port.part:nearestTrunkBank(point,candidates);
}

function routeTrunkPort(bankId){
 const joined=(project.trunks||[]).find(t=>[t.fromBank,t.toBank].includes(bankId));
 try{
  if(joined&&(reconnecting||draft&&!draft.trunk)){
   const from=draft?.from;
   const circuit=reconnecting?wireBy(reconnecting.wire):project.wires.find(w=>[w.from,w.to].some(e=>e.part===from?.part&&e.port===from?.port));
   if(!circuit)throw Error('Create the circuit between its source and device first, then add it to the trunk.');
   if(joined.wireIds.includes(circuit.id)){setTool('select');choose('trunk',joined.id);return;}
   const result=updateTrunkCircuits(project,joined.id,[...joined.wireIds,circuit.id]);
   const validated=validateProject(result.project,library);
   snapshot();setTool('select');project=validated;selected={kind:'trunk',id:joined.id};update();
   status('Circuit added to trunk. Both breakout legs retain its wire type and gauge.');return;
  }
  if(draft?.trunk){
   const fromBank=draft.from.part;
   if(fromBank===bankId)return;
   const existing=draft.trunkId;
   if((existing&&joined?.id!==existing)||(!existing&&joined))throw Error('Choose the other connector of this trunk, or an unused connector bank.');
   let next,result;
   if(existing){
    next=structuredClone(project);
    result=next.trunks.find(t=>t.id===existing);
    result.points=[];
    result.breaks=[];
   }else{
    ({project:next,trunk:result}=createTrunk(project,{fromBank,toBank:bankId}));
   }
   const validated=validateProject(next,library);snapshot();setTool('select');project=validated;selected={kind:'trunk',id:result.id};update();
   status(existing?'Trunk route updated.':'Trunk connected. Add circuits from its inspector or pick up a wire end and click the trunk connector.');return;
  }
  if(reconnecting||draft)throw Error('Connect the two banks before adding a circuit.');
  setTool('select');
  const spec=joined?trunkRoute(project,joined,{library}).spec:null;
  draft={trunk:true,trunkId:joined?.id,from:{part:bankId,port:'trunk'},kind:'signal',awg:'6',construction:'single',bendRadius:spec?.centerRadius||30,points:[],posture:'horizontal-first',side:partBy(bankId).side||'front'};
  selected=joined?{kind:'trunk',id:joined.id}:null;
  render();status('Click the other combined connector to route the trunk. Drag a bend to pin it.');
 }catch(error){toast(error.message);}
}
