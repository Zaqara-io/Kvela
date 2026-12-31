// v33: сервис минут лежит, тогда показываем маршруты через остановку без времени (down: 1).
// v32: автобусы Тбилиси, Батуми, Кутаиси и Боржоми.
// Тбилиси: Transitous (transitous.org), открытый некоммерческий сервис; остановки раз в сутки, табло не чаще раза в 20 секунд.
// Батуми и Кутаиси: Georgia Transit (geotransit.com.ge), их сервер отвечает открыто, без ключа; остановки раз в неделю, табло не чаще раза в 30 секунд. Закроют или ограничат: не обходить.
// Боржоми оттуда же, но времени там нет: показываем, какие маршруты идут через остановку, и их путь (r: 3).
const API = 'https://api.transitous.org/api/v6/', UA = 'Kvela/15.0 (+https://github.com/zaqara-io/kvela)', PRE = 'ge-tbilisi-transport-company_', DAY = 864e5;
const GT = 'https://app.geotransit.com.ge/v1/cities/', GTUA = 'bus-board/1.0';
// круги [широта, долгота, радиус в метрах]: сервис отдаёт не больше 100 остановок за раз, этими кругами покрыт весь город
const CITY = {
  b: { id: 'batumi', p: 'batumi:theta:stop:', min: 300, q: [[41.58311, 41.58243, 4545], [41.63531, 41.67603, 2226], [41.64957, 41.62777, 1311], [41.6309, 41.61343, 1164], [41.61224, 41.64926, 2654], [41.71814, 41.7336, 9000], [41.64096, 41.64103, 991], [41.63041, 41.62531, 969], [41.57668, 41.66063, 5647], [41.61825, 41.59018, 2496], [41.64657, 41.6415, 1100], [41.56431, 41.5689, 6702], [41.63191, 41.60362, 1625], [41.61851, 41.70723, 4626]] },
  k: { id: 'kutaisi', p: 'kutaisi:azry:stop:', min: 220, q: [[42.26478, 42.63624, 3347], [42.28109, 42.73676, 2634], [42.22354, 42.67027, 3246], [42.26716, 42.69372, 1290], [42.24694, 42.70915, 2139], [42.30955, 42.67108, 4517], [42.21356, 42.71017, 4180], [42.25651, 42.67175, 1635], [42.27142, 42.70497, 1179]] },
  o: { id: 'borjomi', p: 'borjomi:static:stop:', min: 30, still: true, q: [[41.8404, 43.382, 15000]] }
};
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
const pull = async (u, ua) => { const r = await fetch(u, { headers: { 'User-Agent': ua, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('http' + r.status); return r.json(); };
const get = (path, q) => pull(API + path + '?' + new URLSearchParams(q), UA), gt = (path, q) => pull(GT + path + '?' + new URLSearchParams(q), GTUA);
const nice = s => String(s || '').replace(/""/g, '"').replace(/\s+/g, ' ').trim().slice(0, 90), r5 = v => Math.round(v * 1e5) / 1e5, hex = c => { c = String(c || '').replace('#', ''); return /^[0-9a-f]{6}$/i.test(c) ? c : ''; };

// остановки вдоль линии маршрута, по порядку: ближе 12 м и не слева от движения. Сверено 31.12.2026 с 12 настоящими списками Кутаиси: верных 93%, пропусков 1%
const line = (s, k) => { const o = []; let i = 0, a = 0, b = 0; const n = () => { let r = 0, h = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << h; h += 5; } while (c >= 32 && i < s.length); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += n(); b += n(); o.push([a / 10 ** k, b / 10 ** k]); } return o; };
const along = (s, k, l) => {
  const P = line(s, k), out = []; if (P.length < 2) return out;
  for (const x of l) {
    const m = Math.cos(x[4] * Math.PI / 180) * 111320; let D = 1e9, C = 0, at = 0;
    for (let i = 1; i < P.length; i++) { const x1 = (P[i - 1][1] - x[5]) * m, y1 = (P[i - 1][0] - x[4]) * 110574, dx = (P[i][1] - P[i - 1][1]) * m, dy = (P[i][0] - P[i - 1][0]) * 110574, n = dx * dx + dy * dy; if (!n) continue; const t = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / n)), X = x1 + t * dx, Y = y1 + t * dy, d = Math.hypot(X, Y); if (d < D) { D = d; C = dy * X - dx * Y; at = i + t; } }
    if (D < 12 && (C <= 0 || D < 4)) out.push([at, x]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(x => x[1]);
};

export async function busRoute(env, url, json) {
  if (!/^\/bus\/(stops|at|way)$/.test(url.pathname)) return json({ ok: false, e: 'path' }, 404);
  const r = await env.ROOMS.get(env.ROOMS.idFromName('__bus__')).fetch('https://bus' + url.pathname + url.search);
  return json(await r.json(), r.status);
}

export class Bus {
  constructor(st) { this.st = st; this.at = new Map(); this.run = {}; this.last = { t: [], g: [] }; this.c = {}; this.stay = new Map(); this.via = {}; this.ways = new Map(); }
  async handle(url) { try { return url.pathname === '/bus/stops' ? await this.stops(url.searchParams.get('c') || 't') : url.pathname === '/bus/way' ? await this.way(url.searchParams.get('s') || '', url.searchParams.get('w') || '') : await this.board(url.searchParams.get('s') || ''); } catch (e) { return J({ ok: false, e: 'net' }); } }
  // c: t Тбилиси, b Батуми, k Кутаиси, o Боржоми
  async city(c) {
    const key = c === 't' ? 'l' : 'm' + c, old = c === 't' ? DAY : 7 * DAY;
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
  // то же и восьмым имя по-русски; маршруты r: {номер в базе: [номер автобуса, цвет, путь по-грузински, по-английски, по-русски, [направления]]}
  async loadGt(c) {
    const C = CITY[c], by = new Map(), q = C.q.slice(), r = {}, via = {};
    const one = async () => { for (let x; (x = q.shift());) for (const s of await gt(C.id + '/stops/nearby', { lat: x[0], lon: x[1], radiusMeters: x[2], limit: 100, locale: 'ka' })) if (String(s.id).startsWith(C.p) && s.position) { const n = s.name || {}; if (C.still) via[c + ':' + s.id.slice(C.p.length)] = (s.routeIds || []).slice(0, 20).map(String); by.set(s.id, [c + ':' + s.id.slice(C.p.length), C.still ? '' : nice(s.code).slice(0, 12), nice(n.ka || n.en), nice(n.en), r5(s.position.latitude), r5(s.position.longitude), 0, nice(n.ru)]); } };
    const ways = async () => { for (const x of await gt(C.id + '/routes', { locale: 'ka' })) { const n = x.longName || {}; r[x.id] = [nice(x.shortName).slice(0, 8), hex(x.color), nice(n.ka), nice(n.en), nice(n.ru), (x.directions || []).slice(0, 4).map(d => String(d.id))]; } };
    await Promise.all([one(), one(), ways()]); if (by.size < C.min) throw new Error('few'); return { t: Date.now(), l: [...by.values()], r, ...(C.still ? { via } : {}) };
  }
  async board(s) {
    const g = /^[bko]:[\w-]{1,60}$/.test(s); if (!g && !/^\d{1,2}:[\w-]{1,24}$/.test(s)) return J({ ok: false, e: 'bad' }, 400);
    const now = Date.now(), h = this.at.get(s), k = g ? 'g' : 't'; if (h && now - h.t < (g ? 30000 : 20000)) return J(await h.p);
    this.last[k] = this.last[k].filter(t => now - t < 60000); if (this.last[k].length >= (g ? 60 : 120)) return J(h ? await h.p : { ok: false, e: 'slow' }); this.last[k].push(now); // общий потолок, чтобы не нагружать чужой сервис
    if (this.at.size > 400) for (const [k, v] of this.at) if (now - v.t > 60000) this.at.delete(k);
    const p = g ? this.atGt(s) : get('stoptimes', { stopId: PRE + s, radius: 1, exactRadius: true, n: 24, language: 'ka' }).then(d => ({ ok: true, now: Date.now(), l: (d.stopTimes || []).filter(x => !x.cancelled && !x.tripCancelled && x.place).map(x => ({ n: nice(x.routeShortName).slice(0, 8), h: nice(x.headsign), t: Date.parse(x.place.departure || x.place.arrival || ''), r: x.realTime ? 1 : 0, c: hex(x.routeColor), w: String(x.tripId || '') })).filter(x => x.t > 0) }));
    // сервис не ответил: какие маршруты идут через остановку, без минут; ответ живёт столько же, сколько обычный, чтобы не стучаться чаще
    const q = p.catch(async () => ({ ok: true, down: 1, now: Date.now(), l: g ? await this.pass(s).catch(() => []) : [] })); this.at.set(s, { t: now, p: q }); if (g) this.learn(s[0]).catch(() => {}); return J(await q);
  }
  // через какие маршруты идёт остановка: собираем по спискам остановок маршрутов, не больше 15 направлений в минуту; список не отдали, считаем по линии и через 6 часов пробуем снова, храним месяц
  learn(c) { const h = (this.lt = this.lt || {})[c]; if (CITY[c].still) return Promise.resolve(); if (h && h.t > Date.now() - 6e4) return h.p; const p = this.learn1(c); this.lt[c] = { t: Date.now(), p }; return p; }
  async learn1(c) {
    const C = CITY[c], r = (await this.city(c)).r || {}, v = this.via[c] = this.via[c] || await this.st.get('v' + c) || { t: Date.now(), d: {} }; if (Date.now() - v.t > 30 * DAY) { v.t = Date.now(); v.old = v.d; v.d = {}; }
    const q = Object.entries(r).flatMap(([k, x]) => (x[5] || []).map(d => [k, d])).filter(([, d]) => !v.d[d] || (v.d[d][2] && Date.now() - v.d[d][2] > 6 * 36e5)).sort((a, b) => (v.d[a[1]] ? 1 : 0) - (v.d[b[1]] ? 1 : 0)).slice(0, 15), S = (await this.city(c)).l; if (!q.length) return; let n = 0;
    const one = async () => { for (let x; (x = q.shift());) { const u = `${C.id}/routes/${encodeURIComponent(x[0])}/directions/${encodeURIComponent(x[1])}/`; try { const l = await gt(u + 'stops', { locale: 'ka' }); v.d[x[1]] = [x[0], l.map(s => String(s.id).split(':').pop())]; n++; } catch (e) { try { const a = await gt(u + 'shape', {}); v.d[x[1]] = [x[0], along(String(a.value || ''), a.precision || 5, S).map(s => s[0].slice(2)), Date.now()]; n++; } catch (e) {} } } };
    await Promise.all([one(), one(), one(), one()]); if (n) await this.st.put('v' + c, v);
  }
  async pass(s) {
    const c = s[0], id = s.slice(2); await this.learn(c).catch(() => {}); const v = this.via[c] || { d: {} }, r = (await this.city(c)).r || {}, has = d => new Set(Object.values(d || {}).filter(x => x[1].includes(id)).map(x => x[0])), k = new Set([...has(v.d), ...has(v.old)]);
    return [...k].filter(x => r[x]).map(x => { const w = r[x]; return { n: w[0], t: 0, r: 3, c: w[1], h: w[2], e: w[3], u: w[4], w: x.split(':').pop() }; }).sort((a, b) => a.n.localeCompare(b.n, 'ka', { numeric: true }));
  }
  // r: 0 по расписанию, 1 точное время, 2 примерно, сервис посчитал по месту автобуса
  async atGt(s) {
    const c = s[0], C = CITY[c], v = await this.city(c), S = s.slice(2); if (!v.l.some(x => x[0] === s)) return { ok: true, now: Date.now(), l: [] };
    if (C.still) return { ok: true, now: Date.now(), l: ((v.via || {})[s] || []).filter(k => (v.r || {})[k]).map(k => { const w = v.r[k]; return { n: /\s/.test(w[0]) ? '•' : w[0], t: 0, r: 3, c: w[1], h: w[2], e: w[3], u: w[4], w: k.split(':').pop() }; }).sort((a, b) => a.n.localeCompare(b.n, 'ka', { numeric: true })) };
    const d = await gt(`${C.id}/stops/${encodeURIComponent(C.p + S)}/arrivals`, { locale: 'ka', limit: 20 }), seen = new Set(), l = [], now = Date.now(), min = x => Math.round((Date.parse(x.expectedAt) - now) / 6e4);
    // стоящий в парке автобус сервис тоже считает едущим, и минуты у него не убывают: такие не показываем
    const hm = new Date(now + 4 * 36e5), late = hm.getUTCHours() * 60 + hm.getUTCMinutes(), night = late >= 1365 || late < 390, pack = {};
    for (const x of d.items || []) if (x.expectedAt && !x.realtime) { const k = x.routeId + min(x); pack[k] = (pack[k] || 0) + 1; }
    if (this.stay.size > 3000) for (const [k, v] of this.stay) if (now - v.at > 9e5) this.stay.delete(k);
    const parked = x => { if (!x.expectedAt || x.realtime) return false; const m = min(x), k = s + x.vehicleId; let v = this.stay.get(k); if (!v || m < v.m || now - v.at > 9e5) { v = { m, t: now }; this.stay.set(k, v); } v.at = now; return (m > 1 && now - v.t >= 18e4) || (night && pack[x.routeId + m] > 1); };
    for (const x of d.items || []) {
      const w = (v.r || {})[x.routeId], t = Date.parse(x.expectedAt || x.scheduledAt || ''), n = w ? w[0] : nice((x.headsign || {}).ka).slice(0, 8), r = x.realtime ? 1 : x.expectedAt ? 2 : 0, id = n + '|' + Math.round(t / 6e4);
      if (x.cancelled || !(t > 0) || !n || (r && d.stale) || parked(x) || seen.has(id)) continue; seen.add(id); l.push({ n, t, r, c: w ? w[1] : '', h: w ? w[2] : '', e: w ? w[3] : '', u: w ? w[4] : '', w: w ? String(x.routeId).split(':').pop() : '' });
    }
    return { ok: true, now, l: l.sort((a, b) => a.t - b.t) };
  }
  // общий потолок запросов в минуту: табло и линии считаем вместе
  may(k) { const now = Date.now(); this.last[k] = this.last[k].filter(t => now - t < 60000); if (this.last[k].length >= (k === 'g' ? 60 : 120)) return false; this.last[k].push(now); return true; }
  // полный путь маршрута: p линия (encoded polyline), k её точность, l остановки по порядку [id, имя по-грузински, по-английски, по-русски, широта, долгота]
  async way(s, w) {
    const g = /^[bko]:[\w-]{1,60}$/.test(s) && /^[\w-]{1,60}$/.test(w), t = !g && /^\d{1,2}:[\w-]{1,24}$/.test(s) && /^\d{8}_\d\d:\d\d_[\w:.-]{10,120}$/.test(w) && w.includes('_' + PRE); if (!g && !t) return J({ ok: false, e: 'bad' }, 400);
    const now = Date.now(), key = g ? s[0] + w : w, h = this.ways.get(key); let v = h && now - h.t < (h.v.some(x => x.ap) ? 36e5 : DAY) ? h.v : null;
    if (!v) { if (!this.may(g ? 'g' : 't')) return J({ ok: false, e: 'slow' }); v = g ? await this.wayGt(s[0], w) : await this.wayT(w); if (this.ways.size > 150) this.ways.delete(this.ways.keys().next().value); this.ways.set(key, { t: now, v }); }
    const fit = v.filter(d => d.l.some(x => x[0] === s)); return J({ ok: true, d: fit[0] || v[0] }); // у маршрута два направления: берём то, где есть эта остановка
  }
  async wayGt(c, w) {
    const S = (await this.city(c)).l;
    const C = CITY[c], r = Object.entries((await this.city(c)).r || {}).find(([k]) => k.split(':').pop() === w); if (!r) throw new Error('route');
    const u = d => `${C.id}/routes/${encodeURIComponent(r[0])}/directions/${encodeURIComponent(d)}/`;
    return Promise.all((r[1][5] || []).map(async d => { const [a, b] = await Promise.all([gt(u(d) + 'shape', {}), gt(u(d) + 'stops', { locale: 'ka' }).catch(() => null)]); if (!b) return { ap: 1, p: String(a.value || ''), k: a.precision || 5, l: along(String(a.value || ''), a.precision || 5, S).map(x => [x[0], x[2], x[3], x[7] || '', x[4], x[5]]) }; return { p: String(a.value || ''), k: a.precision || 5, l: b.map(x => { const n = x.name || {}; return [c + ':' + String(x.id).split(':').pop(), nice(n.ka || n.en), nice(n.en), nice(n.ru), r5(x.position.latitude), r5(x.position.longitude)]; }) }; }));
  }
  async wayT(w) {
    const d = await get('trip', { tripId: w, language: 'ka' }), L = (d.legs || [])[0]; if (!L || !L.legGeometry) throw new Error('trip'); const en = new Map(((await this.city('t')).l || []).map(x => [x[0], x[3]]));
    return [{ p: L.legGeometry.points, k: L.legGeometry.precision || 6, l: [L.from, ...(L.intermediateStops || []), L.to].map(x => { const id = String(x.stopId || '').replace(PRE, ''); return [id, nice(x.name), en.get(id) || '', '', r5(x.lat), r5(x.lon)]; }) }];
  }
}
