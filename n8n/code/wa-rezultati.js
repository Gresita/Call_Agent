// n8n Code node "Lexo rezultatin WA" (Mode: Run Once for Each Item)
// Workflow: END Call Agent - WhatsApp No Contact
// Para tij: "Dërgo WhatsApp" (HTTP, Options → Response → Never Error = ON).
// Kthen statusin për tabelën dhe shënimin për Pixxi.

const pick = $('Zgjedh kush merr WhatsApp').item.json;
// Në TEST_MODE: tabela merr vetëm 'test_sent' (whatsapp_sent_at mbetet bosh) dhe Pixxi nuk shënohet.
const res = $json || {};
const msgId = ((res.messages || [])[0] || {}).id || null;
const err = res.error ? (res.error.error_user_msg || res.error.message || 'error') : null;
const ok = Boolean(msgId) && !err;

const message = ok
  ? `WhatsApp sent from +383 46 880 890 (template ${pick.sendBody.template.name}) after 3 unanswered AI calls. Replies go to the +383 46 880 890 WhatsApp inbox.`
  : `WhatsApp NOT sent (${err || 'no message id'}). The lead stays in No Contact After 3 Tries.`;

return {
  json: {
    row_id: pick.row_id,
    test: pick.test,
    whatsapp_status: pick.test ? (ok ? 'test_sent' : `test_failed: ${String(err || '').slice(0, 200)}`) : ok ? 'sent' : `failed: ${String(err || 'no message id').slice(0, 200)}`,
    whatsapp_message_id: msgId,
    logBody: { leadId: pick.pixxi_lead_id, message },
  },
};
