const edges=['top','bottom','left','right'];
const text=(v,label,max=80)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error(`${label} must contain 1–${max} printable characters.`);return v;};
function switchDefinition(part={}){
 const c={portCount:5,portEdge:'top',voltageLabel:'12 V',powerConnector:'WAGO',...(part.switch||{})},w=part.w??100,h=part.h??60;
 if(part.switch!==undefined&&(!part.switch||typeof part.switch!=='object'||Array.isArray(part.switch)))throw Error('Switch configuration must be an object.');
 if(!Number.isInteger(c.portCount)||c.portCount<2||c.portCount>32)throw Error('Ethernet switch needs 2–32 RJ45 ports.');if(!edges.includes(c.portEdge))throw Error('Choose a switch port edge: top, bottom, left or right.');
 for(const [label,value] of [['Width',w],['Height',h]])if(!Number.isFinite(value)||value<5||value>5000)throw Error(`${label} must be 5–5,000 mm.`);
 text(c.voltageLabel,'Supply label');text(c.powerConnector,'Power connector');if(part.name!==undefined)text(part.name,'Switch name',120);
 const vertical=['left','right'].includes(c.portEdge),normals={top:[0,-1],bottom:[0,1],left:[-1,0],right:[1,0]},normal=normals[c.portEdge],ports=[];
 for(let i=1;i<=c.portCount;i++){const span=(vertical?h:w)*i/(c.portCount+1),x=vertical?(c.portEdge==='left'?0:w):span,y=vertical?span:(c.portEdge==='top'?0:h);ports.push({id:'eth'+i,label:'RJ45 '+i,kind:'ethernet',protocol:'ethernet',role:'bidirectional',equivalenceGroup:'lan',connector:'RJ45',conductors:8,x,y,dx:normal[0],dy:normal[1]});}
 const power={id:'power',label:`${c.voltageLabel} power input · ${c.powerConnector}`,kind:'power',role:'input',conductors:2,connector:c.powerConnector,connectorFamily:'user-specified',voltageLabel:c.voltageLabel,x:vertical?(c.portEdge==='left'?w:0):w/2,y:vertical?h/2:(c.portEdge==='top'?h:0),dx:-normal[0],dy:-normal[1]};ports.push(power);
 return{name:'Configurable Ethernet switch',short:'Ethernet switch',maker:'User configured',category:'Networking',color:'#75b2d3',w,h,outline:[[0,0],[w,0],[w,h],[0,h]],ports,connectionClasses:[{id:'lan',label:'Equivalent LAN ports',kind:'ethernet',exclusive:true,ports:ports.filter(p=>p.kind==='ethernet').map(p=>p.id)}],canAddressable:false,generic:false,customizable:true,supplemental:true,verifiedEnvelope:false,verifiedPorts:false,accuracy:'User-configured schematic envelope and connector spacing; provisional, not vendor CAD',provenance:'Port count, edge, envelope and supply label are user planning inputs. No PoE capability, input voltage range, connector rating or electrical approval is inferred.',switch:{...c}};
}
export const customParts={'ethernet-switch':switchDefinition()};
export function rawDefinition(part,library){return part.type==='ethernet-switch'?switchDefinition(part):library[part.type];}
