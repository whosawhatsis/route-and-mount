// Overlay only: do not replace production Systemcore ports with the public alpha model.
const cad=n=>'https://downloads.limelightvision.io/cad/'+n;
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const inch=25.4;
const llPort=(id,label,x,z,kind,dx,dy,minX,maxZ,extra={})=>({id,label,x:(x-minX)*inch,y:(maxZ-z)*inch,kind,dx,dy,verifiedPosition:true,positionBasis:'Center of vendor STEP connector/housing opening in X/Z top projection',...extra});
const gMin=1.71160865637557,gTop=1.78160236220473;
const threeMin=1.69373582159633,threeTop=1.81102362204724;
const systemcoreNote='Public vendor STEP re-downloaded2026-12-05 is unchanged (SHA2560025ed368ef91e768c8dd254243bcfbb670f697fedd5241d48377b41118532ad). It still contains a separate Weidmuller POWER feature and alpha CAN geometry. FIRST production updates explicitly remove that power connector and change CAN to Molex SL. The alpha Bridge opening may locate a planning feed, but does not verify production connector positions or pinout.';
const coreMetadata={verifiedPorts:false,revisionMismatch:true,sourceRevision:'Public simplified STEP with alpha connector layout',targetRevision:'Production Systemcore2027',accuracy:'Vendor public envelope · production connector geometry unverified',geometryNote:systemcoreNote,provenance:systemcoreNote,verificationStatus:'blocked-vendor-cad-revision',verificationSource:'https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability'};
export const currentFootprints={
 systemcore:{...coreMetadata},
 'catalog-systemcore-2-gb':{...coreMetadata},
 limelight3g:{
  w:(4.87647873511573-gMin)*inch,h:(gTop+.123031496062996)*inch,
  outline:rect((4.87647873511573-gMin)*inch,(gTop+.123031496062996)*inch),
  bodyOutline:rect((4.86536456188739-gMin)*inch,(gTop+.112311023622058)*inch),
  ports:[llPort('eth','Ethernet / passive PoE',4.13828976,1.76555118,'ethernet',0,-1,gMin,gTop,{connector:'RJ45',poe:true}),llPort('usb','USB-C · flashing',3.8227385,-.072941,'signal',0,1,gMin,gTop,{connector:'USB-C',usage:'flashing'}),llPort('power','DC input',4.87647873511573,.3975985,'power',1,0,gMin,gTop,{conductors:2,connector:'2-terminal DC'})],
  verifiedEnvelope:true,verifiedPorts:true,revisionMismatch:false,sourceRevision:'Current vendor LL3G CAD download; housing drawing2024-03-16',
  cadSource:cad('LIMELIGHT3GCAD_STEP.stp'),accuracy:'Vendor STEP envelope and three individual housing/socket opening centers',
  geometryNote:'Plan is STEP X/Z; appX=(X-1.71160865637557)*25.4,appY=(1.78160236220473-Z)*25.4. RJ45 opening loop6431/6432; USB-C housing opening loop6758; DC wire apertures loops4919/6300. Full envelope retains DC protrusion; port anchors may sit inside the full clearance rectangle. Mounting bore overlay not added.',
  provenance:'Current vendor CAD re-downloaded2026-12-05. Connector identities checked against official LL3G drawing and USB-C flashing instructions.'
 },
 limelight3a:{
  w:2.83879527559055*inch,h:1.89391338582677*inch,outline:rect(2.83879527559055*inch,1.89391338582677*inch),
  ports:[{id:'usb',label:'USB-C · power + data',x:2.7994252*inch,y:.946956695*inch,kind:'signal',dx:1,dy:0,connector:'USB-C',carries:['power','data'],voltageRange:[4.1,5.75],verifiedPosition:true,positionBasis:'STEP main-body side USB cavity loop2414 center; inset mating opening'}],
  verifiedEnvelope:true,verifiedPorts:true,revisionMismatch:false,sourceRevision:'Current vendor LL3A CAD download; drawing2024-07-30',cadSource:cad('LIMELIGHT3ACAD_STEP.stp'),accuracy:'Vendor main-body envelope and right-side USB-C cavity center',
  geometryNote:'Use main 3D body representation #29/solid668, not the union of alternative display views #28/#30/#31. Main-body sourceX0..2.83879527559055in,sourceZ-1.89391338582677..0in; appX=X*25.4,appY=-Z*25.4. USB-C is on the right short edge, centered in height. CAD cavity face is1mm inset from the case edge. No RJ45 or separate12V connector.',
  provenance:'Current vendor CAD re-downloaded2026-12-05. Loop2414 bounds X=2.7994252,Y=.14773622...29133858,Z=-1.20384646..-.69006693 inches. Official drawing confirms right-side USB-C.'
 },
 limelight3:{
  ports:[llPort('eth','Ethernet / passive PoE',4.13828976,1.76555118,'ethernet',0,-1,threeMin,threeTop,{connector:'RJ45',poe:true}),llPort('usb','USB-C · flashing',3.82293543,-.03887795,'signal',0,1,threeMin,threeTop,{connector:'USB-C',usage:'flashing'}),llPort('power','DC input',4.87647873511573,.3975985,'power',1,0,threeMin,threeTop,{conductors:2,connector:'2-terminal DC'})],
  verifiedPorts:false,revisionMismatch:true,sourceRevision:'Current LL3 STEP versus2023 mechanical drawing/current quickstart',targetRevision:'Limelight3 model/version must be identified',cadSource:cad('LIMELIGHT3CAD_STEP.stp'),accuracy:'Three CAD-measured connectors · additional LL3 port mapping unresolved',
  unmodeledConnectors:['USB-A host','CAN bus header','I²C header'],
  geometryNote:'Current quickstart lists USB-A,CAN,I²C in addition to Ethernet/DC and USB-C flashing. The2023 mechanical drawing shows a different arrangement. CAD includes several header/USB features without identity labels; their external status and logical mapping are not established. Three measured anchors are retained; this is NOT a complete verified connector inventory. Do not interpret omitted header anchors as absence of those interfaces.',
  provenance:'Current vendor STEP re-downloaded2026-12-05. RJ45 loops14785/14786; DC wire apertures14410/14412; USB-C face15892. Current quickstart is authority for USB-C flashing; an earlier visual inference of microUSB was incorrect.'
 }
};
export const currentFootprintCheckDate='2026-12-05';
