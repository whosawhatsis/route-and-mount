import test from 'node:test';
import assert from 'node:assert/strict';
import {findWireBundles,applyBundleLanes} from '../dist/wire-bundles.js';
const r=(wireId,points,width=2,side='front')=>({wireId,points,width,side});
test('partial overlaps partition when membership changes and reverse routes share spans',()=>{const b=findWireBundles([r('a',[[0,10],[100,10]]),r('b',[[80,10],[20,10]]),r('c',[[40,10],[120,10]])]);assert.equal(b.length,1);assert.deepEqual([b[0].start,b[0].end,b[0].wireIds],[20,100,['a','b','c']]);assert.deepEqual(b[0].sections.map(s=>[s.start,s.end,s.wireIds]),[[20,40,['a','b']],[40,80,['a','b','c']],[80,100,['a','c']]]);assert.ok(b[0].path.startsWith('M'));assert.deepEqual(b[0].commonWireIds,['a']);});
test('unequal route widths are centered including lane gap and preserve input ordering',()=>{const [b]=findWireBundles([r('power',[[0,0],[100,0]],6),r('can',[[0,0],[100,0]],2)]);assert.equal(b.totalWidth,8.6);assert.ok(Math.abs(b.members[0].offset+1.3)<1e-9);assert.ok(Math.abs(b.members[1].offset-3.3)<1e-9);assert.deepEqual(b.wireIds,['power','can']);assert.equal(findWireBundles([r('power',[[0,0],[100,0]],6),r('can',[[0,0],[100,0]],2)])[0].id,b.id);});
test('point crossings, endpoint contacts and different board sides never form bundles',()=>{assert.deepEqual(findWireBundles([r('a',[[0,0],[100,0]]),r('b',[[50,-20],[50,20]]),r('c',[[100,0],[150,0]]),r('back',[[0,0],[100,0]],2,'back')]),[]);});
test('collinear samples merge and grid metadata never snaps vendor port escapes',()=>{const [b]=findWireBundles([r('a',[[0,3.01],[20,3.01],[80,3.01]]),r('b',[[80,3.04],[0,3.04]])],{grid:10});assert.equal(b.start,0);assert.equal(b.end,80);assert.equal(b.coordinate,3.01);assert.equal(b.onGrid,false);});
test('lane taper preserves endpoints and leaves nonshared route pieces unchanged',()=>{const routes=[r('a',[[-30,0],[0,0],[100,0],[100,40]]),r('b',[[0,0],[100,0]])],bundles=findWireBundles(routes),result=applyBundleLanes('a',routes[0].points,bundles,{minRadius:10});assert.deepEqual(result.points[0],[-30,0]);assert.deepEqual(result.points.at(-1),[100,40]);assert.ok(result.points.some(p=>p[0]>20&&p[0]<80&&Math.abs(p[1]+1.3)<1e-6));assert.ok(result.points.some(p=>p[0]===0&&p[1]===0));assert.ok(result.points.some(p=>p[0]===100&&p[1]===0));assert.deepEqual(result.violations,[]);});
test('reverse and vertical lane positions use a shared world normal and exact endpoints',()=>{const a=r('a',[[7,0],[7,100]]),b=r('b',[[7,100],[7,0]]),bundles=findWireBundles([a,b]);const result=applyBundleLanes('b',b.points,bundles,{minRadius:8});assert.deepEqual(result.points[0],b.points[0]);assert.deepEqual(result.points.at(-1),b.points.at(-1));assert.ok(result.points.some(p=>p[1]>20&&p[1]<80&&Math.abs(p[0]-8.3)<1e-6));assert.deepEqual(result.violations,[]);});
test('short spans report bend-space violations with smooth samples and no endpoint jumps',()=>{const routes=[r('a',[[0,0],[3,0]],6),r('b',[[0,0],[3,0]],6)],bundles=findWireBundles(routes),result=applyBundleLanes('a',routes[0].points,bundles,{minRadius:30});assert.equal(result.violations[0].reason,'insufficient-bend-space');assert.deepEqual(result.points[0],[0,0]);assert.deepEqual(result.points.at(-1),[3,0]);assert.ok(result.points.length>8);});
test('curved and diagonal samples are not mistaken for coincident cardinal spans',()=>{assert.deepEqual(findWireBundles([r('a',[[0,0],[10,10],[20,10.1]]),r('b',[[0,0],[12,9],[20,10.1]])]),[]);const points=[[0,0],[10,10],[20,10.1]];assert.deepEqual(applyBundleLanes('a',points,[]).points,points);});
test('smooth lane transitions respect the requested bend radius when there is room',()=>{const routes=[r('a',[[0,0],[180,0]],8),r('b',[[0,0],[180,0]],8)],bundles=findWireBundles(routes),{points,violations}=applyBundleLanes('a',routes[0].points,bundles,{minRadius:20});assert.deepEqual(violations,[]);let smallest=Infinity;for(let i=1;i<points.length-1;i++){const [a,b,c]=points.slice(i-1,i+2),ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),ac=Math.hypot(c[0]-a[0],c[1]-a[1]),cross=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));if(cross>1e-9)smallest=Math.min(smallest,ab*bc*ac/(2*cross));}assert.ok(smallest>=20,`Sampled bend radius ${smallest} mm`);});
test('applying lanes to a specific side excludes bundles from the opposite face',()=>{const points=[[0,0],[100,0]],bundles=findWireBundles([r('same',points,2,'back'),r('other',points,2,'back')]);assert.deepEqual(applyBundleLanes('same',points,bundles,{side:'front'}).points,points);assert.ok(applyBundleLanes('same',points,bundles,{side:'back'}).points.some(p=>p[1]<0));});

