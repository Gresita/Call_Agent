// n8n Code node "Përgatit raportin" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Raport Fatjoni 22.12 mbrëmje (niset vetëm me dorë, VETËM LEXON; 24.12.2026)
// Lead-et e agjentit që lëvizën brenda një periudhe. Pixxi jep vetëm kohën e ndryshimit të FUNDIT (updateTime, ora e Dubait):
// nëse lead-i u ndryshua sërish më vonë, ora e asaj mbrëmjeje shihet vetëm te System Log (grupi 4).

const FROM = new Date('2026-12-22T18:00:00+01:00'); // ora e Kosovës
const TO = new Date('2026-12-23T00:00:00+01:00');
const AGENT = /fatjon/i; // Lead Agent tani, ose kur AI e mori lead-in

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

const parseDubai = (t) => (t ? new Date(String(t).replace(' ', 'T') + '+04:00') : null);
const inside = (d) => !!d && d >= FROM && d < TO;

const out = [];
for (const id of new Set([...leadById.keys(), ...byLead.keys()])) {
  const l = leadById.get(id);
  const list = (byLead.get(id) || []).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  const r = list[0] || {};
  const agentNow = l ? String((l.agentInfo || {}).name || '') : '';
  if (![agentNow, ...list.map((x) => x.lead_agent)].some((x) => AGENT.test(String(x || '')))) continue;

  const changed = l ? parseDubai(l.updateTime) : null;
  const called = r.last_call_at ? new Date(r.last_call_at) : null;
  const tag = l ? Number(l.tagId) : null;
  const blocked = list.some((x) => x.status === 'no_contact' || /no_contact/.test(String(x.status_history || ''))
    || ((Number(x.attempts) || 0) >= 3 && x.status === 'no_answer'));

  let order;
  let who;
  if (inside(called)) { order = 2; who = 'AI called this lead that evening and may have changed the category after the call'; }
  else if (inside(changed) && blocked && tag === 12182) { order = 1; who = 'Most likely the AI: moved to No Contact After 3 Tries'; }
  else if (inside(changed)) { order = 3; who = 'Changed that evening, probably by a person'; }
  else if (blocked && called && called < TO && (!l || (changed && changed >= TO))) { order = 4; who = 'Changed again later: check System Log for that evening'; }
  else continue;

  out.push({ order, t: (inside(changed) ? changed : called || changed).getTime(), json: {
    'Pixxi ID': id,
    Name: (l && l.name) || r.lead_name || '',
    Phone: String((l && l.phone) || r.phone || ''),
    'Category now': tag ? (STAGES[tag] || `Stage ${tag}`) : 'Not found among active leads',
    'Last change in Pixxi (Kosovo time)': fmt(changed),
    'Who changed it': who,
    'Last AI call (Kosovo time)': fmt(called),
    'Last AI result': RESULTS[r.status] || r.status || 'Not called by AI',
    'Agent now': agentNow,
    'Agent when AI got the lead': r.lead_agent || '',
  } });
}
if (!out.length) throw new Error('Asnjë lead i këtij agjenti nuk ndryshoi në këtë periudhë.');
out.sort((a, b) => a.order - b.order || a.t - b.t);
return out.map(({ json }) => ({ json }));
