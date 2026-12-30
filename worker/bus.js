// v29: автобусы Тбилиси, Батуми и Кутаиси.
// Тбилиси: Transitous (transitous.org), открытый некоммерческий сервис; остановки раз в сутки, табло не чаще раза в 20 секунд.
// Батуми и Кутаиси: Georgia Transit (geotransit.com.ge), их сервер отвечает открыто, без ключа; остановки раз в неделю, табло не чаще раза в 30 секунд. Закроют или ограничат: не обходить.
const API = 'https://api.transitous.org/api/v6/', UA = 'Kvela/14.5 (+https://github.com/zaqara-io/kvela)', PRE = 'ge-tbilisi-transport-company_', DAY = 864e5;
const GT = 'https://app.geotransit.com.ge/v1/cities/', GTUA = 'bus-board/1.0';
// круги [широта, долгота, радиус в метрах]: сервис отдаёт не больше 100 остановок за раз, этими кругами покрыт весь город
const CITY = {
  b: { id: 'batumi', p: 'batumi:theta:stop:', min: 300, q: [[41.58311, 41.58243, 4545], [41.63531, 41.67603, 2226], [41.64957, 41.62777, 1311], [41.6309, 41.61343, 1164], [41.61224, 41.64926, 2654], [41.71814, 41.7336, 9000], [41.64096, 41.64103, 991], [41.63041, 41.62531, 969], [41.57668, 41.66063, 5647], [41.61825, 41.59018, 2496], [41.64657, 41.6415, 1100], [41.56431, 41.5689, 6702], [41.63191, 41.60362, 1625], [41.61851, 41.70723, 4626]] },
  k: { id: 'kutaisi', p: 'kutaisi:azry:stop:', min: 220, q: [[42.26478, 42.63624, 3347], [42.28109, 42.73676, 2634], [42.22354, 42.67027, 3246], [42.26716, 42.69372, 1290], [42.24694, 42.70915, 2139], [42.30955, 42.67108, 4517], [42.21356, 42.71017, 4180], [42.25651, 42.67175, 1635], [42.27142, 42.70497, 1179]] }
};
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
const pull = async (u, ua) => { const r = await fetch(u, { headers: { 'User-Agent': ua, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('http' + r.status); return r.json(); };
const get = (path, q) => pull(API + path + '?' + new URLSearchParams(q), UA), gt = (path, q) => pull(GT + path + '?' + new URLSearchParams(q), GTUA);
const nice = s => String(s || '').replace(/""/g, '"').replace(/\s+/g, ' ').trim().slice(0, 90), r5 = v => Math.round(v * 1e5) / 1e5, hex = c => { c = String(c || '').replace('#', ''); return /^[0-9a-f]{6}$/i.test(c) ? c : ''; };

export async function busRoute(env, url, json) {
  if (!/^\/bus\/(stops|at)$/.test(url.pathname)) return json({ ok: false, e: 'path' }, 404);
  const r = await env.ROOMS.get(env.ROOMS.idFromName('__bus__')).fetch('https://bus' + url.pathname + url.search);
  return json(await r.json(), r.status);
}

export class Bus {
  constructor(st) { this.st = st; this.at = new Map(); this.run = {}; this.last = { t: [], g: [] }; this.c = {}; this.stay = new Map(); }
  async handle(url) { try { return url.pathname === '/bus/stops' ? await this.stops(url.searchParams.get('c') || 't') : await this.board(url.searchParams.get('s') || ''); } catch (e) { return J({ ok: false, e: 'net' }); } }
  // c: t Тбилиси, b Батуми, k Кутаиси
  async city(c) {
    const key = c === 't' ? 'l' : 'l' + c, old = c === 't' ? DAY : 7 * DAY;
    if (!this.c[c]) this.c[c] = await this.st.get(key);
    const h = this.c[c];
    if (!h || Date.now() - h.t > old) {
      if (!this.run[c] && !(h && this.fail && Date.now() - this.fail < 36e5)) this.run[c] = (c === 't' ? this.load() : this.loadGt(c)).then(async v => { this.c[c] = v; await this.st.put(key, v); }).catch(e => { this.fail = Date.now(); throw e; }).finally(() => { this.run[c] = null; });
      if (!h) await this.run[c]; else if (this.run[c]) this.run[c].catch(() => {}); // есть прежние: отдаём сразу, новые придут следом
    }
    return this.c[c];
  }
  async stops(c) { if (c !== 't' && !Object.hasOwn(CITY, c)) return J({ ok: false, e: 'bad' }, 400); const v = await this.city(c); return J({ ok: true, t: v.t, l: v.l }); }
  async load() {
    const q = { min: '41.58,44.60', max: '41.90,45.06' }, ka = await get('map/stops', { ...q, language: 'ka' }), en = new Map((await get('map/stops', { ...q, language: 'en' })).map(s => [s.stopId, s.name]));
    // [номер в базе, номер на табличке, имя по-грузински, имя по-английски, широта, долгота, вид: 0 автобус, 1 метро, 2 канатная дорога]
    const l = ka.filter(s => String(s.stopId).startsWith(PRE)).map(s => { const a = nice(s.name), b = nice(en.get(s.stopId)); return [s.stopId.slice(PRE.length), s.stopCode || '', a, b === a ? '' : b, r5(s.lat), r5(s.lon), (s.modes || []).includes('SUBWAY') ? 1 : (s.modes || []).includes('AERIAL_LIFT') ? 2 : 0]; });
    if (l.length < 500) throw new Error('few'); return { t: Date.now(), l };
  }
  // то же и восьмым имя по-русски; маршруты r: {номер в базе: [номер автобуса, цвет, путь по-грузински, по-английски, по-русски]}
  async loadGt(c) {
    const C = CITY[c], by = new Map(), q = C.q.slice(), r = {};
    const one = async () => { for (let x; (x = q.shift());) for (const s of await gt(C.id + '/stops/nearby', { lat: x[0], lon: x[1], radiusMeters: x[2], limit: 100, locale: 'ka' })) if (String(s.id).startsWith(C.p) && s.position) { const n = s.name || {}; by.set(s.id, [c + ':' + s.id.slice(C.p.length), nice(s.code).slice(0, 12), nice(n.ka || n.en), nice(n.en), r5(s.position.latitude), r5(s.position.longitude), 0, nice(n.ru)]); } };
    const ways = async () => { for (const x of await gt(C.id + '/routes', { locale: 'ka' })) { const n = x.longName || {}; r[x.id] = [nice(x.shortName).slice(0, 8), hex(x.color), nice(n.ka), nice(n.en), nice(n.ru)]; } };
    await Promise.all([one(), one(), ways()]); if (by.size < C.min) throw new Error('few'); return { t: Date.now(), l: [...by.values()], r };
  }
  async board(s) {
    const g = /^[bk]:[\w-]{1,60}$/.test(s); if (!g && !/^\d{1,2}:[\w-]{1,24}$/.test(s)) return J({ ok: false, e: 'bad' }, 400);
    const now = Date.now(), h = this.at.get(s), k = g ? 'g' : 't'; if (h && now - h.t < (g ? 30000 : 20000)) return J(await h.p);
    this.last[k] = this.last[k].filter(t => now - t < 60000); if (this.last[k].length >= (g ? 60 : 120)) return J(h ? await h.p : { ok: false, e: 'slow' }); this.last[k].push(now); // общий потолок, чтобы не нагружать чужой сервис
    if (this.at.size > 400) for (const [k, v] of this.at) if (now - v.t > 60000) this.at.delete(k);
    const p = g ? this.atGt(s) : get('stoptimes', { stopId: PRE + s, radius: 1, exactRadius: true, n: 24, language: 'ka' }).then(d => ({ ok: true, now: Date.now(), l: (d.stopTimes || []).filter(x => !x.cancelled && !x.tripCancelled && x.place).map(x => ({ n: nice(x.routeShortName).slice(0, 8), h: nice(x.headsign), t: Date.parse(x.place.departure || x.place.arrival || ''), r: x.realTime ? 1 : 0, c: hex(x.routeColor) })).filter(x => x.t > 0) }));
    this.at.set(s, { t: now, p }); p.catch(() => this.at.delete(s)); return J(await p);
  }
  // r: 0 по расписанию, 1 точное время, 2 примерно, сервис посчитал по месту автобуса
  async atGt(s) {
    const c = s[0], C = CITY[c], v = await this.city(c), S = s.slice(2); if (!v.l.some(x => x[0] === s)) return { ok: true, now: Date.now(), l: [] };
    const d = await gt(`${C.id}/stops/${encodeURIComponent(C.p + S)}/arrivals`, { locale: 'ka', limit: 20 }), seen = new Set(), l = [], now = Date.now(), min = x => Math.round((Date.parse(x.expectedAt) - now) / 6e4);
    // стоящий в парке автобус сервис тоже считает едущим, и минуты у него не убывают: такие не показываем
    const hm = new Date(now + 4 * 36e5), late = hm.getUTCHours() * 60 + hm.getUTCMinutes(), night = late >= 1365 || late < 390, pack = {};
    for (const x of d.items || []) if (x.expectedAt && !x.realtime) { const k = x.routeId + min(x); pack[k] = (pack[k] || 0) + 1; }
    if (this.stay.size > 3000) for (const [k, v] of this.stay) if (now - v.at > 9e5) this.stay.delete(k);
    const parked = x => { if (!x.expectedAt || x.realtime) return false; const m = min(x), k = s + x.vehicleId; let v = this.stay.get(k); if (!v || m < v.m || now - v.at > 9e5) { v = { m, t: now }; this.stay.set(k, v); } v.at = now; return (m > 1 && now - v.t >= 18e4) || (night && pack[x.routeId + m] > 1); };
    for (const x of d.items || []) {
      const w = (v.r || {})[x.routeId], t = Date.parse(x.expectedAt || x.scheduledAt || ''), n = w ? w[0] : nice((x.headsign || {}).ka).slice(0, 8), r = x.realtime ? 1 : x.expectedAt ? 2 : 0, id = n + '|' + Math.round(t / 6e4);
      if (x.cancelled || !(t > 0) || !n || (r && d.stale) || parked(x) || seen.has(id)) continue; seen.add(id); l.push({ n, t, r, c: w ? w[1] : '', h: w ? w[2] : '', e: w ? w[3] : '', u: w ? w[4] : '' });
    }
    return { ok: true, now, l: l.sort((a, b) => a.t - b.t) };
  }
}
