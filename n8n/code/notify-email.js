// n8n Code node "Përgatit email-in" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Post-call result
// Lidhet pas "Ruaj në tabelë" (degë e veçantë, paralel me Pixxi-n).
// Pas tij: nyja "Dërgo email-in" (Gmail ose Send Email/SMTP) me:
//   To = {{ $json.to }}, Subject = {{ $json.subject }}, HTML = {{ $json.html }}
//
// Njofton pas çdo thirrjeje. Për të marrë email VETËM kur klienti thotë "po", vendos ONLY_INTERESTED = true.

const TO = 'VENDOSE_EMAILIN@end-properties.com';   // ku të vijë njoftimi (mund të jenë disa, të ndara me presje)
const ONLY_INTERESTED = false;

const s = $('Llogarit statusin').first().json || {};
const lead = $('Gjej lead-in').first().json || {};
const r = $('Lexo rezultatin').first().json || {};

if (ONLY_INTERESTED && s.status !== 'interested') return [];

const TZ = { XK: 'Europe/Belgrade', AL: 'Europe/Tirane', FR: 'Europe/Paris', DE: 'Europe/Berlin' }[lead.country] || 'Europe/Belgrade';
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('sq-AL', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const RESULT = {
  interested: ['✅ PO, i interesuar', '#1a7f37'],
  wrong_or_not_interested: ['❌ JO, nuk është i interesuar', '#b42318'],
  not_now: ['⏰ Më vonë', '#b54708'],
  not_now_final: ['⏰ Më vonë 3 herë (AI ndaloi)', '#b54708'],
  no_answer: ['📵 Nuk u përgjigj (provohet sërish)', '#475467'],
  no_contact: ['📵 Nuk u përgjigj 2 herë', '#475467'],
};
const [label, color] = RESULT[s.status] || [s.status || 'Rezultat i panjohur', '#475467'];
const name = s.lead_name || lead.lead_name || 'Pa emër';
const phone = lead.phone || '';
const project = s.project_name || lead.project_name || '';

const rows = [
  ['Rezultati', `<b style="color:${color}">${esc(label)}</b>`],
  ['Klienti', esc(name)],
  ['Telefoni', `<a href="tel:${esc(phone)}">${esc(phone)}</a>`],
  project ? ['Projekti', esc(project)] : null,
  lead.lead_agent ? ['Agjenti në Pixxi', esc(lead.lead_agent)] : null,
  s.preferred_channel ? ['Kanali', s.preferred_channel === 'call' ? 'Telefonatë' : 'WhatsApp'] : null,
  s.callback_time ? ['Ora e kërkuar', esc(fmt(s.callback_time))] : null,
  s.next_call_at ? ['AI e thërret sërish', esc(fmt(s.next_call_at))] : null,
  r.do_not_call ? ['Kujdes', 'Kërkoi të mos thirret më'] : null,
  ['Ora e thirrjes', esc(fmt(new Date().toISOString()))],
  r.summary ? ['Përmbledhja', esc(r.summary)] : null,
  s.pixxi_lead_id ? ['Pixxi ID', esc(s.pixxi_lead_id)] : null,
].filter(Boolean);

const transcript = r.transcript
  ? `<h4 style="margin:16px 0 4px">Transkripti</h4><pre style="white-space:pre-wrap;font:13px/1.4 Arial,sans-serif;background:#f6f6f6;padding:10px;border-radius:6px">${esc(r.transcript)}</pre>`
  : '';

const html = `<div style="font:14px/1.5 Arial,sans-serif;color:#101828">
<h3 style="margin:0 0 10px">Thirrje e agjentit AI</h3>
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:3px 12px 3px 0;color:#667085;vertical-align:top">${k}</td><td style="padding:3px 0">${v}</td></tr>`).join('')}</table>
${transcript}
${r.conversation_id ? `<p style="color:#667085;font-size:12px">ElevenLabs: ${esc(r.conversation_id)}</p>` : ''}
</div>`;

return [{ json: { to: TO, subject: `${label} – ${name} (${phone})`, html } }];
