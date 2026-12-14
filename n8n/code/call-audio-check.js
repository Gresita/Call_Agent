// n8n Code node "Kontrollo linkun" (Mode: Run Once for All Items)
// Workflow: END Call Agent - Call audio (vendim 14.12.2026)
// Linku te Pixxi: https://n8n.end-properties.com/webhook/call-audio?id=conv_...&exp=0&k=...
// Lejon vetëm linket e krijuara nga "Përgatit Pixxi" me të njëjtin SECRET; kodi k lidhet me atë thirrje.
// Agjenti dëgjon vetëm këtë thirrje: s'ka qasje në n8n, ElevenLabs apo thirrje të tjera.

// I NJËJTI tekst sekret si te "Përgatit Pixxi" (Post-call). Mos e shkruaj në chat apo email.
const SECRET = 'NDRYSHOJE-ME-TEKST-SEKRET';

// --- HMAC-SHA256 pa module shtesë (njësoj si te "Përgatit Pixxi") ---
const sha256 = (bytes) => {
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const l = bytes.length, m = bytes.concat([0x80]);
  while (m.length % 64 !== 56) m.push(0);
  const bits = l * 8;
  for (let i = 7; i >= 0; i--) m.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 0xff);
  const w = new Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o+4*i] << 24) | (m[o+4*i+1] << 16) | (m[o+4*i+2] << 8) | m[o+4*i+3];
    for (let i = 16; i < 64; i++) {
      const s0 = r(w[i-15], 7) ^ r(w[i-15], 18) ^ (w[i-15] >>> 3), s1 = r(w[i-2], 17) ^ r(w[i-2], 19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0));
  }
  return H.flatMap((v) => [v >>> 24, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
};
const utf8 = (s) => Array.from(unescape(encodeURIComponent(s)), (c) => c.charCodeAt(0));
const hmac = (key, msg) => {
  let k = utf8(key);
  if (k.length > 64) k = sha256(k);
  while (k.length < 64) k.push(0);
  const inner = sha256(k.map((x) => x ^ 0x36).concat(utf8(msg)));
  return sha256(k.map((x) => x ^ 0x5c).concat(inner)).map((x) => x.toString(16).padStart(2, '0')).join('');
};
const sign = (id, exp) => hmac(SECRET, `${id}.${exp}`).slice(0, 32);

const q = ($input.first().json || {}).query || {};
const id = String(q.id || '');
const exp = String(q.exp || '0');
const k = String(q.k || '');

let reason = null;
if (SECRET.startsWith('NDRYSHOJE')) reason = 'not configured';
else if (!/^conv_[A-Za-z0-9]{10,60}$/.test(id) || !/^\d{1,13}$/.test(exp)) reason = 'not allowed';
else if (k !== sign(id, exp)) reason = 'not allowed';
else if (exp !== '0' && Date.now() > Number(exp) * 1000) reason = 'link expired';

return [{ json: { ok: !reason, reason: reason || '', conversation_id: reason ? '' : id } }];
