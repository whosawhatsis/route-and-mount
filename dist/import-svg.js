import {groupContours} from './geometry.js?v=57';
// Retain exact vertices on rectilinear and polygonal sketches. Sample curves separately.
function straightPath(d){
 if(!/^[\s,0-9.eE+\-mMlLhHvVzZ]+$/.test(d))return null;
 const tokens=d.match(/[mMlLhHvVzZ]|[+-]?(?:\d*\.?\d+)(?:[eE][+-]?\d+)?/g)||[];
 let x=0,y=0,command='',i=0;
 const points=[];
 while(i<tokens.length){
  if(/^[a-z]$/i.test(tokens[i]))command=tokens[i++];
  const upper=command.toUpperCase(),relative=upper!==command;
  if(upper==='Z')return i===tokens.length?points:null;
  if(!command)return null;
  if(upper!=='V')x=(relative?x:0)+Number(tokens[i++]);
  if(upper!=='H')y=(relative?y:0)+Number(tokens[i++]);
  if(!Number.isFinite(x+y))return null;
  points.push([x,y]);
  if(upper==='M')command=relative?'l':'L';
 }
 return null;
}
export function parseSVG(text,scale=1){
 const doc=new DOMParser().parseFromString(text,'image/svg+xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('Invalid SVG file.');
 const ns='http://www.w3.org/2000/svg',root=document.createElementNS(ns,'svg');root.setAttribute('width','1000');root.setAttribute('height','1000');root.style.cssText='position:fixed;left:-10000px;top:0;opacity:0;pointer-events:none';
 const allowed={path:['d'],rect:['x','y','width','height','rx','ry'],polygon:['points'],polyline:['points'],circle:['cx','cy','r'],ellipse:['cx','cy','rx','ry'],line:['x1','y1','x2','y2']};
 let count=0;function copy(parent,target){for(const child of parent.children){const tag=child.localName;if(['defs','metadata','title','desc','style','script','namedview'].includes(tag))continue;if(tag==='g'||allowed[tag]){const el=document.createElementNS(ns,tag);if(child.hasAttribute('transform'))el.setAttribute('transform',child.getAttribute('transform'));for(const attr of allowed[tag]||[])if(child.hasAttribute(attr))el.setAttribute(attr,child.getAttribute(attr));target.append(el);if(++count>1000)throw Error('SVG has too much geometry. Export just board outlines.');if(tag==='g')copy(child,el);}else throw Error(`SVG ${tag} is unsupported. Convert objects to paths before export.`);}}
 const source=doc.documentElement;
 if(source.querySelector('g[id="BOARD_OUTLINE"]')){
  for(const group of source.querySelectorAll('g[id="BOARD_OUTLINE"],g[id="BOARD_CUTOUT"]'))copy(group,root);
 }else copy(source,root);document.body.append(root);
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
  const matrix=el.getCTM(),points=[];
  const add=(x,y)=>{const q=new DOMPoint(x,y).matrixTransform(matrix);points.push([q.x*scale,q.y*scale]);};
  const vertices=el.tagName==='path'&&straightPath(el.getAttribute('d'));
  if(vertices){
   for(const p of vertices)add(...p);
   contours.push(points);continue;
  }
  if(el.tagName==='polygon'){
   for(const p of el.points)add(p.x,p.y);
   contours.push(points);continue;
  }
  if(el.tagName==='rect'&&!el.hasAttribute('rx')&&!el.hasAttribute('ry')){
   const x=el.x.baseVal.value,y=el.y.baseVal.value,w=el.width.baseVal.value,h=el.height.baseVal.value;
   add(x,y);add(x+w,y);add(x+w,y+h);add(x,y+h);contours.push(points);continue;
  }
  const n=Math.max(24,Math.min(4000,Math.ceil(len*scale/.5)));
  for(let i=0;i<n;i++){const p=el.getPointAtLength(len*i/n);add(p.x,p.y);}contours.push(points);
 }
 return groupContours(contours);
 }finally{root.remove();}
}
