// n8n Code node "Kalo në No Contact" (Mode: Run Once for All Items)
// Workflow: END Call Agent - AI Stage (degë paralele me "Planifiko AI stage", nga "Lexo tabelën AI").
// Rregull i fortë (vendim 09.12.2026): lead-i që ka pasur 3 thirrje pa përgjigje ("no_contact" në tabelë)
// kalon menjëherë në "No Contact After 3 Tries" në Pixxi, nëse është ende në një fazë që e menaxhon AI.
// Pas tij: "Ndrysho fazën NC" (PUT lead/update) dhe "Shënim NC" (POST lead/addLog).

const NO_CONTACT = 12182;
// Vetëm nga faza e AI-së (vendim 23.12.2026). Më parë edhe nga Not Contacted dhe No Answer: kur agjenti e kthente
// lead-in te No Answer, kjo nyje ia kthente pas 2 minutash te No Contact. Fazën që e zgjedh agjenti s'e prekim më.
// AI prapë s'e thërret kurrë: atë e ndalon "blocked" te të dy planifikuesit, jo kjo nyje.
const MOVE_FROM = [12181]; // Gresa - AI Calling Agent
const MAX_PER_RUN = 5;                 // pak nga pak, që Pixxi të mos kthejë "Too frequent requests"

const leads = $('Merr lead-et e ndryshuara').all().flatMap((i) => ((i.json || {}).data || {}).list || []);
const rows = $('Lexo tabelën AI').all().map((i) => i.json).filter((r) => r && r.pixxi_lead_id);

const wasNoContact = (r) => r.status === 'no_contact' || /no_contact/.test(String(r.status_history || ''))
  || ((Number(r.attempts) || 0) >= 3 && r.status === 'no_answer'); // jo gjatë një thirrjeje në proces
const ncIds = new Set(rows.filter(wasNoContact).map((r) => String(r.pixxi_lead_id)));

// Kopjo vlerat aktuale, ndrysho vetëm fazën (Update Lead i Pixxi-t fshin fushat që s'dërgohen).
const KEEP = [
  'agentId', 'clientType', 'name', 'locationObj', 'houseType', 'phone', 'secondryPhone',
  'projectType', 'nationality', 'gender', 'rooms', 'budget', 'size', 'payMethod', 'email',
  'customClientSource', 'isFurniture', 'buyerType', 'birthdate', 'views', 'priceType',
  'moveInDate', 'minCheques', 'preferedDeveloperList', 'clientDocs', 'status',
];

const out = [];
for (const lead of leads) {
  if (out.length >= MAX_PER_RUN) break;
  if (!ncIds.has(String(lead.id))) continue;
  if (!MOVE_FROM.includes(Number(lead.tagId))) continue; // agjenti e ka diku tjetër: s'e prekim

  const updateBody = { id: lead.id };
  for (const k of KEEP) {
    if (lead[k] !== null && lead[k] !== undefined) updateBody[k] = lead[k];
  }
  if (Array.isArray(lead.speakers) && lead.speakers.length) updateBody.spokenLanguages = lead.speakers;
  updateBody.tagId = NO_CONTACT;

  out.push({ json: {
    updateBody,
    logBody: {
      leadId: lead.id,
      message: 'Stage → No Contact After 3 Tries: this lead already had 3 unanswered AI calls. The AI will not call it again.',
    },
  }});
}

return out;
