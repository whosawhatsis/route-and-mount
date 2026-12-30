import {bounds,transform} from './geometry.js?v=59';
export const validPath=path=>typeof path==='string'&&path.length<=500&&/\.(dxf|svg)$/i.test(path)&&!/[\\\x00-\x1f\x7f]/.test(path)&&!path.split('/').some(s=>!s||s==='.'||s==='..')&&!/^\.(git|github)\//i.test(path);

// Keep the original drawing datum, even when a new revision extends the perimeter.
export function cadGeometry(contours,source,index=0,previous){
 const c=contours[index];
 if(!c||previous&&previous.count!==contours.length)throw Error('The number of board outlines changed. Import the new drawing separately to match its panels.');
 const bb=bounds(c.outline);
 const origin=previous?.origin||[bb.minX,bb.minY],offset=previous?.offset||[0,0],angle=previous?.angle||0;
 const local=([x,y])=>transform([x-origin[0],y-origin[1]],...offset,angle);
 const outline=c.outline.map(local),holes=c.holes.map(h=>h.map(local));
 if(bb.maxX-bb.minX>20000||bb.maxY-bb.minY>20000||bb.maxX-bb.minX<.1||bb.maxY-bb.minY<.1)throw Error('Check the drawing units. Board dimensions must be 0.1–20,000 mm.');
 return {outline,holes,cadSource:{...source,index,count:contours.length,origin,offset,angle}};
}
export function validateSource(s){
 const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 return s&&typeof s.file==='string'&&s.file.length<=500&&Number.isFinite(s.scale)&&s.scale>0&&Number.isInteger(s.index)&&s.index>=0&&Number.isInteger(s.count)&&s.count>s.index&&s.count<=200&&pair(s.origin)&&pair(s.offset)&&[0,90,180,270].includes(s.angle)&&(!s.path||validPath(s.path)&&typeof s.repo==='string'&&typeof s.branch==='string'&&typeof s.sha==='string');
}
