import {circuitBreakouts} from './harness.js?v=15';
// Keep the world pose when changing the panel that owns a component.
export function attachPartToBoard(project,partId,boardId){
 const part=project.parts.find(p=>p.id===partId),before=project.boards.find(b=>b.id===part?.board),after=project.boards.find(b=>b.id===boardId);
 if(!part||!before||!after)throw Error('Choose an existing component and board.');
 if(before.id===after.id)return{releasedCircuits:0};
 part.x+=before.x-after.x;part.y+=before.y-after.y;part.board=after.id;let releasedCircuits=0;
 for(const trunk of [...(project.trunks||[])]){
  const released=trunk.wireIds.filter(id=>{const w=project.wires.find(w=>w.id===id);try{circuitBreakouts(project,w);return false;}catch{return true;}});
  if(!released.length)continue;
  const removedSlots=new Set(released.map(id=>project.wires.find(w=>w.id===id).harness.slot));
  for(const id of released){const w=project.wires.find(w=>w.id===id);delete w.harness;delete w.routing;delete w.routeFailed;delete w.routeDiagnostic;releasedCircuits++;}
  trunk.wireIds=trunk.wireIds.filter(id=>!released.includes(id));
  if(trunk.wireIds.length)for(const bankId of[trunk.fromBank,trunk.toBank]){const bank=project.parts.find(p=>p.id===bankId);bank.bank.slots=bank.bank.slots.filter(slot=>!removedSlots.has(slot.id));}
  if(!trunk.wireIds.length)project.trunks=project.trunks.filter(t=>t.id!==trunk.id);
 }
 for(const w of project.wires){if(w.from.part===part.id||w.to.part===part.id){delete w.routing;delete w.routeFailed;delete w.routeDiagnostic;}if(w.bankBreakout){const bank=project.parts.find(p=>p.id===w.bankBreakout.bank),local=project.parts.find(p=>p.id===w[w.bankBreakout.direction].part);if(bank.board!==local.board)delete w.bankBreakout;}}
 for(const stub of project.externalConnections||[])if(stub.localBank&&project.parts.find(p=>p.id===stub.localBank.part).board!==project.parts.find(p=>p.id===stub.local.part).board){delete stub.localBank;delete stub.breakout;delete stub.originalTrunk;}
 return{releasedCircuits};
}
