# Linku për të dëgjuar thirrjen (vendim 14.12.2026)

Te shënimi i Pixxi-t për çdo thirrje të përgjigjur (ose të mbyllur gjatë hyrjes) shtohet:

    Listen to the call: https://n8n.end-properties.com/webhook/call-audio?id=conv_...&exp=0&k=...

- Agjenti klikon dhe dëgjon vetëm atë thirrje. S'ka qasje në n8n, ElevenLabs apo thirrje të tjera.
- `k` është kod HMAC-SHA256 (32 shenja) i `id.exp` me tekstin sekret: linku s'mund të ndryshohet për thirrje tjetër.
- `exp=0`: linku s'skadon. Te "Përgatit Pixxi" `LINK_DAYS = 30` e bën të skadojë pas 30 ditësh.
- Asnjë skedar s'ruhet: zëri merret nga ElevenLabs (`GET /v1/convai/conversations/{id}/audio`) kur hapet linku.
- Kushdo me linkun e dëgjon; mos e dërgoni jashtë kompanisë.

## Pjesët
- Workflow i ri `workflows/END Call Agent - Call audio.json`:
  Linku i thirrjes (Webhook GET `call-audio`) → Kontrollo linkun (`code/call-audio-check.js`) → Linku i saktë?
  → Merr zërin nga ElevenLabs (kredenciali "Call Agent · ElevenLabs") → Luaj zërin (audio/mpeg);
  gabime: "Not allowed." (403), "This link has expired." (403), "Recording not available for this call." (404).
  Ekzekutimet e suksesshme nuk ruhen (audio nuk mbetet në n8n).
- Post-call → "Përgatit Pixxi" (`code/live-pergatit-pixxi.js`): `AUDIO_URL`, `SECRET`, `LINK_DAYS`, rreshti "Listen to the call".

`SECRET` duhet të jetë i njëjti tekst në të dyja nyjet dhe s'ruhet në GitHub. Nëse ndryshohet, linket e vjetra s'hapen më.
