// Sicherung der Szenen für alle, die das Taktikboard auf der Webseite nutzen.
//
// Warum: Safari löscht alles, was eine Webseite im Browser ablegt, nach 7 Tagen ohne Nutzung. Ein Cookie, den der Server setzt, bleibt dagegen.
// Beim ersten Sichern bekommt der Browser deshalb einen Cookie mit einer zufälligen Kennung und einem Schlüssel (400 Tage, bei jedem Besuch erneuert).
// Hier liegt nur der verschlüsselte Stand, abgelegt unter dem Hash der Kennung. Der Schlüssel wird nie gespeichert.
// Ohne den Cookie kann niemand die Daten lesen, auch nicht der Betreiber der Webseite.
//
// GET                 ganzer Stand
// GET  ?art=kurz      nur Zeit und Anzahl, erneuert den Cookie
// GET  ?art=staende   Liste der früheren Stände
// GET  ?art=stand&t=  ein früherer Stand
// PUT  ?v=&n=         Stand sichern (v = Fassung, auf der er aufbaut; neu=1: unter neuer Kennung; archiv=1: den bisherigen als früheren Stand aufheben)
// DELETE              alles löschen
import { getStore } from '@netlify/blobs';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';

const COOKIE = 'tb_sicherung', TAGE = 400, TAG = 864e5;
const HOECHSTENS = 4_400_000;      // mehr nimmt Netlify in einer Anfrage nicht an
const STAENDE = 12, ABSTAND = 20 * 36e5;   // so viele frühere Stände, höchstens einer pro Tag

// Frankfurt. Kennt das installierte Paket diese Region nicht, gilt der Standard von Netlify (siehe unten).
const speicher = region => getStore({ name: 'taktikboard-sicherung', consistency: 'strong', ...(region ? { region } : {}) });
const b64 = b => Buffer.from(b).toString('base64url');
const ablage = id => createHash('sha256').update('taktikboard|' + id).digest('hex').slice(0, 48);

function ausweisLesen(req){
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([\\w-]{22})\\.([\\w-]{43})(?:;|$)'));
  return m ? { id: m[1], key: m[2], h: ablage(m[1]) } : null;
}
function ausweisNeu(){ const id = b64(randomBytes(16)); return { id, key: b64(randomBytes(32)), h: ablage(id) }; }
const cookie = (a, tage = TAGE) => `${COOKIE}=${a ? a.id + '.' + a.key : ''}; Path=/; Max-Age=${tage * 86400}; Secure; SameSite=Lax`;

