const fs=require('fs'),assert=require('assert'),vm=require('vm');
class El{
 children=[];parts={};style={setProperty(){}};options=[{},{}];close(){this.open=false}showModal(){this.open=true}append(e){this.children.push(e)} add(e){this.append(e)} setAttribute(){} querySelector(k){return this.parts[k]??=new El()} querySelectorAll(){return [this.querySelector('button'),this.querySelector('.plus')]} replaceChildren(){this.children=[]}insertRow(){let e=new El();this.append(e);return e}insertCell(){return this.insertRow()}
}
const document=new El();document.createElement=()=>new El();document.getElementById=k=>document.querySelector(k);
let db={},ctx=vm.createContext({location:{protocol:'file:'},document,window:{addEventListener(){}},Option:class{constructor(t,v){this.text=t;this.value=v}},localStorage:{getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v},assert});
vm.runInContext(fs.readFileSync('scoreboard/scoreboard.js','utf8').replace('refresh(false);startDB()', 'refresh(false);save=()=>{localStorage.setItem(key,JSON.stringify(s));return true};function read(){return JSON.parse(localStorage.getItem(key))}'),ctx)
vm.runInContext(`
s.names=['Test A','Test B','Test C','Test D','Max','Tom'];
for(const id of Object.keys(schedules)){
 s.count=+id[0];changePlan(id);selectTab(true);
 assert.equal($('pair').value,id);assert.equal($('pair').children.length,s.count*(s.count-1)/2);
 assert($('rows').children[1].children[1].textContent.includes(s.names[id[2]]))
}
s.count=4;changePlan('4112');$('rows').children[1].children[3].children[1].onclick();
s.count=6;changePlan('6001');s.names[1]='Renamed';s.count=4;selectTab(true);
assert.equal($('pair').value,'4112');assert($('rows').children[1].children[1].textContent.includes('Renamed'));assert.equal(read().results['4112'][0],2);


assert.equal(Object.keys(schedules).length,55);
s.count=5;s.planByCount[5]='5124';s.results={'5124':{0:1,2:2}};selectTab(true);
assert.equal(active(),'5024');assert.equal($('pair').value,'5024');assert.equal(totals().join(),'0,0,0,0,0,0');
changePlan('5101');assert.equal(active(),'5024');
for(const n of [3,4,5,6,5,4]){s.count=n;selectTab(true);assert.equal($('kind').options[1].disabled,n%2===1);assert.equal($('kind').options[1].hidden,n%2===1)}
s.results={};s.history=[];s.names=['Test A','Test B','Test C','Test D','Max','Tom']
for(const id of Object.keys(schedules)){
 s.count=+id[0];changePlan(id);const games=schedules[id]


 const flip=games[0].slice(0,2).split('').find(p=>p!==games[0].at(-1))
 for(const seed of games[0].slice(0,2)){
  setBreak(id,0,seed)
  const dist=Array(s.count).fill(0),runs=Array(s.count).fill(0),miss=Array(s.count).fill(0)
  assert.equal(breakFor(id,0),seed)
  games.forEach((g,i)=>{
   const a=g.slice(0,-1),b=breakFor(id,i);assert(a.includes(b));dist[b]++;
   for(const p of a){runs[p]=p===b?runs[p]+1:0;miss[p]=p===b?0:miss[p]+1;assert(miss[p]<=2&&runs[p]<=2)}
  })
  assert(Math.max(...dist)-Math.min(...dist)<=1)
 }
 const fixed=breakFor(id,2);setBreak(id,2,fixed)
 const played=breakFor(id,1);$('rows').children[2].children[3].children[0].onclick()
 setBreak(id,0,games[0].at(-1));assert.equal(breakFor(id,1),played);assert.equal(breakFor(id,2),fixed)
 $('rows').children[2].children[3].children[0].onclick();
 setBreak(id,2,'');setBreak(id,0,flip);s=read();cachedRotation.clear();assert.equal(breakFor(id,0),flip)
 let expected=Array(6).fill(0)
 for(let i=0;i<games.length;i++){
  const g=games[i]; const btn=()=>$('rows').children[1+i+Math.floor(i/(games.length/3))].children[3].children;
  const m=(g.length-1)/2;
  for(let j=0;j<2;j++) assert.equal(btn()[j].textContent,[...g.slice(j*m,j*m+m)].map(p=>s.names[p]).join(' + '));
  btn()[1].onclick();assert.equal(btn()[1].className,'win');btn()[1].onclick();assert.deepEqual(totals(),expected)
  btn()[1].onclick();btn()[0].onclick()
  for(const p of g.slice(0,(g.length-1)/2))expected[+p]++
  assert.deepEqual(totals(),expected)
 }
 assert.equal(s.history[0].entries.length,games.length)
 assert.equal(s.history[0].entries[0].g.at(-1),flip);const len=s.history.length
 closeGame();assert.equal(breakFor(id,0),games[0].at(-1));assert.equal(s.history.length,len);assert(totals().every(v=>v===0))
}
assert.equal(s.history.length,55)
s.names[0]='N';assert.equal(read().history[0].names[0],'Test A')
s.scores[0]=18;closeGame();assert.equal(s.history[0].points[0],18);
showHistory()
for(s.count of [1,2]){selectTab(true);assert($('scroll').hidden&&!$('few').hidden)}
`,ctx);console.log('OK')
