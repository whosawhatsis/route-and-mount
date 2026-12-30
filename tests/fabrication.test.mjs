import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangle,parseDXF,bounds,pointSegment} from '../dist/geometry.js';
import {cadGeometry,validPath,validateSource} from '../dist/cad-source.js';
import {fabrication,fabricationSvg,fabricationDxf,lighteningHoles} from '../dist/fabrication.js';
import {rotateBoardWithRoutes} from '../dist/board-routing.js';

const board={id:'pan',x:100,y:100,outline:rectangle(300,200),holes:[rectangle(30,30).map(([x,y])=>[x+40,y+40])]};
const parts=[{name:'Motor & control <1>',side:'back',outline:rectangle(60,45).map(([x,y])=>[x+140,y+20])}];
const mounts=[{mode:'zip-tie',x:140,y:100,d:6,name:'control'}];
const via={x:60,y:150,diameter:12};
const routes=[{points:[[15,125],[255,125]],width:6,side:'front'}];
test('lightening preserves edges, existing holes, mounting, cable buffers and minimum webs',()=>{
 const holes=lighteningHoles(board,parts,mounts,routes);
 assert.ok(holes.length>20);
 for(const h of holes){
  assert.ok(h.x>=18&&h.x<=282&&h.y>=18&&h.y<=182);
  assert.ok(Math.hypot(h.x-140,h.y-100)>=21);
  assert.ok(pointSegment([h.x,h.y],...routes[0].points)>=21);
  for(const poly of [board.holes[0],parts[0].outline]){
   const b=bounds(poly);
   assert.ok(Math.hypot(Math.max(b.minX-h.x,0,h.x-b.maxX),Math.max(b.minY-h.y,0,h.y-b.maxY))>=18);
  }
  for(const other of holes)if(other!==h)assert.ok(Math.hypot(h.x-other.x,h.y-other.y)>=29.999);
 }
});
test('DXF and SVG contain distinct cut, component, etch and channel layers, with a clean source round trip',()=>{
 const items=fabrication(board,parts,mounts,[via],routes,{etch:true,lighten:true,channels:true});
 const svg=fabricationSvg(board,items),dxf=fabricationDxf(board,items);
 for(const layer of ['ZIP_TIE','WIRE_PASS_THROUGH','BOARD_OUTLINE','BOARD_CUTOUT','COMPONENT_BACK','ETCH_BACK','LIGHTENING','CHANNEL_FRONT']){
  assert.ok(svg.includes('id="'+layer+'"'));
  assert.ok(dxf.includes('8\n'+layer+'\n'));
 }
 assert.match(svg,/width="300mm" height="200mm"/);
 assert.match(svg,/Motor &amp; control &lt;1&gt;/);
 assert.match(svg,/<polyline /);
 assert.match(dxf,/8\nCHANNEL_FRONT\n100\nAcDbPolyline\n90\n\d+\n70\n0\n/);
 const [result]=parseDXF(dxf);
 assert.equal(result.holes.length,1);
 assert.deepEqual(bounds(result.outline),{minX:0,maxX:300,minY:-200,maxY:0});
 assert.throws(()=>fabrication(board,parts,[{...mounts[0],x:1}],[],routes),/board edge/);
});
test('replacing a rotated CAD source retains the datum and the existing part positions',()=>{
 const source={file:'pan.svg',scale:1};
 const original=[{outline:rectangle(100,60).map(([x,y])=>[x+20,y+10]),holes:[]}];
 const b={id:'b',shape:'cad',x:0,y:0,...cadGeometry(original,source)};
 const p={board:'b',x:30,y:20,angle:0};
 rotateBoardWithRoutes({boards:[b],parts:[p],wires:[]},'b');
 const previous=structuredClone(p);
 const changed=[{outline:rectangle(110,60).map(([x,y])=>[x+10,y+10]),holes:[]}];
 const next=cadGeometry(changed,source,0,b.cadSource);
 assert.ok(validateSource(next.cadSource));
 assert.deepEqual(p,previous);
 assert.ok(Math.abs(bounds(next.outline).minY+10)<1e-6);
 assert.throws(()=>cadGeometry([...changed,...original],source,0,b.cadSource),/number of board/);
 assert.equal(validPath('robot/pan.DXF'),true);
 assert.equal(validPath('../pan.svg'),false);
});
