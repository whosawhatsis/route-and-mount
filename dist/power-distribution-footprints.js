// Vendor sources and measurement notes: references/power-distribution/audit.md.
const channels=(count,start=0)=>Array.from({length:count},(_,i)=>'ch'+(start+i));
const group=(id,label,ports,maxCurrent)=>({id,label,ports,kind:'power',maxCurrent,voltage:12,exclusive:true});
const usb=(x,y,dx,dy,verifiedPosition=false)=>({id:'usb',label:'USB-C · configuration and telemetry',kind:'signal',connector:'USB-C',x,y,dx,dy,verifiedPosition,usage:'service'});
const output=(p,maxCurrent,connector,protection)=>Object.assign(p,{role:'output',conductors:2,maxCurrent,connector,protection});
const battery=(p,connector)=>Object.assign(p,{role:'input',connector,conductors:p.id==='battery'?2:1});
const allOutputs=d=>d.ports.filter(p=>/^ch\d+$/.test(p.id));
const branchGroups=()=>[group('outputs','ATO/ATC branch outputs (0–23)',channels(24),40),group('protected-unswitched','Protected unswitched feed (10 A)',channels(24),10)];

export function auditPowerDistribution(library){
 const pdh=library.pdh;
 for(const p of allOutputs(pdh))output(p,Number(p.id.slice(2))<20?40:15,Number(p.id.slice(2))<20?'WAGO lever':'WAGO push-button',Number(p.id.slice(2))<20?'ATO':'ATM');
 for(const p of pdh.ports){
  if(p.id.startsWith('battery'))battery(p,'WAGO lever');
  if(p.kind==='can')Object.assign(p,{connector:'WAGO push-button',conductors:2});
 }
 pdh.ports.push(usb(220.4,65.5,1,0));
 pdh.geometryNote+=' USB-C service port location is estimated from the vendor service panel; existing CAD power and CAN anchors are unchanged.';

 const pdp=library['catalog-power-distribution-panel'];
 const high=[...channels(4),...channels(4,12)],medium=channels(8,4);
 for(const p of allOutputs(pdp))output(p,high.includes(p.id)?40:30,'WAGO push-in','Snap Action');
 for(const p of pdp.ports){
  if(p.id.startsWith('battery'))battery(p,'Ring terminal');
  if(p.kind==='can')Object.assign(p,{connector:'Weidmüller push-in',conductors:2});
  if(p.id.startsWith('aux-')){
   output(p,p.id==='aux-controller'?10:20,'Weidmüller push-in','ATM');
   p.sharedProtectionGroup=p.id==='aux-controller'?'controller':'pcm-vrm';
  }
 }
 pdp.connectionClasses=[
  group('high-current','40 A bank (0–3, 12–15)',high,40),
  group('medium-current','30 A bank (4–11)',medium,30),
  group('protected-unswitched','Dedicated protected feed (10 A)',channels(16),10),
  group('aux-controller','Controller auxiliary (10 A fuse)', ['aux-controller'],10),
  group('aux-pcm-vrm','PCM/VRM auxiliaries (shared 20 A fuse)', ['aux-pcm','aux-vrm'],20)
 ];
 pdp.geometryNote+=' CTRE PDP User Guide rev 1.6: channels 0–3 and 12–15 accept 40 A breakers; 4–11 accept 20/30 A breakers. PCM and VRM share one 20 A auxiliary fuse. Controller has a separate 10 A fuse.';

 const pdp2=library['catalog-power-distribution-panel-2-0'];
 for(const p of allOutputs(pdp2))output(p,40,'WAGO lever','ATO');
 for(const p of pdp2.ports.filter(p=>p.id.startsWith('battery')))battery(p,'Ring terminal');
 Object.assign(pdp2,{connectionClasses:branchGroups(),canAddressable:false,controlInterfaces:[]});

 const ampd=library['catalog-andymark-power-distribution-ampd-'];
 // STEP source metres, top view: x = 29.038671 - source Y(mm), y = 88.585425 - source X(mm).
 // Fuse sockets and lever banks occupy opposing long edges; OEM photo identifies numbers.
 const aw=239.3977374,ah=102.0954748;
 const bottomY=[-167.917,-152.917,-137.917,-122.917,-107.917,-92.917,-77.917,-62.917,-47.917,-32.917,-17.917,-2.917];
 const topY=[7.319,-7.681,-22.681,-37.681,-52.681,-67.681,-82.681,-97.681,-112.681,-127.681,-142.681,-157.681];
 const ampdChannels=[...bottomY,...topY].map((sourceY,i)=>output({id:'ch'+i,label:'Channel '+i+' (+/−)',x:29.038671-sourceY,y:i<12?ah:0,dx:0,dy:i<12?1:-1,kind:'power',verifiedPosition:false},40,'Toolless angled lever','ATO/ATC'));
 const ampdBattery=[{id:'battery',label:'Legacy battery pair',x:aw,y:52.48,dx:1,dy:0,kind:'power'},{id:'battery-positive',label:'Battery +',x:aw,y:58.35,dx:1,dy:0,kind:'power',polarity:'positive'},{id:'battery-negative',label:'Battery −',x:aw,y:46.95,dx:1,dy:0,kind:'power',polarity:'negative'}].map(p=>battery(p,'WAGO 2616 lever'));
 Object.assign(ampd,{w:aw,h:ah,outline:[[0,0],[aw,0],[aw,ah],[0,ah]],ports:[...ampdBattery,...ampdChannels],retiredPorts:[...(ampd.retiredPorts||[]),...ampd.ports.filter(p=>p.kind==='can').map(p=>({...p,unresolved:true,label:'Obsolete CAN placeholder (no physical CAN interface)'}))],connectionClasses:branchGroups(),canAddressable:false,controlInterfaces:[],verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor STEP full plan envelope · output axes from fuse socket centers and product photo',geometrySource:'https://andymark.com/products/ampd-andymark-power-distribution',cadSource:'https://documents.andymark.com/3479f70469b1e169d82426cfe262afeaa9b01b95dea996136e923ff9b2955f72/am-5754%20AMPD%20Assembly.step',geometryNote:'24 independent ATO/ATC channels, two long-edge banks and two WAGO 2616 battery terminals at one short end. No CAN or USB. Channel X coordinates derived from CAD fuse contact centers, wire entry depth estimated at outer envelope. Vendor photo confirms numbering and angled lever geometry.'});

 const hub=library['catalog-thrifty-powerhub'],hw=9.138*25.4,hh=4.611*25.4;
 const hubPorts=channels(24).map((id,i)=>output({id,label:'Channel '+i+' (+/−)',kind:'power',x:20+(hw-40)*(i%12)/11,y:i<12?hh:0,dx:0,dy:i<12?1:-1,verifiedPosition:false},40,'WAGO 2606 lever','ATO'));
 const hubBattery=hub.ports.filter(p=>p.id.startsWith('battery')).map(p=>battery({...p,x:0,y:hh/2+(p.id==='battery-positive'?-10:p.id==='battery-negative'?10:0),dx:-1,dy:0},'M6 screw terminal'));
 const can={...hub.ports.find(p=>p.id==='can'),label:'CAN telemetry · provisional location',x:hw,y:hh*.43,dx:1,dy:0,conductors:2,verifiedPosition:false};
 Object.assign(hub,{w:hw,h:hh,height:1.213*25.4,outline:[[0,0],[hw,0],[hw,hh],[0,hh]],ports:[...hubBattery,...hubPorts,can,usb(hw,hh*.65,1,0)],connectionClasses:branchGroups(),canAddressable:true,verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor nominal envelope and channel count · provisional positions',geometrySource:'https://www.thethriftybot.com/products/thrifty-powerhub',geometryNote:'Vendor specifies 24 high-current WAGO 2606 channels with ATO breakers, M6 inputs, CAN and USB-C telemetry; final photographs, CAD, CAN terminal count and connector locations have not been published. Layout is schematic and 40 A channel rating requires vendor confirmation.'});
 hub.connectionClasses[0].requiresVerification=true;
 for(const p of hubPorts)p.ratingVerified=false;

 const mpm=library['rev-mini-power-module'];
 Object.assign(mpm,{canAddressable:false,controlInterfaces:[]});
 for(const p of allOutputs(mpm)){
  p.protection='ATM';
  // Scale the current, orthographic vendor top photo to the documented 85.725 mm base.
  p.x=33.9+7.1*Number(p.id.slice(2));
 }
 mpm.geometryNote+=' The current 2024+ vendor top-view photo establishes a 7.1 mm pitch and an approximately 33.9 mm first output offset from the input end.';
 mpm.accuracy='Vendor dimensions · port centers scaled from current top-view photo';
}
