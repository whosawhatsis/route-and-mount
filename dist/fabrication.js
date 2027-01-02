import {laserCuts} from './laser-cut.js?v=8';
import {bounds,contains,pointSegment} from './geometry.js?v=64';
import {drillHoles,writeBoardDxf,drillLayers} from './mounting.js?v=11';

const edges=poly=>poly.map((p,i)=>[p,poly[(i+1)%poly.length]]);
const near=(p,segments,r)=>segments.some(([a,b])=>pointSegment(p,a,b)<r);
const outside=(p,poly,segments,r)=>!contains(p,poly)&&!near(p,segments,r);

// A staggered lattice leaves continuous webs. Reject whole holes, including their
// clearance, against every boundary, drill, footprint and routed cable envelope.
export function lighteningHoles(board,parts,drills,routes,{diameter=24,web=6,margin=6}={}){
 if(![diameter,web,margin].every(n=>Number.isFinite(n)&&n>=1&&n<=200))throw Error('Use dimensions between 1 and 200 mm.');
 const r=diameter/2,pitch=diameter+web,step=pitch*Math.sqrt(3)/2;
 const bb=bounds(board.outline),boundary=edges(board.outline);
 const obstacles=[...board.holes,...parts.map(p=>p.outline)].map(poly=>({poly,segments:edges(poly)}));
 const cables=routes.flatMap(({points,width})=>points.slice(1).map((p,i)=>[points[i],p,width/2]));
 const count=(bb.maxX-bb.minX)/pitch*(bb.maxY-bb.minY)/step;
 if(count>10000||count*(boundary.length+cables.length+obstacles.reduce((n,o)=>n+o.segments.length,0)+drills.length)>5e7)throw Error('Increase the hole diameter or web width to simplify this pattern.');
 const holes=[];
 for(let row=0,y=bb.minY+r+margin;y<=bb.maxY-r-margin;y+=step,row++){
  for(let x=bb.minX+r+margin+(row%2)*pitch/2;x<=bb.maxX-r-margin;x+=pitch){
   const p=[x,y],clear=r+margin;
   if(!contains(p,board.outline)||near(p,boundary,clear))continue;
   if(obstacles.some(o=>!outside(p,o.poly,o.segments,clear)))continue;
   if(drills.some(h=>Math.hypot(x-h.x,y-h.y)<clear+h.d/2))continue;
   if(cables.some(([a,b,half])=>pointSegment(p,a,b)<clear+half))continue;
   holes.push({x,y,d:diameter,layer:'LIGHTENING'});
  }
 }
 return holes;
}

// Channel references are centerlines, never through-cut outlines. Only retain
// portions clear of the edge, cutouts, drills, and the mounted device bodies.
function channels(board,parts,drills,routes){
 const boundary=edges(board.outline);
 const obstacles=[...board.holes,...parts.map(p=>p.outline)].map(poly=>({poly,segments:edges(poly)}));
 const paths=[];
 let samples=0;
 for(const route of routes){
  const radius=route.width/2;
  let section=[];
  for(let i=1;i<route.points.length;i++){
   const a=route.points[i-1],b=route.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const steps=Math.max(1,Math.ceil(length/2));
   samples+=steps;
   if(samples>100000)throw Error('Too many channel samples for a single board.');
   for(let j=0;j<steps;j++){
    const at=t=>a.map((v,k)=>v+(b[k]-v)*t/steps);
    const mid=at(j+.5),clear=radius+length/(2*steps);
    if(contains(mid,board.outline)&&!near(mid,boundary,clear)&&obstacles.every(o=>outside(mid,o.poly,o.segments,clear))&&drills.every(h=>Math.hypot(mid[0]-h.x,mid[1]-h.y)>clear+h.d/2)){
     if(!section.length){section=[at(j)];paths.push({layer:'CHANNEL_'+route.side.toUpperCase(),points:section,width:route.width,open:true});}
     section.push(at(j+1));
    }else section=[];
   }
  }
 }
 return paths;
}
export function fabrication(board,parts,mounts,vias,routes,options={}){
 const drills=drillHoles(board,mounts,vias);
 if(![options.diameter??24,options.web??6,options.margin??6].every(n=>Number.isFinite(n)&&n>=1&&n<=200))throw Error('Use dimensions between 1 and 200 mm.');
 const items=[{layer:'BOARD_OUTLINE',points:board.outline},...board.holes.map(points=>({layer:'BOARD_CUTOUT',points})),...drills.map(h=>({...h,layer:drillLayers[h.mode]}))];
 for(const p of parts){
  const side=(p.side||'front').toUpperCase();
  items.push({layer:'COMPONENT_'+side,points:p.outline});
  if(options.etch){
   const b=bounds(p.outline);
   items.push({layer:'ETCH_'+side,text:p.name,x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2,size:Math.min(4,(b.maxX-b.minX)/Math.max(1,p.name.length)*1.3)});
  }
 }
 if(options.lighten)items.push(...lighteningHoles(board,parts,drills,routes,options));
 if(options.laser)return laserCuts(items,options.kerf??0);
 if(options.channels)items.push(...channels(board,parts,drills,routes));
 return items;
}
const esc=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const n=v=>Number(v.toFixed(5));
export function fabricationSvg(board,items,preview=false,laser=false){
 const b=bounds(items.find(p=>p.layer==='BOARD_OUTLINE')?.points||board.outline),w=n(b.maxX-b.minX),h=n(b.maxY-b.minY);
 const groups={};
 const stroke=laser&&!preview?'stroke="#ff0000" stroke-width=".01"':'stroke="currentColor" stroke-width=".15"';
 for(const p of items)(groups[p.layer]??=[]).push(p);
 const shape=p=>{
  if(p.text!==undefined)return '<text x="'+n(p.x)+'" y="'+n(p.y)+'" font-size="'+n(p.size)+'" text-anchor="middle" dominant-baseline="central" fill="'+(laser&&!preview?'#0000ff':'currentColor')+'" stroke="none">'+esc(p.text)+'</text>';
  if(p.d)return '<circle cx="'+n(p.x)+'" cy="'+n(p.y)+'" r="'+n(p.d/2)+'"/>';
  const tag=p.open?'polyline':'polygon';
  return '<'+tag+' points="'+p.points.map(q=>q.map(n).join(',')).join(' ')+'"'+(p.open?' data-width-mm="'+n(p.width)+'"'+(preview?' stroke-width="'+n(p.width)+'" stroke-opacity=".5"':''):'')+'/>';
 };
 const material=preview&&groups.LAMINATE_OUTLINE?'<path fill="#263b4b" fill-rule="evenodd" stroke="none" d="'+items.map(p=>'M'+p.points.map(q=>q.map(n).join(',')).join('L')+'Z').join(' ')+'"/>':'';
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+w+'mm" height="'+h+'mm" viewBox="'+[b.minX,b.minY,w,h].map(n).join(' ')+'" '+stroke+' fill="none">'+material+Object.entries(groups).map(([layer,list])=>'<g id="'+layer+'" inkscape:groupmode="layer" inkscape:label="'+layer+'">'+list.map(shape).join('')+'</g>').join('')+'</svg>';
}
export function fabricationDxf(board,items){
 const outline=items.find(p=>p.layer==='BOARD_OUTLINE')?.points||board.outline;
 return writeBoardDxf({...board,outline},items);
}
