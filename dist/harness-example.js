import {library} from './library.js?v=12';
import {rectangle} from './geometry.js?v=12';
import {buildConnections} from './connections.js?v=12';
import {createConnectorBank,createTrunk} from './harness.js?v=14';
import {prepopulatePower} from './power-policies.js?v=12';
export function makeHarnessExample(){
 let p={version:2,name:'Removable Powerpole trunk',boards:[{id:'power-board',name:'Power & control',shape:'rectangle',x:0,y:0,width:500,height:400,thickness:3.2,outline:rectangle(500,400),holes:[]},{id:'mechanism-board',name:'Replaceable mechanism board',shape:'rectangle',x:600,y:0,width:450,height:400,thickness:3.2,outline:rectangle(450,400),holes:[]}],parts:[],wires:[]};
 const part=(id,type,name,board,x,y,angle=0)=>p.parts.push({id,type,name,board,x,y,angle,side:'front'});
 part('pdh','pdh','Power distribution','power-board',70,175);part('core','systemcore','Systemcore','power-board',65,35);part('radio','radio','Field radio','mechanism-board',210,45);
 for(let i=0;i<4;i++)part('motor-'+(i+1),'sparkmax',['Intake','Indexer','Shooter','Climber'][i],'mechanism-board',100+75*i,240,90);
 const requests=[];for(let i=1;i<=4;i++)requests.push({id:'motor-power-'+i,name:p.parts.find(p=>p.id==='motor-'+i).name+' power',from:'pdh.@high-current',to:'motor-'+i+'.power',kind:'power',awg:'12',breakerAmps:40});
 requests.push({id:'radio-power',name:'Radio power',from:'pdh.@protected-unswitched',to:'radio.power',kind:'power',awg:'18',breakerAmps:10},{id:'mechanism-can',name:'Mechanism CAN',from:'core.can0',to:'motor-1.can',kind:'can',awg:'22'});
 for(let i=1;i<4;i++)requests.push({name:'Local CAN '+i,from:'motor-'+i+'.can',to:'motor-'+(i+1)+'.can',kind:'can',awg:'22'});
 requests.push({name:'Radio network (separate cable)',from:'core.eth',to:'radio.eth',kind:'ethernet',awg:'24'});
 p=buildConnections(p,library,requests,{assign:false}).project;prepopulatePower(p,library);
 p=createConnectorBank(p,{id:'bank-power',name:'Power board bulkhead',board:'power-board',x:450,y:70,bank:{face:'right',slots:[]}}).project;
 p=createConnectorBank(p,{id:'bank-mechanism',name:'Mechanism board bulkhead',board:'mechanism-board',x:15,y:70,bank:{face:'left',slots:[]}}).project;
 return createTrunk(p,{id:'service-trunk',name:'Replaceable mechanism trunk',fromBank:'bank-power',toBank:'bank-mechanism',wireIds:['motor-power-1','motor-power-2','motor-power-3','motor-power-4','radio-power','mechanism-can'],lengthMM:750,slack:50}).project;
}
