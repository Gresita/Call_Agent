// n8n Code node "Llogarit statusin" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Post-call result
// Para tij: "Lexo rezultatin" (Code) dhe "Gjej lead-in" (Data table → Get row, Always Output Data = ON).
// Vendos statusin dhe kur thirret prapë lead-i, sipas rregullave të planit.

const r = $('Lexo rezultatin').first().json;
const existing = $('Gjej lead-in').first().json || {};

const attempts = Number(existing.attempts) || 1; // thirrja aktuale numërohet te workflow-i para thirrjes
const now = new Date();
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const MAX_CALLS = 3; // pas kaq thirrjesh me "jo tani", AI ndalon dhe lead-i i kalon agjentit njerëzor
const MAX_NO_ANSWER = 3; // pa përgjigje: deri në 3 thirrje (p.sh. mëngjes → drekë 12:00 → mbrëmje 18:00), pastaj no_contact

// Agjenti në ElevenLabs e ka zonën kohore Asia/Dubai, ndaj "nesër në 15:00" vjen si 15:00+04:00.
// Klienti e tha me orën e vendit të vet, prandaj e mbajmë orën 15:00 dhe e vendosim në zonën e klientit.
const TZ = { XK: 'Europe/Belgrade', AL: 'Europe/Tirane', FR: 'Europe/Paris', DE: 'Europe/Berlin' };
const leadTz = TZ[existing.country] || 'Asia/Dubai';
const tzOffsetMin = (date, tz) => {
  const o = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(date).forEach((x) => (o[x.type] = x.value));
  const asUtc = Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second);
  return (asUtc - date.getTime()) / 60000;
};
const toLeadTime = (iso) => {
  if (!iso) return null;
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const wallUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let d = new Date(wallUtc - tzOffsetMin(new Date(wallUtc), leadTz) * 60000);
  d = new Date(wallUtc - tzOffsetMin(d, leadTz) * 60000); // korrigjim për ndërrimin e orës
  return isNaN(d) ? null : d;
};
const callback = toLeadTime(r.callback_time);

// ElevenLabs ndonjëherë e kthen rezultatin me fjalë tjera (p.sh. "not_interested"): e kthejmë në një nga 3 vlerat tona.
const rawOutcome = String(r.outcome || '').toLowerCase();
const outcome = /interest/.test(rawOutcome) && /not|wrong|no_/.test(rawOutcome) ? 'wrong_or_not_interested'
  : /interest/.test(rawOutcome) ? 'interested'
  : /not_now|later|callback|busy/.test(rawOutcome) ? 'not_now'
  : rawOutcome || null;

// Pa përgjigje → periudha e radhës, ora e klientit: para 12:00 → sot 12:00 (dreka); 12:00-18:00 → sot 18:00 (mbrëmja);
// pas 18:00 → nesër 12:00. Thirret çdo ditë, edhe të dielën (vendim 06.12.2026).
const nextRetrySlot = () => {
  const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: leadTz }).format(d);
  const hourNow = Number(new Intl.DateTimeFormat('en-GB', { timeZone: leadTz, hour: '2-digit', hour12: false }).format(now)) % 24;
  let day = new Date(ymd(now) + 'T00:00:00Z');
  let hour = '12:00';
  if (hourNow >= 18) day = addDays(day, 1);
  else if (hourNow >= 12) hour = '18:00';
  // E diela lejohet (06.12.2026), prandaj nuk kalojmë më te e hëna.
  return toLeadTime(day.toISOString().slice(0, 10) + 'T' + hour + ':00');
};

// Të dyja linjat: klienti e mbylli gjatë fjalisë së parë pa thënë asgjë
// → Follow Up, AI nuk e thërret më, e ndjek agjenti (vendim i shefit 08.12.2026; më parë Not Interested).
// Vetëm kur agjenti foli një herë dhe klienti asnjë herë (vija e keqe ka disa fjali të agjentit).
const tr = String(r.transcript || '');
const hungUpOnGreeting = (tr.match(/^Agjenti: /gm) || []).length === 1 && !/^Klienti: /m.test(tr);

let status;
let next = null;

if (r.do_not_call || outcome === 'wrong_or_not_interested') {
  status = 'wrong_or_not_interested'; // nuk thirret më
} else if (hungUpOnGreeting) {
  status = 'hung_up'; // e mbylli gjatë hyrjes: Follow Up te agjenti, AI nuk e thërret më
} else if (outcome === 'interested') {
  status = 'interested'; // i kalon agjentit
} else if (outcome === 'not_now' && attempts >= MAX_CALLS) {
  status = 'not_now_final'; // 3 thirrje pa rezultat: AI nuk thërret më, agjenti njerëzor vendos
} else if (outcome === 'not_now') {
  status = 'not_now';
  next = callback && callback > now ? callback : addDays(now, 7); // koha që tha klienti, ose pas 7 ditësh
} else if (attempts < MAX_NO_ANSWER) {
  status = 'no_answer'; // pa rezultat: provo sërish në drekë (12:00-13:00) ose në mbrëmje (18:00-20:30)
  next = nextRetrySlot();
} else {
  status = 'no_contact'; // 3 herë pa përgjigje: i kalon agjentit si "pa kontakt"
}

// Historia e statusit (vendim 07.12.2026), p.sh. "pending → no_answer → interested".
const statusHistory = [existing.status_history || 'pending', status].join(' → ');

return [
  {
    json: {
      pixxi_lead_id: r.pixxi_lead_id || existing.pixxi_lead_id,
      status,
      status_history: statusHistory,
      attempts,
      last_call_at: existing.last_call_at || now.toISOString(),
      next_call_at: next ? next.toISOString() : null,
      callback_time: callback ? callback.toISOString() : null,
      preferred_channel: r.preferred_channel,
      do_not_call: r.do_not_call,
      conversation_id: r.conversation_id,
      summary: r.summary,
      language: r.language,
      project_name: existing.project_name || null, // mos e mbishkruaj me "pronat tona në Dubai"
      lead_name: r.lead_name,
    },
  },
];