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
  no_answer: 2863,               // No Answer
  no_contact: 12182,             // No Contact After 3 Tries (vendim 07.12.2026)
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
};
if (isAiStage && !STAGE_NAMES[lead.tagId]) STAGE_NAMES[lead.tagId] = 'AI Calling Agent';
const stageName = (id) => STAGE_NAMES[id] || `Stage ${id}`;
// Lead-et e fazës AI përfundojnë vetëm në 3 faza (vendim 07.12.2026): Qualified, Not Interested, No Contact After 3 Tries.
// Pa përgjigje (1-2 herë) ose "jo tani": mbetet në fazën AI dhe AI e thërret sërish.
const AI_STAGE_END = { interested: 2864, wrong_or_not_interested: 2865, no_contact: 12182, not_now_final: 12182 };
const newTagId = isAiStage ? (AI_STAGE_END[s.status] || lead.tagId) : (STAGES[s.status] || lead.tagId);
const stageLine = newTagId !== lead.tagId
  ? `Stage: ${stageName(lead.tagId)} → ${stageName(newTagId)}`
  : `Stage: ${stageName(lead.tagId)} (unchanged)`;

// Statusi i thirrjes: si ishte para thirrjes → si është tani (Not called / No answer / Follow up → Answered / No answer).
const CALL_BEFORE = { 2529: 'Not called', 2863: 'No answer', 2868: 'Follow up' };
const answered = !['no_answer', 'no_contact'].includes(s.status);
const callAfter = answered ? 'Answered' : `No answer (${Number(s.attempts) || 1}/3)`;
const before = stageName(lead.tagId) === 'AI Calling Agent'
  ? (Number(s.attempts) > 1 ? 'No answer' : 'Not called')
  : (CALL_BEFORE[lead.tagId] || stageName(lead.tagId));
const callLine = `Call status: ${before} → ${callAfter}`;

// Linja 2: lead-et e interesuar i kalojnë agjentes Genta Ramadani (vendim 07.12.2026).
// Shkruaj këtu ID-në e Gentës në Pixxi. null = nuk kalon askund (mbetet te agjenti aktual).
const GENTA_AGENT_ID = null;
const GENTA_NAME = 'Genta Ramadani';
const toGenta = isAiStage && s.status === 'interested' && GENTA_AGENT_ID != null
  && String(lead.agentId) !== String(GENTA_AGENT_ID);
const oldAgent = (lead.agentInfo || {}).name || (lead.agentId ? `Agent ${lead.agentId}` : 'no agent');
const agentLine = toGenta ? `Agent: ${oldAgent} → ${GENTA_NAME}` : null;

const LABELS = {
  interested: 'Interested',
  not_now: 'Not now',
  not_now_final: 'Not now (3 calls) - AI stopped, please follow up',
  wrong_or_not_interested: 'Wrong person / not interested',
  no_answer: 'No answer (will retry)',
  no_contact: 'No contact after 3 attempts',
};

const lines = [
  `Call time: ${fmtLocal(s.last_call_at || new Date().toISOString())}${r.call_duration_secs ? ` - ${r.call_duration_secs} sec` : ''}`,
  callLine,
  stageLine,
  agentLine,
  s.status_history ? `Status history: ${s.status_history}` : null,
  `AI call result: ${LABELS[s.status] || s.status}`,
  s.preferred_channel ? `Preferred channel: ${s.preferred_channel === 'call' ? 'Call from agent' : 'WhatsApp'}` : null,
  s.next_call_at ? `Next AI call: ${fmtLocal(s.next_call_at)}` : null,
  s.callback_time && s.status === 'interested' ? `Asked our agent to call at: ${fmtLocal(s.callback_time)}` : null,
  r.do_not_call ? 'Asked not to be called again.' : null,
  r.summary ? `Summary: ${r.summary}` : null,
  r.transcript ? `Transcript:\n${r.transcript}` : null,
  r.conversation_id ? `ElevenLabs conversation: ${r.conversation_id}` : null,
].filter(Boolean);

const logBody = { leadId: lead.id, message: lines.join('\n') };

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
if (toGenta) updateBody.agentId = GENTA_AGENT_ID;

// Detyrë (reminder) për agjentin në Pixxi: i interesuar, jo tani, ose pa kontakt pas 3 provave.
let reminderBody = null;
if (['interested', 'not_now', 'not_now_final', 'no_contact'].includes(s.status) && (lead.agentId || toGenta)) {
  const dubaiNow = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  reminderBody = {
    participants: [toGenta ? GENTA_AGENT_ID : lead.agentId],
    reminderType: 'TASK',
    object_type: 'LEADS_REMINDER',
    object_id: lead.id,
    object_module: 'Buy Lead',
    title: s.status === 'interested'
      ? `AI call: ${lead.name || 'lead'} is interested - please contact${s.preferred_channel === 'call' ? ' by phone call' : s.preferred_channel === 'whatsapp' ? ' on WhatsApp' : ''}`
      : s.status === 'not_now_final'
        ? `AI call: ${lead.name || 'lead'} said not now 3 times - AI stopped, please follow up yourself`
      : s.status === 'not_now'
        ? `AI call: ${lead.name || 'lead'} said not now - AI will call again ${s.next_call_at ? fmtLocal(s.next_call_at) : 'later'}`
        : `AI call: no answer 3 times - please contact ${lead.name || 'the lead'}`,
    description: lines.join('\n'),
    reminder_start_time: dubaiNow,
    send_notification_before: 0,
    status: 'INIT',
    operationPermission: 'COMPLETE_ONLY',
  };
}

return [{ json: { logBody, updateBody, reminderBody, stageChanged: updateBody.tagId !== lead.tagId || toGenta } }];