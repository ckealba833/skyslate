/* SkySlate EFB, the 737 and 777 tablet - by Ridgeback.
 * Adds apps to PMDG's own tablet at run time. Contains no PMDG code.
 * Parts of the LIDO chart code are used under the MIT License: see LICENSES.txt. */
var SKY = { v: '__VERSION__', apps: {}, order: [], S: 1, gs: {} };
var CFG = window.SKYSLATE_CONFIG || { family: '777', base: '/Pages/VCockpit/Instruments/SkySlate777' };
var USER = window.SKYSLATE_USER || { wallpapers: [], checklists: [], liveries: {} };
SKY.cfg = CFG;
function log() { try { console.log.apply(console, ['[SkySlate]'].concat([].slice.call(arguments))); } catch (e) { } }
function safe(fn, d) { try { var r = fn(); return r === undefined ? d : r; } catch (e) { return d; } }
function esc(s) { return ('' + (s === null || s === undefined ? '' : s)).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
/* SimBrief's JSON gives {} for an empty value */
function str(v) { return (v === null || v === undefined || typeof v === 'object') ? '' : ('' + v).trim(); }
function num(v) { var n = parseFloat(typeof v === 'object' ? NaN : v); return isFinite(n) ? n : null; }
function arr(v) { return Array.isArray(v) ? v : (v && typeof v === 'object' && Object.keys(v).length ? [v] : []); }
function pad(n, l) { n = '' + n; while (n.length < (l || 2)) { n = '0' + n; } return n; }
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
/* every px in our markup is designed on a 1440 wide screen */
function px(s) { return s.replace(/(-?\d*\.?\d+)px/g, function (m, n) { return (+(n * SKY.S).toFixed(2)) + 'px'; }); }
function fpx(s) { var k = SKY.S * (Store.get('big', false) ? 1.18 : 1); return s.replace(/font-size:\s*(\d*\.?\d+)px/g, function (m, n) { return 'font-size:' + (+(n * k).toFixed(2)) + 'PX'; }); }
function H(s) { return px(fpx(s)).replace(/PX/g, 'px'); }
/* width and height stand in the tag as well: the sim's browser does not always follow the style */
function ic(n, s, st) { var i = window.SKYSLATE_ICONS && SKYSLATE_ICONS[n], z = (s || 28) + 'px'; if (!i) { log('icon missing', n); return ''; } return '<svg class="ic" viewBox="0 -960 960 960" width="' + z + '" height="' + z + '" style="width:' + z + ';height:' + z + ';' + (st || '') + '"><path d="' + i + '"/></svg>'; }
/* 12345 -> 12,345. The sim's own number formatting leaves the commas out */
function tn(n) { return n === null || n === undefined || !isFinite(n) ? '--' : ('' + Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/* ---------- storage (PMDG's own store, so it survives restarts) ----------
   The 737 and the 777 each keep their own settings. What was saved before they were separate is taken over once,
   except what belongs to one flight. */
var Store = {
    mem: {}, pre: 'skyslate' + CFG.family + '-', flight: /^(log|leg|ticks|notes|seen|skip|pinned|tr|open|plan|ink-|fl-|tech)/,
    get: function (k, d) {
        if (k in this.mem) { return this.mem[k]; }
        var s = this, v = safe(function () { return DataStoreWrapper.get(s.pre + k); });
        if ((v === undefined || v === null || v === '') && !this.flight.test(k)) { v = safe(function () { return DataStoreWrapper.get('skyslate-' + k); }); if (v !== undefined && v !== null && v !== '') { safe(function () { DataStoreWrapper.add(s.pre + k, v); }); } }
        if (v === undefined || v === null || v === '') { return d; }
        try { v = JSON.parse(v); } catch (e) { return d; }
        this.mem[k] = v; return v;
    },
    set: function (k, v) { this.mem[k] = v; safe(function () { DataStoreWrapper.add(Store.pre + k, JSON.stringify(v)); }); },
    /* long values are split, the sim store is meant for short strings */
    setBig: function (k, v) {
        var s = JSON.stringify(v), n = Math.ceil(s.length / 2000), old = this.get(k + '-n', 0), i;
        for (i = 0; i < n; i++) { this.set(k + '-' + i, s.substr(i * 2000, 2000)); }
        for (; i < old; i++) { this.set(k + '-' + i, ''); }
        this.set(k + '-n', n);
    },
    getBig: function (k) {
        var n = this.get(k + '-n', 0), s = '', i;
        if (!n) { return null; }
        for (i = 0; i < n; i++) { s += this.get(k + '-' + i, ''); }
        return safe(function () { return JSON.parse(s); }, null);
    }
};

/* ---------- units follow PMDG's own settings ---------- */
var U = {
    s: function (k, d) { return ('' + safe(function () { return Settings[k + '_unit']; }, d)).toLowerCase(); },
    kg: function () { return this.s('weight', 'kg') !== 'lb'; },
    /* always the exact figure, never rounded to tonnes */
    wtN: function (kg) { return kg === null || kg === undefined || !isFinite(kg) ? '--' : tn(this.kg() ? kg : kg * 2.20462); },
    wtU: function () { return this.kg() ? 'kg' : 'lb'; },
    wt: function (kg) { return this.wtN(kg) + ' ' + this.wtU(); },
    alt: function (ft) { return ft === null || ft === undefined ? '--' : this.s('altitude', 'ft') === 'm' ? tn(ft * 0.3048) + ' m' : tn(ft) + ' ft'; },
    len: function (m) { return m === null || m === undefined ? '--' : this.s('length', 'm') === 'ft' ? tn(m * 3.28084) + ' ft' : tn(m) + ' m'; },
    temp: function (c) { return c === null || c === undefined ? '--' : this.s('temperature', 'c') === 'f' ? Math.round(c * 1.8 + 32) + ' °F' : Math.round(c) + ' °C'; },
    pres: function (h) { return h === null || h === undefined ? '--' : this.s('pressure', 'hpa') === 'inhg' ? (h * 0.02953).toFixed(2) + ' inHg' : Math.round(h) + ' hPa'; },
    dist: function (nm) { return nm === null || nm === undefined ? '--' : this.s('distance', 'nm') === 'km' ? tn(nm * 1.852) + ' km' : tn(nm) + ' nm'; }
};
function hm(sec) { if (sec === null || sec === undefined || !isFinite(sec)) { return '--:--'; } sec = ((Math.round(sec / 60) * 60) % 86400 + 86400) % 86400; return pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec % 3600 / 60)); }
function dur(sec) { if (sec === null || !isFinite(sec)) { return '--'; } var m = Math.max(0, Math.round(sec / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad(m % 60); }
function deg3(d) { d = Math.round((d % 360 + 360) % 360); return pad(d === 0 ? 360 : d, 3); }

/* ---------- geography ---------- */
var Geo = {
    R: 3440.065, r: Math.PI / 180,
    dist: function (a, b, c, d) { var r = this.r, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * this.R * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y))); },
    brg: function (a, b, c, d) { var r = this.r, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r); return (Math.atan2(y, x) / r + 360) % 360; }
};

