// n8n Code node "Planifiko AI stage" (Mode: Run Once for All Items)
// Workflow: END Call Agent - AI Stage (linja e dytë, vendim 07.12.2026)
// Thërret lead-et që agjentët i vendosin në fazën "Gresa- AI Calling Agent" në Pixxi.
// Linja 1 (Lead intake) mbetet për lead-et e reja nga Meta; këtu kemi linjën 2, me kufirin e vet.
// Para tij: "Merr lead-et e ndryshuara" (lead/list sipas UPDATE_TIME), "Merr fazat" (lead/tags), "Lexo tabelën AI".

// ID e fazës në Pixxi. null = gjendet vetë sipas emrit (AI Calling Agent). Nëse nuk gjendet, shkruaje numrin këtu.
const AI_STAGE_ID = 12181; // "Gresa- AI Calling Agent" (parë më 07.12.2026). null = gjendet vetë sipas emrit.
const AI_STAGE_NAME = /ai\s*calling\s*agent/i;
// Vetëm lead-et e fazës AI që kanë agjent "Marketing" (vendim 09.12.2026). Lead-et e agjentëve të tjerë nuk thirren.
// (Rregulli i mëparshëm "No Answer i Fatjonit" u hoq: ato lead-e tani janë te Marketing në fazën AI.)
const ONLY_AGENTS = /marketing/i;    // Lead Agent në Pixxi; për më shumë agjentë: /marketing|fatjon/i
const NO_ANSWER = 2863;             // No Answer: pa përgjigje 1-2 herë kalon këtu (vendim 21.12.2026), AI e thërret sërish
const MAX_CALLS_PER_RUN = 1;        // linja 2: një thirrje njëkohësisht
const RESTART_AFTER_HOURS = 24;     // lead i kthyer në fazë pas një thirrjeje përfundimtare: thirret sërish vetëm pas kaq orësh

// MODALITETI I TESTIT: kur është true, thirret VETËM numri/numrat në listë.
const TEST_MODE = false;
const TEST_NUMBERS = ['+383XXXXXXXX'];

// Orari: çdo ditë 09:00–20:30, si linja 1.
const COUNTRIES = {
  XK: { lang: 'sq', tz: 'Europe/Belgrade', windows: { days: [0, 1, 2, 3, 4, 5, 6], hours: [[9, 20.5]] } },
  AL: { lang: 'sq', tz: 'Europe/Tirane', windows: { days: [0, 1, 2, 3, 4, 5, 6], hours: [[9, 20.5]] } },
};
// Pa përgjigje: deri në 3 thirrje, me të paktën 2 orë ndërmjet tyre, brenda orarit (vendim 07.12.2026).
// (Më parë: vetëm drekë 12:00-13:00 dhe mbrëmje 18:00-20:30; linja 2 ngelte pa thirrje mes tyre.)
const RETRY_GAP_HOURS = 2;
// Raundi shtesë (kërkesë e Dionit, 24.12.2026): lead-et që janë TANI te "No Contact After 3 Tries", të TË GJITHË agjentëve,
// thirren edhe 2 herë (thirrja 4 dhe 5), në ditë të ndryshme. Pastaj kurrë më. false = raundi shtesë ndalet.
const EXTRA_ROUND = true;
const NO_CONTACT = 12182;           // Gresa - No Contact After 3 Tries
const BASE_CALLS = 3;
const EXTRA_CALLS = 2;
const EXTRA_REST_HOURS = 24;        // pushim pas thirrjes së 3-të, para se të nisin 2 thirrjet shtesë (27.12.2026)
const EVENING_FROM = 17;            // nëse thirrja e fundit ishte para 17:00, tjetra bëhet pas 17:00, dhe anasjelltas
const MAX_NEW_ROWS = 20;            // sa lead-e të reja shtohen në tabelë për xhiro
const GENERIC = ['END', 'END PROPERTIES'];
const FINAL = ['interested', 'not_now_final', 'wrong_or_not_interested', 'no_contact', 'hung_up'];
const ACTIVE_MINUTES = 3;

