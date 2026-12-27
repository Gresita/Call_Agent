const fs=require('fs'),a=require('assert'),R=process.argv[2]+'/n8n/code/';
const src=f=>fs.readFileSync(R+f+'.js','utf8');
const RD=Date;
function run(code,nodes,nowIso){const t=new RD(nowIso).getTime();
 class D extends RD{constructor(...x){x.length?super(...x):super(t)} static now(){return t}}
 const $=n=>{const v=nodes[n]||[];return{all:()=>v.map(json=>({json})),first:()=>({json:v[0]})}};
 return new Function('$','Date',code)($,D)}
const plan=(leads,rows,now)=>run(src('plan-ai-stage'),{'Merr lead-et e ndryshuara':[{data:{list:leads}}],'Lexo tabelën AI':rows,'Merr fazat':[]},now).map(i=>i.json);
const L=(id,phone,tagId=12182,ag='Fatjon Shllaku')=>({id,phone,tagId,name:'N'+id,agentInfo:{name:ag},campaignName:'Zoya'});
const W=(id,phone,o={})=>({id:'r'+id,pixxi_lead_id:String(id),phone,country:'XK',call_type:'new',status:'no_contact',status_history:'pending → no_answer → no_contact',attempts:3,last_call_at:'2026-12-20T18:00:00Z',createdAt:'2026-12-10',...o});
const P='+38344000001',day='2026-12-28T10:00:00Z',eve='2026-12-28T18:00:00Z';
const one=(l,r,n=day)=>plan(l,r,n);
let r=one([L(1,P)],[W(1,P)]);a.equal(r.length,1);a.equal(r[0].attempts,4);a.equal(r[0].call_type,'ai_stage');a.equal(r[0].lead_agent,'Fatjon Shllaku');
const none=(m,l,w,n)=>a.equal(one(l,w,n).length,0,m);
none('evening same slot',[L(1,P)],[W(1,P)],eve);
none('out of hours',[L(1,P)],[W(1,P)],'2026-12-28T21:00:00Z');
none('same day',[L(1,P)],[W(1,P,{attempts:4,last_call_at:'2026-12-28T17:00:00Z'})],'2026-12-28T10:30:00Z');
none('24h pushim pas te 3-tes',[L(1,P)],[W(1,P,{last_call_at:'2026-12-27T17:00:00Z'})]);a.equal(one([L(1,P)],[W(1,P,{attempts:4,last_call_at:'2026-12-27T17:00:00Z'})])[0].attempts,5);
none('5 done',[L(1,P)],[W(1,P,{attempts:5})]);
none('agent moved',[L(1,P,2863)],[W(1,P)]);none('AI stage blocked',[L(1,P,12181,'Marketing')],[W(1,P)]);
none('dnc',[L(1,P)],[W(1,P,{do_not_call:true})]);
for(const s of ['interested','wrong_or_not_interested','hung_up','not_now','not_now_final'])none(s,[L(1,P)],[W(1,P,{status:s})]);
none('dup talked',[L(1,P)],[W(1,P),W(2,P,{status:'interested'})]);
none('dup 5',[L(1,P),L(2,P)],[W(1,P),W(2,P,{attempts:5})]);
none('foreign',[L(1,'+33612345678')],[]);none('serbia',[L(1,'+381612345678')],[]);
none('line busy',[L(1,P)],[W(1,P),W(9,'+38344000009',{call_type:'ai_stage',status:'calling',last_call_at:'2026-12-28T09:59:00Z'})]);
a.equal(one([L(1,'0038344000001')],[W(1,P)])[0].phone,P);
a.equal(one([L(1,P)],[W(1,P,{attempts:1,status:'no_answer',status_history:'pending → no_answer'})])[0].attempts,4); // rresht i mbishkruar
// priority: pending in AI stage first
r=one([L(1,P),L(5,'+38344000005',12181,'Marketing')],[W(1,P),W(5,'+38344000005',{call_type:'ai_stage',status:'pending',status_history:null,attempts:0,last_call_at:null,next_call_at:'2026-12-28T09:00:00Z'})]);
a.equal(r.length,1);a.equal(r[0].pixxi_lead_id,'5');
// not in table -> insert once, then call 4
r=one([L(1,P),L(2,P)],[]);a.equal(r.length,1);a.equal(r[0].attempts,0);
r=one([L(1,P)],[{...r[0],id:'x',createdAt:'2026-12-28'}]);a.equal(r[0].attempts,4);
a.equal(one(Array.from({length:50},(_,i)=>L(i+1,'+3834400'+(1000+i))),[]).length,20);
// 4th before 5th
r=one([L(1,P),L(2,'+38344000002')],[W(1,P,{attempts:4,last_call_at:'2026-12-10T18:00:00Z'}),W(2,'+38344000002')]);a.equal(r[0].pixxi_lead_id,'2');
// simulation: no answers, every 2 min for 7 days, live status code
const leads=Array.from({length:60},(_,i)=>L(i+1,'+3834400'+(1000+i))),rows=leads.slice(0,50).map(l=>W(l.id,l.phone));const calls=new Map();
let t0=RD.parse('2026-12-28T07:00:00Z');
for(let m=0;m<7*1440;m+=2){const h=new RD(t0+m*6e4).getUTCHours();if(h<7||h>20)continue;const n=new RD(t0+m*6e4).toISOString();
 for(const x of plan(leads,rows,n)){if(x.attempts===0){rows.push({...x,id:'n'+x.pixxi_lead_id,createdAt:n});continue}
  const w=rows.find(q=>q.id===x.id);const ex={...w,attempts:x.attempts,last_call_at:n,call_type:'ai_stage'};
  const s=run(src('live-llogarit-statusin'),{'Lexo rezultatin':[{outcome:null,transcript:'',pixxi_lead_id:w.pixxi_lead_id}],'Gjej lead-in':[ex]},n)[0].json;
  Object.assign(w,ex,{status:s.status,status_history:s.status_history});(calls.get(x.pixxi_lead_id)||calls.set(x.pixxi_lead_id,[]).get(x.pixxi_lead_id)).push(n)}}
