'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v);
const invited=new URLSearchParams(location.search).get('room')?.toUpperCase()||'';
let session=JSON.parse(sessionStorage.getItem('desk')||'null');
if(invited&&session?.code!==invited)session=null;
let joining=false,state,busy=false,version=0,boardKey='',noticeTimer,offset=0;
function notify(message){$('notice').textContent=message;clearTimeout(noticeTimer);if(message)noticeTimer=setTimeout(()=>{$('notice').textContent=''},5500)}
function mode(join){joining=join;$('joinTab').classList.toggle('selected',join);$('createTab').classList.toggle('selected',!join);$('codeLabel').hidden=!join;$('roomCode').required=join;$('lengthLabel').hidden=join;$('enter').textContent=join?'Join room →':'Create room →'}
$('createTab').onclick=()=>mode(false);$('joinTab').onclick=()=>mode(true);
if(invited){mode(true);$('roomCode').value=invited}
async function api(action,body){
 const response=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...session,...body}),signal:AbortSignal.timeout(12000)});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Connection interrupted.');return data;
}
$('entryForm').onsubmit=async event=>{
 event.preventDefault();if(busy)return;busy=true;$('enter').disabled=true;
 try{session=await api(joining?'join':'create',{name:$('deskName').value,code:$('roomCode').value.trim().toUpperCase(),length:Number($('length').value)});sessionStorage.setItem('desk',JSON.stringify(session));render(await api('state',{}))}
 catch(e){notify(e.message)}finally{busy=false;$('enter').disabled=false}
};
$('invite').onclick=async()=>{const url=location.origin+'/?room='+state.code;try{await navigator.clipboard.writeText(url);notify('Invite link copied.')}catch{prompt('Copy this invite link',url)}};
$('exit').onclick=()=>{if(confirm('Exit this desk? Your seat stays in the room and idle turns resolve automatically.')){sessionStorage.removeItem('desk');location.href='/'}};
async function act(action,data={}){
 if(busy)return;busy=true;++version;
 try{render(await api(action,{round:state.round,...data}))}catch(e){notify(e.message)}finally{busy=false}
}
const panel=(title,body,button='')=>'<div class="panel"><h2>'+title+'</h2><p>'+body+'</p>'+button+'</div>';
const btn=(action,label)=>'<button class="primary" data-action="'+action+'">'+label+'</button>';
let deskTab='loads', lastRound=0;
function lobby(s){
 const buttons=s.host?'<div class="cpu-controls"><label>CPU opponent<select id="cpuLevel"><option>Rookie</option><option selected>Regular</option><option>Veteran</option></select></label><button data-action="addCpu" '+(s.players.length>=8?'disabled':'')+'>Add CPU</button></div>'+s.players.filter(p=>p.cpu).map(p=>'<p class="row"><strong>'+esc(p.name)+'</strong><button data-remove="'+esc(p.key)+'">Remove</button></p>').join('')+btn('start','Start shift →'):'';
 return panel('Dispatch lobby','Invite coworkers or fill open seats with computer brokers. Rookies experiment, regulars chase margin, and veterans price more aggressively and weigh counteroffers against recovery costs.',buttons);
}
function accounts(s){
 const stages=['New prospect','Contact made','Trial tender','Preferred broker'];
 return '<h2>Shipper pipeline</h2><p>'+ (s.called?'Sales call used. Your next call opens next round.':'Make one call before submitting your quote. Ask about a lane, then follow up on the shipper’s actual problem next round.')+'</p>'+s.book.map((lead,i)=>{
  const button=(k,text)=>'<button data-client="'+i+'" data-pitch="'+k+'">'+text+'</button>';
  let action='';
  if(!s.called&&lead.stage<2)action=lead.stage?Object.entries(s.approaches).map(([k,v])=>button(k,esc(v))).join(''):button('inquire','Inquire about their freight');
  return '<article class="card"><small>'+stages[lead.stage]+'</small><h3>'+esc(lead.name)+'</h3><span class="tag">'+esc(lead.lane)+'</span><p>'+esc(lead.feedback||'No contact yet.')+'</p><div class="row">'+action+'</div></article>';
 }).join('');
}
function quoteDesk(s){
 const nav='<nav class="tabs" aria-label="Broker desk">'+[['loads','Load board'],['sales','Shipper pipeline']].map(([id,label])=>'<button class="'+(deskTab===id?'selected':'')+'" data-tab="'+id+'">'+label+'</button>').join('')+'</nav>';
 if(deskTab==='sales')return nav+accounts(s);
 const loads=[...s.board].sort((a,b)=>Number(!!b.shipper)-Number(!!a.shipper));
 return nav+'<h2>Shipper load board</h2><p>Quote one load. Private tenders accept any rate within budget. Spot loads also compete against outside offers.</p>'+loads.map(l=>'<article class="card '+(l.shipper?'private':'')+'"><small>'+esc(l.shipper?'PRIVATE TENDER · '+l.shipper:'SPOT BOARD')+' · '+esc(l.equipment)+'</small><h3>'+esc(l.origin)+' → '+esc(l.destination)+'</h3><span class="tag">'+esc(l.commodity)+' · '+l.miles.toLocaleString()+' MI</span><p>Estimated truck '+money(l.base)+' &nbsp; / &nbsp; Shipper budget '+money(l.cap)+'</p><p>Dock delay risk '+l.dockRisk+'% · $180 detention exposure</p><div class="row"><input aria-label="Quote for '+esc(l.commodity)+'" type="number" min="1" max="'+l.cap+'" id="bid'+l.index+'" placeholder="Rate ($)"><button data-load="'+l.index+'">Quote load →</button></div></article>').join('')+btn('pass','Pass this round');
}
function ledger(s){
 if(!s.history.length)return '';
 return '<details class="card"><summary>Your load ledger · '+s.history.length+' delivered</summary>'+[...s.history].reverse().map(h=>'<p><strong>Round '+h.round+' · '+esc(h.lane)+'</strong><br>Shipper '+money(h.sell)+' − carrier '+money(h.buy)+' − late fee '+money(h.fee)+' − driver detention '+money(h.driverDetention)+' + shipper reimbursement '+money(h.reimbursement)+' − support '+money(h.support)+' = <b>'+money(h.margin)+'</b></p>').join('')+'</details>';
}
function board(s,me){
 if(s.phase==='lobby')return lobby(s);
 if(s.phase==='quote'){
  if(me.acted)return panel(s.bid?'Quote submitted':'Round passed',s.bid?money(s.bid.price)+' on '+esc(s.board.find(l=>l.index===s.bid.load).origin)+'. Waiting for the remaining desks.':'Waiting for the remaining desks.');
  return quoteDesk(s);
 }
 if(s.phase==='cover'&&me.award&&!me.settled){
  const l=s.board.find(load=>load.index===s.bid.load);
  return '<h2>Cover your load</h2><p>'+esc(l.origin)+' → '+esc(l.destination)+' · Sold at <b>'+money(s.bid.price)+'</b>. Counter 6% below ask (55% acceptance). A declined counter requires a recovery truck at $120 over ask. At timeout the regular carrier books automatically.</p><div class="card"><label><input type="checkbox" id="reserve"> Assign dispatch support for $45</label><p>This dock has a '+l.dockRisk+'% chance of $180 detention. Support gets signed in/out times and bills the shipper for the full amount. Without support, your desk absorbs it.</p></div>'+l.trucks.map((t,i)=>'<article class="card"><small>'+t.reliability+'% ON-TIME</small><h3>'+esc(t.name)+'</h3><p>Ask '+money(t.cost)+' · On-time margin '+money(s.bid.price-t.cost)+'</p><div class="row"><button class="primary" data-truck="'+i+'">Book truck</button><button data-truck="'+i+'" data-counter="1">Counter '+money(t.cost-Math.round(t.cost*.06/10)*10)+'</button></div></article>').join('');
 }
 if(s.phase==='finished'){
  const best=Math.max(...s.players.map(x=>x.profit)), winners=s.players.filter(x=>x.profit===best);
  return panel('Shift complete',winners.map(x=>esc(x.name)).join(' &amp; ')+(winners.length>1?' tied at ':' finished with ')+money(best)+' gross profit.','<p>Your final round · '+esc(me.result)+'</p>'+btn('new','Play another shift'));
 }
 return panel(s.phase==='recap'?'Round settled':'Dispatch in progress',esc(me.result||'Other desks are booking their trucks.'),(s.awards.length?'<p><strong>Winning quotes</strong></p>'+s.awards.map(a=>'<p>'+esc(a.name)+' · '+esc(a.commodity)+' · '+money(a.price)+'</p>').join(''):'<p>The outside desks kept the freight.</p>')+(s.phase==='recap'&&s.host?btn('next','Open next board →'):''));
}
function render(s){
 if(lastRound!==s.round){deskTab='loads';lastRound=s.round}state=s;offset=s.now-Date.now();$('home').hidden=true;$('game').hidden=false;
 $('roomInfo').textContent='ROOM '+s.code+'  /  '+s.players.length+' OF 8 DESKS';
 const names={lobby:'Pre-shift',quote:'Quote window',cover:'Carrier dispatch',recap:'Round recap',finished:'Closing bell'};
 $('status').innerHTML='<div class="status"><div><small>'+(s.round?'ROUND '+s.round+' / '+s.length:s.length+' ROUND SHIFT')+'</small><h1>'+names[s.phase]+'</h1>'+(s.market?'<p><strong>'+esc(s.market.label)+'</strong> · '+esc(s.market.note)+'</p>':'')+'</div><b id="clock"></b></div>';
 const me=s.players.find(x=>x.key===s.me);
 const key=JSON.stringify([s.phase,s.round,me.acted,me.settled,me.award,me.result,deskTab,s.called,s.book,s.phase==='lobby'?s.players.map(p=>p.key):null]);
 if(boardKey!==key){$('board').innerHTML=board(s,me)+ledger(s);boardKey=key}
 $('scores').innerHTML='<small>SHIFT STANDINGS</small><h2>Broker desks</h2>'+[...s.players].sort((a,b)=>b.profit-a.profit).map(p=>'<div class="score"><div class="row"><strong>'+esc(p.name)+(p.key===s.me?' (you)':'')+'</strong><b>'+money(p.profit)+'</b></div><small>'+p.loads+' delivered · '+p.late+' late'+(s.phase==='quote'&&p.acted?' · Locked in':'')+'</small></div>').join('');
 clock();
}
function clock(){if(state&&$('clock'))$('clock').textContent=['quote','cover','recap'].includes(state.phase)?Math.max(0,Math.ceil((state.deadline-Date.now()-offset)/1000))+'s remaining':''}
$('board').onclick=e=>{
 const el=e.target.closest('button');if(!el)return;
 if(el.dataset.tab){deskTab=el.dataset.tab;render(state);return}
 if(el.dataset.client!==undefined){act('contact',{client:Number(el.dataset.client),pitch:el.dataset.pitch});return}
 if(el.dataset.action==='addCpu'){act('addCpu',{level:$('cpuLevel').value});return}
 if(el.dataset.remove){act('removeCpu',{key:el.dataset.remove});return}
 if(el.dataset.load!==undefined){const load=Number(el.dataset.load),input=$('bid'+load);if(!input.value||!input.checkValidity()){input.reportValidity();input.focus();return}act('bid',{load,price:Number(input.value)})}
 else if(el.dataset.truck!==undefined)act('cover',{truck:Number(el.dataset.truck),counter:!!el.dataset.counter,reserve:$('reserve').checked});
 else if(el.dataset.action==='new'){sessionStorage.removeItem('desk');location.href='/'}
 else act(el.dataset.action);
};
let polling=false;
async function refresh(){
 if(!session||busy||polling)return;polling=true;const v=version;
 try{const s=await api('state',{});if(v===version&&!busy)render(s)}catch(e){
 if(/Room unavailable|Session expired/.test(e.message)){session=null;sessionStorage.removeItem('desk');$('home').hidden=false;$('game').hidden=true;boardKey='';state=null}
 notify(e.message);
 }finally{polling=false}
}
refresh();setInterval(refresh,1500);setInterval(clock,250);

