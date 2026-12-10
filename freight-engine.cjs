'use strict';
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
const prospects = [
 {name:'Gulf Hammock Melons',lane:1,need:'backup',note:'Our Friday watermelon pickups roll when our regular truck falls off. Can you be our second call?'},
 {name:'Orchard Ridge Packing',lane:2,need:'updates',note:'Our receiver books tight appointments. I need a verified pickup time and an ETA before my buyer calls.'},
 {name:'Bluegrass Beverage Co.',lane:4,need:'capacity',note:'We run Lexington to Columbus every week. Show me repeatable capacity for the same lane.'}
];
const approaches={backup:'Offer Friday overflow coverage',updates:'Offer scheduled check calls',capacity:'Propose a weekly truck'};
const levels=['Rookie','Regular','Veteran'];
function makeLoad(r,lane,client=null,owner=null) {
 const [origin,destination,commodity,equipment,miles]=lane;
 const reefer=equipment.startsWith('Reefer');
 const factor=r.market.label==='Produce rush'&&!reefer?1:r.market.factor;
 const base=rounded(260+miles*(reefer?2.05:1.72)*factor);
 const preferred=owner&&r.players.find(p=>p.key===owner).book[client].stage===3;
 const cap=rounded(base*(between(122,140)/100)*(preferred?1.06:1));
 const dockRisk=between(1,3)*15;
 return {index:r.board.length,origin,destination,commodity,equipment,miles,base,cap,client,owner,dockRisk,
 outside:owner?cap:between(rounded(cap*.89),cap),
 trucks:[['Open-board truck',.90,77],['Regular carrier',1,91],['Priority team',1.09,98]].map(([name,mult,reliability])=>({name,cost:rounded(base*mult+between(-35,35)),reliability}))};
}
function tender(r,p,i){
 if(!r.board.some(l=>l.owner===p.key&&l.client===i)){
  r.board.push(makeLoad(r,lanes[prospects[i].lane],i,p.key));
 }
}
function contact(r,p,i,pitch){
 requireThat(Number.isInteger(i)&&prospects[i],'Choose a shipper.');
 requireThat(r.phase==='quote'&&!p.acted&&!p.called,'One sales call per round, before quoting.');
 const lead=p.book[i], firm=prospects[i];
 requireThat(lead.stage<2,'This shipper is already tendering loads.');
 if(!lead.stage){
  requireThat(pitch==='inquire','Start with an inquiry.');
  lead.stage=1;lead.feedback=firm.note;
 }else{
  requireThat(Object.hasOwn(approaches,pitch),'Select a follow-up.');
  if(pitch===firm.need){
   lead.stage=2;lead.feedback='Send me a rate on this trial load. A clean delivery earns recurring tenders.';tender(r,p,i);
  }else lead.feedback='That doesn’t solve our issue. Follow up next round. '+firm.note;
 }
 p.called=true;
}
function startRound(r) {
 r.round++;r.phase='quote';r.deadline=Date.now()+90000;
 const [label,factor,note]=markets[between(0,markets.length-1)];
 r.market={label,factor,note};r.board=[];
 const available=[...lanes];
 const count=Math.max(3,r.players.length);
 for(let i=0;i<count;i++)r.board.push(makeLoad(r,available.splice(between(0,available.length-1),1)[0]));
 for(const p of r.players){
  Object.assign(p,{bid:null,acted:false,award:false,result:'',settled:false,called:false});
  p.book.forEach((lead,i)=>{if(lead.stage>=2)tender(r,p,i)});
 }
 for(const p of r.players.filter(p=>p.cpu))cpuQuote(r,p);
}
function cpuQuote(r,p){
 const targets=p.book.map((lead,i)=>({lead,i})).filter(x=>x.lead.stage<2);
 if(targets.length){
  const t=targets.find(x=>x.lead.stage===1)||targets[between(0,targets.length-1)];
  const options=Object.keys(approaches);
  const pitch=p.cpu==='Rookie'&&between(0,1)?options[between(0,2)]:prospects[t.i].need;
  contact(r,p,t.i,t.lead.stage?pitch:'inquire');
 }
 const available=r.board.filter(l=>!l.owner||l.owner===p.key);
 const options=available.map(l=>{
  const ratio=p.cpu==='Veteran'?between(88,95):p.cpu==='Regular'?between(89,99):between(80,104);
  const price=l.owner?l.cap:Math.min(l.cap,rounded(l.cap*ratio/100));
  const score=price-l.base+(l.owner?180:0)-l.dockRisk*1.8+between(-160,160);
  return {load:l.index,price,score};
 });
 const choice=p.cpu==='Rookie'?options[between(0,options.length-1)]:options.sort((a,b)=>b.score-a.score)[0];
 p.bid={load:choice.load,price:choice.price};p.acted=true;
}
function cpuCover(r,p){
 const load=r.board[p.bid.load];
 const valueOfService=load.owner?850:250;
 const ranked=load.trucks.map((t,i)=>({i,cost:t.cost+(100-t.reliability)*valueOfService/100}));
 const index=p.cpu==='Rookie'?between(0,2):ranked.sort((a,b)=>a.cost-b.cost)[0].i;
 const counter=p.cpu==='Veteran'?load.trucks[index].cost*.06*.55>120*.45:between(0,1)===1;
 settle(r,p,index,counter,p.cpu==='Rookie'?false:load.dockRisk>25);
}
function settle(r,p,index,counter=false,reserve=false) {
 const load=r.board[p.bid.load], truck=load.trucks[index];
 const delta=rounded(truck.cost*.06);
 const accepted=!counter||between(1,100)<=55;
 const cost=counter?(accepted?truck.cost-delta:truck.cost+120):truck.cost;
 const late=between(1,100)>truck.reliability;
 const fee=late?250:0;
 const delayed=between(1,100)<=load.dockRisk;
 const driverDetention=delayed?180:0;
 const reimbursement=reserve?driverDetention:0;
 const detention=driverDetention-reimbursement+(reserve?45:0);
 const margin=p.bid.price-cost-fee-detention;
 let account='';
 if(load.owner){
  const lead=p.book[load.client];
  lead.stage=late?Math.max(1,lead.stage-1):3;
  lead.feedback=late?(lead.stage===1?'Trial missed the appointment. Call us again to win another shot.':'Service slipped. The next load is a trial.'):'You made the appointment. We’ll send you a private tender each round.';
  account=' '+prospects[load.client].name+': '+lead.feedback;
 }
 p.history.push({round:r.round,lane:load.origin+' to '+load.destination,sell:p.bid.price,buy:cost,fee,detention,driverDetention,reimbursement,support:reserve?45:0,margin});
 p.profit+=margin; p.loads++; p.late+=Number(late); p.settled=true;
 const outcome=late?'Late delivery.':'Delivered on time.';
 const negotiation=counter?(accepted?'Counter accepted. ':'Recovery truck booked. '):'';
 p.result=negotiation+outcome+' Shipper $'+p.bid.price+' less truck $'+cost+', late fee $'+fee+' and net dock cost $'+detention+' = $'+margin+'.'+(reimbursement?' Signed times recovered $180.':'')+account;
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
  for(const cpu of r.players.filter(p=>p.cpu&&p.award))cpuCover(r,cpu);
 }
 if(r.phase==='cover'&&(Date.now()>=r.deadline||r.players.every(p=>!p.award||p.settled))){
  for(const p of r.players) if(p.award&&!p.settled) settle(r,p,1);
  for(const load of r.board.filter(l=>l.owner)){
   const broker=r.players.find(p=>p.key===load.owner);
   const lead=broker.book[load.client];
   if(lead.stage===2&&broker.bid?.load!==load.index){
    lead.stage=1;lead.feedback='We covered that trial elsewhere. Call back to ask for another shot. '+prospects[load.client].note;
   }
  }
  r.phase=r.round===r.length?'finished':'recap';r.deadline=Date.now()+18000;
 }
 if(r.phase==='recap'&&Date.now()>=r.deadline)startRound(r);
}
function requireThat(condition,message){if(!condition)throw Error(message)}
function player(name){
 requireThat(typeof name==='string'&&name.trim().length>0&&name.trim().length<=24,'Enter a desk name (1–24 characters).');
 return {name:name.trim(),token:id(),key:id(),profit:0,loads:0,late:0,book:prospects.map(()=>({stage:0,feedback:''})),history:[]};
}
function view(r,p){
 return {code:r.code,phase:r.phase,round:r.round,length:r.length,deadline:r.deadline,now:Date.now(),market:r.market,
 host:p.key===r.host,me:p.key,bid:p.bid,called:p.called,history:p.history,book:p.book.map((lead,i)=>({...lead,name:prospects[i].name,lane:lanes[prospects[i].lane].slice(0,2).join(' to ')})),approaches,board:r.board.filter(l=>!l.owner||l.owner===p.key).map(({outside,trucks,owner,...load})=>({...load,shipper:owner?prospects[load.client].name:null,...(p.award&&p.bid.load===load.index?{trucks}: {})})),
 players:r.players.map(({key,name,cpu,profit,loads,late,acted,award,settled,result})=>({key,name,cpu,profit,loads,late,acted,award,settled,result})),
 awards:r.phase==='quote'?[]:r.players.filter(x=>x.award).map(x=>({name:x.name,commodity:r.board[x.bid.load].commodity,...x.bid}))};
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
 else if(action==='addCpu'||action==='removeCpu'){
  requireThat(r.host===p.key&&r.phase==='lobby','The host manages CPU seats in the lobby.');
  if(action==='addCpu'){
   requireThat(r.players.length<8&&levels.includes(b.level),'Choose a level and an open seat.');
   let n=1;
   while(r.players.some(x=>x.name==='CPU '+n+' '+b.level))n++;
   const cpu=player('CPU '+n+' '+b.level);cpu.cpu=b.level;r.players.push(cpu);
  }else{
   requireThat(r.players.some(x=>x.key===b.key&&x.cpu),'Choose a CPU seat.');
   r.players=r.players.filter(x=>x.key!==b.key);
  }
 }else if(action==='contact'){
  requireThat(b.round===r.round,'This round has ended.');contact(r,p,b.client,b.pitch);
 }else if(action==='bid'||action==='pass'){
  requireThat(r.phase==='quote'&&b.round===r.round&&!p.acted,'The quote window has closed.');
  if(action==='bid'){
   const load=r.board[b.load];requireThat(Number.isInteger(b.load)&&load&&(!load.owner||load.owner===p.key)&&Number.isInteger(b.price)&&b.price>0&&b.price<=load.cap,'Quote a whole dollar amount within the budget.');
   p.bid={load:b.load,price:b.price};
  }
  p.acted=true;
 } else if(action==='cover'){
  requireThat(r.phase==='cover'&&b.round===r.round&&p.award&&!p.settled&&[0,1,2].includes(b.truck),'This booking is unavailable.');
  settle(r,p,b.truck,b.counter===true,b.reserve===true);
 } else if(action==='next'){
  requireThat(r.host===p.key&&r.phase==='recap'&&r.round===b.round,'The next board is already scheduled.');startRound(r);
 } else requireThat(action==='state','Unknown action.');
 tick(r);return view(r,p);
}

module.exports={api,rooms,tick};
