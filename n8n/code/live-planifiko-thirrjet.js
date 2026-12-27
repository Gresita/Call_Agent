// n8n Code node "Planifiko thirrjet" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Lead intake
// Qëllimi: vetëm Meta, vetëm Kosovë / Shqipëri (Francë / Gjermani të ndalura përkohësisht).
// Gjuha sipas prefiksit: +383 dhe +355 → gjithmonë shqip; të tjerët → anglisht.

const AD_SOURCE = /^META_ADS$/;     // vetëm Meta
const NOT_CONTACTED = 2529;         // faza "Not Contacted" në Pixxi
const MAX_AGE_HOURS = 48;           // lead-et e reja më të vjetra se kaq nuk merren këtu
// Vetëm lead-et e krijuara në Pixxi nga kjo datë e tutje (vendim 02.12.2026). Lead-et më të vjetra nuk merren fare.
const LEADS_SINCE = new Date('2026-12-03T11:00:00+01:00');
const MAX_CALLS_PER_RUN = 1;        // sa thirrje njëkohësisht (Vala LTK2 = 2 kanale)

// MODALITETI I TESTIT: kur është true, thirret VETËM numri/numrat në listë.
const TEST_MODE = false;
const TEST_NUMBERS = ['+38345970980']; // numri yt, pa hapësira

// Vendet ku thërret AI. Orari: çdo ditë, edhe e diela (vendim 06.12.2026), 09:00–20:30 (20.5 = 20:30).
// days: 0 = e diela, 1 = e hëna, ... 6 = e shtuna
const COUNTRIES = {
  XK: { lang: 'sq', tz: 'Europe/Belgrade', consent: false, windows: { days: [0, 1, 2, 3, 4, 5, 6], hours: [[9, 20.5]] } }, // çdo ditë, 09:00-20:30
  AL: { lang: 'sq', tz: 'Europe/Tirane', consent: false, windows: { days: [0, 1, 2, 3, 4, 5, 6], hours: [[9, 20.5]] } }, // çdo ditë, 09:00-20:30
  // FR dhe DE të ndalura përkohësisht (vendim 02.12.2026). Për t'i rikthyer, hiq // para dy rreshtave.
  // FR: { lang: 'en', tz: 'Europe/Paris', consent: true, windows: { days: [1, 2, 3, 4, 5], hours: [[10, 13], [14, 20]] } },
  // DE: { lang: 'en', tz: 'Europe/Berlin', consent: true, windows: { days: [1, 2, 3, 4, 5], hours: [[9, 19]] } },
};
// Lead-et pa përgjigje (no_answer) riprovohen vetëm në këto dy periudha, ora lokale (vendim 04.12.2026):
// pauza e drekës 12:00-13:00 dhe mbrëmja 18:00-20:30. Gjithsej deri në 3 thirrje (p.sh. mëngjes → drekë → mbrëmje).
const RETRY_SLOTS = { lunch: [12, 13], evening: [18, 20.5] };
const GENERIC = ['END', 'END PROPERTIES']; // fushata të përgjithshme, pa projekt

const leads = (($('Merr lead-et nga Pixxi').first().json.data) || {}).list || [];
const rows = $('Lexo tabelën').all().map((i) => i.json).filter((r) => r && r.pixxi_lead_id);
const known = new Set(rows.map((r) => String(r.pixxi_lead_id)));
const leadById = new Map(leads.map((l) => [String(l.id), l]));
// Riprovimet thirren vetëm kur lead-i është ende në fazën e AI-së (vendim 08.12.2026):
// pa përgjigje → Not Contacted / No Answer; "jo tani" → Follow Up. Nëse agjenti e ka kaluar diku tjetër, AI s'e thërret.
// Rregull (24.12.2026): nëse agjenti real (Dioni, Fatjoni…) e ka ndryshuar vetë kategorinë, AI nuk e prek dhe nuk e thërret më.
// AI e di ku e ka lënë vetë lead-in: i ri → Not Contacted, pa përgjigje → No Answer, "jo tani" → Follow Up. Çdo kategori tjetër = e ndryshoi njeriu.
const AI_LEFT_IN = { pending: 2529, no_answer: 2863, not_now: 2868 };
const changedByAgent = (r, tagId) => {
  // "calling" i ngecur: thirrja s'dha rezultat, pra lead-i duhet të jetë ku ishte para saj.
  const st = r.status === 'calling' ? (String(r.status_history || '').split(' → ').pop() || 'pending') : r.status;
  return Number(tagId) !== AI_LEFT_IN[st];
};
const now = new Date();
// Rregull i fortë (vendim 09.12.2026): kush ka arritur një herë "no_contact" (3 thirrje pa përgjigje),
// nuk thirret më KURRË, as si lead i ri me të njëjtin numër.
const wasNoContact = (r) => r.status === 'no_contact' || /no_contact/.test(String(r.status_history || ''))
  || ((Number(r.attempts) || 0) >= 3 && ['no_answer', 'calling'].includes(r.status));

