// Original schematic illustrations; no copied Fritzing assets or runtime photographs.
// Device geometry and functional connectors come exclusively from the footprint.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r=(x,y,w,h,fill,rx=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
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
 const radio=/vh.?109|radio/.test(key),core=/systemcore|system core/.test(key),power=/pdh|pdp|power distribution/.test(key),motor=/spark|talon/.test(key),vision=/limelight/.test(key),cannect=/cannect/.test(key);
 if(!radio&&!core&&!power&&!motor&&!vision&&!cannect)return '';
 const {w,h}=def,body=radio?w-2.2:w,color=radio?'#292d32':core?'#263647':power?'#30363d':'#31363c';
 let svg=`<g class="component-art" pointer-events="none" aria-hidden="true">${r(0,0,body,h,color,Math.min(3,h/10))}`;
 if(core)svg+=r(7,7,w-14,h-14,'#14202c',2)+r(w*.35,h*.28,w*.32,h*.4,'#394958',1);
 if(vision){svg+=r(2,2,w-4,h-4,'#68a837',2);svg+=`<circle cx="${w*.36}" cy="${h*.48}" r="${h*.27}" fill="#1c252c"/><circle cx="${w*.36}" cy="${h*.48}" r="${h*.16}" fill="#335365"/>`;}
 if(cannect){svg+=r(2,2,w-4,h-4,'#164858',1);}
 if(motor){
  const rev=/spark/.test(key),c=rev?'#e7b929':'#ba262c';
  svg+=r(2,2,w-4,Math.max(3,h*.13),c,.8);
  for(let i=0;i<8;i++)svg+=r(w*.16+i*w*.08,h*.28,w*.035,h*.5,'#51585e',.5);
 }
 if(power){svg+=r(w*.35,5,w*.3,h-10,'#1a2028',1);for(let i=0;i<6;i++)svg+=r(w*.42,10+i*(h-20)/6,w*.16,2,'#67727c',.5);}
 if(radio){
  svg+=r(1,h-4,body-2,3,'#555b62',1);
  for(let i=0;i<6;i++)svg+=r(body*.28+i*4,2,1.8,6,i===4?'#3aa0dc':'#95da79',.4);
 }
 for(const p of def.ports||[]){
  const eth=p.kind==='ethernet'||p.connector==='RJ45',pw=p.kind==='power',size=eth?10:pw?6:4;
  const dx=p.dx||0,dy=p.dy||0;
  const x=Math.max(0,Math.min(body-size,p.x-(dx>0?size:dx<0?0:size/2))),y=Math.max(0,Math.min(h-size,p.y-(dy>0?size:dy<0?0:size/2)));
  svg+=`<g data-art-port="${esc(p.id)}">${r(x,y,size,size,eth?'#aab0b3':pw?'#777a78':'#12171d',.6)}${r(x+1,y+1,size-2,size-2,eth?'#111820':pw?'#3b3f42':'#55616d',.2)}</g>`;
 }
 svg+=`<text transform="rotate(${-angle} ${body/2} ${h/2+2})" x="${body/2}" y="${h/2+2}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${Math.min(5,h*.15)}" fill="#e3e8eb" font-weight="700">${esc(vision?'LIMELIGHT':cannect?'SWYFT':core?'SYSTEMCORE':radio?'VIVID':power?'POWER':/spark/.test(key)?'REV':'CTRE')}</text></g>`;
 return svg;
}