const leads = $('Merr lead-et e ndryshuara').all().flatMap((i) => ((i.json || {}).data || {}).list || []);
const rows = $('Lexo tabelën AI').all().map((i) => i.json).filter((r) => r && r.pixxi_lead_id);
const now = new Date();

// --- ID e fazës ---
const findStage = () => {
  if (AI_STAGE_ID) return Number(AI_STAGE_ID);
  let found = null;
  const walk = (o) => {
    if (found || !o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    const name = o.name || o.tagName || o.title || o.label;
    const id = o.id != null ? o.id : o.tagId;
    if (id != null && typeof name === 'string' && AI_STAGE_NAME.test(name)) { found = Number(id); return; }
    Object.values(o).forEach(walk);
  };
  try { $('Merr fazat').all().forEach((i) => walk(i.json)); } catch (e) {}
  if (!found) {
    for (const l of leads) {
      const n = l.tagName || (l.tag && l.tag.name);
      if (n && AI_STAGE_NAME.test(n)) { found = Number(l.tagId); break; }
    }
  }
  return found;
};
const AI = findStage();
if (!AI) {
  throw new Error('Nuk u gjet faza "AI Calling Agent" në Pixxi. Shkruaj numrin e fazës te AI_STAGE_ID në krye të kodit.');
}
const inAiStage = (l) => Number(l.tagId) === AI && ONLY_AGENTS.test(String((l.agentInfo || {}).name || ''));

// --- Ndihmëse (njësoj si te "Planifiko thirrjet") ---
const normPhone = (p) => String(p || '').replace(/[\s\-()]/g, '')
  .replace(/^00/, '+').replace(/^\+377(4[3-9])/, '+383$1').replace(/^\+386(4[3-9])/, '+383$1');
const countryOf = (phone) => {
  const p = String(phone || '').replace(/[\s-]/g, '');
  if (/^\+383|^\+3774[3-9]|^\+3864[3-9]/.test(p)) return 'XK';
  if (/^\+355/.test(p)) return 'AL';
  return null;
};
const localNow = (tz) => {
  const o = {};
  new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(now).forEach((x) => (o[x.type] = x.value));
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday];
  return { date: `${o.year}-${o.month}-${o.day}`, hour: Number(o.hour) % 24, minute: Number(o.minute), wd };
};
const localDate = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
const localHour = (d, tz) => {
  const o = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).forEach((x) => (o[x.type] = x.value));
  return (Number(o.hour) % 24) + Number(o.minute) / 60;
};
const inWindow = (c, ln) =>
  c.windows.days.includes(ln.wd) &&
  c.windows.hours.some(([a, b]) => ln.hour + ln.minute / 60 >= a && ln.hour + ln.minute / 60 < b);
const minutesSince = (d) => (now - new Date(d)) / 60000;

// Projekti: "Projekt | Lead Gen | KOS" → "Projekt"; "Golf Terrace Fatjon" → "Golf Terrace" (pa emrin e agjentit).
const projectFor = (l) => {
  const raw = String(l.campaignName || l.formName || l.adName || '').replace(/\\/g, '').trim();
  if (!raw) return null;
  let p;
  if (raw.includes('|')) {
    p = raw.split('|').map((s) => s.trim()).filter(Boolean)[0] || '';
  } else {
    const agentWords = String((l.agentInfo || {}).name || '').toLowerCase().split(/\s+/).filter(Boolean);
    const words = raw.split(/\s+/);
    while (words.length > 1 && agentWords.includes(words[words.length - 1].toLowerCase())) words.pop();
    p = words.join(' ');
  }
  p = p.trim();
  if (!p || GENERIC.includes(p.toUpperCase()) || p.split(/\s+/).length > 4) return null;
  return p;
};

