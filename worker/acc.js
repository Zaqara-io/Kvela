import { palRoute, palHandle } from './pal.js';
// v27: вход по имени и паролю, отзывы и панель владельца (время на сайте, новый пароль для того, кто забыл свой).
// Пароль сюда не приходит: устройство само считает из него два ключа. Один подтверждает вход (храним только его отпечаток), вторым закрыт ключ от данных, и его мы не видим.
export const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
export const HEX = /^[a-f0-9]{64}$/, B64 = /^[A-Za-z0-9+/]+=*$/;
export const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
export const normN = s => String(s || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase(); // как на устройстве
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// владелец читает отзывы: им станет аккаунт, который один раз отправит секретное слово. Здесь лишь его отпечаток
const OWNER = 'dc5de641cac8856fde78e40ff11a161d67a264f06ed9af89d87638b4f93293b8';

export async function accRoute(req, env, url, json, okOrigin, ctx) {
  if (!okOrigin) return json({ ok: false, e: 'origin' }, 403);
  if (req.method !== 'POST') return json({ ok: false, e: 'method' }, 405);
  if (Number(req.headers.get('Content-Length') || 0) > 2e4) return json({ ok: false, e: 'big' }, 413);
  let b; try { b = JSON.parse(await req.text()); } catch (e) { return json({ ok: false, e: 'bad' }, 400); }
  if (!b || typeof b !== 'object') return json({ ok: false, e: 'bad' }, 400);
  const fb = url.pathname === '/acc/fb', use = url.pathname === '/acc/use', adm = url.pathname === '/acc/adm'; if (!fb && !use && !adm && url.pathname !== '/acc/pal' && url.pathname !== '/acc/') return json({ ok: false, e: 'path' }, 404);
  if (url.pathname === '/acc/pal') return palRoute(b, env, json);
  if (!fb && !use && !adm && !HEX.test(String(b.id || ''))) return json({ ok: false, e: 'bad' }, 400);
  const ip = await sha('ip:' + (req.headers.get('CF-Connecting-IP') || ''));
  const get = n => env.ROOMS.get(env.ROOMS.idFromName(n)), ask = async (n, path, o) => (await get(n).fetch('https://acc/ac/' + path, { method: 'POST', body: JSON.stringify(o) })).json();
  if (use) { // время на сайте; аккаунт сначала доказывает, что это он
    const o = { ...b, ip }; delete o.acc;
    if (b.id) { if (!HEX.test(String(b.id)) || await sha('kvela-acc:' + normN(b.n)) !== b.id || !(await ask('acc:' + b.id, 'one', { op: 'is', p: b.p })).ok) return json({ ok: false, e: 'no' }, 403); o.acc = 1; }
    return json(await ask('__adm__', 'use', o));
  }
  if (adm) { // только владелец, тот же, что читает отзывы
    if (!(await ask('__fb__', 'fb', { op: 'own', k: b.k })).ok) return json({ ok: false, e: 'no' }, 403);
    return json(await ask('__adm__', 'adm', b));
  }
  if (!fb && b.op === 'new') { // не больше 30 новых аккаунтов в час с одного адреса
    const g = await get('accip:' + ip).fetch('https://acc/ac/gate', { method: 'POST', body: '{}' }); if (!(await g.json()).ok) return json({ ok: false, e: 'slow' });
  }
  const r = await get(fb ? '__fb__' : 'acc:' + b.id).fetch('https://acc/ac/' + (fb ? 'fb' : 'one'), { method: 'POST', body: JSON.stringify({ ...b, ip }) });
  const out = await r.json(); if (fb && out.news) { const go = fbPush(out.news, get, ask).catch(() => {}); if (ctx) ctx.waitUntil(go); else await go; delete out.news; }
  if (!fb && b.op === 'del' && out.ok) await ask('__adm__', 'use', { op: 'bye', id: b.id }).catch(() => {});
  return json(out, r.status);
}

export async function accHandle(st, path, req) {
  const b = await req.json();
  return path === '/ac/use' ? usage(st, b) : path === '/ac/adm' ? panel(st, b) : path === '/ac/fb' ? feedback(st, b) : path === '/ac/fbsubs' ? fbSubs(st, b) : path === '/ac/gate' ? gate(st) : path === '/ac/pal' ? palHandle(st, b) : account(st, b);
}

async function gate(st) {
  const now = Date.now(), l = ((await st.get('g')) || []).filter(t => now - t < 36e5); if (l.length >= 30) return J({ ok: false });
  l.push(now); await st.put('g', l); await st.setAlarm(now + 36e5 + 1000); return J({ ok: true }); // чужой будильник стирает всё
}

/* id: отпечаток имени; v: доказательство пароля; box: ключ от данных, закрытый паролем; p: доказательство «я уже вошёл» (считается из самого ключа от данных) */
async function account(st, b) {
  const a = await st.get('a'), now = Date.now();
  if (b.op === 'is') return J({ ok: !!a && HEX.test(b.p || '') && same(a.p, await sha(b.p)) });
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

// v37: новый отзыв приходит уведомлением на устройства владельца, больше никому. Адреса лежат рядом с отзывами (s:<устройство>), подписать может только владелец
const FB_TXT = { ru: ['Новый отзыв', 'Гость'], ka: ['ახალი შეფასება', 'სტუმარი'], en: ['New feedback', 'Guest'], de: ['Neues Feedback', 'Gast'] }, FDEV = /^[A-Za-z0-9]{8,40}$/;
const okSub = s => !!s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && !!s.keys && !!s.keys.p256dh && !!s.keys.auth && JSON.stringify(s).length <= 2000;
async function fbPush(m, get, ask) {
  const { l } = await ask('__fb__', 'fbsubs', {});
  await Promise.all(l.map(async x => {
    const T = FB_TXT[x.lang] || FB_TXT.ru, msg = { title: T[0] + ' · ' + (m.n || T[1]), body: m.x.length > 160 ? m.x.slice(0, 159) + '…' : m.x, tag: 'fb-' + m.id, url: './Kvela.html#fb=' + m.id, hi: 1 };
    const r = await get('__push__').fetch('https://push/internal/push-send', { method: 'POST', body: JSON.stringify({ sub: x.sub, msg }) }).then(r => r.json()).catch(() => ({ status: 0 }));
    if (r.status === 404 || r.status === 410) await ask('__fb__', 'fbsubs', { del: x.d });
  }));
}
// только изнутри: снаружи /acc/fb сюда не попадает
async function fbSubs(st, b) { if (b.del) { await st.delete('s:' + b.del); return J({ ok: true }); } return J({ ok: true, l: [...(await st.list({ prefix: 's:' }))].map(([k, v]) => ({ d: k.slice(2), ...v })) }); }

async function feedback(st, b) {
  const now = Date.now(), own = async () => HEX.test(b.k || '') && same(await st.get('owner'), await sha(b.k));
  if (b.op === 'add') {
    const x = String(b.x || '').trim().slice(0, 1500), n = String(b.n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (same(await sha(x), OWNER)) { if (!HEX.test(b.k || '')) return J({ ok: false, e: 'acc' }); if (!(await own())) await st.delete([...(await st.list({ prefix: 's:' })).keys()].slice(0, 128)); await st.put('owner', await sha(b.k)); return J({ ok: true, owner: 1 }); } // сменил аккаунт: слово можно отправить снова, само оно не сохраняется
    if (x.length < 2) return J({ ok: false, e: 'bad' });
    const l = ((await st.get('i:' + b.ip)) || []).filter(t => now - t < 864e5); if (l.length >= 20 || l.filter(t => now - t < 36e5).length >= 6) return J({ ok: false, e: 'slow' });
    l.push(now); await st.put('i:' + b.ip, l);
    const m = [...(await st.list({ prefix: 'm:' })).keys()]; if (m.length >= 1000) await st.delete(m[0]); // самый старый уступает место
    const id = String(now).padStart(14, '0') + crypto.randomUUID().slice(0, 6); await st.put('m:' + id, { n, x, t: now }); return J({ ok: true, news: { id, n, x } });
  }
  if (b.op === 'off') { if (FDEV.test(b.d || '')) await st.delete('s:' + b.d); return J({ ok: true }); } // с этого устройства владелец вышел: номер устройства знает только оно само
  if (!(await own())) return J({ ok: false, e: 'no' }, 403);
  if (b.op === 'sub') {
    if (!FDEV.test(b.d || '') || !okSub(b.sub)) return J({ ok: false, e: 'bad' }, 400); const all = [...(await st.list({ prefix: 's:' })).keys()]; if (all.length >= 20 && !all.includes('s:' + b.d)) await st.delete(all[0]);
    await st.put('s:' + b.d, { sub: { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, lang: FB_TXT[b.lang] ? b.lang : 'ru' }); return J({ ok: true });
  }
  if (b.op === 'own') return J({ ok: true });
  if (b.op === 'del') { if (/^\d{14}[a-f0-9]{6}$/.test(b.i || '')) await st.delete('m:' + b.i); return J({ ok: true }); }
  if (b.op === 'list') return J({ ok: true, l: [...(await st.list({ prefix: 'm:', reverse: true, limit: 300 }))].map(([k, v]) => ({ i: k.slice(2), ...v })) });
  return J({ ok: false, e: 'bad' }, 400);
}

/* Панель владельца, один объект __adm__.
   u:a<имя-отпечаток> аккаунт, u:g<устройство> гость: n имя, m как себя назвал, first, last, tot секунд, days по дням, sec по разделам, dv устройства, esc запасной ключ.
   Запасной ключ: устройство человека закрывает свой ключ от данных открытым ключом владельца. Открыть его может только устройство владельца, сервер не может. Так владелец задаёт новый пароль, а данные остаются. */
const DEV = /^[a-f0-9]{16}$/, DAY = /^\d{4}-\d\d-\d\d$/, KID = /^[a-f0-9]{16}$/, HOUR = 36e5;
const int = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0))), txt = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
const add = (to, from) => { for (const k of Object.keys(from || {})) to[k] = (to[k] || 0) + from[k]; };
async function usage(st, b) {
  const now = Date.now();
  if (b.op === 'bye') { if (HEX.test(b.id || '')) await st.delete('u:a' + b.id); if (DEV.test(b.d || '')) await st.delete('u:g' + b.d); return J({ ok: true }); }
  if (!DEV.test(b.d || '')) return J({ ok: false, e: 'bad' });
  const key = b.acc ? 'u:a' + b.id : 'u:g' + b.d; let u = await st.get(key);
  if (!u) {
    const g = ((await st.get('i:' + b.ip)) || []).filter(t => now - t < 24 * HOUR); if (g.length >= 40) return J({ ok: false, e: 'slow' }); g.push(now); await st.put('i:' + b.ip, g); // с одного адреса не больше 40 новых за сутки
    const all = await st.list({ prefix: 'u:' }); if (all.size >= 1500) { const old = [...all].sort((x, y) => (x[0][2] === 'g' ? 0 : 1) - (y[0][2] === 'g' ? 0 : 1) || x[1].last - y[1].last)[0]; await st.delete(old[0]); }
    u = { first: now, tot: 0, days: {}, sec: {}, dv: {} };
  }
  if (b.acc) { const w = await st.get('u:g' + b.d); if (w) { u.first = Math.min(u.first, w.first); u.tot += w.tot; add(u.days, w.days); add(u.sec, w.sec); await st.delete('u:g' + b.d); } } // был гостем, завёл аккаунт
  const q = int(b.q, 1e9), dv = u.dv[b.d] || { q: 0 };
  if (q > dv.q) { // один и тот же отчёт, присланный дважды, считается один раз
    let sum = 0; const days = b.days && typeof b.days === 'object' ? b.days : {}, sec = b.sec && typeof b.sec === 'object' ? b.sec : {};
    for (const k of Object.keys(days).slice(0, 40)) { const t = DAY.test(k) ? Date.parse(k + 'T12:00:00Z') : NaN; if (!(t < now + 36 * HOUR && t > now - 40 * 24 * HOUR)) continue; const v = int(days[k], 86400); u.days[k] = Math.min(86400, (u.days[k] || 0) + v); sum += v; }
    u.tot += sum; for (const k of Object.keys(sec).slice(0, 30)) if (/^[A-Za-z]{2,16}$/.test(k) && (Object.hasOwn(u.sec, k) || Object.keys(u.sec).length < 40 && !(k in {}))) u.sec[k] = (u.sec[k] || 0) + int(sec[k], sum);
    dv.q = q;
  }
  Object.keys(u.days).sort().slice(0, -60).forEach(k => delete u.days[k]);
  u.n = txt(b.n, 40); u.m = txt(b.m, 40); u.last = now; u.dv[b.d] = { q: dv.q, t: now, k: txt(b.dv, 20) };
  Object.keys(u.dv).sort((x, y) => u.dv[y].t - u.dv[x].t).slice(20).forEach(k => delete u.dv[k]);
  const pk = b.acc && await st.get('pk');
  if (pk && b.kid === pk.kid && typeof b.esc === 'string' && b.esc.length < 700 && B64.test(b.esc)) { u.esc = b.esc; u.kid = pk.kid; }
  await st.put(key, u); return J({ ok: true, q: dv.q, ...(pk && u.kid !== pk.kid ? { pk } : {}) });
}

async function panel(st, b) {
  const pk = await st.get('pk');
  if (b.op === 'key') { if (!KID.test(b.kid || '') || typeof b.n !== 'string' || !/^[\w-]{300,400}$/.test(b.n)) return J({ ok: false, e: 'bad' }); await st.put('pk', { kid: b.kid, n: b.n }); return J({ ok: true }); }
  if (b.op === 'kid') return J({ ok: true, kid: pk ? pk.kid : '' });
  if (b.op === 'esc') { const u = HEX.test(b.i || '') && await st.get('u:a' + b.i); return J(u && pk && u.kid === pk.kid ? { ok: true, esc: u.esc } : { ok: false, e: 'nf' }); }
  if (b.op !== 'list') return J({ ok: false, e: 'bad' });
  return J({ ok: true, now: Date.now(), l: [...await st.list({ prefix: 'u:' })].map(([k, u]) => ({ i: k.slice(3), a: k[2] === 'a' ? 1 : 0, n: u.n, m: u.m, first: u.first, last: u.last, tot: u.tot, days: u.days, sec: u.sec, dv: Object.values(u.dv).map(x => x.k), esc: pk && u.kid === pk.kid ? 1 : 0 })) });
}
