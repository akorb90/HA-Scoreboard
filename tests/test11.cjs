const fs=require('fs'),assert=require('assert'),vm=require('vm');
class El{
 children=[];parts={};style={setProperty(){}};options=[{},{}];close(){this.open=false}showModal(){this.open=true}append(e){this.children.push(e)} add(e){this.append(e)} setAttribute(){} querySelector(k){return this.parts[k]??=new El()} querySelectorAll(){return [this.querySelector('button'),this.querySelector('.plus')]} replaceChildren(){this.children=[]}insertRow(){let e=new El();this.append(e);return e}insertCell(){return this.insertRow()}
}
const document=new El();document.createElement=()=>new El();document.getElementById=k=>document.querySelector(k);
let db={},ctx=vm.createContext({location:{protocol:'file:'},document,window:{addEventListener(){}},Option:class{constructor(t,v){this.text=t;this.value=v}},localStorage:{getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v},assert});
vm.runInContext(fs.readFileSync('scoreboard/scoreboard.js','utf8').replace('refresh(false);startDB()', 'refresh(false);save=()=>{localStorage.setItem(key,JSON.stringify(s));return true};function read(){return JSON.parse(localStorage.getItem(key))}'),ctx)
vm.runInContext(`

s.names=['Test A','Test B','Test C','Test D','Max','Tom'];
s.count=2;s.scores=[37,12,0,0,0,0];
const time=Date.now();
$('reset').onclick();assert($('ask').open);assert.equal(s.history,undefined);
$('yes').onclick();$('ask').close()
let a=s.history[0];assert(a.time>=time);assert.equal(titleFor(a),'Test A · Test B');assert.equal(a.kind,'Freies Spiel')
assert.equal(a.entries.length,0);assert.equal(a.points.join(),'37,12')
s.names[0]='Anna';closeGame();let b=s.history[0];assert.equal(b.points.join(),'0,0');
assert.equal(titleFor(a),'Test A · Test B')
showHistory();assert.equal(s.history.length,2)
askRemove(a);assert.equal(read().history.length,2);$('cancelRemove').onclick();$('confirmRemove').onclick();assert.equal(read().history.length,2)
askRemove(a);$('confirmRemove').onclick();assert.equal(read().history.length,1);assert.equal(read().history[0].uid,b.uid)
s.count=3;changePlan('3001');s.results={'3001':Object.fromEntries(schedules['3001'].map((g,i)=>[i,1]))};snapshot('3001');save()
let live=s.history[0];assert.equal(live.entries.length,9)
let values=totals().join()
askRemove(live);$('confirmRemove').onclick();assert.equal(totals().join(),values)
assert.equal(s.history.length,1);closeGame();assert.equal(read().history.length,1)
s.scores[0]=15;closeGame();assert.equal(read().history.length,2)
`,ctx);console.log("Free games, scoreless closure, names, date, archive cancellation, deletion, live protection OK")
vm.runInContext(`
s=JSON.parse(JSON.stringify(initial));s.count=2;refresh();selectTab(true);
assert(needsOpening());assert.equal($('rows').children.length,0);
$('planOpening').onclick();$('openingChoices').children[0].onclick();$('openingChoices').children[1].onclick();
assert.equal(s.opening.lag,0);assert.equal(s.opening.first,1);
assert(!$('scroll').hidden&&$('few').hidden);
const winner=(row,side)=>$('rows').children[row].children[3].children[side-1].onclick();
const choose=(row,p)=>{const pick=$('rows').children[row].children[2].children[0];pick.value=String(p);pick.onchange()};
choose(0,1);winner(0,1);assert.equal(nextBreaker(),0);
winner(0,1);s=read();selectTab(true);assert.equal(nextBreaker(),1);
assert.equal(totals().slice(0,2).join(),'2,0');
winner(2,2);assert.equal(totals().slice(0,2).join(),'1,1');
winner(1,1);assert.equal(nextBreaker(),0);assert.equal(s.duel.length,1);
choose(0,1);winner(0,2);assert.equal(nextBreaker(),0);
s.count=4;assert.equal(totals()[1],0);s.count=2;selectTab(false);
assert.equal($('duelNote').children[1].value,'0');
s.scores[0]=14;refresh();assert.equal(nextBreaker(),0);
closeGame();assert.equal(s.history[0].entries.map(x=>x.g).join(),'011,011');
assert.equal(s.history[0].points.join(),'14,2');assert.equal(nextBreaker(),0);
assert(!s.duel);assert(!s.duelNext);assert.equal(totals()[0],0);
`,ctx);console.log('Two-player rotation, correction, undo, reload and archive OK')

