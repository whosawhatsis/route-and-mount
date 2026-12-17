// Original normalized CAD measurements. Millimeters, top view, +Y down.
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const ports=(v2=false)=>{
 const cy=v2?26:26.99476281739, body=v2?119.2:115, full=body+2.2;
 const a=v2?6.7:7.2,b=v2?-7.7:-7.2,c=v2?-12.65:-13.4,d=v2?1.75:1,e=v2?14.65:13.8;
 return [
  {id:'ds',label:'DS · Ethernet',x:0,y:cy-a,kind:'ethernet',dx:-1,dy:0},
  {id:'aux1',label:'AUX1 · Ethernet / PoE output',x:0,y:cy-b,kind:'ethernet',dx:-1,dy:0},
  {id:'aux2',label:'AUX2 · Ethernet / PoE output',x:body,y:cy-c,kind:'ethernet',dx:1,dy:0},
  {id:'eth',label:v2?'ROBOT · Ethernet / PoE input':'RIO · Ethernet / passive PoE input',x:body,y:cy-d,kind:'ethernet',dx:1,dy:0},
  {id:'power',label:v2?'DC input (12V label)':'DC input',x:full,y:cy-e,kind:'power',dx:1,dy:0,conductors:2,pins:[{x:full,y:cy-e-1.75,label:'+',polarity:'positive'},{x:full,y:cy-e+1.75,label:'−',polarity:'negative'}]}
 ];
};
const v1={w:117.2,h:53.98952563478,height:30.1,outline:rect(117.2,53.98952563478),bodyOutline:rect(115,53.98952563478),tiePositions:[-1,1].map(sign=>50+sign*50*3.031*25.4/115),holes:[],ports:ports(),verifiedEnvelope:true,verifiedPorts:true,
 accuracy:'Vendor STEP envelope and individual connector opening centers',cadSource:'https://frc-radio.vivid-hosting.net/tech-specs/cad-files-and-drawings',source:'https://frc-radio.vivid-hosting.net/tech-specs/ports',
 geometryNote:'VH-109 Public 2024-01-02 STEP: case115mm long; DCterminal extends2.2mm. Four RJ45 ports, two at each short end. No board mounting holes specified. Full evidence and source photo links in references/component-art/evidence.json.'};
export const radioFootprints={
 radio:{...v1},
 'catalog-vh-109-radio-v1-5':{...v1,geometryNote:v1.geometryNote+' V1.5 retrofit retains the original enclosure; see vendor V1.5 upgrade instructions.'},
 'catalog-vh-109-radio-v2':{...v1,tiePositions:undefined,w:121.4,h:52,height:32.2,outline:rect(121.4,52),bodyOutline:rect(119.2,52),ports:ports(true),cadSource:'https://wcproducts.info/files/frc/cad/WCP-2212.step',source:'https://wcproducts.com/products/frc-radio-v2',geometryNote:'Distinct Robot Radio V2. WCP-2212 STEP supplied in metres; converted to millimeters. Full119.2×52mm case plus2.2mm DCterminal protrusion. Four gigabit RJ45 ports DS,AUX1,AUX2,ROBOT. Case screw features are not asserted to be board mounting holes.'}
};
const coreConnector=(id,label,x,y,conductors)=>({id,label,x:(x+2.66732283464567)*25.4,y:(1.40748031496063-y)*25.4,kind:'signal',dx:id.startsWith('i2c')?1:0,dy:id.startsWith('i2c')?0:1,entryZ:1,conductors,positionBasis:'Individual keyed socket opening center from production simplified STEP; top-facing connector, projected lead direction'});
// Replacement lists: remove old grouped io/i2c anchors before adding these.
export const portCorrections={
 systemcore:{retire:['io','i2c'],ports:[
  ...[-1.8671255,-1.5848425,-1.302559,-1.0202755,-.737992,-.4557085].map((x,i)=>coreConnector('io'+i,'Smart I/O '+i,x,-1.0826775,3)),
  coreConnector('i2c0','I²C 0',2.028543,-.744882,4),coreConnector('i2c1','I²C 1',2.310827,-.744882,4)
 ],source:'https://downloads.limelightvision.io/cad/SYSTEMCORE_SIMPLIFIED_STEP.step'}
};

// PDP 1.0 six-position auxiliary block and four-position CAN block.
// Contact axes from STEP solids #244701 / #288308. See extraction evidence.
const pdpPoint=(x,z)=>({x:(x+3.9628239260702802)*25.4,y:(z+2.380574925577804)*25.4});
const pdpPair=(id,label,a,b,kind,extra={})=>{
 const pins=[{...pdpPoint(...a),label:kind==='can'?'H':'Terminal A',...(kind==='can'?{polarity:'high'}:{})},{...pdpPoint(...b),label:kind==='can'?'L':'Terminal B',...(kind==='can'?{polarity:'low'}:{})}];
 return{id,label,x:(pins[0].x+pins[1].x)/2,y:(pins[0].y+pins[1].y)/2,kind,dx:kind==='can'?-1:1,dy:0,entryZ:1,conductors:2,pins,positionBasis:'Individual wire insertion cylinder axes from vendor STEP; top-facing terminals, projected lead direction',...extra};
};
portCorrections['catalog-power-distribution-panel']={retire:['can'],ports:[
 pdpPair('can','CAN pair 1',[-3.156410654635381,1.670386149468272],[-3.2942059302259326,1.670386149468272],'can'),
 pdpPair('can-out','CAN pair 2',[-3.432001205816484,1.670386149468272],[-3.5697964814070344,1.670386149468272],'can'),
 pdpPair('aux-vrm','VRM supply · shared 20A fuse',[3.3540693554387375,.4930000000000001],[3.3540693554387375,.2961496062992127],'power',{sharedFuse:'aux-20A',maxCurrent:20,polarityNote:'Pair terminal polarity is not resolved by CAD; verify printed device labeling.'}),
 pdpPair('aux-pcm','PCM supply · shared 20A fuse',[3.3540693554387375,.0992992125984253],[3.3540693554387375,-.09755118110236216],'power',{sharedFuse:'aux-20A',maxCurrent:20,polarityNote:'Pair terminal polarity is not resolved by CAD; verify printed device labeling.'}),
 pdpPair('aux-controller','Controller supply · 10A fuse',[3.3540693554387375,-.2944015748031496],[3.3540693554387375,-.49125196850393704],'power',{maxCurrent:10,polarityNote:'Pair terminal polarity is not resolved by CAD; verify printed device labeling.'})
],source:'https://github.com/CrossTheRoadElec/Device-CADs/blob/master/PDP_CAD/3D/PDP_rev_1.0.STEP',geometryNote:'Six auxiliary power terminals are three selectable pairs. First two pairs share one 20A fuse; third pair uses10A controller fuse. CAN bank is two selectable H/L pairs. Wire insertion positions are derived from cylindrical faces, not bank center. Auxiliary pair pin polarity remains unspecified.'};
