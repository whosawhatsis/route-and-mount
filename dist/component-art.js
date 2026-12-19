import {nearestEdgeDirection} from './orthogonal.js?v=56';

// Original schematic illustrations; no copied Fritzing assets or runtime photographs.
// Device geometry and functional connectors come exclusively from the footprint.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r=(x,y,w,h,fill,rx=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const circle=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const stripe=(x,y,w,fill)=>r(x,y,w,.55,fill,.2);
const label=(x,y,value,size,angle=0,color='#e3e8eb')=>
 `<text transform="rotate(${-angle} ${x} ${y})" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="${size}" fill="${color}" font-weight="700">${esc(value)}</text>`;
const art=(model,svg)=>`<g class="component-art" data-art-model="${model}" pointer-events="none" aria-hidden="true">${svg}</g>`;
function portArt(p,markup,[dx,dy]=[p.dx,p.dy]){
 const angle=p.entryZ?0:dx===1?90:dx===-1?-90:dy===1?180:0;
 return `<g data-art-port="${esc(p.id)}" transform="translate(${p.x} ${p.y}) rotate(${angle})">${markup}</g>`;
}
function jack(shielded){
 let svg=r(-6.7,0,13.4,9,shielded?'#aeb4bd':'#25292d',.8)+r(-5.7,.8,11.4,7.2,'#101418',.4)+r(-2.3,.35,4.6,2.6,'#080a0d',.15);
 for(let i=0;i<8;i++)svg+=r(-4.1+i*1.06,4.7,.4,2.5,'#bb9050',.1);
 return svg+r(4.5,1.3,1.1,1.45,'#8bbb76',.2);
}
function leverPair(width,depth,color,actuator='#ff9b34'){
 const cell=width/2;
 return [-cell,0].map((x,i)=>r(x+.13,0,cell-.26,depth,Array.isArray(color)?color[i]:color,.55)+
  r(x+cell*.17,depth*.2,cell*.66,depth*.67,actuator,.5)+
  circle(x+cell*.5,depth*.18,cell*.14,'#17171a')).join('');
}
const usb=()=>r(-4,0,8,3.2,'#939ba2',1.2)+r(-3.4,.5,6.8,2.2,'#14181c',.75);
function protectionSlot(port,mini=false){
 const channel=/^ch(\d+)$/.exec(port.id);
 if(!channel)return null;
 const index=Number(channel[1]),fuse=mini||index>=20;
 return {index,fuse,depth:fuse?11:16,center:fuse?19.5:31,innerWidth:fuse?3.6:6.8,innerLength:fuse?9:18};
}
export function distributionProtectionArt(port,angle,badge,amps,wireName,mini=false){
 const slot=protectionSlot(port,mini);
 if(!slot||!badge)return '';
 const {fuse,center,innerWidth,innerLength}=slot;
 const badgeWidth=fuse?5.4:9.8;
 return `<g class="port-fuse" pointer-events="none"><title>${esc(badge.label+' · '+wireName)}</title>
  <g transform="translate(${port.x} ${port.y-port.dy*center})">
   ${r(-innerWidth/2,-innerLength/2,innerWidth,innerLength,badge.color,.75)}
   <g transform="rotate(${-angle})">${r(-badgeWidth/2,-2.45,badgeWidth,4.9,badge.color,.75)}
   ${label(0,0,amps+'A',fuse?2.6:3.8,0,'#12171c')}</g>
  </g></g>`;
}
function pdhArt(def,angle){
 const {w,h}=def;
 const service=(x,y,width,height,color,rx)=>r(x,h-y-height,width,height,color,rx);
 let svg=r(0,0,w,h,'#202226',3)+r(2,2,w-4,h-4,'#383c40',3);
 svg+=service(165,20,w-167,h-36,'#272a2d',3)+service(167,23,w-172,46,'#43474b',3);
 for(const p of def.ports){
  const slotInfo=protectionSlot(p);
  if(slotInfo){
   const {index:n,fuse:low,depth,center,innerWidth,innerLength}=slotInfo,span=low?6.4:13.6;
   const shell=low?'#cf5b31':'#cd4c34';
   const slot=low?r(-2.75,depth+3,5.5,11,n===23?'#a34832':'#7a7b73',1):r(-5,depth+4,10,22,'#dadbd6',2);
   svg+=portArt(p,leverPair(span,depth,shell)+`<g data-protection-slot="${low?'fuse':'breaker'}">${slot}${r(-innerWidth/2,center-innerLength/2,innerWidth,innerLength,'#14171a',1)}</g>`+
    circle(0,depth+(low?16:29),.85,'#889977'));
   svg+=label(p.x,p.y-p.dy*(depth+(low?20:33)),n,low?2.5:3,angle,'#bdc2bf');
  }else if(p.kind==='can'){
   svg+=portArt(p,leverPair(6.2,7.6,p.id==='can'?'#c7ad39':'#598052'));
  }else if(p.id==='battery'){
   svg+=portArt(p,leverPair(20,19,['#303034','#d44b33'])+r(-1,1,2,18,'#303034',.3));
  }
 }
 svg+=`<g data-art-feature="voltage-display">${service(176,47,33,17,'#111619',1.6)}${label(192.5,h-55.5,'8.8.8',9,angle,'#a9ac87')}</g>`;
 svg+=label(193,h-42,'BATTERY VOLTAGE',3,angle)+label(190,h-72,'REV',6,angle)+label(77,h/2,'POWER DISTRIBUTION HUB',5,angle);
 // Service hardware has no routing targets.
 svg+=`<g data-art-feature="service-controls">${service(w-9,16,5,9,'#121619',1)}${service(w-8.4,17,3.8,7,'#8b9297',1)}${service(w-13,44,9,5,'#161819',.6)}${service(w-11,45,3,3,'#bcc4c3',.4)}${circle(w-7,h-53,1.2,'#93ad75')}</g>`;
 return art('pdh',svg);
}
function miniPowerArt(def,angle){
 const {w,h}=def;
 let svg=r(0,0,w,h,'#282b2f',2)+r(1.5,1.5,w-3,h-3,'#3c4145',1.5);
 svg+=label(w/2,10,'REV MINI POWER MODULE',4.5,angle);
 for(const p of def.ports){
  const slot=protectionSlot(p,true);
  if(!slot){
   svg+=portArt(p,leverPair(15,9,'#bd4531')+circle(0,12,1,'#8fbe80'));
   continue;
  }
  svg+=portArt(p,leverPair(9,11,'#bc4c36')+r(-2.75,14,5.5,11,'#a0a198',1)+r(-1.8,15,3.6,9,'#14171a',1)+circle(0,28,1,'#a1796c'));
  svg+=label(p.x,p.y-31,slot.index,2.9,angle);
 }
 return art('rev-mini-power-module',svg);
}
function cancoderArt(def,angle){
 const {w,h}=def,x=w/2,y=h*.56;
 const outline=def.outline.map(p=>p.join(',')).join(' ');
 let svg=`<polygon points="${outline}" fill="#aebdc5" stroke="#d8e0e4" stroke-width=".6"/>`;
 svg+=circle(x,y,h*.24,'#c6d2d7')+circle(x,y,h*.151,'#8899a2')+circle(x,y,h*.115,'#c4ced2');
 svg+=r(w*.23,h*.25,w*.54,h*.12,'#82968d',.8);
 for(const p of def.ports)svg+=portArt(p,`<circle r="1.05" fill="${p.kind==='can'?'#d4ae5b':'#9a665b'}"/>`);
 svg+=label(x,h*.84,'CANcoder',2.5,angle,'#303d43');
 return art('cancoder',svg);
}
function batteryConnectorArt(def,type,angle){
 const {w,h}=def,large=type==='battery-sb120',radius=large?3.7:2.9;
 let svg=r(0,0,w,h,'#34383b',radius)+r(2,1.7,w-4,h-3.4,'#62686c',radius*.75);
 svg+=r(0,h*.08,w*.22,h*.84,'#40464a',1.3)+r(w*.20,h*.09,w*.075,h*.82,'#787e82',.65);
 svg+=r(w*.30,h*.10,w*.025,h*.80,'#464c50',.5);
 for(const p of def.ports){
  const tone=p.polarity==='+'?'#ba4c46':'#181b1d';
  svg+=portArt(p,r(-h*.14,0,h*.28,w*.26,'#2c3134',1.2)+r(-h*.085,0,h*.17,w*.14,tone,.7),[1,0]);
  svg+=label(w*.58,p.y,p.polarity,large?6:5,angle,'#dee2e3');
 }
 svg+=label(w*.49,h*.5,large?'SB120':'SB50',large?5.8:4.8,angle);
 return art(type,svg);
}
function optifuse153Art(def,angle){
 const {w,h}=def,x=w/2,y=h/2;
 let svg=r(0,0,w,h,'#1d2022',4.5)+r(1.1,1.1,w-2.2,h-2.2,'#34383a',3.7);
 svg+=r(w*.245,0,w*.51,h,'#15181a',4)+r(w*.258,1,w*.484,h-2,'#3b3e40',3.3);
 for(const dx of [-w*.207,w*.207])for(const dy of [-h*.412,h*.412]){
  svg+=circle(x+dx,y+dy,2.6,'#1c1f21')+circle(x+dx,y+dy,1.85,'#505457')+circle(x+dx-.54,y+dy-.54,.68,'#666a6b');
 }
 for(const hole of def.holes||[]){
  svg+=circle(hole.x,hole.y,hole.d/2+1.35,'#191d20')+circle(hole.x,hole.y,hole.d/2,'#10161c');
 }
 svg+=r(x-6.5,3,13,h-6,'#16191b',5.5)+r(x-5.1,5.2,10.2,h-10.4,'#4a4e50',4.5);
 svg+=`<g data-art-feature="reset-lever" transform="translate(${x-3} ${h*.235}) rotate(-42) rotate(90 0 -2.5)">${r(-3.2,-3.8,6.4,16,'#97721d',1.8)}
 ${r(-2.7,-3.4,5.4,14.5,'#e2b941',1.5)}${r(-1.75,1,3.5,7,'#9e7925',.7)}</g>`;
 svg+=`<g data-art-feature="trip-button" transform="translate(${x} ${h*.765})">${r(-4.1,-4.15,8.2,8.3,'#17191b',3)}
 ${r(-3.3,-3.75,6.6,7.5,'#a62823',2.8)}${r(-2.6,-3.2,5.2,5.8,'#d85249',2.2)}</g>`;
 for(const p of def.ports){
  const bootX=p.id==='in'?5.2:-5.2;
  svg+=portArt(p,`<g data-art-feature="terminal-cover">${r(-7,-8.1,14,16.2,'#1d2022',2)}
   ${circle(bootX,5.8,3.4,'#181b1d')}${circle(bootX,5.8,2.65,'#313639')}</g>`+
   r(-5.1,-5.05,10.2,10.1,'#80878a',.9)+
   '<path d="M-4.1 0 -2.05 -3.55 2.05 -3.55 4.1 0 2.05 3.55 -2.05 3.55Z" fill="#cbc8be"/>'+
   circle(0,0,2.2,'#868a88')+circle(-.35,-.35,1.48,'#bfc0ba'));
  svg+=label(p.x,p.y+(p.y<h/2?10:-10),p.id==='in'?'BAT':'AUX',2.7,angle,'#d7d6c4');
 }
 svg+=label(x+w*.163,y-2.6,'120 A',3.7,angle,'#e6dfbd');
 svg+=label(x+w*.163,y+3.1,'BREAKER',2.1,angle,'#b8b29a');
 return art('optifuse-153-main-breaker',svg);
}
function mainBreakerArt(def,type,angle){
 const {w,h}=def,ctr=type==='breaker',wide=type.endsWith('253120');
 const panelW=w*(wide?.57:.48),panelH=h*.67,x=(w-panelW)/2,y=(h-panelH)/2;
 let svg=r(0,0,w,h,'#222528',3)+r(2,2,w-4,h-4,'#31363a',2);
 svg+=r(x,y,panelW,panelH,'#181b1e',2)+r(x+1,y+1,panelW-2,panelH-2,'#3c4144',1.6);
 for(const [a,b] of [[x+3,y+3],[x+panelW-3,y+3],[x+3,y+panelH-3],[x+panelW-3,y+panelH-3]])svg+=circle(a,b,1.35,'#262a2d');
 svg+=r(x+panelW*.21,y+panelH*.48,panelW*.6,panelH*.17,'#1b1d20',1);
 svg+=r(x+panelW*.66,y+panelH*.42,panelW*.16,panelH*.25,ctr?'#b83732':'#bb443d',1);
 for(const p of def.ports){
  svg+=portArt(p,circle(0,0,h*.127,'#202325')+circle(0,0,h*.095,'#afa593')+circle(0,0,h*.048,'#6b665b'));
  svg+=label(p.x,p.y+(p.y<h/2?1:-1)*h*.19,p.id==='in'?'BAT':'AUX',3,angle);
 }
 svg+=label(w/2,h*.34,'120 A',5,angle,'#dcd9b5');
 return art(type,svg);
}
function brainboxesSwitchArt(def,angle){
 const {w,h}=def,x=w*.117,y=h*.097,bw=w-2*x,bh=h-y;
 let svg=r(0,h*.326,w,h*.424,'#23282a',6)+r(x,y,bw,bh,'#24292b',3);
 svg+=r(x+2,y+2,bw-4,bh-4,'#161b1d',2);
 svg+=`<path d="M${w*.59} ${y+2} H${w-x-2} V${h-2} H${w*.50} V${h*.76} L${w*.60} ${h*.67} L${w*.60} ${h*.62} L${w*.54} ${h*.57} V${h*.49} L${w*.59} ${h*.44} Z" fill="#247943"/>`;
 for(const hole of def.holes)svg+=circle(hole.x,hole.y,hole.d/2+1,'#41484a')+circle(hole.x,hole.y,hole.d/2,'#10171e');
 for(const hole of def.holes.filter(hole=>hole.y<h/2)){
  svg+=r(hole.x-2,h*.513,4,h*.058,'#10171e',2)+circle(hole.x,h*.567,4,'#10171e');
 }
 for(const p of def.ports.filter(p=>p.kind==='ethernet')){
  svg+=portArt(p,jack(true))+label(p.x,p.y-p.dy*13,p.label,2.6,angle);
 }
 const power=def.ports.find(p=>p.id==='power');
 svg+=portArt(power,r(-10.16,0,15.24,10.7,'#479353',.8)+
  [-7.62,-2.54,2.54].map(cx=>r(cx-1.55,.8,3.1,2.8,'#223c2a',.4)+circle(cx,6.3,1.65,'#a7b0ad')).join(''));
 for(const [dx,text] of [[-7.62,'FE'],[-2.54,'−V'],[2.54,'+V']])svg+=label(power.x+dx,14.2,text,2.3,angle);
 svg+=label(w*.335,h*.40,'brainboxes',5.1,angle)+label(w*.332,h*.52,'ETHERNET',4.8,angle)+label(w*.332,h*.58,'SWITCH',4.8,angle);
 svg+=label(w*.70,h*.51,'SW-005',5.7,angle)+label(w*.70,h*.58,'5 PORT · 10/100',3.1,angle)+label(w*.75,h*.19,'5–30 V DC',2.8,angle);
 return art('brainboxes-sw-005',svg);
}
function radioArt(def,angle){
 const {w,h}=def,body=w-2.2,v2=body>118;
 let svg=r(0,0,body,h,'#25272a',3)+r(2,2,body-4,h-4,'#34383b',2)+r(0,9,12,h-18,'#171a1e',1)+r(body-12,5,12,h-10,'#171a1e',1)+stripe(4,h-3,body-8,'#535759');
 svg+=r(body*.32,0,body*.32,10,'#1c2023',1.5)+stripe(body*.34,9,body*.28,'#586167');
 const colors=['#92be72','#92be72','#92be72','#509cdb','#92be72'];
 for(const [i,color] of colors.entries()){
  const x=body*(.35+i*.057);
  svg+=r(x-1.35,0,2.7,7,'#1b2023',.5)+r(x-.75,0,1.5,6,color,.4);
 }
 svg+=label(body/2,h*.44,'VIVID HOSTING',6,angle)+label(body/2,h*.64,v2?'VH-109 V2':'VH-109',6,angle,'#abb5bb');
 for(const p of def.ports){
  const name={ds:'DS',aux1:'AUX1',aux2:'AUX2',eth:v2?'ROBOT':'RIO',power:'12V'}[p.id];
  svg+=portArt(p,p.kind==='ethernet'?jack(false):r(-5.5,0,11,7.8,'#24272b',.55)+
   r(-4.2,.7,3.6,4.6,'#d7d6ca',.4)+r(.6,.7,3.6,4.6,'#d7d6ca',.4));
  if(name)svg+=label(p.x-p.dx*18,p.y,name,4.2,angle);
 }
 return art(v2?'vh-109-v2':'vh-109',svg);
}
function limelightArt(def,type,angle){
 const {w,h}=def,ll4=type==='limelight4',ll3=type==='limelight3',ll3a=type==='limelight3a';
 let svg=r(0,0,w,h,'#141619',3)+r(1.1,1.1,w-2.2,h-2.2,'#282b2e',2.6);
 for(const x of [4.6,w-4.6])for(const y of [4.6,h-4.6])svg+=circle(x,y,2.25,'#0e1113');
 if(ll4){
  svg+=r(w*.16,1,w*.70,h*.95,'#35393e',2)+`<g data-art-feature="heatsink-fins">`;
  for(let i=0;i<12;i++){
   const x=w*(.20+i*.057),center=i>=4&&i<=7,leftWindow=i===1;
   svg+=center||leftWindow?r(x,1.1,w*.026,h*(leftWindow?.16:.14),'#111416',1)+
    r(x,h*(leftWindow?.49:.53),w*.026,h*(leftWindow?.30:.26),'#111416',1):
    r(x,1.1,w*.028,h*.78,'#111416',1);
  }
  svg+='</g>'+r(w*.25,h*.16,w*.028,h*.30,'#a3a4a0',1.1);
 }else{
  const lights=ll3?[[.19,.32],[.31,.18],[.31,.46],[.69,.18],[.69,.46],[.81,.32]]:[[.72,.29],[.72,.5]];
  for(const [x,y] of lights)svg+=circle(x*w,y*h,(ll3a?.051:.079)*h,'#14191b')+circle(x*w,y*h,h*.027,'#78817e');
  if(ll3a)svg+=circle(w*.84,h*.39,1,'#6f95bf');
 }
 const x=w*(ll4?.54:.5),y=h*(ll4||ll3?.32:.38),lens=h*(ll3a?.18:.14);
 svg+=`<g data-art-feature="lens">${circle(x,y,lens+1.3,'#131518')}${circle(x,y,lens,'#707376')}${circle(x,y,lens*.79,'#15171b')}${circle(x+lens*.22,y-lens*.29,lens*.28,ll4?'#ad8657':'#4b6071')}</g>`;
 svg+=label(w/2,h*(ll4?.87:.79),`LIMELIGHT ${def.short.replace(/^LL /,'')}`,Math.min(4.8,w/15),angle);
 for(const p of def.ports)svg+=portArt(p,p.kind==='ethernet'?jack(true):p.kind==='power'?leverPair(8,5,'#33363b','#b1aa99'):usb());
 return art(type,svg);
}
function cannectArt(def,type,angle){
 const {w,h}=def,inject=type.includes('inject');
 let svg=r(0,0,w,h,'#beb9aa',2.4)+r(1,1,w-2,h-2,'#184c69',2);
 for(const x of [3.8,w-3.8])for(const y of [4,h-4])svg+=circle(x,y,1.25,'#171a1d')+circle(x,y,.5,'#626568');
 for(const p of def.ports)svg+=portArt(p,p.connector==='RJ45'?jack(false):leverPair(7.35,7,'#5d6062'));
 svg+=label(w/2,h*.51,inject?'INJECT V2':'CANnect DIRECT V2',inject?3:3.6,angle);
 svg+=circle(w*(inject?.31:.76),h*.64,.85,'#a4d27a')+circle(w*(inject?.4:.8),h*.64,.85,'#ecc56a');
 if(inject)svg+=r(w*.33,h*.27,5,3,'#22282a',.4)+r(w*.35,h*.29,1.5,1.7,'#d6d2c4',.3);
 return art(type,svg);
}
// Family drawings describe the device type when a manufacturer-specific drawing is unavailable.
const motorOutline=def=>'M'+def.outline.map(point=>point.join(',')).join('L')+'Z';
function krakenRearArt(def,type,angle){
 const x=def.w/2,y=def.h/2,radius=Math.min(def.w*(type.endsWith('44')?44/47.4:60/63.5),def.h*.86)/2,s=radius/30;
 const outline=motorOutline(def);
 let face='';
 const vents=[[-13,-26,26],[-18,-22.7,36],[-21,-19.2,42],[-16,-15,32],[-17,-11.6,34]];
 for(const [left,top,width] of vents)face+=`<path d="M${left} ${top} h${width} l1.8 1.8 h${-width-3.6} Z" fill="#0e1011"/>`;
 for(const sx of [-21,21])face+=circle(sx,-14,3.5,'#101213')+circle(sx,-14,1.7,'#303438');
 face+='<path d="M-28.85 -8 H28.85 A30 30 0 0 1 29.15 7 H-29.15 A30 30 0 0 1 -28.85 -8Z" fill="#131719"/>';
 face+=r(-28.5,5.5,5.8,1.8,'#6bd56a',.2)+r(22.7,5.5,5.8,1.8,'#6bd56a',.2);
 face+=circle(0,16,3.05,'#111316')+circle(0,16,1.35,'#3e4245');
 face+=`<text transform="rotate(${-angle})" y="0" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="8" font-weight="800" font-style="italic" textLength="49" lengthAdjust="spacingAndGlyphs"><tspan fill="#b0d531">TALON</tspan><tspan fill="#e4e7e9"> FX</tspan></text>`;
 face+=label(0,28.1,type.endsWith('44')?'KRAKEN X44':'KRAKEN X60',3.7,angle,'#86a9bd');
 const terminals=def.ports.map(p=>{
  if(p.sharedTerminal)return portArt(p,'');
  const power=p.kind==='power';
  const pins=p.pins.map(pin=>{
   const tx=pin.x-p.x,ty=pin.y-p.y;
   const screw=circle(tx,ty,(power?3.7:2.8)*s,power?'#51524c':'#5b5c4e')+
    circle(tx,ty,(power?2.3:1.22)*s,power?'#c4c8cb':'#181b1b')+
    (power?circle(tx,ty-.55*s,1.8*s,'#3b4044'):'');
   const side=Math.sign(tx),color=power?(pin.label==='+'?'#ed645a':'#e3e8eb'):'#bfd742';
   return screw+label(tx+(power?side*3.5*s:0),ty+(power?5.5:5)*s,pin.label,(power?4.4:3.8)*s,angle,color);
  }).join('');
  return portArt(p,pins);
 }).join('');
 return art('motor-rear',`<path data-art-feature="kraken-terminal-flat" d="${outline}" fill="#24282b" stroke="#484d52" stroke-width=".6"/><g transform="translate(${x} ${y}) scale(${s})">${face}</g>`+terminals);
}
function motorRearArt(def,type,angle){
 const {w,h}=def,x=w/2,y=h/2,radius=Math.min(w,h)*.49;
 const name=def.short||def.name,integrated=/kraken|falcon|venom|talon-fx/.test(type);
 let svg='';
 for(const p of def.ports){
  const offset=Math.hypot(p.x-x,p.y-y);
  if(offset>radius){
   const toX=x+(p.x-x)*radius/offset,toY=y+(p.y-y)*radius/offset;
   svg+=`<path d="M${toX} ${toY} L${p.x} ${p.y}" stroke="${p.kind==='can'?'#86875d':'#573d3b'}" stroke-width="2.2"/>`;
  }
 }
 svg+=`<path data-art-feature="motor-outline" d="${motorOutline(def)}" fill="#202529"/>`+circle(x,y,radius*.94,'#6a7278')+circle(x,y,radius*.83,integrated?'#30353a':'#4b5359');
 for(let i=0;i<4;i++){
  const a=Math.PI*(.25+i*.5),sx=x+radius*.73*Math.cos(a),sy=y+radius*.73*Math.sin(a);
  svg+=circle(sx,sy,radius*.074,'#212529')+stripe(sx-radius*.045,sy-.25,radius*.09,'#85878a');
 }
 svg+=circle(x,y,radius*.29,'#262b2f')+circle(x,y,radius*.2,'#40474c');
 if(integrated)svg+=circle(x+radius*.49,y,radius*.046,'#8cc48f');
 for(const p of def.ports)svg+=portArt(p,circle(0,0,1.35,p.kind==='can'?'#b4a75d':'#a08273'));
 svg+=label(x,y+radius*.45,name,Math.min(radius*.21,2.4*radius/Math.max(11,name.length)),angle);
 return art('motor-rear',svg);
}
function familyArt(def,type,angle){
 const {w,h}=def,x=w/2,y=h/2,m=Math.min(w,h),name=def.short||def.name;
 const category=def.category||'';
 let body=r(0,0,w,h,'#20262b',m*.075)+r(m*.045,m*.045,w-m*.09,h-m*.09,'#39434c',m*.045);
 let captionY=h*.76,detail='';
 const screws=()=>[.12,.88].flatMap(a=>[.13,.87].map(b=>circle(w*a,h*b,m*.031,'#101419'))).join('');
 const motor=/Motors|Servo$/.test(category)||/kraken|integral-controller|linear-actuator/.test(type);
 if(motor){
  const linear=/linear|actuator/.test(type);
  body=r(w*.1,h*.14,w*.8,h*.69,'#282d32',m*.08)+r(w*.17,h*.2,w*.66,h*.56,'#555e67',m*.05);
  detail=(linear?r(w*.43,0,w*.14,h*.55,'#9da7b0',1):r(w*.43,0,w*.14,h*.29,'#aeb4b8',1));
  for(let i=0;i<5;i++)detail+=r(w*(.21+i*.118),h*.32,w*.057,h*.22,'#242b32',1);
 }else if(category==='Cooling'){
  detail=circle(x,y,m*.34,'#171d21');
  for(let i=0;i<7;i++)detail+=`<path d="M${x} ${y} q${m*.32} ${-m*.33} ${m*.29} 0 q${-m*.03} ${m*.12} ${-m*.29} 0" transform="rotate(${i*360/7} ${x} ${y})" fill="#627380"/>`;
  detail+=circle(x,y,m*.12,'#303b43')+screws();
  captionY=h*.94;
 }else if(/Connector/.test(category)||type==='exit'){
  const anderson=type.includes('sb50')||type.includes('sb120');
  body=r(w*.05,h*.12,w*.9,h*.75,anderson?'#45494c':'#3b4651',m*.095);
  detail=r(w*.14,h*.21,w*.72,h*.47,'#202529',m*.055)+r(w*.49,h*.19,w*.02,h*.53,'#68717a',.2);
  for(const i of [.34,.66])detail+=r(w*i-m*.085,h*.29,m*.17,h*.24,'#a09579',m*.03);
 }else if(category==='Circuit protection'){
  const breaker=type==='breaker'||type.includes('120a-main-breaker');
  const fuse=/blade-fuse/.test(type);
  detail=breaker?r(w*.20,h*.22,w*.60,h*.5,'#171b20',m*.07)+r(w*.39,h*.28,w*.22,h*.27,'#a62e2b',m*.05):
   r(w*.19,h*.22,w*.62,h*.40,fuse?'#8a4637':'#171c20',m*.045)+
   r(w*.29,h*.48,w*.12,h*.18,'#b1a594',.4)+r(w*.59,h*.48,w*.12,h*.18,'#b1a594',.4);
  if(breaker)for(const p of def.ports)detail+=circle(p.x,p.y,m*.095,'#b3aa8b');
 }else if(/Vision/.test(category)&&/camera/.test(type)){
  body+=circle(x,h*.43,m*.26,'#1c2227')+circle(x,h*.43,m*.20,'#7b8994')+circle(x,h*.43,m*.15,'#13171d')+circle(x+m*.035,h*.38,m*.045,'#627c8f');
 }else if(category==='Batteries'){
  detail=r(w*.07,h*.2,w*.86,h*.55,'#1c2024',m*.07)+r(w*.2,h*.32,w*.6,h*.31,'#57626a',m*.05);
 }else if(/Power distribution/.test(category)){
  for(const p of def.ports.filter(p=>p.output)){
   detail+=portArt(p,leverPair(Math.min(7,m*.20),m*.11,'#595e60')+r(-m*.035,m*.14,m*.07,m*.11,'#131719',.5));
  }
  detail+=screws();
 }else if(/Pneumatics/.test(category)&&/pressure|solenoid|compressor/.test(type)){
  detail=r(w*.2,h*.26,w*.6,h*.37,'#6a747d',m*.05)+r(w*.29,h*.28,w*.42,h*.30,'#252c32',m*.04);
  for(const f of [.28,.72])detail+=circle(w*f,h*.43,m*.10,'#9ca4aa')+circle(w*f,h*.43,m*.053,'#222831');
 }else if(/Sensors|MXP|Control|Servo power|regulation|Pneumatics|Actuators|Relays|Lighting/.test(category)){
  const board=/arduino|mxp|adapter-board|sensor-board|digit-board/.test(type);
  if(board)body+=r(w*.09,h*.1,w*.82,h*.8,'#225154',m*.045);
  detail=screws()+r(w*.29,h*.24,w*.42,h*.34,'#252a30',m*.05);
  for(let i=0;i<4;i++)detail+=r(w*(.32+i*.095),h*.19,w*.032,h*.046,'#a29c83',.25);
  detail+=circle(w*.73,h*.53,m*.028,'#96b681');
 }else{
  detail=screws()+r(w*.25,h*.25,w*.5,h*.32,'#242c33',m*.06)+circle(w*.7,h*.46,m*.03,'#99b58c');
 }
 const ports=(def.ports||[]).map(p=>{
  if(p.unresolved)return '';
  const scale=Math.min(1,m/36);
  const drawing=p.kind==='ethernet'||p.connector==='RJ45'?jack(true):
   p.connector==='USB-C'?usb():p.conductors===2||p.kind==='can'?leverPair(6,5,'#62696f','#aa9f87'):
   r(-2.25,0,4.5,4.5,'#989ea2',.45)+r(-1.45,.8,2.9,2.9,'#22282d',.25);
  return portArt(p,`<g transform="scale(${scale})">${drawing}</g>`,nearestEdgeDirection(p,def));
 }).join('');
 return art('family',body+detail+ports+label(x,captionY,name,Math.min(m*.115,w*1.45/Math.max(9,name.length)),angle));
}
export function renderFixedJumper(def){
 if(!def.fixedJumper)return '';
 const points=def.fixedJumper.map(([x,y])=>`${x*def.w},${y*def.h}`).join(' ');
 const [x,y]=def.fixedJumper[0];
 return `<g class="fixed-jumper" pointer-events="none"><title>Fixed RSL jumper · La to Lb</title>
  <polyline points="${points}" fill="none" stroke="#ed625e" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${x*def.w}" cy="${y*def.h}" r="1.2" fill="#d4ad59"/></g>`;
}
// CTRE product photographs: clear housing, black legends and visible status/LED details.
function ctreModuleArt(def,type,angle){
 const {w,h}=def,m=Math.min(w,h),x=w/2,y=h/2;
 let svg=r(0,0,w,h,'#899ca0',m*.07)+r(2,2,w-4,h-4,'#293e36',m*.04);
 if(type==='pigeon'){
  svg+=r(5,5,w-10,h-10,'#181b20',2)+label(x,h*.25,'PIGEON 2.0',m*.12,angle)+label(x,h*.72,'CTR ELECTRONICS',m*.075,angle,'#8fc73a');
  svg+=`<path d="M${x-4} ${y+4} v-8 m0 8 h9 m-9 0 l-5 5" stroke="#d9e1de" stroke-width=".7" fill="none"/>`;
  svg+=label(x+6,y+4,'X',2.8,angle)+label(x-4,y-6,'Y',2.8,angle)+label(x-10,y+10,'Z',2.8,angle);
 }else if(type==='canivore'){
  svg+=r(4,4,w-8,h-8,'#171c20',2)+label(x,h*.34,'CANivore',m*.14,angle)+label(x,h*.54,'CTR ELECTRONICS',m*.075,angle,'#8fc73a');
  for(const [i,name] of ['CAN','BT','WiFi','STAT'].entries()){const lx=w*(.23+i*.18);svg+=circle(lx,h*.73,m*.025,'#8fc73a')+label(lx,h*.82,name,m*.055,angle);}
 }else{
  svg=r(0,0,w,h,'#383e43',2)+r(2,2,w-4,h-4,'#22282c',1);
  for(let i=0;i<8;i++){const lx=w*(.18+i*.09);svg+=r(lx-1.4,h*.22,2.8,2.8,'#d8d7bc',.3)+circle(lx,h*.22+1.4,.7,'#fff4c8');}
  svg+=label(x,h*.58,'CANdle',m*.19,angle)+label(x,h*.77,'CTR ELECTRONICS',m*.085,angle,'#8fc73a');
 }
 for(const p of def.ports||[]){
  const direction=nearestEdgeDirection(p,def),draw=p.id==='usb'?usb():p.kind==='can'||p.kind==='power'?leverPair(Math.min(6,m*.18),3.5,p.kind==='can'?['#d8c54e','#528e58']:['#b94d46','#20272b'],'#aeb2a9'):r(-2,0,4,3,'#a8aeb1',.3);
  svg+=portArt(p,draw,direction);
 }
 return art(type,svg);
}
export function renderComponentArt(def,type='',angle=0){
 if(type==='can-termination-resistor')return art(type,r(0,1.7,10,.6,'#aab2b7',.2)+r(1.75,.75,6.5,2.5,'#d9c29e',.65)+[2.5,3.4,4.3,7.2].map((x,i)=>r(x,.75,.5,2.5,['#754526','#a83632','#754526','#b89a48'][i],0)).join(''));
 if(def.beacon){
  const {w,h}=def,outline=def.outline.map(p=>p.join(',')).join(' '),lens=def.outline.filter((_,i)=>i<3||i===def.outline.length-1).map(p=>p.join(',')).join(' ');
  return `<g class="component-art" pointer-events="none" aria-hidden="true"><polygon points="${outline}" fill="#262a30"/>
   <polygon points="${lens}" fill="#f6a83e"/>${r(w*.12,h*.48,w*.76,h*.035,'#414953',.4)}
   ${r(w*.34,h*.87,w*.32,h*.13,'#555c63',.5)}<circle cx="${w*.41}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>
   <circle cx="${w*.59}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>${def.fixedJumper?`<circle cx="${w/2}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>`:''}</g>`;
 }
 const key=`${type} ${def.name||''} ${def.label||''}`.toLowerCase();
 if(type==='battery-sb50'||type==='battery-sb120')return batteryConnectorArt(def,type,angle);
 if(type==='catalog-120a-main-breaker-153120')return optifuse153Art(def,angle);
 if(['breaker','catalog-120a-main-breaker-253120'].includes(type))return mainBreakerArt(def,type,angle);
 if(type==='brainboxes-sw-005')return brainboxesSwitchArt(def,angle);
 if(type==='pdh')return pdhArt(def,angle);
 if(['pigeon','canivore','ctre-candle'].includes(type))return ctreModuleArt(def,type,angle);
 if(def.motorRear==='kraken')return krakenRearArt(def,type,angle);
 if(def.motorRear==='round')return motorRearArt(def,type,angle);
 if(type==='rev-mini-power-module')return miniPowerArt(def,angle);
 if(type==='cancoder')return cancoderArt(def,angle);
 if(type==='radio'||type.includes('vh-109'))return radioArt(def,angle);
 if(type.startsWith('limelight')&&def.short)return limelightArt(def,type,angle);
 if(type.startsWith('swyft-cannect-')&&type.endsWith('-v2'))return cannectArt(def,type,angle);
 const radio=/radio/.test(key),core=/systemcore|system core/.test(key),power=/pdh|pdp|power distribution/.test(key),motor=/spark|talon/.test(key);
 if(!radio&&!core&&!power&&!motor)return def.category?familyArt(def,type,angle):'';
 const {w,h}=def,body=w,color=core?'#263647':power?'#30363d':'#31363c';
 let svg=r(0,0,body,h,color,Math.min(3,h/10));
 if(core)svg+=r(7,7,w-14,h-14,'#14202c',2)+r(w*.35,h*.28,w*.32,h*.4,'#394958',1);
 if(radio)svg+=r(2,2,w-4,h-4,'#4b5157',2);
 if(motor){
  const rev=/spark/.test(key),c=rev?'#e7b929':'#ba262c';
  svg+=r(2,2,w-4,Math.max(3,h*.13),c,.8);
  for(let i=0;i<8;i++)svg+=r(w*.16+i*w*.08,h*.28,w*.035,h*.5,'#51585e',.5);
 }
 if(power){svg+=r(w*.35,5,w*.3,h-10,'#1a2028',1);for(let i=0;i<6;i++)svg+=r(w*.42,10+i*(h-20)/6,w*.16,2,'#67727c',.5);}
 for(const p of def.ports||[]){
  const eth=p.kind==='ethernet'||p.connector==='RJ45',pw=p.kind==='power',size=eth?10:pw?6:4;
  const dx=p.dx||0,dy=p.dy||0;
  const x=Math.max(0,Math.min(body-size,p.x-(dx>0?size:dx<0?0:size/2))),y=Math.max(0,Math.min(h-size,p.y-(dy>0?size:dy<0?0:size/2)));
  svg+=`<g data-art-port="${esc(p.id)}">${r(x,y,size,size,eth?'#aab0b3':pw?'#777a78':'#12171d',.6)}${r(x+1,y+1,size-2,size-2,eth?'#111820':pw?'#3b3f42':'#55616d',.2)}</g>`;
 }
 svg+=`<text transform="rotate(${-angle} ${body/2} ${h/2+2})" x="${body/2}" y="${h/2+2}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${Math.min(5,h*.15)}" fill="#e3e8eb" font-weight="700">${esc(radio?def.short||def.name:core?'SYSTEMCORE':power?'POWER':/spark/.test(key)?'REV':'CTRE')}</text>`;
 return art('family',svg);
}
