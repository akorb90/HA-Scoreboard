
const $=id=>document.getElementById(id), key='ako-scoreboard-app-v1', colors=['#73d3ff','#ffc574','#76e4b7','#c7acff','#ff998d','#e3eb83'];
const six=Array.from({length:6},(_,i)=>i);
const initial={names:six.map(i=>'Spieler '+(i+1)),scores:six.map(()=>0),count:6,goal:0};
let s=JSON.parse(JSON.stringify(initial)), stack=[];
let rev=-1,busy=false,pending=false,ready=false,writing=false;
const cacheKey=key+'-server';
function status(txt,bad=false){
 $('db').textContent=txt;$('db').style.color=bad?'#ffb5ad':'#9df2d2'
}
function cachedState(){
 try{return JSON.parse(localStorage.getItem(cacheKey))}catch{return null}
}
function forget(){try{localStorage.removeItem(cacheKey)}catch{}}
async function call(data,revision=rev){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const res=await fetch('./api/state',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json','X-Scoreboard':'1'},
   body:JSON.stringify({revision,data}),signal:controller.signal});
  if(res.status===413)throw Error('Speichergrenze erreicht · Archiv verkleinern');
  const body=await res.json();
  if(!res.ok)throw Error(({
   configuration:'App-Konfiguration prüfen',credentials:'MariaDB-Anmeldung prüfen',
   permissions:'Datenbankrechte prüfen',database:'Datenbank fehlt',missing_board:'Tabelle oder Spielstand fehlt',
   incompatible:'Gespeicherte Daten nicht kompatibel',invalid_state:'Spielstand ungültig'
  })[body.error]||'MariaDB nicht erreichbar');
  if(!body.conflict&&!Number.isSafeInteger(body.revision))throw Error('Antwort ungültig');
  return body
 }finally{clearTimeout(timer)}
}
function paint(){
 closePicker();
 stack=[];
 for(const id of ['ask','pad','removeGame','openingDialog','renameDialog'])if($(id).open)$(id).close();
 [...$('board').children].forEach((a,i)=>a.querySelector('input').value=s.names[i]);
 if(!$('plans').hidden)setupPlan();
 if(!$('history').hidden)showHistory();
 if(!$('ranking').hidden){
  if(profile&&!s.history?.some(r=>r.names.some(n=>playerKey(n)===playerKey(profile.name))))profile=null;
  showRanking()
 }
 refresh(false)
}
function save(){
 if(!ready)return false;
 pending=true;status('Speichern …');
 try{localStorage.setItem(cacheKey,JSON.stringify({rev,data:s}))}catch{}
 pump();return true
}
function conflict(){
 closePicker();
 ready=false;document.querySelector('main').inert=true;$('conflict').showModal();status('Konflikt',true)
}
$('useRemote').onclick=()=>{forget();location.reload()};
$('exportLocal').onclick=()=>{
 const link=document.createElement('a');link.download='Scoreboard-Sicherung.json';
 link.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
};
async function pump(){
 if(busy||!ready||!pending)return;
 busy=true;
 try{
  while(pending&&ready){
   pending=false;writing=true;
   const data=JSON.parse(JSON.stringify(s)),res=await call(data);
   if(res.conflict){
    // A previous response may have been lost after the commit.
    const current=await call();
    if(JSON.stringify(current.data)!==JSON.stringify(data)){conflict();return}
    res.revision=current.revision
   }
   rev=res.revision;
   try{if(!pending)localStorage.removeItem(cacheKey);else localStorage.setItem(cacheKey,JSON.stringify({rev,data:s}))}catch{}
   if(!pending)status('')
  }
 }catch(e){pending=true;status('Nicht gespeichert · '+e.message,true)}
 finally{busy=false;writing=false}
}
async function poll(){
 if(busy||$('conflict').open)return;
 if(pending&&ready){pump();return}
 if($('editDialog').open)return;
 if(ready&&(document.activeElement?.tagName==='INPUT'||document.hidden))return;
 busy=true;
 try{
  const result=await call();
  if($('editDialog').open)return;
  if(pending){if(result.revision!==rev)conflict();return}
  if(result.revision!==rev){
   const first=!ready;
   rev=result.revision;
   const cached=first?cachedState():null;
   if(cached&&JSON.stringify(cached.data)!==JSON.stringify(result.data)){
    s=cached.data;
    if(cached.rev!==rev){conflict();return}
    pending=true
   }else if(result.data){
    s=result.data;forget()
   }
   ready=true;$('lock').hidden=true;document.querySelector('main').inert=false;paint()
  }
  if(!pending)status('')
 }catch(e){
  if(!ready)$('lock').textContent=e.message+' · Erneuter Versuch …';
  status('Keine Synchronisierung',true)
 }finally{busy=false;if(ready&&pending)pump()}
}
function startDB(){
 document.querySelector('main').inert=true;
 poll();setInterval(poll,4000);window.addEventListener('pageshow',poll);
 window.addEventListener('beforeunload',event=>{if(pending||writing){event.preventDefault();event.returnValue=true}})
}

for(let g of [0,1,2,3,4,5,6,7,8,9,10,11,15,25,50,75,100,125,150])$('goal').add(new Option(g||'Ohne Ziel',g));
$('goal').onchange=e=>{s.goal=+e.target.value;refresh()};
// A single floating list avoids clipping inside the player cards.
let openPicker=null;
function rankedNames(){
 return standings(s.history||[]).rows.map(p=>p.name)
  .sort((a,b)=>a.localeCompare(b,'de',{numeric:true,sensitivity:'base'}))
}
function closePicker(restore=false){
 if(!openPicker)return;
 const {trigger}=openPicker;
 openPicker=null;
 $('playerMenu').hidden=true;
 trigger.setAttribute('aria-expanded','false');
 if(restore)trigger.focus({preventScroll:true})
}
function menuBounds(rect,count,width,height){
 const gap=6,edge=8,row=44;
 const below=height-rect.bottom-gap-edge,above=rect.top-gap-edge;
 const wanted=Math.min(10,Math.max(1,count));
 const up=below<wanted*row+2&&above>below;
 const rows=Math.max(1,Math.min(wanted,Math.floor(((up?above:below)-2)/row)));
 const h=rows*row+2,w=Math.min(width-2*edge,Math.max(260,rect.width));
 return {width:w+'px',height:h+'px',left:Math.max(edge,Math.min(rect.right-w,width-w-edge))+'px',
  top:(up?rect.top-gap-h:rect.bottom+gap)+'px'}
}
function togglePicker(i,card,input,trigger){
 const same=openPicker?.trigger===trigger;
 closePicker();
 if(same)return;
 const menu=$('playerMenu'),names=rankedNames();
 menu.replaceChildren();
 menu.setAttribute('aria-label','Rangliste für Spieler '+(i+1));
 if(!names.length)node(menu,'span','Noch keine Ranglisteneinträge');
 for(const name of names){
  const button=node(menu,'button',name);
  button.title=name;
  button.onclick=()=>{
   s.names[i]=input.value=name;
   closePicker(true);duelNote();save()
  }
 }
 Object.assign(menu.style,menuBounds(card.querySelector('.who').getBoundingClientRect(),
  names.length,window.innerWidth,window.innerHeight));
 openPicker={trigger};
 trigger.setAttribute('aria-expanded','true');
 menu.hidden=false;menu.scrollTop=0;
 if(names.length)menu.children[0].focus({preventScroll:true})
}
$('playerMenu').onkeydown=e=>{
 const items=[...$('playerMenu').children],index=items.indexOf(e.target);
 if(index<0)return;
 const pos={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:items.length-1}[e.key];
 if(typeof pos==='number'){
  e.preventDefault();items[Math.max(0,Math.min(items.length-1,pos))].focus()
 }
};
function dismissPicker(e){
 if(openPicker&&!$('playerMenu').contains(e.target)&&!openPicker.trigger.contains(e.target))closePicker()
}
window.addEventListener('pointerdown',dismissPicker,true);
window.addEventListener('focusin',dismissPicker);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&openPicker){e.preventDefault();closePicker(true)}});
window.addEventListener('resize',()=>closePicker());
window.addEventListener('scroll',()=>closePicker());

