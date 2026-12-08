# WhatsApp pas "No Contact After 3 Tries" (08.12.2026)

Vendim i shefit: pas 3 thirrjeve pa përgjigje lead-i kalon në **No Contact After 3 Tries** (12182) dhe merr një mesazh WhatsApp.

## Numri dhe qasja

- Dërgohet nga **+383 46 880 890** (Phone number ID `1356365294235314`), brenda messaging account
  "E N D Automation" (`1738863257186912`), WhatsApp account "E N D Properties" (`1152447930800465`).
- Numrin e përdor edhe automatizimi i kolegut. Ne **vetëm dërgojmë**: nuk prekim webhook-un, cilësimet,
  template-at e tyre apo system user-at e tyre.
- System user-i ynë: `end-call-agent-bot` (Employee), me qasje vetëm *Messages* te "E N D Properties"
  dhe te app-i "END Call Agent Messages". Token-i (pa skadim) është vetëm te n8n:
  credential **END Call Agent - WhatsApp** (Header Auth, domain i lejuar `graph.facebook.com`).
- Template: `end_no_contact_sq`, Marketing, Albanian, pa footer dhe pa butona:
  "Përshëndetje! Ju kontaktojmë nga E N D Properties në lidhje me interesin që keni shprehur për pronat
  tona në Dubai. A dëshironi të merrni më shumë informacion? Na shkruani këtu dhe një agjent do t'ju kontaktojë. Faleminderit!"
- Përgjigjet e klientëve shkojnë në inbox-in e +383 46 880 890 (te kolegu), jo te ne.

## Workflow: END Call Agent - WhatsApp No Contact

Workflow i veçantë: nuk ndryshon Post-call result, Lead intake apo AI Stage.

Çdo 15 min → cilësia e numrit → tabela → lead-et nga Pixxi → **Zgjedh kush merr WhatsApp** →
shëno `whatsapp_sent_at` → dërgo template → ruaj `whatsapp_status` → shënim në Pixxi (jo në test).

Rregullat (kodi: `code/wa-zgjedh.js`, `code/wa-rezultati.js`):
- vetëm `status = no_contact`, pa `whatsapp_sent_at`, pa `do_not_call`;
- faza lexohet tani nga Pixxi: vetëm nëse lead-i është ende në 12182 (agjenti s'e ka zhvendosur);
- vetëm +383 / +355; një mesazh për lead, kurrë dy herë;
- maksimum 20 në ditë, 1 për xhiro, 10:00-19:00 ora e Kosovës;
- asgjë nuk dërgohet nëse cilësia e numrit nuk është GREEN.

**TEST_MODE = true**: zgjedh lead-in e vërtetë, por mesazhi shkon te numri i testit; `whatsapp_sent_at`
mbetet bosh dhe Pixxi nuk shënohet. Në test ekzekutohet me dorë, pa Publish.
