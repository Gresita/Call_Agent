// n8n Code node "Përgatit raportin" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Raport lead-et e agjentit (niset vetëm me dorë, VETËM LEXON; 24.12.2026)
// Lead-et e një agjenti që i ka thirrur AI: rezultati i thirrjeve dhe faza e tanishme në Pixxi.
// Tabela s'i ruan lëvizjet e fazave: ato shihen te System Log i çdo lead-i.

const AGENT = /fatjon/i; // agjenti; kërkohet te Lead Agent (atëherë dhe tani) dhe te emri i fushatës/formës

const responses = $('Merr lead-et e raportit').all().map((i) => i.json || {});
const leads = responses.flatMap((r) => (r.data || {}).list || []);
if (!leads.length || responses.some((r) => Number(r.statusCode) === 429)) {
  throw new Error('Pixxi nuk i ktheu të gjitha lead-et (Too frequent requests). Prit 1 minutë dhe nise sërish.');
}
const rows = $('Lexo tabelën e raportit').all().map((i) => i.json).filter((r) => r && r.pixxi_lead_id);

const STAGES = {
  2529: 'Not Contacted', 2863: 'No Answer', 2864: 'Qualified / Interested', 2865: 'Definitely Not Interested',
  2868: 'Follow Up', 6839: 'Future Prospect', 12181: 'Gresa - AI Calling Agent', 12182: 'Gresa - No Contact After 3 Tries',
};
// Emrat e vërtetë të fazave, si janë tani në Pixxi.
const walk = (o) => {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) { o.forEach(walk); return; }
  const name = o.name || o.tagName || o.title || o.label;
  const id = o.id != null ? o.id : o.tagId;
  if (id != null && typeof name === 'string') STAGES[id] = name;
  Object.values(o).forEach(walk);
};
try { $('Merr fazat e raportit').all().forEach((i) => walk(i.json)); } catch (e) {}

const RESULTS = {
  pending: 'Not called yet', calling: 'Calling now', interested: 'Interested', not_now: 'Not now', not_now_final: 'Not now (3 calls)',
  wrong_or_not_interested: 'Not interested', no_answer: 'No answer', no_contact: 'No answer after 3 calls', hung_up: 'Hung up during the introduction',
};
const fmt = (d) => (d ? new Date(d).toLocaleString('sv-SE', { timeZone: 'Europe/Belgrade' }).slice(0, 16) : '');

const leadById = new Map(leads.map((l) => [String(l.id), l]));
const byLead = new Map();
for (const r of rows) {
  const k = String(r.pixxi_lead_id);
  byLead.set(k, [...(byLead.get(k) || []), r]);
}

const out = [];
for (const [id, list] of byLead) {
  list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  const r = list[0];
  const l = leadById.get(id);
  const agentNow = l ? String((l.agentInfo || {}).name || '') : '';
  const campaign = l ? String(l.campaignName || l.formName || l.adName || '') : '';
  if (![...list.map((x) => x.lead_agent), agentNow, campaign].some((x) => AGENT.test(String(x || '')))) continue;
  if (!list.some((x) => x.last_call_at)) continue; // AI s'e ka thirrur: s'e ka lëvizur

  const tag = l ? Number(l.tagId) : null;
  const noContact = list.some((x) => x.status === 'no_contact' || /no_contact/.test(String(x.status_history || '')));
  const first = Math.min(...list.map((x) => new Date(x.createdAt || x.last_call_at).getTime()));

  let order = 4;
  let check = '';
  if (tag === 12182) { order = 1; check = 'CHECK FIRST: now in No Contact, an agent category may have been overwritten'; }
  else if (r.status === 'interested' && tag !== 2864) { order = 2; check = 'CHECK: AI result was Interested, but the lead is in another category'; }
  else if (tag === 2863 && first < Date.parse('2026-12-09T00:00:00+01:00')) { order = 3; check = 'CHECK: called before 9 Dec, may have been moved to No Answer by the AI'; }
  else if (!l) check = 'Not found among active Pixxi leads';

  out.push({ order, last: new Date(r.last_call_at || 0).getTime(), json: {
    'Pixxi ID': id,
    Name: (l && l.name) || r.lead_name || '',
    Phone: String((l && l.phone) || r.phone || ''),
    'Category now': tag ? (STAGES[tag] || `Stage ${tag}`) : '',
    'Agent now': agentNow,
    'Agent when AI got the lead': r.lead_agent || '',
    'Last AI result': RESULTS[r.status] || r.status || '',
    'AI calls (current round)': Number(r.attempts) || 0,
    'Reached 3 unanswered calls': noContact ? 'Yes' : 'No',
    'Last AI call (Kosovo time)': fmt(r.last_call_at),
    'AI result history': r.status_history || '',
    'What to check in System Log': check,
  } });
}
if (!out.length) throw new Error('Asnjë lead i thirrur nga AI nuk u gjet për këtë agjent. Kontrollo emrin te AGENT.');
out.sort((a, b) => a.order - b.order || b.last - a.last);
return out.map(({ json }) => ({ json }));
