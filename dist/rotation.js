export const rotationRingRadius=(width,height)=>Math.max(30,Math.hypot(width,height)/2+20);
export function rotationAtPointer(center,pointer,radius){
 if(![...center,...pointer,radius].every(Number.isFinite)||radius<=0)throw Error('Rotation needs finite coordinates and a positive ring radius.');
 const distance=Math.hypot(pointer[0]-center[0],pointer[1]-center[1]),step=distance<=radius+1e-6?45:1;
 const raw=Math.atan2(pointer[1]-center[1],pointer[0]-center[0])*180/Math.PI+90;
 return{angle:((Math.round(raw/step)*step)%360+360)%360,step};
}
export const nextRotationSnap=angle=>((Math.floor(angle/45+1e-8)+1)*45%360+360)%360;