six.forEach(i=>{
 const b=document.createElement('button');b.textContent=i+1;b.onclick=()=>{s.count=i+1;refresh()};$('numbers').append(b);
 const a=document.createElement('article');a.style.setProperty('--c',colors[i]);
 a.innerHTML=`<div class="who"><b class="num">${i+1}</b><input maxlength="24" aria-label="Name Spieler ${i+1}"><button class="pickName" aria-label="Spieler ${i+1} aus Rangliste wählen" aria-expanded="false" aria-controls="playerMenu"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button></div><div class="controls"><button aria-label="Minus Spieler ${i+1}">−</button><output tabindex="0" role="button" aria-label="Punkte eingeben für Spieler ${i+1}"></output><button class="plus" aria-label="Plus Spieler ${i+1}">+</button></div><div class="progress"></div>`;
 const input=a.querySelector('input');input.value=s.names[i];input.onfocus=()=>input.select();
 const trigger=a.querySelector('.pickName');
 trigger.onclick=()=>togglePicker(i,a,input,trigger);
 input.oninput=()=>{s.names[i]=input.value;save()};
 input.onblur=()=>{input.value=s.names[i]=input.value.trim()||'Spieler '+(i+1);duelNote();save()};
 input.onkeydown=e=>{
  if(e.key==='Enter')input.blur();
  if(e.key==='ArrowDown'){e.preventDefault();togglePicker(i,a,input,trigger)}
 };
 a.querySelectorAll('.controls button').forEach((el,j)=>el.onclick=()=>{if(!scoreReady())return;manualChange(i,j?1:-1);refresh()});
 const score=a.querySelector('output');score.onclick=()=>showPad(i);
 score.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showPad(i)}};
 $('board').append(a)
});
const disciplines={'8':'8-Ball','9':'9-Ball','10':'10-Ball','14/1':'14/1'};
function gameType(id=active()){
 return s.types?.[id]||'8'
}
function setType(id,value){
 (s.types??={})[id]=value;
 const uid=s.live?.[id];
 const rec=uid&&s.history?.find(r=>r.uid===uid);
 if(rec)rec.type=value
}
function fillTypes(el){
 for(const [key,name] of Object.entries(disciplines))el.add(new Option(name,key))
}
fillTypes($('discipline'));
$('discipline').onchange=e=>{setType(active(),e.target.value);refresh();if(!$('plans').hidden)setupPlan()};
function playerName(name){
 return name.normalize('NFC').trim().replace(/\s+/g,' ')
}
function playerKey(name){
 return playerName(name).toLocaleLowerCase('de-DE')
}
function matchResults(r){
 const names=r.names.map(playerName),keys=names.map(playerKey);
 const eligible=keys.length>1&&!keys.includes('')&&new Set(keys).size===keys.length&&
  (r.entries.length>0||r.points.some(v=>v!==0));
 const best=Math.max(...r.points),draw=r.points.filter(v=>v===best).length>1;
 const outcomes=r.points.map(v=>!eligible?'unrated':v!==best?'losses':draw?'draws':'wins');
 return {names,keys,eligible,outcomes}
}
function playerGames(records,name,filter='all'){
 const key=playerKey(name),games=[];
 for(const record of records){
  if(filter!=='all'&&(record.type||'unknown')!==filter)continue;
  const {keys,outcomes}=matchResults(record);
  const index=keys.indexOf(key);
  if(index!==-1)games.push({record,index,outcome:outcomes[index]})
 }
 return games.sort((a,b)=>b.record.time-a.record.time)
}
function disciplineFilters(top,selected,records,change){
 const filters=node(top,'nav','');
 filters.setAttribute('aria-label','Nach Spielart filtern');
 const options=[['all','Alle'],...Object.entries(disciplines)];
 if(selected==='unknown'||records.some(r=>!r.type))options.push(['unknown','Ohne Angabe']);
 for(const [key,title] of options){
  const button=node(filters,'button',title);
  button.setAttribute('aria-pressed',key===selected);
  button.onclick=()=>change(key)
 }
}
let profile=null;
function openProfile(name,scroll=0){
 profile={name,scroll,filter:'all',expanded:new Set(),rivals:false,openRivals:new Set()};
 showRanking()
}
// Match the exact same group of names as the all-time standings.
function renameScope(name){
 const key=playerKey(name),taken=new Set();
 const contains=names=>{
  let found=false;
  for(const entry of names){
   const other=playerKey(entry);
   if(other===key)found=true;
   else taken.add(other)
  }
  return found
 };
 const board=contains(s.names);
 const records=(s.history||[]).filter(r=>contains(r.names));
 return {key,taken,board,records}
}
function editPlayerName(view){
 const dialog=$('renameDialog'),field=$('renameValue'),confirm=$('renameConfirm');
 const {key,taken,board,records}=renameScope(view.name);
 const count=records.length;
 if(!count)return;
 $('renameScope').textContent='„'+view.name+'“ in '+count+
  (count===1?' archivierten Partie':' archivierten Partien')+
  (board?' und am Zähler':'')+' ändern. Die Änderung gilt für alle Spielarten und Geräte.';
 field.value=view.name;
 function validate(){
  const name=playerName(field.value);
  const error=!name?'Bitte einen Namen eingeben.':
   name.length>24?'Maximal 24 Zeichen.':
   taken.has(playerKey(name))?'Dieser Name ist bereits vergeben. Bitte einen anderen wählen.':'';
  $('renameFeedback').textContent=error;
  field.setAttribute('aria-invalid',Boolean(error));
  confirm.disabled=Boolean(error)||name===view.name;
  return confirm.disabled?null:name
 }
 field.oninput=validate;
 confirm.onclick=()=>{
  if(!dialog.open||view!==profile||!ready)return;
  const name=validate();
  if(!name)return;
  const replace=names=>names.map(entry=>playerKey(entry)===key?name:entry);
  const changes=new Set(records);
  const next={...s,names:replace(s.names),history:s.history.map(r=>
   changes.has(r)?{...r,names:replace(r.names)}:r)};
  if(new Blob([JSON.stringify(next)]).size>3500000){
   $('renameFeedback').textContent='Zu wenig Speicherplatz. Bitte einen kürzeren Namen wählen.';
   return
  }
  s=next;view.name=name;dialog.close();
  [...$('board').children].forEach((a,i)=>a.querySelector('input').value=s.names[i]);
  save();showRanking()
 };
 validate();dialog.showModal();field.select()
}
$('renameCancel').onclick=()=>$('renameDialog').close();
// Count a two-player match once. Larger groups only provide head-to-head
// evidence through recorded pairings, never through the overall standings.
function opponentStats(games){
 const opponents=new Map();
 function add(record,opponent,kind,fixture){
  const name=playerName(record.names[opponent]),key=playerKey(name);
  if(!opponents.has(key))opponents.set(key,{name,key,stats:{},fixtures:[]});
  const group=opponents.get(key);
  const stats=group.stats[kind]??={games:0,wins:0,draws:0,losses:0};
  stats.games++;
  stats[fixture.outcome]++;
  group.fixtures.push({record,kind,...fixture})
 }
 for(const {record:r,index,outcome} of games){
  if(outcome==='unrated')continue;
  if(r.names.length===2){
   add(r,1-index,'duel',{outcome,score:[r.points[index],r.points[1-index]]});
   continue
  }
  for(const entry of r.entries){
   const players=Array.from(entry.g.slice(0,-1),Number),half=players.length/2;
   if(![1,2].includes(half)||!players.includes(index)||new Set(players).size!==players.length||
      players.some(i=>!Number.isInteger(i)||i<0||i>=r.names.length))continue;
   const teams=[players.slice(0,half),players.slice(half)];
   const side=teams[0].includes(index)?0:1;
   const ours=teams[side],theirs=teams[1-side];
   const result=entry.side===side+1?'wins':'losses';
   for(const opponent of theirs){
    add(r,opponent,half===1?'single':'double',{outcome:result,num:entry.num,ours,theirs})
   }
  }
 }
 return [...opponents.values()].sort((a,b)=>b.fixtures.length-a.fixtures.length||a.name.localeCompare(b.name,'de'))
}
const formats={duel:'Zweierpartie',single:'Einzel im Plan',double:'Doppel im Plan'};
function renderOpponents(area,view,games){
 const groups=opponentStats(games);
 node(area,'p','Zweierpartien zählen mit dem Endergebnis. Bei mehr als zwei Spielern zählen nur erfasste Paarungen. Doppel zählen je Gegenspieler.','rankMeta');
 if(!groups.length){
  node(area,'p','Für diese Auswahl sind keine direkten Begegnungen erfasst.');
  return
 }
 const list=node(area,'div','','opponentList');
 const heading=node(list,'div','','opponentGrid opponentHeading');
 for(const col of ['Gegner','Format','Anzahl','Siege','Remis','Niederlagen','Siegquote'])node(heading,'span',col);
 for(const group of groups){
  const item=node(list,'details',''),head=node(item,'summary','');
  for(const kind of Object.keys(formats)){
   const stats=group.stats[kind];
   if(!stats)continue;
   const row=node(head,'span','','opponentGrid');
   const rate=(stats.wins*100/stats.games).toLocaleString('de-DE',{maximumFractionDigits:1})+' %';
   for(const val of [group.name,formats[kind],stats.games,stats.wins,stats.draws,stats.losses,rate])node(row,'span',val)
  }
  const body=node(item,'div','','opponentBody');
  function expand(){
   if(body.children.length)return;
   for(const game of group.fixtures){
    const r=game.record,line=node(body,'div','','opponentResult');
    const label={wins:'Sieg',losses:'Niederlage',draws:'Remis'}[game.outcome];
    node(line,'b',label,'result-'+game.outcome);
    node(line,'span',closedAt(r)+' Uhr');
    node(line,'span',disciplines[r.type]||'Ohne Angabe');
    const team=indices=>indices.map(i=>r.names[i]).join(' + ');
    const result=game.score?view.name+'  '+game.score.join(' : ')+'  '+group.name:
     'Spiel '+game.num+' · '+team(game.ours)+' gegen '+team(game.theirs);
    node(line,'strong',result)
   }
  }
  if(view.openRivals.has(group.key)){item.open=true;expand()}
  item.ontoggle=()=>{
   if(item.open){view.openRivals.add(group.key);expand()}
   else view.openRivals.delete(group.key)
  }
 }
 list.scrollTop=view.rivalOffset||0;
 list.onscroll=()=>{view.rivalOffset=list.scrollTop}
}
function renderProfile(area,view){
 const all=playerGames(s.history||[],view.name);
 const games=all.filter(({record})=>view.filter==='all'||(record.type||'unknown')===view.filter);
 const top=node(area,'div','','rankTop');
 const title=node(top,'div','','playerTitle');
 const back=node(title,'button','‹ Rangliste');
 back.onclick=()=>{
  profile=null;showRanking();
  const list=area.querySelector('.rankScroll');
  if(list)list.scrollTop=view.scroll
 };
 node(title,'h2',view.name);
 node(title,'button','Umbenennen','renamePlayer').onclick=()=>editPlayerName(view);
 disciplineFilters(top,view.filter,all.map(g=>g.record),filter=>{
  view.filter=filter;view.expanded.clear();view.openRivals.clear();
  view.offset=view.rivalOffset=0;showRanking()
 });
 const sections=node(area,'nav','','profileSections');
 sections.setAttribute('aria-label','Spielerstatistik');
 for(const [label,rivals] of [['Partien',false],['Gegnerbilanz',true]]){
  const button=node(sections,'button',label);
  button.setAttribute('aria-pressed',rivals===view.rivals);
  button.onclick=()=>{view.rivals=rivals;showRanking()}
 }
 if(view.rivals){renderOpponents(area,view,games);return}
 const counts={wins:0,losses:0,draws:0,unrated:0};
 for(const game of games)counts[game.outcome]++;
 const rated=games.length-counts.unrated;
 const summary=node(area,'div','','playerStats');
 for(const [label,value] of [['Partien',games.length],['Siege',counts.wins],['Remis',counts.draws],
   ['Niederlagen',counts.losses],['Siegquote',rated?(100*counts.wins/rated).toLocaleString('de-DE',{maximumFractionDigits:1})+' %':'–']]){
  const metric=node(summary,'div','');
  node(metric,'b',value);node(metric,'span',label)
 }
 if(counts.unrated)node(area,'p',counts.unrated+' ohne Wertung · Die Siegquote berücksichtigt nur gewertete Partien.','rankMeta');
 const list=node(area,'div','','playerGames');
 if(!games.length)node(list,'p','Keine Partien in dieser Auswahl.');
 const labels={wins:'Sieg',losses:'Niederlage',draws:'Remis',unrated:'Ohne Wertung'};
 for(const {record:r,outcome} of games){
  const item=node(list,'details',''),head=node(item,'summary','');
  node(head,'b',labels[outcome],'outcome result-'+outcome);
  const meta=node(head,'span','','playerMeta');
  node(meta,'b',disciplines[r.type]||'Ohne Angabe');
  node(meta,'span',closedAt(r)+' Uhr');
  const results=node(head,'span','','playerScores');
  r.names.forEach((name,i)=>{
   const chip=node(results,'span','',playerKey(name)===playerKey(view.name)?'ownScore':'');
   node(chip,'span',name||'–');node(chip,'b',r.points[i])
  });
  const body=node(item,'div','','playerBody');
  function expand(){
   if(body.children.length)return;
   node(body,'p',r.kind+(r.goal?' · Ziel '+r.goal:'')+(r.opening?' · '+openingText(r):''),'rankMeta');
   drawSequence(body,r)
  }
  if(view.expanded.has(r.uid)){item.open=true;expand()}
  item.ontoggle=()=>{
   if(item.open){view.expanded.add(r.uid);expand()}
   else view.expanded.delete(r.uid)
  }
 }
 list.scrollTop=view.offset||0;
 list.onscroll=()=>{view.offset=list.scrollTop}
}
function standings(records,filter='all'){
 const players=new Map();
 let counted=0,skipped=0;
 for(const r of records){
  if(filter!=='all'&&(r.type||'unknown')!==filter)continue;
  const {names,keys,eligible,outcomes}=matchResults(r);
  if(!eligible){skipped++;continue}
  counted++;
  keys.forEach((key,i)=>{
   const p=players.get(key)||{name:names[i],games:0,wins:0,draws:0,losses:0};
   p.games++;
   p[outcomes[i]]++;
   players.set(key,p)
  })
 }
 const compare=(a,b)=>b.wins-a.wins||b.wins*a.games-a.wins*b.games;
 const rows=[...players.values()].sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name,'de'));
 rows.forEach((p,i)=>p.rank=i&&!compare(p,rows[i-1])?rows[i-1].rank:i+1);
 return {rows,counted,skipped}
}
let rankingFilter='all';
function showRanking(){
 selectTab(false);
 $('arenaTab').setAttribute('aria-pressed',false);
 $('rankTab').setAttribute('aria-pressed',true);
 for(const id of ['players','target','typeLabel','board','bottom'])$(id).hidden=true;
 const area=$('ranking');area.hidden=false;area.replaceChildren();
 if(profile){renderProfile(area,profile);return}
 const {rows,counted,skipped}=standings(s.history||[],rankingFilter);
 const top=node(area,'div','','rankTop');
 node(top,'h2','Ewige Rangliste');
 disciplineFilters(top,rankingFilter,s.history||[],key=>{rankingFilter=key;showRanking()});
 node(area,'p',counted+' gewertete Partien · '+rows.length+' Spieler'+(skipped?' · '+skipped+' ohne Wertung':''),'rankMeta');
 if(!rows.length)node(area,'p','Noch keine gewerteten Partien in dieser Auswahl.');
 else{
  const wrap=node(area,'div','','rankScroll'),table=node(wrap,'table','');
  const head=table.insertRow();
  for(const col of ['Platz','Spieler','Partien','Siege','Remis','Niederlagen','Siegquote'])node(head,'th',col);
  for(const p of rows){
   const tr=table.insertRow();
   if(p.rank===1)tr.className='leader';
   tr.insertCell().textContent=p.rank;
   const player=node(tr.insertCell(),'button',p.name,'rankPlayer');
   player.setAttribute('aria-label','Alle Partien von '+p.name);
   player.onclick=()=>openProfile(p.name,wrap.scrollTop);
   for(const val of [p.games,p.wins,p.draws,p.losses,(100*p.wins/p.games).toLocaleString('de-DE',{maximumFractionDigits:1})+' %'])tr.insertCell().textContent=val
  }
 }
 node(area,'p','Ein Gesamtsieg je Partie · Bei Gleichstand an der Spitze erhalten die Führenden ein Remis. Sortiert nach Siegen, dann Siegquote.','rankMeta');
 if(skipped)node(area,'small','Ohne Wertung bleiben Solospiele, leere Spielstände und Partien mit fehlenden oder doppelten Namen.')
}
$('rankTab').onclick=()=>{profile=null;showRanking()};

