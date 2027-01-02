import {circuitBreakouts} from './harness.js?v=51';
import {protectionType} from './fuse-rules.js?v=13';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Follow individual circuits for one hop. A shared trunk stays visible without
// pulling in every other circuit that happens to use the same connector bank.
export function boardScope(project,boardId){
 const local=new Set(project.parts.filter(p=>p.board===boardId).map(p=>p.id));
 const parts=new Set(local),wires=new Set(),trunks=new Set();
 for(const w of project.wires){
  const banks=w.harness?circuitBreakouts(project,w):null;
  const related=[w.from.part,w.to.part,banks?.from.part,banks?.to.part,w.bankBreakout?.bank,
   ...w.points.filter(n=>n.bundlePoint).map(n=>n.bundlePoint)].filter(Boolean);
  if(!related.some(id=>local.has(id)))continue;
  if(banks&&!local.has(w.from.part)&&!local.has(w.to.part))continue;
  wires.add(w.id);
  if(banks)trunks.add(banks.trunk);
  for(const id of related)parts.add(id);
 }
 for(const t of project.trunks||[])if(local.has(t.fromBank)||local.has(t.toBank)){
  trunks.add(t.id);parts.add(t.fromBank);parts.add(t.toBank);
 }
 return {local,parts,wires,trunks};
}

export function assemblyRows(project,boardId,{plan,definition,fmt}){
 const parts=new Map(project.parts.map(p=>[p.id,p]));
 const boards=new Map(project.boards.map(b=>[b.id,b.name]));
 const trunks=new Map((project.trunks||[]).map(t=>[t.id,t]));
 const scope=boardScope(project,boardId);
 const describe=end=>{
  const p=parts.get(end.part),port=definition(p).ports.find(t=>t.id===end.port);
  const name=p.name+(p.canId===undefined?'':' · CAN '+p.canId);
  const label=port?.label||end.port||'Unassigned output';
  return name+' / '+label+(p.board===boardId?'':' · '+(boards.get(p.board)||'Off board'));
 };
 const rows=[];
 for(const w of project.wires){
  if(!scope.wires.has(w.id))continue;
  const route=plan(w),banks=w.harness?circuitBreakouts(project,w):null;
  const trunk=banks&&trunks.get(banks.trunk);
  const local=e=>parts.get(e.part).board===boardId;
  const from=describe(w.from),to=describe(w.to);
  const channel=[w.from,w.to].find(e=>/^ch\d+$|^aux-|^protected/.test(e.port));
  const protection=w.breakerAmps?[
   channel?parts.get(channel.part).name+' '+channel.port:'Unassigned output',
   w.breakerAmps+' A '+(channel?protectionType(parts.get(channel.part).type,channel.port):'protection')
  ].join(' · ')+(w.currentA===undefined?'':' · '+w.currentA+' A load'):'—';
  const cable=w.cable?.type||(w.kind==='ethernet'?'Ethernet':w.awg+' AWG');
  const spec=route.spec;
  const conductors=spec.twisted?'twisted pair':spec.count===2?'pair':spec.count===3?'three conductors':'single';
  const add=(section,start,end)=>{
   const runs=route.runs.filter(r=>!section||r.section===section);
   const face=[...new Set(runs.map(r=>r.side))].join(' / ')||parts.get(start.part).side||'front';
   const via=section?route.pieces?.find(p=>p.section===section)?.plan.viaLength:route.viaLength;
   const known=runs.reduce((sum,r)=>sum+r.length,via||0);
   const partial=runs.some(r=>r.blocked)||route.segments.some(s=>s.broken&&(!section||s.section===section));
   const span=!section&&(!local(start)||!local(end));
   const length=!runs.length||runs.every(r=>r.blocked)?'Unrouted':partial||span?
    'Unknown'+(known&&!span?' · '+fmt(known)+' known':''):fmt(known);
   const slot=trunk?trunk.name+' · '+banks.slot+' · '+(!(trunk.lengthMM>0)?'trunk length unknown':'trunk '+fmt(trunk.lengthMM)):'—';
   rows.push({id:w.id,section,face,from:describe(start),to:describe(end),remote:section==='from'?to:section==='to'?from:'',
    cable:w.kind.toUpperCase()+' · '+cable+' · '+conductors,protection,slot,length});
  };
  if(banks){
   if(local(w.from))add('from',w.from,banks.from);
   if(local(w.to))add('to',banks.to,w.to);
  }else if(w.bankBreakout){
   const b=w.bankBreakout,bank={part:b.bank,port:b.port};
   if(b.direction==='from')add(null,w.from,bank);
   else add(null,bank,w.to);
  }else add(null,w.from,w.to);
 }
 return rows;
}

export function assemblyTable(project,board,options){
 const rows=assemblyRows(project,board.id,options);
 const scope=boardScope(project,board.id);
 const checks=(options.issues||[]).filter(i=>scope.wires.has(i.wire)||scope.trunks.has(i.trunk)||i.ids?.some(id=>scope.local.has(id)));
 const notes=checks.length?'<h3>Review before assembly</h3><ul>'+checks.map(i=>'<li>'+esc(i.message)+
  (i.source?' <a href="'+esc(i.source)+'">'+esc(i.reference)+'</a>':'')+'</li>').join('')+'</ul>':'';
 const remote=r=>r.remote?'<br><small>Other end · '+esc(r.remote)+'</small>':'';
 const body=rows.map(r=>'<tr><td>□ '+esc(r.face)+'</td><td>'+esc(r.from)+(r.section==='to'?remote(r):'')+
  '</td><td>'+esc(r.to)+(r.section==='from'?remote(r):'')+'</td><td>'+esc(r.cable)+'</td><td>'+esc(r.protection)+
  '</td><td>'+esc(r.slot)+'</td><td>'+esc(r.length)+'</td></tr>').join('');
 return '<section class="assembly-table"><h2>'+esc(project.name)+' · '+esc(board.name)+'</h2>'+
  '<p>'+esc(options.side||'front')+' placement · '+(project.season===2026?'2026 published rules':'2027 planning using 2026 ratings')+'</p>'+
  '<p>Check each connection after installation. Lengths are routed centerlines per conductor. Allow for service loops, terminations and out-of-plane bends. Trunk lengths are listed separately.</p>'+
  '<table><thead><tr><th>Face</th><th>From</th><th>To</th><th>Wire</th><th>Protection</th><th>Trunk / slot</th><th>Local run</th></tr></thead>'+
  '<tbody>'+(body||'<tr><td colspan="7">No connections on this board.</td></tr>')+'</tbody></table>'+notes+'</section>';
}
