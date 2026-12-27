// node n8n/test/duplicates.test.js <repo> [dosja me kodin e vjetër]: një numër telefoni = një person.
const fs=require('fs'),a=require('assert'),R=process.argv[2]+'/n8n/code/',OLD=process.argv[3];
const RD=Date,cache={};const src=p=>cache[p]||(cache[p]=fs.readFileSync(p+'.js','utf8'));
function run(p,nodes,t){class D extends RD{constructor(...x){x.length?super(...x):super(t)}static now(){return t}}
 const $=n=>{const v=nodes[n]||[];return{all:()=>v.map(json=>({json})),first:()=>({json:v[0]})}};return new Function('$','Date',src(p))($,D).map(i=>i.json)}
const L1=(l,r,t,d=R)=>run(d+'live-planifiko-thirrjet',{'Merr lead-et nga Pixxi':[{data:{list:l}}],'Lexo tabelën':r},t);
const L2=(l,r,t,d=R)=>run(d+'plan-ai-stage',{'Merr lead-et e ndryshuara':[{data:{list:l}}],'Lexo tabelën AI':r,'Merr fazat':[]},t);
const T0=RD.parse('2026-12-28T08:00:00Z'),dub=t=>new RD(t+4*36e5).toISOString().slice(0,19).replace('T',' ');
const lead=(id,phone,t,o={})=>({id,name:'N'+id,phone,tagId:2529,agentId:7,agentInfo:{name:'Fatjon Shllaku'},clientSource:'META_ADS',createTime:dub(t),...o});
// arrivals: [ora, lead]; answer(callIndex) -> rezultati
function sim(arrivals,answer,days=8,seedRows=[],hook){const leads=[],rows=seedRows.slice(),calls=[],notes=[];let id=100;
 for(let m=0;m<days*1440;m+=2){const t=T0+m*6e4,iso=new RD(t).toISOString();
  while(arrivals.length&&T0+arrivals[0][0]*36e5<=t){const x=arrivals.shift();leads.unshift(lead(x[1],x[2],t,x[3]))}
  if(hook)hook(t,leads,rows);const h=new RD(t).getUTCHours();if(h<7||h>20)continue;
  for(const f of[L2,L1])for(const x of f(leads,rows,t)){
   if(x.attempts===0){rows.push({...x,id:id++,createdAt:iso,status_history:null});if(x.status==='duplicate')notes.push(x);continue}
   const w=rows.find(r=>r.id===x.id);Object.assign(w,{status:'calling',attempts:x.attempts,last_call_at:iso});if(f===L2)w.call_type='ai_stage';calls.push({t,id:w.pixxi_lead_id,n:x.attempts,phone:x.phone});
   const rz={pixxi_lead_id:w.pixxi_lead_id,conversation_id:'c',...answer(calls.length)};
   const s=run(R+'live-llogarit-statusin',{'Lexo rezultatin':[rz],'Gjej lead-in':[w]},t)[0];const l=leads.find(q=>String(q.id)===w.pixxi_lead_id);
   const o=run(R+'live-pergatit-pixxi',{'Llogarit statusin':[s],'Lexo rezultatin':[rz],'Gjej lead-in':[w],'Lexo lead-in në Pixxi':[{data:{list:[l]}}]},t)[0];
   l.tagId=o.updateBody.tagId;Object.assign(w,{status:s.status,status_history:s.status_history,next_call_at:s.next_call_at,callback_time:s.callback_time,do_not_call:!!s.do_not_call})}}
 return{leads,rows,calls,notes}}
