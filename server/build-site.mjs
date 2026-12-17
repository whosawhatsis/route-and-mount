import {mkdir,readFile,readdir,writeFile,copyFile} from 'node:fs/promises';

const root=new URL('../dist/',import.meta.url),out=new URL('server/',root);
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',svg:'image/svg+xml'};
const assets={};
const authOnly=process.argv.includes('--auth-only');
const authAssets=new Set(['github-bridge.html','github-bridge.js','style.css']);
for(const file of await readdir(root,{withFileTypes:true})){
 const type=mime[file.name.split('.').at(-1)];
 if(file.isFile()&&type&&(!authOnly||authAssets.has(file.name)))assets['/'+file.name]={type,body:await readFile(new URL(file.name,root),'utf8')};
}
await mkdir(out,{recursive:true});
await writeFile(new URL('site-assets.mjs',out),'export const assets='+JSON.stringify(assets)+';\n');
for(const [from,to] of [['site-worker.mjs','index.js'],['github.mjs','github.mjs'],['github-session.mjs','github-session.mjs']])
 await copyFile(new URL(from,import.meta.url),new URL(to,out));
