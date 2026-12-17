import test from 'node:test';
import assert from 'node:assert/strict';
import {boardDrillDxf,mountingHoles,fasteners,readMountPattern} from '../dist/mounting.js';
import {definition,library} from '../dist/library.js';
import {parseDXF} from '../dist/geometry.js';

const mpm={id:'mpm',type:'rev-mini-power-module',name:'Mini Power Module',x:30,y:30,angle:90};
const board={outline:[[0,0],[200,0],[200,200],[0,200]],holes:[]};

test('catalog bores place an independently sized board drill',()=>{
 assert.equal(library[mpm.type].holes.length,4);
 const [major,clearance,tap]=fasteners['M4×0.7'];
 const plan={major,diameter:clearance,mode:'clearance'};
 const holes=mountingHoles({...mpm,mounting:plan},definition(mpm));
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 assert.ok(close(holes[0].x,25.2375)&&close(holes[0].y,34.7625));
 assert.equal(holes[0].d,clearance);
 assert.equal(mountingHoles({...mpm,mounting:{...plan,mode:'tap',diameter:tap}},definition(mpm))[0].d,tap);
 assert.throws(()=>mountingHoles({...mpm,mounting:{...plan,major:6,diameter:6.6}},definition(mpm)),/too large/);
 assert.throws(()=>mountingHoles({...mpm,mounting:{...plan,mode:'tap'}},definition(mpm)),/smaller/);
});

test('radio ties and a custom rear mount follow the component datum',()=>{
 const radio={...mpm,type:'radio',angle:0};
 const def=definition(radio);
 const ties=mountingHoles({...radio,mounting:{mode:'zip-tie',diameter:7,gap:2,along:def.tiePositions}},def);
 assert.equal(ties.length,4);
 assert.ok(Math.abs(ties[2].x-ties[0].x-3.031*25.4)<.02);
 const custom={...radio,side:'back',mounting:{mode:'custom',pattern:readMountPattern('-8, 9, 3.2\n12, 20, 4.5')}};
 const holes=mountingHoles(custom,definition(custom));
 assert.equal(holes[0].x,radio.x+def.w+8);
 assert.equal(holes[0].y,39);
 assert.equal(holes[0].d,3.2);
 assert.equal(holes[1].d,4.5);
});

test('board DXF includes native drill circles and rejects collisions',()=>{
 const hole={x:25,y:50,d:4,mode:'tap',name:'Test mount'};
 const via={x:75,y:80,diameter:8};
 const dxf=boardDrillDxf(board,[hole],[via]);
 assert.match(dxf,/\$INSUNITS\n70\n4/);
 assert.match(dxf,/CIRCLE\n100\nAcDbEntity\n8\nTAP_DRILL\n100\nAcDbCircle\n10\n25\n20\n150\n30\n0\n40\n2/);
 assert.equal(parseDXF(dxf)[0].holes.length,2);
 assert.throws(()=>boardDrillDxf(board,[{...hole,x:1}]),/board edge/);
 assert.throws(()=>boardDrillDxf(board,[hole,{...hole,x:26}]),/touch or overlap/);
 assert.throws(()=>boardDrillDxf({...board,holes:[[[20,45],[30,45],[30,55],[20,55]]]},[hole]),/cutout/);
});
