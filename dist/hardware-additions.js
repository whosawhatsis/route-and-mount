// Vendor-specific hardware; never reuse one manufacturer's breaker geometry for another.
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const port=(id,label,x,y,kind,dx,dy,extra={})=>({id,label,x,y,kind,dx,dy,...extra});
const pair=(id,label,x,y,kind,extra={})=>port(id,label,x,y,kind,-1,0,{connector:'pigtail',pigtail:true,conductors:2,...extra});
const optSource=n=>`https://www.optifuse.com/optifuse_ecommerce_tools/datasheets/${n}.pdf`;
const optBase={maker:'Optifuse',category:'Circuit protection',color:'#e38a5a',height:32,verifiedEnvelope:true,holes:[],sourceRevision:'Optifuse manufacturer drawing RevI10/2025',supplemental:true};
const stud=(id,label,x,y,role)=>port(id,label,x,y,'power',0,-1,{connector:'1/4-28 ring lug stud',conductors:1,construction:'single',polarity:'+',role,cornerExit:true,entryZ:1,positionBasis:'Vendor mechanical drawing stud center'});
const beacon=(model,w,h,stem,source,geometrySource,connector,label)=>{
 const jumper=model==='855PB-B12ME522',terminalY=h*.93;
 const pins=jumper?[{x:w*.59,y:terminalY,label:'Lb'},{x:w*.5,y:terminalY,label:'N'}]:undefined;
 const left=(w-stem)/2,right=w-left,lensBase=h*.28,bodyBase=h*.55;
 const outline=[[w*.18,0],[w*.82,0],[w,lensBase],[w,bodyBase],[right,bodyBase],
  [right,h*.87],[w*.66,h*.87],[w*.66,h],[w*.34,h],[w*.34,h*.87],
  [left,h*.87],[left,bodyBase],[0,bodyBase],[0,lensBase]];
 return {short:'RSL · '+model,w,h,mountingNote:'The mounting stem needs a panel opening perpendicular to the stem. This footprint shows the side elevation.',color:'#eb9a38',outline,beacon:true,
  ...(jumper?{fixedJumper:[[.41,.93],[.41,.85],[.59,.85],[.59,.93]]}:{}),
  source,geometrySource,cadSource:geometrySource,verifiedEnvelope:true,verifiedPorts:false,
  accuracy:'Vendor dimensions · upright side elevation with schematic terminal exit',
  provenance:'Envelope is the upright side elevation used for wiring layout. See manufacturer drawings for mounting and exact molding details.',
  ports:[port('signal',label,w/2,jumper?terminalY:h,'signal',0,1,{role:'input',marking:'RSL',conductors:2,construction:'pair',connector,colors:['#ed625e','#18212b'],pins})],
  retiredPorts:[port('power','Legacy RSL power anchor · use RSL input',w/2,h,'power',0,1,{unresolved:true})]};
};
const sw005Jacks=[
 ['eth1',26.921,10.107,-1],['eth2',44.171,10.107,-1],
 ['eth3',33.211,107.173,1],['eth4',50.461,107.173,1],['eth5',67.711,107.173,1]
].map(([id,x,y,dy],i)=>port(id,'Ethernet '+(i+1),x,y,'ethernet',0,dy,{
 connector:'RJ45',protocol:'ethernet',role:'bidirectional',equivalenceGroup:'lan',conductors:8
}));
const sw005Holes=[6,95].flatMap(x=>[44.172,73.572].map(y=>({x,y,d:4})));
const sw005={
 name:'Brainboxes SW-005 Ethernet Switch',short:'SW-005',maker:'Brainboxes',partNumbers:'SW-005',
 category:'Networking',color:'#64ab76',w:101,h:107.29,height:26.9,
 outline:[[11.782,10.454],[68.319,10.454],[68.319,0],[83.559,0],[83.559,10.454],
  [89.218,10.454],[89.218,35],[101,35],[101,80.4],[89.218,80.4],[89.218,107.29],
  [11.782,107.29],[11.782,80.4],[0,80.4],[0,35],[11.782,35]],
 holes:sw005Holes,ports:[...sw005Jacks,port('power','5–30 V DC input · +V / −V',78.479,0,'power',0,-1,{
  role:'input',connector:'Removable screw terminal',conductors:2,construction:'pair',
  pins:[{x:81.019,y:0,label:'+V'},{x:75.939,y:0,label:'−V'}]
 })],
 connectionClasses:[{id:'lan',label:'Equivalent LAN ports',kind:'ethernet',exclusive:true,ports:sw005Jacks.map(p=>p.id)}],
 electrical:{voltageMin:5,voltageMax:30},verifiedEnvelope:true,verifiedPorts:true,supplemental:true,
 accuracy:'Vendor STEP envelope, round mounting holes and connector centers',
 source:'https://www.brainboxes.com/product/industrial-ethernet-switches/fast-ethernet/sw-005',
 cadSource:'https://www.brainboxes.com/files/pages/support/faqs/3D_Models/SW/SW-005%20Cased%20PCB%203D%20Step.zip',
 geometryNote:'Two RJ45s at the power end and three opposite; CAD and the labeled product photo agree. Functional earth is illustrated on the plug. The routing outline simplifies case fillets.'
};
export const hardwareAdditions={
 'brainboxes-sw-005':sw005,
 'catalog-robot-signal-light-855pb-b12me522':beacon('855PB-B12ME522',45,72,22,
  'https://www.rockwellautomation.com/en-us/products/details.855PB-B12ME522.html',
  'https://literature.rockwellautomation.com/idc/groups/literature/documents/td/855-td001_-en-p.pdf#page=98',
  'Screw terminal','RSL input · La/Lb (jumpered) and N'),
 'catalog-robot-signal-light-am-3583':beacon('am-3583',57,82,27.7,
  'https://andymark.com/products/robot-signal-light',
  'https://s3.amazonaws.com/docusync-files/f80675b8fd3f67805b70baa97b963cbc7cfbea3c112879e4332bdc96640c6094/am-3583%20Robot%20Signal%20Light.PDF',
  'Spade terminals','RSL input · two spade terminals'),
 pigeon:{name:'Pigeon 2.0 IMU',short:'Pigeon2',maker:'CTR Electronics',category:'Sensors',color:'#e38a5a',w:44.958,h:44.958,height:12.954,outline:rect(44.958,44.958),
 holes:[[.315,1.455],[1.455,.315]].map(([x,y])=>({x:x*25.4,y:y*25.4,d:.1285*25.4})),
 mountingNote:'The pattern is from the CTRE drawing with the wire-exit edge on the left.',ports:[pair('power','Power input · red / black',0,12,'power',{awg:'22',role:'input'}),pair('can','CAN pair1',0,22,'can',{awg:'22'}),pair('can-out','CAN pair2',0,32,'can',{awg:'22'})],source:'https://store.ctr-electronics.com/products/pigeon-2',cadSource:'https://github.com/CrossTheRoadElec/Device-CADs/blob/master/PIGEON_2_CAD/Pigeon%202.STEP',verifiedEnvelope:true,verifiedPorts:false,canAddressable:true,accuracy:'Vendor manual body dimensions · pigtail anchors provisional',geometryNote:'Pigeon2manual section1.4 specifies1.77×1.77×.51in assembled outside dimensions. Individual STEP case parts are not assembled in a common plane; their raw bounds are not used as the assembled envelope. One power pair and two CAN pairs verified in vendor product/manual. Three cable anchor positions are schematic, not measured exit locations; lead endpoints are movable. Mounting bores are from section 8 of the user guide. Other STEP bodies are assembly references, not extra device envelope.',electrical:{voltageMin:6,voltageMax:28},supplemental:true},
 'ctre-candle':{name:'CANdle',short:'CANdle',maker:'CTR Electronics',category:'Lighting & regulators',color:'#d7a350',w:68.58,h:25.4,height:8.636,heightVerified:false,outline:rect(68.58,25.4),
 holes:[.10,2.60].map(x=>({x:x*25.4,y:12.7,d:5.08,kind:'notch'})),
 mountingNote:'These screw centers are in open end notches. CTRE shows spacer mounting with room for leads underneath.',ports:[pair('power','VIN input · red / black',0,5,'power',{awg:'18',role:'input'}),pair('can','CAN pair1 · yellow / green',0,12,'can',{awg:'22'}),pair('can-out','CAN pair2 · yellow / green',0,20,'can',{awg:'22'}),port('5vout','5V OUT',68.58,4,'power',1,0,{conductors:1,construction:'single',connector:'pigtail',awg:'18',polarity:'+',role:'output',voltage:5}),port('vout','V+ OUT · switched supply output',68.58,10,'power',1,0,{conductors:1,construction:'single',connector:'pigtail',awg:'18',polarity:'+',role:'output'}),port('dout','D OUT · LED data',68.58,16,'signal',1,0,{conductors:1,construction:'single',connector:'pigtail',awg:'18',role:'output'}),port('gndout','V− OUT · output return',68.58,22,'power',1,0,{conductors:1,construction:'single',connector:'pigtail',awg:'18',polarity:'−',role:'return'})],source:'https://store.ctr-electronics.com/products/candle',cadSource:'https://github.com/CrossTheRoadElec/Device-CADs/blob/master/CANDLE_CAD/CANdle.STEP',verifiedEnvelope:true,verifiedPorts:false,canAddressable:true,accuracy:'Vendor heatsink/body envelope · cable anchors provisional',geometryNote:'VendorSTEP heatsink Mirror2 spans X=±1.35in,Z=±.5in,Y=0...125in; cover spans X=±1.07in,Z=±.5in,Y=-.010...330in. Plan X/Z. Excludes long cable-reference solids. One input power pair,two CAN pairs,and four output wires verified in manual. Schematic exits are not CAD-measured. LED load return must use V−OUT, not VIN−. Output wires are separate single contacts; no invented duplicate return wire.',electrical:{voltageMin:6,voltageMax:28},supplemental:true},
 'catalog-120a-main-breaker-153120':{...optBase,name:'120A Main Breaker 153120',short:'Optifuse153120',partNumbers:'153120',w:74,h:48.5,outline:rect(74,48.5),holes:[{x:8.5,y:35.25,d:7},{x:65.5,y:13.25,d:7}],ports:[stud('in','BAT · battery / line',8.5,13.25,'input'),stud('out','AUX · distribution / load',65.5,35.25,'output')],source:optSource(153),cadSource:optSource(153),verifiedPorts:true,accuracy:'Vendor drawing envelope, mounting bores and BAT/AUX stud centers',geometryNote:'Optifuse153surface mount ONLY. Drawing74×48.5mm; studX spacing57mm, studY spacing26.5mm. BAT at upperleft, AUX at lowerright as drawn. Mounting holes occupy opposite corners. Ring lugs enter along Z and allow a routing lead toward either adjacent edge.'},
 'catalog-120a-main-breaker-253120':{...optBase,name:'120A Main Breaker 253120',short:'Optifuse253120',partNumbers:'253120',w:86,h:48.5,outline:rect(86,48.5),holes:[{x:14.5,y:37.5,d:7},{x:71.5,y:11,d:7}],ports:[stud('in','Terminal A · verify BAT/LINE marking',10.83,11,'unverified'),stud('out','Terminal B · verify AUX/LOAD marking',75.17,37.5,'unverified')],source:optSource(253),cadSource:optSource(253),verifiedPorts:false,accuracy:'Vendor dimensions and terminal centers · line/load identity unverified',geometryNote:'Optifuse253surface mount ONLY. Drawing86×48.5mm; studcenter separation64.34mm, mountcenter separation57mm; opposing centers separated26.5mm vertically. Manufacturer sheet does not label BAT/AUX in this view, so terminal roles are deliberately unverified. Do not infer terminal polarity from153model.'},
 breaker:{name:'120A Main Breaker · CB185-120',maker:'Eaton Bussmann',partNumbers:'CB185-120',source:'https://www.eaton.com/us/en-us/skuPage.CB185-120.html',verifiedEnvelope:false,verifiedPorts:false,accuracy:'CB185-120 mechanical orientation and terminal positions unverified',geometryNote:'Eaton product page publishes1.9in length/depth,2.9in height,and1.68in width. Those catalog axes do not establish a board top-view footprint or BAT/AUX positions. Existing schematic geometry must remain provisional until a model-specific mechanical drawing is verified. Optifuse153/253 geometry is supplied separately and must not be silently substituted.'}
};
// AndyMark's archived am-0282 page explicitly identifies this CAD as CB185-120.
// Preserve legacy in/out IDs, but do not assert terminal role mapping without a
// top-view orientation match to the partly obscured BAT/AUX product photo.
Object.assign(hardwareAdditions.breaker,{
 w:2*1.450842744488058*25.4,h:1.9*25.4,height:(1.469410701737135+.19)*25.4,
 outline:rect(2*1.450842744488058*25.4,1.9*25.4),holes:[],
 ports:[port('in','Terminal A · verify BAT/LINE marking',(1.125+1.450842744488058)*25.4,(.95-.55)*25.4,'power',1,0,{connector:'1/4-28 ring lug stud',conductors:1,construction:'single',polarity:'+',role:'unverified',cornerExit:true,entryZ:1,verifiedPosition:true}),port('out','Terminal B · verify AUX/LOAD marking',(-1.125+1.450842744488058)*25.4,(.95+.55)*25.4,'power',-1,0,{connector:'1/4-28 ring lug stud',conductors:1,construction:'single',polarity:'+',role:'unverified',cornerExit:true,entryZ:1,verifiedPosition:true})],
 source:'https://andymark.com/products/120-amp-breaker',
 cadSource:'https://documents.andymark.com/04a04028b1caeee883fe617c27f6e6646067fbb889c7d48ce72324a0f53653a7/am-0282%20120a%20Circuit%20Breaker.STEP',
 verifiedEnvelope:true,verifiedPorts:false,accuracy:'CB185-120 vendor CAD envelope and stud axes · BAT/AUX orientation unverified',
 geometryNote:'CB185-120/am-0282 only. AndyMark archived product page identifies exact manufacturer model and links this CAD. STEP sourceplanX/Z, thicknessY;appX=(X+1.450842744488058)*25.4,appY=(.95-Z)*25.4. Full CAD clearance73.7028×48.26mm; overallYclearance42.1490mm includes modeled reset hardware. Stud axes at(X,Z)=(1.125,.55) and(-1.125,-.55)in. Datasheet surface-mount drawing confirms roughly2.89×1.90in plan. Product photo shows AUX marking by one stud, but its mapping into CAD orientation is not conclusively established; in/out IDs are retained as legacy identifiers, not verified physical roles. No Optifuse geometry used.'
});
