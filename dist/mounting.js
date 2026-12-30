import {bounds,contains,pointSegment,transform} from './geometry.js?v=62';

// Millimeters. Standard-fit clearance and cut-tap starting sizes.
export const fasteners={
 'M2×0.4':[2,2.2,1.6],'M2.5×0.45':[2.5,2.75,2.05],'M3×0.5':[3,3.3,2.5],
 'M4×0.7':[4,4.4,3.3],'M5×0.8':[5,5.5,4.2],'M6×1':[6,6.6,5],
 '#4-40':[2.8448,3.264,2.065], '#6-32':[3.5052,3.797,2.705],
 '#8-32':[4.1656,4.496,3.454], '#10-32':[4.826,5.283,4.039]
};

export function readMountPattern(value){
 if(!value.trim())return [];
 return value.trim().split(/\r?\n/).map(line=>{
  const fields=line.split(',').map(v=>v.trim());
  if(fields.length!==3||fields.some(v=>!v))throw Error('Enter one X, Y, diameter row per hole.');
  const [x,y,d]=fields.map(Number);
  return {x,y,d};
 });
}

export function validateMounting(m){
 if(m===undefined)return;
 const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 if(!m||!['clearance','tap','zip-tie','custom'].includes(m.mode))throw Error('Choose a mounting method.');
 if(m.pattern!==undefined&&(!Array.isArray(m.pattern)||m.pattern.length>128||m.pattern.some(h=>
  !h||!number(h.x,-20000,20000)||!number(h.y,-20000,20000)||!number(h.d,.1,200))))throw Error('Check the custom hole positions and diameters.');
 if(m.mode==='custom'){
  if(!m.pattern?.length)throw Error('Enter at least one custom hole.');
  return;
 }
 if(m.mode==='zip-tie'){
  if(!number(m.diameter,.1,200)||!number(m.gap,0,200)||!Array.isArray(m.along)||!m.along.length||m.along.length>16||m.along.some(v=>!number(v,0,100)))throw Error('Check the zip-tie diameter, edge gap, and position.');
  return;
 }
 if(!number(m.major,.1,200)||!number(m.diameter,.1,200))throw Error('Enter a positive fastener and drill diameter.');
 if(m.mode==='clearance'&&m.diameter<=m.major)throw Error('Use a clearance drill larger than the fastener.');
 if(m.mode==='tap'&&m.diameter>=m.major)throw Error('Use a tap drill smaller than the fastener.');
}

export function mountingHoles(part,def){
 const m=part.mounting;
 if(!m)return [];
 validateMounting(m);
 const holes=m.pattern?.length?m.pattern.map(h=>({...h,x:part.side==='back'?def.w-h.x:h.x})):def.holes||[];
 let points;
 if(m.mode==='custom')points=holes;
 else if(m.mode==='zip-tie'){
  const b=bounds(def.bodyOutline||def.outline||[[0,0],[def.w,def.h]]);
  const wide=b.maxX-b.minX>=b.maxY-b.minY,offset=m.gap+m.diameter/2;
  points=m.along.flatMap(percent=>{
   const along=part.side==='back'&&wide?100-percent:percent;
   const x=b.minX+(b.maxX-b.minX)*along/100,y=b.minY+(b.maxY-b.minY)*along/100;
   return (wide?[[x,b.minY-offset],[x,b.maxY+offset]]:[[b.minX-offset,y],[b.maxX+offset,y]])
    .map(([x,y])=>({x,y,d:m.diameter}));
  });
 }else{
  if(!holes.length)throw Error('Enter measured component holes or choose a zip-tie or custom pattern.');
  for(const hole of holes){
   if(hole.thread){
    if(m.mode!=='clearance'||m.fastener!=='#'+hole.thread)throw Error(`Use a matching #${hole.thread} screw with board clearance for this threaded component hole.`);
   }else if(m.major>hole.d+1e-6)throw Error(`The fastener is too large for a ${hole.d} mm component hole.`);
  }
  points=holes.map(h=>({...h,d:m.diameter}));
 }
 return points.map(h=>{
  const [x,y]=transform([h.x,h.y],part.x,part.y,part.angle);
  return {x,y,d:h.d,mode:m.mode,part:part.id,name:part.name};
 });
}

function distanceToContour(point,contour){
 return Math.min(...contour.map((p,i)=>pointSegment(point,p,contour[(i+1)%contour.length])));
}

export function drillHoles(board,mounts,vias=[]){
 const holes=[...mounts,...vias.map(h=>({x:h.x,y:h.y,d:h.diameter,mode:'wire',name:'Wire pass-through'}))]
  .filter((h,i,list)=>!list.slice(0,i).some(p=>p.mode==='wire'&&h.mode==='wire'&&p.x===h.x&&p.y===h.y&&p.d===h.d));
 for(const [i,h] of holes.entries()){
  const center=[h.x,h.y],radius=h.d/2;
  if(!contains(center,board.outline)||distanceToContour(center,board.outline)<=radius)
   throw Error(`${h.name}: a drill hole touches or crosses the board edge.`);
  if(board.holes.some(c=>contains(center,c)||distanceToContour(center,c)<=radius))
   throw Error(`${h.name}: a drill hole overlaps a board cutout.`);
  if(holes.slice(0,i).some(p=>Math.hypot(h.x-p.x,h.y-p.y)<=(h.d+p.d)/2))
   throw Error(`${h.name}: drill holes touch or overlap.`);
 }
 return holes;
}
export const drillLayers={clearance:'CLEARANCE',tap:'TAP_DRILL','zip-tie':'ZIP_TIE',custom:'CUSTOM_MOUNT',wire:'WIRE_PASS_THROUGH'};
export function boardDrillDxf(board,mounts,vias=[]){
 return writeBoardDxf(board,[{points:board.outline,layer:'BOARD_OUTLINE'},...board.holes.map(points=>({points,layer:'BOARD_CUTOUT'})),...drillHoles(board,mounts,vias).map(h=>({...h,layer:drillLayers[h.mode]}))],Object.values(drillLayers));
}
export function writeBoardDxf(board,items,extra=[]){
 const layerNames=[...new Set(['0','BOARD_OUTLINE','BOARD_CUTOUT',...extra,...items.map(p=>p.layer)])];
 const layerTable=[0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,layerNames.length,
  ...layerNames.flatMap(name=>[0,'LAYER',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,7,6,'CONTINUOUS']),
  0,'ENDTAB',0,'ENDSEC'];
 const {minX,maxY}=bounds(board.outline);
 const position=(x,y)=>[10,x-minX,20,maxY-y];
 const entities=items.map(p=>{
  const header=[100,'AcDbEntity',8,p.layer];
  if(p.d)return [0,'CIRCLE',...header,100,'AcDbCircle',...position(p.x,p.y),30,0,40,p.d/2];
  if(p.text!==undefined)return [0,'TEXT',...header,100,'AcDbText',...position(p.x,p.y),30,0,40,p.size,1,p.text.replace(/[\r\n\x00-\x1f]/g,' '),72,1,11,p.x-minX,21,maxY-p.y,31,0,100,'AcDbText',73,2];
  return [0,'LWPOLYLINE',...header,100,'AcDbPolyline',90,p.points.length,70,p.open?0:1,...p.points.flatMap(([x,y])=>position(x,y))];
 });
 return [0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',
  ...layerTable,0,'SECTION',2,'ENTITIES',...entities.flat(),0,'ENDSEC',0,'EOF',''].join('\n');
}
