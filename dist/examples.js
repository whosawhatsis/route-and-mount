import {basicSwerve} from './basic-swerve.js?v=1';
import {policyRecipes} from './power-policies.js?v=12';
import {library,demo} from './library.js?v=73';
import {rectangle} from './geometry.js?v=63';
import {buildConnections,reassignClassOutputs} from './connections.js?v=55';
import {autorouteProject} from './orthogonal.js?v=65';

export function makeExample(kind='dense',route=true){
 if(kind==='basic-swerve')return{project:basicSwerve(),report:{routed:[],failed:[]}};
 if(kind==='starter')return{project:demo(),report:{routed:[],failed:[]}};
 if(!['dense','split-dense'].includes(kind))throw Error('Unknown example.');
 const split=kind==='split-dense',main={id:'main',name:split?'Power & motor panel':'Dense electronics panel',shape:'rectangle',x:0,y:0,width:split?457.2:610,height:457.2,thickness:3.2,outline:rectangle(split?457.2:610,457.2),holes:[]};
 const control=split?{id:'control',name:'Control & communications',shape:'rectangle',x:492.2,y:0,width:254,height:457.2,thickness:3.2,outline:rectangle(254,457.2),holes:[]}:main;
 const p={version:2,name:split?'Dense split-board assembly':'Dense 24 × 18 in layout',boards:split?[main,control]:[main],parts:[],wires:[]};
 const add=(id,type,name,x,y,angle=0,board=main.id)=>{const d=library[type];if(!d)throw Error('Example needs '+type);p.parts.push({id,type,name,board,x:x+(angle===90?d.h:0),y,angle,side:'front'});};
 if(split){add('pdh','pdh','Power distribution',155,145);add('core','systemcore','SystemCore',50,35,0,control.id);add('radio','radio','Field radio',60,135,0,control.id);add('rpm','rpm','Radio power module',35,225,0,control.id);add('ph','ph','Pneumatic hub',130,230,0,control.id);add('breaker','breaker','Main breaker',20,25);add('canivore','canivore','CANivore',20,90);}
 else{add('pdh','pdh','Power distribution',164.6,162.7);add('core','systemcore','SystemCore',25,30);add('radio','radio','Field radio',450,25);add('rpm','rpm','Radio power module',470,100);add('ph','ph','Pneumatic hub',470,182.7);add('breaker','breaker','Main breaker',210,10);add('canivore','canivore','CANivore',320,17.3);}
 for(let i=0;i<8;i++)add('spark-'+(i+1),'sparkmax',['Drive FL','Steer FL','Drive FR','Steer FR','Drive RL','Steer RL','Drive RR','Steer RR'][i],(split?25:45)+(split?51:64)*i-(split||i!==0?0:12.7),split?335:i===0?345.4:320,90);
 const flex=split?[[200,35],[300,35],[20,160],[20,240]]:[[197.3,75],[358.1,75],[17.3,185.4],[30,240]];
 flex.forEach(([x,y],i)=>add('flex-'+(i+1),'sparkflex',['Intake','Indexer','Shooter','Climber'][i],x,y));
 add('exit-drive','exit','Drivetrain harness exit',split?45:110,split?350:130,0,split?control.id:main.id);
 add('exit-arm','exit','Mechanism harness exit',split?125:135.4,split?350:184.6,0,split?control.id:main.id);
 const req=[];const connection=(name,from,to,kind,awg)=>req.push({name,from,to,kind,awg,...(kind==='power'?{breakerAmps:awg==='12'?40:10}:{})});
 for(const part of p.parts.filter(x=>x.type==='sparkmax'||x.type==='sparkflex'))connection(part.name+' power',{part:'pdh',class:'high-current'},{part:part.id,port:'power'},'power','12');
 connection('SystemCore power',{part:'pdh',class:'protected-unswitched'},{part:'core',port:'bridge'},'power','18');
 connection('Radio power input',{part:'pdh',class:'protected-unswitched'},{part:'radio',port:'power'},'power','18');
 connection('Pneumatics power',{part:'pdh',class:'high-current'},{part:'ph',port:'power'},'power','18');
 connection('CANivore power',{part:'pdh',class:'high-current'},{part:'canivore',port:'power'},'power','18');
 connection('Radio Ethernet',{part:'core',port:'eth'},{part:'radio',port:'eth'},'ethernet','24');
 let prev={part:'core',port:'can0'};for(let i=1;i<=8;i++){const to={part:'spark-'+i,port:'can'};connection('Drivetrain CAN '+i,prev,to,'can','22');prev=to;}
 prev={part:'core',port:'can1'};for(let i=1;i<=4;i++){const to={part:'flex-'+i,port:'can'};connection('Mechanism CAN '+i,prev,to,'can','22');prev={part:'flex-'+i,port:library.sparkflex.ports.some(p=>p.id==='can-out')?'can-out':'can'};}
 connection('Distribution CAN',{part:'core',port:'can4'},{part:'pdh',port:'can'},'can','22');
 connection('Pneumatic CAN',{part:'core',port:'can3'},{part:'ph',port:'can'},'can','22');
 const built=buildConnections(p,library,req,{assign:false});
 for(const w of built.project.wires){const target=built.project.parts.find(p=>p.id===w.to.part),recipe=policyRecipes.find(r=>r.default&&r.season===2027&&r.targetTypes.includes(target?.type)&&r.targetPort===w.to.port);if(recipe)w.policy={id:recipe.id,status:recipe.status,season:2027,source:recipe.source,note:recipe.note};}
 if(split){const c=built.project.parts.find(p=>p.id==='canivore');c.side='back';const w=built.project.wires.find(w=>w.to.part===c.id);w.points=[{type:'via',board:'main',x:105,y:120,diameter:12}];}
 const routed=route?autorouteProject(reassignClassOutputs(built.project,library).project,library,{clearance:2,bundle:true}):{project:built.project,report:{routed:[],failed:[]}};
 return{...routed,assignment:built.report};
}
