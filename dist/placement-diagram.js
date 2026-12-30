import {bounds} from './geometry.js?v=60';

const escapeText=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const contour=points=>'M'+points.map(p=>p.join(',')).join('L')+'Z';
const styles='text{font-family:Arial,sans-serif}.conductor,.conductor-outline{fill:none;stroke-linejoin:round;stroke-linecap:round}.conductor-outline{stroke:#738296;opacity:.65}.route-hit,.length-break,.route-selected{display:none}.port-role{fill:#fff;stroke:#263544;stroke-width:1.1;paint-order:stroke;font-weight:600}.port-label-leader{fill:none;stroke:#547085;stroke-width:.4}.terminal-pin{fill:#d8c895;stroke:#101821;stroke-width:.5}';

// The viewBox and physical dimensions use the same millimeter coordinates.
// Front and back share the assembly's top-view datum, including negative origins.
export function placementDiagram(board,{side,components,wires,drills}){
 const b=bounds(board.outline),w=b.maxX-b.minX,h=b.maxY-b.minY;
 const outline=[board.outline,...board.holes].map(contour).join(' ');
 const marks=drills.map(({x,y,d})=>{
  const r=d/2;
  return '<g transform="translate('+x+' '+y+')" stroke="#172c43" stroke-width=".25" fill="white"><circle r="'+r+'"/><path d="M-'+r+' 0H'+r+'M0 -'+r+'V'+r+'"/></g>';
 }).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="'+[b.minX,b.minY,w,h].join(' ')+'">'+
  '<title>'+escapeText(board.name)+' · '+side+' · 1:1</title><style>'+styles+'</style>'+
  '<defs><clipPath id="board-print-clip"><path d="'+outline+'" clip-rule="evenodd"/></clipPath></defs>'+
  '<rect x="'+b.minX+'" y="'+b.minY+'" width="'+w+'" height="'+h+'" fill="white"/>'+
  '<g clip-path="url(#board-print-clip)"><g id="components">'+components+'</g>'+
  '<g id="wires" transform="translate('+(-board.x)+' '+(-board.y)+')">'+wires+'</g></g>'+
  '<path d="'+outline+'" fill="none" stroke="#172c43" stroke-width=".35"/><g id="mounting-marks">'+marks+'</g></svg>';
}

export function printPlacement(content,board){
 const b=bounds(board.outline);
 const size=(b.maxX-b.minX)+'mm '+(b.maxY-b.minY)+'mm';
 const frame=document.createElement('iframe');
 frame.title='Full-scale placement diagram';
 frame.style.cssText='position:fixed;width:0;height:0;border:0;left:0;bottom:0';
 frame.onload=()=>{
  frame.contentWindow.addEventListener('afterprint',()=>frame.remove(),{once:true});
  frame.contentWindow.print();
 };
 frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><style>@page{size:'+size+';margin:0}body{margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}svg{display:block}</style></head><body>'+content+'</body></html>';
 document.body.append(frame);
}
