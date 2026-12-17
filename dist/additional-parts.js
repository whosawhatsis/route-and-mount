// Additional requested devices. Coordinates in millimeters, top-view origin top-left.
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const port=(id,label,x,y,kind,dx,dy,extra={})=>({id,label,x,y,kind,dx,dy,...extra});
const swyftSource='https://swyftrobotics.com/electrical/swyft-cannect-v2';
const swyftDocs='https://docs.swyftrobotics.com/electronics/swyft-cannect/wiring-guide/';
const swyftBase={maker:'SWYFT Robotics',category:'CAN & wiring',color:'#52b6d6',source:swyftSource,verifiedEnvelope:true,verifiedPorts:true,accuracy:'Vendor STEP assembled envelope and connector housing face centers',holes:[],height:18.89948,maxCurrent:1.5,protocol:'CANnect',geometryNote:'Mounting bores not yet emitted. CAD assembly placements applied; no local-component bounding-box guesses. RJ45 carries CAN and sensor power, NOT Ethernet networking. V2 removes loopback; point CANnect IN toward Inject. Do not power motors. Connector anchors are face/group centers, not individual contacts.'};
const cannect=(id,label,x,y,dx)=>port(id,label,x,y,'can',dx,0,{connector:'RJ45',protocol:'cannect',cable:'CAT5e',conductors:8,carries:['can','sensor-power'],notEthernet:true,maxCurrent:1.5});
// Base case bore centers from the assembled STEP, in the existing plan datum.
const cannectMounts=(w,columns)=>columns.flatMap(offset=>
 [-12.7,12.7].map(row=>({x:w/2+offset,y:16.25-row,d:5}))
);
const directPorts=[cannect('cannect-in','CANnect IN · CAN + sensor power',69.1761,16.25,1),cannect('cannect-out','CANnect OUT · CAN + sensor power',1.3239,16.25,-1)];
// Three four-terminal banks (six CAN pairs), and one two-terminal sensor power bank.
for(const [j,start,y,dy] of [[0,-16.68978,-12.83774,-1],[2,.31708,-12.83774,-1],[4,-15.40978,12.86109,1]])for(let i=0;i<2;i++)directPorts.push(port('can'+(j+i),'CAN device pair '+(j+i+1),35.25+start+3.81+7.62*i,16.25-y,'can',0,-dy,{conductors:2,connector:'lever-terminal-pair'}));
directPorts.push(port('sensor-power','12V sensor power / GND',40.67208,3.3941,'power',0,-1,{conductors:2,maxCurrent:1.5,output:true}));
export const additionalParts={
 'swyft-cannect-inject-v2':{...swyftBase,name:'SWYFT CANnect Inject V2',short:'Inject V2',sku:'SR-CANNECT-V2-INJECT',w:36.5,h:32.5,holes:cannectMounts(36.5,[0]),outline:rect(36.5,32.5),cadSource:'https://drive.google.com/file/d/1Qy_7sgdO4xzh3XXj_OioZb1KmU6hOvb3/view',ports:[cannect('cannect','CANnect · CAN + sensor power',35.2761,16,1),port('power','12V injection / GND',2.95,11.645,'power',-1,0,{conductors:2,maxCurrent:1.5}),port('can','Robot CAN H / L',2.95,19.265,'can',-1,0,{conductors:2})]},
 'swyft-cannect-direct-v2':{...swyftBase,name:'SWYFT CANnect Direct V2',short:'Direct V2',sku:'SR-CANNECT-V2-DIRECT',w:70.5,h:32.5,holes:cannectMounts(70.5,[-25.4,25.4]),outline:rect(70.5,32.5),cadSource:'https://drive.google.com/file/d/1SaK2F-gPFZ2vUENwCMtalY7RIiLazjpm/view',ports:directPorts}
};
const llURL=model=>'https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-'+model;
const ll=(name,w,h,cad,ports,extra={})=>({name:'Limelight '+name,short:'LL '+name,maker:'Limelight Vision',category:'Vision & coprocessors',color:'#87c757',w,h,outline:rect(w,h),holes:[],source:llURL(name.toLowerCase()),cadSource:'https://downloads.limelightvision.io/cad/'+cad,verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor CAD/documented envelope; connector centers provisional unless specified',geometryNote:'Mounting bores not yet emitted. Port count/type verified from vendor docs; provisional anchors must be checked against CAD before fabrication.',ports,...extra});
const llPort=(id,label,x,y,kind,dx,dy,extra={})=>port(id,label,x,y,kind,dx,dy,extra);
const ll4w=(4.86536456188739-1.71160865637557)*25.4,ll4h=(1.78160236220473+.112311023622058)*25.4;
const ll4xy=(x,z)=>[(x-1.71160865637557)*25.4,(1.78160236220473-z)*25.4];
const ll4p=(id,label,x,z,kind,dx,dy,extra={})=>{const p=ll4xy(x,z);return llPort(id,label,...p,kind,dx,dy,extra);};
additionalParts.limelight4=ll('4',ll4w,ll4h,'LIMELIGHT4CAD_STEP.stp',[
 ll4p('eth','Gigabit Ethernet · no PoE',4.137699,1.78160236220473,'ethernet',0,-1,{poe:false}),ll4p('usb','USB-C',3.8229355,-.112311023622058,'signal',0,1,{connector:'USB-C'}),ll4p('power','DC input',4.86536456188739,.3994005,'power',1,0,{conductors:2})
],{height:32.61,verifiedPorts:true,accuracy:'Vendor STEP opening centers and full envelope',geometryNote:'LL4 STEP loops1062/1063: USB-C and RJ45 openings; loop1059: right DC opening. Plan X/Z, thickness Y. No PoE support. Four mounting bores not yet emitted.',powerGuidance:{breakerAmps:[5,10],awg:[18,20],source:llURL('4')}});
additionalParts.limelight3g=ll('3G',80.3877,48.3777,'LIMELIGHT3GCAD_STEP.stp',[llPort('eth','Ethernet / passive PoE',61.64,0,'ethernet',0,-1,{poe:true}),llPort('usb','USB-C',53.63,48.1,'signal',0,1,{connector:'USB-C'}),llPort('power','DC input',80.3877,35.15,'power',1,0,{conductors:2})],{powerGuidance:{breakerAmps:[5],awg:[18,20],source:llURL('3g')}});
additionalParts.limelight3=ll('3',81.01334,49.30667,'LIMELIGHT3CAD_STEP.stp',[llPort('eth','Ethernet / passive PoE',62.09,0,'ethernet',0,-1,{poe:true}),llPort('usb','USB-C',54.08,49.30667,'signal',0,1,{connector:'USB-C'}),llPort('power','DC input',81.01334,35.6,'power',1,0,{conductors:2})],{powerGuidance:{breakerAmps:[5],awg:[18,20],source:llURL('3')}});
additionalParts.limelight3a=ll('3A',72.1054,48.1054,'LIMELIGHT3ACAD_STEP.stp',[llPort('usb','USB-C · power + data',36.05,48.1054,'signal',0,1,{connector:'USB-C',carries:['power','data'],voltageRange:[4.1,5.75]})],{height:16.8,geometryNote:'Vendor dimensions; USB-only model has no RJ45 or separate12V input. USB anchor remains provisional. CAD file includes several display-view instances; do not use raw untransformed global bounds.'});
export const additionalBundles=[{id:'swyft-cannect-v2-swerve',name:'CANnect V2 Swerve Bundle',sku:'SR-CANNECT-V2-SWERVE',source:swyftSource,parts:[{type:'swyft-cannect-inject-v2',quantity:1},{type:'swyft-cannect-direct-v2',quantity:4}],cables:[{type:'CAT5e',lengthMM:508,quantity:5}]}];
export const additionalPartSources={swyft:swyftSource,swyftDocs,limelight:'https://docs.limelightvision.io/docs/resources/downloads'};