vm.runInContext(`
s=JSON.parse(JSON.stringify(initial));s.count=2;s.names[0]='Ada';s.names[1]='Bea';
assert.equal(gameType(),'8');
$('discipline').onchange({target:{value:'14/1'}});
s=read();assert.equal(gameType(),'14/1');
s.scores[0]=50;s.scores[1]=27;closeGame();
assert.equal(s.history[0].type,'14/1');
s.names[0]='  ADA ';s.names[1]='bea';setType(active(),'9');
s.scores[0]=3;s.scores[1]=3;closeGame();
const old={names:['Bea','Ada'],points:[7,3],entries:[],manual:[7,3],uid:'old',time:1,kind:'Einzel'};
s.history.push(old);
const all=standings(s.history);
assert.equal(all.counted,3);assert.equal(all.rows.length,2);
assert(all.rows.every(p=>p.rank===1&&p.draws===1&&p.wins===1&&p.losses===1));
assert.equal(standings(s.history,'unknown').counted,1);
assert.equal(standings(s.history,'14/1').rows[0].name,'Ada');
assert.equal(standings(s.history,'8').counted,0);
const classification=draftFor(old);classification.record.type='10';
Object.assign(old,editResult(classification));save();
assert.equal(read().history[2].type,'10');
assert.equal(standings(s.history,'10').rows[0].name,'Bea');
showRanking();assert(!$('ranking').hidden&&$('history').hidden);
showHistory();askRemove(old);$('confirmRemove').onclick();
assert.equal(standings(read().history).counted,2);
const invalid=[['A'],['A','a'],['','B'],['A','B']].map(names=>({names,points:names.map(()=>0),entries:[]}));
assert.equal(standings(invalid).skipped,4);
const multi=standings([{names:['A','B','C'],points:[3,3,1],entries:[]}]);
assert.equal(multi.rows.find(p=>p.name==='C').losses,1);
s.count=3;assert.equal(gameType(),'8');setType('3001','10');assert.equal(gameType(),'10');
s.count=2;assert.equal(gameType(),'9');
`,ctx);console.log('Discipline selection, historical edits, ranking filters, ties and deletion OK')

vm.runInContext(`
s=JSON.parse(JSON.stringify(initial));s.count=2;
s.history=Array.from({length:14},(_,i)=>({names:['Name '+(i+1),'Ada'],type:i%2?'9':'8',points:[1,0],entries:[]}));
rankingFilter='10';
assert.equal(rankedNames().length,15);
assert.equal(rankedNames()[0],'Ada');
assert.equal(rankedNames()[14],'Name 14');
const rect={top:100,bottom:144,right:450,width:310};
window.innerHeight=800;window.innerWidth=1280;
const card=$('board').children[0],entry=card.querySelector('input'),trigger=card.querySelector('.pickName');
card.querySelector('.who').getBoundingClientRect=()=>rect;
trigger.focus=()=>{};
Object.getPrototypeOf(trigger).focus=()=>{};
trigger.onclick();
assert.equal($('playerMenu').children.length,15);
assert.equal($('playerMenu').style.height,'442px');
assert.equal(menuBounds(rect,3,1280,800).height,'134px');
assert.equal(menuBounds({...rect,top:650,bottom:694},20,1280,800).top,'202px');
assert(parseInt(menuBounds(rect,20,1280,420).height)<442);
$('playerMenu').children[14].onclick();
assert.equal(read().names[0],'Name 14');assert.equal(entry.value,'Name 14');assert($('playerMenu').hidden);
entry.value='Neu';entry.oninput();entry.onblur();assert.equal(read().names[0],'Neu');
s.history=[];trigger.onclick();assert.equal($('playerMenu').children.length,1);closePicker();
`,ctx);console.log('Player picker: all disciplines, 15 names, ten visible, manual entry and empty list OK')

