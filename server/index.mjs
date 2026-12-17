import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {githubHandler} from './github.mjs';

const port=Number(process.env.PORT||4173);
const origin=new URL(process.env.WORKBENCH_ORIGIN||`http://localhost:${port}`).origin;
const dist=fileURLToPath(new URL('../dist',import.meta.url));
const github=githubHandler({origin,clientId:process.env.GITHUB_APP_CLIENT_ID,clientSecret:process.env.GITHUB_APP_CLIENT_SECRET});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};

createServer(async(request,response)=>{
 try{
  const url=new URL(request.url,origin);
  if(url.pathname.startsWith('/api/github/'))return await github(request,response,url);
  const file=resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(dist+sep)||!mime[extname(file)])throw Error('Missing file');
  const body=await readFile(file);
  response.writeHead(200,{'Content-Type':mime[extname(file)],'X-Content-Type-Options':'nosniff'});
  response.end(body);
 }catch{
  response.writeHead(404,{'Content-Type':'text/plain'});response.end('Not found');
 }
}).listen(port,process.env.WORKBENCH_BIND||'127.0.0.1',()=>console.log(`Workbench available at ${origin}`));
