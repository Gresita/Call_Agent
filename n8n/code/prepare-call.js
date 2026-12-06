// n8n Code node "Përgatit thirrjen" (Mode: Run Once for Each Item)
// Workflow: END Call Agent - Lead intake
// Para tij: "Shëno thirrjen" (Data table → Update, kthen rreshtin e përditësuar).
// Ndërton trupin e kërkesës për ElevenLabs.
// Numri vjen nga operatori me SIP trunk (Vala/IPKO): POST /v1/convai/sip-trunk/outbound-call

const AGENT_ID = 'agent_8201m7htqaqsfxht7r924r64vfjk';  // END Call Agent
const PHONE_NUMBER_ID = 'phnum_0801m8rb7tx7fy5awaxyt4acw7kg'; // Vala +383 38 600 139 (SIP trunk, 01.12.2026)
// Zëri për çdo thirrje, sipas gjuhës (kërkon override "Voice" në Security). Nuk varet nga zëri Primary.
// Shpejtësia e zërit (kërkon override "Voice speed" ON në Security). 1.0 = normale; 0.7–1.2 lejohet.
const VOICE_SPEED = 1.2;
const VOICE_ID = {
  sq: 'svt5wAKrg3xRZesB7JZ1', // Genta's vo 2
  en: 'mn4tsj79x1vhrCkpyjQy', // Dion's VO
};

const r = $json;
// Gjuha caktohet vetëm nga prefiksi i numrit dhe nuk ndryshon gjatë thirrjes:
// +383 (Kosovë) dhe +355 (Shqipëri) → shqip; çdo prefiks tjetër → anglisht.
// Kodet e vjetra +377 44/45 dhe +386 43/49 → +383 (serveri lejon vetëm +383, +355, +33, +49).
const phone = String(r.phone || '').replace(/[\s\-()]/g, '').replace(/^00/, '+')
  .replace(/^\+377(4[3-9])/, '+383$1').replace(/^\+386(4[3-9])/, '+383$1');
const lang0 = /^\+(383|355)|^\+3774[3-9]|^\+3864[3-9]/.test(phone) ? 'sq' : 'en';
const GENERIC_PROJECT = { en: 'our properties in Dubai', sq: 'pronat tona në Dubai' };
// Emra që NUK janë projekt (fushatë e përgjithshme, ose teksti i përgjithshëm i ruajtur më herët në tabelë).
const NOT_A_PROJECT = ['end properties', 'pronat tona në dubai', 'our properties in dubai'];
const hasProject = !!r.project_name && !NOT_A_PROJECT.includes(String(r.project_name).trim().toLowerCase());
const project = hasProject ? r.project_name : GENERIC_PROJECT[lang0];

// Fjalia e parë: lead i ri (plotësoi formularin tani) ose follow-up (lead i vjetër).
const followup = r.call_type === 'followup';
// Shqip (skenari i shefit, 02.12.2026): "për projektin Holm në Dubai"; pa projekt: "për pronat tona në Dubai".
const sqWhat = hasProject
  ? `projektin ${String(r.project_name).replace(/\s+project$/i, '').trim()} në Dubai`
  : 'pronat tona në Dubai';
const FIRST = followup
  ? {
      en: `Hello, this is the virtual assistant of E N D Properties about ${project}, which you asked us about. This call is recorded. Are you still interested?`,
      sq: `Përshëndetje, jam asistenti virtual i i -en -di Properties Dubai. Ju njoftoj që kjo thirrje regjistrohet. Ma herët na keni kontaktu për ${sqWhat}. A jeni ende të interesum me marrë ma shumë informata? Ju lutem, përgjigjuni me po ose jo.`,
    }
  : {
      en: `Hello, this is the virtual assistant of E N D Properties about ${project}. This call is recorded. Did you fill in our form?`,
      sq: `Përshëndetje, jam asistenti virtual i i -en -di Properties Dubai. Ju njoftoj që kjo thirrje regjistrohet. Sapo na ka ardhë kërkesa juaj për ${sqWhat}. A jeni të interesum me marrë ma shumë informata? Ju lutem, përgjigjuni me po ose jo.`,
    };
const lang = lang0;

// Ora aktuale te klienti, që agjenti ta kuptojë "pas një ore", "nesër", "të hënën".
const TZ_BY_PREFIX = [[/^\+383|^\+3774[3-9]|^\+3864[3-9]/, 'Europe/Belgrade'], [/^\+355/, 'Europe/Tirane'], [/^\+33/, 'Europe/Paris'], [/^\+49/, 'Europe/Berlin']];
const tz = (TZ_BY_PREFIX.find(([re]) => re.test(phone)) || [null, 'Europe/Belgrade'])[1];
// Orari kur lejohen thirrjet (i njëjtë me "Planifiko thirrjet"), që agjenti të propozojë orë brenda tij.
const CALL_HOURS = {
  'Europe/Belgrade': 'Every day (Monday to Sunday), 09:00-20:30',
  'Europe/Tirane': 'Every day (Monday to Sunday), 09:00-20:30',
  'Europe/Paris': 'Monday to Friday, 10:00-13:00 and 14:00-20:00',
  'Europe/Berlin': 'Monday to Friday, 09:00-19:00',
}[tz];
const fmt = (o) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, hour12: false, ...o }).format(new Date());
const localTime = `${fmt({ weekday: 'long' })} ${fmt({ year: 'numeric', month: '2-digit', day: '2-digit' })} ${fmt({ hour: '2-digit', minute: '2-digit' })}`; // p.sh. "Tuesday 2026-12-01 10:44"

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
