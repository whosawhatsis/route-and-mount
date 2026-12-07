import test from 'node:test';
import assert from 'node:assert/strict';
import {applyProjectActions,registerAgentTools} from '../dist/agent-control.js';
import {makeExample} from '../dist/examples.js';
import {library} from '../dist/library.js';

test('agent edits are atomic and output assignment waits for autoroute',()=>{
 const source=makeExample('dense',false).project;
 const blank=structuredClone(source);blank.wires=[];
 const connected=applyProjectActions(blank,library,[{op:'connect',connection:{name:'Motor feed',from:{part:'pdh',class:'high-current'},to:{part:'spark-1',port:'power'},kind:'power',awg:'12',breakerAmps:40}}]);
 assert.equal(connected.project.wires[0].from.port,undefined);
 assert.equal(blank.wires.length,0);
 assert.equal(source.wires.filter(w=>!w.from.port).length,16);
 const routed=applyProjectActions(source,library,[{op:'autoroute',clearance:2}]);
 assert.equal(routed.project.wires.filter(w=>!w.from.port).length,0);
 assert.equal(source.wires.filter(w=>!w.from.port).length,16);
 assert.ok(routed.reports.at(-1).routed.length>=20);
 assert.equal(routed.reports.at(-1).routed.length+routed.reports.at(-1).failed.length,routed.project.wires.length);
 assert.throws(()=>applyProjectActions(source,library,[{op:'move_part',id:'core',x:100},{op:'move_part',id:'missing',x:0}]),/Unknown component/);
 assert.equal(source.parts.find(p=>p.id==='core').x,25);
});
test('agent JavaScript tools work without a WebMCP browser',async()=>{
 let project=makeExample('dense',false).project,commits=0;
 const api=registerAgentTools({library,getProject:()=>project,commit:p=>{project=p;commits++;}});
 await api.ready;
 const result=await api.control.execute('wiring_get_project');
 assert.ok(result.project||result.boards);
 await assert.rejects(api.control.execute('unknown'),/Unknown agent tool/);
 assert.equal(commits,0);
 api.dispose();
});