// Rreshti i tabelës për çdo lead (nëse ka dy, merret më i riu).
const byLead = new Map();
for (const r of rows) {
  const k = String(r.pixxi_lead_id);
  const prev = byLead.get(k);
  if (!prev || new Date(r.updatedAt || r.createdAt || 0) > new Date(prev.updatedAt || prev.createdAt || 0)) byLead.set(k, r);
}
const leadById = new Map(leads.map((l) => [String(l.id), l]));

// Rregull i fortë (vendim 09.12.2026): kush ka arritur një herë "no_contact" (3 thirrje pa përgjigje),
// nuk thirret më nga linja 1 dhe as nga fazat e zakonshme (përjashtim i vetëm: raundi shtesë, pjesa 4), edhe nëse vjen sërish si lead tjetër me të njëjtin numër.
// Këta lead-e i kalon në "No Contact After 3 Tries" nyja "Kalo në No Contact".
const wasNoContact = (r) => r.status === 'no_contact' || /no_contact/.test(String(r.status_history || ''))
  || ((Number(r.attempts) || 0) >= 3 && ['no_answer', 'calling'].includes(r.status));
const ncIds = new Set(rows.filter(wasNoContact).map((r) => String(r.pixxi_lead_id)));
const ncPhones = new Set(rows.filter(wasNoContact).map((r) => normPhone(r.phone)).filter(Boolean));
const blocked = (id, phone) => ncIds.has(String(id)) || (phone && ncPhones.has(normPhone(phone)));

// --- Një numër telefoni = një person (27.12.2026) ---
// Kush e plotëson formën 3-4 herë ka disa lead-e në Pixxi. Thirrjet numërohen për NUMRIN, jo për lead-in: gjithsej 3.
// Kush ka folur me AI-në te një lead tjetër, ose ka kërkuar të mos thirret, nuk thirret më: lead-in e ri e ndjek agjenti.
const MAX_PER_PERSON = 3;
const rowsByPhone = new Map();
for (const r of rows) {
  const p = normPhone(r.phone);
  if (!p) continue;
  if (!rowsByPhone.has(p)) rowsByPhone.set(p, []);
  rowsByPhone.get(p).push(r);
}
const isActive = (r) => r.status === 'calling' && r.last_call_at && (now - new Date(r.last_call_at)) / 60000 < 3;
// A e ka ende AI-ja në radhë këtë rresht (lead-i është aty ku e la AI dhe s'ka mbaruar)?
const aiStillCalls = (r) => {
  const l = leadById.get(String(r.pixxi_lead_id));
  if (!l || !['pending', 'no_answer', 'calling'].includes(r.status)) return false;
  if (r.status === 'calling' && !isActive(r) && (Number(r.attempts) || 0) >= 2) return false; // ka ngecur
  const st = r.status === 'calling' ? (String(r.status_history || '').split(' → ').pop() || 'pending') : r.status;
  const tag = Number(l.tagId);
  if (r.call_type === 'ai_stage') {
    return /marketing/i.test(String((l.agentInfo || {}).name || '')) && (tag === 12181 || (st === 'no_answer' && tag === 2863));
  }
  return tag === { pending: 2529, no_answer: 2863 }[st];
};
const personOf = (phone, selfId) => {
  const all = rowsByPhone.get(normPhone(phone)) || [];
  const others = all.filter((r) => r.id !== selfId);
  const max = (list) => Math.max(0, ...list.map((r) => Number(r.attempts) || 0));
  return {
    made: max(all),
    madeOthers: max(others),
    last: Math.max(0, ...all.map((r) => (r.last_call_at ? new Date(r.last_call_at).getTime() : 0))),
    dnc: all.find((r) => r.do_not_call),
    talked: others.find((r) => /interested|hung_up|not_now/.test(`${r.status} ${r.status_history || ''}`)),
    noAnswer: all.find((r) => (Number(r.attempts) || 0) >= MAX_PER_PERSON || r.status === 'no_contact'),
    active: all.some(isActive),
    inProgress: others.some(aiStillCalls),
  };
};
// Pse nuk e thërret AI një lead të dyfishtë. Ky tekst shkon si shënim te lead-i në Pixxi (nyja "Shënim dublikatë").
const duplicateNote = (p) => {
  const r = p.dnc || p.talked || p.noAnswer;
  if (!r) return null;
  const said = `${r.status} ${r.status_history || ''}`;
  const why = p.dnc ? 'asked not to be called again'
    : !p.talked ? 'was already called by the AI at least 3 times with no answer'
    : /wrong_or_not_interested/.test(said) ? 'already told the AI they are not interested (or it was the wrong person)'
    : /interested/.test(said) ? 'already told the AI they are interested'
    : /hung_up/.test(said) ? 'already hung up during the AI introduction'
    : 'already told the AI "not now"';
  return `Duplicate: this person ${why} (lead ${r.pixxi_lead_id}${r.lead_agent ? `, agent ${r.lead_agent}` : ''}). `
    + `The AI will not call this new enquiry.${p.dnc ? '' : ' Please follow up.'}`;
};