vm.runInContext(`
s=JSON.parse(JSON.stringify(initial));s.count=2;selectTab(false);
const controls=$('board').children[0].querySelectorAll('.controls button');
controls[1].onclick();assert($('openingDialog').open);assert.equal(s.scores[0],0);
const pickOpening=p=>$('openingChoices').children[p].onclick();
pickOpening(1);$('openingBack').onclick();pickOpening(0);pickOpening(1);
s=read();assert.equal(displayedBreaker(),1);assert.equal(s.opening.lag,0);
for(const type of ['8','9','10']){
 setType('duel',type);
 controls[1].onclick();assert.equal(displayedBreaker(),0);
 controls[1].onclick();assert.equal(displayedBreaker(),1);
 controls[0].onclick();assert.equal(displayedBreaker(),0);
 $('undo').onclick();assert.equal(displayedBreaker(),1)
}
s.goal=6;assert.equal(displayedBreaker(),null);
controls[0].onclick();assert.equal(displayedBreaker(),0);
setType('duel','14/1');assert.equal(displayedBreaker(),null);
selectTab(true);assert.equal($('rows').children.length,0);
closeGame();assert(needsOpening());assert.equal(s.history[0].opening.first,1);
const openingDraft=draftFor(s.history[0]);openingDraft.record.opening={lag:1,first:0};
assert.equal(s.history[0].opening.lag,0);
s.history[0]=editResult(openingDraft);save();assert.equal(read().history[0].opening.lag,1);
s.duel=[{breaker:1,side:1}];assert(!needsOpening());assert.equal(nextBreaker(),0);
`,ctx);console.log('Lag, independent first break, corrections, disciplines, archive and existing games OK')

vm.runInContext(`
{
 s=JSON.parse(JSON.stringify(initial));s.count=2;s.names[0]='A';s.names[1]='B';
 s.opening={lag:0,first:1};refresh();
 const plus=i=>$('board').children[i].querySelectorAll('.controls button')[1].onclick();
 const minus=i=>$('board').children[i].querySelectorAll('.controls button')[0].onclick();
 plus(0);plus(1);plus(0);minus(0);$('undo').onclick();s=read();
 selectTab(true);winner(0,1);winner(1,2);
 selectTab(false);minus(0);plus(1);closeGame();
 let r=read().history[0],view=sequenceView(r);
 assert.equal(view.steps.map(x=>x.players.join()).join(),'0,1,1,1');
 assert.equal(view.steps.map(x=>x.score.join(':')).join(),'1:0,1:1,1:2,1:3');
 assert.equal(view.steps.at(-1).score.join(),r.points.join());
 assert.equal(s.sequence.length,0);
 showHistory();const details=$('history').children[1];details.open=true;details.ontoggle();
 assert(details.children.some(el=>el.children.some(child=>child.className==='sequence')));
 s.count=4;changePlan('4101');selectTab(true);
 const click=(i,side)=>$('rows').children[i].children[3].children[side-1].onclick();
 click(3,1);click(1,1);click(3,2);click(2,2);click(2,2);
 closeGame();r=s.history[0];view=sequenceView(r);
 assert.equal(r.sequence.join(),'3,1');assert.equal(view.steps[0].players.length,2);
 assert.equal(view.steps.at(-1).score.join(),r.points.join());
 delete r.sequence;assert(sequenceView(r).planned);
 const legacy={names:['A','B'],entries:[{num:1,g:'010',side:2}],points:[0,1],manual:[0,0]};
 assert.equal(sequenceView(legacy).steps[0].players[0],1);
 assert(sequenceView({...legacy,points:[1,1]}).uncertain);
 s.count=2;s.opening={lag:1,first:0};setType('duel','14/1');
 showPad(0);digits='14';applyPoints(1);minus(0);plus(1);closeGame();
 r=s.history[0];view=sequenceView(r);assert.equal(view.steps.map(x=>x.delta).join(),'14,-1,1');
 assert.equal(view.steps.at(-1).score.join(),'13,1');
}
`,ctx);console.log('Archive order, manual corrections, mixed scoring, doubles, legacy and 14/1 OK')

