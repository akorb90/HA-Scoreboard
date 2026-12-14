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