function verschluesseln(a, daten){
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', Buffer.from(a.key, 'base64url'), iv); c.setAAD(Buffer.from(a.h));
  const t = Buffer.concat([c.update(daten), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), t]);
}
function entschluesseln(a, roh){
  const b = Buffer.from(roh), d = createDecipheriv('aes-256-gcm', Buffer.from(a.key, 'base64url'), b.subarray(0, 12)); d.setAAD(Buffer.from(a.h)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

function antwort(d, { status = 200, a, tage, kopf = {} } = {}){
  const roh = d instanceof Uint8Array, h = new Headers({ 'content-type': roh ? 'application/octet-stream' : 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-taktikboard': '1', ...kopf });
  if (a !== undefined) h.append('set-cookie', cookie(a, tage));
  return new Response(roh ? d : JSON.stringify(d), { status, headers: h });
}

async function stand(st, a, schluessel, gepackt){
  const e = await st.getWithMetadata(schluessel, { type: 'arrayBuffer' });
  if (!e || !e.data) return antwort({ leer: true }, { a });
  let gz; try { gz = entschluesseln(a, e.data); } catch { return antwort({ leer: true }, { a }); }   // fremder Schlüssel: für diesen Browser ist hier nichts
  const m = e.metadata || {}, kopf = { 'x-fassung': String(m.v || ''), 'x-zeit': String(m.zeit || 0), 'x-anzahl': String(m.n || 0) };
  if (gepackt) return antwort(new Uint8Array(gz), { a, kopf: { ...kopf, 'x-gepackt': '1' } });
  return new Response(gunzipSync(gz, { maxOutputLength: 40e6 }), { headers: (() => { const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-taktikboard': '1', ...kopf }); h.append('set-cookie', cookie(a)); return h; })() });
}
const zeitAus = k => Number(k.split('/').pop()) || 0;
async function staende(st, a){ const { blobs } = await st.list({ prefix: `t/${a.h}/` }); return blobs.map(b => b.key).sort((x, y) => zeitAus(y) - zeitAus(x)); }

async function holen(st, q, a){
  const art = q.get('art');
  if (!a) return antwort({ leer: true });
  if (art === 'kurz'){ const m = await st.getMetadata(`s/${a.h}`); return antwort(m && m.metadata ? { v: m.metadata.v, zeit: m.metadata.zeit, n: m.metadata.n } : { leer: true }, { a }); }
  if (art === 'staende'){ const l = []; for (const k of await staende(st, a)){ const m = await st.getMetadata(k); l.push({ t: zeitAus(k), n: m && m.metadata ? m.metadata.n : 0 }); } return antwort({ liste: l }, { a }); }
  if (art === 'stand') return stand(st, a, `t/${a.h}/${Number(q.get('t')) || 0}`, q.get('gz') === '1');
  return stand(st, a, `s/${a.h}`, q.get('gz') === '1');
}

async function sichern(st, daten, q, alt){
  if (!daten.length) return antwort({ fehler: 'leer' }, { status: 400 });
  if (daten.length > HOECHSTENS) return antwort({ fehler: 'zu groß' }, { status: 413 });
  const nun = Date.now(), n = Math.max(0, Math.min(9999, Number(q.get('n')) || 0)), v = b64(randomBytes(6));
  let a = q.get('neu') === '1' ? null : alt, vorher = a ? await st.getMetadata(`s/${a.h}`) : null;
  if (!a) a = ausweisNeu();
  let archiv = nun;
  if (vorher && vorher.metadata){
    const m = vorher.metadata;
    if (m.v !== q.get('v')) return antwort({ fehler: 'andere Fassung', v: m.v }, { status: 409, a });   // jemand anders hat hier zuletzt gesichert: erst holen, dann sichern
    archiv = Number(m.archiv) || 0;
    if (m.n > 0 && (q.get('archiv') === '1' || nun - archiv > ABSTAND)){
      const e = await st.get(`s/${a.h}`, { type: 'arrayBuffer' });
      if (e){ await st.set(`t/${a.h}/${m.zeit}`, e, { metadata: { v: m.v, zeit: m.zeit, n: m.n } }); archiv = nun; }
      for (const k of (await staende(st, a)).slice(STAENDE)) await st.delete(k);
      await aufraeumen(st, nun);
    }
  }
  const gz = q.get('gz') === '1' ? daten : gzipSync(daten), k = verschluesseln(a, gz);
  await st.set(`s/${a.h}`, k.buffer.slice(k.byteOffset, k.byteOffset + k.byteLength), { metadata: { v, zeit: nun, n, archiv } });
  return antwort({ v, zeit: nun, n }, { a });
}

// Stände, deren Cookie längst abgelaufen ist, kann niemand mehr lesen. Bei jedem Archivieren werden ein paar davon weggeräumt.
async function aufraeumen(st, nun){
  try {
    const { blobs } = await st.list({ prefix: 's/' });
    for (let i = 0; i < Math.min(4, blobs.length); i++){
      const k = blobs[Math.floor(Math.random() * blobs.length)].key, m = await st.getMetadata(k);
      if (!m || !m.metadata || nun - m.metadata.zeit < (TAGE + 60) * TAG) continue;
      for (const t of (await st.list({ prefix: `t/${k.slice(2)}/` })).blobs) await st.delete(t.key);
      await st.delete(k);
    }
  } catch (e){ console.warn('Aufräumen', e); }
}

async function loeschen(st, a){
  if (a){ for (const k of await staende(st, a)) await st.delete(k); await st.delete(`s/${a.h}`); }
  return antwort({ weg: true }, { a: null, tage: 0 });
}

async function bearbeiten(st, art, q, a, daten){
  if (art === 'GET') return holen(st, q, a);
  if (art === 'PUT') return sichern(st, daten, q, a);
  if (art === 'DELETE') return loeschen(st, a);
  return antwort({ fehler: 'Unbekannte Anfrage' }, { status: 405 });
}
export default async req => {
  if (req.headers.get('x-taktikboard') !== '1') return antwort({ fehler: 'Hier liegt nur die Sicherung des Taktikboards.' }, { status: 403 });
  try {
    const q = new URL(req.url).searchParams, a = ausweisLesen(req), daten = req.method === 'PUT' ? Buffer.from(await req.arrayBuffer()) : null;
    try { return await bearbeiten(speicher('eu-central-1'), req.method, q, a, daten); }
    catch (e){ if (!/region/i.test(`${e && e.name} ${e && e.message}`)) throw e; return await bearbeiten(speicher(), req.method, q, a, daten); }
  } catch (e){ console.error('Sicherung', e); return antwort({ fehler: 'Der Speicher antwortet nicht.' }, { status: 503 }); }
};
