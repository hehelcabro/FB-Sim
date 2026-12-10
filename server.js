'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, randomInt } = require('node:crypto');
const rooms = new Map();
const id = () => randomBytes(16).toString('hex');
const between = (min,max) => randomInt(min,max+1);
const rounded = n => Math.round(n/10)*10;
const lanes = [
 ['Nogales, AZ','Chicago, IL','Vine tomatoes','Reefer · 52°F',1780],
 ['Immokalee, FL','Atlanta, GA','Watermelons','Reefer · 55°F',575],
 ['Yakima, WA','Dallas, TX','Gala apples','Reefer · 34°F',1900],
 ['Salinas, CA','Denver, CO','Romaine hearts','Reefer · 34°F',1270],
 ['Lexington, KY','Columbus, OH','Bottled tea','Dry van',205],
 ['Vidalia, GA','Detroit, MI','Sweet onions','Vented van',895],
 ['Green Bay, WI','Nashville, TN','Frozen pizzas','Reefer · 0°F',715],
 ['Laredo, TX','St. Louis, MO','Avocados','Reefer · 42°F',1100],
 ['Savannah, GA','Louisville, KY','Paper goods','Dry van',650],
 ['Fresno, CA','Seattle, WA','Table grapes','Reefer · 32°F',940]
];
const markets = [
 ['Balanced capacity',1,'Truck supply is steady across the board.'],
 ['Produce rush',1.18,'A harvest surge is pushing up reefer buy rates.'],
 ['Loose capacity',0.89,'More empty trucks are competing for freight.'],
 ['Weekend squeeze',1.12,'Fewer drivers are taking weekend appointments.']
];
function startRound(r) {
 r.round++; r.phase='quote'; r.deadline=Date.now()+75000;
 const [label,factor,note]=markets[between(0,markets.length-1)];
 r.market={label,note};
 const available=[...lanes];
 r.board=Array.from({length:Math.max(3,r.players.length)},(_,index)=>{
  const [origin,destination,commodity,equipment,miles]=available.splice(between(0,available.length-1),1)[0];
  const reefer=equipment.startsWith('Reefer');
  const base=rounded(260+miles*(reefer?2.05:1.72)*(label==='Produce rush'&&!reefer?1:factor));
  const cap=rounded(base*(between(122,140)/100));
  return {index,origin,destination,commodity,equipment,miles,base,cap,outside:between(rounded(cap*.89),cap),
   trucks:[['Open-board truck',.90,77],['Regular carrier',1,91],['Priority team',1.09,98]].map(([name,mult,reliability])=>({name,cost:rounded(base*mult+between(-35,35)),reliability}))};
 });
 for(const p of r.players) Object.assign(p,{bid:null,acted:false,award:false,result:'',settled:false});
}
function settle(r,p,index,counter=false) {
 const load=r.board[p.bid.load], truck=load.trucks[index];
 const delta=rounded(truck.cost*.06);
 const accepted=!counter||between(1,100)<=55;
 const cost=counter?(accepted?truck.cost-delta:truck.cost+120):truck.cost;
 const late=between(1,100)>truck.reliability;
 const fee=late?250:0;
 const margin=p.bid.price-cost-fee;
 p.profit+=margin; p.loads++; p.late+=Number(late); p.settled=true;
 p.result=(counter?(accepted?'Counter accepted. ':'Counter declined. Recovery truck booked (+$120). '):'')+
 (late?'Late delivery ($250 deduction). ':'Delivered on time. ')+ 'Shipper $'+p.bid.price+' − truck $'+cost+(fee?' − $250':'')+' = $'+margin+'.';
}
function tick(r) {
 const expired=Date.now()>=r.deadline;
 if(r.phase==='quote'&&(expired||r.players.every(p=>p.acted))){
  for(const load of r.board){
   const candidates=r.players.filter(p=>p.bid?.load===load.index&&p.bid.price<=load.outside);
   // Shuffle ties fairly, then take the cheapest qualifying quote.
   const low=Math.min(...candidates.map(p=>p.bid.price));
   const ties=candidates.filter(p=>p.bid.price===low);
   if(ties.length) ties[between(0,ties.length-1)].award=true;
  }
  for(const p of r.players) if(!p.award) p.result=p.bid?'Quote lost. Outside offer $'+r.board[p.bid.load].outside+'.':'No quote submitted.';
  r.phase='cover';r.deadline=Date.now()+45000;
 }
 if(r.phase==='cover'&&(Date.now()>=r.deadline||r.players.every(p=>!p.award||p.settled))){
  for(const p of r.players) if(p.award&&!p.settled) settle(r,p,1);
  r.phase=r.round===r.length?'finished':'recap';r.deadline=Date.now()+18000;
 }
 if(r.phase==='recap'&&Date.now()>=r.deadline)startRound(r);
}
function requireThat(condition,message){if(!condition)throw Error(message)}
function player(name){
 requireThat(typeof name==='string'&&name.trim().length>0&&name.trim().length<=24,'Enter a desk name (1–24 characters).');
 return {name:name.trim(),token:id(),key:id(),profit:0,loads:0,late:0};
}
function view(r,p){
 return {code:r.code,phase:r.phase,round:r.round,length:r.length,deadline:r.deadline,now:Date.now(),market:r.market,
 host:p.key===r.host,me:p.key,bid:p.bid,board:r.board.map(({outside,trucks,...load})=>({...load,...(p.award&&p.bid.load===load.index?{trucks}: {})})),
 players:r.players.map(({key,name,profit,loads,late,acted,award,settled,result})=>({key,name,profit,loads,late,acted,award,settled,result})),
 awards:r.phase==='quote'?[]:r.players.filter(x=>x.award).map(x=>({name:x.name,...x.bid}))};
}
function api(action,b){
 if(action==='create'){
  const p=player(b.name);let code;
  do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));
  const r={code,host:p.key,players:[p],length:[3,5,8].includes(b.length)?b.length:5,round:0,phase:'lobby',board:[],last:Date.now()};
  rooms.set(code,r);return {code,token:p.token};
 }
 const r=rooms.get(b.code);requireThat(r,'Room unavailable. Check the code or create a new room.');
 tick(r);
 if(action==='join'){
  requireThat(r.phase==='lobby','This shift has already started.');
  requireThat(r.players.length<8,'All eight desks are occupied.');
  const p=player(b.name);requireThat(!r.players.some(x=>x.name.toLowerCase()===p.name.toLowerCase()),'That desk name is taken.');
  r.players.push(p);r.last=Date.now();return {code:r.code,token:p.token};
 }
 const p=r.players.find(x=>x.token===b.token);requireThat(p,'Session expired. Join a new room.');
 r.last=Date.now();
 if(action==='start'){requireThat(r.host===p.key&&r.phase==='lobby','Only the host can start the shift.');startRound(r)}
 else if(action==='bid'||action==='pass'){
  requireThat(r.phase==='quote'&&b.round===r.round&&!p.acted,'The quote window has closed.');
  if(action==='bid'){
   const load=r.board[b.load];requireThat(Number.isInteger(b.load)&&load&&Number.isInteger(b.price)&&b.price>0&&b.price<=load.cap,'Quote a whole dollar amount within the budget.');
   p.bid={load:b.load,price:b.price};
  }
  p.acted=true;
 } else if(action==='cover'){
  requireThat(r.phase==='cover'&&b.round===r.round&&p.award&&!p.settled&&[0,1,2].includes(b.truck),'This booking is unavailable.');
  settle(r,p,b.truck,b.counter===true);
 } else if(action==='next'){
  requireThat(r.host===p.key&&r.phase==='recap'&&r.round===b.round,'The next board is already scheduled.');startRound(r);
 } else requireThat(action==='state','Unknown action.');
 tick(r);return view(r,p);
}
const assets={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
const server=http.createServer(async(req,res)=>{
 const url=req.url.split('?')[0];
 if(req.method==='GET'&&url==='/health')return res.end('ok');
 if(req.method==='GET'&&Object.hasOwn(assets,url)){
  const [file,type]=assets[url];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public',file)));
 }
 if(req.method!=='POST'||!url.startsWith('/api/')){res.writeHead(404);return res.end()}
 try{
  let input='';for await(const part of req){input+=part;requireThat(input.length<=4096,'Request too large.')}
  const result=api(url.slice(5),JSON.parse(input));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(result));
 }catch(err){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:err.message}))}
});
if(require.main===module){
 server.listen(process.env.PORT||3000,'0.0.0.0');
 setInterval(()=>{for(const [code,r] of rooms){if(Date.now()-r.last>7200000)rooms.delete(code);else tick(r)}},1000).unref();
}
module.exports={api,rooms};

