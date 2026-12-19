import {rawDefinition} from './custom-parts.js?v=12';
import {swapEquivalentPort} from './port-swaps.js?v=14';
import {updateTrunkCircuits} from './harness.js?v=51';
import {attachPartToBoard} from './board-placement.js?v=12';
import {moveBoardWithRoutes,rotateBoardWithRoutes} from './board-routing.js?v=24';
import {duplicateBoard,suggestExternalConnections,validateCopyAssignments} from './board-duplication.js?v=29';
import {validateCANSettings,canCapabilities,syncCANSettings} from './can-devices.js?v=16';
import {createConnectorBank,createTrunk,reorderTrunk,detachTrunk,validateHarnesses} from './harness.js?v=51';
import {validateProject,rectangle} from './geometry.js?v=56';
import {definition} from './library.js?v=73';
import {buildConnections,reassignClassOutputs,connectionClasses} from './connections.js?v=55';
import {autorouteProject} from './orthogonal.js?v=58';

const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
function finite(v,label){if(!Number.isFinite(v)||Math.abs(v)>20000)throw Error(`${label} must be a finite number within ±20,000 mm.`);return v;}
function name(v,fallback){const n=v??fallback;if(typeof n!=='string'||!n.trim()||n.length>120)throw Error('Names must contain 1–120 characters.');return n;}
function newId(p,prefix){let i=1;while([...p.boards,...p.parts,...p.wires].some(x=>x.id===`${prefix}-${i}`))i++;return`${prefix}-${i}`;}
export function applyProjectActions(input,library,actions){
 if(!Array.isArray(actions)||!actions.length||actions.length>100)throw Error('Provide 1–100 actions.');
 let project=validateProject(structuredClone(input),library);const reports=[];
 const invalidate=()=>{for(const w of project.wires){delete w.routing;delete w.routeFailed;delete w.routeDiagnostic;if(w.harness){delete w.harness.fromRouting;delete w.harness.toRouting;}}};
 const release=predicate=>{for(const t of [...(project.trunks||[])])if(predicate(t))project=detachTrunk(project,t.id).project;};
 const part=id=>{const p=project.parts.find(p=>p.id===id);if(!p)throw Error(`Unknown component: ${id}`);return p;};
 const board=id=>{const b=project.boards.find(b=>b.id===id);if(!b)throw Error(`Unknown board: ${id}`);return b;};
 for(const a of actions){
  if(!object(a)||typeof a.op!=='string')throw Error('Each action needs an op.');
  switch(a.op){
   case'add_board':{const w=finite(a.width,'width'),h=finite(a.height,'height');if(w<=0||h<=0)throw Error('Board dimensions must be positive.');project.boards.push({id:name(a.id,newId(project,'board')),name:name(a.name,'Electronics board'),shape:'rectangle',x:finite(a.x??0,'x'),y:finite(a.y??0,'y'),width:w,height:h,thickness:a.thickness??3.2,outline:rectangle(w,h),holes:[]});break;}
   case'rotate_board':rotateBoardWithRoutes(project,a.id,a.turns??1);break;
   case'update_board':{const b=board(a.id);if(a.x!==undefined||a.y!==undefined)moveBoardWithRoutes(project,b.id,finite(a.x??b.x,'x'),finite(a.y??b.y,'y'));if(a.thickness!==undefined)b.thickness=finite(a.thickness,'thickness');if(a.name!==undefined)b.name=name(a.name);if(a.width!==undefined||a.height!==undefined){if(b.shape!=='rectangle')throw Error('Resize imported outlines through project JSON to preserve shape.');b.width=finite(a.width??b.width,'width');b.height=finite(a.height??b.height,'height');if(b.width<=0||b.height<=0)throw Error('Board dimensions must be positive.');b.outline=rectangle(b.width,b.height);}break;}
   case'add_part':{if(!library[a.type])throw Error(`Unknown library type: ${a.type}`);board(a.board);project.parts.push({id:name(a.id,newId(project,'part')),name:name(a.name,library[a.type].name),type:a.type,board:a.board,x:finite(a.x??0,'x'),y:finite(a.y??0,'y'),angle:finite(a.angle??0,'angle'),side:a.side??'front',...(a.switch?{switch:structuredClone(a.switch)}:{}),...(a.w!==undefined?{w:finite(a.w,'w')}:{}),...(a.h!==undefined?{h:finite(a.h,'h')}:{})});break;}
   case'configure_switch':{const p=part(a.id);if(p.type!=='ethernet-switch')throw Error('Choose a configurable Ethernet switch.');if(a.switch!==undefined)p.switch=structuredClone(a.switch);for(const key of['w','h'])if(a[key]!==undefined)p[key]=finite(a[key],key);rawDefinition(p,library);invalidate();break;}
   case'swap_port':{const result=swapEquivalentPort(project,library,{wireId:a.wireId,end:a.end,port:a.port});project=result.project;reports.push(result.report);break;}
   case'update_trunk_circuits':{const result=updateTrunkCircuits(project,a.id,a.wireIds);project=result.project;reports.push({trunk:result.trunk.id});break;}
   case'move_part':{const p=part(a.id);if(a.board!==undefined){board(a.board);const result=attachPartToBoard(project,p.id,a.board);if(result.releasedCircuits)reports.push({attached:p.id,...result});}for(const key of['x','y','angle'])if(a[key]!==undefined)p[key]=finite(a[key],key);if(a.side!==undefined)p.side=a.side;if(a.name!==undefined)p.name=name(a.name);invalidate();break;}
   case'remove_part':{part(a.id);release(t=>[t.fromBank,t.toBank].includes(a.id)||t.wireIds.some(id=>{const w=project.wires.find(w=>w.id===id);return w.from.part===a.id||w.to.part===a.id;}));project.parts=project.parts.filter(p=>p.id!==a.id);project.externalConnections=(project.externalConnections||[]).filter(s=>s.local.part!==a.id);for(const stub of project.externalConnections)if(stub.localBank?.part===a.id){delete stub.localBank;delete stub.breakout;delete stub.originalTrunk;}for(const wire of project.wires)if(wire.bankBreakout?.bank===a.id)delete wire.bankBreakout;project.wires=project.wires.filter(w=>w.from.part!==a.id&&w.to.part!==a.id);break;}
   case'remove_wire':{release(t=>t.wireIds.includes(a.id));if(!project.wires.some(w=>w.id===a.id))throw Error(`Unknown connection: ${a.id}`);project.wires=project.wires.filter(w=>w.id!==a.id);break;}
   case'update_wire':{const w=project.wires.find(w=>w.id===a.id);if(!w)throw Error(`Unknown connection: ${a.id}`);if(w.harness&&(a.points!==undefined||a.breaks!==undefined))throw Error('Use update_breakout to edit the from or to harness section.');for(const key of['name','points','breaks','awg','od','bendRadius','slack','construction','colors','breakerAmps'])if(a[key]!==undefined)w[key]=structuredClone(a[key]);invalidate();break;}
   case'connect':{const result=buildConnections(project,library,a.connections??[a.connection],{replace:false,assign:false});project=result.project;reports.push(result.report);break;}
   case'assign_outputs':{const result=reassignClassOutputs(project,library,{wireIds:a.wireIds});project=result.project;reports.push(result.report);break;}
   case'autoroute':{{const result=reassignClassOutputs(project,library,{wireIds:a.wireIds});project=result.project;reports.push(result.report);}const result=autorouteProject(project,library,{wireIds:a.wireIds,clearance:a.clearance??5,bundle:a.bundle!==false});project=result.project;reports.push(result.report);break;}
   case'create_bank':{const r=createConnectorBank(project,a);project=r.project;reports.push({bank:r.bank.id});break;}
   case'create_trunk':{const r=createTrunk(project,a);project=r.project;reports.push({trunk:r.trunk.id});break;}
   case'reorder_trunk':{const r=reorderTrunk(project,a.id,a.wireIds);project=r.project;invalidate();reports.push({trunk:r.trunk.id});break;}
   case'detach_trunk':{const r=detachTrunk(project,a.id);project=r.project;reports.push({detached:r.trunk.id});break;}
   case'update_trunk':{const t=(project.trunks||[]).find(t=>t.id===a.id);if(!t)throw Error('Unknown trunk: '+a.id);if(a.name!==undefined)t.name=name(a.name);for(const key of ['lengthMM','slack','points','breaks','bendRadius'])if(a[key]!==undefined)t[key]=structuredClone(a[key]);validateHarnesses(project,library);break;}
   case'update_breakout':{const w=project.wires.find(w=>w.id===a.id);if(!w?.harness||!['from','to'].includes(a.section))throw Error('Choose a trunk circuit and from/to breakout section.');for(const key of ['points','breaks'])if(a[key]!==undefined)w.harness[a.section+(key==='points'?'Points':'Breaks')]=structuredClone(a[key]);delete w.harness[a.section+'Routing'];break;}
   case'set_can_id':{const p=part(a.id);if(a.canId===null)delete p.canId;else p.canId=a.canId;if(a.canBus!==undefined)throw Error('CAN bus is derived from the connected host port.');validateCANSettings(p,library);break;}
   case'preview_duplicate_board':{const r=duplicateBoard(project,library,a);reports.push({proposal:r.project,report:r.report});break;}
   case'duplicate_board':{const r=duplicateBoard(project,library,a);if(r.report.canIds.length&&!object(a.canAssignments))throw Error('Review preview_duplicate_board and supply canAssignments for every copied CAN device before applying.');for(const row of r.report.canIds){if(!Object.hasOwn(a.canAssignments,row.part))throw Error('Missing reviewed CAN ID for '+row.part);r.project.parts.find(p=>p.id===row.part).canId=a.canAssignments[row.part];row.to=a.canAssignments[row.part];}validateCopyAssignments(r.project,r.report.parts,library);project=r.project;reports.push(r.report);break;}
   case'suggest_external':{reports.push({suggestions:suggestExternalConnections(project,library,{boardId:a.boardId})});break;}
   default:throw Error(`Unknown action: ${a.op}`);
  }
  project=syncCANSettings(validateProject(project,library),library);
 }
 return{project,reports};
}

