// Damit das Taktikboard auch ohne Internet startet, zum Beispiel am Platz.
// Die Seite selbst kommt zuerst aus dem Netz und nur ohne Verbindung aus dem Speicher. So hat jeder nach einem Update sofort die neue Fassung.
// 3D-Modul und Schriften ändern sich nie: Sie kommen nach dem ersten Mal gleich aus dem Speicher.
const LAGER = 'taktikboard-1', FREMD = /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
const fremd = u => u.origin !== self.location.origin && (FREMD.test(u.hostname) || self.location.hostname === 'localhost');   // localhost: nur für die Prüfungen

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== LAGER) await caches.delete(k); await self.clients.claim(); })()));

async function merken(r, a){ try { await (await caches.open(LAGER)).put(r, a.clone()); } catch (e){} return a; }
async function netzZuerst(r){
  const uhr = new AbortController(), t = setTimeout(() => uhr.abort(), 6000), lager = await caches.open(LAGER);
  try { const a = await fetch(r, { signal: uhr.signal }); clearTimeout(t); return a.ok ? merken(r, a) : a; }
  catch (e){ clearTimeout(t); return (await lager.match(r, { ignoreSearch: r.mode === 'navigate' })) || (r.mode === 'navigate' && await lager.match('/')) || Response.error(); }
}
async function lagerZuerst(r){ const da = await (await caches.open(LAGER)).match(r); if (da) return da; const a = await fetch(r); return a.ok || a.type === 'opaque' ? merken(r, a) : a; }

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !/^https?:$/.test(u.protocol)) return;
  if (u.origin === self.location.origin){ if (/^\/(api|\.netlify)\//.test(u.pathname)) return; e.respondWith(netzZuerst(r)); }   // Sicherung und gemeinsames Lernen nie aus dem Speicher
  else if (fremd(u)) e.respondWith(lagerZuerst(r));
});
// Beim allerersten Besuch lief das Laden noch an dieser Datei vorbei. Die Seite schickt deshalb einmal die Liste nach.
self.addEventListener('message', e => {
  if (!e.data || !Array.isArray(e.data.merken)) return;
  e.waitUntil((async () => { const lager = await caches.open(LAGER);
    for (const x of e.data.merken.slice(0, 60)) try { const u = new URL(x); if ((u.origin !== self.location.origin && !fremd(u)) || await lager.match(x)) continue; const a = await fetch(x, { mode: 'cors' }); if (a.ok) await lager.put(x, a); } catch (f){}
  })());
});