/* ---------- live aircraft data ---------- */
var Sim = {
    d: {}, prev: {},
    v: function (n, u) { return safe(function () { return SimVar.GetSimVarValue(n, u); }, null); },
    n: function (n, u) { var x = this.v(n, u); return typeof x === 'number' && isFinite(x) ? x : null; },
    pos: function () { var d = this.d; d.lat = this.n('PLANE LATITUDE', 'degrees'); d.lon = this.n('PLANE LONGITUDE', 'degrees'); d.hdg = this.n('PLANE HEADING DEGREES TRUE', 'degrees') || 0; return d; },
    read: function () {
        var d = this.d; this.prev = Object.assign({}, d); this.pos();
        d.gs = this.n('GROUND VELOCITY', 'knots') || 0; d.alt = this.n('PLANE ALTITUDE', 'feet'); d.agl = this.n('PLANE ALT ABOVE GROUND', 'feet');
        d.vs = this.n('VERTICAL SPEED', 'feet per minute') || 0; d.ground = !!this.n('SIM ON GROUND', 'bool');
        d.zulu = this.n('E:ZULU TIME', 'seconds') || 0; d.local = this.n('E:LOCAL TIME', 'seconds') || 0;
        d.day = this.n('E:ZULU DAY OF MONTH', 'number'); d.month = this.n('E:ZULU MONTH OF YEAR', 'number'); d.year = this.n('E:ZULU YEAR', 'number');
        d.tod = this.n('E:TIME OF DAY', 'enum'); d.rate = this.n('E:SIMULATION RATE', 'number') || 1;
        var f = this.n('FUEL TOTAL QUANTITY WEIGHT', 'pounds'); d.fuel = f === null ? null : f * 0.453592;
        d.wdir = this.n('AMBIENT WIND DIRECTION', 'degrees'); d.wspd = this.n('AMBIENT WIND VELOCITY', 'knots');
        d.eng = !!(this.n('GENERAL ENG COMBUSTION:1', 'bool') || this.n('GENERAL ENG COMBUSTION:2', 'bool')); d.brake = !!this.n('BRAKE PARKING POSITION', 'bool'); d.ias = this.n('AIRSPEED INDICATED', 'knots') || 0;
        return d;
    }
};

/* ---------- which aircraft is this, and is a plan meant for it ---------- */
/* ---------- whose records these are ----------
   The logbook, the technical log and the flight reports belong to one aircraft type in one livery. Another livery has its own */
var Liv = {
    F: ['LIVERY NAME', 'LIVERY FOLDER', 'TITLE'], read: function () { return this.F.map(function (k) { return str(Sim.v(k, 'string')).trim(); }); },
    name: function () { return this.read().filter(Boolean)[0] || ''; },
    tag: function (t) { var h = 5381, i; for (i = 0; i < t.length; i++) { h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; } return h.toString(36); },
    id: function () { return variant() + '|' + this.name().toLowerCase(); }, key: function (k) { return k + '-' + this.tag(this.id()); },
    /* another livery or type without a restart of the tablet: seen twice, five seconds apart. A name that only comes late is not another livery */
    swap: function () { var n = [variant()].concat(this.read()), o = this.was, d; if (!o) { this.was = n; return false; } d = n.some(function (x, i) { return x && o[i] && x !== o[i]; }); if (!d) { this.was = n.map(function (x, i) { return x || o[i]; }); this.dif = 0; return false; } if (++this.dif < 2) { return false; } this.was = n; this.dif = 0; return true; }, dif: 0,
    book: function () { this.claim(); return Store.getBig(this.key('book')) || []; }, setBook: function (l) { Store.setBig(this.key('book'), l); },
    /* flights from the time when all liveries shared one logbook go to the livery of that airline, once */
    claim: function () {
        var c = Look.airline().split('_')[0], k = this.key('bkc'), l; if (!c || Store.get(k, 0)) { return; } l = Store.getBig('book') || []; Store.set(k, 1); if (!l.length) { return; }
        var v = variant(), m = l.filter(function (x) { return x.ac && ('' + x.ac).toUpperCase().replace(/\/+$/, '') === v && ('' + (x.no || '')).toUpperCase().indexOf(c) === 0; }); if (!m.length) { return; }
        Store.setBig(this.key('book'), (Store.getBig(this.key('book')) || []).concat(m)); Store.setBig('book', l.filter(function (x) { return m.indexOf(x) < 0; }));
    }
};
function variant() { return ('' + (window.pmdg_tablet_path || '')).replace(/\/+$/, '').replace(/^.*pmdg-/i, '').toUpperCase(); }
var TYPES = { '737-600': 'B736', '737-700': 'B737', '737-800': 'B738', '737-900': 'B739', '777-200ER': 'B772', '777-200LR': 'B77L', '777-300ER': 'B77W', '777F': 'B77F' };
/* returns a sentence for the pilot when the plan is for another type, or null when it fits */
function misfit(o) {
    var a = (o && o.aircraft) || {}, code = str(a.icaocode || a.icao_code).toUpperCase(), base = str(a.base_type).toUpperCase(), name = str(a.name), v = variant(), want = TYPES[v]; if (!want || (!code && !base)) { return null; }
    var fr = code === 'B77F' || base === 'B77F' || /777-?\s?F\b|777-?200F|freight/i.test(name), ok = want === 'B77F' ? fr || (code === 'B77L' && !name) : want === 'B77L' ? code === 'B77L' && !fr : code === want || (!code && base === want); if (ok) { return null; }
return 'This SimBrief plan is for another aircraft (' + esc(name || code || base) + (name && code ? ', ' + esc(code) : '') + '). You are flying the ' + esc(v) + ', so nothing was loaded. In SimBrief, choose the ' + esc(v) + ' (' + want + '), generate the plan again, then load it here.';
}
/* the live state PMDG's ground screens use */
/* The answer holds everything about the aircraft, and making it costs the sim time. So however often this is asked for, PMDG hears
   it once in 2.6 seconds at most, or once in 1.2 when something was just tapped */
SKY.query = function (soon) { var n = Date.now(), w = (soon === true ? 1200 : 2600) - (n - (SKY.qa || 0)); if (w > 0) { if (!SKY.qt) { SKY.qt = setTimeout(function () { SKY.qt = null; SKY.query(true); }, w + 20); } return; } SKY.qa = n; plane({ message_tag: 'query_state', data: { request: 'yes' } }); };
/* PMDG keeps units and accounts in one place for all its aircraft. SkySlate remembers them for this family and puts them back at the start. */
var Prefs = {
    keys: ['weight_unit', 'distance_unit', 'altitude_unit', 'length_unit', 'temperature_unit', 'pressure_unit', 'speed_unit', 'airspeed_unit', 'simbrief_id', 'atc_network', 'hoppie_id', 'sayintentions_id', 'start_screen_on'],
    val: function (k) { return safe(function () { return Settings[k]; }); },
    /* what was typed in the SkySlate app on the PC: taken once, so it can still be changed here */
    pc: function () { var P = window.SKYSLATE_PILOT || {}; [['sb', 'simbrief_id'], ['wt', 'weight_unit']].forEach(function (x) { var v = P[x[0]]; if (v && Store.get('pc-' + x[0], '') !== v) { Store.set('pc-' + x[0], v); Store.set('ps-' + x[1], v); } }); },
    start: function () { this.pc(); var ch = false, acc = false, s = this; this.keys.forEach(function (k) { var own = Store.get('ps-' + k, null), v = s.val(k); if (own === null) { if (v !== undefined && v !== null) { Store.set('ps-' + k, v); } } else if ('' + own !== '' + v) { safe(function () { Settings.updateSetting(k, own); }); ch = true; if (/_id$|network/.test(k)) { acc = true; } } }); if (ch) { safe(function () { bus().getPublisher().pub('prefs_saved', true); }); } return acc; },
    set: function (k, v) { Store.set('ps-' + k, v); safe(function () { Settings.updateSetting(k, v); }); }
};
function setUnit(k, v) { Prefs.set(k + '_unit', v); safe(function () { bus().getPublisher().pub('prefs_saved', true); }); }

/* ---------- the wind a runway may have ----------
   Crosswind: the most Boeing has demonstrated, 33 kt for a 737 with winglets, 36 without, 38 for the 777. Tailwind: 10 kt. Airlines
   often use less, so the pilot can set both. One judge for every page: 0 good, 1 careful, 2 over the limit. */
