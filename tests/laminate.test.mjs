import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangle,bounds,contains,parseDXF} from '../dist/geometry.js';
import {laminate,channelWidth} from '../dist/laminate.js';
import {fabricationSvg,fabricationDxf} from '../dist/fabrication.js';

const board={outline:rectangle(120,90),holes:[]};
const wire={gauge:'12',count:2,gap:.3,width:6,points:[[15,30],[85,30]],side:'front'};
const make=(routes,options={},parts=[],mounts=[],vias=[])=>laminate(board,parts,mounts,vias,routes,options);
const openings=sheet=>sheet.items.filter(p=>p.layer==='LAMINATE_OPENING');
test('gauge widths include pair spacing and apply independently by face and jacket',()=>{
 const widths={12:3.5,22:2,cable:8,trunk:13};
 assert.equal(channelWidth(wire,widths),7.3);
 assert.equal(channelWidth({...wire,count:3,gauge:'22'},widths),6.6);
 assert.equal(channelWidth({gauge:'cable'},widths),8);
 assert.equal(channelWidth({gauge:'trunk'},widths),13);
 const back={...wire,gauge:'22',side:'back',points:[[15,60],[85,60]]};
 const front=make([wire,back],{widths}),rear=make([wire,back],{widths,side:'back'});
 assert.equal(openings(front).length,1);
 assert.equal(bounds(openings(front)[0].points).minY,26.35);
 assert.equal(bounds(openings(rear)[0].points).minY,57.85);
 assert.throws(()=>make([wire],{widths:{12:0}}),/widths/);
});
test('parallel and crossing channels merge into a single closed cut around a bend',()=>{
 const routes=[wire,{...wire,points:[[15,35],[85,35],[85,70]]},{...wire,points:[[50,12],[50,50]]}];
 const sheet=make(routes,{widths:{12:3.5}});
 assert.equal(openings(sheet).length,1);
 assert.equal(sheet.pieces,1);
 const poly=openings(sheet)[0].points;
 for(const p of [[50,20],[25,33],[85,60]])assert.ok(contains(p,poly));
 assert.ok(!contains([64,60],poly));
 const svg=fabricationSvg(sheet.frame,sheet.items),dxf=fabricationDxf(sheet.frame,sheet.items);
 assert.match(svg,/id="LAMINATE_OPENING"/);
 assert.doesNotMatch(svg,/<polyline/);
 assert.match(dxf,/8\nLAMINATE_OPENING\n100\nAcDbPolyline\n90\n\d+\n70\n1\n/);
 assert.equal(parseDXF(dxf)[0].holes.length,1);
});
test('edge exits become notches, through channels split the sheet, and the datum stays fixed',()=>{
 const notch=make([{...wire,points:[[-10,30],[80,30]]}]);
 assert.equal(notch.pieces,1);
 assert.equal(openings(notch).length,0);
 assert.ok(!contains([1,30],notch.items[0].points));
 const split=make([{...wire,points:[[-10,30],[140,30]]}],{kerf:.2,widths:{12:3.5}});
 assert.equal(split.pieces,2);
 assert.equal(split.items.length,2);
 assert.match(fabricationSvg(split.frame,split.items,false,true),/width="120.2mm" height="90.2mm"/);
 assert.equal(parseDXF(fabricationDxf(split.frame,split.items)).length,2);
});
test('channel openings merge with pass-throughs and preserve mount and body support',()=>{
 const parts=[{outline:rectangle(20,20).map(([x,y])=>[x+10,y+20])}];
 const mounts=[{x:20,y:30,d:4,mode:'clearance',name:'Device'}];
 const sheet=make([wire],{},parts,mounts,[{x:85,y:30,diameter:12}]);
 assert.equal(openings(sheet).length,2);
 assert.ok(!openings(sheet).some(p=>contains([25,30],p.points)));
 assert.ok(openings(sheet).some(p=>contains([89,30],p.points)));
 assert.ok(openings(sheet).some(p=>contains([20,30],p.points)));
});
test('laser kerf compensates the sheet once and reduces channel width',()=>{
 const sheet=make([wire],{kerf:.2,widths:{12:3.5}});
 const b=bounds(openings(sheet)[0].points);
 assert.equal(b.minY,26.45);
 assert.equal(b.maxY,33.55);
 assert.equal(bounds(sheet.items.at(-1).points).maxX,120.1);
 assert.throws(()=>make([wire],{kerf:4},[],[{x:20,y:15,d:3,mode:'tap',name:'Mount'}]),/kerf/);
});

test('placement diagram retains the physical board scale and registration across faces',async()=>{
 const {placementDiagram}=await import('../dist/placement-diagram.js');
 const pan={name:'Front & back',x:250,y:100,outline:[[-10,0],[110,0],[110,90],[-10,90]],holes:[rectangle(10,10).map(([x,y])=>[x+10,y+20])]};
 const svg=placementDiagram(pan,{side:'back',components:'<g id="controller"/>',wires:'<path d="M250 110L320 110"/>',drills:[{x:40,y:55,d:4}]});
 assert.match(svg,/width="120mm" height="90mm" viewBox="-10 0 120 90"/);
 assert.match(svg,/Front &amp; back · back · 1:1/);
 assert.match(svg,/clip-rule="evenodd"/);
 assert.match(svg,/id="wires" transform="translate\(-250 -100\)"/);
 assert.match(svg,/translate\(40 55\).*<circle r="2"/);
 assert.doesNotMatch(svg,/grid-pattern|route-handle|metadata/);
});
