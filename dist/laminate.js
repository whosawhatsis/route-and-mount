import C from './clipper-lib.js?v=1';
import {bounds} from './geometry.js?v=64';
import {drillHoles} from './mounting.js?v=11';

// Work in integer microns so coincident edges and shared runs can be merged.
const scale=1000;
const path=points=>points.map(([x,y])=>({X:Math.round(x*scale),Y:Math.round(y*scale)}));
const points=poly=>poly.map(({X,Y})=>[X/scale,Y/scale]);
const positive=poly=>C.Clipper.Orientation(poly)?poly:poly.reverse();
const solid=poly=>positive(path(poly));
const {ctDifference,ctIntersection}=C.ClipType;
function combine(subject,clip,operation){
 if(!subject.length)return [];
 const engine=new C.Clipper();
 engine.StrictlySimple=true;
 engine.AddPaths(subject,C.PolyType.ptSubject,true);
 if(clip.length)engine.AddPaths(clip,C.PolyType.ptClip,true);
 const result=[];
 if(!engine.Execute(operation,result,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero))throw Error('Unable to combine the laminate contours.');
 return result;
}
function drillPath({x,y,d}){
 const steps=Math.max(32,Math.ceil(Math.PI*Math.sqrt(d/.02)));
 return solid(Array.from({length:steps},(_,i)=>{
  const angle=i*2*Math.PI/steps;
  return [x+d/2*Math.cos(angle),y+d/2*Math.sin(angle)];
 }));
}
function offset(paths,amount,open){
 const engine=new C.ClipperOffset(2,10);
 engine.AddPaths(paths,C.JoinType.jtRound,open?C.EndType.etOpenRound:C.EndType.etClosedPolygon);
 const result=[];
 engine.Execute(result,amount*scale);
 return result;
}
export function defaultChannelWidth(route){
 const count=route.count||1;
 return (route.width-(count-1)*(route.gap||0))/count+.5;
}
export function channelWidth(route,widths={}){
 const width=widths[route.gauge]??defaultChannelWidth(route);
 if(!Number.isFinite(width)||width<.1||width>100)throw Error('Channel widths must be between 0.1 and 100 mm.');
 return width*(route.count||1)+(route.gap||0)*((route.count||1)-1);
}
export function laminate(board,parts,mounts,vias,routes,{side='front',widths={},kerf=0}={}){
 if(!['front','back'].includes(side))throw Error('Choose the front or back face.');
 if(!Number.isFinite(kerf)||kerf<0||kerf>5)throw Error('Enter the full laser kerf in millimeters, from 0 to 5.');
 const drills=drillHoles(board,mounts,vias);
 if(drills.some(h=>h.d<=kerf))throw Error('The kerf is wider than a mounting or pass-through hole.');
 const perimeter=[solid(board.outline)];
 const bb=bounds(board.outline);
 const openings=[...board.holes.map(solid),...drills.map(drillPath)];
 const tracks=[];
 for(const route of routes){
  if((route.side||'front')!==side||route.points.length<2)continue;
  const width=channelWidth(route,widths);
  const b=bounds(route.points),margin=width/2;
  if(b.maxX+margin<bb.minX||b.minX-margin>bb.maxX||b.maxY+margin<bb.minY||b.minY-margin>bb.maxY)continue;
  if(width<=kerf)throw Error('The kerf is wider than a channel.');
  const line=path(route.points);
  tracks.push(...offset([line],width/2,true));
 }
 // Trim only the channels at component bodies. The underlying sheet still
 // supports the component and its mounting holes remain registered.
 const footprints=parts.filter(p=>(p.side||'front')===side).map(p=>solid(p.outline));
 const channels=combine(combine(tracks,perimeter,ctIntersection),footprints,ctDifference);
 const sheet=combine(perimeter,[...openings,...channels],ctDifference);
 if(!sheet.length)throw Error('The openings consume the entire laminate.');
 const pieces=sheet.filter(C.Clipper.Orientation).length;
 const cuts=kerf?offset(sheet,kerf/2,false):sheet;
 if(cuts.length!==sheet.length||cuts.filter(C.Clipper.Orientation).length!==pieces)throw Error('The kerf would close an opening or merge separate pieces.');
 const items=cuts.map(poly=>({layer:C.Clipper.Orientation(poly)?'LAMINATE_OUTLINE':'LAMINATE_OPENING',points:points(poly)}));
 items.sort((a,b)=>Number(a.layer==='LAMINATE_OUTLINE')-Number(b.layer==='LAMINATE_OUTLINE'));
 const r=kerf/2;
 const frame={...board,outline:[[bb.minX-r,bb.minY-r],[bb.maxX+r,bb.maxY+r]]};
 return {items,pieces,channels:channels.map(points),frame};
}
