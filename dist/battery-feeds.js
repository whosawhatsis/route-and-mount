export const batteryConnectorGauges={'battery-sb50':'6','battery-sb120':'4'};
const breaker=part=>part&&(part.type==='breaker'||part.type.startsWith('catalog-120a-main-breaker-'));
const roles=part=>part.breakerTerminals==='in-is-line'?{line:'in',load:'out'}:
 part.breakerTerminals==='out-is-line'?{line:'out',load:'in'}:{};
const find=(project,end)=>project.parts.find(p=>p.id===end?.part);

export function batteryEndpointError(project,a,b){
 const partA=find(project,a),partB=find(project,b);
 const [source,target,part]=batteryConnectorGauges[partA?.type]?[a,b,partB]:
  batteryConnectorGauges[partB?.type]?[b,a,partA]:[];
 if(!source){
  const [inlet,other]=a?.port==='battery-positive'?[a,b]:b?.port==='battery-positive'?[b,a]:[];
  const feed=find(project,other);
  if(inlet&&(!breaker(feed)||roles(feed).load&&other.port!==roles(feed).load))
   return 'Route distribution positive from the main breaker LOAD terminal.';
  return null;
 }
 if(source.port==='positive'){
  if(!breaker(part)||roles(part).line&&target.port!==roles(part).line)return 'Route battery positive to the main breaker LINE terminal.';
 }else if(source.port==='negative'&&target.port!=='battery-negative'){
  return 'Route battery negative directly to the power distribution negative terminal.';
 }
 return null;
}

export function batteryFeed(project,wire){
 const ends=[wire.from,wire.to],parts=ends.map(e=>find(project,e));
 const source=parts.findIndex(p=>batteryConnectorGauges[p?.type]);
 if(source!==-1)return {awg:batteryConnectorGauges[parts[source].type],color:ends[source].port==='negative'?'#18212b':'#ed625e'};
 const bd=parts.findIndex(breaker);
 if(bd===-1||ends[1-bd]?.port!=='battery-positive')return null;
 const incoming=project.wires.find(w=>[w.from,w.to].some((e,i,list)=>
  e.part===parts[bd].id&&e.port!==ends[bd].port&&list[1-i].port==='positive'&&batteryConnectorGauges[find(project,list[1-i])?.type]));
 if(!incoming)return {awg:'6',color:'#ed625e'};
 return batteryFeed(project,incoming);
}

export function applyBatteryFeed(project,wire){
 const feed=batteryFeed(project,wire);
 if(!feed)return;
 if(wire.awg!==feed.awg){delete wire.od;delete wire.bendRadius;}
 wire.awg=feed.awg;wire.construction='single';wire.colors=[feed.color];
}
