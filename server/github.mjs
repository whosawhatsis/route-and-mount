import {base64,base64url,fromBase64,githubSessions,hash,random} from './github-session.mjs';

const githubApi='https://api.github.com';
const lifetime=8*60*60;
const encoder=new TextEncoder(),decoder=new TextDecoder();
const json=(response,code,value)=>{
 response.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
 response.end(JSON.stringify(value));
};
function fail(status,message){throw Object.assign(Error(message),{status});}
function cookie(request,name){
 return request.headers.cookie?.split(';').map(pair=>pair.trim()).find(pair=>pair.startsWith(name+'='))?.slice(name.length+1);
}
function target(data,cad=false){
 const {repo,branch,path}=data;
 if(typeof repo!=='string'||!/^[\w.-]+\/[\w.-]+$/.test(repo)||repo.split('/').some(s=>s==='.'||s==='..'))
  fail(400,'Choose a GitHub repository.');
 if(typeof branch!=='string'||!branch||branch.length>250||/[\u0000-\u001f\u007f]/.test(branch))
  fail(400,'Choose a branch.');
 if(typeof path!=='string'||!(cad?/\.(svg|dxf)$/i.test(path):path.endsWith('.json'))||path.length>500||/[\\\u0000-\u001f\u007f]/.test(path)||
  path.split('/').some(s=>!s||s==='.'||s==='..')||/^\.(git|github)(\/|$)/i.test(path))
  fail(400,cad?'Choose a repository-relative SVG or DXF path.':'Choose a repository-relative .json layout path.');
 return {repo,branch,path};
}
async function readJson(request){
 const chunks=[];let bytes=0;
 for await(const chunk of request){
  bytes+=chunk.length;
  if(bytes>11*1024*1024)fail(413,'The layout exceeds the pilot upload limit.');
  chunks.push(chunk);
 }
 try{return JSON.parse(chunks.map(chunk=>decoder.decode(chunk,{stream:true})).join('')+decoder.decode());}catch{fail(400,'Invalid request body.');}
}