// A manual entry is [player index, delta]. A planned win is [plan ID, game number].
// The winner is resolved from the result so correcting a winner keeps the original slot.
function manualChange(player,delta){
 stack.push([...s.scores]);if(stack.length>100)stack.shift();
 (s.sequence??=[]).push([player,delta]);
 s.scores[player]+=delta
}
function trackResult(id,num,add){
 const seq=s.sequence??=[];
 if(add)seq.push([id,num]);
 else{
  const index=seq.findIndex(([key,game])=>key===id&&game===num);
  if(index>=0)seq.splice(index,1)
 }
}
$('undo').onclick=()=>{
 if(stack.length){
  s.scores=stack.pop();
  const index=s.sequence?.findLastIndex(([key])=>typeof key==='number');
  if(index>=0)s.sequence.splice(index,1)
 }
 refresh()
};

// Store only the active plan's game numbers and the visible players' manual changes.
function archiveSequence(id,rec){
 const played=new Set(rec.entries.map(e=>e.num)),order=[];
 const credits=rec.names.map(()=>[]);
 for(const [key,value] of s.sequence||[]){
  if(typeof key==='string'){
   if(key===id&&played.delete(value))order.push(value);
   continue
  }
  if(key>=rec.names.length)continue;
  const pool=credits[key];
  let delta=value;
  // In rack games minus retracts this player's latest manual credit.
  if(rec.type!=='14/1'){
   while(delta<0&&pool.length){
    const credit=pool[pool.length-1],take=Math.min(credit[1],-delta);
    credit[1]-=take;delta+=take;
    if(!credit[1])pool.pop()
   }
  }
  if(delta){
   const item=[key,delta];order.push(item);
   if(delta>0)pool.push(item)
  }
 }
 return order.filter(item=>!Array.isArray(item)||item[1])
}
function winningPlayers(e){
 const half=(e.g.length-1)/2;
 return [...e.g.slice((e.side-1)*half,e.side*half)].map(Number)
}
function sequenceView(r){
 const byNumber=new Map(r.entries.map(e=>[e.num,e]));
 const steps=[],base=[...r.points],straight=r.type==='14/1';
 const add=(players,delta,num)=>{
  if(players.some(p=>!Number.isInteger(p)||p<0||p>=r.names.length))return;
  for(const p of players)base[p]-=delta;
  steps.push({players,delta,num})
 };
 const match=e=>add(winningPlayers(e),1,e.num);
 const order=r.sequence||[],known=new Set(order.filter(Number.isInteger));
 const missing=r.entries.filter(e=>!known.has(e.num));
 // Older two-player racks were always appended. Plan numbers alone cannot date a win.
 const planned=missing.length>0&&r.names.length>2;
 if(!planned)missing.forEach(match);
 for(const item of order){
  if(Array.isArray(item))add([item[0]],item[1],null);
  else if(byNumber.has(item)){match(byNumber.get(item));byNumber.delete(item)}
 }
 const counts=[...base];
 for(const step of steps){
  for(const p of step.players)counts[p]+=step.delta;
  step.score=[...counts]
 }
 return {steps,base,planned,straight,uncertain:missing.length>0&&base.some(Boolean)}
}
function drawSequence(parent,r){
 if(r.names.length<2)return;
 const {steps,base,planned,straight,uncertain}=sequenceView(r);
 if(planned){
  const legacy=node(parent,'section','','sequence');
  node(legacy,'h3','Sieger nach Spielplan');
  node(legacy,'p','Für diese Begegnungen ist nur die Spielplanreihenfolge bekannt.','sequenceNote');
  const list=node(legacy,'ol','','wins'),known=new Set(r.sequence||[]);
  for(const entry of r.entries){
   if(known.has(entry.num))continue;
   const players=winningPlayers(entry),chip=node(list,'li','');
   chip.style.setProperty('--winner',colors[players[0]]);
   node(chip,'small','Spiel '+entry.num);
   node(chip,'b',players.map(p=>r.names[p]).join(' + '))
  }
 }
 if(!steps.length){
  if(!planned&&r.points.some(Boolean))node(parent,'p','Für diese Partie ist nur der Endstand gespeichert.','sequenceNote');
  return
 }
 const box=node(parent,'section','','sequence');
 const points=straight||steps.some(step=>step.delta!==1);
 node(box,'h3',points?'Punkteverlauf':'Siegerfolge');
 node(box,'p','Spielstand in der Reihenfolge '+r.names.join(' · '),'sequenceNote');
 if(base.some(Boolean)||planned){
  node(box,'p',uncertain?'Nur die erfassten Begegnungen sind geordnet. Frühere manuelle Punkte sind zeitlich nicht zugeordnet.':
   'Stand vor Beginn der Aufzeichnung · '+base.join(' : '),'sequenceNote')
 }
 const list=node(box,'ol','','wins');
 for(const [i,step] of steps.entries()){
  const chip=node(list,'li','');
  chip.style.setProperty('--winner',colors[step.players[0]]);
  node(chip,'small','#'+(i+1)+(step.num&&r.names.length>2?' · Spiel '+step.num:''));
  node(chip,'b',step.players.map(p=>r.names[p]).join(' + ')+
   (points?' '+(step.delta>0?'+':'')+step.delta:''));
  if(!uncertain)node(chip,'span',step.score.join(' : '))
 }
}
$('reset').onclick=askFinish;
$('yes').onclick=closeGame;
function refresh(write=true){
 if(write&&!save())return;
 $('board').className='n'+s.count;
 $('goal').value=s.goal;$('discipline').value=gameType();
 $('undo').disabled=!stack.length;
 $('note').hidden=s.count===2;duelNote();
 $('note').textContent='Für 14/1 den Punktestand antippen';
 for(const [id,index] of [['numbers',s.count-1]])[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
 const breaker=displayedBreaker();
 const pts=totals(),visible=pts.slice(0,s.count),max=Math.max(...visible);
 [...$('board').children].forEach((a,i)=>{
 a.setAttribute('data-break',i===breaker?'yes':'no');
 a.style.display=i<s.count?'':'none';
 const x=pts[i],g=Number(s.goal),out=a.querySelector('output');
 out.textContent=x;out.style.setProperty('--sz',[0,33,30,21,16,13][String(x).length]+'cqw');
 a.querySelector('.controls button').disabled=s.scores[i]===-9999;a.querySelector('.plus').disabled=s.scores[i]>=9999;
 let status=g&&x>=g?'Ziel erreicht':g&&x===g-1?'Matchball':s.count>1&&x===max&&visible.filter(y=>y===x).length===1?'Führt':'';
 if(i===breaker)status='● NÄCHSTES BREAK'+(status==='Matchball'?' · Matchball':'');
 a.querySelector('.progress').innerHTML=`<div class="info">${g?x+' / '+g:'Offenes Spiel'}<strong>${status}</strong></div>`+(!g?'':g<=15?'<div class="bar seg">'+Array.from({length:g},(_,k)=>'<i class="'+(k<x?'on':'')+'"></i>').join('')+'</div>':'<div class="bar"><i style="width:'+Math.max(0,Math.min(100,x/g*100))+'%"></i></div>');
 })
}
const schedules={"3001":["010","020","212","011","022","211","011","020","212"],"3002":["020","010","121","022","011","122","022","010","121"],"3012":["121","101","020","122","100","022","122","101","020"],"4001":["010","232","020","131","030","121","011","233","022","133","033","122","010","233","022","131","030","121"],"4002":["020","131","010","232","030","212","022","133","011","233","033","211","020","133","011","232","030","212"],"4003":["030","121","010","323","020","313","033","122","011","322","022","311","030","122","011","323","020","313"],"4012":["121","030","101","232","131","202","122","033","100","233","133","200","121","033","100","232","131","202"],"4013":["131","020","101","323","121","303","133","022","100","322","122","300","131","022","100","323","121","303"],"4023":["232","010","202","313","212","303","233","011","200","311","211","300","232","011","200","313","212","303"],"4101":["010","232","01231","020","131","02132","030","121","03123","011","233","01232","022","133","02133","033","122","03121","010","233","01230","022","131","02130","030","121","03123"],"4102":["020","131","02132","010","232","01231","030","212","03213","022","133","02131","011","233","01233","033","211","03212","020","133","02130","011","232","01230","030","212","03213"],"4103":["030","121","03123","010","323","01321","020","313","02312","033","122","03121","011","322","01322","022","311","02313","030","122","03120","011","323","01320","020","313","02312"],"4112":["121","030","12032","101","232","10230","131","202","13203","122","033","12030","100","233","10233","133","200","13202","121","033","12031","100","232","10231","131","202","13203"],"4113":["131","020","13023","101","323","10320","121","303","12302","133","022","13020","100","322","10322","122","300","12303","131","022","13021","100","323","10321","121","303","12302"],"4123":["232","010","23013","202","313","20310","212","303","21301","233","011","23010","200","311","20311","211","300","21303","232","011","23012","200","313","20312","212","303","21301"],"5001":["010","232","141","202","313","040","212","343","030","242","011","233","144","200","311","044","211","344","033","244","010","232","141","202","313","044","211","343","030","244"],"5002":["020","131","242","101","323","040","121","343","030","141","022","133","244","100","322","044","122","344","033","144","020","131","242","101","323","044","122","343","030","144"],"5003":["030","121","343","101","232","040","131","242","020","141","033","122","344","100","233","044","133","244","022","144","030","121","343","101","232","044","133","242","020","144"],"5004":["040","121","434","101","242","030","141","232","020","131","044","122","433","100","244","033","144","233","022","133","040","121","434","101","242","033","144","232","020","133"],"5012":["121","030","242","010","323","141","020","343","131","040","122","033","244","011","322","144","022","344","133","044","121","030","242","010","323","144","022","343","131","044"],"5013":["131","020","343","010","232","141","030","242","121","040","133","022","344","011","233","144","033","244","122","044","131","020","343","010","232","144","033","242","121","044"],"5014":["141","020","434","010","242","131","040","232","121","030","144","022","433","011","244","133","044","233","122","033","141","020","434","010","242","133","044","232","121","033"],"5023":["232","010","343","020","131","242","030","141","212","040","233","011","344","022","133","244","033","144","211","044","232","010","343","020","131","244","033","141","212","044"],"5024":["242","010","434","020","141","232","040","131","212","030","244","011","433","022","144","233","044","133","211","033","242","010","434","020","141","233","044","131","212","033"],"5034":["343","010","424","030","141","323","040","121","313","020","344","011","422","033","144","322","044","122","311","022","343","010","424","030","141","322","044","121","313","022"],"6001":["010","353","242","151","202","343","414","050","232","313","040","252","303","212","454","011","355","244","155","200","344","411","055","233","311","044","255","300","211","455","010","355","242","151","202","343","414","050","232","313","040","255","303","211","454"],"6002":["020","353","141","252","101","343","424","050","131","323","040","151","303","121","454","022","355","144","255","100","344","422","055","133","322","044","155","300","122","455","020","355","141","252","101","343","424","050","131","323","040","155","303","122","454"],"6003":["030","252","141","353","101","242","434","050","121","232","040","151","202","131","454","033","255","144","355","100","244","433","055","122","233","044","155","200","133","455","030","255","141","353","101","242","434","050","121","232","040","155","202","133","454"],"6004":["040","252","131","454","101","232","343","050","121","242","030","151","202","141","353","044","255","133","455","100","233","344","055","122","244","033","155","200","144","355","040","255","131","454","101","232","343","050","121","242","030","155","202","144","353"],"6005":["050","242","131","545","101","232","353","040","121","252","030","141","202","151","343","055","244","133","544","100","233","355","044","122","255","033","144","200","155","344","050","244","131","545","101","232","353","040","121","252","030","144","202","155","343"],"6012":["121","353","040","252","010","343","424","151","030","323","141","050","313","020","454","122","355","044","255","011","344","422","155","033","322","144","055","311","022","455","121","355","040","252","010","343","424","151","030","323","141","055","313","022","454"],"6013":["131","252","040","353","010","242","434","151","020","232","141","050","212","030","454","133","255","044","355","011","244","433","155","022","233","144","055","211","033","455","131","255","040","353","010","242","434","151","020","232","141","055","212","033","454"],"6014":["141","252","030","454","010","232","343","151","020","242","131","050","212","040","353","144","255","033","455","011","233","344","155","022","244","133","055","211","044","355","141","255","030","454","010","232","343","151","020","242","131","055","212","044","353"],"6015":["151","242","030","545","010","232","353","141","020","252","131","040","212","050","343","155","244","033","544","011","233","355","144","022","255","133","044","211","055","344","151","244","030","545","010","232","353","141","020","252","131","044","212","055","343"],"6023":["232","151","040","353","020","141","434","252","010","131","242","050","121","030","454","233","155","044","355","022","144","433","255","011","133","244","055","122","033","455","232","155","040","353","020","141","434","252","010","131","242","055","121","033","454"],"6024":["242","151","030","454","020","131","343","252","010","141","232","050","121","040","353","244","155","033","455","022","133","344","255","011","144","233","055","122","044","355","242","155","030","454","020","131","343","252","010","141","232","055","121","044","353"],"6025":["252","141","030","545","020","131","353","242","010","151","232","040","121","050","343","255","144","033","544","022","133","355","244","011","155","233","044","122","055","344","252","144","030","545","020","131","353","242","010","151","232","044","121","055","343"],"6034":["343","151","020","454","030","121","242","353","010","141","323","050","131","040","252","344","155","022","455","033","122","244","355","011","144","322","055","133","044","255","343","155","020","454","030","121","242","353","010","141","323","055","131","044","252"],"6035":["353","141","020","545","030","121","252","343","010","151","323","040","131","050","242","355","144","022","544","033","122","255","344","011","155","322","044","133","055","244","353","144","020","545","030","121","252","343","010","151","323","044","131","055","242"],"6045":["454","131","020","535","040","121","252","434","010","151","424","030","141","050","232","455","133","022","533","044","122","255","433","011","155","422","033","144","055","233","454","133","020","535","040","121","252","434","010","151","424","033","141","055","232"],"6101":["010","343","252","01341","151","232","040","15235","030","454","212","03454","242","313","050","24312","353","202","414","35203","344","255","011","34254","233","044","155","23040","455","211","033","45215","311","055","244","31051","200","411","355","20412","010","255","343","25015","151","040","232","04150","030","211","454","21031","242","055","313","05244","353","414","202","41353"],"6102":["020","343","151","02342","252","131","040","25135","030","454","121","03454","141","323","050","14321","353","101","424","35103","344","155","022","34154","133","044","255","13040","455","122","033","45125","322","055","144","32052","100","422","355","10421","020","155","343","15025","252","040","131","04250","030","122","454","12032","141","055","323","05144","353","424","101","42353"],"6103":["030","242","151","03243","353","121","040","35125","020","454","131","02454","141","232","050","14231","252","101","434","25102","244","155","033","24154","122","044","355","12040","455","133","022","45135","233","055","144","23053","100","433","255","10431","030","155","242","15035","353","040","121","04350","020","133","454","13023","141","055","232","05144","252","434","101","43252"],"6104":["040","232","151","04234","454","121","030","45125","020","353","141","02353","131","242","050","13241","252","101","343","25102","233","155","044","23153","122","033","455","12030","355","144","022","35145","244","055","133","24054","100","344","255","10341","040","155","232","15045","454","030","121","03450","020","144","353","14024","131","055","242","05133","252","343","101","34252"],"6105":["050","232","141","05235","545","121","030","54124","020","343","151","02343","131","252","040","13251","242","101","353","24102","233","144","055","23143","122","033","544","12030","344","155","022","34154","255","044","133","25045","100","355","244","10351","050","144","232","14054","545","030","121","03540","020","155","343","15025","131","044","252","04133","242","353","101","35242"],"6112":["121","343","050","12342","252","030","141","25035","131","454","020","13454","040","323","151","04320","353","010","424","35013","344","055","122","34054","033","144","255","03141","455","022","133","45025","322","155","044","32152","011","422","355","01420","121","055","343","05125","252","141","030","14251","131","022","454","02132","040","155","323","15044","353","424","010","42353"],"6113":["131","242","050","13243","353","020","141","35025","121","454","030","12454","040","232","151","04230","252","010","434","25012","244","055","133","24054","022","144","355","02141","455","033","122","45035","233","155","044","23153","011","433","255","01430","131","055","242","05135","353","141","020","14351","121","033","454","03123","040","155","232","15044","252","434","010","43252"],"6114":["141","232","050","14234","454","020","131","45025","121","353","040","12353","030","242","151","03240","252","010","343","25012","233","055","144","23053","022","133","455","02131","355","044","122","35045","244","155","033","24154","011","344","255","01340","141","055","232","05145","454","131","020","13451","121","044","353","04124","030","155","242","15033","252","343","010","34252"],"6115":["151","232","040","15235","545","020","131","54024","121","343","050","12343","030","252","141","03250","242","010","353","24012","233","044","155","23043","022","133","544","02131","344","055","122","34054","255","144","033","25145","011","355","244","01350","151","044","232","04154","545","131","020","13541","121","055","343","05125","030","144","252","14033","242","353","010","35242"],"6123":["232","141","050","23143","353","010","242","35015","212","454","030","21454","040","131","252","04130","151","020","434","15021","144","055","233","14054","011","244","355","01242","455","033","211","45035","133","255","044","13253","022","433","155","02430","232","055","141","05235","353","242","010","24352","212","033","454","03213","040","255","131","25044","151","434","020","43151"],"6124":["242","131","050","24134","454","010","232","45015","212","353","040","21353","030","141","252","03140","151","020","343","15021","133","055","244","13053","011","233","455","01232","355","044","211","35045","144","255","033","14254","022","344","155","02340","242","055","131","05245","454","232","010","23452","212","044","353","04214","030","255","141","25033","151","343","020","34151"],"6125":["252","131","040","25135","545","010","232","54014","212","343","050","21343","030","151","242","03150","141","020","353","14021","133","044","255","13043","011","233","544","01232","344","055","211","34054","155","244","033","15245","022","355","144","02350","252","044","131","04254","545","232","010","23542","212","055","343","05215","030","244","151","24033","141","353","020","35141"],"6134":["343","121","050","34124","454","010","323","45015","313","252","040","31252","020","141","353","02140","151","030","242","15031","122","055","344","12052","011","322","455","01323","255","044","311","25045","144","355","022","14354","033","244","155","03240","343","055","121","05345","454","323","010","32453","313","044","252","04314","020","355","141","35022","151","242","030","24151"],"6135":["353","121","040","35125","545","010","323","54014","313","242","050","31242","020","151","343","02150","141","030","252","14031","122","044","355","12042","011","322","544","01323","244","055","311","24054","155","344","022","15345","033","255","144","03250","353","044","121","04354","545","323","010","32543","313","055","242","05315","020","344","151","34022","141","252","030","25141"],"6145":["454","121","030","45125","535","010","424","53013","414","232","050","41232","020","151","434","02150","131","040","252","13041","122","033","455","12032","011","422","533","01424","233","055","411","23053","155","433","022","15435","044","255","133","04250","454","033","121","03453","535","424","010","42534","414","055","232","05415","020","433","151","43022","131","252","040","25131"]};
let who=0,digits='';
function showPad(i){
 if(!scoreReady())return;
 who=i;digits='';
 $('person').textContent=s.names[i]+' · '+totals()[i]+' Punkte';
 drawPad();$('pad').showModal()
}
function drawPad(){
 $('amount').textContent=digits||'0';
 $('subtract').disabled=!+digits||s.scores[who]-Number(digits)<-9999;
 $('add').disabled=!+digits||s.scores[who]+Number(digits)>9999
}
function keypress(k){
 if(k==='⌫')digits=digits.slice(0,-1);
 else if(k==='C')digits='';
 else if(digits.length<4)digits=String(Number(digits+k));
 drawPad()
}
for(const k of '123456789C0⌫'){
 const b=document.createElement('button');b.textContent=k;b.onclick=()=>keypress(k);$('keys').append(b)
}
$('pad').onkeydown=e=>{
 if(/^\d$/.test(e.key)||e.key==='Backspace'){e.preventDefault();keypress(e.key==='Backspace'?'⌫':e.key)}
};
$('cancel').onclick=()=>$('pad').close();
function applyPoints(sign){
 const x=s.scores[who]+sign*Number(digits);
 if(!+digits||Math.abs(x)>9999)return;
 manualChange(who,x-s.scores[who]);$('pad').close();refresh()
}
$('add').onclick=()=>applyPoints(1);
$('subtract').onclick=()=>applyPoints(-1);
$('backCount').onclick=()=>selectTab(false);
function selectTab(plan){
 closePicker();
 $('ranking').hidden=true;$('rankTab').setAttribute('aria-pressed',false);
 $('typeLabel').hidden=false;$('discipline').value=gameType();
 $('history').hidden=true;$('pastTab').setAttribute('aria-pressed',false);if(!plan)refresh(false);
 $('arenaTab').setAttribute('aria-pressed',!plan);$('planTab').setAttribute('aria-pressed',plan);
 for(const id of ['board','bottom','players','target'])$(id).hidden=plan;
 $('plans').hidden=!plan;
 if(plan)setupPlan()
}
$('arenaTab').onclick=()=>selectTab(false);
$('planTab').onclick=()=>selectTab(true);
// Two independent decisions, as in the BSVP match preparation.
// Existing games retain their recorded turns without inventing a lag winner.
function needsOpening(){
 return s.count===2&&!s.opening&&!s.duel?.length&&s.duelNext==null&&!s.scores[0]&&!s.scores[1]
}
function scoreReady(){
 if(!needsOpening())return true;
 prepareOpening();return false
}
function breakParity(){
 return Math.abs(s.scores[0]+s.scores[1]+(s.duel?.length||0))%2
}
function nextBreaker(){
 if(s.opening)return (s.breakSeed??s.opening.first)^breakParity();
 const last=s.duel?.at(-1);
 return s.duelNext??(last?1-last.breaker:0)
}
function duelDone(){
 return s.count===2&&s.goal>0&&totals().slice(0,2).some(x=>x>=s.goal)
}
function displayedBreaker(){
 if(s.count!==2||needsOpening()||duelDone()||gameType()==='14/1')return null;
 return nextBreaker()
}
function openingText(record){
 const o=record.opening;
 return o?'Lag: '+record.names[o.lag]+' · Erstes Break: '+record.names[o.first]:'Lag & erstes Break'
}
function prepareOpening(){
 const source=s,dialog=$('openingDialog');
 function step(lag){
  const first=lag!==undefined;
  $('openingTitle').textContent=first?'Wer hat das erste Break?':'Wer hat das Ausstoßen (Lag) gewonnen?';
  $('openingInfo').textContent=first?'Lag gewonnen: '+source.names[lag]:
   (source.opening?openingText(source):source.names.slice(0,2).join(' – '));
  $('openingBack').hidden=!first;
  $('openingBack').onclick=()=>step();
  const choices=$('openingChoices');choices.replaceChildren();
  for(let player=0;player<2;player++){
   const b=node(choices,'button',source.names[player]);
   b.style.borderColor=colors[player];
   b.onclick=()=>{
    if(!first){step(player);return}
    const opening={lag,first:player};
    if(!s.opening||s.opening.first!==player){
     delete s.breakSeed;
     if(s.duel?.length&&!s.scores[0]&&!s.scores[1])s.duel[0].breaker=player
    }
    s.opening=opening;delete s.duelNext;
    dialog.close();refresh();
    if(!$('plans').hidden)setupPlan()
   }
  }
 }
 step();dialog.showModal()
}
$('openingCancel').onclick=()=>$('openingDialog').close();
$('planOpening').onclick=()=>prepareOpening();
function duelPicker(parent,match,index){
 const pick=node(parent,'select','');
 pick.setAttribute('aria-label','Anstoß Partie '+(index+1));
 for(let p=0;p<2;p++)pick.add(new Option(s.names[p],p));
 pick.value=String(match?match.breaker:nextBreaker());
 pick.onchange=()=>{
  if(match)match.breaker=Number(pick.value);
  else if(s.opening){
   if(!s.duel?.length&&!s.scores[0]&&!s.scores[1])s.opening.first=Number(pick.value);
   s.breakSeed=Number(pick.value)^breakParity()
  }
  else s.duelNext=Number(pick.value);
  if(s.opening&&match){
   if(index===0&&!s.scores[0]&&!s.scores[1])s.opening.first=match.breaker;
   if(index===s.duel.length-1)s.breakSeed=(1-match.breaker)^breakParity()
  }
  refresh();
  if(!$('plans').hidden)renderDuel()
 }
}
function duelNote(){
 const label=$('duelNote');
 label.hidden=s.count!==2;
 if(label.hidden)return;
 label.replaceChildren();
 if(displayedBreaker()!=null){
  node(label,'span','Anstoß');
  duelPicker(label,null,s.duel?.length||0)
 }
 const edit=node(label,'button',openingText(s),'openingEdit');
 edit.onclick=()=>prepareOpening()
}
function renderDuel(){
 const games=s.duel||[],box=$('rows');
 box.replaceChildren();
 const points=totals();
 const straight=gameType()==='14/1',pendingSetup=needsOpening(),done=duelDone();
 $('planOpening').textContent=openingText(s);
 $('summary').textContent=(pendingSetup?'Lag & erstes Break wählen':done?'Ziel erreicht':straight?'14/1 · Punkte am Zähler erfassen':'Partie '+(games.length+1))+' · Stand '+points[0]+' : '+points[1];
 $('next').disabled=pendingSetup||straight||done;
 for(let i=games.length;i>=0;i--){
  if(i===games.length&&(pendingSetup||straight||done))continue;
  const match=games[i],row=box.insertRow();
  if(!match)row.className='current';
  row.insertCell().textContent=i+1;
  row.insertCell().textContent=s.names.slice(0,2).join(' – ');
  duelPicker(row.insertCell(),match,i);
  const cell=row.insertCell();
  for(let side of [1,2]){
   const win=node(cell,'button',s.names[side-1]);
   const selected=match?.side===side;
   win.setAttribute('aria-pressed',selected);
   win.setAttribute('aria-label','Partie '+(i+1)+' · Sieg für '+s.names[side-1]);
   if(selected)win.className='win';
   if(selected&&i!==games.length-1)win.disabled=true;
   win.onclick=()=>{
    if(!match){
     (s.duel??=[]).push({breaker:nextBreaker(),side});
     trackResult('duel',s.duel.length,true);
     delete s.duelNext
    }else if(!selected)match.side=side;
    else if(i===games.length-1){
     trackResult('duel',games.length,false);
     const previous=games.pop().breaker;
     if(s.opening)s.breakSeed=previous^breakParity();else s.duelNext=previous
    }
    refresh();renderDuel()
   }
  }
 }
}

function setupPlan(){
 $('discipline').value=gameType();
 const n=s.count;
 $('planOpening').hidden=n!==2;
 $('few').hidden=n>=2;
 for(const el of ['planOpts','planInfo','scroll'])$(el).hidden=n<2;
 $('rows').replaceChildren();$('pair').replaceChildren();
 if(n<2){
  $('hintFew').textContent=s.names.slice(0,n).join(' · ')+' — Für Spielpläne bitte mindestens 2 Spieler am Zähler wählen.';
  return
 }
 $('pairLabel').hidden=$('kindLabel').hidden=n===2;
 $('planTip').textContent=n===2?(gameType()==='14/1'?'Kein Wechselanstoß':'Wechselanstoß · Sieger antippen'):'Anstoß möglichst bei jedem zweiten Einsatz.';
 if(n===2){
  $('roster').textContent='2 Spieler';
  renderDuel();$('scroll').scrollTop=0;return
 }
 const id=active();
 $('roster').textContent=n+' Spieler';
 const singles=n!==4&&n!==6;
 $('kind').options[1].hidden=singles;$('kind').options[1].disabled=singles;
 $('kind').value=id[1];$('kind').disabled=singles;

 for(const k of Object.keys(schedules).sort())if(k.startsWith(id.slice(0,2))){
  $('pair').add(new Option(s.names[k[2]]+' – '+s.names[k[3]],k))
 }
 $('pair').value=id;renderPlan();$('scroll').scrollTop=0
}
function rememberPlan(id){
 s.planByCount??={};
 if(Object.hasOwn(schedules,s.plan))s.planByCount[s.plan[0]]=s.plan;
 s.planByCount[s.count]=id;s.plan=id
}
function changePlan(id){if(!Object.hasOwn(schedules,id)||id[0]!==String(s.count))return;rememberPlan(id);if(save())setupPlan()}
$('kind').onchange=()=>changePlan(String(s.count)+$('kind').value+$('pair').value.slice(2));
$('pair').onchange=()=>changePlan($('pair').value);
$('clear').onclick=askFinish;

$('next').onclick=()=>$('rows').querySelector('.current')?.scrollIntoView({block:'center'});

const mirroredBreaks={"3001":"121002021","3002":"212001012","3012":"202110102","4001":"132332020101120332","4002":"231331010202210331","4003":"321221010303310221","4012":"230330101212201330","4013":"320220101313301220","4023":"310110202323302110","4101":"132231321020010013122033321","4102":"231132312010020023211033312","4103":"321123213010030032311022213","4112":"230032302101121123200133302","4113":"320023203101131132300122203","4123":"310013103202232231300211103","5001":"134014143402123023021340102432","5002":"234024243401213013012340201431","5003":"324034342401312012013240301421","5004":"423043432301412012014230401321","5012":"234124243410203103102341210430","5013":"324134342410302102103241310420","5014":"423143432310402102104231410320","5023":"314234341420301201203142320410","5024":"413243431320401201204132420310","5034":"412342421230401301304123430210","6001":"154504153145015032123402302324134504153142025","6002":"254504253245025031213401301314234504253241015","6003":"354504352345035021312401201214324504352341015","6004":"453503452435045021412301201213423503452431015","6005":"543403542534054021512301201213523403542531014","6012":"254514253245125130203410310304234514253240105","6013":"354514352345135120302410210204324514352340105","6014":"453513452435145120402310210203423513452430105","6015":"543413542534154120502310210203523413542530104","6023":"354524351345235210301420120104314524351340205","6024":"453523451435245210401320120103413523451430205","6025":"543423541534254210501320120103513423541530204","6034":"452532451425345310401230130102412532451420305","6035":"542432541524354310501230130102512432541520304","6045":"532342531523453410501240140102512342531520403","6101":"145353423510415350123205201242013020243412405431325340155104","6102":"245353413520425350213105102141023010143421405432315340255204","6103":"345252412530435250312105103141032010142431405423215240355304","6104":"435252312540345250412105104131042010132341305324215230455403","6105":"534242312450354240512104105131052010132351304325214230544503","6112":"245353403521425351203015012040123101043420415432305341255214","6113":"345252402531435251302015013040132101042430415423205241355314","6114":"435252302541345251402015014030142101032340315324205231455413","6115":"534242302451354241502014015030152101032350314325204231544513","6123":"345151401532435152301025023040231202041430425413105142355324","6124":"435151301542345152401025024030241202031340325314105132455423","6125":"534141301452354142501024025030251202031350324315104132544523","6134":"425151201543245153401035034020341303021240235214105123455432","6135":"524141201453254143501034035020351303021250234215104123544532","6145":"523131201354253134501043045020451404021250243215103124533542"};
// One state per player's previous appearances. Sitting out leaves that state untouched.
function rotateBreaks(games,n,locks){
 const size=games.length;
 const rows=games.map((g,i)=>{
  const players=[...g.slice(0,-1)].map(Number);
  const fixed=locks[i];
  return {players,choices:fixed==='-'?players:[Number(fixed)],mask:players.reduce((v,p)=>v|(1<<p),0)}
 });
 const zeros=()=>Array(n).fill(0);
 // Minimum remaining repeated turns for each possible set of previous breakers.
 const lower=Array.from({length:size+1},()=>new Uint16Array(1<<n));
 let seen=0;
 for(const row of rows){row.seen=seen;seen|=row.mask}
 for(let i=size-1;i>=0;i--){
  const {choices,mask,seen}=rows[i];
  for(let prev=0;prev<(1<<n);prev++){
   let best=Infinity;
   for(const p of choices){
    const repeat=(prev>>p)&1;
    const miss=mask&seen&~(prev|(1<<p));
    const cost=repeat*2+pop[miss]+lower[i+1][(prev&~mask)|(1<<p)];
    if(cost<best)best=cost
   }
   lower[i][prev]=best
  }
 }
 const remaining=Array.from({length:size+1},zeros),forced=Array.from({length:size+1},zeros);
 for(let i=size-1;i>=0;i--)for(let p=0;p<n;p++){
  const has=rows[i].choices.includes(p);
  remaining[i][p]=remaining[i+1][p]+Number(has);
  forced[i][p]=forced[i+1][p]+Number(has&&rows[i].choices.length===1)
 }
 let frontier=[{mask:0,faults:zeros(),counts:zeros(),wait:zeros().fill(-1),path:'',cost:0,stretch:0,spread:0}];
 const lo=Math.floor(size/n),hi=Math.ceil(size/n);
 for(let i=0;i<size;i++){
  const {players,choices,mask,seen}=rows[i],next=new Map();
  for(const prev of frontier)for(const p of choices){
   const counts=prev.counts.slice(),wait=prev.wait.slice();
   counts[p]++;
   const last=(prev.mask&~mask)|(1<<p);
   const cost=prev.cost+2*((prev.mask>>p)&1)+pop[mask&seen&~(prev.mask|(1<<p))];
   const faults=prev.faults.slice();let stretch=prev.stretch,imbalance=0,spread=prev.spread;
   for(const q of players){
    if(wait[q]>=0&&(wait[q]===0)===(q===p))faults[q]++;
    wait[q]=q===p?0:Math.max(0,wait[q])+1;
    stretch+=Math.max(0,wait[q]-2)**2
   }
   for(let q=0;q<n;q++){
    imbalance+=Math.max(0,counts[q]+forced[i+1][q]-hi,lo-counts[q]-remaining[i+1][q])**2;
    spread+=(counts[q]*n-i-1)**2
   }
   const rank=imbalance*1e8+(cost+lower[i+1][last])*1e6+stretch*5000+faults.reduce((sum,f)=>sum+f*f,0)*5+spread/100;
   const key=counts.join(',')+'|'+wait.join(',');
   if(!next.has(key)||rank<next.get(key).rank)next.set(key,{mask:last,counts,faults,wait,path:prev.path+p,cost,stretch,spread,rank})
  }
  frontier=Array.from(next.values()).sort((a,b)=>a.rank-b.rank).slice(0,192)
 }
 return frontier[0].path
}
const pop=Array.from({length:64},(_,i)=>i.toString(2).split('1').length-1);
const cachedRotation=new Map();
function breakFor(id,i){
 const games=schedules[id],over=s.breaks?.[id]||{},recorded=s.playedBreaks?.[id]||{},results=s.results?.[id]||{};
 const seed=String(over[0]??games[0].at(-1));
 const flipped=seed!==games[0].at(-1);
 const locks=games.map((g,j)=>{
  if(j===0)return seed;
  if(over[j]!=null)return String(over[j]);
  if(!results[j])return '-';
  return recorded[j]??(flipped?mirroredBreaks[id][j]:g.at(-1))
 }).join('');
 const last=cachedRotation.get(id);
 if(last?.locks===locks)return last.path[i];
 const saved=s.rotationPaths?.[id];
 const path=saved?.length===games.length&&[...saved].every((v,k)=>games[k].slice(0,-1).includes(v)&&(locks[k]==='-'||locks[k]===v))?saved:rotateBreaks(games,+id[0],locks);
 cachedRotation.set(id,{locks,path});
 return path[i]
}
function setBreak(id,i,value){
 const games=schedules[id];
 if(!games?.[i]||!(value===''||games[i].slice(0,-1).includes(value)))return;
 s.breaks??={};const overrides=s.breaks[id]??={};
 freezePlayed(id);if(s.rotationPaths)delete s.rotationPaths[id];
 if(value==='')delete overrides[i];else overrides[i]=value;
 if(s.results?.[id]?.[i]&&value!=='')s.playedBreaks[id][i]=value;
 rememberPlan(id);snapshot(id);if(save())renderPlan()
}
function freezePlayed(id){
 s.playedBreaks??={};s.playedBreaks[id]??={};
 schedules[id].forEach((g,i)=>{
  if(s.results?.[id]?.[i]&&s.playedBreaks[id][i]==null)s.playedBreaks[id][i]=breakFor(id,i)
 })
}


function breakControl(cell,id,i,g){
 const pick=document.createElement('select'),current=breakFor(id,i);
 pick.setAttribute('aria-label',i?'Anstoß Partie '+(i+1):'Erster Anstoß für die Rotation');
 pick.title=i?'Anstoß festlegen und offene Begegnungen neu berechnen':'Bestimmt die Anstoßfolge für die offenen Begegnungen';
 for(const p of g.slice(0,-1))pick.add(new Option(s.names[p],p));
 if(i&&!s.results?.[id]?.[i]&&s.breaks?.[id]?.[i]!=null)pick.add(new Option('Automatisch',''));
 pick.value=current;pick.onchange=()=>setBreak(id,i,pick.value);
 if(i===0)pick.className='seedBreak';
 cell.append(pick)
}
function renderPlan(){
 const id=$('pair').value, games=schedules[id],results=s.results?.[id]||{},box=$('rows');
 const first=games.findIndex((_,i)=>!results[i]),done=games.filter((_,i)=>results[i]).length;
 $('next').disabled=first<0;$('clear').disabled=false;
 $('summary').textContent=done+' von '+games.length+' Partien gespielt · 3 Durchgänge';
 box.replaceChildren();
 games.forEach((g,i)=>{
  if(i%(games.length/3)===0){
   const tr=box.insertRow();tr.className='round';const td=tr.insertCell();td.colSpan=4;td.textContent='Durchgang '+(1+i/(games.length/3))
  }
  const row=box.insertRow();if(i===first)row.className='current';
  const names=[...g].map(n=>s.names[n]),opener=names.pop(),mid=names.length/2;
  const left=names.slice(0,mid).join(' + '),right=names.slice(mid).join(' + ');
  row.insertCell().textContent=i+1;row.insertCell().textContent=left+'   –   '+right;
  breakControl(row.insertCell(),id,i,g);
  const cell=row.insertCell();
  for(let side of [1,2]){
   const b=document.createElement('button');b.textContent=side===1?left:right;
   b.setAttribute('aria-label','Sieg für '+(side===1?left:right));b.setAttribute('aria-pressed',results[i]===side);
   if(results[i]===side)b.className='win';
   b.onclick=()=>{
    rememberPlan(id);s.results??={};s.results[id]??={};
    freezePlayed(id);
    const breaker=breakFor(id,i);
    s.rotationPaths??={};s.rotationPaths[id]=cachedRotation.get(id).path;
    if(s.results[id][i]===side){
     trackResult(id,i+1,false);
     delete s.results[id][i];delete s.playedBreaks[id][i];
    }else{
     if(!s.results[id][i])trackResult(id,i+1,true);
     s.playedBreaks[id][i]=breaker;s.results[id][i]=side;
    }
    snapshot(id);if(save()){renderPlan();refresh(false)}
   };cell.append(b)
  }
 })
}

function active(){
 const id=s.planByCount?.[s.count]||s.plan;
 if(s.count===2)return 'duel';
 if(s.count<2)return 'free';
 if(id?.[0]===String(s.count)){
  if(Object.hasOwn(schedules,id))return id;
  const single=s.count+'0'+id.slice(2);
  if(Object.hasOwn(schedules,single))return single
 }
 return s.count+'001'
}
function totals(id=active()){
 const points=[...s.scores];
 if(id==='duel')for(const rack of s.duel||[])points[rack.side-1]++;
 const games=schedules[id]||[];
 games.forEach((g,i)=>{
  const side=s.results?.[id]?.[i];
  if(side!==1&&side!==2)return;
  const half=(g.length-1)/2;
  for(const p of g.slice((side-1)*half,side*half))points[+p]++
 });
 return points
}
function snapshot(id,closing=false){
 const games=schedules[id]||[], results=s.results?.[id]||{};
 const entries=id==='duel'?(s.duel||[]).map(({breaker,side},i)=>({num:i+1,g:'01'+breaker,side})):games.flatMap((g,i)=>results[i]?[{num:i+1,g:g.slice(0,-1)+breakFor(id,i),side:results[i]}]:[]);
 const n=s.count;
 s.history??=[];
 s.live??={};
 const current=s.live[id],pos=s.history.findIndex(x=>x.uid===current);
 if(!closing&&(!games.length||entries.length!==games.length)){
  if(pos>=0)s.history.splice(pos,1);
  delete s.live[id];return
 }
 if(s.removedLive?.[id])return;
 const rec={type:gameType(id),uid:current||Date.now()+'-'+Math.random().toString(36).slice(2),time:!closing&&pos>=0?s.history[pos].time:Date.now(),names:s.names.slice(0,n),points:totals(id).slice(0,n),manual:s.scores.slice(0,n),entries,size:id==='duel'?entries.length:entries.length?games.length:0,kind:!entries.length?'Freies Spiel':id==='duel'?'Wechselanstoß':id[1]==='1'?'Einzel + Doppel':'Einzel',goal:s.goal};
 rec.sequence=archiveSequence(id,rec);
 if(id==='duel'&&s.opening)rec.opening={...s.opening};
 if(pos>=0)s.history[pos]=rec;else s.history.unshift(rec);
 if(closing)delete s.live[id];else s.live[id]=rec.uid
}
function closeGame(){
 const id=active();snapshot(id,true);
 if(id==='duel'){delete s.duel;delete s.duelNext;delete s.opening;delete s.breakSeed}
 if(s.removedLive)delete s.removedLive[id];
 if(s.results)delete s.results[id];if(s.breaks)delete s.breaks[id];if(s.playedBreaks)delete s.playedBreaks[id];if(s.rotationPaths)delete s.rotationPaths[id];
 if(s.sequence)s.sequence=s.sequence.filter(([key])=>typeof key==='string'&&key!==id);
 s.scores.fill(0);stack=[];refresh();selectTab(false)
}
function node(parent,tag,txt,cls){
 const el=document.createElement(tag);el.textContent=txt;if(cls)el.className=cls;parent.append(el);return el
}
function titleFor(r){
 return r.names.join(' · ')
}
function closedAt(r){
 return new Date(r.time).toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})
}
function askFinish(){
 $('finishNames').textContent=disciplines[gameType()]+' · '+s.names.slice(0,s.count).map((name,i)=>name+'  '+totals()[i]).join(' · ');
 $('finishInfo').textContent=(s.count===2&&s.duel?.length)||Object.values(s.results?.[active()]||{}).some(Boolean)
  ?'Der Gesamtstand und die gespielten Begegnungen werden archiviert.'
  :'Nur die angezeigten Zählerstände werden als freies Spiel archiviert.';
 $('ask').showModal()
}
let deleting=null;
function askRemove(r){
 deleting=r;
 $('deleteTitle').textContent=titleFor(r);
 $('deleteDate').textContent=closedAt(r)+' Uhr · '+r.kind;
 $('removeGame').showModal()
}
function cancelRemove(){
 deleting=null;$('removeGame').close()
}
$('cancelRemove').onclick=cancelRemove;
$('removeGame').oncancel=()=>{deleting=null};
$('confirmRemove').onclick=()=>{
 const item=deleting;
 if(!item||!$('removeGame').open)return;
 cancelRemove();
 const idx=s.history?.indexOf(item)??-1;
 if(idx<0)return;
 for(const [id,uid] of Object.entries(s.live||{})){
  if(uid===item.uid){
   s.removedLive??={};s.removedLive[id]=true;delete s.live[id]
  }
 }
 s.history.splice(idx,1);
 if(save())showHistory()
};