const activeCalls = rows.filter((r) => r.call_type === 'ai_stage' && r.status === 'calling'
  && r.last_call_at && minutesSince(r.last_call_at) < ACTIVE_MINUTES).length;
let free = Math.max(0, MAX_CALLS_PER_RUN - activeCalls);
const out = [];
const taken = new Set();
const restarts = [];
const addedNow = new Set(); // numrat e shtuar në këtë xhiro

// 1) Lead-et që janë tani në fazën "AI Calling Agent" me agjent Marketing
for (const l of leads.filter(inAiStage)) {
  const phone = normPhone(l.phone);
  const country = countryOf(phone);
  const c = COUNTRIES[country];
  if (!c) continue;
  if (TEST_MODE && !TEST_NUMBERS.includes(phone)) continue;

  const agent = l.agentInfo || {};
  const base = {
    pixxi_lead_id: String(l.id),
    phone,
    country,
    call_type: 'ai_stage',
    lead_name: l.name || null,
    project_name: projectFor(l),
    language: c.lang,
    lead_agent: agent.name || null,
    agent_phone: agent.phone || null,
  };
  const row = byLead.get(String(l.id));
  const person = personOf(phone, row ? row.id : null);

  if (!row) {
    const note = duplicateNote(person); // i dyfishtë: nuk thirret, vetëm shënohet një herë
    // Personi është ende në radhë te një lead tjetër: presim rezultatin e atij.
    if (!note && (person.active || person.inProgress || addedNow.has(phone))) continue;
    addedNow.add(phone);
    // I ri në tabelë: shtohet, thirret në xhiron e radhës (pas 2 minutash).
    out.push({ json: { ...base, consent: false, do_not_call: false, status: note ? 'duplicate' : 'pending', summary: note, attempts: 0, next_call_at: now.toISOString() } });
    taken.add(base.pixxi_lead_id);
    continue;
  }
  if (blocked(l.id, phone)) continue; // 3 herë pa përgjigje më parë: kurrë më
  if (person.dnc) continue; // kërkoi të mos thirret më
  if (row.call_type === 'ai_stage' && row.status === 'duplicate') continue; // i dyfishtë: e ndjek agjenti
  if (row.call_type === 'ai_stage' && !FINAL.includes(row.status)) continue; // në proces: e trajton pjesa 2
  // Lead i ri që linja 1 ende po e thërret (pa përgjigje 1-2 herë): e lëmë te linja 1.
  if (row.call_type !== 'ai_stage' && ['pending', 'calling', 'no_answer', 'not_now'].includes(row.status)) continue;

  // Lead i thirrur më parë (nga Meta ose nga kjo fazë) që agjenti e vendosi sërish këtu: raund i ri.
  const busy = row.status === 'calling' && row.last_call_at && minutesSince(row.last_call_at) < ACTIVE_MINUTES;
  if (busy) continue;
  if (row.call_type === 'ai_stage' && row.last_call_at && minutesSince(row.last_call_at) < RESTART_AFTER_HOURS * 60) continue;
  // Raundi i ri thirret vetëm pasi të jenë thirrur lead-et pending (pjesa 3, vendim 09.12.2026).
  if (person.talked || person.active || person.inProgress || person.madeOthers >= MAX_PER_PERSON) continue; // një numër = një person
  restarts.push({ ...row, ...base, attempts: person.madeOthers + 1, timezone: c.tz });
}

