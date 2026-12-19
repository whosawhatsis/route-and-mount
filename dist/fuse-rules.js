// Published 2026 R622 Table 8-4; 2027 rules are not yet published.
export const gaugeSource='https://firstfrc.blob.core.windows.net/frc2026/Manual/HTML/2026GameManual.htm';
export function minimumGauge(amps,protection='breaker'){
 const a=Number(amps);if(!Number.isFinite(a)||a<=0||a>40)return null;
 return a>30?12:a>20?14:protection==='fuse'?(a>10?18:22):(a>5?18:22);
}
export function protectionType(type,port=''){return /mpm|mini-power/.test(type)||(type==='pdh'&&/^ch2[0-3]$/.test(port))||(type==='catalog-power-distribution-panel'&&/^aux-/.test(port))||/^protected/.test(port)?'fuse':'breaker';}
export function gaugeAllowed(awg,amps,protection){const max=minimumGauge(amps,protection);return max===null||Number(awg)<=max;}
export function selectFuse(wire,amps,protection='breaker'){const max=minimumGauge(amps,protection);if(max===null)throw Error('Choose protection between 1 and 40 A.');wire.breakerAmps=Number(amps);wire.awg=String(max);delete wire.od;delete wire.bendRadius;return wire;}
const mini={5:['Tan','#c9ac7b'],10:['Red','#df4941'],15:['Blue','#3978c9'],20:['Yellow','#efcf43'],25:['Clear','#e8eced'],30:['Green','#459c65']};
const rev={10:['Red','#df4941'],20:['Yellow','#efcf43'],30:['Green','#459c65'],40:['Orange','#ef8c35']};
export function fuseAppearance(amps,protection='breaker'){const value=(protection==='fuse'?mini:rev)[Number(amps)];return{label:`${amps}A`,name:value?.[0]||'Unspecified color',color:value?.[1]||'#c2c8d0',verified:!!value};}