// Work on an isolated copy. No changes to the board or the archive until confirmation.
function draftFor(r){
 const copy=JSON.parse(JSON.stringify(r)),base=[...copy.manual];
 copy.goal??=0;
 const byNum=new Map(copy.entries.map(e=>[e.num,e])),events=[];
 for(const item of copy.sequence||[]){
  if(Array.isArray(item)){
   events.push({player:item[0],delta:item[1]});
   base[item[0]]-=item[1]
  }else if(byNum.has(item)){
   events.push({match:byNum.get(item)});byNum.delete(item)
  }
 }
 const earlier=[...byNum.values()].map(match=>({match,legacy:true}));
 return {record:copy,base,events:[...earlier,...events],size:copy.size??copy.entries.length}
}
function draftTotals(d){
 const manual=[...d.base],wins=manual.map(()=>0);
 for(const event of d.events){
  if(event.match)for(const p of winningPlayers(event.match))wins[p]++;
  else manual[event.player]+=event.delta
 }
 return {manual,points:wins.map((n,i)=>n+manual[i])}
}
function adjustFinal(d,i,target){
 const delta=target-draftTotals(d).points[i];
 if(!delta)return;
 if(!d.events.length)d.base[i]+=delta;
 else{
  let left=delta;
  while(left){
   const amount=Math.max(-9999,Math.min(9999,left));
   d.events.push({player:i,delta:amount});left-=amount
  }
 }
}
function resizeRoster(d,amount){
 const r=d.record;
 if(amount<1||amount>6)return;
 if(amount<r.names.length){
  if(d.events.some(e=>e.match?[...e.match.g].some(v=>+v>=amount):e.player>=amount))
   throw Error('Bitte zuerst die betroffenen Begegnungen und Punkte im Spielverlauf ändern oder entfernen.');
  r.names.length=d.base.length=amount
 }
 while(r.names.length<amount){r.names.push('Spieler '+(r.names.length+1));d.base.push(0)}
 if(amount!==2)delete r.opening;
 if(amount===1)r.kind='Freies Spiel';
 if(amount!==2&&r.kind==='Wechselanstoß')r.kind='Einzel';
 if(![4,6].includes(amount)&&r.kind==='Einzel + Doppel')r.kind='Einzel'
}
function addMatch(d,doubles=false){
 const count=d.events.filter(e=>e.match).length;
 const used=new Set(d.events.filter(e=>e.match).map(e=>e.match.num));
 let num=1;while(used.has(num))num++;
 const g=doubles?'01230':'01'+(d.record.names.length===2?((d.record.opening?.first??0)^count%2):0);
 d.events.push({match:{num,g,side:1}});
 if(doubles)d.record.kind='Einzel + Doppel';
 else if(d.record.kind==='Freies Spiel')d.record.kind=d.record.names.length===2?'Wechselanstoß':'Einzel';
 d.size=Math.max(d.size,count+1,num)
}
function moveEvent(d,index,step){
 const target=index+step;
 if(target<0||target>=d.events.length)return;
 const [event]=d.events.splice(index,1);
 d.events.splice(target,0,event);
 // An explicit reordering supplies an order for formerly unordered matches.
 for(const row of d.events)delete row.legacy
}
function editResult(d){
 const r=d.record,names=r.names.map(playerName),n=names.length;
 if(names.some(v=>!v||v.length>24))throw Error('Alle Namen müssen 1 bis 24 Zeichen lang sein.');
 if(new Set(names.map(playerKey)).size!==n)throw Error('Jeder Spieler braucht einen eigenen Namen.');
 if(!Number.isSafeInteger(r.time))throw Error('Bitte das Abschlussdatum prüfen.');
 if(!Number.isInteger(r.goal)||r.goal<0||r.goal>9999)throw Error('Das Spielziel muss zwischen 0 und 9999 liegen.');
 if(r.opening&&![r.opening.lag,r.opening.first].every(v=>v===0||v===1))throw Error('Bitte Lag und erstes Break gemeinsam auswählen oder beide offen lassen.');
 const entries=[],sequence=[],numbers=new Set();
 for(const row of d.events){
  if(row.match){
   const e=row.match,players=[...e.g.slice(0,-1)],breaker=e.g.at(-1);
   if(!Number.isInteger(e.num)||e.num<1||e.num>99999||numbers.has(e.num))throw Error('Spielnummern müssen positiv und eindeutig sein.');
   if(![2,4].includes(players.length)||players.some(p=>+p>=n)||new Set(players).size!==players.length||!players.includes(breaker)||![1,2].includes(e.side))
    throw Error('Bitte die Paarung und den Anstoß bei Spiel '+e.num+' prüfen.');
   if(players.length===4&&(![4,6].includes(n)||r.kind!=='Einzel + Doppel'))throw Error('Doppel benötigen 4 oder 6 Spieler und das Format Einzel + Doppel.');
   entries.push({...e});numbers.add(e.num);
   if(!row.legacy)sequence.push(e.num)
  }else{
   if(!Number.isInteger(row.player)||row.player<0||row.player>=n||!Number.isInteger(row.delta)||!row.delta||Math.abs(row.delta)>9999)
    throw Error('Bitte Spieler und Punkte im Verlauf prüfen. Null ist keine Punkteänderung.');
   sequence.push([row.player,row.delta])
  }
 }
 if(!Number.isInteger(d.size)||d.size<entries.length||d.size>99999)throw Error('Die geplante Spielanzahl muss mindestens der Zahl erfasster Begegnungen entsprechen.');
 const {points,manual}=draftTotals(d);
 if(manual.some(v=>!Number.isInteger(v)||Math.abs(v)>9999))throw Error('Manuelle Punkte müssen zwischen −9999 und 9999 liegen.');
 return {...r,names,entries,sequence,points,manual,size:d.size}
}
const berlinTime=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function localMinute(time){return berlinTime.format(time).replace(' ','T')}
function parseMinute(value,previous){
 if(!value)return NaN;
 if(Number.isFinite(previous)&&localMinute(previous)===value)return previous;
 const utc=Date.parse(value+'Z');
 if(!Number.isFinite(utc))return NaN;
 for(const shift of [2,1]){
  const instant=utc-shift*3600000;
  if(localMinute(instant)===value)return instant
 }
 return NaN
}
let editing=null;
function editButton(parent,title,action){
 const el=node(parent,'button',title);el.type='button';el.onclick=action;return el
}
function editField(parent,label,value,options,change){
 const wrap=node(parent,'label',label);
 const el=node(wrap,Array.isArray(options)?'select':'input','');
 if(Array.isArray(options)){
  for(const [key,text] of options)el.add(new Option(text,key))
 }else{
  el.type=options;
  if(options==='text')el.maxLength=24;
  if(options==='number')el.step='1'
 }
 el.value=String(value);
 el.onchange=()=>{
  editError('');editing.invalid=false;
  try{
   if(el.type==='number'&&(el.value===''||!Number.isSafeInteger(Number(el.value))||Math.abs(Number(el.value))>99999))
    throw Error('Bitte eine gültige ganze Zahl eingeben.');
   change(el.type==='number'?Number(el.value):el.value);
   value=el.value
  }catch(e){el.value=String(value);editError(e.message);editing.invalid=true}
 };
 return el
}
function editError(text){$('editError').textContent=text}
function scoreLine(r){return r.names.map((name,i)=>name+' '+r.points[i]).join(' · ')}
function editMeta(d,area){
 const r=d.record,n=r.names.length;
 const grid=node(area,'div','','editGrid');
 editField(grid,'Abschluss · Berlin',localMinute(r.time),'datetime-local',x=>{const t=parseMinute(x,r.time);if(!Number.isFinite(t))throw Error('Ungültige Berliner Ortszeit.');r.time=t});
 const types=Object.entries(disciplines);
 editField(grid,'Spielart',r.type||'',[['','Ohne Angabe'],...types],x=>{
  if(x)r.type=x;else delete r.type;
  renderEdit()
 });
 editField(grid,r.type==='14/1'?'Zielpunkte · 0 = offen':'Gewinnspiele · 0 = offen',r.goal,'number',x=>r.goal=x);
 const kinds=['Freies Spiel','Einzel'];
 if(n===2)kinds.push('Wechselanstoß');
 if([4,6].includes(n))kinds.push('Einzel + Doppel');
 if(!kinds.includes(r.kind))kinds.push(r.kind);
 editField(grid,'Format',r.kind,kinds.map(k=>[k,k]),x=>r.kind=x);
 editField(grid,'Spieler',n,six.map(i=>[i+1,i+1]),x=>{resizeRoster(d,+x);renderEdit()});
 editField(grid,'Geplante Begegnungen',d.size,'number',x=>d.size=x);
 const {points}=draftTotals(d);
 const roster=node(area,'div','','editRoster');
 r.names.forEach((name,i)=>{
  const card=node(roster,'div','','editSeat');
  card.style.setProperty('--seat',colors[i]);
  editField(card,'Spieler '+(i+1),name,'text',x=>{
   r.names[i]=x;
   if(n===2)for(const id of ['editLag','editFirst'])$(id).options[i+1].text=x
  });
  editField(card,'Endstand',points[i],'number',x=>{
   if(Math.abs(x)>9999)throw Error('Endstand außerhalb des zulässigen Bereichs.');
   adjustFinal(d,i,x)
  })
 });
 node(area,'p','Eine Änderung des Endstands wird bei vorhandenem Verlauf als Punktekorrektur angefügt. Für einen falsch erfassten Sieger die Begegnung im Spielverlauf ändern.','editHint');
 if(n===2){
  const pair=node(area,'div','','editPair');
  for(const [key,title,id] of [['lag','Lag gewonnen','editLag'],['first','Erstes Break','editFirst']]){
   const choices=[['','Offen'],...r.names.map((v,i)=>[i,v])];
   const pick=editField(pair,title,r.opening?.[key]??'',choices,x=>{
    r.opening??={};
    if(x==='')delete r.opening[key];else r.opening[key]=+x;
    if(!Object.keys(r.opening).length)delete r.opening
   });
   pick.id=id
  }
  node(area,'p','Die Angabe zum ersten Break ändert bereits erfasste Einzelanstöße nicht.','editHint')
 }
}
function editEvents(d,area){
 const r=d.record,players=r.names.map((v,i)=>[i,v]);
 const toolbar=node(area,'div','','editTools');
 function append(fn){fn();renderEdit();area.scrollTop=area.scrollHeight}
 editButton(toolbar,'+ Punkte',()=>append(()=>d.events.push({player:0,delta:1})));
 if(players.length>=2)editButton(toolbar,'+ Einzel',()=>append(()=>addMatch(d)));
 if([4,6].includes(players.length))editButton(toolbar,'+ Doppel',()=>append(()=>addMatch(d,true)));
 if(d.base.some(Boolean)){
  node(area,'p','Punkte ohne erfasste Reihenfolge','editHint');
  const grid=node(area,'div','','editGrid');
  r.names.forEach((name,i)=>editField(grid,name,d.base[i],'number',x=>d.base[i]=x))
 }
 if(!d.events.length)node(area,'p','Noch keine Einträge im Spielverlauf.','editHint');
 if(d.events.some(e=>e.legacy))node(area,'p','Ältere Begegnungen stehen zuerst in gespeicherter Reihenfolge. Beim Verschieben wird die angezeigte Reihenfolge übernommen.','editHint');
 d.events.forEach((row,i)=>{
  const box=node(area,'div','','editEvent');
  const actions=node(box,'div','','editTools');
  node(actions,'strong','#'+(i+1)+' · '+(!row.match?'Punkte':row.match.g.length===5?'Doppel':'Einzel'));
  editButton(actions,'↑',()=>{moveEvent(d,i,-1);renderEdit()}).disabled=i===0;
  editButton(actions,'↓',()=>{moveEvent(d,i,1);renderEdit()}).disabled=i===d.events.length-1;
  editButton(actions,'Entfernen',()=>{
   const before=d.events.filter(x=>x.match).length;
   if(row.match&&d.size===before)d.size--;
   d.events.splice(i,1);renderEdit()
  }).className='deleteEvent';
  if(!row.match){
   const grid=node(box,'div','','editPair');
   editField(grid,'Spieler',row.player,players,x=>row.player=+x);
   editField(grid,'Punkte (+/−)',row.delta,'number',x=>row.delta=x);
   return
  }
  const m=row.match,ids=[...m.g.slice(0,-1)],half=ids.length/2;
  const grid=node(box,'div','','editMatch');
  if([4,6].includes(players.length)){
   editButton(actions,half===1?'Zum Doppel':'Zum Einzel',()=>{
    const others=six.slice(0,players.length).map(String).filter(p=>!ids.includes(p));
    const slots=half===1?[ids[0],others[0],ids[1],others[1]]:[ids[0],ids[2]];
    const breaker=ids.indexOf(m.g.at(-1))>=half?slots[slots.length/2]:slots[0];
    m.g=slots.join('')+(slots.includes(m.g.at(-1))?m.g.at(-1):breaker);
    if(half===1)r.kind='Einzel + Doppel';
    renderEdit()
   })
  }
  editField(grid,'Spiel-Nr.',m.num,'number',x=>m.num=x);
  const teams=node(grid,'div','','editTeams');
  ids.forEach((p,k)=>editField(teams,(k<half?'A':'B')+(half===1?'':' '+(k%2+1)),p,players,x=>{
   const other=ids.indexOf(x);
   if(other>=0)ids[other]=ids[k];
   ids[k]=x;
   const breaker=m.g.at(-1);
   m.g=ids.join('')+(ids.includes(breaker)?breaker:x);
   renderEdit()
  }));
  editField(grid,'Anstoß',m.g.at(-1),ids.map(p=>[p,r.names[p]]),x=>m.g=ids.join('')+x);
  const options=[1,2].map(side=>[side,ids.slice((side-1)*half,side*half).map(p=>r.names[p]).join(' + ')]);
  editField(grid,'Sieger',m.side,options,x=>m.side=+x)
 })
}
function renderEdit(){
 const {draft,tab}=editing,area=$('editContent'),offset=area.scrollTop;
 area.replaceChildren();
 $('editMeta').setAttribute('aria-pressed',tab==='meta');
 $('editEvents').setAttribute('aria-pressed',tab==='events');
 if(tab==='meta')editMeta(draft,area);else editEvents(draft,area);
 area.scrollTop=offset
}
function beginEdit(original){
 editing={original,draft:draftFor(original),tab:'meta'};

 editError('');renderEdit();$('editContent').scrollTop=0;
 $('editDialog').showModal()
}
for(const [id,tab] of [['editMeta','meta'],['editEvents','events']]){
 $(id).onclick=()=>{editing.tab=tab;editError('');renderEdit();$('editContent').scrollTop=0}
}
$('editCancel').onclick=()=>$('editDialog').close();
$('editDialog').onclose=()=>{editing=null};
function editedState(current,original,record){
 const old=current.history?.find(r=>r.uid===original.uid);
 if(!old||JSON.stringify(old)!==JSON.stringify(original))
  throw Error('Diese Partie wurde auf einem anderen Gerät geändert oder gelöscht. Bitte schließen und neu öffnen.');
 const next={...current,history:current.history.map(r=>r===old?record:r)};
 // A finished plan may still be visible on the live board. Freeze its edited archive copy.
 for(const [id,uid] of Object.entries(current.live||{})){
  if(uid!==record.uid)continue;
  next.live={...next.live};delete next.live[id];
  next.removedLive={...next.removedLive,[id]:true}
 }
 return next
}
$('editReview').onclick=()=>{
 if(!editing)return;
 if(editing.invalid){editing.invalid=false;return}
 try{
  const r=editResult(editing.draft);
  editing.result=r;
  $('editSummary').textContent=closedAt(r)+' Uhr · '+(disciplines[r.type]||'Ohne Angabe')+
   ' · '+r.kind+' · '+(r.goal?'Ziel '+r.goal:'Offenes Ziel')+' · '+r.entries.length+' Begegnungen';
  $('editFinal').textContent=scoreLine(r);
  $('editNotice').textContent='Nur dieser Archiveintrag wird geändert. Rangliste und Gegnerbilanz werden neu berechnet. Der laufende Zähler bleibt unverändert.'+
   (Object.values(s.live||{}).includes(r.uid)?' Der Archivstand wird vom laufenden Spielplan getrennt.':'');
  $('editFailure').textContent='';
  $('editConfirm').showModal()
 }catch(e){editError(e.message)}
};
$('editBack').onclick=()=>$('editConfirm').close();
$('editConfirm').oncancel=e=>{if($('editCommit').disabled)e.preventDefault()};
$('editCommit').onclick=async()=>{
 if(!editing?.result||!$('editConfirm').open||$('editCommit').disabled)return;
 const error=$('editFailure');
 if(!ready||busy||pending){error.textContent='Synchronisierung läuft. Bitte kurz warten und erneut speichern.';return}
 const {original,result}=editing;
 busy=writing=true;
 $('editBack').disabled=$('editCommit').disabled=true;
 error.textContent='Speichern …';
 try{
  const remote=await call();
  const current=remote.revision===rev?s:remote.data;
  if(!current)throw Error('Spielstand nicht verfügbar.');
  const next=editedState(current,original,result);
  const response=await call(next,remote.revision);
  if(response.conflict)throw Error('Gleichzeitige Änderung. Bitte erneut speichern.');
  if(remote.revision!==rev)stack=[];
  s=next;rev=response.revision;
  $('editConfirm').close();$('editDialog').close();
  [...$('board').children].forEach((a,i)=>a.querySelector('input').value=s.names[i]);
  showHistory(result.uid);status('')
 }catch(e){error.textContent=e.message}
 finally{
  busy=writing=false;
  $('editBack').disabled=$('editCommit').disabled=false
 }
};

