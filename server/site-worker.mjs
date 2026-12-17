import {githubHandler} from './github.mjs';
import {assets} from './site-assets.mjs';

export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/github/')){
   const asset=assets[url.pathname==='/'?(env.GITHUB_AUTH_ONLY==='1'?'/github-bridge.html':'/index.html'):url.pathname];
   if(!Object.hasOwn(assets,url.pathname==='/'?(env.GITHUB_AUTH_ONLY==='1'?'/github-bridge.html':'/index.html'):url.pathname))return new Response('Not found',{status:404});
   return new Response(asset.body,{headers:{'Content-Type':asset.type,'X-Content-Type-Options':'nosniff'}});
  }
  const headers=new Headers();
  let status=200,body=null;
  const response={
   setHeader(key,value){headers.set(key,value);},
   writeHead(code,values){
    status=code;
    for(const [key,value] of Object.entries(values)){
     if(Array.isArray(value))for(const item of value)headers.append(key,item);
     else headers.set(key,value);
    }
   },
   end(value){body=value??null;}
  };
  const incoming={method:request.method,headers:Object.fromEntries(request.headers),body:request.body,
   async *[Symbol.asyncIterator](){if(this.body)yield* this.body;}};
  const handler=githubHandler({origin:env.WORKBENCH_ORIGIN||url.origin,
   clientId:env.GITHUB_APP_CLIENT_ID,clientSecret:env.GITHUB_APP_CLIENT_SECRET});
  await handler(incoming,response,url);
  return new Response(body,{status,headers});
 }
};
