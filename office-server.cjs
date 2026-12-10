'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {api,rooms,tick}=require('./freight-engine.cjs');
const requireThat=(condition,message)=>{if(!condition)throw Error(message)};
const assets={'/':['office-desk.html','text/html'],'/app.js':['desk-app.js','text/javascript'],'/style.css':['desk-style.css','text/css']};
const content=Object.fromEntries(Object.values(assets).map(([file])=>[file,fs.readFileSync(path.join(__dirname,file))]));
const server=http.createServer(async(req,res)=>{
 const url=req.url.split('?')[0];
 if((req.method==='GET'||req.method==='HEAD')&&url==='/health')return res.end('ok');
 if((req.method==='GET'||req.method==='HEAD')&&Object.hasOwn(assets,url)){
  const [file,type]=assets[url];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(content[file]);
 }
 if(req.method!=='POST'||!url.startsWith('/api/')){res.writeHead(404);return res.end()}
 try{
  let input='';for await(const part of req){input+=part;requireThat(input.length<=4096,'Request too large.')}
  const result=api(url.slice(5),JSON.parse(input));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result));
 }catch(err){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:err.message}))}
});
function start(){
 const port=Number(process.env.PORT||3000);
 server.listen(port,'0.0.0.0',()=>console.log('Freight Desk listening on port '+server.address().port));
 setInterval(()=>{for(const [code,r] of rooms){if(Date.now()-r.last>7200000)rooms.delete(code);else tick(r)}},1000).unref();
}
if(require.main===module)start();
module.exports={server,start};

