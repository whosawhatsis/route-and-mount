import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangle,contains,fits,overlap,transform,length,groupContours,parseDXF,validateProject} from '../dist/geometry.js';
import {library,definition,demo} from '../dist/library.js';
import {officialInventory} from '../dist/official-inventory.js';
test('concave boards and cutouts reject parts crossing missing material',()=>{
 const l=[[0,0],[100,0],[100,30],[30,30],[30,100],[0,100]];
 assert.equal(contains([60,60],l),false);assert.equal(fits(rectangle(20,20).map(p=>[p[0]+5,p[1]+50]),l),true);
 assert.equal(fits([[10,60],[60,10],[20,10]],l),false);
 assert.equal(fits(rectangle(40,40),rectangle(100,100),[rectangle(10,10).map(p=>[p[0]+10,p[1]+10])]),false);
 assert.equal(overlap(rectangle(20,20),rectangle(20,20).map(p=>[p[0]+40,p[1]])),false);
});
test('nested cutouts and disconnected contours become split boards',()=>{
 const shapes=groupContours([rectangle(100,100),rectangle(20,20).map(p=>[p[0]+10,p[1]+10]),rectangle(30,60).map(p=>[p[0]+150,p[1]])]);
 assert.equal(shapes.length,2);assert.equal(shapes[0].holes.length,1);
});
const dxf=entities=>'0\nSECTION\n2\nENTITIES\n'+entities+'0\nENDSEC\n0\nEOF\n';
const poly=points=>'0\nLWPOLYLINE\n70\n1\n'+points.map(([x,y])=>`10\n${x}\n20\n${y}\n`).join('');
test('DXF closed polylines preserve split-board geometry and scale',()=>{
 const boards=parseDXF(dxf(poly(rectangle(10,5))+poly(rectangle(2,2).map(p=>[p[0]+20,p[1]]))),25.4);
 assert.equal(boards.length,2);assert.equal(boards[0].outline[1][0],254);assert.equal(boards[0].outline[2][1],-127);
});
test('DXF joins lines and rejects open or unsupported geometry',()=>{
 const line=(a,b)=>`0\nLINE\n10\n${a[0]}\n20\n${a[1]}\n11\n${b[0]}\n21\n${b[1]}\n`;
 assert.equal(parseDXF(dxf(line([0,0],[10,0])+line([10,10],[0,10])+line([10,0],[10,10])+line([0,0],[0,10]))).length,1);
 assert.throws(()=>parseDXF(dxf(line([0,0],[10,0]))),/open contours/);
 assert.throws(()=>parseDXF(dxf('0\nSPLINE\n')),/not supported/);
});
test('DXF bulges, circles, and arc chains are flattened',()=>{
 const shapes=parseDXF(dxf('0\nCIRCLE\n10\n0\n20\n0\n40\n10\n'));assert.equal(shapes.length,1);assert.ok(shapes[0].outline.length>=20);
 const arc=a=>`0\nARC\n10\n0\n20\n0\n40\n10\n50\n${a}\n51\n${a+180}\n`;
 assert.equal(parseDXF(dxf(arc(0)+arc(180))).length,1);
});
test('rotated, resized component ports and route lengths are consistent',()=>{
 const d=definition({type:'sparkmax',w:70,h:140});assert.equal(d.ports.find(p=>p.id==='power').y,140);
 const p=transform([10,0],20,30,90);assert.ok(Math.abs(p[0]-20)<1e-6);assert.equal(p[1],40);assert.equal(length([[0,0],[3,4],[6,4]]),8);
});
test('project import validates references, IDs, dimensions, gauges and wire ends',()=>{
 assert.equal(validateProject(demo(),library).parts.length,6);
 for(const mutate of[d=>d.parts[0].board='missing',d=>d.wires[0].to.port='missing',d=>d.parts[0].id=d.boards[0].id,d=>d.parts[0].w=-1,d=>d.wires[0].awg='evil',d=>d.parts[0].x=Infinity]){const d=demo();mutate(d);assert.throws(()=>validateProject(d,library));}
});
test('every inventory entry has a placeable library definition and authoritative source',()=>{
 assert.equal(officialInventory.length,151);assert.equal(officialInventory.filter(p=>p.generic).length,24);
 const catalog=Object.values(library).filter(p=>p.catalog);assert.equal(catalog.length,officialInventory.length);
 for(const item of officialInventory){const d=catalog.find(d=>d.name===item.name);assert.ok(d,item.name);assert.ok(d.w>0&&d.h>0);assert.ok(d.ports.length);assert.ok(d.source.startsWith('https://firstfrc.blob.core.windows.net/')||d.source.startsWith('https://www.firstinspires.org/'));assert.ok(d.rule);}
 assert.ok(!catalog.some(p=>/roborio/i.test(p.name)));assert.ok(catalog.some(p=>p.name==='Systemcore 4 GB'));assert.ok(catalog.some(p=>p.name==='SPARK Lite'));assert.equal(library['catalog-systemcore-power-input-cable'].category,'Connectors');
});
