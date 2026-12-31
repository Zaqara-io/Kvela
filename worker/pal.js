// v28: приглашение другу без кода комнаты. Всё лежит в аккаунте самого человека: g:<id> с кем играл, d:<устройство> куда слать уведомления, v:<id> приглашения (живут 10 минут)
import { J, HEX, sha, normN } from './acc.js';
const LIVE = 6e5, CODE = /^g[a-f0-9]{32}$/, GAMES = ['pool', 'dur', 'chs', 'chk', 'sea', 'ttt'], DEV = /^[A-Za-z0-9]{8,40}$/;
const nm = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40), accId = n => sha('kvela-acc:' + normN(n));
const NAME = { pool: { ru: 'Бильярд', ka: 'ბილიარდი', en: 'Pool', de: 'Billard' }, dur: { ru: 'Дурак', ka: 'დურაკა', en: 'Durak', de: 'Durak' }, chs: { ru: 'Шахматы', ka: 'ჭადრაკი', en: 'Chess', de: 'Schach' }, chk: { ru: 'Шашки', ka: 'შაში', en: 'Checkers', de: 'Dame' }, sea: { ru: 'Морской бой', ka: 'საზღვაო ბრძოლა', en: 'Sea Battle', de: 'Schiffe versenken' }, ttt: { ru: 'Крестики-нолики', ka: 'იქსიკ-ნოლიკი', en: 'Tic-tac-toe', de: 'Tic-Tac-Toe' } };
const TXT = {
  ru: [n => n + ' зовёт играть', g => g + '. Нажми, и начнём', n => n + ' уже здесь', g => g + ': тебя ждут в игре'],
  ka: [n => n + ' სათამაშოდ გეძახის', g => g + '. დააჭირე და დავიწყოთ', n => n + ' უკვე აქ არის', g => g + ': თამაშში გელოდებიან'],
  en: [n => n + ' invites you to play', g => g + '. Tap to start', n => n + ' is here', g => g + ': they are waiting for you'],
  de: [n => n + ' lädt dich ein', g => g + '. Tippen und los geht’s', n => n + ' ist da', g => g + ': Du wirst im Spiel erwartet']
};

export async function palRoute(b, env, json) {
  const id = String(b.id || ''), get = n => env.ROOMS.get(env.ROOMS.idFromName(n)), ask = async (n, path, o) => (await get(n).fetch('https://acc/ac/' + path, { method: 'POST', body: JSON.stringify(o) })).json();
  if (!HEX.test(id) || await accId(b.n) !== id || !(await ask('acc:' + id, 'one', { op: 'is', p: b.p })).ok) return json({ ok: false, e: 'no' }, 403);
  const me = o => ask('acc:' + id, 'pal', o), him = (w, o) => ask('acc:' + w, 'pal', o), nk = nm(b.nk).slice(0, 24).trim(), n = nk || nm(b.n); // n: имя из профиля, логин только у старых версий
  const push = async (w, k, from, g, code) => {
    const { l } = await him(w, { op: 'subs' });
    await Promise.all(l.map(async x => {
      const T = TXT[x.lang] || TXT.ru, G = NAME[g][x.lang] || NAME[g].ru, msg = { title: T[k](from), body: T[k + 1](G), tag: 'game', url: './Kvela.html#game=' + code, ttl: 600, hi: 1 };
      const r = await get('__push__').fetch('https://push/internal/push-send', { method: 'POST', body: JSON.stringify({ sub: x.sub, msg }) }).then(r => r.json()).catch(() => ({ status: 0 }));
      if (r.status === 404 || r.status === 410) await him(w, { op: 'undev', d: x.d });
    })); return l.length;
  };
  const mine = async o => { const { tell, ...r } = await me({ ...o, nk }); if (tell) await Promise.all(tell.map(w => him(w, { op: 'nk', w: id, nk }).catch(() => 0))); return r; }; // поменял имя: оно меняется и в списках друзей
  if (['me', 'undev', 'drop'].includes(b.op)) return json(await mine({ op: b.op, d: b.d, sub: b.sub, lang: b.lang, w: b.w }));
  if (b.op === 'met') { // сыграли вместе: каждый сам записывает другого себе, поэтому список взаимный
    if (nk) await mine({ op: 'me' }); // друг сразу увидит имя, а не логин
    const w = await accId(b.w); if (w === id || (await ask('acc:' + w, 'one', { op: 'free' })).free) return json({ ok: false, e: 'nf' });
    return json(await me({ op: 'met', w, n: nm(b.w), nk: (await him(w, { op: 'my' })).nk }));
  }
  if (b.op === 'inv') {
    if (!HEX.test(b.w || '') || !GAMES.includes(b.g)) return json({ ok: false, e: 'bad' }, 400);
    if (!(await me({ op: 'has', w: b.w })).ok) return json({ ok: false, e: 'nf' });
    const old = CODE.test(b.code || ''), code = old ? b.code : 'g' + (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 32); let key;
    if (old && (await get(code).fetch('https://room/state')).status !== 200) return json({ ok: false, e: 'gone' });
    const r = await him(b.w, { op: 'put', w: id, n, g: b.g, code }); if (!r.ok) return json(r);
    if (!old) key = (await (await get(code).fetch('https://room/create?code=' + code, { method: 'POST' })).json()).key;
    return json({ ok: true, code, key, push: await push(b.w, 0, n, b.g, code) });
  }
  if (b.op === 'yes' || b.op === 'no') {
    const v = CODE.test(b.code || '') && (await me({ op: 'take', code: b.code })).v; if (!v) return json({ ok: false, e: 'gone' });
    const r = await get(v.c).fetch('https://room/state'); if (r.status !== 200) return json({ ok: false, e: 'gone' });
    if (b.op === 'no') { await get(v.c).fetch('https://room/nope', { method: 'POST', body: n.slice(0, 24) }); return json({ ok: true }); }
    const s = await r.json(); if (!s.online.includes(s.host)) await push(v.i, 2, n, v.g, v.c); // друг закрыл телефон, пока ждал
    return json({ ok: true, v, us: [...s.online, s.host].filter(Boolean) });
  }
  return json({ ok: false, e: 'bad' }, 400);
}