export function githubHandler({origin,clientId,clientSecret,fetcher=fetch}){
 const sessions=githubSessions(clientSecret);
 const secure=origin.startsWith('https:')?'; Secure':'';
 const setCookie=(name,value,age)=>`${name}=${value}; Path=/api/github; HttpOnly; SameSite=Lax; Max-Age=${age}${secure}`;
 const configured=Boolean(clientId&&clientSecret);
 function redirect(response,location,cookies=[]){
  response.writeHead(303,{Location:location,'Set-Cookie':cookies,'Cache-Control':'no-store'});
  response.end();
 }
 async function api(token,path,options={}){
  const response=await fetcher(githubApi+path,{...options,headers:{
   Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json',
   'User-Agent':'FIRST-Wiring-Workbench',...options.headers
  }});
  if(!response.ok)fail(response.status,response.status===401?'Sign in to GitHub again.':
   response.status===403?'GitHub denied access. Check the app installation, your permissions, and branch rules.':
   response.status===404?'GitHub could not find this repository, branch, or file.':'GitHub could not complete this request.');
  return response.json();
 }
 async function pages(token,path,key){
  const items=[];
  for(let page=1;page<=10;page++){
   const result=await api(token,path+(path.includes('?')?'&':'?')+'per_page=100&page='+page);
   const batch=key?result[key]:result;
   items.push(...batch);
   if(batch.length<100)break;
  }
  return items;
 }
 async function head(token,repo,branch){
  const value=await api(token,`/repos/${repo}/branches/${encodeURIComponent(branch)}`);
  return value.commit.sha;
 }
 return async function handle(request,response,url){
  const path=url.pathname.slice('/api/github/'.length);
  const session=await sessions.open('session',cookie(request,'fw_gh_session'));
  try{
   if(path==='session'&&request.method==='GET')return json(response,200,{configured,user:session?.user||null});
   if(!configured)fail(503,'GitHub sign-in is unavailable on this host.');
   if(path==='login'&&request.method==='GET'){
    const state=random(),verifier=random();
    const cookieValue=await sessions.seal('oauth',{state,verifier,expires:Date.now()+10*60*1000});
    const query=new URLSearchParams({client_id:clientId,redirect_uri:origin+'/api/github/callback',state,
     code_challenge:base64url(await hash(verifier)),code_challenge_method:'S256'});
    return redirect(response,'https://github.com/login/oauth/authorize?'+query,[setCookie('fw_gh_state',cookieValue,600)]);
   }
   if(path==='callback'&&request.method==='GET'){
    const state=url.searchParams.get('state'),code=url.searchParams.get('code');
    const login=await sessions.open('oauth',cookie(request,'fw_gh_state'));
    if(!login||!code||state!==login.state)fail(400,'GitHub sign-in expired or was cancelled.');
    const exchange=await fetcher('https://github.com/login/oauth/access_token',{
     method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},
     body:JSON.stringify({client_id:clientId,client_secret:clientSecret,code,code_verifier:login.verifier,redirect_uri:origin+'/api/github/callback'})
    });
    const grant=await exchange.json();
    if(!exchange.ok||!grant.access_token)fail(401,'GitHub sign-in failed.');
    const user=await api(grant.access_token,'/user'),age=Math.min(lifetime,grant.expires_in||lifetime);
    const sid=await sessions.seal('session',{token:grant.access_token,user:user.login,expires:Date.now()+age*1000});
    return redirect(response,'/?github=connected',[setCookie('fw_gh_state','',0),setCookie('fw_gh_session',sid,age)]);
   }
   if(request.method==='POST'&&request.headers.origin!==origin)fail(403,'Open the workbench on its configured address.');
   if(path==='logout'&&request.method==='POST'){
    response.setHeader('Set-Cookie',setCookie('fw_gh_session','',0));
    return json(response,200,{});
   }
   if(!session)fail(401,'Sign in to GitHub first.');
   const {token}=session;
   if(path==='repositories'&&request.method==='GET'){
    const installs=await pages(token,'/user/installations','installations');
    const lists=await Promise.all(installs.map(i=>pages(token,`/user/installations/${i.id}/repositories`,'repositories')));
    return json(response,200,lists.flat().map(r=>({name:r.full_name,branch:r.default_branch})).sort((a,b)=>a.name.localeCompare(b.name)));
   }
   if(path==='branches'&&request.method==='GET'){
    const {repo}=target({repo:url.searchParams.get('repo'),branch:'main',path:'layout.json'});
    return json(response,200,(await pages(token,`/repos/${repo}/branches`)).map(b=>b.name));
   }
   if(path==='cad'&&request.method==='GET'){
    const {repo,branch,path:file}=target(Object.fromEntries(url.searchParams),true);
    const oid=await head(token,repo,branch);
    const filePath=file.split('/').map(encodeURIComponent).join('/');
    const blob=await api(token,'/repos/'+repo+'/contents/'+filePath+'?ref='+oid);
    if(blob.type!=='file'||blob.encoding!=='base64'||blob.size>1024*1024)fail(422,'Choose an SVG or ASCII DXF file up to 1 MB.');
    if(blob.sha&&blob.sha===url.searchParams.get('sha'))return json(response,200,{sha:blob.sha});
    return json(response,200,{sha:blob.sha,text:decoder.decode(fromBase64(blob.content))});
   }
   if(path==='open'&&request.method==='GET'){
    const {repo,branch,path:file}=target(Object.fromEntries(url.searchParams));
    const oid=await head(token,repo,branch);
    const filePath=file.split('/').map(encodeURIComponent).join('/');
    let blob;
    try{blob=await api(token,`/repos/${repo}/contents/${filePath}?ref=${oid}`);}
    catch(error){if(error.status===404)return json(response,200,{oid,project:null});throw error;}
    if(blob.type!=='file'||blob.encoding!=='base64'||blob.size>1024*1024)fail(422,'Choose a JSON file up to 1 MB for this pilot.');
    let project;
    try{project=JSON.parse(decoder.decode(fromBase64(blob.content)));}catch{fail(422,'This file is not valid layout JSON.');}
    if(!project||typeof project!=='object'||Array.isArray(project))fail(422,'This file does not contain a layout object.');
    return json(response,200,{oid,project});
   }
   if(path==='commit'&&request.method==='POST'){
    const data=await readJson(request);
    const {repo,branch,path:file}=target(data),{oid,project,message}=data;
    if(typeof oid!=='string'||!/^[a-f0-9]{40}$/.test(oid)||typeof message!=='string'||!message.trim()||message.length>200||
     !project||![1,2].includes(project.version)||!Array.isArray(project.boards)||!Array.isArray(project.parts)||!Array.isArray(project.wires))
     fail(400,'Open the branch and enter a commit message for a valid layout.');
    const content=encoder.encode(JSON.stringify(project,null,2)+'\n');
    if(content.length>1024*1024)fail(413,'This pilot supports layout files up to 1 MB.');
    const mutation=`mutation($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid url}}}`;
    const output=await api(token,'/graphql',{method:'POST',body:JSON.stringify({query:mutation,variables:{input:{
     branch:{repositoryNameWithOwner:repo,branchName:branch},expectedHeadOid:oid,message:{headline:message.trim()},
     fileChanges:{additions:[{path:file,contents:base64(content)}]}
    }}})});
    const commit=output.data?.createCommitOnBranch?.commit;
    if(!commit){
     if(await head(token,repo,branch)!==oid)fail(409,'This branch changed. Reload its layout or choose another branch. Your local draft is still saved.');
     fail(403,output.errors?.[0]?.message||'GitHub rejected the commit. Check branch rules and write access.');
    }
    return json(response,200,commit);
   }
   fail(404,'Unknown GitHub action.');
  }catch(error){json(response,error.status||502,{error:error.status?error.message:'Could not reach GitHub. Try again.'});}
 };
}