export function describeLibrary(library,query=''){
 if(typeof query!=='string'||query.length>200)throw Error('query must be a string of at most 200 characters.');
 return Object.entries(library).filter(([id,d])=>!d.legacyOnly&&`${id} ${d.name} ${d.maker} ${d.category}`.toLowerCase().includes(query.toLowerCase())).map(([id,d])=>({id,name:d.name,maker:d.maker,width:d.w,height:d.h,accuracy:d.accuracy,can:canCapabilities(d,id),source:d.source,powerGuidance:d.powerGuidance,ports:d.ports.map(t=>({id:t.id,label:t.label,kind:t.kind,x:t.x,y:t.y,connector:t.connector,protocol:t.protocol,carries:t.carries})),classes:connectionClasses(d)}));
}

export function registerAgentTools(api){
 if(!api||typeof api.getProject!=='function'||typeof api.commit!=='function')throw Error('Agent API needs project access and atomic commit.');
 const run=input=>{if(!object(input))throw Error('Expected an object.');return input;};
 const tools=[
  {name:'wiring_get_project',description:'Read this open wiring layout, its millimeter coordinates, component IDs, connections and current layout warnings.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>({project:structuredClone(api.getProject()),issues:api.getIssues?.()??[]})},
  {name:'wiring_get_library',description:'Discover component type IDs, real connector IDs/coordinates, footprint confidence, and assignable connection classes. Use this before choosing endpoints.',inputSchema:{type:'object',properties:{query:{type:'string'}},additionalProperties:false},annotations:{readOnlyHint:true},execute:input=>describeLibrary(api.library,run(input).query??'')},
  {name:'wiring_apply_actions',description:'Atomically edit the current layout. Coordinates are mm in the front datum. Actions: add_board, update_board, rotate_board (id, quarter turns), add_part, move_part, remove_part, remove_wire, update_wire, connect, assign_outputs, autoroute; create_bank (board and bank config), create_trunk (fromBank,toBank,ordered wireIds), reorder_trunk, detach_trunk, update_trunk (lengthMM null=unknown), update_breakout (id,section from/to,points/breaks), configure_switch (id,w,h,switch), swap_port (wireId,end,port; preserves corners), update_trunk_circuits (id,ordered wireIds), set_can_id (id,canId), preview_duplicate_board (boardId) followed by duplicate_board (boardId,canAssignments mapping new part IDs to reviewed IDs), suggest_external (boardId optional). Invalid actions leave the current layout unchanged. Read library ports before connecting.',inputSchema:{type:'object',properties:{actions:{type:'array',minItems:1,maxItems:100,items:{type:'object',properties:{op:{type:'string',enum:['add_board','update_board','rotate_board','add_part','move_part','remove_part','remove_wire','update_wire','connect','assign_outputs','autoroute','create_bank','create_trunk','reorder_trunk','detach_trunk','update_trunk','update_breakout','configure_switch','swap_port','update_trunk_circuits','set_can_id','preview_duplicate_board','duplicate_board','suggest_external']}},required:['op']}}},required:['actions'],additionalProperties:false},execute:input=>{const result=applyProjectActions(api.getProject(),api.library,run(input).actions);api.commit(result.project);return{reports:result.reports,project:structuredClone(api.getProject()),issues:api.getIssues?.()??[]};}},
  {name:'wiring_autoroute',description:'Route concrete connections with orthogonal, obstacle-aware bundled paths. Optionally reassign only outputs explicitly declared interchangeable. Existing pass-throughs and length breaks are preserved and reported if routing is skipped.',inputSchema:{type:'object',properties:{wireIds:{type:'array',items:{type:'string'}},reassignOutputs:{type:'boolean'},bundle:{type:'boolean'},clearance:{type:'number',minimum:0,maximum:100}},additionalProperties:false},execute:input=>{const value=run(input);if(value.clearance!==undefined&&(typeof value.clearance!=='number'||value.clearance<0||value.clearance>100))throw Error('clearance must be 0–100 mm.');const result=applyProjectActions(api.getProject(),api.library,[{...value,op:'autoroute'}]);api.commit(result.project);return{reports:result.reports,issues:api.getIssues?.()??[]};}}
 ];
 const registry=globalThis.document?.modelContext;
 const abort=new AbortController();let registered=0;
 const ready=Promise.all(tools.map(async tool=>{if(typeof registry?.registerTool!=='function')return;try{await registry.registerTool({...tool,execute:async input=>({content:[{type:'text',text:JSON.stringify(await tool.execute(input))}]})},{signal:abort.signal});registered++;}catch(error){api.onRegistrationError?.(error);}}));
 const control=Object.freeze({version:1,units:'mm',tools:tools.map(({name,description,inputSchema})=>({name,description,inputSchema})),execute:async(name,input={})=>{const t=tools.find(t=>t.name===name);if(!t)throw Error('Unknown agent tool: '+name);return t.execute(input);},ready});
 return{control,ready,get registered(){return registered;},dispose:()=>abort.abort()};
}
