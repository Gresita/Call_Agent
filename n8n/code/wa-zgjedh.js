// n8n Code node "Zgjedh kush merr WhatsApp" (Mode: Run Once for All Items)
// Workflow: END Call Agent - WhatsApp No Contact (vendim i shefit 08.12.2026:
// pas 3 thirrjeve pa përgjigje lead-i kalon në "No Contact After 3 Tries" dhe merr mesazh WhatsApp).
// Para tij: "Lexo tabelën WA" (Data table → Get, Return All), "Merr lead-et WA" (Pixxi lead/list),
// "Kontrollo numrin WA" (GET cilësia e numrit +383 46 880 890).
//
// Numri +383 46 880 890 e përdor edhe automatizimi i kolegut, prandaj e mbrojmë:
// çdo lead merr mesazh vetëm një herë, maksimum DAILY_CAP në ditë, vetëm 10:00-19:00,
// dhe asgjë nuk dërgohet nëse cilësia e numrit nuk është GREEN.

// TEST_MODE = true: zgjedh lead-in e vërtetë, por mesazhi shkon te TEST_NUMBER, jo te klienti.
// Tabela dhe Pixxi nuk shënohen, kështu klienti e merr mesazhin kur ta kalosh në false.
// Në test ekzekutoje me dorë (Execute workflow), mos e publiko.
const TEST_MODE = true;
const TEST_NUMBER = '+38345970980';         // numri yt, pa hapësira
const NO_CONTACT_STAGE = 12182;             // "No Contact After 3 Tries" në Pixxi
const PHONE_NUMBER_ID = '1356365294235314'; // +383 46 880 890
const TEMPLATE = 'end_no_contact_sq';
const TEMPLATE_LANG = 'sq';
const DAILY_CAP = 20;                       // mesazhe në ditë gjithsej
const PER_RUN = 1;                          // mesazhe për çdo xhiro (çdo 15 min)
const HOURS = [10, 19];                     // ora e Kosovës
const TZ = 'Europe/Belgrade';

const rows = $('Lexo tabelën WA').all().map((i) => i.json).filter((r) => r && r.pixxi_lead_id);
const leads = $('Merr lead-et WA').all().flatMap((i) => ((i.json || {}).data || {}).list || []);
const quality = String((($('Kontrollo numrin WA').first() || {}).json || {}).quality_rating || '').toUpperCase();
const now = new Date();

// 1) Cilësia e numrit: nëse s'është GREEN, nuk dërgojmë asgjë (mbrojmë numrin e kolegut).
if (quality !== 'GREEN') return [];

// 2) Orari 10:00-19:00 (në TEST_MODE lejohet çdo kohë).
const hourNow = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(now)) % 24;
if (!TEST_MODE && (hourNow < HOURS[0] || hourNow >= HOURS[1])) return [];

// 3) Sa janë dërguar sot.
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const today = ymd(now);
const sentToday = rows.filter((r) => r.whatsapp_sent_at && ymd(new Date(r.whatsapp_sent_at)) === today).length;
let free = Math.min(PER_RUN, DAILY_CAP - sentToday);
if (free <= 0) return [];

const normPhone = (p) => String(p || '').replace(/[\s\-()]/g, '')
  .replace(/^00/, '+').replace(/^\+377(4[3-9])/, '+383$1').replace(/^\+386(4[3-9])/, '+383$1');
const leadById = new Map(leads.map((l) => [String(l.id), l]));

// Një rresht për lead (nëse ka dy, ai me whatsapp_sent_at fiton, që mos të dërgohet dy herë).
const seen = new Set(rows.filter((r) => r.whatsapp_sent_at).map((r) => String(r.pixxi_lead_id)));

const out = [];
const queue = rows
  .filter((r) => r.status === 'no_contact' && !r.whatsapp_sent_at && !r.do_not_call)
  .sort((a, b) => new Date(a.updatedAt || 0) - new Date(b.updatedAt || 0)); // më të vjetrit të parët
for (const r of queue) {
  if (free <= 0) break;
  const key = String(r.pixxi_lead_id);
  if (seen.has(key)) continue;
  // Faza lexohet tani nga Pixxi: vetëm nëse lead-i është ende në "No Contact After 3 Tries".
  // Nëse agjenti e ka zhvendosur ose s'gjendet, nuk dërgojmë.
  const l = leadById.get(key);
  if (!l || Number(l.tagId) !== NO_CONTACT_STAGE) continue;
  const phone = normPhone(l.phone || r.phone);
  if (!/^\+(383|355)\d{7,9}$/.test(phone)) continue; // vetëm Kosovë / Shqipëri

  out.push({ json: {
    row_id: r.id,
    pixxi_lead_id: key,
    lead_name: l.name || r.lead_name || null,
    phone,
    test: TEST_MODE,
    claim_at: TEST_MODE ? null : now.toISOString(), // shënohet para dërgimit, që mos të dërgohet dy herë
    sendUrl: `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
    sendBody: {
      messaging_product: 'whatsapp',
      to: (TEST_MODE ? TEST_NUMBER : phone).replace(/^\+/, ''),
      type: 'template',
      template: { name: TEMPLATE, language: { code: TEMPLATE_LANG } },
    },
  }});
  seen.add(key);
  free--;
}

return out;