const roundedL=()=>{const points=[[0,0],[80,0]];for(let i=1;i<=16;i++){const a=-Math.PI/2+i*Math.PI/32;points.push([80+20*Math.cos(a),20+20*Math.sin(a)]);}points.push([100,100]);return points;};
const pathLength=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
test('identical rounded L traces keep adjacent lanes through the shared curve',()=>{const points=roundedL(),bundles=findWireBundles([r('a',points),r('b',points)],{grid:10});assert.equal(bundles.length,1);assert.equal(bundles[0].axis,'polyline');assert.deepEqual(bundles[0].wireIds,['a','b']);const a=applyBundleLanes('a',points,bundles,{minRadius:12}),b=applyBundleLanes('b',points,bundles,{minRadius:12});for(const result of[a,b]){assert.deepEqual(result.points[0],points[0]);assert.deepEqual(result.points.at(-1),points.at(-1));assert.deepEqual(result.violations,[]);}const index=a.points.findIndex(p=>p[0]>90&&p[0]<96&&p[1]>4&&p[1]<12);assert.ok(index>=0);assert.ok(Math.hypot(a.points[index][0]-b.points[index][0],a.points[index][1]-b.points[index][1])>2.5);assert.ok(Number.isFinite(pathLength(a.points)));assert.ok(Math.abs(pathLength(a.points)-pathLength(b.points))>.1);});
test('reversed curved traces share one bundle without a second straight-span offset',()=>{const points=roundedL(),reverse=[...points].reverse(),bundles=findWireBundles([r('a',points),r('b',reverse)]);assert.equal(bundles.length,1);const result=applyBundleLanes('b',reverse,bundles,{minRadius:12});assert.deepEqual(result.points[0],reverse[0]);assert.deepEqual(result.points.at(-1),reverse.at(-1));assert.ok(result.points.some(p=>p[0]>30&&p[0]<70&&p[1]>1));assert.deepEqual(result.violations,[]);});
test('curved lane offsets report tighter than allowed original bend radii',()=>{const points=roundedL(),bundles=findWireBundles([r('a',points),r('b',points)]);assert.ok(applyBundleLanes('a',points,bundles,{minRadius:30}).violations.some(v=>v.reason==='minimum-bend-radius'));});
test('continuing wires keep reserved lane offsets when other circuits join and leave',()=>{
 const routes=[r('a',[[0,0],[100,0]],6),r('b',[[20,0],[80,0]],2),r('c',[[40,0],[120,0]],2)],bundles=findWireBundles(routes),bundle=bundles[0];
 assert.equal(bundles.length,1);assert.equal(bundle.sections.length,3);assert.equal(bundle.totalWidth,11.2);assert.equal(bundle.lanePolicy,'reserved-union');assert.deepEqual(bundle.commonWireIds,['a']);
 for(const section of bundle.sections)for(const member of section.members)assert.equal(member.offset,bundle.members.find(m=>m.wireId===member.wireId).offset);
 const a=applyBundleLanes('a',routes[0].points,bundles).points,expected=bundle.members[0].offset;
 for(const join of[40,80])assert.ok(a.some(p=>p[0]===join&&Math.abs(p[1]-expected)<1e-9),`Continuing lane offset at ${join}`);
 const b=applyBundleLanes('b',routes[1].points,bundles).points,c=applyBundleLanes('c',routes[2].points,bundles).points;
 assert.deepEqual(b[0],[20,0]);assert.deepEqual(b.at(-1),[80,0]);assert.ok(b.some(p=>p[0]===40&&Math.abs(p[1]-bundle.members[1].offset)<1e-9));
 assert.deepEqual(c[0],[40,0]);assert.deepEqual(c.at(-1),[120,0]);assert.ok(c.some(p=>p[0]===80&&Math.abs(p[1]-bundle.members[2].offset)<1e-9));assert.ok(c.some(p=>p[0]===100&&p[1]===0));
 assert.deepEqual(findWireBundles(routes),bundles);
});
test('real shared-span gaps and abutting unrelated groups remain distinct bundles',()=>{
 const gap=findWireBundles([r('a',[[0,0],[100,0]]),r('b',[[0,0],[20,0]]),r('c',[[40,0],[60,0]])]);assert.deepEqual(gap.map(b=>[b.start,b.end]),[[0,20],[40,60]]);
 const touching=findWireBundles([r('a',[[0,0],[20,0]]),r('b',[[0,0],[20,0]]),r('c',[[20,0],[40,0]]),r('d',[[20,0],[40,0]])]);assert.equal(touching.length,2);assert.deepEqual(touching.map(b=>b.wireIds),[['a','b'],['c','d']]);
});
test('a circuit joining the straight leg of a rounded bundle becomes one sectioned parent',()=>{
 const points=roundedL(),routes=[r('a',points),r('b',points),r('c',[[100,40],[100,90]])],bundles=findWireBundles(routes);assert.equal(bundles.length,1);const parent=bundles[0];assert.equal(parent.axis,'polyline');assert.deepEqual(parent.wireIds,['a','b','c']);assert.deepEqual(parent.commonWireIds,['a','b']);assert.equal(parent.sections.length,3);assert.deepEqual(parent.sections.map(s=>s.wireIds),[['a','b'],['a','b','c'],['a','b']]);assert.deepEqual(parent.sections[1].points,[[100,40],[100,90]]);
 const a=applyBundleLanes('a',points,bundles,{minRadius:10}),b=applyBundleLanes('b',points,bundles,{minRadius:10}),c=applyBundleLanes('c',routes[2].points,bundles,{minRadius:10});assert.deepEqual(c.points[0],[100,40]);assert.deepEqual(c.points.at(-1),[100,90]);assert.ok(c.points.some(p=>Math.abs(p[0]-97.4)<1e-6&&p[1]>55&&p[1]<75));assert.deepEqual(c.violations,[]);const ai=a.points.findIndex(p=>p[0]>90&&p[0]<97&&p[1]>3&&p[1]<14);assert.ok(ai>=0);assert.ok(Math.hypot(a.points[ai][0]-b.points[ai][0],a.points[ai][1]-b.points[ai][1])>2.5);
 assert.deepEqual(findWireBundles(routes),bundles);
});
test('a simple crossing does not attach to a curved parent',()=>{const points=roundedL(),bundles=findWireBundles([r('a',points),r('b',points),r('c',[[80,60],[120,60]])]);assert.equal(bundles.length,1);assert.deepEqual(bundles[0].wireIds,['a','b']);});
test('different route prefixes and suffixes share one curved bundle, including reverse traversal and a late join',()=>{
 const curve=roundedL().slice(1,-1),a=[[-20,0],...curve,[100,110]],b=[[20,0],...curve,[100,130]].reverse(),c=[[100,40],[100,90]],routes=[r('a',a),r('b',b),r('c',c)],bundles=findWireBundles(routes);assert.equal(bundles.length,1);const parent=bundles[0];assert.equal(parent.axis,'polyline');assert.deepEqual(parent.wireIds,['a','b','c']);assert.deepEqual(parent.commonWireIds,['a','b']);assert.deepEqual(parent.points[0],[20,0]);assert.deepEqual(parent.points.at(-1),[100,110]);assert.deepEqual(parent.sections.map(s=>s.wireIds),[['a','b'],['a','b','c'],['a','b']]);
 const laneA=applyBundleLanes('a',a,bundles,{minRadius:10}),laneB=applyBundleLanes('b',b,bundles,{minRadius:10}),laneC=applyBundleLanes('c',c,bundles,{minRadius:10});for(const [result,original] of[[laneA,a],[laneB,b],[laneC,c]]){assert.deepEqual(result.points[0],original[0]);assert.deepEqual(result.points.at(-1),original.at(-1));assert.deepEqual(result.violations,[]);}assert.ok(laneA.points.some(p=>p[0]>90&&p[0]<98&&p[1]>2&&p[1]<15&&Math.abs(Math.hypot(p[0]-80,p[1]-20)-22.6)<.15));assert.ok(laneC.points.some(p=>Math.abs(p[0]-97.4)<1e-6&&p[1]>55&&p[1]<75));assert.ok(pathLength(laneA.points)>0);assert.ok(pathLength(laneB.points)>0);assert.deepEqual(findWireBundles(routes),bundles);
 const crossing=findWireBundles([...routes,r('cross',[[80,60],[120,60]])]);assert.equal(crossing.length,1);assert.deepEqual(crossing[0].wireIds,['a','b','c']);
});
test('a wire follows both of its disjoint curved bundles',()=>{
 const first=roundedL(),second=roundedL().map(([x,y])=>[x+200,y+100]),whole=[...first,...second],routes=[r('through',whole),r('left',first),r('right',second)],bundles=findWireBundles(routes),lane=applyBundleLanes('through',whole,bundles,{minRadius:10});
 assert.ok(lane.points.some(p=>p[0]>90&&p[0]<98&&p[1]>2&&p[1]<15&&Math.abs(Math.hypot(p[0]-80,p[1]-20)-20)>1));
 assert.ok(lane.points.some(p=>p[0]>290&&p[0]<298&&p[1]>102&&p[1]<115&&Math.abs(Math.hypot(p[0]-280,p[1]-120)-20)>1));
});

test('a reversing circuit cannot occupy a lane on top of its own pass',()=>{
 const loop=r('loop',[[0,0],[100,0],[40,0],[40,50]]);
 assert.deepEqual(findWireBundles([loop]),[]);
 const other=r('other',[[10,0],[90,0]]);
 const [bundle]=findWireBundles([loop,other]);
 assert.deepEqual([bundle.start,bundle.end,bundle.wireIds],[10,40,['loop','other']]);
 const third=r('third',[[40,0],[90,0]]);
 const withThird=findWireBundles([loop,other,third]);
 assert.deepEqual(withThird[0].sections.map(s=>[s.start,s.end,s.wireIds]),[
  [10,40,['loop','other']],[40,90,['other','third']]
 ]);
});

test('coincident runs and reversed curved traces of the same circuit do not create extra lanes',()=>{
 const points=roundedL(),forward=r('same',points),back=r('same',[...points].reverse());
 assert.deepEqual(findWireBundles([forward,back]),[]);
 assert.deepEqual(findWireBundles([forward,back,r('peer',points)]),[]);
 const bundle=findWireBundles([forward,back,r('peer',points),r('second',points)])[0];
 assert.deepEqual(bundle.wireIds,['peer','second']);
});