// 2) Rreshtat e kësaj faze që duhen thirrur tani (të reja, pa përgjigje, "jo tani")
const queue = rows.filter((r) => r.call_type === 'ai_stage').sort((a, b) =>
  (a.status !== 'pending') - (b.status !== 'pending')
  || new Date(a.next_call_at || 0) - new Date(b.next_call_at || 0));
for (const r of queue) {
  if (free <= 0) break;
  if (taken.has(String(r.pixxi_lead_id))) continue;
  if (r.do_not_call) continue;
  if (blocked(r.pixxi_lead_id, r.phone)) continue; // 3 herë pa përgjigje më parë: kurrë më
  if (TEST_MODE && !TEST_NUMBERS.includes(normPhone(r.phone))) continue;
  // Agjenti e nxori lead-in nga faza (p.sh. e thirri vetë): AI nuk e thërret më.
  // Rregull (24.12.2026): nëse agjenti real e ka ndryshuar vetë kategorinë, AI nuk e prek dhe nuk e thërret më.
  // Përjashtim i vetëm: pa përgjigje në No Answer, sepse aty e vendos vetë AI. Follow Up këtu e vendos vetëm njeriu.
  // Faza dhe agjenti lexohen tani nga Pixxi: nëse lead-i s'gjendet, nuk thirret.
  const l = leadById.get(String(r.pixxi_lead_id));
  if (!l) continue;
  const marketing = ONLY_AGENTS.test(String((l.agentInfo || {}).name || ''));
  const keepCalling = inAiStage(l)
    || (r.status === 'no_answer' && Number(l.tagId) === NO_ANSWER && marketing);
  if (!keepCalling) continue;

  const retryStuck = r.status === 'calling' && (Number(r.attempts) || 0) < 2
    && r.last_call_at && minutesSince(r.last_call_at) >= ACTIVE_MINUTES;
  if (!['pending', 'no_answer', 'not_now'].includes(r.status) && !retryStuck) continue;
  const person = personOf(r.phone, r.id);
  if (person.dnc || person.talked || person.active || person.made >= MAX_PER_PERSON) continue; // një numër = një person
  const country = r.country || countryOf(r.phone);
  const c = COUNTRIES[country];
  if (!c) continue;

  const ln = localNow(c.tz);
  if (!inWindow(c, ln)) continue;
  if (r.status === 'no_answer') {
    if (person.last && minutesSince(person.last) < RETRY_GAP_HOURS * 60) continue;
  } else {
    if (!r.next_call_at || new Date(r.next_call_at) > now) continue;
    const askedCallback = r.status === 'not_now' && r.callback_time && new Date(r.callback_time) <= now;
    if (!askedCallback && person.last && localDate(new Date(person.last), c.tz) === ln.date) continue;
  }

  out.push({ json: { ...r, phone: normPhone(r.phone), country, attempts: person.made + 1, timezone: c.tz } });
  taken.add(String(r.pixxi_lead_id));
  free--;
}

// 3) Raund i ri për lead-et e thirrura më parë (p.sh. nga linja 1) që janë sërish në fazë:
// vetëm kur s'ka më lead-e pending apo riprovime në radhë.
for (const x of restarts) {
  if (free <= 0) break;
  if (taken.has(x.pixxi_lead_id)) continue;
  if (!inWindow(COUNTRIES[x.country], localNow(x.timezone))) continue;
  out.push({ json: x });
  taken.add(x.pixxi_lead_id);
  free--;
}