var Lim = {
    std: function () { return { c: CFG.family === '777' ? 38 : variant() === '737-600' ? 36 : 33, t: 10 }; },
    get: function () { var s = this.std(), o = Store.get('lim', {}); return { c: o.c || s.c, t: o.t || s.t }; },
    set: function (k, v) { var o = Object.assign({}, Store.get('lim', {})); if (v) { o[k] = v; } else { delete o[k]; } Store.set('lim', o); },
    judge: function (c) {
        if (!c) { return null; } var L = this.get(), t = -Math.min(c.head, c.gh), x = Math.max(c.cross, c.gc);
        if (x > L.c) { return { l: 2, why: 'Crosswind ' + x + ' kt, limit ' + L.c }; } if (t > L.t) { return { l: 2, why: 'Tailwind ' + t + ' kt, limit ' + L.t }; }
        if (x > L.c * 0.75) { return { l: 1, why: 'Crosswind ' + x + ' kt, close to the limit of ' + L.c }; } if (t >= 3) { return { l: 1, why: 'Tailwind ' + t + ' kt' }; } return { l: 0, why: '' };
    },
    col: ['background:var(--gc);color:var(--ogc)', 'background:var(--wc);color:var(--owc)', 'background:var(--bc);color:var(--obc)'], ic: ['thumb_up', 'warning', 'block'], cls: ['good', 'warn', 'bad'],
    /* best first */
    sort: function (a, b) { var x = Lim.judge(a.c), y = Lim.judge(b.c); return (x ? x.l : 0) - (y ? y.l : 0) || (b.c ? b.c.head : 0) - (a.c ? a.c.head : 0) || (b.r || b).len - (a.r || a).len; }
};

