// node n8n/test/agent-change.test.js <repo>: kategoria e ndryshuar nga agjenti real nuk preket dhe lead-i nuk thirret.
const fs=require('fs'),a=require('assert'),R=process.argv[2]+'/n8n/code/';
const src=f=>fs.readFileSync(R+f+'.js','utf8'),RD=Date;
function run(f,nodes,nowIso){const t=new RD(nowIso).getTime();class D extends RD{constructor(...x){x.length?super(...x):super(t)}static now(){return t}}
 const $=n=>{const v=nodes[n]||[];return{all:()=>v.map(json=>({json})),first:()=>({json:v[0]})}};return new Function('$','Date',src(f))($,D).map(i=>i.json)}
const ALL=[2529,2863,2864,2865,2868,6839,12181,12182],P='+38344000001',now='2026-12-28T11:30:00Z';
const lead=(tagId,ag)=>({id:1,name:'T',phone:P,tagId,agentId:7,agentInfo:{name:ag},createTime:'2026-12-27 10:00:00',clientSource:'META_ADS'});
const row=o=>({id:9,pixxi_lead_id:'1',phone:P,country:'XK',attempts:1,createdAt:'2026-12-27T08:00:00Z',last_call_at:'2026-12-27T09:00:00Z',next_call_at:'2026-12-28T09:00:00Z',status_history:null,...o});
// planifikuesit: në cilat kategori thirret
const l1=(t,o)=>run('live-planifiko-thirrjet',{'Merr lead-et nga Pixxi':[{data:{list:t===null?[]:[lead(t,'Fatjon Shllaku')]}}],'Lexo tabelën':[row({call_type:'new',...o})]},now).length;
const l2=(t,o)=>run('plan-ai-stage',{'Merr lead-et e ndryshuara':[{data:{list:[lead(t,'Marketing')]}}],'Lexo tabelën AI':[row({call_type:'ai_stage',...o})],'Merr fazat':[]},now).length;
const st=(f,o)=>ALL.filter(t=>f(t,o)>0);
a.deepEqual(st(l1,{status:'pending',attempts:0,last_call_at:null}),[2529]);
a.deepEqual(st(l1,{status:'no_answer',status_history:'pending → no_answer'}),[2863]);
a.deepEqual(st(l1,{status:'not_now',status_history:'pending → not_now'}),[2868]);
a.deepEqual(st(l1,{status:'calling'}),[2529]);a.equal(l1(null,{status:'no_answer'}),0);
a.deepEqual(st(l2,{status:'pending',attempts:0,last_call_at:null}),[12181,12182]); // 12182 = raundi shtesë, për çdo lead në atë kategori
a.deepEqual(st(l2,{status:'no_answer',status_history:'pending → no_answer'}),[2863,12181]);
a.deepEqual(st(l2,{status:'not_now',status_history:'pending → not_now'}),[12181]);
a.deepEqual(st(l2,{status:'calling'}),[12181]);
a.deepEqual(st(l2,{status:'no_contact',attempts:3,status_history:'pending → no_answer → no_contact',last_call_at:'2026-12-20T18:00:00Z'}),[12182]);
// Post-call: në çdo kategori tjetër AI s'ndryshon asgjë dhe s'krijon detyrë
const px=(tag,ct,attempts,hist,res)=>{const ex=row({call_type:ct,status:'calling',attempts,status_history:hist});const rz={pixxi_lead_id:'1',conversation_id:'c',transcript:res.outcome?'Agjenti: a\nKlienti: b':'',...res};
 const s=run('live-llogarit-statusin',{'Lexo rezultatin':[rz],'Gjej lead-in':[ex]},now)[0];return run('live-pergatit-pixxi',{'Llogarit statusin':[s],'Lexo rezultatin':[rz],'Gjej lead-in':[ex],'Lexo lead-in në Pixxi':[{data:{list:[lead(tag,'X')]}}]},now)[0]};
const cases=[['new',1,null,[2529]],['new',2,null,[2529]],['new',2,'pending → no_answer',[2863]],['new',3,'pending → no_answer → no_answer',[2863]],['new',2,'pending → not_now',[2868]],
 ['ai_stage',1,null,[12181]],['ai_stage',1,'pending → no_answer → hung_up',[12181]],['ai_stage',2,'pending → no_answer',[2863,12181]],['ai_stage',4,'pending → no_contact',[12182]],['ai_stage',5,'pending → no_contact → no_contact',[12182]]];
let n=0;for(const[ct,at,h,ok]of cases)for(const res of[{outcome:null},{outcome:'interested'},{outcome:'not_interested'},{outcome:'not_now'}])for(const t of ALL){n++;
 const o=px(t,ct,at,h,res),m=o.logBody.message;a.equal(o.updateBody.agentId,7);
 if(!ok.includes(t)){a.equal(o.updateBody.tagId,t);a.equal(o.stageChanged,false);a.equal(o.reminderBody,null);a.match(m,/changed by our agent/);a.ok(!/will retry|Next AI call|one more time/.test(m))}
 else{a.ok(!/changed by our agent/.test(m));if(res.outcome==='interested'){a.equal(o.updateBody.tagId,2864);a.ok(o.reminderBody)}if(res.outcome==='not_interested')a.equal(o.updateBody.tagId,2865);if(!res.outcome)a.equal(o.updateBody.tagId,at<3?2863:12182)}}
console.log('agent-change OK',n,'raste');
