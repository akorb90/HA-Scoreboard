const fs=require("fs"),assert=require("assert"),vm=require("vm");
class El{
 children=[];parts={};style={setProperty(){}};options=[{},{}];close(){this.open=false}showModal(){this.open=true}append(e){this.children.push(e)} add(e){this.append(e)} setAttribute(){} querySelector(k){return this.parts[k]??=new El()} querySelectorAll(){return [this.querySelector('button'),this.querySelector('.plus')]} replaceChildren(){this.children=[]}insertRow(){let e=new El();this.append(e);return e}insertCell(){return this.insertRow()}
}

let server={revision:0,data:null}
let wait=()=>new Promise(r=>setTimeout(r,250))
async function callWS({revision,data}){
 await new Promise(r=>setTimeout(r,1))
 if(data){
  if(revision!==server.revision)return {conflict:true}
  server={revision:revision+1,data:structuredClone(data)}
  return {revision:server.revision}
 }
 return structuredClone(revision===server.revision?{revision}:server)
}
function client(db={}){
 const document=new El();document.createElement=()=>new El();document.getElementById=k=>document.querySelector(k);
 const ctx=vm.createContext({document,location:{protocol:'http:'},AbortController,setTimeout,clearTimeout,fetch:async(url,o)=>{assert.equal(url,'./api/state');assert.equal(o.headers['X-Scoreboard'],'1');return {ok:true,json:()=>callWS(JSON.parse(o.body))}},window:{addEventListener(){}},setInterval(){},Option:class{},localStorage:{getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v,removeItem:k=>delete db[k]}})
 document.getElementById('plans').hidden=true;document.getElementById('history').hidden=true;const run=code=>vm.runInContext(code,ctx)
 run(fs.readFileSync('scoreboard/scoreboard.js','utf8'))
 return run
}
;(async()=>{
server={revision:1,data:{names:['A','B','C','D','E','F'],count:4,scores:[0,0,0,0,0,0],goal:0,results:{'4101':{0:1,1:2}},plan:'4101'}};let a=client();await wait()
assert.equal(server.revision,1)
assert.equal(a("$('db').textContent"),'')
let b=client();await wait()
assert.equal(b('totals().join()'),'1,0,0,1,0,0')
a("selectTab(true);$('rows').children[3].children[3].children[0].onclick()");await wait()
await b("poll()");assert.equal(b('totals().join()'),'2,1,0,1,0,0')
fs.writeFileSync('tests/live.json',JSON.stringify(server.data));a('closeGame()');await wait();await b("poll()")
fs.writeFileSync('tests/past.json',JSON.stringify(server.data));assert.equal(b('s.history[0].entries.length'),3)
assert.equal(b('s.history[0].points.join()'),'2,1,0,1')
assert.equal(b('totals().join()'),'0,0,0,0,0,0')
a('s.scores[0]=1;save();s.scores[0]=2;save()');await wait()
assert.equal(a("$('db').textContent"),'')
b('s.scores[0]=9;save()');await wait()
assert.equal(b("$('db').textContent"),'Konflikt');assert(b("$('conflict').open"));assert.equal(server.data.scores[0],2);console.log('Two clients: load, scores, history, rapid input and conflict checks passed')
})()

