export function installGithubPilot({getDesign,openDesign,flush,notify}){
 const dialog=document.querySelector('#github-dialog');
 const find=id=>dialog.querySelector('#github-'+id);
 const opener=document.querySelector('#open-github');
 const account=find('account'),repo=find('repo'),branch=find('branch'),file=find('file'),message=find('message');
 const commit=find('commit'),open=find('open'),result=find('result');
 const storageKey='fw-github-links';
 let user=null,busy=false;

 async function api(path,body){
  const response=await fetch('./api/github/'+path,body===undefined?{}:{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  if(!response.headers.get('content-type')?.includes('application/json'))
   throw Error('GitHub sync is unavailable on this host. Local designs are available from Designs.');
  const value=await response.json();
  if(!response.ok)throw Error(value.error);
  return value;
 }
 const links=()=>JSON.parse(localStorage.getItem(storageKey)||'{}');
 const target=()=>({repo:repo.value,branch:branch.value,path:file.value.trim()});
 function sameTarget(link,destination){
  return link?.user===user&&['repo','branch','path'].every(key=>link[key]===destination[key]);
 }
 function update(){
  const destination=target(),link=links()[getDesign().id];
  repo.disabled=branch.disabled=file.disabled=busy;
  open.disabled=busy||!user||!destination.repo||!destination.branch||!destination.path;
  commit.disabled=open.disabled||!sameTarget(link,destination)||!message.value.trim();
 }
 function saveLink(id,destination,oid){
  localStorage.setItem(storageKey,JSON.stringify({...links(),[id]:{...destination,oid,user}}));
 }
 function show(text){result.textContent=text;}
 function options(select,values,selected){
  select.replaceChildren(...values.map(value=>new Option(value,value,false,value===selected)));
 }
 async function loadBranches(preferred){
  options(branch,repo.value?await api('branches?'+new URLSearchParams({repo:repo.value})):[],preferred);
 }
 async function run(action){
  if(busy)return;
  busy=true;update();show('');
  try{await action();}catch(error){show(error.message);}
  finally{busy=false;update();}
 }
 opener.addEventListener('click',()=>{
  dialog.showModal();
  user=null;
  find('sign-in').hidden=true;find('sign-out').hidden=true;find('fields').hidden=true;
  account.textContent='Checking GitHub sign-in…';
  run(async()=>{
   const session=await api('session');
   user=session.user;
   account.textContent=user?'Signed in as '+user:session.configured?'Sign in with GitHub to open or commit a layout.':'GitHub sync is unavailable on this host.';
   find('sign-in').hidden=!session.configured||!!user;
   find('sign-out').hidden=!user;
   if(!user)return;
   const link=links()[getDesign().id],repositories=await api('repositories');
   options(repo,repositories.map(item=>item.name),link?.repo);
   find('fields').hidden=false;
   file.value=link?.path||'electrical/wiring-layout.json';
   message.value='Update wiring layout';
   await loadBranches(link?.branch||repositories.find(item=>item.name===repo.value)?.branch);
   if(!repositories.length)show('Install the GitHub App on a team repository, then reopen this dialog.');
  });
 });
 find('sign-out').addEventListener('click',()=>run(async()=>{
  await api('logout',{});
  user=null;dialog.close();notify('Signed out of GitHub.');
 }));
 repo.addEventListener('change',()=>run(()=>loadBranches()));
 for(const control of [branch,file,message])control.addEventListener('input',update);
 open.addEventListener('click',()=>run(async()=>{
  const destination=target(),current=getDesign().id;
  const value=await api('open?'+new URLSearchParams(destination));
  if(getDesign().id!==current)throw Error('The active design changed. Open the layout again.');
  if(value.project){
   // Open a new local copy each time so existing drafts remain retrievable.
   const id=openDesign(value.project);
   saveLink(id,destination,value.oid);
   notify('GitHub layout opened as a local design.');
  }else{
   flush();
   saveLink(current,destination,value.oid);
   show('This path is empty. Commit this design to create the file.');
  }
 }));
 commit.addEventListener('click',()=>run(async()=>{
  const design=getDesign(),destination=target(),link=links()[design.id];
  if(!sameTarget(link,destination))throw Error('Open the GitHub layout or link this design first.');
  flush();
  const saved=await api('commit',{...destination,oid:link.oid,project:design.project,message:message.value.trim()});
  saveLink(design.id,destination,saved.oid);
  const anchor=document.createElement('a');
  anchor.href=saved.url;anchor.textContent='View commit '+saved.oid.slice(0,7);
  anchor.target='_blank';anchor.rel='noopener';
  result.replaceChildren(anchor);
 }));
 if(new URLSearchParams(window.location?.search).get('github')==='connected'){
  window.history.replaceState(null,'',window.location.pathname);
  opener.click();
 }

}