/* ---------- SimBrief plan, progress and automatic log ---------- */
var Plan = {
    p: null, ofp: null, at: 0,
    build: function (o) {
        var u = str(o.params && o.params.units).indexOf('kg') === 0 ? 1 : 0.453592, w = function (v) { v = num(v); return v === null ? null : v * u; };
        var ap = function (a) { a = a || {}; return { icao: str(a.icao_code), iata: str(a.iata_code), name: str(a.name), lat: num(a.pos_lat), lon: num(a.pos_long), elev: num(a.elevation) || 0, rwy: str(a.plan_rwy), ta: num(a.trans_alt), tl: num(a.trans_level), metar: str(a.metar), taf: str(a.taf) }; };
        var t = o.times || {}, g = o.general || {}, f = o.fuel || {}, wt = o.weights || {}, off = num(t.est_off), dep = ap(o.origin), arrv = ap(o.destination), fx = [], cum = 0, la = dep.lat, lo = dep.lon;
        fx.push({ id: dep.icao, lat: dep.lat, lon: dep.lon, via: dep.rwy ? 'RWY ' + dep.rwy : '', st: 'SID', alt: dep.elev, t: 0, f: w(f.plan_takeoff) || w(f.plan_ramp), d: 0, k: 'apt' });
        var seen = false;
        arr(o.navlog && o.navlog.fix).forEach(function (x) {
            var a = num(x.pos_lat), b = num(x.pos_long); if (a === null || b === null) { return; }
            cum += Geo.dist(la, lo, a, b); la = a; lo = b; var id = str(x.ident), proc = str(x.is_sid_star) === '1'; if (!proc) { seen = true; }
            var fir = x.fir_crossing && arr(x.fir_crossing.fir)[0];
            fx.push({ id: id === 'TOC' ? 'Top of climb' : id === 'TOD' ? 'Top of descent' : id, n: str(x.name), lat: a, lon: b, via: str(x.via_airway) || 'DCT', st: proc ? (seen ? 'STAR' : 'SID') : 'ENR', alt: num(x.altitude_feet), t: num(x.time_total), f: w(x.fuel_plan_onboard), d: cum, mora: num(x.mora), gh: num(x.ground_height), tas: num(x.true_airspeed), wl: proc ? undefined : arr(x.wind_data && x.wind_data.level).map(function (l) { return [num(l.altitude), num(l.wind_dir), num(l.wind_spd)]; }).filter(function (l) { return l[0] >= 24000 && l[0] <= 46000 && l[2] !== null; }), fr: str(x.frequency), wd: num(x.wind_dir), ws: num(x.wind_spd), k: id === 'TOC' ? 'toc' : id === 'TOD' ? 'tod' : id === arrv.icao ? 'apt' : 'fix', fir: fir ? str(fir.fir_icao) : '' });
        });
        var last = fx[fx.length - 1];
        if (last.id !== arrv.icao && arrv.lat !== null) { cum += Geo.dist(la, lo, arrv.lat, arrv.lon); fx.push({ id: arrv.icao, lat: arrv.lat, lon: arrv.lon, via: 'APP', st: 'STAR', alt: arrv.elev, t: num(t.est_on) && off ? num(t.est_on) - off : last.t, f: w(f.plan_landing), d: cum, k: 'apt' }); }
        return {
            key: str(o.params && o.params.request_id) || dep.icao + arrv.icao + str(o.params && o.params.time_generated), gen: num(o.params && o.params.time_generated), airac: str(o.params && o.params.airac),
            cs: str(o.atc && o.atc.callsign), no: str(g.icao_airline) + str(g.flight_number), al: str(g.icao_airline), reg: str(o.aircraft && o.aircraft.reg), type: str(o.aircraft && o.aircraft.icaocode), base: str(o.aircraft && o.aircraft.base_type), acn: str(o.aircraft && o.aircraft.name),
            dep: dep, arr: arrv, alt: arr(o.alternate).map(ap), fx: fx, dist: cum, off: off, out: num(t.est_out), on: num(t.est_on), inn: num(t.est_in), fl: num(g.initial_altitude), ci: str(g.costindex), route: str(g.route), wind: deg3(+str(g.avg_wind_dir) || 0) + ' at ' + (+str(g.avg_wind_spd) || 0) + ' kt',
            sid: str(g.sid_ident) || (fx[1] && fx[1].st === 'SID' ? fx[1].via : ''), star: str(g.star_ident) || (function () { for (var i = fx.length - 2; i > 0; i--) { if (fx[i].st === 'STAR') { return fx[i].via; } } return ''; })(),
            fuel: { ramp: w(f.plan_ramp), to: w(f.plan_takeoff), land: w(f.plan_landing), trip: w(f.enroute_burn), cont: w(f.contingency), alt: w(f.alternate_burn), res: w(f.reserve), extra: w(f.extra), taxi: w(f.taxi), etops: w(f.etops) },
            wt: { zfw: w(wt.est_zfw), mzfw: w(wt.max_zfw), tow: w(wt.est_tow), mtow: w(wt.max_tow), lw: w(wt.est_ldw), mlw: w(wt.max_ldw), pax: str(wt.pax_count_actual) || str(wt.pax_count), cargo: w(wt.cargo) },
            etops: this.etops(o.etops), imp: this.imp(o.impacts, w), oew: w(wt.oew), xml: str(o.params && o.params.xml_file)
        };
    },
    /* SimBrief's own figures for flying higher or lower: [feet, extra fuel in kg, extra seconds, first level] */
    imp: function (o, w) { return [-6000, -4000, -2000, 2000, 4000, 6000].map(function (d) { var x = o && o[(d < 0 ? 'minus_' : 'plus_') + Math.abs(d) + 'ft'], b = x && typeof x === 'object' ? w(x.burn_difference) : null; return b === null ? null : [d, b, num(x.time_difference) || 0, num(x.initial_fl)]; }).filter(Boolean); },
    etops: function (e) {
        if (!e || !Object.keys(e).length) { return null; }
        var P = function (x, l) { return x && num(x.pos_lat) !== null ? { l: l, lat: num(x.pos_lat), lon: num(x.pos_long), t: num(x.elapsed_time), a: str(x.icao_code) } : null; }, o = [];
        o.push(P(e.entry, 'Entry')); arr(e.equal_time_point).forEach(function (x, i) { var q = P(x, 'ETP ' + (i + 1)); if (q) { q.d = arr(x.div_airport).map(function (y) { return str(y.icao_code); }).join(' / '); } o.push(q); }); o.push(P(e.exit, 'Exit'));
        return { rule: str(e.rule), pts: o.filter(Boolean), apt: arr(e.suitable_airport).map(function (x) { return { icao: str(x.icao_code), name: str(x.name), lat: num(x.pos_lat), lon: num(x.pos_long), from: num(x.suitability_start), to: num(x.suitability_end) }; }) };
    },
    load: function (o) {
        var no = misfit(o); if (no) { dialog('Wrong aircraft', no); return; }
        var np; try { np = this.build(o); } catch (e) { log('plan failed', e && e.stack || e); toast('This SimBrief plan could not be read.', 'warning'); return; }
        var same = this.p && this.p.key === np.key; this.ofp = o; this.p = np;
        if (!same) { this.log = {}; this.leg = 0; Store.set('log', {}); Store.set('leg', 0); Store.set('notes', {}); Store.set('tr', []); flightReset(); this.warned = {}; }
        Store.setBig('plan', np);
        if (np.xml) { var r = Store.get('recent', []).filter(function (x) { return x.xml !== np.xml; }); r.unshift({ xml: np.xml, t: np.dep.icao + ' to ' + np.arr.icao, no: np.no, gen: np.gen }); Store.set('recent', r.slice(0, 8)); }
        this.progress(); emit('plan'); toast(np.dep.icao + ' to ' + np.arr.icao + ' loaded', 'check_circle');
        if (Sim.d.ground && Sim.d.lat && np.dep.lat !== null && Geo.dist(Sim.d.lat, Sim.d.lon, np.dep.lat, np.dep.lon) > 12) { notify('You are not at ' + np.dep.icao + ', where this plan starts', 'warning'); }
    },
    resume: function () { var p = Store.getBig('plan'); if (p && p.fx && !misfit({ aircraft: { icaocode: p.type, base_type: p.base, name: p.acn } })) { this.p = p; this.log = Store.get('log', {}); this.leg = Store.get('leg', 0); } },
    log: {}, leg: 0, now: null, warned: {},
    fetch: function (xml) {
        var self = this, id = str(safe(function () { return Settings.simbrief_id; }));
        if (!xml && (!id || id === 'NONE')) { dialog('SimBrief is not set up', 'Open Settings from the Home Screen and enter your SimBrief alias.'); return; }
        if (this.busy) { return; } this.busy = true; this.asked = true; emit('plan'); toast('Loading from SimBrief', 'sync');
        var done = function (o) { self.busy = false; if (o && o.origin) { var no = misfit(o); if (no) { emit('plan'); dialog('Wrong aircraft', no); return; } var b = bus(); if (b) { safe(function () { b.getPublisher().pub('simbrief_data', o); }); } if (self.ofp !== o) { self.load(o); } } else { emit('plan'); dialog('Plan not loaded', 'SimBrief did not return a flight plan. Check your alias in Settings, and that a plan has been generated.'); } };
        var u = xml ? 'https://www.simbrief.com/ofp/flightplans/xml/' + xml.replace(/^.*\//, '') : 'https://www.simbrief.com/api/xml.fetcher.php?username=' + encodeURIComponent(id.toLowerCase()) + '&json=1';
        http(u, function (e, t) {
            if (e) { self.busy = false; emit('plan'); dialog('Could not reach SimBrief', self.p ? 'Your last plan is still loaded. Check your internet connection and try again.' : 'Check your internet connection and try again.'); return; }
            done(safe(function () { return xml ? xmlToObj(t) : JSON.parse(t); }, null));
        });
    },
    /* position along the route, times and fuel for everything ahead */
    progress: function () {
        var p = this.p, d = Sim.d; this.now = null; if (!p || d.lat === null || d.lat === undefined) { return null; }
        var fx = p.fx, best = null, i, L, a, b, x, y, k;
        for (i = Math.max(0, this.leg); i < fx.length - 1 && i <= this.leg + 6; i++) {
            a = fx[i]; b = fx[i + 1]; L = b.d - a.d; k = Math.cos(d.lat * Geo.r); var bx = (b.lon - a.lon) * k, by = b.lat - a.lat, n = bx * bx + by * by, f = n ? (((d.lon - a.lon) * k) * bx + (d.lat - a.lat) * by) / n : 1;
            x = a.lon + (b.lon - a.lon) * clamp(f, 0, 1); y = a.lat + (b.lat - a.lat) * clamp(f, 0, 1); var off = Geo.dist(d.lat, d.lon, y, x);
            if (!best || off < best.off - 0.2) { best = { i: i, f: clamp(f, 0, 1), off: off, d: a.d + L * clamp(f, 0, 1) }; }
        }
        if (!best) { best = { i: fx.length - 1, f: 1, off: 0, d: p.dist }; }
        if (d.ground && this.leg === 0) { best = { i: 0, f: 0, off: best.off, d: 0 }; }
        var fa = fx[best.i], fb = fx[Math.min(best.i + 1, fx.length - 1)], mix = function (q) { return fa[q] === null || fb[q] === null ? null : fa[q] + (fb[q] - fa[q]) * best.f; };
        var z = d.zulu, pt = mix('t'), pf = mix('f'), fly = !d.ground && this.log[0], base = fly ? z - pt : (p.off !== null ? p.off % 86400 : z), tod = null;
        for (i = 1; i < fx.length; i++) { if (fx[i].k === 'tod') { tod = fx[i]; } }
        if (!tod) { tod = { d: p.dist - ((p.fl || 35000) - p.arr.elev) / 318 - 8 }; tod.t = null; for (i = 1; i < fx.length; i++) { if (fx[i].d >= tod.d) { a = fx[i - 1]; b = fx[i]; tod.t = a.t + (b.t - a.t) * (tod.d - a.d) / Math.max(.1, b.d - a.d); break; } } }
        var dF = fly && d.fuel !== null && pf !== null ? d.fuel - pf : fly ? 0 : this.extra(), res = (p.fuel.alt || 0) + (p.fuel.res || 0), K = fly ? this.trend(pf) : 1, land = fly && d.fuel !== null && pf !== null ? d.fuel - (pf - fx[fx.length - 1].f) * K : fx[fx.length - 1].f + dF;
        /* The plan's times for what is left, stretched by how fast you really go over the ground. Only in the cruise, and only up to the top of descent */
        var L0 = fb.d - fa.d, T0 = fb.t - fa.t, hi = Math.max(fa.alt || 0, fb.alt || 0) > (p.fl || 35000) * 0.8, tt = tod.t || 0; if (!fly) { this.sp = null; } else if (hi && L0 > 15 && T0 > 90 && d.gs > 250 && Math.abs(d.vs) < 400) { var sr = clamp(L0 / T0 * 3600 / d.gs, 0.8, 1.25); this.sp = this.sp ? this.sp + (sr - this.sp) * 0.08 : sr; }
        var K2 = this.sp && pt < tt ? this.sp - 1 : 0, more = function (t) { return K2 ? Math.max(0, Math.min(t, tt) - pt) * K2 : 0; }, end = fx[fx.length - 1].t;
        this.now = {
            leg: best.i, f: best.f, off: best.off, d: best.d, togo: Math.max(0, p.dist - best.d), next: fb, nextD: Math.max(0, fb.d - best.d), nextT: Math.max(0, fb.t - pt + more(fb.t)), fly: !!fly, dF: dF, k: K, land: land, res: res, margin: land - res, planLand: fx[fx.length - 1].f, pf: pf,
            eta: base + end + more(end), sp: K2 ? this.sp : 1, tod: tod, todD: tod.d - best.d, todT: tod.t - pt, late: fly && p.off !== null ? wrap(base + more(end) - p.off % 86400) : 0,
            etaAt: function (j) { return base + fx[j].t + more(fx[j].t); }, efob: function (j) { return fly && d.fuel !== null && pf !== null ? d.fuel - (pf - fx[j].f) * K : fx[j].f + dF; }
        };
        /* the descent, with the wind on the way down */
        var N = this.now, td = N.togo, D = Desc.get(p, d, fly, tod), a0 = d.alt || 0, to = td > 24 ? td - 12 : 0;
        N.todD = td - D.tod; N.wind = D.tail; N.shift = D.tod - D.still; if (fly) { N.todT = N.todD / Math.max(d.gs, 200) * 3600; }
        N.path = a0 - Math.min(D.top, Desc.alt(td)); N.need = td > 1 && d.gs > 60 ? Math.min(0, (Desc.alt(to) - a0) / ((td - to) / d.gs * 60)) : 0;
        return this.now;
    },
    /* The one place for weights, in kg. z: without fuel, g: now. On the ground they are PMDG's own, which follow the loading. In the air PMDG's
       gross weight does not always follow the fuel, so there it is the weight without fuel plus the fuel aboard */
    mass: function () {
        var d = Sim.d, f = d.fuel, lb = function (v) { v = Sim.n(v, v[1] === ':' ? 'number' : 'pounds'); return v > 1000 ? v * 0.453592 : null; }, z = lb('L:ZFW_Lvar'), g = lb('L:GW_Lvar'), tw, s; if (f === null || f === undefined) { return { z: z, g: g }; }
        if (d.ground) { return { z: z || (g ? g - f : null), g: g || (z ? z + f : null) }; } tw = lb('TOTAL WEIGHT'); s = tw ? tw - f : g ? g - f : null; if (!z || (tw && Math.abs(z - s) > s * 0.03)) { z = s; } return { z: z, g: z ? z + f : null };
    },
    gwLb: function () { var g = this.mass().g; return g ? g / 0.453592 : null; },
    /* the captain's extra fuel counts everywhere, not only on the page where it is signed */
    extra: function () { return Store.get('fl-fin', {}).add || 0; }, ramp: function () { return this.p ? (this.p.fuel.ramp || 0) + this.extra() : 0; }, rampN: function () { return this.extra() ? 'Final ' : 'Plan '; },
    /* the planned weights at takeoff and landing, with that extra fuel */
    tow: function () { return this.p ? (this.p.wt.tow || 0) + this.extra() : 0; }, lw: function () { return this.p ? (this.p.wt.lw || 0) + this.extra() : 0; },
    /* the fuel you take off with: what is aboard, less the taxi fuel while the engines are still off */
    toFuel: function () { var d = Sim.d; return Math.max(0, (d.fuel || 0) - (d.ground && !d.eng && !this.log[0] && this.p ? this.p.fuel.taxi || 0 : 0)); },
    /* is everything aboard for this flight, so that the aircraft counts and no longer the plan */
    loaded: function () { var p = this.p, d = Sim.d, z = this.mass().z; return !!p && !!z && d.fuel > (p.fuel.trip || 0) && !!(d.eng || Store.get('fl-ls', {}).s || (z >= p.wt.zfw * 0.97 && d.fuel >= this.ramp() * 0.9)); },
    /* the weight you take off with: the plan's until everything is aboard, then the aircraft's own without the taxi fuel */
    aboard: function () { var z = this.mass().z; return z ? z + this.toFuel() : null; }, tkWt: function () { return this.p && Sim.d.ground && !this.log[0] ? this.loaded() ? this.aboard() : this.tow() : this.mass().g; },
    /* what the aircraft would land with as it stands, for the pages that show what is aboard */
    asLoaded: function () { var z = this.mass().z; return this.p && Sim.d.ground && !this.log[0] && z ? z + Math.max(0, this.toFuel() - (this.p.fuel.trip || 0)) : this.landWt(); },
    /* the runway you chose in Performance, or else the plan's */
    rw: function (a) { return Store.get('fl-rw', {})[a.icao] || a.rwy || ''; }, rwOwn: function (a) { var r = Store.get('fl-rw', {})[a.icao]; return !!r && r !== a.rwy; },
    setRw: function (a, id) { var o = Object.assign({}, Store.get('fl-rw', {})), was = this.rw(a); if (id && id !== a.rwy) { o[a.icao] = id; } else { delete o[a.icao]; } Store.set('fl-rw', o); if (this.rw(a) !== was) { emit('rwy', a.icao); } },
    /* What you will weigh at the landing, in kg: the aircraft without fuel, plus the fuel you will have left. An aircraft that is not loaded
       yet counts as loaded like the plan */
    landWt: function () {
        var p = this.p, d = Sim.d, n = this.now, f = d.fuel, z = this.mass().z; if (!p || f === null || f === undefined) { return null; }
        if (d.ground && !this.log[0] && this.loaded()) { return z + this.toFuel() - (p.fuel.trip || 0); }
        if (d.ground && !this.log[0] && p.wt.zfw && (!z || z < p.wt.zfw * 0.97)) { z = p.wt.zfw; } if (!z) { return null; }
        if (d.ground) { return z + (this.log[0] ? f : (p.fuel.land || 0) + this.extra()); }
        var D = p.arr.lat !== null && d.lat ? Geo.dist(d.lat, d.lon, p.arr.lat, p.arr.lon) : 0, left = n && n.fly && n.togo > D * 0.85 ? f - n.land : (p.fuel.trip || 0) * Math.min(1, D / Math.max(1, p.dist)); return z + Math.max(0, f - Math.max(0, left));
    },
    /* how fast fuel really goes down against the plan, over about the last sixth of the trip. 1.03 = 3% more */
    trend: function (pf) {
        var p = this.p, d = Sim.d, l0 = this.log[0], L = Store.get('tr', []), trip = p.fuel.trip || 0; if (!l0 || l0.f === null || l0.f === undefined || d.fuel === null || pf === null || !(trip > 0)) { return 1; }
        var u = l0.f - d.fuel, q = p.fx[0].f - pf, z = L[L.length - 1], ref = [0, 0], i;
        if (z && u < z[1] - trip * 0.02) { L = []; Store.set('tr', L); l0.f = d.fuel + q; Store.set('log', this.log); return 1; } // fuel was added in the air
        if (!z || q > z[0] + trip * 0.015) { L = L.concat([[Math.round(q), Math.round(u)]]).slice(-80); Store.set('tr', L); }
        for (i = 0; i < L.length && L[i][0] <= q - trip * 0.16; i++) { ref = L[i]; }
        var dq = q - ref[0]; return dq < trip * 0.06 ? 1 : 1 + (clamp((u - ref[1]) / dq, 0.75, 1.35) - 1) * Math.min(1, dq / (trip * 0.15));
    },
    rec: function (i, t, f) { this.log[i] = { t: Math.round(t), f: f }; Store.set('log', this.log); },
    tick: function () {
        var d = Sim.d, q = Sim.prev, p = this.p, i;
        if (!p) { return; }
        if (q.ground && !d.ground && d.gs > 60 && !this.log[0]) { this.rec(0, d.zulu, d.fuel); this.leg = 0; Store.set('leg', 0); }
        var n = this.progress(); if (!n) { return; }
        if (n.fly && n.leg > this.leg && n.off < 60) { if (Store.get('auto', true)) { for (i = this.leg + 1; i <= n.leg; i++) { if (!this.log[i]) { this.rec(i, d.zulu, d.fuel); } } } this.leg = n.leg; Store.set('leg', this.leg); emit('log'); }
        if (n.fly) {
            this.once('tod', n.todT > 0 && n.todT < 600, 'Top of descent in 10 minutes', 'flight_land');
            this.once('res', n.margin < 0, 'At this rate you land ' + U.wt(-n.margin) + ' below your reserves', 'warning');
            this.once('low', n.margin >= 0 && (n.dF < -0.05 * (p.fuel.trip || 1e9) || n.k > 1.06), 'You are burning more fuel than planned', 'local_gas_station');
            this.once('cold', Home.w && Home.w.t <= 0 && n.todT < 1800, 'It is ' + U.temp(Home.w && Home.w.t) + ' at ' + p.arr.icao + '. Check your approach altitudes in Airports', 'ac_unit');
        }
    },
    once: function (k, c, m, i) { if (c && !this.warned[k]) { this.warned[k] = 1; notify(m, i); } }
};
/* An idle descent gives about 318 ft for each mile through the air. A tailwind stretches it over the ground, a headwind shortens it.
   The table holds the altitude every two miles out from the runway. */
var Desc = {
    t: 0, k: '', T: [], r: null,
    /* wind along the track at an altitude: from the aircraft now, the plan's points on the way down, and the airport's report */
    winds: function (p, d, fly, tod) {
        var o = [], add = function (h, dir, s) { if (h !== null && dir !== null && dir !== undefined && s !== null && s !== undefined && isFinite(h)) { o.push([h, s * Math.sin(dir * Geo.r), s * Math.cos(dir * Geo.r)]); } }, w = Home.w, top = fly && d.alt > 3000 ? d.alt : 1e9;
        p.fx.forEach(function (f) { if (f.d >= tod.d - 1 && f.ws && f.alt < top - 1500) { add(f.alt, f.wd, f.ws); } }); if (fly && d.alt > 3000) { add(d.alt, d.wdir, d.wspd); } if (w && w.spd !== undefined && w.dir !== null) { add(p.arr.elev, w.dir, w.spd); } return o.sort(function (a, b) { return a[0] - b[0]; });
    },
    at: function (W, h) { var n = W.length, i; if (!n) { return [0, 0]; } if (h <= W[0][0]) { return [W[0][1], W[0][2]]; } for (i = 1; i < n; i++) { if (h <= W[i][0]) { var k = (h - W[i - 1][0]) / Math.max(1, W[i][0] - W[i - 1][0]); return [W[i - 1][1] + (W[i][1] - W[i - 1][1]) * k, W[i - 1][2] + (W[i][2] - W[i - 1][2]) * k]; } } return [W[n - 1][1], W[n - 1][2]]; },
    run: function (p, W, top) {
        var h = p.arr.elev + 50, T = [h], D = 0, i = p.fx.length - 1, sum = 0, n = 0, f = p.fx, tr = null, ti = -1;
        while (D < 400 && h < 60000) {
            var g = 318; if (W && D >= 8) { while (i > 1 && f[i - 1].d > p.dist - D) { i--; } if (ti !== i) { ti = i; tr = Geo.brg(f[i - 1].lat, f[i - 1].lon, f[i].lat, f[i].lon) * Geo.r; } var w = this.at(W, h), tail = -(w[0] * Math.sin(tr) + w[1] * Math.cos(tr)), tas = h < 10000 ? 250 * (1 + h * 0.000016) : Math.min(460, 290 * (1 + h * 0.000017)); g = 318 * tas / Math.max(120, tas + tail); if (h < top) { sum += tail; n++; } }
            h += g * 2; D += 2; T.push(h);
        }
        return { T: T, tail: n ? sum / n : 0 };
    },
    out: function (T, h) { for (var i = 1; i < T.length; i++) { if (T[i] >= h) { return 2 * (i - 1) + 2 * (h - T[i - 1]) / (T[i] - T[i - 1]); } } return 2 * (T.length - 1); },
    alt: function (D) { var T = this.T, i = Math.floor(clamp(D, 0, 1e4) / 2); return i >= T.length - 1 ? T[T.length - 1] : T[i] + (T[i + 1] - T[i]) * (D / 2 - i); },
    get: function (p, d, fly, tod) {
        var lvl = fly && Math.abs(d.vs) < 400 && d.alt > (p.fl || 35000) * 0.6, k = p.key + fly; if (this.r && this.k === k && Date.now() - this.t < 5000) { return this.r; } this.t = Date.now(); var top = lvl ? d.alt : this.k === k && this.r && fly ? this.r.top : p.fl || 35000; this.k = k;
        var a = this.run(p, this.winds(p, d, fly, tod), top), s = this.run(p, null, top); this.T = a.T; return this.r = { top: top, tod: this.out(a.T, top), still: this.out(s.T, top), tail: a.tail };
    }
};
function wrap(s) { s = ((s % 86400) + 86400) % 86400; return s > 43200 ? s - 86400 : s; }

/* ---------- network ---------- */
function http(url, cb) {
    var done = false, fin = function (e, t) { if (!done) { done = true; cb(e, t); } };
    try {
        var x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = 20000;
        x.onreadystatechange = function () { if (x.readyState === 4) { x.status >= 200 && x.status < 300 && x.responseText ? fin(null, x.responseText) : fin(new Error('HTTP ' + x.status)); } };
        x.ontimeout = x.onerror = function () { fin(new Error('network')); }; x.send();
    } catch (e) { fin(e); }
}
var netCache = {};
function getJson(url, ttl, keep, cb) { var c = netCache[url]; if (c && Date.now() - c.t < ttl) { cb(null, c.j); return; } http(url, function (e, t) { var j = e ? null : safe(function () { return keep(JSON.parse(t)); }, null); if (j) { netCache[url] = { t: Date.now(), j: j }; } cb(j ? null : (e || new Error('data')), j); }); }
function xmlToObj(t) {
    var root = new DOMParser().parseFromString(t, 'text/xml').documentElement;
    var w = function (n) { var o = {}, k = 0; for (var c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType === 1) { k++; var v = w(c); if (c.nodeName in o) { if (!Array.isArray(o[c.nodeName])) { o[c.nodeName] = [o[c.nodeName]]; } o[c.nodeName].push(v); } else { o[c.nodeName] = v; } } } return k ? o : (n.textContent.trim() || {}); };
    return w(root);
}