// Kodet e vjetra të Kosovës (+377 44/45 Vala, +386 43/49 IPKO/D3) → +383, që serveri t'i lejojë.
const normPhone = (p) => String(p || '').replace(/[\s\-()]/g, '')
  .replace(/^00/, '+').replace(/^\+377(4[3-9])/, '+383$1').replace(/^\+386(4[3-9])/, '+383$1');

// Vendi sipas numrit të telefonit
const countryOf = (phone) => {
  const p = String(phone || '').replace(/[\s-]/g, '');
  if (/^\+383|^\+3774[3-9]|^\+3864[3-9]/.test(p)) return 'XK';
  if (/^\+355/.test(p)) return 'AL';
  if (/^\+33/.test(p)) return 'FR';
  if (/^\+49/.test(p)) return 'DE';
  return null; // vend tjetër: nuk thërrasim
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
const slotOf = (h) => Object.keys(RETRY_SLOTS).find((k) => h >= RETRY_SLOTS[k][0] && h < RETRY_SLOTS[k][1]) || null;
const inWindow = (c, ln) =>
  c.windows.days.includes(ln.wd) &&
  c.windows.hours.some(([a, b]) => ln.hour + ln.minute / 60 >= a && ln.hour + ln.minute / 60 < b); // 20.5 = 20:30

// createTime vjen me orën e Dubait, p.sh. "2026-11-16 16:17:20"
const parseDubai = (s) => new Date(String(s).replace(' ', 'T') + '+04:00');

// Projekti = pjesa e parë e emrit të fushatës "Projekt | Lead Gen | KOS | Nov26".
const projectOf = (parts) => {
  const p = String(parts[0] || '').trim();
  if (parts.length < 2 || !p || GENERIC.includes(p.toUpperCase()) || p.split(/\s+/).length > 4) return null;
  return p;
};
const campaignParts = (l) =>
  String(l.campaignName || l.adName || l.formName || '')
    .replace(/\\/g, '').split('|').map((s) => s.trim()).filter(Boolean);

const consentFrom = (l) => {
  try {
    const ext = JSON.parse(l.extend || '{}');
    for (const form of Object.values(ext)) {
      for (const [k, v] of Object.entries(form || {})) {
        if (/consent|agree|pëlqim|pelqim|permission/i.test(k)) {
          const val = String(Array.isArray(v) ? v[0] : v).toLowerCase();
          return /^(yes|true|po|1|oui|ja)/.test(val) || val.includes('agree');
        }
      }
    }
  } catch (e) {}
  return false;
};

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

const out = [];
const addedNow = new Set(); // numrat e shtuar në këtë xhiro

// 1) Lead-et e reja nga Meta → shtohen në tabelë
for (const l of [...leads].reverse()) { // më i vjetri i pari
  if (!AD_SOURCE.test(String(l.clientSource || ''))) continue;
  if (l.tagId !== NOT_CONTACTED) continue;
  if (now - parseDubai(l.createTime) > MAX_AGE_HOURS * 3600000) continue;
  if (parseDubai(l.createTime) < LEADS_SINCE) continue;
  if (known.has(String(l.id))) continue;

  const phone = normPhone(l.phone);
  const country = countryOf(phone);
  if (!COUNTRIES[country]) continue;
  const person = personOf(phone, null);
  const note = duplicateNote(person); // i dyfishtë: nuk thirret, vetëm shënohet një herë
  // Personi është ende në radhë te lead-i i parë: presim rezultatin e atij, që të mos thirret dyfish.
  if (!note && (person.active || person.inProgress || addedNow.has(phone))) continue;
  addedNow.add(phone);

  const parts = campaignParts(l);
  const agent = l.agentInfo || {};
  out.push({ json: {
    pixxi_lead_id: String(l.id),
    phone,
    country,
    call_type: 'new',
    lead_name: l.name || null,
    project_name: projectOf(parts),
    language: COUNTRIES[country].lang,
    lead_agent: agent.name || null,
    agent_phone: agent.phone || null,
    consent: consentFrom(l),
    status: note ? 'duplicate' : 'pending',
    summary: note,
    attempts: 0,
    next_call_at: now.toISOString(),
    do_not_call: false,
  }});
}

// 2) Lead-et që duhen thirrur tani (të reja dhe follow-up)
// Kanalet e lira = MAX_CALLS_PER_RUN minus thirrjet që janë ende aktive nga xhirot e kaluara (calling < 3 min).
const ACTIVE_MINUTES = 3;
// Rreshtat e fazës "AI Calling Agent" i thërret linja 2 (workflow AI Stage), jo kjo linjë (vendim 07.12.2026).
const activeCalls = rows.filter((r) => r.call_type !== 'ai_stage' && r.status === 'calling' && r.last_call_at
  && (now - new Date(r.last_call_at)) / 60000 < ACTIVE_MINUTES).length;
const freeChannels = Math.max(0, MAX_CALLS_PER_RUN - activeCalls);
// Radha: lead-et e reja (pending) të parat, pastaj të tjerat; follow-up-et në fund; pastaj sipas kohës kur u erdhi radha.
const queue = [...rows].sort((a, b) =>
  (a.status !== 'pending') - (b.status !== 'pending')
  || (a.call_type === 'followup') - (b.call_type === 'followup')
  || new Date(a.next_call_at || 0) - new Date(b.next_call_at || 0));
let calls = 0;
for (const r of queue) {
  if (calls >= freeChannels) break;
  if (r.call_type === 'ai_stage') continue; // linja 2
  if (r.do_not_call) continue;
  if (blocked(r.pixxi_lead_id, r.phone)) continue; // 3 herë pa përgjigje më parë: kurrë më
  if (TEST_MODE && !TEST_NUMBERS.includes(normPhone(r.phone))) continue;
  if (!TEST_MODE && r.createdAt && new Date(r.createdAt) < LEADS_SINCE) continue; // rreshta të vjetër në tabelë: nuk thirren kurrë
  const retryStuck = r.status === 'calling' && (Number(r.attempts) || 0) < 2
    && r.last_call_at && (now - new Date(r.last_call_at)) / 60000 >= ACTIVE_MINUTES;
  if (!['pending', 'no_answer', 'not_now'].includes(r.status) && !retryStuck) continue;
  const pl = leadById.get(String(r.pixxi_lead_id));
  if (!pl) continue; // s'e shohim kategorinë e tanishme në Pixxi: nuk e thërrasim
  if (changedByAgent(r, pl.tagId)) continue; // agjenti real e ka ndryshuar kategorinë: AI nuk e prek më
  const person = personOf(r.phone, r.id);
  if (person.dnc || person.talked || person.active || person.made >= MAX_PER_PERSON) continue; // një numër = një person
  const country = r.country || countryOf(r.phone);
  const c = COUNTRIES[country];
  if (!c) continue;
  if (c.consent && !r.consent) continue;

  const ln = localNow(c.tz);
  if (!inWindow(c, ln)) continue;
  if (r.status === 'no_answer') {
    // Pa përgjigje: thirret sërish vetëm në drekë (12:00-13:00) ose në mbrëmje (18:00-20:30),
    // dhe jo dy herë në të njëjtën periudhë (p.sh. thirrur në 12:10 → herën tjetër në mbrëmje).
    const slotNow = slotOf(ln.hour + ln.minute / 60);
    if (!slotNow) continue;
    const lc = person.last ? new Date(person.last) : null;
    if (lc && localDate(lc, c.tz) === ln.date && slotOf(localHour(lc, c.tz)) === slotNow) continue;
  } else {
    if (!r.next_call_at || new Date(r.next_call_at) > now) continue;
    const askedCallback = r.status === 'not_now' && r.callback_time && new Date(r.callback_time) <= now;
    if (!askedCallback && person.last && localDate(new Date(person.last), c.tz) === ln.date) continue; // jo dy herë në ditë (përveç kur klienti kërkoi vetë orën)
  }

  out.push({ json: { ...r, phone: normPhone(r.phone), country, attempts: person.made + 1, timezone: c.tz } });
  calls++;
}

return out;