const P='+38344111222',NA=()=>({outcome:null,transcript:''}),say=o=>()=>({outcome:o,transcript:'Agjenti: a\nKlienti: b'});
const four=()=>[[0,1,P],[1,2,'+37744111222'],[5,3,P],[26,4,'0038344111222']];
let r=sim(four(),NA);console.log('4 forma, pa përgjigje:',r.calls.length,'thirrje',r.calls.map(c=>c.id+':'+c.n).join(' '),'| shënime',r.notes.length);
a.equal(r.calls.length,5);a.deepEqual(r.calls.map(c=>c.n),[1,2,3,4,5]);a.ok(r.calls[3].t-r.calls[2].t>=864e5,'pushim 24h');a.notEqual(new RD(r.calls[4].t).getUTCDate(),new RD(r.calls[3].t).getUTCDate());console.log(r.calls.map(c=>new RD(c.t+36e5).toISOString().slice(5,16)).join(' | '));a.equal(r.notes.length,3);a.match(r.notes[0].summary,/at least 3 times with no answer \(lead 1, agent Fatjon/);
r=sim([[0,1,P],[0,2,P],[0,3,P],[0,4,P]],NA);a.equal(r.calls.length,5);a.equal(r.notes.length,3);
for(const[o,m]of[['interested',/they are interested/],['not_interested',/not interested/]]){r=sim(four(),say(o));a.equal(r.calls.length,1,o);a.equal(r.notes.length,3);r.notes.forEach(n=>a.match(n.summary,m));a.equal(r.leads.filter(l=>l.tagId===2529).length,3)}
r=sim(four(),()=>({outcome:null,transcript:'Agjenti: a'}));a.equal(r.calls.length,1);a.match(r.notes[0].summary,/hung up/);
r=sim(four(),()=>({outcome:null,do_not_call:true,transcript:'Agjenti: a\nKlienti: b'}));a.equal(r.calls.length,1);a.match(r.notes[0].summary,/asked not to be called/);a.ok(!/Please follow up/.test(r.notes[0].summary));
// "jo tani": vetëm lead-i i parë thirret sërish pas 7 ditësh
r=sim(four(),i=>i===1?say('not_now')():NA(),9);a.ok(r.calls.every(c=>c.id==='1'));a.ok(r.calls.length>1);a.equal(r.notes.length,3);
// lead i dyfishtë i vendosur nga Marketing te AI Calling Agent
const ai={tagId:12181,agentInfo:{name:'Marketing'}};r=sim([[0,1,P],[1,2,P,ai],[2,3,P,ai]],NA);a.equal(r.calls.length,5);
r=sim([[0,1,P],[1,2,P,ai]],say('interested'));a.equal(r.calls.length,1);a.equal(r.notes.length,1);
// agjenti e merr vetë lead-in e parë: AI vazhdon te forma e re, por prapë jo më shumë se 3+2
r=sim([[0,1,P],[3,2,P]],NA,8,[],(t,l)=>{if(t===T0+2*36e5)l[0].tagId=2868});a.ok(r.calls.length<=5);a.ok(r.calls.some(c=>c.id==='2'));a.deepEqual(r.calls.map(c=>c.n),r.calls.map((_,i)=>i+1));
// dublikata të vjetra që janë tashmë të dyja në tabelë
const seed=[1,2].map(i=>({id:i,pixxi_lead_id:String(i),phone:P,country:'XK',call_type:'new',status:'no_answer',status_history:'pending → no_answer',attempts:1,last_call_at:'2026-12-27T16:00:00Z',createdAt:'2026-12-27T15:00:00Z'}));
r=sim([[0,1,P,{tagId:2863}],[0,2,P,{tagId:2863}]],NA,8,seed);a.ok(r.calls.length<=4,'seed '+r.calls.length);
console.log('dublikata OK');
if(OLD){let s=7;const rnd=n=>(s=(s*1103515245+12345)%2147483648)%n,pick=x=>x[rnd(x.length)];let n=0,k=0;const clean=x=>x.map(({summary,...o})=>JSON.stringify(Object.entries(o).sort())).sort();
 for(let i=0;i<2500;i++){const t=T0+rnd(5*720)*12e4,ls=[],rs=[];for(let j=1;j<=8;j++){const ph=pick(['+3834','+35569'])+(1000000+i*10+j);ls.push(lead(j,ph,t-rnd(60)*36e5,{tagId:pick([2529,2529,2863,2868,12181,12182,2864]),agentInfo:{name:pick(['Marketing','Dion'])}}));
  if(rnd(4)){const st=pick(['pending','no_answer','not_now','interested','hung_up','no_contact','calling']);const at=st==='pending'?0:st==='no_contact'?3+rnd(3):1+rnd(2);rs.push({id:j,pixxi_lead_id:String(j),phone:ph,country:ph[1]==='3'&&ph[2]==='8'?'XK':'AL',call_type:pick(['new','ai_stage']),status:st,status_history:pick([null,'pending → no_answer']),attempts:at,last_call_at:at?new RD(t-rnd(4000)*6e4).toISOString():null,next_call_at:new RD(t-(rnd(100)-20)*6e4).toISOString(),createdAt:new RD(t-9e7).toISOString()})}}
  for(const f of[L1,L2]){const x=clean(f(ls,rs,t)),y=clean(f(ls,rs,t,OLD));a.deepEqual(x,y);n++;if(x.length)k++}}
 console.log('pa dublikata = si më parë:',n,'raste,',k,'me rezultat')}
