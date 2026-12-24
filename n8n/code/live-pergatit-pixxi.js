// n8n Code node "Përgatit Pixxi" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Post-call result
// Para tij: "Llogarit statusin" (Code), "Lexo rezultatin" (Code) dhe "Lexo lead-in në Pixxi"
// (HTTP, POST lead/list me searchKeywords = pixxi_lead_id).
// Kthen trupat e kërkesave: logBody (shënimi), updateBody (faza), reminderBody (detyra).
//
// KUJDES: Update Lead i Pixxi-t fshin disa fusha nëse nuk dërgohen. Prandaj i kopjojmë
// të gjitha vlerat aktuale të lead-it dhe ndryshojmë vetëm tagId.

const STAGES = {
  interested: 2864,              // 4- Qualified/ Interested
  not_now: 2868,                 // Follow Up
  not_now_final: 2868,           // Follow Up (AI ndaloi pas 3 thirrjeve)
  wrong_or_not_interested: 2865, // 1- Definitely Not Interested
  no_answer: 2863,               // No Answer (vendim 21.12.2026; më parë faza s'ndryshonte). AI e thërret sërish deri në 3 herë.
  hung_up: 2868,                 // Follow Up: e mbylli gjatë hyrjes pa folur (vendim i shefit 08.12.2026)
  no_contact: 12182,             // No Contact After 3 Tries (vendim 07.12.2026)
};

// Linku për të dëgjuar thirrjen (vendim 14.12.2026): hapet nga workflow "END Call Agent - Call audio".
// Agjenti dëgjon vetëm këtë thirrje; s'ka qasje në n8n apo ElevenLabs.
// SECRET duhet të jetë i NJËJTI tekst si te "Kontrollo linkun" (Call audio).
const AUDIO_URL = 'https://n8n.end-properties.com/webhook/call-audio';
const SECRET = 'NDRYSHOJE-ME-TEKST-SEKRET';
const LINK_DAYS = 0; // 0 = linku s'skadon kurrë; p.sh. 30 = skadon pas 30 ditësh