a.equal(calls.size,60);for(const c of calls.values()){a.equal(c.length,2);a.notEqual(c[0].slice(0,10),c[1].slice(0,10));a.notEqual(new RD(c[0]).getUTCHours()>=16,new RD(c[1]).getUTCHours()>=16)}
console.log('planner OK; last call of 60 leads:',[...calls.values()].map(c=>c[1]).sort().pop());
// Përgatit Pixxi
const px=(attempts,res,tag=12182,ct='ai_stage',tr='Agjenti: a\nKlienti: b')=>{const ex={pixxi_lead_id:'1',country:'XK',call_type:ct,attempts,status_history:attempts>3?'pending → no_contact':attempts>1&&tag===2863?'pending → no_answer':null};
 const rz={pixxi_lead_id:'1',transcript:tr,conversation_id:'c1',...res};const s=run(src('live-llogarit-statusin'),{'Lexo rezultatin':[rz],'Gjej lead-in':[ex]},day)[0].json;
 const o=run(src('live-pergatit-pixxi'),{'Llogarit statusin':[s],'Lexo rezultatin':[rz],'Gjej lead-in':[ex],'Lexo lead-in në Pixxi':[{data:{list:[{id:1,name:'T',tagId:tag,agentId:7}]}}]},day)[0].json;return{t:o.updateBody.tagId,m:o.logBody.message,r:o.reminderBody&&o.reminderBody.title}};
let q=px(4,{outcome:null},12182,'ai_stage','');a.equal(q.t,12182);a.equal(q.r,null);a.match(q.m,/No answer \(4\/5\)/);a.match(q.m,/one more time/);
q=px(5,{outcome:null},12182,'ai_stage','');a.equal(q.t,12182);a.match(q.r,/no answer 5 times/);a.match(q.m,/\(5\/5\)/);
a.equal(px(4,{outcome:'interested'}).t,2864);a.equal(px(4,{outcome:'not_interested'}).t,2865);q=px(4,{outcome:'not_now'});a.equal(q.t,2868);a.ok(!/3 times/.test(q.r));
a.equal(px(4,{outcome:null},12182,'ai_stage','Agjenti: a').t,2868);a.equal(px(4,{outcome:'interested'},6839).t,6839);
// old behaviour
q=px(3,{outcome:null},2863,'ai_stage','');a.equal(q.t,12182);a.match(q.r,/3 times/);a.match(q.m,/\(3\/3\)/);
q=px(1,{outcome:null},2529,'new','');a.equal(q.t,2863);a.match(q.m,/\(1\/3\)/);a.equal(px(3,{outcome:'not_now'},12181).t,12182);
console.log('pixxi OK');
