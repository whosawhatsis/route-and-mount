const encoder=new TextEncoder(),decoder=new TextDecoder();
export const base64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
export const fromBase64=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const base64url=bytes=>base64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
export const hash=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)));

export function githubSessions(secret){
 const key=async()=>crypto.subtle.importKey('raw',await hash('first-wiring-github-session\0'+secret),'AES-GCM',false,['encrypt','decrypt']);
 // Separate associated data prevents an OAuth payload being read as a session.
 return {
  async seal(type,value){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(type)},await key(),encoder.encode(JSON.stringify(value)));
   return base64url(new Uint8Array([...iv,...new Uint8Array(encrypted)]));
  },
  async open(type,value){
   if(!value)return null;
   try{
    const bytes=fromBase64(value),iv=bytes.slice(0,12);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(type)},await key(),bytes.slice(12));
    const decoded=JSON.parse(decoder.decode(data));
    return decoded.expires>Date.now()?decoded:null;
   }catch{return null;}
  }
 };
}
