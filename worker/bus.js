// v28: автобусы Тбилиси. Данные: Transitous (transitous.org), открытый некоммерческий сервис; просим его редко: остановки раз в сутки, табло не чаще раза в 20 секунд
const API = 'https://api.transitous.org/api/v6/', UA = 'Kvela/14.5 (+https://github.com/zaqara-io/kvela)', PRE = 'ge-tbilisi-transport-company_', DAY = 864e5;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
const get = async (path, q) => { const r = await fetch(API + path + '?' + new URLSearchParams(q), { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('http' + r.status); return r.json(); };
const nice = s => String(s || '').replace(/""/g, '"').replace(/\s+/g, ' ').trim().slice(0, 90);

export async function busRoute(env, url, json) {
  if (!/^\/bus\/(stops|at)$/.test(url.pathname)) return json({ ok: false, e: 'path' }, 404);
  const r = await env.ROOMS.get(env.ROOMS.idFromName('__bus__')).fetch('https://bus' + url.pathname + url.search);
  return json(await r.json(), r.status);
}

export class Bus {
  constructor(st) { this.st = st; this.at = new Map(); this.run = null; this.last = []; }
  async handle(url) { try { return url.pathname === '/bus/stops' ? await this.stops() : await this.board(url.searchParams.get('s') || ''); } catch (e) { return J({ ok: false, e: 'net' }); } }
  async stops() {
    if (!this.l) this.l = await this.st.get('l');
    if (!this.l || Date.now() - this.l.t > DAY) {
      if (!this.run) this.run = this.load().finally(() => { this.run = null; });
      if (!this.l) await this.run; else this.run.catch(() => {}); // есть вчерашние: отдаём сразу, новые придут следом
    }
    return J({ ok: true, t: this.l.t, l: this.l.l });
  }
  async load() {
    const q = { min: '41.58,44.60', max: '41.90,45.06' }, ka = await get('map/stops', { ...q, language: 'ka' }), en = new Map((await get('map/stops', { ...q, language: 'en' })).map(s => [s.stopId, s.name]));
    // [номер в базе, номер на табличке, имя по-грузински, имя по-английски, широта, долгота, вид: 0 автобус, 1 метро, 2 канатная дорога]
    const l = ka.filter(s => String(s.stopId).startsWith(PRE)).map(s => { const a = nice(s.name), b = nice(en.get(s.stopId)); return [s.stopId.slice(PRE.length), s.stopCode || '', a, b === a ? '' : b, Math.round(s.lat * 1e5) / 1e5, Math.round(s.lon * 1e5) / 1e5, (s.modes || []).includes('SUBWAY') ? 1 : (s.modes || []).includes('AERIAL_LIFT') ? 2 : 0]; });
    if (l.length < 500) throw new Error('few'); this.l = { t: Date.now(), l }; await this.st.put('l', this.l);
  }
  async board(s) {
    if (!/^\d{1,2}:[\w-]{1,24}$/.test(s)) return J({ ok: false, e: 'bad' }, 400);
    const now = Date.now(), h = this.at.get(s); if (h && now - h.t < 20000) return J(await h.p);
    this.last = this.last.filter(t => now - t < 60000); if (this.last.length >= 120) return J(h ? await h.p : { ok: false, e: 'slow' }); this.last.push(now); // общий потолок, чтобы не нагружать чужой сервис
    if (this.at.size > 400) for (const [k, v] of this.at) if (now - v.t > 60000) this.at.delete(k);
    const p = get('stoptimes', { stopId: PRE + s, radius: 1, exactRadius: true, n: 24, language: 'ka' }).then(d => ({ ok: true, now: Date.now(), l: (d.stopTimes || []).filter(x => !x.cancelled && !x.tripCancelled && x.place).map(x => ({ n: nice(x.routeShortName).slice(0, 8), h: nice(x.headsign), t: Date.parse(x.place.departure || x.place.arrival || ''), r: x.realTime ? 1 : 0, c: /^[0-9a-f]{6}$/i.test(x.routeColor || '') ? x.routeColor : '' })).filter(x => x.t > 0) }));
    this.at.set(s, { t: now, p }); p.catch(() => this.at.delete(s)); return J(await p);
  }
}