// 4) Raundi shtesë: "No Contact After 3 Tries", çdo agjent, vetëm +383/+355. Vetëm kur s'ka asnjë lead tjetër për t'u thirrur.
if (EXTRA_ROUND) {
  // Numërohet sipas numrit të telefonit, që i njëjti person të mos thirret më shumë nëse është dy herë në Pixxi.
  const byPhone = new Map();
  for (const r of rows) {
    const p = normPhone(r.phone);
    if (!p) continue;
    if (!byPhone.has(p)) byPhone.set(p, []);
    byPhone.get(p).push(r);
  }
  const seen = new Set(out.map((o) => normPhone(o.json.phone)));
  const extra = [];
  let added = 0;
  for (const l of leads) {
    if (Number(l.tagId) !== NO_CONTACT) continue; // agjenti e ka lëvizur: nuk thirret
    const id = String(l.id);
    const phone = normPhone(l.phone);
    const country = countryOf(phone);
    const c = COUNTRIES[country];
    if (!c || taken.has(id) || seen.has(phone)) continue;
    if (TEST_MODE && !TEST_NUMBERS.includes(phone)) continue;

    const row = byLead.get(id);
    const same = [...(byPhone.get(phone) || [])];
    if (row && !same.includes(row)) same.push(row);
    if (same.some((r) => r.do_not_call)) continue; // kërkoi të mos thirret
    // Ka folur me AI-në (ose e mbylli telefonin): e ndjek agjenti, jo AI.
    if (same.some((r) => /interested|hung_up/.test(`${r.status} ${r.status_history || ''}`)
      || ['not_now', 'not_now_final'].includes(r.status))) continue;
    if (same.some((r) => r.status === 'calling' && r.last_call_at && minutesSince(r.last_call_at) < ACTIVE_MINUTES)) continue;

    const made = Math.max(BASE_CALLS, ...same.map((r) => Number(r.attempts) || 0));
    if (made >= BASE_CALLS + EXTRA_CALLS) continue; // 5 thirrje: kurrë më
    const last = Math.max(0, ...same.map((r) => (r.last_call_at ? new Date(r.last_call_at).getTime() : 0)));

    const agent = l.agentInfo || {};
    const base = {
      pixxi_lead_id: id, phone, country, call_type: 'ai_stage',
      lead_name: l.name || null,
      project_name: (row && row.project_name) || projectFor(l),
      language: c.lang,
      lead_agent: agent.name || null,
      agent_phone: agent.phone || null,
    };
    if (!row) {
      // S'është në tabelë (p.sh. e vendosi agjenti aty): shtohet tani, thirret në një xhiro tjetër.
      if (added >= MAX_NEW_ROWS) continue;
      out.push({ json: { ...base, consent: false, do_not_call: false, status: 'pending', attempts: 0, next_call_at: now.toISOString() } });
      seen.add(phone);
      added++;
      continue;
    }
    const ln = localNow(c.tz);
    if (!inWindow(c, ln)) continue;
    if (last) {
      const d = new Date(last);
      if (made === BASE_CALLS && minutesSince(d) < EXTRA_REST_HOURS * 60) continue; // pushim 24 orë pas thirrjes së 3-të
      if (localDate(d, c.tz) === ln.date) continue; // jo dy herë në të njëjtën ditë
      if ((localHour(d, c.tz) >= EVENING_FROM) === (ln.hour >= EVENING_FROM)) continue; // orë tjetër nga herën e fundit
    }
    extra.push({ last, made, json: { ...row, ...base, attempts: made + 1, timezone: c.tz } });
  }
  // Së pari thirrja e 4-t për të gjithë, pastaj e 5-ta; brenda tyre, kush ka pritur më gjatë.
  extra.sort((a, b) => a.made - b.made || a.last - b.last);
  for (const x of extra) {
    if (free <= 0) break;
    if (seen.has(x.json.phone)) continue;
    out.push({ json: x.json });
    seen.add(x.json.phone);
    free--;
  }
}

return out;