// --- HMAC-SHA256 pa module shtesë (njësoj si te "Kontrollo linkun") ---
const sha256 = (bytes) => {
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const l = bytes.length, m = bytes.concat([0x80]);
  while (m.length % 64 !== 56) m.push(0);
  const bits = l * 8;
  for (let i = 7; i >= 0; i--) m.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 0xff);
  const w = new Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o+4*i] << 24) | (m[o+4*i+1] << 16) | (m[o+4*i+2] << 8) | m[o+4*i+3];
    for (let i = 16; i < 64; i++) {
      const s0 = r(w[i-15], 7) ^ r(w[i-15], 18) ^ (w[i-15] >>> 3), s1 = r(w[i-2], 17) ^ r(w[i-2], 19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0));
  }
  return H.flatMap((v) => [v >>> 24, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
};
const utf8 = (s) => Array.from(unescape(encodeURIComponent(s)), (c) => c.charCodeAt(0));
const hmac = (key, msg) => {
  let k = utf8(key);
  if (k.length > 64) k = sha256(k);
  while (k.length < 64) k.push(0);
  const inner = sha256(k.map((x) => x ^ 0x36).concat(utf8(msg)));
  return sha256(k.map((x) => x ^ 0x5c).concat(inner)).map((x) => x.toString(16).padStart(2, '0')).join('');
};
const sign = (id, exp) => hmac(SECRET, `${id}.${exp}`).slice(0, 32);

const audioLink = (id) => {
  if (!id || SECRET.startsWith('NDRYSHOJE')) return null;
  const exp = LINK_DAYS ? Math.floor(Date.now() / 1000) + LINK_DAYS * 86400 : 0;
  return `${AUDIO_URL}?id=${encodeURIComponent(id)}&exp=${exp}&k=${sign(id, exp)}`;
};

const s = $('Llogarit statusin').first().json;
// Lead nga faza "AI Calling Agent" (linja 2): përfundon vetëm në Qualified, Not Interested ose No Contact After 3 Tries.
const isAiStage = (($('Gjej lead-in').first().json || {}).call_type) === 'ai_stage';
const COUNTRY_TZ = { XK: ['Europe/Belgrade', 'Kosovo'], AL: ['Europe/Tirane', 'Albania'], FR: ['Europe/Paris', 'France'], DE: ['Europe/Berlin', 'Germany'] };
const [leadTz, leadPlace] = COUNTRY_TZ[($('Gjej lead-in').first().json || {}).country] || ['Asia/Dubai', 'Dubai'];
const fmtLocal = (iso) => `${new Date(iso).toLocaleString('en-GB', { timeZone: leadTz, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} (${leadPlace} time)`;
const r = $('Lexo rezultatin').first().json;
// Merr listën nga çdo përgjigje që ka të dhëna (anashkalon përgjigjet 429 "Too frequent requests").
const list = $('Lexo lead-in në Pixxi').all().flatMap((i) => ((i.json || {}).data || {}).list || []);
const lead = list.find((l) => String(l.id) === String(s.pixxi_lead_id));

if (!lead) {
  // Lead-i nuk u gjet (p.sh. test-001): nuk shkruajmë asgjë në Pixxi.
  return [];
}

// Emrat e fazave në Pixxi, për rreshtin "Stage: e vjetra → e reja".
const STAGE_NAMES = {
  2529: 'Not Contacted',
  2863: 'No Answer',
  2864: 'Qualified / Interested',
  2865: 'Not Interested',
  2868: 'Follow Up',
  12182: 'No Contact After 3 Tries',
  12181: 'AI Calling Agent',     // Gresa- AI Calling Agent (linja 2)
};
// Raundi shtesë (24.12.2026): thirrjet 4 dhe 5 për lead-et te "No Contact After 3 Tries".
const callNo = Number(s.attempts) || 1;
const isExtra = isAiStage && callNo > 3;
const maxCalls = isExtra ? 5 : 3;
const stageName = (id) => STAGE_NAMES[id] || `Stage ${id}`;
// Lead-et e fazës AI përfundojnë vetëm në 3 faza (vendim 07.12.2026): Qualified, Not Interested, No Contact After 3 Tries.
// Pa përgjigje (1-2 herë): kalon te No Answer (21.12.2026) dhe AI e thërret sërish. "Jo tani": mbetet në fazën AI.
const AI_STAGE_END = { interested: 2864, wrong_or_not_interested: 2865, no_contact: 12182, not_now_final: 12182, hung_up: 2868, no_answer: 2863 };
// AI e ndryshon fazën VETËM kur lead-i është ende në një fazë që e menaxhon AI (vendim 08.12.2026).
// Nëse agjenti e ka kaluar diku tjetër (Qualified, Future Prospect, HOT BUYER…), faza nuk preket dhe s'krijohet detyrë.
// Rregull (24.12.2026): nëse agjenti real (Dioni, Fatjoni…) e ka ndryshuar vetë kategorinë, AI nuk e prek: shkruan vetëm shënimin.
// Krahasohet kategoria e tanishme me atë ku e kishte lënë AI para kësaj thirrjeje.
const callRow = $('Gjej lead-in').first().json || {};
const prevStatus = String(callRow.status_history || '').split(' → ').pop() || 'pending';
const allowedStages = isExtra ? [12182]                                       // raundi shtesë: No Contact After 3 Tries
  : isAiStage ? [12181, ...(callNo > 1 && prevStatus === 'no_answer' ? [2863] : [])] // linja 2: AI Calling Agent, ose No Answer pas thirrjes së parë
  : prevStatus === 'no_answer' ? [2863]
  : prevStatus === 'not_now' ? [2868]
  : [2529];
const managed = allowedStages.includes(Number(lead.tagId));
const wantedTagId = isExtra && s.status === 'not_now_final' ? 2868 // u përgjigj me "jo tani": Follow Up te agjenti
  : isAiStage ? (AI_STAGE_END[s.status] || lead.tagId) : (STAGES[s.status] || lead.tagId);
const newTagId = managed ? wantedTagId : lead.tagId;
const stageLine = newTagId !== lead.tagId
  ? `Stage: ${stageName(lead.tagId)} → ${stageName(newTagId)}`
  : `Stage: ${stageName(lead.tagId)} (unchanged${managed ? '' : ' - changed by our agent, AI does not touch it'})`;

// Statusi i thirrjes: si ishte para thirrjes → si është tani (Not called / No answer / Follow up → Answered / No answer).
const CALL_BEFORE = { 2529: 'Not called', 2863: 'No answer', 2868: 'Follow up' };
const answered = !['no_answer', 'no_contact', 'hung_up'].includes(s.status);
const callAfter = s.status === 'hung_up' ? 'Hung up during the AI introduction'
  : answered ? 'Answered' : `No answer (${callNo}/${maxCalls})`;
// Pa përgjigje faza nuk ndryshon, ndaj nga prova e dytë thirrja e mëparshme ishte 'No answer'.
const before = [12181, 2529].includes(Number(lead.tagId))
  ? (Number(s.attempts) > 1 ? 'No answer' : 'Not called')
  : (CALL_BEFORE[lead.tagId] || stageName(lead.tagId));
const callLine = `Call status: ${before} → ${callAfter}`;

const LABELS = {
  interested: 'Interested',
  not_now: 'Not now',
  not_now_final: isExtra ? 'Not now - AI stopped, please follow up' : 'Not now (3 calls) - AI stopped, please follow up',
  wrong_or_not_interested: 'Wrong person / not interested',
  no_answer: 'No answer (will retry)',
  no_contact: isExtra && callNo < maxCalls ? 'No answer (AI will try one more time)' : `No contact after ${maxCalls} attempts`,
  hung_up: 'Hung up during the AI introduction - please follow up',
};

const lines = [
  `Call time: ${fmtLocal(s.last_call_at || new Date().toISOString())}${r.call_duration_secs ? ` - ${r.call_duration_secs} sec` : ''}`,
  callLine,
  stageLine,
  s.status_history ? `Status history: ${s.status_history}` : null,
  `AI call result: ${!managed && ['no_answer', 'no_contact'].includes(s.status) ? 'No answer' : (LABELS[s.status] || s.status)}`,
  s.preferred_channel ? `Preferred channel: ${s.preferred_channel === 'call' ? 'Call from agent' : 'WhatsApp'}` : null,
  managed && s.next_call_at ? `Next AI call: ${fmtLocal(s.next_call_at)}` : null,
  s.callback_time && (s.status === 'interested' || (isExtra && s.status === 'not_now_final')) ? `Asked our agent to call at: ${fmtLocal(s.callback_time)}` : null,
  r.do_not_call ? 'Asked not to be called again.' : null,
  (answered || s.status === 'hung_up') && audioLink(r.conversation_id) ? `▶ Listen to the call: ${audioLink(r.conversation_id)}` : null,
  r.summary ? `▶ Summary: ${r.summary}` : null,
  r.transcript ? `Transcript:\n${r.transcript}` : null,
  r.conversation_id ? `ElevenLabs conversation: ${r.conversation_id}` : null,
].filter(Boolean);

// Pixxi e injoron "\n" te System Log dhe i bashkon rreshtat (parë 14.12.2026). Shtojmë edhe U+2028 (ndarës rreshti):
// nëse Pixxi e shfaq si rresht të ri, çdo pjesë del në rresht më vete; nëse jo, s'duket fare (s'prish asgjë).
// Linku dhe Summary kanë edhe shenja "▶" që të dallohen edhe kur dalin në një rresht (vendim 21.12.2026).
const NL = '\n\u2028';
const logBody = { leadId: lead.id, message: lines.join(NL) };

// Kopjo vlerat aktuale, ndrysho vetëm fazën.
const KEEP = [
  'agentId', 'clientType', 'name', 'locationObj', 'houseType', 'phone', 'secondryPhone',
  'projectType', 'nationality', 'gender', 'rooms', 'budget', 'size', 'payMethod', 'email',
  'customClientSource', 'isFurniture', 'buyerType', 'birthdate', 'views', 'priceType',
  'moveInDate', 'minCheques', 'preferedDeveloperList', 'clientDocs', 'status',
];
const updateBody = { id: lead.id };
for (const k of KEEP) {
  if (lead[k] !== null && lead[k] !== undefined) updateBody[k] = lead[k];
}
if (Array.isArray(lead.speakers) && lead.speakers.length) updateBody.spokenLanguages = lead.speakers;
updateBody.tagId = newTagId;

// Detyrë (reminder) për agjentin në Pixxi: i interesuar, jo tani, ose pa kontakt pas 3 provave.
let reminderBody = null;
// Pas thirrjes së 4-t pa përgjigje nuk krijohet detyrë: AI e provon edhe një herë.
if (managed && !(isExtra && s.status === 'no_contact' && callNo < maxCalls) && ['interested', 'not_now', 'not_now_final', 'no_contact', 'hung_up'].includes(s.status) && lead.agentId) {
  const dubaiNow = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  reminderBody = {
    participants: [lead.agentId],
    reminderType: 'TASK',
    object_type: 'LEADS_REMINDER',
    object_id: lead.id,
    object_module: 'Buy Lead',
    title: s.status === 'interested'
      ? `AI call: ${lead.name || 'lead'} is interested - please contact${s.preferred_channel === 'call' ? ' by phone call' : s.preferred_channel === 'whatsapp' ? ' on WhatsApp' : ''}`
      : s.status === 'hung_up'
        ? `AI call: ${lead.name || 'lead'} hung up during the AI introduction - please follow up`
      : s.status === 'not_now_final'
        ? `AI call: ${lead.name || 'lead'} said not now${isExtra ? '' : ' 3 times'} - AI stopped, please follow up yourself`
      : s.status === 'not_now'
        ? `AI call: ${lead.name || 'lead'} said not now - AI will call again ${s.next_call_at ? fmtLocal(s.next_call_at) : 'later'}`
        : `AI call: no answer ${maxCalls} times - please contact ${lead.name || 'the lead'}`,
    description: lines.join('\n'),
    reminder_start_time: dubaiNow,
    send_notification_before: 0,
    status: 'INIT',
    operationPermission: 'COMPLETE_ONLY',
  };
}

return [{ json: { logBody, updateBody, reminderBody, stageChanged: updateBody.tagId !== lead.tagId } }];