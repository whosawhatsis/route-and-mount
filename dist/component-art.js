// Original schematic illustrations; no copied Fritzing assets or runtime photographs.
// Device geometry and functional connectors come exclusively from the footprint.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r=(x,y,w,h,fill,rx=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const circle=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const stripe=(x,y,w,fill)=>r(x,y,w,.55,fill,.2);
const label=(x,y,value,size,angle=0,color='#e3e8eb')=>
 `<text transform="rotate(${-angle} ${x} ${y})" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="${size}" fill="${color}" font-weight="700">${esc(value)}</text>`;
const art=(model,svg)=>`<g class="component-art" data-art-model="${model}" pointer-events="none" aria-hidden="true">${svg}</g>`;
function portArt(p,markup){
 const angle=p.entryZ?0:p.dx===1?90:p.dx===-1?-90:p.dy===1?180:0;
 return `<g data-art-port="${esc(p.id)}" transform="translate(${p.x} ${p.y}) rotate(${angle})">${markup}</g>`;
}
function jack(shielded){
 let svg=r(-6.7,0,13.4,9,shielded?'#aeb4bd':'#25292d',.8)+r(-5.7,.8,11.4,7.2,'#101418',.4)+r(-2.3,.35,4.6,2.6,'#080a0d',.15);
 for(let i=0;i<8;i++)svg+=r(-4.1+i*1.06,4.7,.4,2.5,'#bb9050',.1);
 return svg+r(4.5,1.3,1.1,1.45,'#8bbb76',.2);
}
function leverPair(width,depth,color,actuator='#ff9b34'){
 const cell=width/2;
 return [-cell,0].map(x=>r(x+.13,0,cell-.26,depth,color,.55)+
  r(x+cell*.17,depth*.2,cell*.66,depth*.67,actuator,.5)+
  circle(x+cell*.5,depth*.18,cell*.14,'#17171a')).join('');
}
const usb=()=>r(-4,0,8,3.2,'#939ba2',1.2)+r(-3.4,.5,6.8,2.2,'#14181c',.75);
function pdhArt(def,angle){
 const {w,h}=def;
 let svg=r(0,0,w,h,'#202226',3)+r(2,2,w-4,h-4,'#383c40',3);
 svg+=r(165,20,w-167,h-36,'#272a2d',3)+r(167,23,w-172,46,'#43474b',3);
 for(const p of def.ports){
  const channel=/^ch(\d+)$/.exec(p.id);
  if(channel){
   const n=Number(channel[1]),low=n>=20,span=low?6.4:13.6,depth=low?11:16;
   const shell=low?'#cf5b31':'#cd4c34';
   const slot=low?r(-2.75,depth+3,5.5,11,n===23?'#a34832':'#7a7b73',1)+r(-1.8,depth+4,3.6,9,'#16181a',.8):
    r(-5,depth+4,10,22,'#dadbd6',2)+r(-3.4,depth+6,6.8,18,'#14171a',1);
   svg+=portArt(p,leverPair(span,depth,shell)+`<g data-protection-slot="${low?'fuse':'breaker'}">${slot}</g>`+
    circle(0,depth+(low?16:29),.85,'#889977'));
   svg+=label(p.x,p.y-p.dy*(depth+(low?20:33)),n,low?2.5:3,angle,'#bdc2bf');
  }else if(p.kind==='can'){
   svg+=portArt(p,leverPair(6.2,7.6,p.id==='can'?'#c7ad39':'#598052'));
  }else if(p.id==='battery'){
   svg+=portArt(p,leverPair(20,19,'#d44b33')+r(-1,1,2,18,'#303034',.3));
  }
 }
 svg+=`<g data-art-feature="voltage-display">${r(176,47,33,17,'#111619',1.6)}${label(192.5,55.5,'8.8.8',9,angle,'#a9ac87')}</g>`;
 svg+=label(193,42,'BATTERY VOLTAGE',3,angle)+label(190,72,'REV',6,angle)+label(77,h/2,'POWER DISTRIBUTION HUB',5,angle);
 // Service hardware has no routing targets.
 svg+=`<g data-art-feature="service-controls">${r(w-9,16,5,9,'#121619',1)}${r(w-8.4,17,3.8,7,'#8b9297',1)}${r(w-13,44,9,5,'#161819',.6)}${r(w-11,45,3,3,'#bcc4c3',.4)}${circle(w-7,53,1.2,'#93ad75')}</g>`;
 return art('pdh',svg);
}
function radioArt(def,angle){
 const {w,h}=def,body=w-2.2,v2=body>118;
 let svg=r(0,0,body,h,'#25272a',3)+r(2,2,body-4,h-4,'#34383b',2)+stripe(4,h-3,body-8,'#535759');
 const colors=['#92be72','#92be72','#92be72','#509cdb','#92be72'];
 for(const [i,color] of colors.entries()){
  const x=body*(.35+i*.057);
  svg+=r(x-1.35,0,2.7,7,'#1b2023',.5)+r(x-.75,0,1.5,6,color,.4);
 }
 svg+=label(body/2,h*.44,'VIVID HOSTING',6,angle)+label(body/2,h*.59,v2?'ROBOT RADIO V2':'VH-109',4,angle,'#abb5bb');
 for(const p of def.ports){
  const name={ds:'DS',aux1:'AUX1',aux2:'AUX2',eth:v2?'ROBOT':'RIO',power:'12V'}[p.id];
  svg+=portArt(p,p.kind==='ethernet'?jack(false):r(-5.5,0,11,7.8,'#24272b',.55)+
   r(-4.2,.7,3.6,4.6,'#d7d6ca',.4)+r(.6,.7,3.6,4.6,'#d7d6ca',.4));
  if(name)svg+=label(p.x-p.dx*15,p.y,name,3.5,angle);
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
export function renderFixedJumper(def){
 if(!def.fixedJumper)return '';
 const points=def.fixedJumper.map(([x,y])=>`${x*def.w},${y*def.h}`).join(' ');
 const [x,y]=def.fixedJumper[0];
 return `<g class="fixed-jumper" pointer-events="none"><title>Fixed RSL jumper · La to Lb</title>
  <polyline points="${points}" fill="none" stroke="#ed625e" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${x*def.w}" cy="${y*def.h}" r="1.2" fill="#d4ad59"/></g>`;
}
export function renderComponentArt(def,type='',angle=0){
 if(def.beacon){
  const {w,h}=def,outline=def.outline.map(p=>p.join(',')).join(' '),lens=def.outline.filter((_,i)=>i<3||i===def.outline.length-1).map(p=>p.join(',')).join(' ');
  return `<g class="component-art" pointer-events="none" aria-hidden="true"><polygon points="${outline}" fill="#262a30"/>
   <polygon points="${lens}" fill="#f6a83e"/>${r(w*.12,h*.48,w*.76,h*.035,'#414953',.4)}
   ${r(w*.34,h*.87,w*.32,h*.13,'#555c63',.5)}<circle cx="${w*.41}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>
   <circle cx="${w*.59}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>${def.fixedJumper?`<circle cx="${w/2}" cy="${h*.93}" r="${w*.035}" fill="#d4ad59"/>`:''}</g>`;
 }
 const key=`${type} ${def.name||''} ${def.label||''}`.toLowerCase();
 if(type==='pdh')return pdhArt(def,angle);
 if(type==='radio'||type.includes('vh-109'))return radioArt(def,angle);
 if(type.startsWith('limelight')&&def.short)return limelightArt(def,type,angle);
 if(type.startsWith('swyft-cannect-')&&type.endsWith('-v2'))return cannectArt(def,type,angle);
 const radio=/radio/.test(key),core=/systemcore|system core/.test(key),power=/pdh|pdp|power distribution/.test(key),motor=/spark|talon/.test(key);
 if(!radio&&!core&&!power&&!motor)return '';
 const {w,h}=def,body=w,color=core?'#263647':power?'#30363d':'#31363c';
 let svg=`<g class="component-art" pointer-events="none" aria-hidden="true">${r(0,0,body,h,color,Math.min(3,h/10))}`;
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
 svg+=`<text transform="rotate(${-angle} ${body/2} ${h/2+2})" x="${body/2}" y="${h/2+2}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${Math.min(5,h*.15)}" fill="#e3e8eb" font-weight="700">${esc(radio?def.short||def.name:core?'SYSTEMCORE':power?'POWER':/spark/.test(key)?'REV':'CTRE')}</text></g>`;
 return svg;
}