function showHistory(reopen){
 selectTab(false);$('arenaTab').setAttribute('aria-pressed',false);
 $('pastTab').setAttribute('aria-pressed',true);
 for(const id of ['players','target','typeLabel','board','bottom'])$(id).hidden=true;
 const area=$('history');area.hidden=false;area.replaceChildren();
 const records=[...(s.history||[])].sort((a,b)=>b.time-a.time);
 node(area,'h2','Vergangene Partien · '+records.length);
 if(!records.length)node(area,'p','Vollständige Spielpläne erscheinen automatisch hier. Freie Spiele und Zwischenstände kannst du über „Abschließen & Reset“ speichern.');
 for(const r of records){
  const d=node(area,'details',''),head=node(d,'summary','');
  node(head,'span',titleFor(r),'gameName');
  node(head,'span','Abgeschlossen am '+closedAt(r)+' Uhr · '+(disciplines[r.type]||'Ohne Angabe')+' · '+r.kind+(r.size?' · '+r.entries.length+' / '+r.size+' Begegnungen':'')+(r.goal?' · Ziel '+r.goal:''),'stamp');
  const rank=node(head,'div','','rank');
  r.names.map((name,i)=>({name,score:r.points[i],i})).sort((a,b)=>b.score-a.score).forEach(({name,score,i})=>{
    const chip=node(rank,'b',name+'  ·  '+score);chip.style.color=colors[i]
  });
  const actions=node(d,'div','','archiveActions');
  node(actions,'button','Partie bearbeiten','editGame').onclick=()=>beginEdit(r);
  if(r.names.length===2&&r.opening)node(d,'p',openingText(r),'openingRecord');
  const timeline=node(d,'div','');
  d.ontoggle=()=>{
   if(!d.open||timeline.children.length)return;
   drawSequence(timeline,r)
  };
  if(reopen===r.uid){d.open=true;d.scrollIntoView?.({block:'nearest'})}
  const remove=node(actions,'button','Partie löschen');
  remove.setAttribute('aria-label','Partie löschen: '+titleFor(r)+' · '+closedAt(r));
  remove.onclick=()=>askRemove(r);
  if(r.entries.length&&r.manual.some(Boolean))node(d,'p','Enthaltene manuelle Punkte: '+r.manual.map((v,i)=>r.names[i]+' '+v).join(' · '));
 }
}
$('pastTab').onclick=showHistory;

$('conflict').oncancel=e=>e.preventDefault();
refresh(false);startDB()
