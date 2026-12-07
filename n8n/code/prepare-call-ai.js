// n8n Code node "Përgatit thirrjen AI" (Mode: Run Once for Each Item)
// Workflow: END Call Agent - AI Stage. Njësoj si "Përgatit thirrjen" te Lead intake.
const AGENT_ID = 'agent_8201m7htqaqsfxht7r924r64vfjk';  // END Call Agent
const PHONE_NUMBER_ID = 'phnum_0801m8rb7tx7fy5awaxyt4acw7kg'; // Vala +383 38 600 139
const VOICE_SPEED = 1.2;
const VOICE_ID = {
  sq: 'svt5wAKrg3xRZesB7JZ1', // Genta's vo 2
  en: 'mn4tsj79x1vhrCkpyjQy',
  // Dion's VO
};

const r = $json;
// Kodet e vjetra +377 44/45 dhe +386 43/49 → +383 (serveri lejon vetëm +383, +355, +33, +49).
const phone = String(r.phone || '').replace(/[\s\-()]/g, '').replace(/^00/, '+')
  .replace(/^\+377(4[3-9])/, '+383$1').replace(/^\+386(4[3-9])/, '+383$1');
// +383 (Kosovë) dhe +355 (Shqipëri) → shqip; të tjerët → anglisht.
const lang = /^\+(383|355)|^\+3774[3-9]|^\+3864[3-9]/.test(phone) ? 'sq' : 'en';
const GENERIC_PROJECT = { en: 'our properties in Dubai', sq: 'pronat tona në Dubai' };
// Emra që NUK janë projekt (fushatë e përgjithshme, ose teksti i përgjithshëm i ruajtur më herët në tabelë).
const NOT_A_PROJECT = ['end properties', 'pronat tona në dubai', 'our properties in dubai'];
// Linja 2 (faza "AI Calling Agent"): pa emër projekti, as në hyrje as në bisedë (vendim 07.12.2026).
const aiStage = r.call_type === 'ai_stage';
const hasProject = !aiStage && !!r.project_name && !NOT_A_PROJECT.includes(String(r.project_name).trim().toLowerCase());
const project = hasProject ? r.project_name : GENERIC_PROJECT[lang];

// Faza "AI Calling Agent" (linja 2): lead-e të vjetra → mesazhi "Ma herët na keni kontaktu…".
const followup = r.call_type === 'followup' || r.call_type === 'ai_stage';
// Shqip (skenari i shefit): "për projektin Holm në Dubai"; pa projekt: "për pronat tona në Dubai".
const sqWhat = hasProject
  ? `projektin ${String(r.project_name).replace(/\s+project$/i, '').trim()} në Dubai`
  : 'pronat tona në Dubai';
const FIRST = aiStage
  ? {
      en: `Hello, this is the virtual assistant of E N D Properties Dubai. This call is recorded. We are contacting you regarding the interest you expressed in our properties in Dubai. Would you like to receive more information?`,
      sq: `Përshëndetje, jam asistenti virtual i i -en -di Properties Dubai. Ju njoftoj që kjo thirrje regjistrohet. Ju kontaktojmë në lidhje me interesin që keni shprehur për pronat tona në Dubai. A dëshironi të merrni më shumë informacion? Ju lutem, përgjigjuni me po ose jo.`,
    }
  : followup
  ? {
      en: `Hello, this is the virtual assistant of E N D Properties Dubai about ${project}, which you asked us about. This call is recorded. Are you still interested?`,
      sq: `Përshëndetje, jam asistenti virtual i i -en -di Properties Dubai. Ju njoftoj që kjo thirrje regjistrohet. Ma herët na keni kontaktu për ${sqWhat}. A jeni ende të interesum me marrë ma shumë informata? Ju lutem, përgjigjuni me po ose jo.`,
    }
  : {
      en: `Hello, this is the virtual assistant of E N D Properties Dubai about ${project}. This call is recorded. Did you fill in our form?`,
      sq: `Përshëndetje, jam asistenti virtual i i -en -di Properties Dubai. Ju njoftoj që kjo thirrje regjistrohet. Sapo na ka ardhë kërkesa juaj për ${sqWhat}. A jeni të interesum me marrë ma shumë informata? Ju lutem, përgjigjuni me po ose jo.`,
    };

// Ora lokale dhe orari i thirrjeve sipas vendit të klientit.
const TZ_BY_PREFIX = [[/^\+383|^\+3774[3-9]|^\+3864[3-9]/, 'Europe/Belgrade'], [/^\+355/, 'Europe/Tirane'], [/^\+33/, 'Europe/Paris'], [/^\+49/, 'Europe/Berlin']];
const tz = (TZ_BY_PREFIX.find(([re]) => re.test(phone)) || [null, 'Europe/Belgrade'])[1];
// Kosovë / Shqipëri: çdo ditë, edhe e diela (vendim 06.12.2026).
const CALL_HOURS = {
  'Europe/Belgrade': 'Every day (Monday to Sunday), 09:00-20:30',
  'Europe/Tirane': 'Every day (Monday to Sunday), 09:00-20:30',
  'Europe/Paris': 'Monday to Friday, 10:00-13:00 and 14:00-20:00',
  'Europe/Berlin': 'Monday to Friday, 09:00-19:00',
}[tz];
const fmt = (o) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, hour12: false, ...o }).format(new Date());
const localTime = `${fmt({ weekday: 'long' })} ${fmt({ year: 'numeric', month: '2-digit', day: '2-digit' })} ${fmt({ hour: '2-digit', minute: '2-digit' })}`;

return {
  json: {
    callBody: {
      agent_id: AGENT_ID,
      agent_phone_number_id: PHONE_NUMBER_ID,
      to_number: phone,
      conversation_initiation_client_data: {
        dynamic_variables: {
          project_name: project,
          project_phrase: sqWhat,
          language: lang,
          local_time: localTime,
          call_hours: CALL_HOURS,
          lead_name: r.lead_name || '',
          pixxi_lead_id: String(r.pixxi_lead_id),
          call_type: followup ? 'followup' : 'new',
          // Shihen te ElevenLabs → Client data (vendim 07.12.2026): nga erdhi thirrja, cila provë, historia e statusit.
          call_source: r.call_type === 'ai_stage' ? 'Gresa- AI Calling Agent (linja 2)' : followup ? 'Follow-up i vjetër (linja 1)' : 'Lead i ri nga Meta (linja 1)',
          attempt: `${Number(r.attempts) || 1}/3`,
          status_before_call: r.status_history ? r.status_history.split(' → ').pop() : 'pending', // statusi para kësaj thirrjeje
          status_history: r.status_history || 'pending', // rruga deri para kësaj thirrjeje; rezultati i saj del te Analysis → outcome
        },
        conversation_config_override: {
          agent: { first_message: FIRST[lang] },
          tts: { voice_id: VOICE_ID[lang], speed: VOICE_SPEED },
        },
      },
    },
    row_id: r.id,
  },
};