/* ---------- forecast, NOTAMs, nearest airports, and the sim's own weather ---------- */
DC6_GROUPS.wx.splice(1, 0, ["fcst", "Forecast"], ["ntm", "NOTAMs", (t) => !!t.plan]); DC6_GROUPS.maps.push(["near", "Nearest"]);
Object.assign(DC6_PAGES, { fcst: "pFcst", ntm: "pNtm", near: "pNear" }); Object.assign(DC6_LIVE, { fcst: 1, near: 1 });
/* The next twelve hours at an airport, from Open-Meteo.com. */
const DC6Fc = {
    got: {},
    get(icao, force) {
        const a = DC6Data.airport(icao), o = this.got[icao], now = Date.now(); if (!a) { return null; } if (o && (o.busy || !force && now - o.at < (o.h ? 1800000 : 60000))) { return o; }
        const e = this.got[icao] = { busy: true, at: now, h: o ? o.h : null }, end = (h) => { e.busy = false; e.h = h || e.h; DC6Data.changed(); };
        try {
            const x = new XMLHttpRequest(); x.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + a.lat.toFixed(3) + "&longitude=" + a.lon.toFixed(3) + "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,temperature_2m,weather_code&wind_speed_unit=kn&forecast_hours=13", true); x.timeout = 20000;
            x.onload = () => { let h = null; try { const q = JSON.parse(x.responseText).hourly; h = q.time.map((t, i) => ({ t: t.slice(11, 13) + "00", s: q.wind_speed_10m[i], d: q.wind_direction_10m[i], g: q.wind_gusts_10m[i], v: q.visibility ? q.visibility[i] : null, c: q.temperature_2m[i], w: q.weather_code[i] })); } catch (err) { /* none */ } end(h); }; x.onerror = x.ontimeout = () => end(null); x.send();
        } catch (err) { setTimeout(() => end(null), 0); } return e;
    },
    sky(c) { return c >= 95 ? "Storms" : c >= 85 ? "Snow showers" : c >= 80 ? "Showers" : c >= 71 && c < 80 ? "Snow" : c >= 51 ? "Rain" : c >= 45 ? "Fog" : c === 3 ? "Overcast" : c >= 1 ? "Some cloud" : "Clear"; }
};
/* Reports are for the real world. When the sim flies with other weather, they are made from what the aircraft measures instead. */
DC6Data.own = null; DC6Data.here = null;
const dc6NetWeather = DC6Data.weather, dc6RealWeather = function (icao, force) {
    const old = this.wx[icao], now = Date.now(); if (!icao) { return null; } if (old && !force && (old.busy || now - old.at < (old.raw ? 600000 : 60000))) { return old; }
    const e = this.wx[icao] = { raw: old ? old.raw : "", at: now, busy: true, msg: "" }; let done = false;
    const net = () => { if (done) { return; } done = true; e.busy = false; e.at = 0; dc6NetWeather.call(this, icao, true); }, got = (r) => { const t = String(r && (r.metarString || r.metar) || (typeof r === "string" ? r : "")).replace(/^(METAR|SPECI)\s+/, "").trim(); if (done) { return; } if (t.indexOf(icao) !== 0 || t.length < 15) { net(); return; } done = true; e.raw = t; e.busy = false; e.got = Date.now(); this.changed(); };
    try { Coherent.call("GET_METAR_BY_IDENT", icao).then(got, net); setTimeout(net, 3000); } catch (err) { net(); } return this.wx[icao];
};
/* what the internet says, only to find out whether the sim flies with live weather */
const DC6Net = { raw: {}, ask(icao) { const o = this.raw[icao]; if (o && Date.now() - o.at < 900000) { return o; } const e = this.raw[icao] = { at: Date.now(), raw: "" }; try { const x = new XMLHttpRequest(); x.open("GET", "https://metar.vatsim.net/" + icao, true); x.timeout = 15000; x.onload = () => { const t = String(x.responseText || "").trim().split("\n")[0]; if (t.indexOf(icao) === 0) { e.raw = t; } }; x.send(); } catch (err) { /* none */ } return e; } };
DC6Data.weather = function (icao, force) { const r = icao && (this.own && this.own(icao) || this.here && this.here(icao)); return r ? { raw: r, at: Date.now(), busy: false, msg: "" } : dc6RealWeather.call(this, icao, force); };
Object.assign(DC6Efb.prototype, {
    /* ----- changeover points: where to go from the VOR behind to the one ahead -----
       Halfway between two VORs, the usual rule, or nearer to one of them when the other cannot be heard that far. Points published on airway
       charts are not in the sim's data, so the pilot can write in the distance from the chart. */
    copReach(a, alt) { return Math.min(this.reach(a), 1.23 * Math.sqrt(Math.max(1000, alt))); },
    copAlt() { if (Date.now() - (this.copT || 0) > 3000) { this.copT = Date.now(); this.copA = this.planIn().alt || 10000; } return this.copA; },
    copList() {
        const R = this.routePts(), r = R.pts, alt = this.copAlt(), key = r.map((q) => q.n + q.lat.toFixed(2)).join() + "|" + Math.round(alt / 500) + "|" + JSON.stringify(this.cops); if (this.copC && this.copC.key === key) { return this.copC.l; }
        const l = []; let from = -1; if (R.src) { r.forEach((q, i) => {
            if (!q.aid || !q.aid.v) { return; } if (from >= 0) {
                const a = r[from].aid, b = q.aid, cum = [0]; for (let j = from + 1; j <= i; j++) { cum.push(cum[cum.length - 1] + this.gc(r[j - 1], r[j])); } const nm = cum[cum.length - 1];
                if (nm >= 10) {
                    const ra = this.copReach(a, alt), rb = this.copReach(b, alt), id = this.aidKey(a) + ">" + this.aidKey(b), back = this.aidKey(b) + ">" + this.aidKey(a), own = this.cops[id] !== undefined ? this.cops[id] : this.cops[back] !== undefined ? nm - this.cops[back] : NaN;
                    const at = own > 0 && own < nm ? own : ra + rb >= nm ? Math.max(nm - rb, Math.min(ra, nm / 2)) : nm / 2; let s = 1; while (s < cum.length - 1 && cum[s] < at) { s++; } const f = (at - cum[s - 1]) / Math.max(0.01, cum[s] - cum[s - 1]), p = r[from + s - 1], n = r[from + s];
                    l.push({ a: a, b: b, id: id, nm: nm, at: at, own: own > 0 && own < nm, gap: Math.max(0, nm - ra - rb), seg: from + s, to: i, from: from, f: f, crs: this.leg(p, n).inn });
                }
            } from = i;
        }); }
        this.copC = { key: key, l: l }; return l;
    },
    copLine(c) {
        const d = this.box("display:flex;align-items:center;height:74px;padding:0 14px 0 40px;border-bottom:2px solid #a9abaa;font-size:33px;color:#3b45b4;font-weight:600;white-space:nowrap;overflow:hidden", "", null, "cop:" + c.to);
        dc6Add(d, this.box("width:12px;height:44px;background:#3b45b4;margin-right:22px;flex:none"), this.box("flex:1 1 auto;overflow:hidden", "", "Change to " + c.b.id + " " + c.b.f + ", " + Math.round(c.at) + " nm from " + c.a.id + ", " + (Math.round(c.nm) - Math.round(c.at)) + " nm to go"), this.box("font-size:29px;font-weight:500" + (c.gap > 3 ? ";color:#b32f35" : ""), "", c.gap > 3 ? "About " + Math.round(c.gap) + " nm without a signal" : c.own ? "Yours" : "Calculated")); return d;
    },
    copAct(to) {
        const c = this.copList().filter((x) => x.to === to)[0]; if (!c) { return; }
        this.keyboard("Miles from " + c.a.id + " to the changeover point (1 to " + Math.floor(c.nm - 1) + "). Empty is automatic", "", 3, "nm", (v) => { const back = this.aidKey(c.b) + ">" + this.aidKey(c.a); if (v === "") { delete this.cops[c.id]; delete this.cops[back]; } else if (Number(v) >= 1 && Number(v) <= c.nm - 1) { delete this.cops[back]; const k = Object.keys(this.cops); if (k.length > 40) { delete this.cops[k[0]]; } this.cops[c.id] = Number(v); } else { this.toast("Use a number from 1 to " + Math.floor(c.nm - 1) + "."); return; } this.save("COPS", JSON.stringify(this.cops)); this.drawn = null; });
    },
    /* the one that belongs to the part of the route being flown */
    copNow() {
        const r = this.routePts().pts, me = this.me(); if (this.ground() || !me || r.length < 2) { return null; } const i = this.legNow(r), c = this.copList().filter((x) => i > x.from && i <= x.to)[0]; if (!c) { return null; }
        const seg = Math.max(0.1, this.gc(r[i - 1], r[i])), done = Math.min(seg, this.gc(r[i - 1], me)); c.past = i > c.seg || i === c.seg && done >= seg * c.f - 0.5; return c;
    },
    copTuned(c) { return Math.abs(this.sim("NAV ACTIVE FREQUENCY:1", "MHz") - Number(c.b.f)) < 0.01; },
    copTick() {
        if (this.ground()) { this.copSaid = ""; return; }
        const c = this.copNow(); if (!c || !c.past || this.copSaid === c.id) { return; } this.copSaid = c.id; const r = this.routePts().pts, near = this.gc(this.me(), r[c.to]) > (c.nm - c.at) - 15;
        if (near) { this.toast("Changeover point. " + (this.copTuned(c) ? c.b.id + " " + c.b.f + " is already on NAV 1" : "Change to " + c.b.id + " " + c.b.f) + ", course " + this.deg(c.crs) + ".", 25000); this.next = 0; }
    },
    moreTick() {
        this.copTick();
        const g = this.ground(), q = this.sim("SEA LEVEL PRESSURE", "millibars"), t = this.sim("AMBIENT TEMPERATURE", "celsius"); if (!g || !(q > 850) || !isFinite(t) || this.sim("GROUND VELOCITY", "knots") > 40) { return; } if (Date.now() - (this.ownAt || 0) < 30000) { return; } this.ownAt = Date.now();
        const at = this.here(), a = DC6Data.airport(at), e = at && DC6Net.ask(at); this.meas = { q: q, t: t, d: this.sim("AMBIENT WIND DIRECTION", "degrees"), s: this.sim("AMBIENT WIND VELOCITY", "knots"), el: a ? a.elev : 0, at: at }; DC6Data.here = (i) => this.ground() && i === this.meas.at && this.sim("GROUND VELOCITY", "knots") < 40 ? this.hereReport(i) : null;
        if (!e || !e.raw) { return; } const m = dc6Metar(e.raw); if (!isFinite(m.hpa) || !isFinite(m.oat)) { return; } const own = Math.abs(m.hpa - q) > 4 || Math.abs(m.oat - t) > 7; if (own === !!DC6Data.own) { return; }
        DC6Data.own = own ? (i) => this.simReport(i) : null; this.toast(own ? "Your sim does not use live weather. The weather pages now show the sim's weather." : "Your sim uses live weather. The weather pages show real reports.", 7000); this.next = 0;
    },
    /* where the aircraft stands: the report's sky, with the wind, temperature and pressure of the sim */
    hereReport(i) { const e = dc6RealWeather.call(DC6Data, i), s = this.simReport(i); if (!e || !e.raw) { return s; } const sky = e.raw.split(/\sRMK\b/)[0].match(/\s(CAVOK|\d{4}(?:NDV)?(?=\s)|(?:\d{1,2}\s)?[MP]?\d{1,2}(?:\/\d{1,2})?SM|(?:FEW|SCT|BKN|OVC|VV)\d{3}(?:CB|TCU)?|SKC|CLR|NSC|NCD|[+-]?(?:SH|TS|FZ|VC|BL|MI)?(?:RA|DZ|SN|GR|BR|FG|HZ|TS))(?=\s|$)/g); return sky ? s.replace(/KT /, "KT " + sky.map((x) => x.trim()).join(" ") + " ") : s; },
    simReport(i) {
        const m = this.meas, a = DC6Data.airport(i), z = this.sim("E:ZULU TIME", "seconds") || 0, two = (n) => ("0" + Math.floor(n)).slice(-2), day = this.sim("E:ZULU DAY OF MONTH", "number"), p = this.sim("SEA LEVEL PRESSURE", "millibars"), t = Math.round(m.t + (a ? (m.el - a.elev) * 0.00198 : 0));
        return i + " " + two(day > 0 ? day : 1) + two(z / 3600) + two(z % 3600 / 60) + "Z " + (m.s >= 1 ? ("00" + (Math.round(m.d / 10) * 10 || 360)).slice(-3) + two(Math.round(m.s)) : "00000") + "KT " + (t < 0 ? "M" : "") + two(Math.abs(t)) + "/ Q" + ("0" + Math.round(p > 850 ? p : m.q)).slice(-4) + " SIM";
    },
    moreAct(a) {
        const p = a.split(","); if (p[0] === "fcst") { [this.dep(), this.arr()].forEach((i) => DC6Fc.get(i, true)); } else if (p[0] === "set") { this.ntAt = Number(p[1]); this.scrollPos.ntm = 0; } else if (p[0] === "raw") { this.ntRaw = !this.ntRaw; }
        else if (p[0] === "read") { const r = this.ntRead = this.ntRead || {}; r[p[1]] = !r[p[1]]; } else if (p[0] === "chart") { this.go("charts"); this.openAirport(p[1]); }
    },

    /* ----- forecast ----- */
    pFcst(p) {
        this.head(p, [this.btn("Refresh", "more:fcst")]); const j = this.plan;
        const one = (top, title, i, taf) => {
            const c = this.box("position:absolute;left:0;right:0;top:" + top + "px;height:530px;padding:14px 28px", "x-card"), a = DC6Data.airport(i), e = i ? DC6Fc.get(i) : null, hd = this.box("display:flex;align-items:center;height:92px"); p.appendChild(c);
            dc6Add(hd, this.box("font-size:34px;font-weight:700;color:#3e4044;width:210px", "", title), this.box("font-size:58px;font-weight:700;margin-right:26px", "", i || "Not set"), this.box("font-size:36px;flex:1 1 auto;white-space:nowrap;overflow:hidden", "x-mut", a ? a.name : "")); c.appendChild(hd);
            if (!e || !e.h) { c.appendChild(this.box("font-size:38px;line-height:52px", "x-mut", !i ? "Set the flight in Plan." : e && e.busy ? "Loading" : "The forecast could not be loaded. It tries again by itself.")); }
            else {
                const g = this.box("display:flex;border-top:2px solid #a9abaa;padding-top:14px"); [0, 2, 4, 6, 8, 10, 12].map((n) => e.h[n]).filter((x) => x).forEach((x, n) => { const S = DC6Fc.sky(x.w), bad = /Storm|Fog|Snow/.test(S); g.appendChild(dc6Add(this.box("flex:1 1 0;overflow:hidden;white-space:nowrap" + (n ? ";padding-left:18px;border-left:2px solid #a9abaa" : "")), this.box("font-size:40px;line-height:48px;font-weight:700", "x-t", x.t), this.box("font-size:33px;line-height:44px;font-weight:600" + (bad ? ";color:#b32f35" : ""), "", S), this.box("font-size:33px;line-height:44px", "x-t", this.deg(Math.round(x.d / 10) * 10) + "/" + Math.round(x.s) + " kt"), this.box("font-size:33px;line-height:44px" + (x.g > x.s + 10 ? ";color:#b32f35" : ""), x.g > x.s + 10 ? "x-t" : "x-mut", x.g > x.s + 10 ? "Gusts " + Math.round(x.g) : "No gusts"), this.box("font-size:33px;line-height:44px", "x-t", x.v === null || x.v === undefined ? "--" : x.v > 9900 ? "10 km +" : x.v > 1500 ? Math.round(x.v / 1000) + " km" : Math.round(x.v / 100) * 100 + " m"), this.box("font-size:33px;line-height:44px", "x-t", Math.round(x.c) + " C"))); }); c.appendChild(g);
                c.appendChild(this.box("font-size:29px;line-height:36px;border-top:2px solid #a9abaa;margin-top:14px;padding-top:10px;max-height:122px;overflow:hidden", taf ? "x-t" : "x-mut", taf || "No official forecast in your plan. Times are UTC."));
            }
        };
        one(114, "Departure", this.dep(), j && dc6Str((j.origin || {}).icao_code) === this.dep() ? dc6Str(j.origin.taf) : ""); one(664, "Arrival", this.arr(), j && dc6Str((j.destination || {}).icao_code) === this.arr() ? dc6Str(j.destination.taf) : "");
        p.appendChild(this.box("position:absolute;left:0;bottom:0;font-size:29px;line-height:36px", "x-mut", (DC6Data.own ? "This is the real-world forecast. Your sim flies with other weather. " : "") + "Forecast by Open-Meteo.com."));
    },

    /* ----- NOTAMs: what matters while you are there comes first ----- */
    ntSets() {
        const j = this.plan; if (this.ntFor === j && this.ntS) { return this.ntS; } this.ntFor = j; this.ntRead = {}; const t = j.times || {}, off = dc6Num(t.est_off), on = dc6Num(t.est_on), txt = (n) => dc6Str(n.notam_text) || dc6Str(n.notam_report) || dc6Str(n.message) || dc6Str(n.text) || dc6Str(n.notam_raw);
        this.ntS = [[j.origin, "Departure", off], [j.destination, "Arrival", on]].concat(this.alternates().map((a) => [a, "Alternate", on])).filter((x) => x[0]).map((x) => ({ icao: dc6Str(x[0].icao_code), k: x[1], at: x[2], l: dc6Arr(x[0].notam).map((n) => { const q = PlainNotam.times(n), o = { id: dc6Str(n.notam_id), t: txt(n), a: q[0], b: q[1] }; o.r = PlainNotam.rank(o.t); o.v = PlainNotam.level(o, isFinite(x[2]) ? x[2] : 0, dc6Str(x[0].plan_rwy)); return o; }).filter((n) => n.t).sort((a, b) => a.v - b.v || a.r - b.r).slice(0, 60) })); return this.ntS;
    },
    pNtm(p) {
        const S = this.ntSets(), at = Math.min(this.ntAt || 0, S.length - 1), c = S[at]; this.head(p, S.map((x, i) => this.btn(x.icao, "more:set," + i, i === at ? "sel" : "")).slice(0, 4).concat([this.btn(this.ntRaw ? "Plain words" : "Original", "more:raw")])); this.ntRead = this.ntRead || {};
        const imp = c.l.filter((n) => n.v < 2).length, day = (t) => { const d = new Date(t * 1000), z = (n) => ("0" + n).slice(-2); return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " " + z(d.getUTCHours()) + z(d.getUTCMinutes()); };
        p.appendChild(this.box("position:absolute;left:0;right:0;top:108px;font-size:46px;line-height:62px;font-weight:800;white-space:nowrap", "", c.k + ", " + c.icao + ". " + (!c.l.length ? "No NOTAMs in your plan" : imp ? imp + (imp === 1 ? " is" : " are") + " important for you" : "Nothing important")));
        const a = this.box("left:0;right:0;top:184px;bottom:112px;border-top:5px solid #212326", "x-scroll"); a.id = "xScroll"; a.setAttribute("data-drag", "ntm"); p.appendChild(a);
        if (!c.l.length) { a.appendChild(this.box("font-size:38px;line-height:52px;padding-top:24px", "x-mut", "If you expected some, turn NOTAMs on in SimBrief and load the plan again.")); }
        c.l.forEach((n, i) => {
            const k = c.icao + i, on = this.ntRead[k], W = [["Affects you", "#b32f35"], ["Take care", "#8a5a00"], ["For information", "#55585c"], ["Not while you are there", "#66696c"]][n.v], b = this.box("position:relative;display:flex;align-items:center;min-height:120px;padding:14px 16px 14px 0;border-bottom:2px solid #a9abaa" + (on || n.v > 2 ? ";color:#66696c" : ""), "", null, "more:read," + k);
            dc6Add(b, this.box("width:48px;height:48px;border:4px solid #212326;margin:0 32px 0 8px;flex:0 0 auto"), dc6Add(this.box("flex:1 1 auto;min-width:0"), dc6Add(this.box("display:flex;align-items:center"), this.box("font-size:31px;line-height:42px;font-weight:800;margin-right:22px;white-space:nowrap;color:" + W[1], "", W[0]), this.box("font-size:30px;line-height:42px;white-space:nowrap", "x-mut", (n.id ? n.id + ", " : "") + (n.b ? "until " + day(n.b) : n.a ? "from " + day(n.a) : "no times given"))), this.box("font-size:36px;line-height:46px" + (n.v < 2 ? ";font-weight:600" : ""), "", this.ntRaw ? n.t : PlainNotam.text(n.t))));
            if (on) { const j = i * 7 % 5; b.appendChild(this.svg(4, 14, 90, 84, "", this.line_("M" + (8 + j) + " 44 C" + (14 + j) + " 48 20 56 25 64 C34 42 50 20 " + (72 + j) + " 6", "#212326", 7))); } a.appendChild(b);
        });
        const ft = this.box("position:absolute;left:0;right:0;bottom:0;height:92px;display:flex;align-items:center"), u = this.btn("Up", "scroll:up"), dn = this.btn("Down", "scroll:down"); u.style.width = dn.style.width = "170px"; dn.style.marginLeft = "12px"; dc6Add(ft, this.box("flex:1 1 auto;font-size:33px", "x-mut", "Tap one when you have read it."), u, dn); p.appendChild(ft);
    },

    /* ----- nearest airports with a runway long enough ----- */
    nearList() {
        const me = this.me(); DC6Data.load(); if (!me || !DC6Data.list) { return null; } const now = Date.now(); if (this.nrL && now - this.nrAt < 15000 && this.gc(me, this.nrMe) < 3) { return this.nrL; } this.nrAt = now; this.nrMe = me;
        const k = Math.cos(me.lat * Math.PI / 180), c = []; DC6Data.list.forEach((a) => { const y = (a.lat - me.lat) * 60, x = (((a.lon - me.lon + 540) % 360) - 180) * 60 * k; if (Math.abs(y) < 400 && x * x + y * y < 160000) { const L = a.raw.split(";").reduce((m, r) => Math.max(m, Number(r.split(",")[1]) || 0), 0); if (L >= 4500) { c.push({ a: a, L: L, q: x * x + y * y }); } } }); return this.nrL = c.sort((a, b) => a.q - b.q).slice(0, 7);
    },
    pNear(p) {
        const l = this.nearList(), me = this.me(); this.head(p, this.unitBtns()); if (!l || !l.length) { p.appendChild(this.box("position:absolute;left:0;top:140px;font-size:42px", "x-mut", l ? "No airport with a 4,500 ft runway within 400 nm." : "Loading the airports.")); return; }
        const g = this.ground(), fl = this.flow(), tot = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), lb = this.sim("TOTAL WEIGHT", "pounds"), wd = this.sim("AMBIENT WIND DIRECTION", "degrees"), ws = this.sim("AMBIENT WIND VELOCITY", "knots") || 0, tas = Math.max(180, g ? 0 : this.sim("AIRSPEED TRUE", "knots") || 0), w = [0, 190, 190, 210, 260, 330, 190], cell = (i, t, css, cls) => this.box((i ? "width:" + w[i] + "px;text-align:center" : "flex:1 1 auto;overflow:hidden") + ";white-space:nowrap;" + (css || ""), cls || "", t);
        const hd = this.box("position:absolute;left:0;right:0;top:114px;height:58px;line-height:50px;display:flex;border-bottom:5px solid #212326;font-size:32px;font-weight:700;color:#3e4044"); ["Airport", "Course", "Distance", "Time", "Fuel left", "Runway", ""].forEach((t, i) => hd.appendChild(cell(i, t))); p.appendChild(hd);
        l.forEach((x, i) => {
            const a = x.a, L = this.leg({ n: "", lat: me.lat, lon: me.lon }, { n: a.icao, lat: a.lat, lon: a.lon }), gs = Math.max(110, tas - (g || !isFinite(wd) ? 0 : ws * Math.cos((wd - this.bearing(me, a)) * Math.PI / 180))), h = L.nm / gs + 0.1, left = fl > 100 && !g ? tot - fl * h : NaN, e = i < 5 ? DC6Data.weather(a.icao) : null, k = e && e.raw ? dc6Sky(e.raw) : null, m = e && e.raw ? dc6Metar(e.raw) : {}, need = dc6Landing({ mode: "f50", lb: Math.min(lb, DC6_MLW), da: a.elev, wind: 0 }).need, sh = need > x.L; let best = "", bh = -99;
            if (isFinite(m.dir) && m.kt > 0) { a.raw.split(";").forEach((r) => { const q = r.split(","), hd_ = q[2] === "" || q[2] === undefined ? parseInt(q[0], 10) * 10 : Number(q[2]), v = m.kt * Math.cos((m.dir - hd_) * Math.PI / 180); if (Number(q[1]) >= 4500 && v > bh) { bh = v; best = q[0]; } }); }
            const r = this.box("position:absolute;left:0;right:0;top:" + (172 + i * 144) + "px;height:144px;display:flex;align-items:center;border-bottom:2px solid #a9abaa"), nm = this.box("flex:1 1 auto;min-width:0;overflow:hidden"), T = ";font-size:40px", row = this.box("display:flex;align-items:center;height:60px", "", null); dc6Add(row, this.box("font-size:50px;line-height:58px;font-weight:700;margin-right:20px", "", a.icao)); if (k && k.cat && !DC6Data.own) { row.appendChild(this.cat(k.cat)); }
            dc6Add(nm, row, this.box("font-size:31px;line-height:42px;white-space:nowrap;overflow:hidden", "x-mut", (a.name.length > 24 ? a.name.slice(0, 23) + "." : a.name) + (k && k.wind ? ", " + k.wind : ""))); const rw = cell(5, null), b = this.btn("Charts", "more:chart," + a.icao); dc6Add(rw, this.box("font-size:40px;line-height:50px" + (sh ? ";color:#b32f35;font-weight:700" : ""), "x-t", dc6Thousands(x.L) + " ft"), this.box("font-size:29px;line-height:38px" + (sh ? ";color:#b32f35" : ""), sh ? "" : "x-mut", sh ? "Too short now" : best ? "Best is " + best : "Long enough")); b.style.width = w[6] + "px";
            dc6Add(r, nm, cell(1, this.deg(L.out), T, "x-t"), cell(2, Math.round(L.nm) + " nm", T, "x-t"), cell(3, this.hm(h * 3600), T, "x-t"), cell(4, isFinite(left) ? this.wt(Math.max(0, left)) : "--", T + (left < fl * 0.75 ? ";color:#b32f35;font-weight:700" : ""), "x-t"), rw, b); p.appendChild(r);
        });
        p.appendChild(this.box("position:absolute;left:0;bottom:0;font-size:31px;line-height:40px", "x-mut", "Runways of 4,500 ft or longer. Time and fuel count your wind and what you burn now."));
    }
});
