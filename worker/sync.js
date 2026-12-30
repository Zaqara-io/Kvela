// v24: общий аккаунт для телефона и компьютера.
// Сервер хранит только зашифрованные куски: ключ есть лишь на устройствах, сюда он никогда не приходит.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
const SLOT = /^[a-z0-9]{1,16}$/, FILE = /^[\w-]{1,40}$/, B64 = /^[A-Za-z0-9+/]+=*$/;
const MAX = 1900000, FILES = 3000, TOTAL = 400e6;
const good = d => typeof d === 'string' && d.length > 20 && d.length <= MAX && B64.test(d);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

export async function syncRoute(req, env, url, json, okOrigin) {
  if (!okOrigin) return json({ ok: false, e: 'origin' }, 403);
  if (req.method !== 'POST') return json({ ok: false, e: 'method' }, 405);
  if (Number(req.headers.get('Content-Length') || 0) > 24e6) return json({ ok: false, e: 'big' }, 413);
  let b; try { b = JSON.parse(await req.text()); } catch (e) { return json({ ok: false, e: 'bad' }, 400); }
  const pair = url.pathname === '/sync/pair', id = String(b && b.id || '');
  if (!(pair || url.pathname === '/sync/') || !/^[a-f0-9]{40}$/.test(id)) return json({ ok: false, e: 'bad' }, 400);
  const stub = env.ROOMS.get(env.ROOMS.idFromName((pair ? 'spair:' : 'sync:') + id));
  const r = await stub.fetch('https://sync/syn/' + (pair ? 'pair' : 'data'), { method: 'POST', body: JSON.stringify(b) });
  return json(await r.json(), r.status);
}

export async function syncHandle(st, path, req) {
  const b = await req.json();
  return path === '/syn/pair' ? pairBox(st, b) : data(st, b);
}

// почтовый ящик на время входа: живёт 10 минут, записка читается один раз
async function pairBox(st, b) {
  const box = b.box === 'b' ? 'pb' : 'pa';
  if (b.d != null) {
    if (!good(b.d) || b.d.length > 4000) return J({ ok: false, e: 'bad' }, 400);
    if (await st.get(box)) return J({ ok: false, e: 'used' });
    await st.put(box, b.d); await st.setAlarm(Date.now() + 600e3); // чужой будильник стирает всё
    return J({ ok: true });
  }
  const d = await st.get(box); if (d) await st.delete(box);
  return J({ ok: true, d: d || null });
}

async function data(st, b) {
  let m = await st.get('m');
  if (!m) { if (!b.make) return J({ ok: false, e: 'nf' }); m = { v: {}, f: {}, n: 0, at: Date.now() }; await st.put('m', m); }
  if (b.wipe) { await st.deleteAll(); return J({ ok: true }); }
  const have = obj(b.have), put = obj(b.put), res = { ok: true, done: {}, s: {} }; let ch = false;
  for (const k of Object.keys(put).slice(0, 40)) { // записываем, только если устройство видело последнюю версию
    const p = obj(put[k]); if (!SLOT.test(k) || !good(p.d)) { res.big = k; continue; }
    if ((m.v[k] || 0) !== p.v) continue;
    await st.put('s:' + k, p.d); m.v[k] = p.v + 1; res.done[k] = m.v[k]; ch = true;
  }
  let sum = 0;
  if (b.have) for (const k of Object.keys(m.v)) {
    if (res.done[k] || (Number(have[k]) || 0) === m.v[k]) continue;
    const d = await st.get('s:' + k); if (!d) continue;
    if (sum && sum + d.length > 20e6) { res.more = 1; break; } sum += d.length; res.s[k] = { v: m.v[k], d };
  }
  if (b.pf && FILE.test(b.pf.k) && good(b.pf.d)) {
    if (m.f[b.pf.k]) res.pf = 1;
    else if (Object.keys(m.f).length >= FILES || m.n + b.pf.d.length > TOTAL) res.pf = 'full';
    else { await st.put('f:' + b.pf.k, b.pf.d); m.f[b.pf.k] = b.pf.d.length; m.n += b.pf.d.length; res.pf = 1; ch = true; }
  }
  if (b.gf && FILE.test(b.gf)) res.gf = (await st.get('f:' + b.gf)) || null;
  if (Array.isArray(b.df)) for (const k of b.df.slice(0, 100)) if (FILE.test(k) && m.f[k]) { await st.delete('f:' + k); m.n -= m.f[k]; delete m.f[k]; ch = true; }
  if (ch) await st.put('m', m);
  return J(res);
}