/* ---------- events, tablet bus ---------- */
var subs = {};
function on(e, f) { (subs[e] = subs[e] || []).push(f); }
function emit(e, a) { (subs[e] || []).forEach(function (f) { try { f(a); } catch (x) { log('event ' + e, x && x.stack || x); } }); }
function bus() { var t = document.querySelector('pmdg-tablet'); return t && t.eventBus || null; }
function side() { var f = $('FullScreen'); return f && f.getAttribute('data-tablet-side') === 'fo' ? 'FO' : 'CA'; }
function plane(m) { safe(function () { MessageService.postPlaneMessage(m); }); }

/* ---------- weather text ---------- */
var Wx = {
    /* as: read the report as it is written, without what the aircraft measures */
    parse: function (m, as) {
        if (!m) { return null; } var o = { raw: m }, x;
        if ((x = /\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)\b/.exec(m))) { var k = x[4] === 'MPS' ? 1.94384 : 1; o.dir = x[1] === 'VRB' ? null : +x[1]; o.spd = Math.round(x[2] * k); o.gust = x[3] ? Math.round(x[3] * k) : null; o.wind = (x[1] === 'VRB' ? 'Variable' : x[1]) + ' at ' + o.spd + (o.gust ? ' gusting ' + o.gust : '') + ' kt'; }
        if ((x = /\s(M?\d{2})\/(M?\d{2})?(?:\/\/)?(?=[\s=]|$)/.exec(m))) { o.t = +x[1].replace('M', '-'); o.dp = x[2] ? +x[2].replace('M', '-') : null; }
        if ((x = /\bQ(\d{4})\b/.exec(m))) { o.q = +x[1]; } else if ((x = /\bA(\d{4})\b/.exec(m))) { o.q = x[1] / 100 / 0.02953; }
        var vis = 9999; if (/\bCAVOK\b/.test(m)) { vis = 9999; } else if ((x = /\s(\d{4})(?:NDV)?\s/.exec(m.replace(/^\S*\s?\S+\s\d{6}Z/, '')))) { vis = +x[1]; } else if ((x = /\s(?:(\d+)\s)?(M)?(\d+)(?:\/(\d+))?SM\b/.exec(m))) { vis = ((+x[1] || 0) + x[3] / (x[4] || 1)) * 1609; }
        o.vis = vis; var ceil = null, re = /\b(FEW|SCT|BKN|OVC|VV)(\d{3})/g, c, cl = []; while ((c = re.exec(m))) { cl.push(c); if (/BKN|OVC|VV/.test(c[1]) && (ceil === null || c[2] * 100 < ceil)) { ceil = c[2] * 100; } }
        o.ceil = ceil; o.cloud = cl.length ? { FEW: 'Few', SCT: 'Scattered', BKN: 'Broken', OVC: 'Overcast', VV: 'Obscured' }[cl[0][1]] + ' ' + tn(cl[0][2] * 100) + ' ft' : 'Clear';
        var cv = ceil === null ? 99999 : ceil; o.cat = cv < 500 || vis < 1600 ? 'LIFR' : cv < 1000 || vis < 4800 ? 'IFR' : cv <= 3000 || vis <= 8000 ? 'MVFR' : 'VFR';
        if (/ SIM$/.test(m)) { o.sim = true; o.cloud = 'Look outside'; if (vis > 8000) { o.cat = '--'; } }
        if ((x = /\b(\d{2})(\d{2})(\d{2})Z\b/.exec(m))) { o.age = Math.round(((Sim.d.zulu || 0) - (x[2] * 3600 + x[3] * 60)) / 60); if (o.age < -720) { o.age += 1440; } }
        var M = this.M; if (!as && M && M.at && m.indexOf(M.at) === 0) { o.meas = true; o.q = M.q; o.t = Math.round(M.t); o.spd = Math.round(M.spd); o.dir = Math.round(M.dir / 10) * 10 || 360; o.gust = null; o.wind = o.spd ? pad(o.dir, 3) + ' at ' + o.spd + ' kt' : 'Calm'; }
        return o;
    },
    /* The sim's weather is the one you fly in. Where the aircraft stands it is measured. For other airports the sim's own report comes first
       and the internet is the backup. When the sim does not fly with live weather, reports are made from what the aircraft measures. */
    mode: function () { var s = Store.get('wxsrc', 'auto'); return s === 'auto' ? (Store.get('wxown', false) ? 'sim' : 'real') : s; }, M: null,
    look: function () {
        var d = Sim.d, n = Date.now(), s = this, p = Plan.p; if (!d.ground || d.gs > 40) { this.M = null; return; } var q = Sim.n('SEA LEVEL PRESSURE', 'millibars'), t = Sim.n('AMBIENT TEMPERATURE', 'celsius'), v = Sim.n('AMBIENT VISIBILITY', 'meters'); if (!(q > 850) || t === null) { return; }
        /* gusts move the wind every second, so a small change is averaged. A big one that lasts three seconds is a new wind, and is followed at once */
        var x = d.wspd * Math.sin(d.wdir * Geo.r), y = d.wspd * Math.cos(d.wdir * Geo.r), m = this.M || { x: x, y: y, at: '' }, far = Math.sqrt((x - m.x) * (x - m.x) + (y - m.y) * (y - m.y)), k; m.o = far > Math.max(6, (m.spd || 0) * 0.2) ? (m.o || 0) + 1 : 0; if (m.o > 2) { m.f = true; } else if (far < 1.5) { m.f = false; } k = m.f ? 0.7 : 0.08; m.x += (x - m.x) * k; m.y += (y - m.y) * k; m.q = q; m.t = t; m.v = v; m.spd = Math.sqrt(m.x * m.x + m.y * m.y); m.dir = (Math.atan2(m.x, m.y) / Geo.r + 360) % 360; this.M = m;
        if (n - (this.lk || 0) < (m.f ? 3000 : 60000) && this.lp === (p && p.key)) { return; } this.lk = n; this.lp = p && p.key; Store.set('wxat', { q: q, t: t, dir: m.dir, spd: m.spd, v: v, alt: d.alt || 0 }); var a = p && [p.dep, p.arr].concat(p.alt).filter(function (z) { return z.lat !== null && Geo.dist(d.lat, d.lon, z.lat, z.lon) < 6; })[0]; m.at = a ? a.icao : ''; if (!a || Store.get('wxsrc', 'auto') !== 'auto') { return; }
        if (n - (this.ln || 0) < 55000) { return; } this.ln = n; this.net(a.icao, function (r, old) { var w = r && !old && s.parse(r, true); if (!w || !w.q || w.t === undefined) { return; } var own = Math.abs(w.q - q) > 4 || Math.abs(w.t - t) > 7; if (own !== Store.get('wxown', false)) { Store.set('wxown', own); Ready.w = null; notify(own ? 'Your sim does not use live weather, so SkySlate now uses the weather in your sim everywhere' : 'Your sim uses live weather', 'partly_cloudy_day'); Home.wi = null; if (['airports', 'ready', 'briefing'].indexOf(SKY.cur) >= 0) { SKY.redraw(); } } });
    },
    mine: function (icao) {
        var M = this.M, a = M && M.spd !== undefined ? { q: M.q, t: M.t, dir: M.dir, spd: M.spd, v: M.v, alt: Sim.d.alt || 0 } : Store.get('wxat', null), d = Sim.d, p = Plan.p, ap = p && [p.dep, p.arr].concat(p.alt).filter(function (x) { return x.icao === icao; })[0], q; if (!a) { return null; } q = Sim.n('SEA LEVEL PRESSURE', 'millibars'); q = q > 850 ? q : a.q; var t = Math.round(a.t + (ap ? (a.alt - ap.elev) * 0.00198 : 0)), T = (t < 0 ? 'M' : '') + pad(Math.abs(t)), z = Math.floor((d.zulu || 0) / 60);
        return icao + ' ' + pad(d.day || 1) + pad(Math.floor(z / 60)) + pad(z % 60) + 'Z ' + (a.spd >= 1 ? pad(Math.round(a.dir / 10) * 10 || 360, 3) + pad(Math.round(a.spd)) : '00000') + 'KT ' + (a.v > 0 && a.v < 9500 ? pad(Math.round(a.v / 100) * 100, 4) : '9999') + ' ' + T + '/// Q' + pad(Math.round(q), 4) + ' SIM';
    },
    /* one report for each airport, shared by every page, so no two pages can show a different one. It is renewed after two and a half minutes,
       or at once with force. Whoever asks in the meantime waits for the same answer. 'wx' tells the page on screen about a new one */
    R: {}, have: function (icao) { return this.mode() === 'sim' ? this.mine(icao) : (this.R[icao] || {}).m || null; }, at: function (icao) { return (this.R[icao] || {}).at || Date.now(); },
    metar: function (icao, cb, force) {
        if (this.mode() === 'sim') { var m = this.mine(icao); if (m) { cb(m); return; } } var s = this, dn = false, r0 = this.R[icao], was = r0 && r0.m;
        if (r0 && r0.q) { r0.q.push(cb); return; } if (r0 && !force && Date.now() - r0.at < (r0.m ? 150000 : 20000)) { cb(r0.m, r0.old); return; } r0 = this.R[icao] = { m: was || null, at: r0 ? r0.at : 0, q: [cb] };
        cb = function (t, old) { var q = r0.q || []; r0.q = null; r0.m = t || null; r0.old = !!old; r0.at = Date.now(); q.forEach(function (f) { safe(function () { f(r0.m, r0.old); }); }); if (r0.m && r0.m !== was) { emit('wx', icao); } }; var go = function (r) { if (dn) { return; } dn = true; r = r && (r.metarString || r.metar || r); r = typeof r === 'string' ? r.replace(/^(METAR|SPECI)\s+/, '').trim() : ''; if (r.indexOf(icao) === 0 && r.length > 14 && Store.get('wxsrc', 'auto') !== 'real') { cb(r); } else { s.net(icao, cb); } };
        setTimeout(go, 3000); try { Coherent.call('GET_METAR_BY_IDENT', icao).then(go, function () { go(null); }); } catch (x) { go(null); }
    },
    net: function (icao, cb) {
        http('https://metar.vatsim.net/' + icao, function (e, t) {
            t = (t || '').trim().split('\n')[0]; if (!e && t.indexOf(icao) >= 0) { var c = Store.get('wx', {}); c[icao] = t; var k = Object.keys(c); if (k.length > 12) { delete c[k[0]]; } Store.set('wx', c); cb(t); return; }
            var p = Plan.p; cb(Store.get('wx', {})[icao] || (p && [p.dep, p.arr].concat(p.alt).filter(function (a) { return a.icao === icao; }).map(function (a) { return a.metar; })[0]) || null, true);
        });
    },
    /* the sim's forecast first, because the plan's is as old as the plan */
    F: {},
    taf: function (icao, cb) {
        var s = this, c = this.F[icao], dn = false, go = function (r) { if (dn) { return; } dn = true; r = r && (r.tafString || r.taf || r); r = typeof r === 'string' ? r.trim() : ''; if (r.length < 20 || r.indexOf(icao) < 0) { var p = Plan.p, o = p && [p.dep, p.arr].concat(p.alt).filter(function (a) { return a.icao === icao && a.taf; })[0]; r = o ? o.taf : ''; } if (r) { s.F[icao] = { t: r, at: Date.now() }; } cb(r || null); };
        if (c && Date.now() - c.at < 600000) { cb(c.t); return; } setTimeout(go, 3000); try { Coherent.call('GET_TAF_BY_IDENT', icao).then(go, function () { go(null); }); } catch (x) { go(null); }
    },
    /* the same with gusts, when they are reported: gh and gc are the worst it gets */
    comp: function (w, hdg) { if (!w || w.dir === null || w.dir === undefined || hdg === null) { return null; } var a = (w.dir - hdg) * Geo.r; return { head: Math.round(w.spd * Math.cos(a)), cross: Math.round(Math.abs(w.spd * Math.sin(a))), side: Math.sin(a) >= 0 ? 'right' : 'left', gh: Math.round(Math.max(w.spd, w.gust || 0) * Math.cos(a)), gc: Math.round(Math.abs(Math.max(w.spd, w.gust || 0) * Math.sin(a))) }; },
    color: { VFR: 'var(--good)', MVFR: 'var(--p)', IFR: 'var(--bad)', LIFR: '#D99BFF' }
};

