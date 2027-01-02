// v38: напоминания о днях рождения, техосмотре, страховке и платежах. Живут в объекте __push__: rm:<устройство> = { sub, lang, l, st: { метка: день события }, t }.
// l: b день рождения {i,n,d:'ММ-ДД',y?}, t техосмотр и s страховка {i,n,d:'ГГГГ-ММ-ДД'}, p платёж {i,n,v,d:число месяца,c?:валюта,e?:последний платёж}
// v39: два уведомления. Дни рождения: накануне 23:45 и в сам день 9:00; платежи: накануне 18:00 и 9:00; машина: за месяц и неделю в 9:00, накануне 18:00 и в сам день 9:00
const DAY = 864e5, at9 = 540, TIME = { b: { 1: 1425, 0: at9 }, p: { 1: 1080, 0: at9 }, t: { 30: at9, 7: at9, 1: 1080, 0: at9 } }; TIME.s = TIME.t; // минуты от полуночи по Тбилиси
const TXT = {
  ru: { b0: 'Сегодня день рождения 🎂', b1: 'Завтра день рождения 🎂', age: n => 'исполняется ' + n, p0: 'Сегодня платёж', p1: 'Завтра платёж', t: 'Техосмотр', s: 'Страховка', 30: 'через месяц', 7: 'через неделю', 1: 'завтра', 0: 'сегодня' },
  ka: { b0: 'დღეს დაბადების დღეა 🎂', b1: 'ხვალ დაბადების დღეა 🎂', age: n => 'უსრულდება ' + n, p0: 'დღეს გადასახდელია', p1: 'ხვალ გადასახდელია', t: 'ტექდათვალიერება', s: 'დაზღვევა', 30: 'ერთ თვეში', 7: 'ერთ კვირაში', 1: 'ხვალ', 0: 'დღეს' },
  en: { b0: 'Birthday today 🎂', b1: 'Birthday tomorrow 🎂', age: n => 'turning ' + n, p0: 'Payment due today', p1: 'Payment due tomorrow', t: 'Inspection', s: 'Insurance', 30: 'in a month', 7: 'in a week', 1: 'tomorrow', 0: 'today' },
  de: { b0: 'Heute Geburtstag 🎂', b1: 'Morgen Geburtstag 🎂', age: n => 'wird ' + n, p0: 'Heute fällige Zahlung', p1: 'Morgen fällige Zahlung', t: 'Hauptuntersuchung', s: 'Versicherung', 30: 'in einem Monat', 7: 'in einer Woche', 1: 'morgen', 0: 'heute' }
};
const str = (s, n) => Array.from(String(s == null ? '' : s).replace(/\s+/g, ' ').trim()).slice(0, n).join('');
const real = d => { const t = Date.parse(d + 'T00:00:00Z'); return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };
const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m с единицы
export const remToday = now => { const d = new Date(now + 4 * 36e5); return { d: d.toISOString().slice(0, 10), m: d.getUTCHours() * 60 + d.getUTCMinutes() }; };

