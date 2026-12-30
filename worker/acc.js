// v26: вход по имени и паролю и отзывы.
// Пароль сюда не приходит: устройство само считает из него два ключа. Один подтверждает вход (храним только его отпечаток), вторым закрыт ключ от данных, и его мы не видим.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
const HEX = /^[a-f0-9]{64}$/, B64 = /^[A-Za-z0-9+/]+=*$/;
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// владелец читает отзывы: им станет аккаунт, который один раз отправит секретное слово. Здесь лишь его отпечаток
const OWNER = 'dc5de641cac8856fde78e40ff11a161d67a264f06ed9af89d87638b4f93293b8';

export async function accRoute(req, env, url, json, okOrigin) {
  if (!okOrigin) return json({ ok: false, e: 'origin' }, 403);
  if (req.method !== 'POST') return json({ ok: false, e: 'method' }, 405);
  if (Number(req.headers.get('Content-Length') || 0) > 2e4) return json({ ok: false, e: 'big' }, 413);
  let b; try { b = JSON.parse(await req.text()); } catch (e) { return json({ ok: false, e: 'bad' }, 400); }
  if (!b || typeof b !== 'object') return json({ ok: false, e: 'bad' }, 400);
  const fb = url.pathname === '/acc/fb'; if (!fb && url.pathname !== '/acc/') return json({ ok: false, e: 'path' }, 404);
  if (!fb && !HEX.test(String(b.id || ''))) return json({ ok: false, e: 'bad' }, 400);
  const ip = await sha('ip:' + (req.headers.get('CF-Connecting-IP') || ''));
  const get = n => env.ROOMS.get(env.ROOMS.idFromName(n));
  if (!fb && b.op === 'new') { // не больше 30 новых аккаунтов в час с одного адреса
    const g = await get('accip:' + ip).fetch('https://acc/ac/gate', { method: 'POST', body: '{}' }); if (!(await g.json()).ok) return json({ ok: false, e: 'slow' });
  }
  const r = await get(fb ? '__fb__' : 'acc:' + b.id).fetch('https://acc/ac/' + (fb ? 'fb' : 'one'), { method: 'POST', body: JSON.stringify({ ...b, ip }) });
  return json(await r.json(), r.status);
}

export async function accHandle(st, path, req) {
  const b = await req.json();
  return path === '/ac/fb' ? feedback(st, b) : path === '/ac/gate' ? gate(st) : account(st, b);
}

async function gate(st) {
  const now = Date.now(), l = ((await st.get('g')) || []).filter(t => now - t < 36e5); if (l.length >= 30) return J({ ok: false });
  l.push(now); await st.put('g', l); await st.setAlarm(now + 36e5 + 1000); return J({ ok: true }); // чужой будильник стирает всё
}

/* id: отпечаток имени; v: доказательство пароля; box: ключ от данных, закрытый паролем; p: доказательство «я уже вошёл» (считается из самого ключа от данных) */
async function account(st, b) {
  const a = await st.get('a'), now = Date.now();
  if (b.op === 'free') return J({ ok: true, free: !a });
  if (b.op === 'new' || b.op === 'set') {
    if (!HEX.test(b.v || '') || !HEX.test(b.p || '') || typeof b.box !== 'string' || b.box.length > 400 || !B64.test(b.box)) return J({ ok: false, e: 'bad' }, 400);
    const p = await sha(b.p); if (b.op === 'new' ? !!a && !same(a.p, p) : !a || !same(a.p, p)) return J({ ok: false, e: a ? 'taken' : 'nf' });
    await st.put('a', { v: await sha(b.v), p, box: b.box, at: a ? a.at : now }); await st.delete('f'); return J({ ok: true });
  }
  if (b.op === 'del') { if (!a) return J({ ok: true }); if (!HEX.test(b.p || '') || !same(a.p, await sha(b.p))) return J({ ok: false, e: 'no' }); await st.deleteAll(); return J({ ok: true }); }
  if (b.op !== 'in') return J({ ok: false, e: 'bad' }, 400);
  if (!a) return J({ ok: false, e: 'nf' });
  // подбор пароля: 6 ошибок подряд, потом пауза, и каждый раз она вдвое длиннее (до часа)
  const f = (await st.get('f')) || { n: 0, t: 0 }; if (f.t > now) return J({ ok: false, e: 'wait', s: Math.ceil((f.t - now) / 1000) });
  if (!HEX.test(b.v || '') || !same(a.v, await sha(b.v))) {
    f.n++; if (f.n >= 6) f.t = now + Math.min(36e5, 3e4 * 2 ** (f.n - 6)); await st.put('f', f); return J(f.t > now ? { ok: false, e: 'wait', s: Math.ceil((f.t - now) / 1000) } : { ok: false, e: 'no' });
  }
  if (f.n) await st.delete('f'); return J({ ok: true, box: a.box });
}

async function feedback(st, b) {
  const now = Date.now(), own = async () => HEX.test(b.k || '') && same(await st.get('owner'), await sha(b.k));
  if (b.op === 'add') {
    const x = String(b.x || '').trim().slice(0, 1500), n = String(b.n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (same(await sha(x), OWNER)) { if (!HEX.test(b.k || '')) return J({ ok: false, e: 'acc' }); await st.put('owner', await sha(b.k)); return J({ ok: true, owner: 1 }); } // сменил аккаунт: слово можно отправить снова, само оно не сохраняется
    if (x.length < 2) return J({ ok: false, e: 'bad' });
    const l = ((await st.get('i:' + b.ip)) || []).filter(t => now - t < 864e5); if (l.length >= 20 || l.filter(t => now - t < 36e5).length >= 6) return J({ ok: false, e: 'slow' });
    l.push(now); await st.put('i:' + b.ip, l);
    const m = [...(await st.list({ prefix: 'm:' })).keys()]; if (m.length >= 1000) await st.delete(m[0]); // самый старый уступает место
    const id = String(now).padStart(14, '0') + crypto.randomUUID().slice(0, 6); await st.put('m:' + id, { n, x, t: now }); return J({ ok: true });
  }
  if (!(await own())) return J({ ok: false, e: 'no' }, 403);
  if (b.op === 'del') { if (/^\d{14}[a-f0-9]{6}$/.test(b.i || '')) await st.delete('m:' + b.i); return J({ ok: true }); }
  if (b.op === 'list') return J({ ok: true, l: [...(await st.list({ prefix: 'm:', reverse: true, limit: 300 }))].map(([k, v]) => ({ i: k.slice(2), ...v })) });
  return J({ ok: false, e: 'bad' }, 400);
}
