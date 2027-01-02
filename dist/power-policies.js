// Checked 2026-12-04. Published 2026 rules are NOT assertions of 2027 legality.
export const policySources={
 manual2026:'https://firstfrc.blob.core.windows.net/frc2026/Manual/HTML/2026GameManual.htm',
 preview2027:'https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2',
 productionSystemcore:'https://www.firstinspires.org/community-blog/control-system-update-first-tech-challenge-edition',
 availabilitySystemcore:'https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability',
 radioVendor:'https://frc-radio.vivid-hosting.net/overview/wiring-your-radio',
 radioV2:'https://wcproducts.com/products/frc-radio-v2',
 wiring:'https://docs.wpilib.org/en/latest/docs/zero-to-robot/step-1/intro-to-frc-robot-wiring.html'
};
export const policyRecipes=[
 {id:'vh109-direct-2026',season:2026,status:'rule',title:'VH-109 direct protected DC feed',targetTypes:['radio','catalog-vh-109-radio-v1-5'],targetPort:'power',kind:'power',sourceRole:'protected-output',sourceNonSwitched:true,breakerAmps:10,dedicated:true,awg:'18',awgBasis:'WPILib wiring example',required:true,default:true,source:policySources.manual2026,rule:'R616-A, R617',note:'Direct PD power or passive injection into RIO, or both. Shared PDP1 VRM/PCM terminals may use20A and share with one PCM.',exceptions:[{sourceType:'catalog-power-distribution-panel',sourcePorts:['aux-vrm','aux-pcm'],breakerAmps:20,allowSharedLoadType:'pcm',sharedFuse:'aux-20A'}],alternatives:[{targetPort:'eth',method:'passive-poe',requires:'Passive injector/cable connected directly to protected PD output'}]},
 {id:'vh109-2027-planning',season:2027,status:'pending',title:'Radio direct DC planning feed',targetTypes:['radio','catalog-vh-109-radio-v1-5','catalog-vh-109-radio-v2'],targetPort:'power',kind:'power',sourceRole:'protected-output',sourceNonSwitched:true,breakerAmps:10,dedicated:true,awg:'18',required:false,default:true,source:policySources.preview2027,referenceRules:['R616','R617'],note:'Carries forward the2026 direct-feed design for planning.2027 power rules were not finalized in the published previews; verify at Kickoff. V2 active-PoE capability does not itself establish competition legality.'},
 {id:'systemcore-production-input',season:2027,status:'vendor-guidance',title:'Systemcore production power connector',targetTypes:['systemcore','catalog-systemcore-2-gb'],targetPort:'bridge',kind:'power',required:true,source:policySources.productionSystemcore,note:'Production Systemcore uses the Bridge Molex Micro-Fit+ for power. Separate alpha Weidmuller POWER input was removed. Do not use the June2025 alpha power connector as a production anchor.'},
 {id:'systemcore-feed-planning',season:2027,status:'pending',title:'Systemcore protected feed planning default',targetTypes:['systemcore','catalog-systemcore-2-gb'],targetPort:'bridge',kind:'power',sourceRole:'protected-output',sourceNonSwitched:true,breakerAmps:10,dedicated:true,awg:'18',required:false,default:true,source:policySources.preview2027,note:'10A dedicated unswitched PD feed is a provisional prototype design choice, not a verified Systemcore rule or vendor fuse specification.2026 R615 applies to roboRIO only. Confirm2027 manual and production cable/pinout.'},
 {id:'vh109-v1-rpm-warning',season:null,status:'vendor-guidance',title:'VH-109 V1/V1.5 power-source compatibility',targetTypes:['radio','catalog-vh-109-radio-v1-5'],source:policySources.radioVendor,required:false,default:false,note:'Dual DC/PoE feeds require the same source and voltage. Do not combine REV RPM18V with12VDC, or RPM with enabled downstream PoE. AUX1/AUX2 passive PoE is disabled by default.'},
 {id:'vh109-v2-capability',season:2027,status:'vendor-guidance',title:'Radio V2 electrical capability',targetTypes:['catalog-vh-109-radio-v2'],source:policySources.radioV2,required:false,default:false,note:'Vendor specifies4.5–60VDC input,802.3at input on ROBOT and802.3at AUX1/AUX2 outputs when powered at12VDC. Capability is not a rule mandate or legal power recipe.'}
];
export const powerPolicyAsOf='2026-12-04';

// Add logical feeds only: assignment belongs to the explicit Autoroute action.
export function prepopulatePower(project,library){
 const distro=project.parts.find(p=>['pdh','catalog-power-distribution-panel'].includes(p.type));
 if(!distro)return project;
 const season=project.season??2027;
 for(const target of project.parts){
  const recipe=policyRecipes.find(r=>r.default&&r.season===season&&r.targetTypes.includes(target.type));
  if((project.externalConnections||[]).some(s=>s.kind==='power'&&s.local.part===target.id))continue;
  if(!recipe||!library[target.type].ports.some(p=>p.id===recipe.targetPort))continue;
  if(project.wires.some(w=>w.kind==='power'&&[w.from,w.to].some(e=>e.part===target.id&&(e.port===recipe.targetPort||e.port==='power'))))continue;
  let n=1;while(project.wires.some(w=>w.id===`required-power-${target.id}-${n}`))n++;
  project.wires.push({id:`required-power-${target.id}-${n}`,name:`${target.name} power`,kind:'power',awg:recipe.awg,breakerAmps:recipe.breakerAmps,slack:50,from:{part:distro.id},fromClass:{part:distro.id,class:'protected-unswitched'},to:{part:target.id,port:recipe.targetPort},points:[],breaks:[],policy:{id:recipe.id,status:recipe.status,season,source:recipe.source,note:recipe.note}});
 }
 return project;
}
