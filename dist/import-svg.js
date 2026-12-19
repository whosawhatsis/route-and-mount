import {groupContours} from './geometry.js?v=55';
export function parseSVG(text,scale=1){
 const doc=new DOMParser().parseFromString(text,'image/svg+xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('Invalid SVG file.');
 const ns='http://www.w3.org/2000/svg',root=document.createElementNS(ns,'svg');root.setAttribute('width','1000');root.setAttribute('height','1000');root.style.cssText='position:fixed;left:-10000px;top:0;opacity:0;pointer-events:none';
 const allowed={path:['d'],rect:['x','y','width','height','rx','ry'],polygon:['points'],polyline:['points'],circle:['cx','cy','r'],ellipse:['cx','cy','rx','ry'],line:['x1','y1','x2','y2']};
 let count=0;function copy(parent,target){for(const child of parent.children){const tag=child.localName;if(['defs','metadata','title','desc','style','script','namedview'].includes(tag))continue;if(tag==='g'||allowed[tag]){const el=document.createElementNS(ns,tag);if(child.hasAttribute('transform'))el.setAttribute('transform',child.getAttribute('transform'));for(const attr of allowed[tag]||[])if(child.hasAttribute(attr))el.setAttribute(attr,child.getAttribute(attr));target.append(el);if(++count>1000)throw Error('SVG has too much geometry. Export just board outlines.');if(tag==='g')copy(child,el);}else throw Error(`SVG ${tag} is unsupported. Convert objects to paths before export.`);}}
 copy(doc.documentElement,root);document.body.append(root);
 try{
 const contours=[];for(const el of [...root.querySelectorAll('path,rect,polygon,polyline,circle,ellipse,line')]){
  if(el.tagName==='path'){
   const d=el.getAttribute('d')||'',pieces=d.match(/[mM][^mM]*/g)||[];
   if(pieces.length>1&&pieces.some(p=>p.startsWith('m')))throw Error('For compound SVG paths, convert relative moves to absolute commands before export.');
   if(pieces.length>1){for(const d of pieces){const p=el.cloneNode();p.setAttribute('d',d);el.parentNode.insertBefore(p,el);}el.remove();}
  }
 }
 for(const el of root.querySelectorAll('path,rect,polygon,polyline,circle,ellipse,line')){
  if(el.tagName==='path'&&!/[zZ]\s*$/.test(el.getAttribute('d')||''))throw Error('SVG contains open paths. Close the board outlines before export.');
  if(['polyline','line'].includes(el.tagName))throw Error('Convert SVG lines and polylines to closed polygon/path outlines.');
  const len=el.getTotalLength();if(!Number.isFinite(len)||len<=0)throw Error('SVG contains empty geometry.');
  const n=Math.max(16,Math.min(4000,Math.ceil(len/1))),matrix=el.getCTM(),points=[];
  for(let i=0;i<n;i++){const p=el.getPointAtLength(len*i/n),q=new DOMPoint(p.x,p.y).matrixTransform(matrix);points.push([q.x*scale,q.y*scale]);}contours.push(points);
 }
 return groupContours(contours);
 }finally{root.remove();}
}