vm.runInContext(`
{
 const rec=(time,names,points,type)=>({uid:'r'+time,time,names,points,manual:[...points],entries:[],kind:'Freies Spiel',type});
 s=JSON.parse(JSON.stringify(initial));s.count=2;
 s.history=[
  rec(1,['Ada','Ben'],[5,2],'8'),rec(5,['Cleo',' ADA '],[50,32],'14/1'),
  rec(3,['Ada','Ben','Cleo'],[4,4,0],'9'),rec(2,['Ben','Cleo'],[5,3],'8'),
  rec(6,['Ada'],[16]),rec(4,['Ada','ada'],[1,2],'8')
 ];
 const personal=playerGames(s.history,'ada');
 assert.equal(personal.map(g=>g.record.time).join(),'6,5,4,3,1');
 assert.equal(personal.map(g=>g.outcome).join(),'unrated,losses,unrated,draws,wins');
 assert.equal(playerGames(s.history,'ADA','unknown').length,1);
 assert.equal(standings(s.history).rows.find(p=>p.name==='Ada').games,3);
 rankingFilter='8';$('rankTab').onclick();
 const area=$('ranking'),rank=area.children[2].children[0];
 rank.children[1].children[1].children[0].onclick();
 assert.equal(profile.name,'Ada');assert.equal(profile.filter,'all');
 const list=()=>area.children.at(-1);
 assert.equal(list().children.length,5);
 const match=list().children[1];match.open=true;match.ontoggle();
 assert(match.children[1].children.length>0);
 paint();assert(list().children[1].open);
 area.children[0].children[1].children[4].onclick();
 assert.equal(profile.filter,'14/1');assert.equal(list().children.length,1);
 assert.equal(list().children[0].children[0].children[0].textContent,'Niederlage');
 s.history=s.history.filter(r=>r.time!==5);paint();
 assert.equal(playerGames(s.history,'Ada','14/1').length,0);
 area.children[0].children[0].children[0].onclick();
 assert.equal(profile,null);assert.equal(rankingFilter,'8');
}
`,ctx);console.log('Player detail navigation, results, filters, synchronization and unranked games OK')

vm.runInContext(`
{
 const match=(time,names,points,type,entries=[])=>({uid:'h'+time,time,names,points,type,entries,manual:points,kind:'Einzel'});
 s.history=[
  match(1,['Ada','Ben'],[5,3],'8',[{num:1,g:'010',side:1}]),
  match(2,[' BEN ',' ADA '],[50,32],'14/1'),
  match(3,['Ada','Ben'],[4,4],'8'),
  match(4,['Ada','Ben','Cleo','Dana'],[2,1,1,1],'9',[
   {num:1,g:'010',side:1},{num:2,g:'121',side:1},
   {num:3,g:'01230',side:2},{num:4,g:'23011',side:2}]),
  match(5,['Ada','Eve','Fred'],[5,2,4],'10'),
  match(6,['Ada','Eve'],[0,0],'8'),match(7,['Ada'],[50],'14/1'),
  match(8,['Ada','ada'],[3,1],'9')
 ];
 const stats=(name,filter)=>opponentStats(playerGames(s.history,name,filter));
 const rows=stats('ADA');
 assert.equal(rows.length,3);
 assert.equal(rows[0].key,'ben');
 assert.equal(rows[0].fixtures.length,4);
 assert.equal(rows[0].stats.duel.games,3);
 assert.equal(rows[0].stats.duel.wins,1);assert.equal(rows[0].stats.duel.draws,1);
 assert.equal(rows[0].stats.duel.losses,1);
 assert.equal(rows[0].stats.single.wins,1);
 assert(!rows[0].stats.double);
 assert.equal(rows[0].fixtures[2].score.join(),'32,50');
 for(const rival of rows.slice(1)){
  assert.equal(rival.stats.double.wins,1);assert.equal(rival.stats.double.losses,1);
  assert(!rival.stats.single)
 }
 assert.equal(stats('Ben','14/1')[0].stats.duel.wins,1);
 assert.equal(stats('Ada','10').length,0);
 openProfile('Ada');
 const root=$('ranking'),rivals=()=>root.children.at(-1);
 root.children[1].children[1].onclick();assert(profile.rivals);
 const first=rivals().children[1];first.open=true;first.ontoggle();
 assert.equal(first.children[1].children.length,4);
 paint();assert(rivals().children[1].open);
 root.children[0].children[1].children[1].onclick();
 assert.equal(profile.filter,'8');assert(profile.rivals);
 assert.equal(rivals().children.length,2);
 root.children[1].children[0].onclick();assert(!profile.rivals);
 assert.equal(profile.filter,'8');
}
`,ctx);console.log('Head-to-head: direct results, ties, reversed seats, doubles, filtering and drill-down OK')

