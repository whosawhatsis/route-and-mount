import test from 'node:test';import assert from 'node:assert/strict';
class Element{
 constructor(id=''){this.id=id;this.children=[];this.hidden=id==='#canvas-menu';this.dataset={};this.value='';this.innerHTML='';this.textContent='';this.checked=true;this.style={};this.listeners={};this.classList={toggle(){},add(){},remove(){},contains(){return false;}};}
 append(child){this.children.push(child);}replaceChildren(){this.children=[];}get firstElementChild(){return this.children[0];}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}querySelector(){return new Element();}querySelectorAll(){return [];}setAttribute(name,value){(this.attributes??={})[name]=value;}getAttribute(name){return this.attributes?.[name]??null;}getBoundingClientRect(){return{width:900,height:650};}getScreenCTM(){return{inverse(){return{};}};}focus(){}setPointerCapture(){}hasAttribute(){return false;}showModal(){this.open=true;}close(){this.open=false;for(const fn of this.listeners.close||[])fn({target:this});}closest(selector){if(selector==='[data-resize-board]'&&this.dataset.resizeBoard)return this;if(selector==='[data-wire]'&&this.dataset.wire)return this;if(selector==='[data-trunk]'&&this.dataset.trunk)return this;if(selector==='[data-trunk-label]'&&this.dataset.trunkLabel)return this;if(selector==='[data-can-id]'&&this.dataset.canId)return this;if(selector==='[data-port]'&&this.dataset.port)return this;if(selector==='[data-part]'&&this.dataset.part)return this;if(selector==='[data-shared-corner]'&&this.dataset.sharedCorner)return this;if(selector==='[data-bundle]'&&this.dataset.bundle)return this;if(selector==='[data-bank-grip]'&&this.dataset.bankGrip)return this;if(selector==='[data-bend-warning]'&&this.dataset.bendWarning)return this;if(selector==='[data-trunk-handle]'&&this.dataset.trunkHandle!==undefined)return this;if(selector==='[data-trunk-midpoint]'&&this.dataset.trunkMidpoint!==undefined)return this;if(selector==='[data-handle]'&&this.dataset.handle!==undefined)return this;if(selector==='[data-midpoint]'&&this.dataset.midpoint!==undefined)return this;if(selector==='button'&&this.button)return this;return null;}
}
test('app renders, highlights valid terminations, picks up occupied ports and selects fuse gauges',async()=>{
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
 const panelButtons=['library','inspector'].map(name=>{
  const button=get('#'+name+'-resize');button.dataset.togglePanel=name;
  button.textContent=name;
  button.setAttribute('aria-controls',name+'-sidebar');
  return button;
 });
 globalThis.document={getElementById:()=>null,createElement:()=>new Element(),body:{append(){},appendChild(){}},querySelector:s=>get(s),querySelectorAll:s=>s==='[data-toggle-panel]'?panelButtons:[],addEventListener:(e,f)=>get('document').addEventListener(e,f)};
 let pointerScale=1;
 globalThis.window={innerWidth:1400,innerHeight:900};const prefs=new Map();globalThis.localStorage={getItem:key=>prefs.get(key)??null,setItem:(key,value)=>prefs.set(key,value)};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>{};globalThis.DOMPoint=class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return{x:this.x*pointerScale,y:this.y*pointerScale};}};
 get('#grid').value='10';get('#appearance').value='boxes';get('#catalog-scope').value='named';
 const {demo}=await import('../dist/library.js');
 prefs.set('fw-project',JSON.stringify({...demo(),name:'Legacy design',pdhChannelNumbering:1}));
 await import('../dist/app.js');
 assert.equal(JSON.parse(prefs.get('fw-projects')).projects[0].project.name,'Legacy design');
 for(const button of panelButtons){
  const panel=get('#'+button.getAttribute('aria-controls'));
  assert.equal(button.getAttribute('aria-expanded'),'true');
  button.listeners.click[0]({detail:1});
  assert.equal(panel.hidden,true);
  assert.equal(button.getAttribute('aria-expanded'),'false');
 }
 assert.equal(get('#library-sidebar').hidden,true);
 assert.equal(get('#inspector-sidebar').hidden,true);
 for(const button of panelButtons)button.listeners.click[0]({detail:1});
 assert.equal(get('#library-sidebar').hidden,false);
 assert.equal(get('#inspector-sidebar').hidden,false);
 const panelWidths=new Map();
 get('.workspace').style={setProperty:(key,value)=>panelWidths.set(key,value),removeProperty:key=>panelWidths.delete(key)};
 for(const [index,name] of ['library','inspector'].entries()){
  const panel=get('#'+name+'-sidebar'),handle=get('#'+name+'-resize'),toggle=panelButtons[index];
  const property='--'+name+'-width',key='fw-panel-'+name+'-width',sign=index===0?1:-1;
  panel.getBoundingClientRect=()=>({width:parseInt(panelWidths.get(property)||'260',10)});
  const pointer={pointerId:2,clientX:300,button:0};
  handle.listeners.pointerdown[0](pointer);
  handle.listeners.pointermove[0]({...pointer,clientX:300+sign*45});
  handle.listeners.pointerup[0]({...pointer,type:'pointerup'});
  assert.equal(panelWidths.get(property),'305px');
  assert.equal(prefs.get(key),'305');
  toggle.listeners.click[0]({detail:1});
  assert.equal(panel.hidden,false,'releasing a drag must not collapse the panel');
  toggle.listeners.click[0]({detail:1});assert.equal(panel.hidden,true);
  toggle.listeners.click[0]({detail:1});assert.equal(panel.hidden,false);
  assert.equal(panelWidths.get(property),'305px');
  assert.equal(handle.getAttribute('aria-expanded'),'true');
  handle.listeners.pointerdown[0](pointer);
  handle.listeners.pointermove[0]({...pointer,clientX:300+sign*20});
  handle.listeners.pointercancel[0]({...pointer,type:'pointercancel'});
  assert.equal(panelWidths.get(property),'305px');
  assert.equal(prefs.get(key),'305');
 }
 assert.match(get('#canvas').innerHTML,/data-port/);
 assert.match(get('#library').innerHTML,/data-add="can-termination-resistor"/);
 assert.match(get('#library').innerHTML,/data-add="battery-sb50"/);
 assert.match(get('#library').innerHTML,/data-add="battery-sb120"/);
 assert.doesNotMatch(get('#library').innerHTML,/class="category-title">Batteries<|data-add="catalog-anderson-sb/);
 const coreRsl=get('#canvas').innerHTML.split('data-port="rsl" data-part="core-1"')[1]?.split('data-port=')[0];
 assert.match(coreRsl,/class="port-role"[^>]*>RSL<\/text>/);
 get('#search').value='RSL';
 for(const fn of get('#search').listeners.input||[])fn();
 assert.match(get('#library').innerHTML,/data-add="catalog-robot-signal-light-855pb-b12me522"/);
 assert.match(get('#library').innerHTML,/data-add="catalog-robot-signal-light-am-3583"/);
 assert.match(get('#library').innerHTML,/<polygon[^>]*fill="#f6a83e"/);
 assert.match(get('#library').innerHTML,/Fixed RSL jumper · La to Lb/);
 get('#search').value='';
 for(const fn of get('#search').listeners.input||[])fn();
 const state=await window.FIRSTWiring.execute('wiring_get_project'),project=state.project||state;
 const chooseBoard=new Element();chooseBoard.button=true;chooseBoard.dataset.chooseBoard=project.boards[0].id;
 for(const fn of get('document').listeners.click||[])await fn({target:chooseBoard});
 const pressKey=(key,modifiers={})=>{
  let prevented=false;
  for(const fn of get('document').listeners.keydown||[])fn({
   key,target:new Element(),preventDefault(){prevented=true;},...modifiers
  });
  return prevented;
 };
 const liveProject=async()=>{const state=await window.FIRSTWiring.execute('wiring_get_project');return state.project||state;};
 assert.equal(pressKey('i'),true);
 assert.equal(get('#isolate-board').textContent,'Show all');
 assert.match(get('#canvas').innerHTML,/isolation-muted/);
 assert.deepEqual(await liveProject(),project);
 pressKey('Escape');
 assert.doesNotMatch(get('#canvas').innerHTML,/isolation-muted/);
 const ruleSeason=get('#rule-season');
 ruleSeason.value='2026';
 ruleSeason.listeners.change[0]({target:ruleSeason});
 assert.equal((await liveProject()).season,2026);
 pressKey('z',{metaKey:true});
 assert.deepEqual(await liveProject(),project);
 assert.equal(pressKey('r',{metaKey:true}),false);
 assert.equal(pressKey('r',{ctrlKey:true}),false);
 assert.deepEqual(await liveProject(),project,'browser reload shortcuts leave the layout intact');
 pressKey('r');
 assert.notDeepEqual((await liveProject()).boards,project.boards,'plain R still rotates the selected board');
 assert.equal(pressKey('z',{metaKey:true}),true);
 assert.deepEqual(await liveProject(),project);
 const w=project.wires.find(w=>w.from.port&&w.to.port);assert.ok(w);
 const port=new Element();port.dataset={part:w.to.part,port:w.to.port};
 const event={button:0,target:port,clientX:100,clientY:100,pointerId:1,preventDefault(){}};
 for(const fn of get('#canvas').listeners.pointerdown||[])fn(event);
 assert.match(get('#status').textContent,/picked up/);assert.match(get('#canvas').innerHTML,/valid-target/);
 for(const fn of get('#canvas').listeners.pointermove||[])fn({...event,clientX:155,clientY:130});
 const preview=get('#canvas').innerHTML.split('picked-up-wire')[1].split('</g>')[0];
 assert.match(preview,/class="route-hit" d="[^"]* A/);
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});
 assert.doesNotMatch(get('#canvas').innerHTML,/picked-up-wire/);
 const selectWire=new Element();selectWire.button=true;selectWire.dataset.chooseWire=w.id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 const tapTwice=target=>{for(let i=0;i<2;i++){
  for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target});
  for(const fn of get('#canvas').listeners.pointerup||[])fn();
 }};
 const midpoint=new Element();midpoint.dataset={midpoint:'1',x:'60',y:'40'};
 tapTwice(midpoint);
 const getWire=async()=>{const state=await window.FIRSTWiring.execute('wiring_get_project');return (state.project||state).wires.find(r=>r.id===w.id);};
 assert.deepEqual((await getWire()).points,w.points);
 const handle=new Element();handle.dataset.handle='1';
 tapTwice(handle);
 assert.equal((await getWire()).points.length,w.points.length-1);
 for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 assert.deepEqual((await getWire()).points,w.points);

 const source=project.parts.find(p=>p.type==='pdh'),motor=project.parts.find(p=>p.type==='sparkmax');
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'connect',connection:{id:'gauge-test',name:'Gauge test',from:{part:source.id,port:'ch10'},to:{part:motor.id,port:'power'},kind:'power',breakerAmps:40,awg:'12'}}]});
 const after=await window.FIRSTWiring.execute('wiring_get_project'),created=(after.project||after).wires.find(w=>w.name==='Gauge test');
 const button=new Element();button.button=true;button.dataset.chooseWire=created.id;for(const fn of get('document').listeners.click||[])await fn({target:button});
 const input=new Element();input.type='number';input.dataset.field='breakerAmps';input.value='30';for(const fn of get('#inspector').listeners.change||[])fn({target:input});
 const changed=await window.FIRSTWiring.execute('wiring_get_project'),wire=(changed.project||changed).wires.find(w=>w.id===created.id);assert.equal(wire.awg,'14');assert.equal(wire.breakerAmps,30);
 assert.match(get('#inspector').innerHTML,/value="16"[^>]*disabled/);assert.match(get('#canvas').innerHTML,/30A/);
 assert.match(get('#canvas').innerHTML,/data-port="ch10"[^]*?translate\(19\.375 81\.7252\)[^]*?30A/);
 get('#appearance').value='boxes';
 for(const fn of get('#appearance').listeners.change||[])fn();
 const fuseBoxes=['ch20','ch21','ch22','ch23'].map(port=>{
  const marker=`data-port="${port}" data-part="${source.id}"`;
  const local=get('#canvas').innerHTML.split(marker)[1];
  const rect=local.match(/class="port-fuse"[^>]*><rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/);
  return rect.slice(1).map(Number);
 });
 assert.equal(new Set(fuseBoxes.map(box=>box[1])).size,2);
 for(const [i,[x,y,w,h]] of fuseBoxes.entries())for(const [a,b,c,d] of fuseBoxes.slice(i+1)){
  assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y);
 }
 get('#appearance').value='illustrated';
 for(const fn of get('#appearance').listeners.change||[])fn();

 const krakens=['outline-a','outline-b'];
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:krakens.map((id,i)=>({
  op:'add_part',id,type:'catalog-kraken-x44',board:source.board,x:800,y:100+55*i
 }))});
 const motorPath=()=>get('#canvas').innerHTML.split('data-part="outline-a"')[1].match(/class="part-body" d="([^"]+)"/)[1];
 const motorOverlap=async()=>(await window.FIRSTWiring.execute('wiring_get_project')).issues
  .some(issue=>krakens.every(id=>issue.ids.includes(id))&&issue.message.includes('overlaps'));
 const illustratedPath=motorPath();
 get('#appearance').value='boxes';
 for(const fn of get('#appearance').listeners.change||[])fn();
 assert.equal(motorPath(),illustratedPath);
 assert.equal(await motorOverlap(),false,'the old rectangular envelopes overlap, but the rear outlines clear');
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'move_part',id:'outline-b',y:125}]});
 assert.equal(await motorOverlap(),true,'intersecting rear outlines still trigger a warning');
 pressKey('z',{metaKey:true});
 pressKey('z',{metaKey:true});
 get('#appearance').value='illustrated';
 for(const fn of get('#appearance').listeners.change||[])fn();

 const current=(changed.project||changed),network=current.wires.find(w=>w.kind==='ethernet'),radio=current.parts.find(p=>p.type==='radio'),{definition}=await import('../dist/library.js?v=12'),spare=definition(radio).ports.find(p=>p.kind==='ethernet'&&!current.wires.some(w=>[w.from,w.to].some(e=>e.part===radio.id&&e.port===p.id)));
 assert.ok(spare);const start=new Element();start.dataset={part:radio.id,port:spare.id};for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target:start});
 const target=new Element();target.dataset={part:network.from.part,port:network.from.port};for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target});
 assert.match(get('#canvas').innerHTML,/picked-up-wire/);const pending=await window.FIRSTWiring.execute('wiring_get_project');assert.equal((pending.project||pending).wires.length,current.wires.length+1);
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});
 const cancelled=await window.FIRSTWiring.execute('wiring_get_project');assert.deepEqual((cancelled.project||cancelled).wires,current.wires);

 // The starter radio is mounted on the back, and its ghost remains editable.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'move_part',id:radio.id,x:radio.x,y:radio.y,side:'back'}]});
 get('#layer').value='front';
 for(const fn of get('#layer').listeners.change||[])fn();
 assert.match(get('#canvas').innerHTML,/class="component opposite-face back-side/);
 const ghost=new Element();ghost.dataset={part:radio.id,port:spare.id};
 for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target:ghost});
 assert.match(get('#inspector').innerHTML,/VH-109/);
 assert.match(get('#inspector').innerHTML,/id="delete"/);
 for(const fn of get('#canvas').listeners.pointermove||[])fn({...event,target:ghost,clientX:130});
 for(const fn of get('#canvas').listeners.pointerup||[])fn();
 const moved=await window.FIRSTWiring.execute('wiring_get_project');
 assert.notEqual((moved.project||moved).parts.find(p=>p.id===radio.id).x,radio.x);

 // Start at an open load, finish on a protected PDH output, and set its fuse.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'add_part',id:'reverse-load',type:'sparkmax',board:source.board,x:380,y:340}]});
 const clickPort=(part,port)=>{const target=new Element();target.dataset={part,port};for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target});};
 clickPort('reverse-load','power');
 assert.match(get('#status').textContent,/Routing Power/);
 clickPort(source.id,'ch2');
 assert.equal(get('#manual-breaker-dialog').open,true);
 get('#manual-breaker').value='40';
 for(const fn of get('#manual-breaker-form').listeners.submit||[])fn({preventDefault(){}});
 const reversed=await window.FIRSTWiring.execute('wiring_get_project');
 const feed=(reversed.project||reversed).wires.find(w=>w.to.part==='reverse-load');
 assert.deepEqual(feed.from,{part:source.id,port:'ch2'});
 assert.equal(feed.breakerAmps,40);

 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'add_part',id:'pending-core',type:'systemcore',board:source.board,x:280,y:20}]});
 const pendingState=await window.FIRSTWiring.execute('wiring_get_project');
 const originalFeed=(pendingState.project||pendingState).wires.find(w=>w.to.part==='pending-core');
 assert.ok(originalFeed.policy&&!originalFeed.from.port);
 clickPort(source.id,'ch23');
 clickPort('pending-core','bridge');
 assert.match(get('#toast').textContent,/cannot supply this feed.*unswitched/);
 assert.equal(get('#manual-breaker-dialog').open,false);
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});
 clickPort('pending-core','bridge');
 clickPort(source.id,'ch23');
 assert.equal(get('#manual-breaker-dialog').open,false);
 clickPort(source.id,'ch3');
 assert.equal(get('#manual-breaker').value,'10');
 assert.doesNotMatch(get('#manual-breaker').innerHTML,/15 A|40 A/);
 for(const fn of get('#manual-breaker-form').listeners.submit||[])fn({preventDefault(){}});
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});
 const completed=await window.FIRSTWiring.execute('wiring_get_project');
 const feeds=(completed.project||completed).wires.filter(w=>w.to.part==='pending-core');
 assert.equal(feeds.length,1);
 assert.equal(feeds[0].id,originalFeed.id);
 assert.equal(feeds[0].from.port,'ch3');
 assert.equal(feeds[0].breakerAmps,10);
 assert.deepEqual(feeds[0].points,[]);
 assert.equal(feeds[0].routing,'orthogonal');

 // Three CAN pairs join and leave a shared grid run at staggered points.
 const stack=[{op:'update_board',id:source.board,height:800}];
 for(let i=0;i<3;i++){
  const from=`stack-${i}-from`,to=`stack-${i}-to`,name=`Stacked CAN ${i}`;
  stack.push({op:'add_part',id:from,type:'sparkmax',board:source.board,x:40+i*30,y:400+i*40,angle:180},
   {op:'add_part',id:to,type:'sparkmax',board:source.board,x:440-i*30,y:580+i*40},
   {op:'connect',connection:{name,from:{part:from,port:'can'},to:{part:to,port:'can'},kind:'can'}});
 }
 const stacked=await window.FIRSTWiring.execute('wiring_apply_actions',{actions:stack});
 const pairs=(stacked.project||stacked).wires.filter(w=>w.name.startsWith('Stacked CAN'));
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:pairs.map((w,i)=>({
  op:'update_wire',id:w.id,points:[[140+i*30,380+i*40],[140+i*30,560],[370-i*30,560],[370-i*30,590+i*40]].map(([x,y])=>({type:'waypoint',x,y}))
 }))});
 assert.match(get('#bundle-list').innerHTML,/Aligned wires \d+ · 3 wire sets/);
 assert.match(get('#canvas').innerHTML,/Aligned wires · 3 wire sets/);

 const match=get('#canvas').innerHTML.match(/data-bundle="(bundle:front:x:560:[^"]+)"/);
 assert.ok(match);
 const hit=new Element();hit.dataset.bundle=match[1];
 const pointer=(kind,x,y)=>{for(const fn of get('#canvas').listeners[kind]||[])fn({...event,target:hit,clientX:x,clientY:y});};
 pointer('pointerdown',235,555);
 pointer('pointermove',235,567);
 pointer('pointerup',235,567);
 const ordered=await window.FIRSTWiring.execute('wiring_get_project');
 assert.equal(Object.keys((ordered.project||ordered).bundleLaneOrder).length,1);
 const doubleTap=x=>{for(let i=0;i<2;i++){pointer('pointerdown',x,560);pointer('pointerup',x,560);}};
 let prevented=false;
 for(const fn of get('#canvas').listeners.contextmenu||[])fn({...event,target:hit,clientX:230,clientY:560,preventDefault(){prevented=true;}});
 const menu=get('#canvas-menu');
 assert.ok(prevented);
 assert.deepEqual(menu.children.map(b=>b.textContent),['Add zip tie here','Add Powerpole here']);
 for(const fn of menu.children[0].listeners.click||[])fn();
 assert.equal(menu.hidden,true);
 assert.match(get('#status').textContent,/Zip tie added/);
 const firstBankState=await window.FIRSTWiring.execute('wiring_get_project');
 const firstBank=(firstBankState.project||firstBankState).parts.find(p=>p.inlineConnector);
 const dragBankPort=(id,dx,dy,grip=false)=>{
  const part=new Element();part.dataset=grip?{bankGrip:id}:{part:id,port:'trunk'};
  for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target:part,clientX:220,clientY:560});
  for(const fn of get('#canvas').listeners.pointermove||[])fn({...event,target:part,clientX:220+dx,clientY:560+dy});
  for(const fn of get('#canvas').listeners.pointerup||[])fn();
 };
 const svgMarkup=get('#canvas').innerHTML;
 const gripMarkup=svgMarkup.indexOf(`data-bank-grip="${firstBank.id}"`);
 assert.ok(gripMarkup>svgMarkup.lastIndexOf('data-port='),'grips must render above all connector hit targets');
 dragBankPort(firstBank.id,10,8,true);
 const slidState=await window.FIRSTWiring.execute('wiring_get_project');
 const slid=(slidState.project||slidState).parts.find(p=>p.id===firstBank.id);
 assert.equal(slid.x,firstBank.x+10);
 assert.equal(slid.y,firstBank.y);

 doubleTap(280);
 assert.match(get('#status').textContent,/Bundle created/);
 const joined=await window.FIRSTWiring.execute('wiring_get_project');
 const inline=(joined.project||joined).trunks.find(t=>t.name==='Wire bundle');
 assert.deepEqual(inline.wireIds,Object.values((ordered.project||ordered).bundleLaneOrder)[0]);
 assert.match(get('#canvas').innerHTML,/data-trunk=/);
 const oldBank=(joined.project||joined).parts.find(p=>p.id===inline.fromBank);
 dragBankPort(oldBank.id,0,30,true);
 const movedBankState=await window.FIRSTWiring.execute('wiring_get_project'),movedBankProject=movedBankState.project||movedBankState;
 assert.notEqual(movedBankProject.parts.find(p=>p.id===oldBank.id).y,oldBank.y);
 assert.ok(inline.wireIds.every(id=>movedBankProject.wires.some(w=>w.id===id&&w.harness?.trunk===inline.id)));
 // A blocked breakout is selectable independently of the other half.
 {
  const member=movedBankProject.wires.find(w=>w.harness?.trunk===inline.id);
  const part=movedBankProject.parts.find(p=>p.id===member.to.part);
  const board=movedBankProject.boards.find(b=>b.id===part.board);
  const x=board.x+part.x,y=board.y+part.y;
  await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
   {op:'update_breakout',id:member.id,section:'to',points:[{type:'waypoint',explicit:true,x,y}]}
  ]});
  const canvas=get('#canvas'),target=new Element();
  target.dataset={wire:member.id,blockedRoute:'to'};
  const markup=canvas.innerHTML;
  assert.ok(markup.includes('data-wire="'+member.id+'" class="wire-group unrouted-wire" data-blocked-route="to"'));
  const click=(type,px,py)=>{for(const fn of canvas.listeners[type]||[])fn({...event,type,target,clientX:px,clientY:py});};
  click('pointerdown',x-50,y-30);
  click('pointerup',x-50,y-30);
  assert.match(get('#inspector').innerHTML,/value="to" selected/);
  assert.match(canvas.innerHTML,/data-mid-run="0"/);
  click('pointerdown',x-50,y-30);
  click('pointermove',x-60,y-80);
  click('pointerup',x-60,y-80);
  const changed=(await liveProject()).wires.find(w=>w.id===member.id);
  assert.equal(changed.harness.toPoints.length,2);
  assert.deepEqual(changed.harness.fromPoints,member.harness.fromPoints);
  pressKey('z',{metaKey:true});
  pressKey('z',{metaKey:true});
 }
 const {trunkRoute}=await import('../dist/harness-ui.js');
 const beforeRoute=trunkRoute(joined.project||joined,inline.id),afterRoute=trunkRoute(movedBankProject,inline.id);
 assert.notEqual(afterRoute.points[0][1],beforeRoute.points[0][1]);
 assert.deepEqual(afterRoute.points.at(-1),beforeRoute.points.at(-1));

 assert.match(get('#canvas').innerHTML,/data-trunk=/);
 // A plain click on a bank port still starts trunk routing.
 clickPort(oldBank.id,'trunk');
 for(const fn of get('#canvas').listeners.pointerup||[])fn();
 assert.match(get('#status').textContent,/route the trunk/);
 dragBankPort(oldBank.id,20,0,true);
 const afterActiveDrag=await window.FIRSTWiring.execute('wiring_get_project');
 assert.notEqual((afterActiveDrag.project||afterActiveDrag).parts.find(p=>p.id===oldBank.id).x,
  movedBankProject.parts.find(p=>p.id===oldBank.id).x);
 assert.match(get('#status').textContent,/route the trunk/);

 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});

 const bankPart=new Element();bankPart.dataset.part=inline.fromBank;
 for(const fn of get('#canvas').listeners.pointerdown||[])fn({...event,target:bankPart});
 for(const fn of get('#canvas').listeners.pointerup||[])fn();
 const remove=new Element('delete');remove.button=true;
 for(const fn of get('document').listeners.click||[])await fn({target:remove});
 const restored=await window.FIRSTWiring.execute('wiring_get_project'),restoredProject=restored.project||restored;
 assert.ok(!restoredProject.trunks.some(t=>t.id===inline.id));
 assert.ok(!restoredProject.parts.some(p=>p.id===inline.fromBank));
 assert.ok(inline.wireIds.every(id=>restoredProject.wires.some(w=>w.id===id&&!w.harness)));
 assert.match(get('#canvas').innerHTML,/Aligned wires · 3 wire sets/);


 // A generated elbow and its neighboring saved corner must move the same vertical run.
 const fixture=await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_board',id:'isolated-corner-board',x:5000,y:0,width:500,height:400},
  {op:'add_part',id:'corner-switch',type:'ethernet-switch',board:'isolated-corner-board',x:40,y:150,angle:270},
  {op:'add_part',id:'corner-motor',type:'sparkmax',board:'isolated-corner-board',x:400,y:282.75},
  {op:'connect',connection:{name:'Corner grab fixture',from:{part:'corner-switch',port:'power'},to:{part:'corner-motor',port:'power'},kind:'power'}}
 ]});
 const cornerWire=(fixture.project||fixture).wires.find(w=>w.name==='Corner grab fixture');
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'update_wire',id:cornerWire.id,points:[{type:'waypoint',x:5200,y:300}]}
 ]});
 selectWire.dataset.chooseWire=cornerWire.id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 const routeHandles=()=>[...get('#canvas').innerHTML.matchAll(/data-handle="([^"]*)" data-route-run="(\d+)" data-route-control="(\d+)" cx="([^"]+)" cy="([^"]+)"/g)]
  .map(([,handle,routeRun,routeControl,x,y])=>({handle,routeRun,routeControl,x:Number(x),y:Number(y)}));
 const assertCornerOnTop=attribute=>{
  const markup=get('#canvas').innerHTML,corner=markup.lastIndexOf(attribute);
  assert.ok(corner>=0,attribute);
  for(const under of ['class="route-midpoint"','class="bend-warning"','Implicit bend · drag to pin','class="issue-highlight"'])
   assert.ok(corner>markup.lastIndexOf(under),attribute+' should be above '+under);
 };
 const first=routeHandles().find(h=>h.handle==='');
 assert.ok(first,'a generated corner must have a visible drag handle');
 const last=routeHandles().find(h=>h.routeControl!==first.routeControl&&Math.abs(h.x-first.x)<1e-6);
 assert.ok(last,'the other corner must bound the same vertical run');
 for(const corner of [first,last]){
  const target=new Element();target.dataset=corner;
  const dragEvent={...event,target,clientX:corner.x,clientY:corner.y};
  for(const fn of get('#canvas').listeners.pointerdown||[])fn(dragEvent);
  for(const fn of get('#canvas').listeners.pointermove||[])fn({...dragEvent,clientX:corner.x+30});
  for(const fn of get('#canvas').listeners.pointerup||[])fn();
  const moved=routeHandles().filter(h=>Math.abs(h.x-(first.x+30))<1e-6);
  assert.deepEqual(moved.map(h=>Math.round(h.y)).sort((a,b)=>a-b),[100,300]);
  for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 }

 // A tight bend's warning ring can be dragged even before selecting the wire.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'update_wire',id:cornerWire.id,bendRadius:108}
 ]});
 selectWire.dataset.chooseWire=w.id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 const warning=[...get('#canvas').innerHTML.matchAll(/data-bend-warning="([^"]+)" data-bend-section="([^"]+)" cx="([^"]+)" cy="([^"]+)"/g)]
  .find(([,id])=>id===cornerWire.id);
 assert.ok(warning,'the tight bend must display a warning ring');
 const [,bendWarning,bendSection,x,y]=warning;
 selectWire.dataset.chooseWire=cornerWire.id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 assertCornerOnTop('data-handle="0"');
 selectWire.dataset.chooseWire=w.id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 const warningTarget=new Element();
 warningTarget.dataset={bendWarning,bendSection};
 const warningEvent={...event,target:warningTarget,clientX:Number(x),clientY:Number(y)};
 for(const fn of get('#canvas').listeners.pointerdown||[])fn(warningEvent);
 for(const fn of get('#canvas').listeners.pointermove||[])fn({...warningEvent,clientX:Number(x)+60});
 for(const fn of get('#canvas').listeners.pointerup||[])fn();
 const warningState=await window.FIRSTWiring.execute('wiring_get_project');
 assert.equal((warningState.project||warningState).wires.find(w=>w.id===cornerWire.id).points.length,2,
  'dragging the warning materializes the editable corner');

 // The normal two-click entry point takes a straight path when clear and goes around a part when blocked.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_board',id:'route-check-board',x:900,y:100,width:600,height:400},
  {op:'add_part',id:'route-check-a',type:'ethernet-switch',board:'route-check-board',x:90,y:150,angle:90},
  {op:'add_part',id:'route-check-b',type:'ethernet-switch',board:'route-check-board',x:370,y:250,angle:270}
 ]});
 const routePair=async()=>{
  clickPort('route-check-a','eth3');clickPort('route-check-b','eth3');
  const result=await window.FIRSTWiring.execute('wiring_get_project');
  return (result.project||result).wires.find(w=>w.from.part==='route-check-a'&&w.to.part==='route-check-b');
 };
 const clear=await routePair();
 assert.ok(clear, JSON.stringify({status:get("#status").textContent,toast:get("#toast").textContent}));

 assert.equal(clear.routing,'orthogonal');
 assert.deepEqual(clear.points,[]);
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'remove_wire',id:clear.id},
  {op:'add_part',id:'route-check-obstacle',type:'ethernet-switch',board:'route-check-board',x:175,y:170}
 ]});
 const detour=await routePair();
 assert.equal(detour.routing,'orthogonal');
 assert.deepEqual(detour.points,[]);
 const path=[[990,300],...routeHandles().map(h=>[h.x,h.y]),[1270,300]];
 assert.ok(path.length>2);
 for(const [i,b] of path.slice(1).entries()){
  const a=path[i],vertical=Math.abs(a[0]-b[0])<1e-6;
  assert.ok(vertical||Math.abs(a[1]-b[1])<1e-6);
  assert.ok(vertical?!(a[0]>1075&&a[0]<1175&&Math.max(a[1],b[1])>270&&Math.min(a[1],b[1])<330):
   !(a[1]>270&&a[1]<330&&Math.max(a[0],b[0])>1075&&Math.min(a[0],b[0])<1175));
 }
 const {eraseRouteLoops}=await import('../dist/route-loops.js');
 assert.equal(eraseRouteLoops(path.map(point=>({point}))).cuts,0);

 const canvas=get('#canvas'),blank=new Element();
 const send=(type,target,x,y)=>{for(const fn of canvas.listeners[type]||[])fn({...event,target,clientX:x,clientY:y});};
 selectWire.dataset.chooseWire=detour.id;
 {
  for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
  const handles=routeHandles();
  assert.equal(handles.length,path.length-2);
  assert.equal(canvas.innerHTML.split('Implicit bend · drag to pin').length-1,handles.length);
  const bend=handles[1],target=new Element();
  target.dataset=bend;
  send('pointerdown',target,bend.x,bend.y);
  send('pointermove',target,bend.x+15,bend.y+20);
  send('pointerup',target,bend.x+15,bend.y+20);
  const edited=await window.FIRSTWiring.execute('wiring_get_project');
  const points=(edited.project||edited).wires.find(w=>w.id===detour.id).points;
  assert.equal(points.filter(p=>p.explicit).length,1);
  assert.equal(points.length,1);
  assert.equal(canvas.innerHTML.split('Explicit point · drag to move').length-1,1);
  assertCornerOnTop('data-handle="0"');
  const pin=routeHandles().find(h=>h.handle==='0');
  assert.ok(pin);
  target.dataset=pin;
  send('pointerdown',target,pin.x,pin.y);
  send('pointermove',target,pin.x-10,pin.y-20);
  send('pointerup',target,pin.x-10,pin.y-20);
  const moved=(await liveProject()).wires.find(w=>w.id===detour.id);
  assert.equal(moved.points.length,1);
  assert.ok(moved.points[0].explicit);
  assert.notDeepEqual(moved.points,points);
  pressKey('z',{metaKey:true});
  for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 }
 // An explicit point inside a component blocks the solver. Pulling it
 // back to a clear bend must restore the solid route without a retry.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'update_wire',id:detour.id,points:[{type:'waypoint',explicit:true,x:1120,y:300}]}
 ]});
 const blockedLine=new Element();blockedLine.dataset={wire:detour.id,blockedRoute:'from'};
 send('pointerdown',blockedLine,1050,300);
 send('pointerup',blockedLine,1050,300);
 assert.match(canvas.innerHTML,/data-blocked-route="from"/);
 const blockedPin=routeHandles().find(h=>h.handle==='0');
 assert.ok(blockedPin);
 const pinTarget=new Element();pinTarget.dataset=blockedPin;
 send('pointerdown',pinTarget,blockedPin.x,blockedPin.y);
 send('pointermove',pinTarget,path[1][0],path[1][1]);
 send('pointerup',pinTarget,path[1][0],path[1][1]);
 assert.ok(!canvas.innerHTML.includes('data-wire="'+detour.id+'" class="wire-group unrouted-wire"'));
 assert.equal((await liveProject()).wires.find(w=>w.id===detour.id).points.length,1);
 pressKey('z',{metaKey:true});
 pressKey('z',{metaKey:true});
 // Clicking through a detour during initial placement creates guides only.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'remove_wire',id:detour.id}]});
 clickPort('route-check-a','eth3');
 send('pointerdown',blank,1030,200);
 send('pointerdown',blank,1220,200);
 clickPort('route-check-b','eth3');
 const drawn=await window.FIRSTWiring.execute('wiring_get_project');
 const manual=(drawn.project||drawn).wires.find(w=>w.from.part==='route-check-a'&&w.to.part==='route-check-b');
 assert.ok(manual, get('#toast').textContent);
 assert.deepEqual(manual.points,[]);
 assert.doesNotMatch(canvas.innerHTML,/Explicit point · drag to move/);
 assert.match(canvas.innerHTML,/Implicit bend · drag to pin/);
 const originalView=canvas.getAttribute('viewBox');
 send('pointerdown',blank,920,225);
 send('pointermove',blank,1320,370);
 assert.match(canvas.innerHTML,/class="selection-box"/);
 send('pointerup',blank,1320,370);
 assert.match(get('#inspector').innerHTML,/3 components selected/);
 assert.equal(canvas.getAttribute('viewBox'),originalView);

 const component=new Element();component.dataset.part='route-check-a';
 const keyEvent={key:' ',target:blank,preventDefault(){}};
 for(const fn of get('document').listeners.keydown||[])fn(keyEvent);
 send('pointerdown',component,960,270);
 send('pointermove',component,1000,280);
 send('pointerup',component,1000,280);
 for(const fn of get('document').listeners.keyup||[])fn(keyEvent);
 assert.notEqual(canvas.getAttribute('viewBox'),originalView);
 const stationary=await window.FIRSTWiring.execute('wiring_get_project');
 assert.equal((stationary.project||stationary).parts.find(p=>p.id==='route-check-a').x,90);

 get('#catalog-scope').value='all';
 const libraryButton=new Element();libraryButton.button=true;libraryButton.dataset.add='ethernet-switch';
 for(const fn of get('document').listeners.click||[])await fn({target:libraryButton});
 assert.match(get('#library').innerHTML,/<svg class="part-icon"/);
 send('pointermove',blank,1400,420);
 assert.match(canvas.innerHTML,/class="placement-ghost"[^>]*translate\(1350 390\)/);
 send('pointerdown',blank,1400,420);
 const placed=await window.FIRSTWiring.execute('wiring_get_project');
 const latest=(placed.project||placed).parts.at(-1);
 assert.deepEqual([latest.board,latest.x,latest.y],['route-check-board',450,290]);
 assert.doesNotMatch(canvas.innerHTML,/class="placement-ghost"/);

 libraryButton.dataset.add='battery-sb50';
 for(const fn of get('document').listeners.click||[])await fn({target:libraryButton});
 send('pointermove',blank,1590,450);
 assert.match(canvas.innerHTML,/class="placement-ghost" opacity="\.78"/);
 send('pointerdown',blank,1590,450);
 const loose=await window.FIRSTWiring.execute('wiring_get_project');
 const battery=(loose.project||loose).parts.at(-1);
 assert.deepEqual([battery.type,battery.board,battery.x,battery.y],['battery-sb50','route-check-board',670,330]);
 assert.doesNotMatch(get('#checks').innerHTML,/battery connector.*extends off/);

 const pairPort='power';
 const targetClasses=(part,port)=>[...canvas.innerHTML.matchAll(/class="port ([^"]*)" data-port="([^"]+)" data-part="([^"]+)"/g)]
  .find(([, ,portId,partId])=>portId===port&&partId===part)?.[1].trim();
 clickPort('breaker-1','in');
 assert.equal(targetClasses(battery.id,'positive'),'valid-target');
 assert.equal(targetClasses('route-check-a',pairPort),'invalid-target');
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});
 clickPort(battery.id,'positive');
 assert.equal(targetClasses('route-check-a',pairPort),'invalid-target');
 assert.equal(targetClasses('breaker-1','in'),'valid-target');
 assert.equal(targetClasses('breaker-1','out'),'invalid-target');
 assert.equal(targetClasses(source.id,'battery-positive'),'invalid-target');
 clickPort(source.id,'battery-positive');
 assert.match(get('#toast').textContent,/main breaker LINE/);
 clickPort('route-check-a',pairPort);
 assert.match(get('#toast').textContent,/main breaker LINE/);
 clickPort('breaker-1','in');
 const powered=await window.FIRSTWiring.execute('wiring_get_project');
 const lead=(powered.project||powered).wires.find(w=>w.from.part===battery.id&&w.to.part==='breaker-1');
 assert.equal(lead?.construction,'single');
 clickPort(battery.id,'positive');
 assert.match(get('#status').textContent,/Opposite feed end picked up/);
 assert.equal(targetClasses('breaker-1','in'),'valid-target');
 assert.equal(targetClasses('breaker-1','out'),'invalid-target');
 assert.equal(targetClasses('route-check-a',pairPort),'invalid-target');
 assert.equal(targetClasses(source.id,'battery-positive'),'invalid-target');
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});

 clickPort('breaker-1','in');
 assert.equal(targetClasses(battery.id,'positive'),'valid-target');
 assert.equal(targetClasses('breaker-1','out'),'invalid-target');
 for(const fn of get('document').listeners.keydown||[])fn({key:'Escape',target:new Element(),preventDefault(){}});

 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'remove_wire',id:lead.id},
  {op:'add_part',id:'retry-breaker',type:'catalog-120a-main-breaker-153120',board:'route-check-board',x:850,y:325},
  {op:'add_part',id:'blocked-breaker-exit',type:'ethernet-switch',board:'route-check-board',x:820,y:310}
 ]});
 clickPort(battery.id,'positive');
 clickPort('retry-breaker','in');
 const failedState=await window.FIRSTWiring.execute('wiring_get_project');
 const failedLead=failedState.project.wires.find(w=>w.from.part===battery.id&&w.to.part==='retry-breaker');
 assert.equal(failedLead?.routeFailed,true);
 assert.deepEqual(failedLead.points,[]);
 const dotted=new Element();dotted.dataset={wire:failedLead.id,blockedRoute:'from'};
 {
  const dashed=canvas.innerHTML.split('data-wire="'+failedLead.id+'"').at(-1).match(/data-blocked-route="from">\s*<title>[^<]*<\/title>\s*<path class="route-hit" d="M([^"]+) L([^"]+)" pointer-events="stroke"/);
  assert.ok(dashed);
  const [start,end]=dashed.slice(1).map(point=>point.split(',').map(Number));
  const center=start.map((v,i)=>(v+end[i])/2);
  send('pointerdown',dotted,...center);
  send('pointerup',dotted,...center);
  assert.match(get('#inspector').innerHTML,/Drag the dashed span/);
  assert.match(canvas.innerHTML,/data-mid-run="0" data-mid-segment="1"/);
  assert.deepEqual((await liveProject()).wires.find(w=>w.id===failedLead.id).points,[]);
  send('pointerdown',dotted,...center);
  send('pointermove',dotted,center[0],center[1]-40);
  send('pointerup',dotted,center[0],center[1]-40);
  assert.equal((await liveProject()).wires.find(w=>w.id===failedLead.id).points[0].explicit,true);
  pressKey('z',{metaKey:true});
 }
 for(const fn of canvas.listeners.contextmenu||[])fn({...event,target:dotted});
 const deleteDotted=get('#canvas-menu').children.find(button=>button.textContent==='Remove unrouted connection');
 assert.ok(deleteDotted);
 for(const fn of deleteDotted.listeners.click||[])await fn();
 const removed=await window.FIRSTWiring.execute('wiring_get_project');
 assert.ok(!removed.project.wires.some(w=>w.id===failedLead.id));
 for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'remove_part',id:'blocked-breaker-exit'}]});
 clickPort('retry-breaker','in');
 assert.equal(targetClasses(battery.id,'positive'),'valid-target');
 assert.equal(targetClasses('retry-breaker','out'),'invalid-target');
 clickPort(battery.id,'positive');
 const retried=await window.FIRSTWiring.execute('wiring_get_project');
 const routed=retried.project.wires.find(w=>w.id===failedLead.id);
 assert.equal(routed.routeFailed,undefined,routed.routeDiagnostic);
 assert.equal(routed.routing,'orthogonal');
 assert.doesNotMatch(canvas.innerHTML,new RegExp(`data-wire="${failedLead.id}" class="wire-group unrouted-wire"`));

 const breakerMarkup=canvas.innerHTML.split('data-part="retry-breaker" transform=')[1];
 const surface=breakerMarkup.match(/class="device-surface-wires" clip-path="url\(#([^)]+)\)" pointer-events="none" aria-hidden="true"><use href="#(surface-wire-\d+)"/);
 assert.ok(surface,'Inset breaker leads draw over the breaker body');
 assert.ok(breakerMarkup.indexOf('class="device-surface-wires"')<breakerMarkup.indexOf('data-port="in"'));
 assert.ok(canvas.innerHTML.includes(`id="${surface[2]}"`));
 const batteryMarkup=canvas.innerHTML.split(`data-part="${battery.id}" transform=`)[1].split('data-part=')[0];
 assert.doesNotMatch(batteryMarkup,/device-surface-wires/,'Edge leads keep their usual drawing layer');

 get('#appearance').value='boxes';

 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'move_part',id:source.id,angle:90}]});
 const rotated=canvas.innerHTML.split(`data-part="${source.id}" transform=`)[1].split('data-part="')[0];
 assert.match(rotated,/rotate\(90\)/);
 assert.match(rotated,/rotate\(-90 [^)]+\)"><text visibility="visible" class="part-name"/);
 assert.match(canvas.innerHTML,new RegExp('class="can-id-badge[^"]*" data-can-id="'+source.id+'"'));
 const badge=new Element();badge.dataset.canId=source.id;
 send('pointerdown',badge,400,400);
 assert.equal(get('#can-id-editor').open,true);
 get('#can-id-input').value='14';
 get('#can-id-form').listeners.submit[0]({preventDefault(){}});
 assert.equal((await window.FIRSTWiring.execute('wiring_get_project')).project.parts.find(p=>p.id===source.id).canId,14);

 get('#appearance').value='illustrated';
 for(const fn of get('#appearance').listeners.change||[])fn();
 const illustrated=canvas.innerHTML.split(`data-part="${source.id}" transform=`)[1].split('<g data-part="')[0];
 assert.match(illustrated,/rotate\(90\).*data-art-model="pdh"/);
 assert.match(illustrated,/data-art-feature="voltage-display".*<text x="192.5"[^>]*>8\.8\.8<\/text>/);
 assert.match(illustrated,/class="port-role"[^>]*transform="rotate\(-90 /);
 get('#appearance').value='boxes';
 for(const fn of get('#appearance').listeners.change||[])fn();
 const rotatedFuse=canvas.innerHTML.split(`data-port="ch10" data-part="${source.id}"`)[1];
 assert.match(rotatedFuse,/class="port-fuse" transform="rotate\(-90 /);

 // Drag two off-grid leads from the same connector row together.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_board',id:'lead-board',x:1800,y:100,width:600,height:600},
  {op:'add_part',id:'lead-switch',type:'ethernet-switch',board:'lead-board',x:100,y:450},
  {op:'add_part',id:'lead-target',type:'ethernet-switch',board:'lead-board',x:370,y:40},
  ...[1,2,4].map(n=>({op:'connect',connection:{name:'Lead '+n,kind:'ethernet',
   from:{part:'lead-switch',port:'eth'+n},to:{part:'lead-target',port:'eth'+n}}}))
 ]});
 const readLeads=async()=>{
  const state=await window.FIRSTWiring.execute('wiring_get_project');
  return (state.project||state).wires.filter(w=>/^Lead /.test(w.name));
 };
 const leads=await readLeads();
 const xs=[1916+2/3,1933+1/3,1966+2/3];
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:leads.map((w,i)=>({
  op:'update_wire',id:w.id,points:[[xs[i],230-i*20],[2180+i*10,230-i*20],[2180+i*10,110]]
   .map(([x,y])=>({type:'waypoint',x,y}))
 }))});
 // A regular straight run exposes a lane choice during its initial drag too.
 const runTarget=new Element();runTarget.dataset.wire=leads[0].id;
 const runPath=()=>canvas.innerHTML.split(`data-wire="${leads[0].id}"`)[1].match(/class="route-hit" d="([^"]+)"/)[1];
 send('pointerdown',runTarget,2050,230);
 send('pointermove',runTarget,2050,210);
 assert.match(canvas.innerHTML,/data-bundle="bundle:front:x:210:[^"]+" class="shared-bundle joining-bundle"/);
 const initialRunLane=runPath();
 send('pointermove',runTarget,2050,214);
 assert.notEqual(runPath(),initialRunLane);
 const releasedRunLane=runPath();
 send('pointerup',runTarget,2050,214);
 assert.equal(runPath(),releasedRunLane);
 for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 selectWire.dataset.chooseWire=leads[0].id;
 for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
 const leadCorner=routeHandles().find(h=>Math.abs(h.x-xs[0])<1e-6&&h.y===230);
 assert.ok(leadCorner);
 const leadHandle=new Element();leadHandle.dataset=leadCorner;
 const midpointX=(xs[0]+xs[1])/2;
 // At low zoom the full move to the midpoint is under four screen pixels.
 pointerScale=4;
 send('pointerdown',leadHandle,leadCorner.x/4,leadCorner.y/4);
 send('pointermove',leadHandle,midpointX/4,leadCorner.y/4);
 assert.match(canvas.innerHTML,/data-bundle="bundle:front:y:1930:[^"]+" class="shared-bundle joining-bundle"/);
 assert.ok((await readLeads()).every(w=>!w.points.some(n=>n.leadMerge)),'preview must leave stored routes unchanged');
 send('pointerup',leadHandle,midpointX/4,leadCorner.y/4);
 pointerScale=1;
 let afterLeadDrag=await readLeads();
 assert.deepEqual(afterLeadDrag.slice(0,2).map(w=>w.points[1].x),[1930,1930]);
 assert.deepEqual(afterLeadDrag.slice(0,2).map(w=>w.points[0].x),xs.slice(0,2));
 assert.match(canvas.innerHTML,/data-bundle="bundle:front:y:1930:/);
 const beforeThird=afterLeadDrag;
 const thirdTarget=new Element();thirdTarget.dataset.wire=leads[0].id;
 const thirdRoute=()=>canvas.innerHTML.split(`data-wire="${leads[2].id}"`)[1].match(/class="route-hit" d="([^"]+)"/)[1];
 send('pointerdown',thirdTarget,xs[2],410);
 send('pointermove',thirdTarget,xs[1],410);
 assert.match(canvas.innerHTML,/data-bundle="bundle:front:y:1940:[^"]+" class="shared-bundle joining-bundle"/);
 const firstSlot=thirdRoute();
 send('pointermove',thirdTarget,1949,410);
 assert.notEqual(thirdRoute(),firstSlot,'moving across the shared run must preview a different lane');
 assert.deepEqual(await readLeads(),beforeThird);
 const lastSlot=thirdRoute();
 send('pointerup',thirdTarget,1949,410);
 assert.equal(thirdRoute(),lastSlot,'release must retain the previewed lane');
 afterLeadDrag=await readLeads();
 assert.equal(new Set(afterLeadDrag.map(w=>w.points[0].leadMerge)).size,1);
 assert.deepEqual(afterLeadDrag.map(w=>w.points[1].x),[1940,1940,1940]);
 assert.match(canvas.innerHTML,/data-bundle="bundle:front:y:1940:/);

 // Select a shared run with a common bend and drag both wires by its handle.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:leads.slice(0,2).map(w=>({
  op:'update_wire',id:w.id,points:[[1990,360],[2090,360],[2090,230],[2200,230]]
    .map(([x,y])=>({type:'waypoint',x,y}))
 }))});
 const shared=canvas.innerHTML.match(/data-bundle="(bundle:front:x:360:[^"]+)"/);
 assert.ok(shared);
 const bundleTarget=new Element();bundleTarget.dataset.bundle=shared[1];
 send('pointerdown',bundleTarget,2030,360);
 send('pointerup',bundleTarget,2030,360);
 assert.match(canvas.innerHTML,/data-shared-corner="2090,360"/);
 const sharedHandle=new Element();sharedHandle.dataset.sharedCorner='2090,360';
 send('pointerdown',sharedHandle,2090,360);
 send('pointermove',sharedHandle,2120,360);
 send('pointerup',sharedHandle,2120,360);
 assert.ok((await readLeads()).slice(0,2).every(w=>w.points.some(p=>p.x===2120&&p.y===360)));

 // The box intersects the middles of two parallel wires, outside their board.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:leads.slice(0,2).map((w,i)=>({
  op:'update_wire',id:w.id,points:[[xs[i],60+i*15],[2180+i*10,60+i*15]]
   .map(([x,y])=>({type:'waypoint',x,y}))
 }))});
 const wireTargets=leads.slice(0,2).map(w=>{const element=new Element();element.dataset.wire=w.id;return element;});
 for(const fn of canvas.listeners.contextmenu||[])fn({...event,target:wireTargets[0],clientX:2050,clientY:60});
 assert.deepEqual(get('#canvas-menu').children.map(b=>b.textContent),['Add zip tie here']);
 send('pointerdown',wireTargets[0],2050,60);
 send('pointerup',wireTargets[0],2050,60);
 for(const fn of canvas.listeners.pointerdown||[])fn({...event,target:wireTargets[1],clientX:2050,clientY:75,shiftKey:true});
 assert.match(get('#inspector').innerHTML,/2 wires selected/);
 const empty=new Element();
 send('pointerdown',empty,2040,50);
 send('pointermove',empty,2060,80);
 send('pointerup',empty,2060,80);
 assert.match(get('#inspector').innerHTML,/2 wires selected/);
 for(const fn of canvas.listeners.contextmenu||[])fn({...event,target:empty,clientX:2050,clientY:60});
 const tie=get('#canvas-menu').children.find(b=>b.textContent==='Zip tie selected wires here');
 assert.ok(tie);
 for(const fn of tie.listeners.click||[])fn();
 assert.match(get('#status').textContent,/Zip tie added/);
 const tiedState=await window.FIRSTWiring.execute('wiring_get_project');
 const offBoardTie=tiedState.project.parts.find(p=>p.inlineConnector?.wireIds.includes(leads[0].id));
 assert.ok(offBoardTie.y<0);
 assert.deepEqual(new Set(offBoardTie.inlineConnector.wireIds),new Set(leads.slice(0,2).map(w=>w.id)));

 // Resizing a left edge leaves board and component origins in place.
 assert.match(canvas.innerHTML,/data-resize-board="lead-board" data-edge="left"/);
 const edge=new Element();edge.dataset={resizeBoard:'lead-board',edge:'left'};
 send('pointerdown',edge,1800,400);
 send('pointermove',edge,1770,400);
 send('pointerup',edge,1770,400);
 const resized=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 const resizedBoard=resized.boards.find(b=>b.id==='lead-board');
 assert.deepEqual([resizedBoard.x,resizedBoard.width,resizedBoard.outline[0][0]],[1800,630,-30]);
 assert.equal(resized.parts.find(p=>p.id==='lead-switch').x,100);


 // Left-click through overlapping trunks, then route from a bank as with a wire.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_board',id:'overlap-board',x:2400,y:600,width:450,height:300},
  ...[['lower-start',40,'right'],['lower-end',340,'left'],['upper-start',70,'right'],['upper-end',370,'left']].map(([id,x,face])=>
   ({op:'create_bank',id,board:'overlap-board',x,y:60,bank:{face}})),
  {op:'create_trunk',id:'lower-trunk',name:'Lower trunk',fromBank:'lower-start',toBank:'lower-end'},
  {op:'create_trunk',id:'upper-trunk',name:'Upper trunk',fromBank:'upper-start',toBank:'upper-end'}
 ]});
 const topTrunk=new Element();topTrunk.dataset.trunk='upper-trunk';
 send('pointerdown',topTrunk,2600,667.95);
 send('pointerup',topTrunk,2600,667.95);
 assert.match(get('#inspector').innerHTML,/value="Upper trunk"/);
 send('pointerdown',topTrunk,2600,667.95);
 send('pointerup',topTrunk,2600,667.95);
 assert.match(get('#inspector').innerHTML,/value="Lower trunk"/);
 const {matingPose,trunkLabelAnchor}=await import('../dist/harness-ui.js');
 const sourcePort=new Element();sourcePort.dataset={part:'lower-start',port:'trunk'};
 const atStart=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 const bankStart=matingPose(atStart,'lower-start').xy;
 send('pointerdown',sourcePort,...bankStart);
 send('pointerup',sourcePort,...bankStart);
 assert.match(get('#status').textContent,/route the trunk/);
 const coveredPort=new Element();coveredPort.dataset={part:'upper-start',port:'trunk'};
 send('pointerdown',coveredPort,2570,705);
 send('pointerdown',coveredPort,2650,780);
 const beforeReroute=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 const mate=matingPose(beforeReroute,'lower-end').xy;
 send('pointerdown',topTrunk,...mate);
 const afterReroute=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 assert.match(get('#status').textContent,/Trunk route updated/);
 assert.deepEqual(afterReroute.trunks.find(t=>t.id==='lower-trunk').points,[]);
 assert.deepEqual(afterReroute.trunks.find(t=>t.id==='upper-trunk'),beforeReroute.trunks.find(t=>t.id==='upper-trunk'));
 assert.match(get('#inspector').innerHTML,/data-route-trunk-from="lower-start"/);
 assert.match(get('#inspector').innerHTML,/data-route-trunk-from="lower-end"/);


 const lower=afterReroute.trunks.find(t=>t.id==='lower-trunk');
 // Move the overlapping banks aside for a clear, straight trunk.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'move_part',id:'upper-start',y:180},{op:'move_part',id:'upper-end',y:180}
 ]});
 const mid=canvas.innerHTML.match(/data-trunk-midpoint="(\d+)" data-x="([^"]+)" data-y="([^"]+)"/);
 assert.ok(mid);
 const [,trunkMidpoint,mx,my]=mid,midTarget=new Element();
 midTarget.dataset={trunkMidpoint,x:mx,y:my};
 send('pointerdown',midTarget,+mx,+my);
 for(const fn of canvas.listeners.pointerup||[])fn({...event,type:'pointerup',target:midTarget,clientX:+mx,clientY:+my});
 assertCornerOnTop('data-trunk-handle="0"');
 const trunkPin=new Element();trunkPin.dataset={trunkHandle:'0'};
 send('pointerdown',trunkPin,+mx,+my);
 send('pointermove',trunkPin,+mx,+my+30);
 send('pointerup',trunkPin,+mx,+my+30);
 const editedTrunk=(await liveProject()).trunks.find(t=>t.id===lower.id);
 assert.equal(editedTrunk.points.length,1);
 assert.ok(editedTrunk.points[0].explicit);
 assert.notEqual(editedTrunk.points[0].y,+my);
 pressKey('z',{metaKey:true});
 pressKey('z',{metaKey:true});
 pressKey('z',{metaKey:true});
 const initialLabel=trunkLabelAnchor(trunkRoute(afterReroute,lower),lower.labelPosition);
 const label=new Element();label.dataset={trunkLabel:lower.id,trunk:lower.id};
 send('pointerdown',label,...initialLabel);
 send('pointermove',label,initialLabel[0]+65,initialLabel[1]+45);
 send('pointerup',label,initialLabel[0]+65,initialLabel[1]+45);
 const labelMoved=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 const movedTrunk=labelMoved.trunks.find(t=>t.id===lower.id);
 assert.ok(movedTrunk.labelPosition.fraction>=0&&movedTrunk.labelPosition.fraction<=1);
 assert.notDeepEqual(trunkLabelAnchor(trunkRoute(labelMoved,movedTrunk),movedTrunk.labelPosition),initialLabel);
 assert.deepEqual(movedTrunk.points,lower.points);
 const rename=new Element();rename.dataset.field='name';rename.value='Front left swerve';
 for(const fn of get('#inspector').listeners.change||[])fn({target:rename});
 const renamed=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 assert.equal(renamed.trunks.find(t=>t.id===lower.id).name,'Front left swerve');
 assert.match(canvas.innerHTML,/Front left swerve · 0 pairs/);
 assert.deepEqual(renamed.trunks.find(t=>t.id==='upper-trunk'),beforeReroute.trunks.find(t=>t.id==='upper-trunk'));


 // A label can cover the bank mouth, and the matching bank may be on the
 // opposite face while the canvas is filtered to the front.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'move_part',id:'lower-end',side:'back'}]});
 get('#layer').value='front';
 for(const fn of get('#layer').listeners.change||[])fn({target:get('#layer')});
 const beforeCovered=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 const coveredStart=matingPose(beforeCovered,'lower-start').xy;
 assert.ok(canvas.innerHTML.lastIndexOf('data-port="trunk" data-part="lower-start"')>
  canvas.innerHTML.lastIndexOf('data-trunk-label="lower-trunk"'));
 send('pointerdown',label,...coveredStart);
 send('pointerup',label,...coveredStart);
 assert.match(get('#status').textContent,/route the trunk/);
 assert.match(get('#inspector').innerHTML,/data-finish-trunk-at="lower-end"/);
 assert.match(canvas.innerHTML,/class="port valid-target [^"]*" data-port="trunk" data-part="lower-end"/);
 send('pointerdown',topTrunk,2590,750);
 const finish=new Element();finish.button=true;finish.dataset.finishTrunkAt='lower-end';
 for(const fn of get('document').listeners.click||[])await fn({target:finish});
 const coveredDone=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 assert.match(get('#status').textContent,/Trunk route updated/);
 assert.deepEqual(coveredDone.trunks.find(t=>t.id===lower.id).points,[]);


 // Layout Check resolves diagnostics against the current device and port
 // labels even when an imported connection still has an older name.
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_part',id:'current-source',name:'Current source',type:'ethernet-switch',board:'overlap-board',x:30,y:210},
  {op:'add_part',id:'current-target',name:'Current target',type:'ethernet-switch',board:'overlap-board',x:290,y:210,side:'back'},
  {op:'connect',connection:{id:'stale-label',name:'Removed switch to old camera',from:{part:'current-source',port:'eth1'},to:{part:'current-target',port:'eth2'},kind:'ethernet'}},
  {op:'autoroute',wireIds:['stale-label']}
 ]});
 const checked=(await window.FIRSTWiring.execute('wiring_get_project')).issues.map(issue=>issue.message);
 assert.ok(checked.some(m=>/Current source \/ RJ45 1 → Current target \/ RJ45 2: Opposite-side/.test(m)));
 assert.ok(checked.every(m=>!m.includes('Removed switch to old camera')));

 const checks=get('#checks');
 const activateIssue=async (label,prefix='')=>{
  const row=[...checks.innerHTML.matchAll(/data-layout-issue="(\d+)"[^>]*>([^<]+)/g)]
   .find(([, ,message])=>message.includes(label)&&message.includes(prefix));
  assert.ok(row,`expected a clickable check for ${label}`);
  const button=new Element();button.button=true;button.dataset.layoutIssue=row[1];
  for(const fn of get('document').listeners.click||[])await fn({target:button});
  assert.ok(checks.innerHTML.includes(`data-layout-issue="${row[1]}" aria-pressed="true"`));
  return canvas.innerHTML.match(/<g class="issue-highlight"[^>]*>(.*?)<\/g>/)?.[1];
 };
 assert.match(await activateIssue('Current source / RJ45 1'),/<path d="M[^"]+ L[^"]+"/);

 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_part',id:'collision-copy',name:'Collision copy',type:'ethernet-switch',board:'overlap-board',x:30,y:210}
 ]});
 const overlapping=await activateIssue('Current source overlaps Collision copy');
 assert.equal((overlapping.match(/<path /g)||[]).length,2);

 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
  {op:'add_board',id:'simplify-board',x:4000,y:100,width:600,height:400},
  {op:'add_part',id:'simplify-a',name:'Simplify source',type:'ethernet-switch',board:'simplify-board',x:90,y:150,angle:90},
  {op:'add_part',id:'simplify-b',type:'ethernet-switch',board:'simplify-board',x:370,y:250,angle:270},
  {op:'connect',connection:{id:'simplify-wire',name:'Tight detour',from:{part:'simplify-a',port:'eth3'},to:{part:'simplify-b',port:'eth3'},kind:'ethernet'}},
  {op:'update_wire',id:'simplify-wire',bendRadius:100,points:[[4110,300],[4110,360],[4150,360],[4150,300]].map(([x,y])=>({type:'waypoint',x,y}))}
 ]});
 const tight=(await window.FIRSTWiring.execute('wiring_get_project')).project.wires.find(w=>w.name==='Tight detour');
 const detourHighlight=await activateIssue('bend(s) below the selected minimum radius.', 'Simplify source / RJ45 3');
 assert.match(detourHighlight,/<circle /);
 assert.match(get('#inspector').innerHTML,/Tight detour.*id="simplify-route"/s);
 assert.match(canvas.innerHTML,/data-handle=/);
 const simplify=new Element('simplify-route');simplify.button=true;
 for(const fn of get('document').listeners.click||[])await fn({target:simplify});
 const simplified=await window.FIRSTWiring.execute('wiring_get_project');
 assert.deepEqual(simplified.project.wires.find(w=>w.id===tight.id).points,[]);
 assert.ok(simplified.issues.every(issue=>!issue.message.includes('Simplify source')));
 for(const fn of get('document').listeners.keydown||[])fn({key:'z',metaKey:true,target:new Element(),preventDefault(){}});
 assert.deepEqual((await window.FIRSTWiring.execute('wiring_get_project')).project.wires.find(w=>w.id===tight.id).points,tight.points);

 const titleButton=new Element('project-name');titleButton.button=true;
 for(const fn of get('document').listeners.click||[])await fn({target:titleButton});
 assert.ok(get('#local-projects-dialog').open);
 assert.equal(get('#local-project-name').value,'Legacy design');
 assert.ok(get('#switch-local-project').hidden&&get('#create-local-project').hidden);
 const renameProject=()=>get('#local-projects-dialog').listeners.submit[0]({target:{id:'rename-local-project'},preventDefault(){}});
 get('#local-project-name').value='  ';
 renameProject();
 assert.ok(get('#local-projects-dialog').open);
 assert.equal(get('#project-name').textContent,'Legacy design');
 get('#local-project-name').value='  Swerve / 2027: Alpha  ';
 renameProject();
 assert.equal(get('#project-name').textContent,'Swerve / 2027: Alpha');
 assert.equal(JSON.parse(prefs.get('fw-projects')).projects[0].project.name,get('#project-name').textContent);
 const beforeExport=canvas.getAttribute('viewBox');
 const saveProject=new Element('save-project');saveProject.button=true;
 let exportedDrawing,download;
 document.createElementNS=(namespace,tag)=>Object.assign(new Element(tag),{namespaceURI:namespace,prepend(...nodes){this.children.unshift(...nodes);}});
 document.createElement=tag=>Object.assign(new Element(tag),{click(){download=this;}});
 get('link[rel="stylesheet"]').href='https://local.test/style.css';
 globalThis.fetch=async()=>({ok:true,text:async()=>'.board-shape{fill:#223344}'});
 globalThis.XMLSerializer=class{serializeToString(svg){exportedDrawing=svg;return '<svg/>';}};
 for(const fn of get('document').listeners.click||[])await fn({target:saveProject});
 assert.equal(download.download,'Swerve - 2027- Alpha.svg');
 assert.equal(exportedDrawing.children.find(node=>node.id==='title').textContent,get('#project-name').textContent);
 assert.match(exportedDrawing.children.find(node=>node.id==='style').textContent,/\.board-shape/);
 const metadata=exportedDrawing.children.find(node=>node.getAttribute('id')==='first-wiring-project');
 assert.deepEqual(JSON.parse(metadata.textContent),(await window.FIRSTWiring.execute('wiring_get_project')).project);
 assert.match(exportedDrawing.innerHTML,/class="board-shape/);
 assert.doesNotMatch(exportedDrawing.innerHTML,/data-handle=|class="issue-highlight"/);
 const [left, ,width]=exportedDrawing.getAttribute('viewBox').split(' ').map(Number);
 assert.ok(left+width>=4600,'export includes the board outside the original viewport');
 assert.equal(canvas.getAttribute('viewBox'),beforeExport);
 globalThis.DOMParser=class{parseFromString(){
  return {documentElement:{localName:'svg',namespaceURI:'http://www.w3.org/2000/svg',
   children:[{localName:'metadata',id:metadata.getAttribute('id'),textContent:metadata.textContent}]}};
 }};
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{op:'remove_wire',id:tight.id}]});
 const projectInput=get('#project-file'),dialog=get('#confirm-dialog');
 projectInput.files=[{size:1024,text:async()=>'<svg/>'}];
 const opening=projectInput.listeners.change[0]({target:projectInput});
 await Promise.resolve();await Promise.resolve();
 assert.equal(dialog.open,true);
 dialog.returnValue='yes';dialog.close();
 await opening;
 assert.deepEqual((await window.FIRSTWiring.execute('wiring_get_project')).project.wires.find(w=>w.id===tight.id).points,tight.points);

 const picker=get('#local-projects-dialog'),designs=new Element('open-local-projects');
 designs.button=true;
 const openPicker=async()=>{for(const fn of get('document').listeners.click||[])await fn({target:designs});};
 const submit=targetId=>picker.listeners.submit[0]({target:{id:targetId},preventDefault(){}});
 await openPicker();
 assert.equal(picker.open,true);
 assert.equal(get('#switch-local-project').hidden,false);
 assert.equal(get('#create-local-project').hidden,false);
 get('#new-local-project-name').value='Practice robot';
 submit('create-local-project');
 const practiceDesign=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 assert.equal(practiceDesign.name,'Practice robot');
 assert.equal(practiceDesign.boards.length,1);
 assert.deepEqual(practiceDesign.parts,[]);
 await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[{
  op:'add_part',id:'practice-radio',type:'radio',board:practiceDesign.boards[0].id,x:25,y:25
 }]});
 await openPicker();
 get('#local-project-name').value='Practice spare';
 submit('rename-local-project');
 await openPicker();
 get('#local-project-choice').value='first-project';
 submit('switch-local-project');
 const restoredDesign=(await window.FIRSTWiring.execute('wiring_get_project')).project;
 assert.equal(restoredDesign.name,'Swerve / 2027: Alpha');
 assert.ok(restoredDesign.wires.some(w=>w.id===tight.id));
 assert.equal(get('#undo').disabled,true);
 const storedDesigns=JSON.parse(prefs.get('fw-projects'));
 assert.equal(storedDesigns.active,'first-project');
 assert.equal(storedDesigns.projects[1].project.name,'Practice spare');
 assert.equal(storedDesigns.projects[1].project.parts[0].id,'practice-radio');

 // Optional private SVG metadata fixture exercises the exact real PDH layout.
 if(process.env.ROUTE_SWERVE_FIXTURE){
  const {readFile}=await import('node:fs/promises');
  const fixture=await readFile(process.env.ROUTE_SWERVE_FIXTURE,'utf8');
  projectInput.files=[{size:fixture.length,text:async()=>fixture}];
  const importing=projectInput.listeners.change[0]({target:projectInput});
  await Promise.resolve();await Promise.resolve();
  dialog.returnValue='yes';dialog.close();await importing;
  const read=async()=> (await window.FIRSTWiring.execute('wiring_get_project')).project;
  const wires=(await read()).wires.filter(w=>w.from.part==='pdh-1'&&['ch20','ch21','ch22'].includes(w.from.port));
  assert.equal(wires.length,3);
  get('#grid').value='12.7';for(const fn of get('#grid').listeners.change||[])fn();
  const first=wires.find(w=>w.from.port==='ch20');
  const target=new Element();target.dataset.wire=first.id;
  send('pointerdown',target,235,129.7749);
  send('pointermove',target,235,123);
  assert.match(canvas.innerHTML,/class="shared-bundle joining-bundle"/);
  const preview=canvas.innerHTML.split(`data-wire="${first.id}"`)[1].match(/class="route-hit" d="([^"]+)"/)[1];
  send('pointermove',target,235,132);
  const moved=canvas.innerHTML.split(`data-wire="${first.id}"`)[1].match(/class="route-hit" d="([^"]+)"/)[1];
  assert.notEqual(moved,preview);
  send('pointerup',target,235,132);
  const merged=(await read()).wires.filter(w=>wires.some(o=>o.id===w.id));
  assert.equal(new Set(merged.map(w=>w.points[0]?.leadMerge)).size,1,JSON.stringify(merged.map(w=>({port:w.from.port,points:w.points.slice(0,4)}))));
  assert.ok(merged.every(w=>w.points.some(n=>n.y===127)));
  const imported=await read();
  const {endpoint}=await import('../dist/orthogonal.js');
  const {library}=await import('../dist/library.js');
  const {routePlan}=await import('../dist/routing.js');
  const candidate=imported.wires.find(w=>{
   if(w.kind!=='can'||w.harness)return false;
   const a=endpoint(imported,library,w.from),b=endpoint(imported,library,w.to);
   return a&&b&&routePlan(w,a.position,b.position,imported.boards,'front','front',{fromDirection:a.direction,toDirection:b.direction,grid:12.7}).runs[0]?.controlPoints.length===3;
  });
  assert.ok(candidate,'the supplied layout contains a single-bend lead');
  selectWire.dataset.chooseWire=candidate.id;
  for(const fn of get('document').listeners.click||[])await fn({target:selectWire});
  const match=[...canvas.innerHTML.matchAll(/data-mid-run="(\d+)" data-mid-segment="(\d+)" data-midpoint="(\d+)" data-x="([^"]+)" data-y="([^"]+)"/g)][0];
  assert.ok(match,'midpoint visible on a single bend');
  const [,midRun,midSegment,midpoint,x,y]=match,middle=new Element();
  middle.dataset={midRun,midSegment,midpoint,x,y};
  send('pointerdown',middle,+x,+y);
  // Move into the clear corridor to the left of the Pigeon housing.
  send('pointermove',middle,+x-20,+y-7);
  send('pointerup',middle,+x-20,+y-7);
  const edited=(await read()).wires.find(w=>w.id===candidate.id);
  assert.notDeepEqual(edited.points,candidate.points,'midpoint drag commits a changed route');
  assert.equal(edited.points.length,candidate.points.length+1,'midpoint adds one explicit point');
  const after=[...canvas.innerHTML.matchAll(/data-mid-run="(\d+)" data-mid-segment="(\d+)" data-midpoint="(\d+)" data-x="([^"]+)" data-y="([^"]+)"/g)][0];
  assert.ok(after,JSON.stringify({edited,midpoint:[x,y],candidate}));
  const clickTarget=new Element();
  clickTarget.dataset={midRun:after[1],midSegment:after[2],midpoint:after[3],x:after[4],y:after[5]};
  send('pointerdown',clickTarget,+after[4],+after[5]);
  for(const fn of canvas.listeners.pointerup||[])fn({...event,type:'pointerup',target:clickTarget,clientX:+after[4],clientY:+after[5]});
  const clicked=(await read()).wires.find(w=>w.id===candidate.id);
  assert.notDeepEqual(clicked.points,edited.points,'clicking a visible midpoint inserts an editable point');

  // Check CAN labels and migration against all four real swerve modules.
  const {canCapabilities}=await import('../dist/can-devices.js');
  const actual=await read(),addressable=actual.parts.filter(p=>canCapabilities(library[p.type],p.type).addressable);
  const pdh=addressable.find(p=>p.id==='pdh-1'),motors=addressable.filter(p=>p.type==='catalog-kraken-x60');
  assert.equal(pdh.canId,1);
  assert.equal(motors.length,8);
  assert.equal(new Set(motors.map(p=>p.canBus)).size,1);
  assert.match(motors[0].canBus,/CAN 2/i);
  assert.match(pdh.canBus,/CAN 0/i);
  const badgeBoxes=[...canvas.innerHTML.matchAll(/data-can-id="([^"]+)"[^>]*>.*?<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g)].map(m=>({id:m[1],x:+m[2],y:+m[3],w:+m[4],h:+m[5]}));
  assert.equal(badgeBoxes.length,addressable.length);
  for(const [i,a] of badgeBoxes.entries())assert.ok(badgeBoxes.slice(i+1).every(b=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y));
  const motorBadge=new Element();motorBadge.dataset.canId=motors[0].id;
  send('pointerdown',motorBadge,400,400);
  assert.equal(get('#can-id-editor').open,true);
  get('#can-id-input').value='17';get('#can-id-form').listeners.submit[0]({preventDefault(){}});
  assert.equal((await read()).parts.find(p=>p.id===motors[0].id).canId,17);
  const last=actual.parts.find(p=>p.type==='catalog-kraken-x60'&&p.id.endsWith('copy-2')&&!actual.wires.some(w=>[w.from,w.to].some(e=>e.part===p.id&&e.port==='can')));
  assert.ok(last,'last motor has an unused CAN port');
  await window.FIRSTWiring.execute('wiring_apply_actions',{actions:[
   {op:'add_part',id:'qa-terminator',type:'can-termination-resistor',board:last.board,x:150,y:150},
   {op:'connect',connection:{id:'qa-termination',name:'QA resistor',kind:'can',from:{part:last.id,port:'can'},to:{part:'qa-terminator',port:'can'}}},
   {op:'autoroute',wireIds:['qa-termination']}
  ]});
  const terminated=await read(),resistor=terminated.parts.find(p=>p.id==='qa-terminator'),board=terminated.boards.find(b=>b.id===resistor.board);
  const circuit=terminated.wires.find(w=>w.id==='qa-termination');assert.ok(circuit&&!circuit.routeFailed);
  const markup=canvas.innerHTML.split('data-wire="qa-termination"')[1].split('data-wire=')[0];
  const traces=[...markup.matchAll(/<polyline class="conductor" points="([^"]+)"/g)].slice(0,2).map(m=>m[1].split(' ').at(-1).split(',').map(Number));
  assert.deepEqual(traces,[[board.x+150,board.y+152],[board.x+160,board.y+152]]);
  assert.doesNotMatch(canvas.innerHTML,/data-can-id="qa-terminator"/);


 }


});