export async function palHandle(st, b) {
  const now = Date.now(), w = HEX.test(b.w || '') ? b.w : '', list = async p => [...await st.list({ prefix: p })];
  if (!(await st.get('a'))) return J({ ok: false, e: 'nf', l: [] });
  if (b.op === 'met') { const all = await list('g:'); if (all.length >= 100 && !all.some(x => x[0] === 'g:' + w)) await st.delete(all.sort((x, y) => x[1].t - y[1].t)[0][0]); await st.put('g:' + w, { n: nm(b.n), t: now, ...(b.nk ? { nk: nm(b.nk).slice(0, 24) } : {}) }); return J({ ok: true }); }
  if (b.op === 'my') return J({ ok: true, nk: (await st.get('nk')) || '' });
  if (b.op === 'nk') { const g = w && await st.get('g:' + w); if (g && b.nk) await st.put('g:' + w, { ...g, nk: nm(b.nk).slice(0, 24) }); return J({ ok: !!g }); }
  if (b.op === 'has') return J({ ok: !!w && !!(await st.get('g:' + w)) });
  if (b.op === 'drop') { if (w) { await st.delete('g:' + w); await st.delete('v:' + w); } return J({ ok: true }); }
  if (b.op === 'undev') { if (DEV.test(b.d || '')) await st.delete('d:' + b.d); return J({ ok: true }); }
  if (b.op === 'subs') return J({ ok: true, l: (await list('d:')).map(([k, x]) => ({ d: k.slice(2), ...x })) });
  if (b.op === 'put') {
    if (!w || !(await st.get('g:' + w))) return J({ ok: false, e: 'off' }); // он убрал тебя из списка или ещё не обновился
    const r = ((await st.get('vr')) || []).filter(x => now - x[0] < 36e5); if (r.length >= 40 || r.some(x => x[1] === w && now - x[0] < 10000)) return J({ ok: false, e: 'slow' }); r.push([now, w]); await st.put('vr', r);
    await st.put('v:' + w, { i: w, n: b.n, g: b.g, c: b.code, t: now }); return J({ ok: true });
  }
  if (b.op === 'take') { for (const [k, v] of await list('v:')) if (v.c === b.code) { await st.delete(k); return J({ ok: true, v: now - v.t < LIVE ? v : null }); } return J({ ok: true, v: null }); }
  if (b.op === 'me') {
    if (DEV.test(b.d || '') && b.sub && typeof b.sub.endpoint === 'string' && /^https:\/\//.test(b.sub.endpoint) && b.sub.keys && b.sub.keys.p256dh && b.sub.keys.auth && JSON.stringify(b.sub).length < 2000) {
      const all = await list('d:'); if (all.length >= 8 && !all.some(x => x[0] === 'd:' + b.d)) await st.delete(all.sort((x, y) => x[1].t - y[1].t)[0][0]);
      await st.put('d:' + b.d, { sub: b.sub, lang: String(b.lang || '').slice(0, 2), t: now });
    }
    const inv = []; for (const [k, v] of await list('v:')) { if (now - v.t < LIVE) inv.push({ n: v.n, g: v.g, c: v.c, t: v.t }); else await st.delete(k); }
    const all = await list('g:'); let tell; if (b.nk && (await st.get('nk')) !== b.nk) { await st.put('nk', nm(b.nk).slice(0, 24)); tell = all.map(x => x[0].slice(2)); }
    return J({ ok: true, l: all.map(([k, x]) => ({ i: k.slice(2), n: x.nk || x.n, t: x.t })).sort((x, y) => y.t - x.t), inv, tell });
  }
  return J({ ok: false, e: 'bad' }, 400);
}
