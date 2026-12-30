const pagesOrigin='https://whosawhatsis.github.io';
const allowed=new Map([['session','GET'],['repositories','GET'],['branches','GET'],['open','GET'],['cad','GET'],['commit','POST'],['logout','POST']]);
const status=document.querySelector('#connection-status');
const signIn=document.querySelector('#connect-github');

async function request(path,body){
 const response=await fetch('/api/github/'+path,body===undefined?{}:{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
 });
 const value=await response.json();
 if(!response.ok)throw Error(value.error);
 return value;
}

if(window.opener){
 window.addEventListener('message',async event=>{
  if(event.source!==window.opener||event.origin!==pagesOrigin)return;
  const {id,path,body}=event.data||{};
  if(typeof path!=='string'||allowed.get(path.split('?')[0])!==(body===undefined?'GET':'POST'))return;
  const sender=event.source;
  try{sender.postMessage({id,value:await request(path,body)},pagesOrigin);}
  catch(error){sender.postMessage({id,error:error.message},pagesOrigin);}
 });
 let previous;
 const check=async()=>{
  try{
   const session=await request('session');
   signIn.hidden=!session.configured||Boolean(session.user);
   status.textContent=session.user?'Connected as '+session.user+'. Keep this window open while using GitHub in the editor.':
    session.configured?'Sign in below, then return to the editor.':'GitHub sign-in is unavailable on this host.';
   const state=JSON.stringify(session);
   if(state!==previous){
    previous=state;
    window.opener.postMessage({session},pagesOrigin);
   }
  }catch{
   status.textContent='Could not check GitHub sign-in.';
  }

 };
 window.addEventListener('focus',check);
 signIn.addEventListener('click',()=>{
  let remaining=120;
  const timer=setInterval(async()=>{
   await check();
   if(window.opener.closed||signIn.hidden||--remaining===0)clearInterval(timer);
  },5000);
 });
 check();
}else{
 status.textContent=new URLSearchParams(location.search).get('github')==='connected'?
  'GitHub authorization complete. Close this tab and return to Route & Mount.':
  'Open this connection from the GitHub panel in Route & Mount.';
}