export function remClean(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).slice(0, 300).map(x => {
    if (!x || typeof x !== 'object') return null;
    const o = { i: String(x.i || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24), k: x.k, n: str(x.n, 60) };
    if (!o.i || !o.n || seen.has(o.k + o.i)) return null;
    if (o.k === 'b') { o.d = String(x.d); if (!/^\d\d-\d\d$/.test(o.d) || !real('2024-' + o.d)) return null; if (x.y > 1900 && x.y < 2200) o.y = Math.floor(x.y); }
    else if (o.k === 't' || o.k === 's') { o.d = String(x.d); if (!/^\d{4}-\d\d-\d\d$/.test(o.d) || !real(o.d)) return null; }
    else if (o.k === 'p') { o.d = Math.floor(x.d); if (!(o.d >= 1 && o.d <= 31)) return null; if (x.v > 0 && x.v < 1e7) o.v = Math.round(x.v * 100) / 100; if (/^[A-Z]{3}$/.test(x.c) && x.c !== 'GEL') o.c = x.c; if (/^\d{4}-\d\d-\d\d$/.test(x.e) && real(x.e)) o.e = x.e; }
    else return null;
    seen.add(o.k + o.i); return o;
  }).filter(Boolean);
}
// что наступает через n дней от today
function at(g, today, n) {
  const d = new Date(Date.parse(today) + n * DAY), iso = d.toISOString().slice(0, 10), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  if (g.k === 'b') { const md = g.d === '02-29' && last(y, 2) === 28 ? '02-28' : g.d; return iso.slice(5) === md ? iso : ''; }
  if (g.k === 'p') return d.getUTCDate() === Math.min(g.d, last(y, m)) && !(g.e && iso > g.e) ? iso : '';
  return iso === g.d ? iso : '';
}
const SYM = { GEL: '₾', USD: '$', EUR: '€', GBP: '£', TRY: '₺', RUB: '₽', UAH: '₴', ILS: '₪', PLN: 'zł', AMD: '֏', AZN: '₼', CNY: '¥' };
export function remDue(l, today) {
  const out = [];
  for (const g of l) for (const q in TIME[g.k]) { const n = +q, on = at(g, today, n); if (on) out.push({ g, n, on, m: TIME[g.k][n], key: g.k + g.i + ':' + n }); }
  return out;
}
// дни рождения одного дня и платежи одного дня приходят одним уведомлением
export function remMsgs(due, lang) {
  const T = TXT[lang] || TXT.ru, groups = new Map();
  for (const e of due) { const k = e.g.k === 'b' || e.g.k === 'p' ? e.g.k + e.n : e.key; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  return [...groups].map(([k, l]) => {
    const g = l[0].g, url = './Kvela.html#rem=' + (g.k === 'b' ? 'b' : g.k === 'p' ? 'p' : 'c'), keys = l.map(e => [e.key, e.on]), tag = 'rem-' + k + '-' + l[0].on;
    const num = (v, c) => (lang === 'en' ? String(v) : String(v).replace('.', ',')) + ' ' + (SYM[c || 'GEL'] || c);
    if (g.k === 'b') return { keys, msg: { title: T['b' + l[0].n], body: l.map(({ g, on }) => { const a = g.y ? +on.slice(0, 4) - g.y : 0; return g.n + (a > 0 ? ', ' + T.age(a) : ''); }).join('\n').slice(0, 600), tag, url } };
    if (g.k === 'p') return { keys, msg: { title: T['p' + l[0].n], body: l.map(({ g }) => g.n + (g.v ? ', ' + num(g.v, g.c) : '')).join('\n').slice(0, 600), tag, url } };
    return { keys, msg: { title: T[g.k] + ' ' + T[l[0].n], body: g.n + ', ' + g.d.split('-').reverse().join('.'), tag, url } };
  });
}
const mark = (st, today) => Object.fromEntries(Object.entries(st).filter(([, d]) => d >= today)); // прошедшее забываем

export async function remSave(st, id, lang, b, okSub, now = Date.now()) {
  const l = remClean(b.l), key = 'rm:' + id;
  if (!l.length) { await st.delete(key); return { ok: true, n: 0 }; }
  if (!okSub(b.sub) || JSON.stringify(b.sub).length > 2000) return { ok: false, err: 'sub' };
  const old = (await st.get(key)) || { l: [], st: {} }, { d, m } = remToday(now), sent = mark(old.st, d);
  // час этого уведомления уже прошёл, а запись только что сделана: человек и так знает, сразу не будим
  const had = new Map(old.l.map(g => [g.k + g.i, String(g.d)]));
  for (const e of remDue(l, d)) if (m >= e.m && had.get(e.g.k + e.g.i) !== String(e.g.d)) sent[e.key] = e.on;
  await st.put(key, { sub: b.sub, lang, l, st: sent, t: now });
  return { ok: true, n: l.length };
}
export async function remCron(st, send, now = Date.now(), budget = 40) {
  const { d, m: mn } = remToday(now), log = { ok: true, users: 0, sent: 0, gone: 0, errors: 0 };
  if (mn < at9) return log;
  const jobs = [];
  for (const [key, r] of await st.list({ prefix: 'rm:' })) {
    log.users++;
    const due = remDue(r.l, d).filter(e => mn >= e.m && r.st[e.key] !== e.on);
    for (const m of remMsgs(due, r.lang)) if (jobs.length < budget) jobs.push({ key, sub: r.sub, ...m }); // остальное в следующие 15 минут
  }
  for (let i = 0; i < jobs.length; i += 8) await Promise.all(jobs.slice(i, i + 8).map(async j => {
    const r = await send(j.sub, j.msg), cur = await st.get(j.key); // пока слали, список мог измениться
    if (!cur) return;
    if (r.status === 404 || r.status === 410) { if (cur.sub.endpoint === j.sub.endpoint) { await st.delete(j.key); log.gone++; } return; }
    if (r.status < 200 || r.status >= 300) { log.errors++; return; }
    for (const [k, on] of j.keys) cur.st[k] = on;
    cur.st = mark(cur.st, d); await st.put(j.key, cur); log.sent++;
  }));
  return log;
}