vm.runInContext(`
{
 const original={names:['A','B'],uid:'original',time:1700000000123,kind:'Wechselanstoß',type:'8',goal:5,manual:[0,0],points:[1,1],entries:[{num:1,g:'010',side:1},{num:2,g:'011',side:2}],sequence:[1,2],size:2,opening:{lag:0,first:1}};
 const before=JSON.stringify(original);
 const d=draftFor(original);assert.deepEqual(editResult(d).points,[1,1]);
 assert.equal(parseMinute(localMinute(original.time),original.time),original.time);
 assert(Number.isNaN(parseMinute('2026-03-29T02:30')));
 assert.equal(new Date(parseMinute('2026-07-12T12:15')).toISOString(),'2026-07-12T10:15:00.000Z');
 d.record.type='9';d.record.goal=7;d.record.names[0]='C';d.events[0].match.side=2;
 moveEvent(d,0,1);assert.equal(editResult(d).sequence.join(),'2,1');
 assert.equal(editResult(d).points.join(),'0,2');
 adjustFinal(d,0,3);assert.equal(editResult(d).points.join(),'3,2');
 assert.equal(sequenceView(editResult(d)).steps.at(-1).score.join(),'3,2');
 assert.throws(()=>resizeRoster(d,1));
 resizeRoster(d,4);assert(!d.record.opening);addMatch(d,true);
 assert.equal(editResult(d).points.join(),'4,3,0,0');
 d.events.at(-1).match.g='23012';assert.equal(editResult(d).points.join(),'3,2,1,1');
 d.events.at(-1).match.g='22102';assert.throws(()=>editResult(d));
 d.events.pop();d.record.names[1]=' c ';assert.throws(()=>editResult(d));d.record.names[1]='B';
 assert.equal(JSON.stringify(original),before);
 const board={history:[original],live:{'4101':original.uid},scores:[7,1]};
 const updated=editedState(board,original,editResult(d));assert.equal(updated.live['4101'],undefined);
 assert(updated.removedLive['4101']);assert.equal(board.live['4101'],original.uid);
 assert.equal(updated.scores.join(),'7,1');assert.throws(()=>editedState(updated,original,original));
 assert.throws(()=>editedState({history:[]},original,original));
 const oldGame={...original,sequence:undefined};assert.equal(editResult(draftFor(oldGame)).sequence.length,0);
 const straight=draftFor({...original,type:'14/1',manual:[14,8],points:[14,8],entries:[],sequence:[[0,15],[0,-1],[1,8]]});
 straight.events[0].delta=17;assert.equal(editResult(straight).points.join(),'16,8');
}
`,ctx);console.log('Archive draft, scores, legacy, time zone, team changes and concurrency OK')
