import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {githubHandler} from '../server/github.mjs';

test('GitHub pilot signs in, opens a pinned file, commits as the user, and rejects a stale branch',async()=>{
 const origin='http://localhost:4173',first='a'.repeat(40),second='b'.repeat(40);
 const project={version:2,boards:[],parts:[],wires:[]};
 let head=first,sent;
 const reply=value=>Response.json(value);
 const fetcher=async(url,options)=>{
  if(url.includes('access_token')){
   assert.equal(JSON.parse(options.body).client_secret,'server-secret');
   assert.ok(JSON.parse(options.body).code_verifier);
   return reply({access_token:'user-token',expires_in:3600});
  }
  assert.equal(options.headers.Authorization,'Bearer user-token');
  if(url.endsWith('/user'))return reply({login:'pilot-user'});
  if(url.includes('/user/installations/12/repositories'))return reply({repositories:[{full_name:'team/robot',default_branch:'wiring'}]});
  if(url.includes('/user/installations'))return reply({installations:[{id:12}]});
  if(url.includes('/branches/wiring'))return reply({commit:{sha:head}});
  if(url.includes('/contents/')){
   assert.ok(url.endsWith('?ref='+head));
   if(url.includes('pan.svg'))return reply({type:'file',encoding:'base64',size:6,sha:'abc',content:Buffer.from('<svg/>').toString('base64')});
   return reply({type:'file',encoding:'base64',size:80,content:Buffer.from(JSON.stringify(project)).toString('base64')});
  }
  if(url.endsWith('/graphql')){
   sent=JSON.parse(options.body).variables.input;
   if(sent.expectedHeadOid!==head)return reply({errors:[{message:'stale head'}]});
   head=second;
   return reply({data:{createCommitOnBranch:{commit:{oid:second,url:'https://github.com/team/robot/commit/'+second}}}});
  }
  assert.fail(url);
 };
 const handler=githubHandler({origin,clientId:'app-id',clientSecret:'server-secret',fetcher});
 const request=async(path,options={})=>{
  const req=Object.assign(Readable.from(options.body?[Buffer.from(options.body)]:[]),{
   headers:options.headers||{},method:options.method||'GET'
  });
  const response={
   headers:{},
   setHeader(key,value){this.headers[key]=value;},
   writeHead(status,headers){this.status=status;Object.assign(this.headers,headers);},
   end(body){this.body=body;},
  };
  await handler(req,response,new URL('/api/github/'+path,origin));
  const {headers}=response;
  return {status:response.status,json:async()=>JSON.parse(response.body),headers:{
   get:key=>Object.entries(headers).find(([name])=>name.toLowerCase()===key)?.[1],
   getSetCookie:()=>headers['Set-Cookie']||[]
  }};
 };
 assert.deepEqual(await (await request('session')).json(),{configured:true,user:null});
 const login=await request('login'),authorize=new URL(login.headers.get('location'));
 assert.equal(authorize.searchParams.get('code_challenge_method'),'S256');
 const state=authorize.searchParams.get('state'),stateCookie=login.headers.getSetCookie()[0].split(';')[0];
 assert.equal((await request('callback?code=code&state='+state)).status,400);
 const callback=await request('callback?code=code&state='+state,{headers:{cookie:stateCookie}});
 assert.equal(callback.status,303);
 const cookie=callback.headers.getSetCookie().find(value=>value.startsWith('fw_gh_session=')).split(';')[0];
 const headers={cookie,origin,'Content-Type':'application/json'};
 assert.deepEqual(await (await request('repositories',{headers})).json(),[{name:'team/robot',branch:'wiring'}]);
 const target={repo:'team/robot',branch:'wiring',path:'electrical/layout.json'};
 const opened=await request('open?'+new URLSearchParams(target),{headers});
 assert.deepEqual(await opened.json(),{oid:first,project});
 const cad='cad?'+new URLSearchParams({...target,path:'cad/pan.svg'});
 assert.deepEqual(await (await request(cad,{headers})).json(),{sha:'abc',text:'<svg/>'});
 assert.deepEqual(await (await request(cad+'&sha=abc',{headers})).json(),{sha:'abc'});
 assert.equal((await request('cad?'+new URLSearchParams(target),{headers})).status,400);
 assert.equal((await request('cad?'+new URLSearchParams({...target,path:'../pan.svg'}),{headers})).status,400);
 const payload=JSON.stringify({...target,oid:first,project,message:'Update wiring'});
 assert.equal((await request('commit',{headers:{...headers,origin:'https://other.example'},body:payload,method:'POST'})).status,403);
 assert.equal((await request('commit',{headers,body:payload,method:'POST'})).status,200);
 assert.equal(sent.branch.branchName,'wiring');
 assert.equal(sent.fileChanges.additions[0].path,target.path);
 assert.equal((await request('commit',{headers,body:payload,method:'POST'})).status,409);
});
