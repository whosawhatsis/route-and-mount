// Visual helix projected onto a polyline. This does not change physical cut lengths.
const MAX_INPUT=20000,MAX_GENERATED=100000;
const fail=m=>{throw new Error(m);};
const finite=(v,name,{positive=false}={})=>{if(typeof v!=='number'||!Number.isFinite(v)||(positive?v<=0:v<0))fail(`${name} must be a finite ${positive?'positive':'non-negative'} number.`);return v;};
const unit=(x,y)=>{const m=Math.hypot(x,y);return m?[x/m,y/m]:[0,0];};
export function twistedPairGeometry(samples,options={}){
 if(!Array.isArray(samples)||samples.length>MAX_INPUT)fail('Twisted pair requires an array of at most20000 route samples.');
 const offset=finite(options.offset??1,'Strand offset'),nominalPitch=finite(options.pitch??12,'Twist pitch',{positive:true}),step=finite(options.maxStep??1.5,'Maximum sample step',{positive:true});
 const window=finite(options.windowHalfWidth??options.window??nominalPitch/8,'Crossing window');
 const points=[];
 for(const p of samples){if(!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>1e9||Math.abs(p[1])>1e9)fail('Route samples require finite XY coordinates within ±1e9.');const prior=points.at(-1);if(!prior||p[0]!==prior[0]||p[1]!==prior[1])points.push([p[0],p[1]]);}
 if(points.length<2)return{traces:[points.map(p=>[...p]),points.map(p=>[...p])],crossings:[]};
 const ends=[0],directions=[];
 for(let i=1;i<points.length;i++){const x=points[i][0]-points[i-1][0],y=points[i][1]-points[i-1][1];const next=ends.at(-1)+Math.hypot(x,y);if(next<=ends.at(-1))fail('Route samples exceed supported arc-length precision.');ends.push(next);directions.push(unit(x,y));}
 const length=ends.at(-1),straight=options.straightEnds;
 const start=straight?Math.min(length/4,finite(straight[0],'Straight start')):0;
 const end=straight?length-Math.min(length/4,finite(straight[1],'Straight end')):length;
 const pitch=straight?(end-start)/Math.max(1,Math.round((end-start)/nominalPitch)):nominalPitch;
 const quarter=pitch/4,half=pitch/2;

 if(!Number.isFinite(length))fail('Route length exceeds supported finite geometry.');
 const count=end-start<quarter?0:Math.floor((end-start-quarter)/half)+1,steps=Math.ceil(length/step);
 if(!Number.isSafeInteger(count)||!Number.isSafeInteger(steps)||steps+points.length+3*count+2>MAX_GENERATED)fail('Twisted pair would generate more than100000 samples; increase pitch or sample step.');
 const crossings=Array.from({length:count},(_,i)=>{const distance=start+quarter+i*half;return{distance,over:i%2,index:0,fromIndex:0,toIndex:0,fromDistance:Math.max(start,distance-window),toDistance:Math.min(end,distance+window)};});
 const cuts=new Set(straight?[...ends,start,end]:ends);
 for(let i=0;i<=steps;i++)cuts.add(i===steps?length:Math.min(length,i*step));
 for(const c of crossings){cuts.add(c.distance);cuts.add(c.fromDistance);cuts.add(c.toDistance);}
 const distances=[...cuts].sort((a,b)=>a-b);
 if(distances.length>MAX_GENERATED)fail('Twisted pair exceeds100000 generated samples.');
 const indices=new Map(distances.map((d,i)=>[d,i]));
 for(const c of crossings){c.index=indices.get(c.distance);c.fromIndex=indices.get(c.fromDistance);c.toIndex=indices.get(c.toDistance);delete c.fromDistance;delete c.toDistance;}
 const vertexNormals=points.map((_,i)=>{let t=i===0?directions[0]:i===points.length-1?directions.at(-1):unit(directions[i-1][0]+directions[i][0],directions[i-1][1]+directions[i][1]);if(!t[0]&&!t[1])t=directions[Math.min(i,directions.length-1)];return[-t[1],t[0]];});
 const vertexIndex=new Map(ends.map((d,i)=>[d,i])),traces=[[],[]];let segment=0;
 for(const distance of distances){while(segment<directions.length-1&&distance>=ends[segment+1])segment++;
  const a=points[segment],b=points[segment+1],fraction=(distance-ends[segment])/(ends[segment+1]-ends[segment]),x=a[0]+(b[0]-a[0])*fraction,y=a[1]+(b[1]-a[1])*fraction;
  const vertex=vertexIndex.get(distance),normal=vertex===undefined?[-directions[segment][1],directions[segment][0]]:vertexNormals[vertex];
  let phase=Math.cos(2*Math.PI*(Math.max(start,Math.min(end,distance))-start)/pitch);if(Math.abs(phase)<1e-12)phase=0;
  const amount=offset*phase;traces[0].push([x+normal[0]*amount,y+normal[1]*amount]);traces[1].push([x-normal[0]*amount,y-normal[1]*amount]);
 }
 return{traces,crossings};
}