/* ---------- airports from the sim ---------- */
var Apt = {
    c: {},
    get: function (icao, cb) {
        var s = this; icao = icao.toUpperCase(); if (this.c[icao]) { cb(this.c[icao]); return; }
        var t = setTimeout(function () { fin(null); }, 9000), dn = false, fin = function (f) { if (dn) { return; } dn = true; clearTimeout(t); if (f) { var k = Object.keys(s.c); if (k.length > 60) { delete s.c[k[0]]; } s.c[icao] = f; } cb(f); };
        try { SimUtils.getAirportFromSim(icao).then(function (f) { fin(f ? s.parse(f, icao) : null); }, function () { fin(null); }); } catch (e) { fin(null); }
    },
    text: function (v) { v = str(v); if (v.indexOf('TT:') === 0) { v = safe(function () { return Utils.Translate(v); }, '') || ''; if (v.indexOf('TT:') === 0) { v = ''; } } return v; },
    parse: function (f, icao) {
        var s = this, L = { 0: '', 1: 'L', 2: 'R', 3: 'C' }, o = { icao: icao, name: s.text(f.name), lat: f.lat, lon: f.lon, rw: [], fq: [], elev: null, max: 0 };
        var mv = safe(function () { return MagVar.get(f.lat, f.lon); }, 0) || 0, il = function (q) { return q && q.freqMHz ? q.freqMHz.toFixed(2) : ''; };
        (f.runways || []).forEach(function (r, ri) {
            var n = ('' + r.designation).split('-'), e = r.primaryElevation !== undefined ? r.primaryElevation : r.elevation; if (e !== undefined) { o.elev = Math.max(o.elev === null ? -999 : o.elev, e); } o.max = Math.max(o.max, r.length || 0);
            [[n[0], r.designatorCharPrimary, r.direction, r.primaryILSFrequency], [n[1], r.designatorCharSecondary, r.direction + 180, r.secondaryILSFrequency]].forEach(function (z) { if (z[0]) { o.rw.push({ g: ri, id: pad(('' + z[0]).replace(/[LRC]$/, '')) + (L[z[1]] || (/[LRC]$/.exec(z[0]) || [''])[0]), h: ((z[2] - mv) % 360 + 360) % 360, len: r.length, wid: r.width, ils: il(z[3]), la: r.latitude, lo: r.longitude, t: ((z[2] % 360) + 360) % 360 }); } });
        });
        o.rw.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
        /* type first, in the order you use them. ILS frequencies are listed with the runways */
        var T = ['', 'ATIS', 'Multicom', 'Unicom', 'CTAF', 'Ground', 'Tower', 'Clearance', 'Approach', 'Departure', 'Centre', 'FSS', 'AWOS', 'ASOS', 'Clearance', 'Clearance'], R = { 1: 0, 12: 0, 13: 0, 7: 1, 14: 1, 15: 1, 5: 2, 6: 3, 4: 3, 3: 3, 2: 3, 9: 4, 8: 5, 10: 6 }, used = {};
        (f.frequencies || []).forEach(function (q) { var n = s.text(q.name), v = q.freqMHz && q.freqMHz.toFixed(3), g; if (!v || /ILS|LOCALI|GLIDE/i.test(n)) { return; } g = T[q.type] || (/atis/i.test(n) ? 'ATIS' : /gro?u?nd/i.test(n) ? 'Ground' : /to?we?r/i.test(n) ? 'Tower' : /del|clear/i.test(n) ? 'Clearance' : /app/i.test(n) ? 'Approach' : /dep/i.test(n) ? 'Departure' : /cent|control/i.test(n) ? 'Centre' : 'Radio'); if (used[g + v]) { return; } used[g + v] = 1; o.fq.push({ n: g, d: n && n.toLowerCase() !== g.toLowerCase() ? n : '', f: v, o: R[q.type] !== undefined ? R[q.type] : T.indexOf(g) > 0 && R[T.indexOf(g)] !== undefined ? R[T.indexOf(g)] : 9 }); });
        o.fq.sort(function (x, y) { return x.o - y.o || (x.f < y.f ? -1 : 1); });
        return o;
    },
    near: function (lat, lon, nm, max, cb) {
        try { var FL = SimUtils.facilityLoader, self = this; Promise.resolve(this.ses || FL.startNearestSearchSession(FacilitySearchType.Airport)).then(function (ses) { if (!self.ses) { self.ses = ses; safe(function () { ses.setAirportFilter(false, 2); }); self.known = {}; } return ses.searchNearest(lat, lon, nm * 1852, max); }).then(function (r) { (r.removed || []).forEach(function (i) { delete self.known[i]; }); (r.added || []).forEach(function (i) { self.known[i] = 1; }); return Promise.all(Object.keys(self.known).map(function (i) { return FL.getFacility(FacilityType.Airport, i).then(function (f) { return self.parse(f, i.substr(-5).trim() || i.trim()); }, function () { return null; }); })); }).then(function (l) { cb(l.filter(Boolean)); }, function (e) { log('nearest', e); cb([]); }); } catch (e) { log('nearest', e); cb([]); }
    }
};
