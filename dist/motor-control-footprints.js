// Control capability and physical landing points audited against vendor documentation.
// CAD-measured anchors are retained; photo-derived offsets remain provisional.
const port=(id,label,x,y,kind,dx,dy,extra={})=>({id,label,x,y,kind,dx,dy,...extra});
const tails={pigtail:true,connector:'pigtail'};
const pwm=(x,y,dx,dy,extra={})=>port('pwm','PWM signal / ground',x,y,'signal',dx,dy,{role:'input',marking:'PWM',conductors:2,construction:'pair',colors:['#e4e7e9','#22282b'],...extra});
const can=(x,y,dx,dy,extra={})=>port('can','CAN H/L',x,y,'can',dx,dy,{role:'bidirectional',conductors:2,marking:'CAN',...extra});
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const round=d=>Array.from({length:64},(_,i)=>[d/2+d/2*Math.cos(i*Math.PI/32),d/2+d/2*Math.sin(i*Math.PI/32)]);
const power=(x,y,dx,dy,extra={})=>port('power','12 V input',x,y,'power',dx,dy,{role:'input',conductors:2,...extra});
const motor=(x,y,dx,dy,extra={})=>port('motor','Motor output',x,y,'power',dx,dy,{role:'output',conductors:2,...extra});
const sources={
 spark:'https://www.revrobotics.com/content/docs/REV-11-1200-QS.pdf',
 talon:'https://team358.org/files/programming/ControlSystem2009-/Talon_User_Manual_1_2.pdf',
 victor:'https://team358.org/files/programming/ControlSystem2015-2019/specs/VictorSPX-InfoSheet-20171129.pdf',
 koors:'https://andymark.com/products/koors40-brushed-dc-motor-controller',
 koorsCan:'https://andymark.com/products/koors40-brushed-dc-motor-controller?variant=47684864835756',
 max:'https://docs.revrobotics.com/brushless/spark-max/specs/control-connections',
 lite:'https://www.revrobotics.com/rev-11-3350/',
 flex:'https://docs.revrobotics.com/brushless/spark-flex/spark-flex-feature-description/control-connections',
 fxs:'https://ctre.download/files/user-manual/Talon%20FXS%20User%27s%20Guide.pdf',
 srx:'https://store.ctr-electronics.com/products/talon-srx',
 spx:'https://store.ctr-electronics.com/products/victor-spx',
 nova:'https://docs.thethriftybot.com/electrical/thrifty-nova/1.0.0/electrical-resources--wiring-the-thrifty-nova',
 venom:'https://www.playingwithfusion.com/include/getfile.php?fileid=7086',
 falcon:'https://ctre.download/files/user-manual/Falcon%20500%20v3%20User%27s%20Guide.pdf',
 kraken:'https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity'
};
function pairPins(x,y,dx,dy,pitch=2){return [-1,1].map((sign,i)=>({x:x-dy*sign*pitch/2,y:y+dx*sign*pitch/2,label:i?'L':'H',polarity:i?'low':'high'}));}
function patch(def,ports,source,interfaces,extra={}){
 const next={...def,...extra,ports,controlInterfaces:interfaces,controlSource:source,canAddressable:interfaces.includes('can')};
 next.retiredPorts=[...(def.retiredPorts||[]).filter(p=>!ports.some(q=>q.id===p.id)),...def.ports.filter(p=>!ports.some(q=>q.id===p.id)).map(p=>({...p,unresolved:true,label:'Obsolete schematic connector: '+p.label}))];
 return next;
}
function sharedPWM(ports,canPort){
 const {x,y,dx,dy,pins}=canPort;
 // Separate selectable logical landing for the alternative signal on the same physical connector.
 const shift=canPort.hitRadius?canPort.hitRadius*2+1:5;
 const other=ports.find(p=>p.id==='can-out');
 const tangent=[-dy,dx],direction=other&&((other.x-x)*tangent[0]+(other.y-y)*tangent[1])>0?-1:1;
 return [...ports,pwm(x+tangent[0]*shift*direction,y+tangent[1]*shift*direction,dx,dy,{connector:canPort.connector,pigtail:canPort.pigtail,pins,controlAlternative:true,sharedTerminal:'can',hitRadius:1.8,entryZ:canPort.entryZ,fixedExit:canPort.fixedExit,physicalControl:canPort.physicalControl||'shared CAN/PWM'})];
}
function splitCAN(ports,{connector='pigtail',spacing=4,commonPins=false,pigtail=connector==='pigtail'}={}){
 const original=ports.find(p=>p.id==='can'),{x,y,dx,dy}=original;
 const control=original.physicalControl||'shared CAN/PWM';
 const first={...original,connector,pigtail,role:'bidirectional',marking:'CAN',physicalControl:control,hitRadius:1.8,conductors:2};
 if(commonPins){first.pins=original.pins;}
 else if(!pigtail){first.x=x-dy*spacing/2;first.y=y+dx*spacing/2;first.pins=pairPins(first.x,first.y,dx,dy);}
 const second={...first,id:'can-out',label:'CAN H/L · daisy chain',marking:'CAN',x:commonPins?x-dy*spacing:pigtail?x-dy*spacing:x+dy*spacing/2,y:commonPins?y+dx*spacing:pigtail?y+dx*spacing:y-dx*spacing/2};
 if(commonPins)second.sharedTerminal='can';
 if(!commonPins&&!pigtail)second.pins=pairPins(second.x,second.y,dx,dy);
 if(!commonPins&&!pigtail){first.physicalSocket=second.physicalSocket={x,y,width:8};}
 return ports.flatMap(p=>p.id==='can'?[first,second]:p.id==='can-out'?[]:[p]);
}
export function auditMotorControllers(library){
 const set=(id,ports,source,interfaces,extra={})=>{library[id]=patch(library[id],ports,source,interfaces,extra);};
 const pwmOnly=(id,w,h,source,ports)=>set(id,ports,source,['pwm'],{w,h,outline:rect(w,h),verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor nominal body dimensions · PWM connector positions estimated from vendor drawing/photo'});
 // Original SPARK and Talon use removable servo cables and screw power/motor terminals.
 pwmOnly('catalog-spark',72.644,47.625,sources.spark,[power(6,23.8,-1,0,{connector:'ring terminal',entryZ:1}),motor(66,23.8,1,0,{connector:'ring terminal',entryZ:1}),pwm(8,40,-1,0,{connector:'servo header',conductors:3,construction:'triple',colors:['#e4e7e9','#ed625e','#18212b']}),port('limit','Limit switch inputs',61,8,'signal',1,0,{connector:'servo header'})]);
 pwmOnly('catalog-talon',69.342,48.26,sources.talon,[power(6,24,-1,0,{connector:'ring terminal',entryZ:1}),motor(63,24,1,0,{connector:'ring terminal',entryZ:1}),pwm(5,40,-1,0,{connector:'servo header',conductors:3,construction:'triple',colors:['#e4e7e9','#ed625e','#18212b']})]);
 pwmOnly('catalog-victor-sp',28.575,63.5,sources.victor,[power(10,0,0,-1,tails),motor(14.3,63.5,0,1,tails),pwm(23,0,0,-1,{...tails,conductors:3,construction:'triple',colors:['#e4e7e9','#ed625e','#18212b']})]);
 const koors=library['catalog-koors40'];
 set('catalog-koors40',[power(koors.w,koors.h*.53,1,0,tails),motor(0,koors.h*.5,-1,0,{...tails,colors:['#e4e7e9','#528e58']}),pwm(koors.w,koors.h*.18,1,0,tails)],sources.koors,['pwm'],{verifiedPorts:false,accuracy:'Vendor photo · pigtail exits estimated; envelope provisional'});
 const kc=library['catalog-koors40-can'];
 const kcPorts=[power(kc.w,kc.h*.53,1,0,tails),motor(0,kc.h*.5,-1,0,{...tails,colors:['#e4e7e9','#528e58']}),can(kc.w,kc.h*.18,1,0,{...tails,hitRadius:1.8})];
 set('catalog-koors40-can',sharedPWM(kcPorts,kcPorts[2]),sources.koorsCan,['can','pwm'],{verifiedPorts:false,partNumbers:'am-5600_CAN',accuracy:'Vendor CAN-version photograph · control pair adjacent to power leads; envelope provisional'});
 // CAD already places the REV 4-pin JST-PH socket on the correct end. Two pairs share that socket.
 for(const [id,source] of [['sparkmax',sources.max],['catalog-spark-lite',sources.lite]]){
  const def=library[id];const ports=splitCAN(def.ports,{connector:'JST-PH',spacing:4,pigtail:false});
  set(id,sharedPWM(ports,ports.find(p=>p.id==='can')),source,['can','pwm','usb'].filter(i=>i!=='usb'||id==='sparkmax'),{verifiedPorts:false,controlNote:'Two CAN pairs in one 4-pin JST-PH socket; PWM uses the same socket.'});
 }
 const flex=library.sparkflex;
 const fp=flex.ports.map(p=>p.kind==='can'?{...p,...tails,role:'bidirectional',marking:'CAN',conductors:2,hitRadius:1.5}:p);
 set('sparkflex',sharedPWM(fp,fp.find(p=>p.id==='can')),sources.flex,['can','pwm','usb']);
 const fxs=library['catalog-talon-fxs'];
 const fxsp=splitCAN(fxs.ports,{connector:'ring terminal',spacing:5,commonPins:true,pigtail:false});
 set('catalog-talon-fxs',sharedPWM(fxsp,fxsp.find(p=>p.id==='can')),sources.fxs,['can','pwm']);
 const sr=library['catalog-talon-srx'];
 const srp=splitCAN(sr.ports,{spacing:3.5});
 set('catalog-talon-srx',sharedPWM(srp,srp.find(p=>p.id==='can')),sources.srx,['can','pwm'],{verifiedPorts:false,controlNote:'CAD pigtail group center; pair separation estimated.'});
 const spxPorts=splitCAN([power(10,0,0,-1,tails),motor(14.732,63.5,0,1,tails),can(23,0,0,-1,tails)],{spacing:3.5});
 set('catalog-victor-spx',sharedPWM(spxPorts,spxPorts.find(p=>p.id==='can')),sources.spx,['can','pwm'],{w:29.464,h:63.5,outline:rect(29.464,63.5),verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor nominal envelope · pigtail positions estimated from drawing'});
 // Nova has a single four-pin socket and a loopback harness with two CAN branches.
 const nova=library['catalog-thrifty-nova'],diameter=Math.max(nova.w,nova.h);
 const np=splitCAN([power(diameter*.70,diameter*.14,0,-1,tails),motor(diameter*.36,diameter*.91,0,1,{...tails,conductors:3}),can(diameter*.60,diameter*.08,0,-1,{connector:'4-pin CAN socket',entryZ:1}),port('usb','USB-C',diameter*.36,diameter*.08,'signal',0,-1,{connector:'USB-C'}),port('encoder','6-pin hall connector',diameter*.44,diameter*.80,'signal',0,1,{connector:'JST'}),port('data','10-pin data connector',diameter*.73,diameter*.65,'signal',1,0,{connector:'10-pin header'})],{connector:'4-pin CAN socket',spacing:4,pigtail:false});
 set('catalog-thrifty-nova',np.map(p=>p.kind==='can'?{...p,pins:undefined}:p),sources.nova,['can','usb'],{w:diameter,h:diameter,outline:round(diameter),verifiedEnvelope:false,verifiedPorts:false,accuracy:'Vendor photos · estimated round envelope and connector positions'});
 // Falcon and Venom are integrated motors. Venom has one CAN pigtail; branch externally.
 for(const id of ['catalog-falcon-500','catalog-talon-fx-integral-controller-']){
  const ports=splitCAN([power(21,56,0,1,tails),can(37,56,0,1,tails),port('limit','Limit switch connector',30,8,'signal',0,-1,{connector:'JST',entryZ:1})],{spacing:4});
  set(id,sharedPWM(ports,ports.find(p=>p.id==='can')),sources.falcon,['can','pwm'],{w:60,h:60,outline:round(60),motorRear:'round',verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor 60 mm diameter · rear pigtail exits estimated from photos'});
 }
 for(const id of ['catalog-venom-motor','catalog-venom-integral-controller']){
  const d=63.5,ports=[power(23,58,0,1,tails),can(40,58,0,1,{...tails,hitRadius:2})];
  set(id,sharedPWM(ports,ports[1]),sources.venom,['can','pwm'],{w:d,h:d,outline:round(d),motorRear:'round',verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor 2.5 inch diameter · single CAN/PWM pigtail exit estimated from photos',controlNote:'One CAN pair on Venom; use an external CAN splice/drop for daisy chaining.'});
 }
 for(const id of ['catalog-kraken-x44','catalog-kraken-x60']){
  const def=library[id],ports=def.ports.map(p=>({...p,physicalControl:p.kind==='can'?'shared CAN/PWM':p.physicalControl}));
  set(id,sharedPWM(ports,ports.find(p=>p.id==='can')),sources.kraken,['can','pwm']);
 }
}
