/* ---------- non-normal checklists, engine history, controllers, navigation log ---------- */
/* Did a value change enough to be worth drawing the page again? */
function dc6Same(n, a, b) {
    if (a === b) { return true; } if (typeof a !== "number" || typeof b !== "number") { return false; } if (isNaN(a) || isNaN(b)) { return isNaN(a) && isNaN(b); }
    if (/ZULU TIME|LOCAL TIME|ABSOLUTE TIME/.test(n)) { return Math.floor(a / 60) === Math.floor(b / 60); } if (/LATITUDE|LONGITUDE/.test(n)) { return Math.abs(a - b) < 0.002; }
    return Math.abs(a - b) <= (/VERTICAL SPEED/.test(n) ? 20 : /HEADING/.test(n) ? 1 : 0.0005 * Math.abs(a));
}
/* Who is online at an airport. The network's list is large, so only what is shown is kept. */
const DC6Online = {
    got: {}, changed() { /* set by the page */ },
    get(net, icao, force) {
        const k = net + icao, o = this.got[k], now = Date.now(); if (!icao) { return null; } if (o && (o.busy || !force && now - o.at < 180000)) { return o; }
        const e = this.got[k] = { busy: true, at: now, list: o ? o.list : [], atis: o ? o.atis : "", msg: "" }; this.ask(net, (j) => { e.busy = false; e.at = Date.now(); if (!j) { e.msg = "Couldn't reach " + net + "."; } else { try { const r = this.pick(net, j, icao); e.list = r.list; e.atis = r.atis; } catch (x) { e.msg = net + " sent something unreadable."; } } this.changed(); }); return e;
    },
    wait: {},
    ask(net, f) {
        if (this.wait[net]) { this.wait[net].push(f); return; } const w = this.wait[net] = [f], end = (j) => { delete this.wait[net]; w.forEach((g) => g(j)); };
        try { const x = new XMLHttpRequest(); x.open("GET", net === "VATSIM" ? "https://data.vatsim.net/v3/vatsim-data.json" : "https://api.ivao.aero/v2/tracker/whazzup", true); x.timeout = 20000; x.onload = () => { let j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* none */ } end(j); }; x.onerror = x.ontimeout = () => end(null); x.send(); } catch (e) { setTimeout(() => end(null), 0); }
    },
    pick(net, j, icao) {
        const us = icao[0] === "K" ? icao.slice(1) + "_" : "", m = (c) => { const s = String(c && c.callsign || ""); return s.indexOf(icao + "_") === 0 || us && s.indexOf(us) === 0; }, text = (l) => dc6Arr(l).join(" ").replace(/\s+/g, " ").trim(); let list, atis;
        if (net === "VATSIM") { list = dc6Arr(j.controllers).filter((c) => m(c) && c.facility > 0).map((c) => [c.callsign, String(c.frequency || "")]); atis = dc6Arr(j.atis).filter(m).map((c) => text(c.text_atis)).filter((x) => x).join("  "); }
        else { const l = dc6Arr(j.clients && j.clients.atcs).filter(m); list = l.map((c) => [c.callsign, c.atcSession && isFinite(c.atcSession.frequency) ? Number(c.atcSession.frequency).toFixed(3) : ""]); atis = l.map((c) => text(c.atis && c.atis.lines)).filter((x) => x)[0] || ""; }
        const o = ["_DEL", "_GND", "_TWR", "_DEP", "_APP", "_CTR"], n = (c) => { const i = o.findIndex((x) => c[0].slice(-4) === x); return i < 0 ? 9 : i; }; return { list: list.sort((a, b) => n(a) - n(b)), atis: atis };
    }
};
Object.assign(DC6Efb.prototype, {
    /* ----- non-normal checklists ----- */
    nnGet(id) { for (let i = 0; i < DC6_NN.length; i++) { const l = DC6_NN[i][1].filter((x) => x[0] === id)[0]; if (l) { return l; } } return null; },
    nnAct(a) {
        const n = this.nn, p = a.split(","); if (p[0] === "open") { n.back.push(n.id); n.id = p[1]; this.scrollPos["nn:" + p[1]] = 0; } else if (p[0] === "back") { n.id = n.back.pop() || ""; } else if (p[0] === "all") { n.id = ""; n.back = []; }
        else if (p[0] === "clear") { const o = n.done[n.id]; if (o) { const id = n.id; delete n.done[id]; this.toast("List cleared.", 6000, () => { n.done[id] = o; }); } } else { const d = n.done[n.id] = n.done[n.id] || {}; d[p[1]] = !d[p[1]]; }
    },
    pNn(p) {
        const n = this.nn, l = this.nnGet(n.id); if (!l) {
            this.head(p); const cols = [[0, 3], [1, 2], [4, 5]]; cols.forEach((c, i) => {
                const b = this.box("position:absolute;top:114px;width:588px;left:" + (i * 634) + "px"); c.forEach((g, k) => { b.appendChild(this.box("font-size:40px;line-height:64px;font-weight:800;border-bottom:4px solid #212326;margin-top:" + (k ? 26 : 0) + "px;color:" + (g ? "#212326" : "#b32f35"), "", DC6_NN[g][0])); DC6_NN[g][1].forEach((x) => { const t = Object.keys(n.done[x[0]] || {}).some((q) => n.done[x[0]][q]); b.appendChild(this.box("height:56px;line-height:54px;font-size:34px;white-space:nowrap;overflow:hidden;border-bottom:2px solid #a9abaa" + (t ? ";font-weight:800" : ""), "", x[1], "nn:open," + x[0])); }); }); p.appendChild(b);
            }); return;
        }
        this.head(p, [this.btn("Clear list", "nn:clear"), this.btn(n.back[n.back.length - 1] ? "Back" : "All lists", "nn:back", "dk")]);
        p.appendChild(this.box("position:absolute;left:0;right:0;top:108px;font-size:56px;line-height:70px;font-weight:800;letter-spacing:-1px;white-space:nowrap", "", l[1])); if (l[2]) { p.appendChild(this.box("position:absolute;left:0;right:0;top:178px;font-size:35px;line-height:46px", "x-mut", l[2])); }
        const a = this.box("left:0;right:0;bottom:112px;top:" + (l[2] ? 240 : 196) + "px", "x-scroll"), done = n.done[n.id] || {}, rows = []; a.id = "xScroll"; a.setAttribute("data-drag", "nn:" + n.id); p.appendChild(a); l[3].forEach((r) => { if (r[0] === "=") { rows.push.apply(rows, DC6_NNDOWN); } else { rows.push(r); } });
        rows.forEach((r, i) => {
            const k = r[0];
            if (k === "?") { a.appendChild(this.box("font-size:40px;line-height:52px;font-weight:800;padding:26px 0 12px;border-bottom:4px solid #212326", "", r[1])); return; }
            if (k === "!") { a.appendChild(this.box("margin:14px 0;padding:14px 26px;border-left:10px solid #b32f35;font-size:37px;line-height:48px;font-weight:700;color:#b32f35", "", r[1])); return; }
            if (k === "-") { a.appendChild(this.box("padding:14px 36px 14px 88px;font-size:34px;line-height:45px;border-bottom:2px solid #a9abaa;color:#55585c", "", r[1])); return; }
            if (k === ">") { const x = this.nnGet(r[1]), b = this.box("display:flex;align-items:center;min-height:84px;padding:0 16px 0 88px;border-bottom:2px solid #a9abaa;font-size:37px", "", null, "nn:open," + r[1]); dc6Add(b, this.box("flex:1 1 auto", "", r[2] || "Go to"), this.box("font-weight:800;color:#3b45b4", "", x[1])); a.appendChild(b); return; }
            const on = !!done[i], b = this.box("position:relative;display:flex;align-items:center;min-height:84px;padding-right:16px;border-bottom:2px solid #a9abaa;font-size:38px" + (on ? ";color:#66696c" : ""), "", null, "nn:tick," + i);
            dc6Add(b, this.box("width:48px;height:48px;border:4px solid #212326;margin:0 32px 0 8px;flex:0 0 auto"), this.box("flex:1 1 auto;padding-right:30px", "", r[0]), this.box("text-align:right;font-weight:700", "", r[1])); if (on) { const j = i * 7 % 5; b.appendChild(this.svg(4, 0, 90, 84, "", this.line_("M" + (8 + j) + " 44 C" + (14 + j) + " 48 20 56 25 64 C34 42 50 20 " + (72 + j) + " 6", "#212326", 7))); } a.appendChild(b);
        });
        const ft = this.box("position:absolute;left:0;right:0;bottom:0;height:92px;display:flex;align-items:center"), u = this.btn("Up", "scroll:up"), dn = this.btn("Down", "scroll:down"); u.style.width = dn.style.width = "170px"; dn.style.marginLeft = "12px";
        dc6Add(ft, this.box("flex:1 1 auto;font-size:31px", "x-mut", "Based on the DC-6 operation manual. The simulated aircraft may not have every item."), u, dn); p.appendChild(ft);
    },

    same() {
        const m = this.seen; if (!m || Date.now() - (this.drewAt || 0) > (this.eco ? 6000 : 3000)) { return false; }
        for (const k in m) { const i = k.lastIndexOf("|"), n = k.slice(0, i); if (!dc6Same(n, m[k], this.sim(n, k.slice(i + 1)))) { return false; } } return true;
    },

    /* ----- controllers ----- */
    pAtc(p) {
        const net = this.net; this.head(p, [this.btn("VATSIM", "net:VATSIM", net === "VATSIM" ? "sel" : ""), this.btn("IVAO", "net:IVAO", net === "IVAO" ? "sel" : ""), this.btn("Refresh", "net:")]);
        const col = (l, title, i) => {
            const c = this.box("position:absolute;top:114px;bottom:0;width:910px;left:" + l + "px;padding:22px 34px", "x-card"), e = DC6Online.get(net, i), a = DC6Data.airport(i); p.appendChild(c);
            dc6Add(c, dc6Add(this.box("display:flex;align-items:center;height:92px"), this.box("font-size:34px;font-weight:700;color:#3e4044;width:190px", "", title), this.box("font-size:58px;font-weight:700;margin-right:24px", "", i || "Not set"), this.box("font-size:34px;flex:1 1 auto;white-space:nowrap;overflow:hidden", "x-mut", a ? a.name : "")));
            if (!e) { c.appendChild(this.box("font-size:38px;line-height:52px", "x-mut", "Set the flight in Plan.")); return; }
            if (!e.list.length) { c.appendChild(this.box("font-size:38px;line-height:52px;margin-top:14px", "x-mut", e.busy ? "Checking " + net + "." : e.msg || "Nobody is online here.")); }
            e.list.slice(0, 7).forEach((x) => c.appendChild(dc6Add(this.box(DC6_ST.row + ";height:84px"), this.box("flex:1 1 auto;font-size:40px;font-weight:600;white-space:nowrap", "", x[0]), this.box("font-size:46px;white-space:nowrap", "x-t", x[1]))));
            if (e.atis) { c.appendChild(this.box("font-size:34px;line-height:46px;font-weight:700;color:#3e4044;margin-top:24px", "", "ATIS")); c.appendChild(this.box("font-size:32px;line-height:42px;max-height:" + (e.list.length > 4 ? 336 : 504) + "px;overflow:hidden", "x-t", e.atis)); }
        };
        col(0, "Departure", this.dep()); col(946, "Arrival", this.arr());
    },
    netAct(a) { if (a) { this.net = a; this.save("NET", a); } [this.dep(), this.arr()].forEach((i) => { if (i) { DC6Online.get(this.net, i, !a); } }); },

    /* ----- navigation log: times and fuel are written in as each point goes by ----- */
    nlTrack(t, fuel, f) {
        const r = this.routePts().pts; if (r.length < 2) { return; } if (!this.nl || this.nl.off !== f.off) { this.nl = { off: f.off, fuel: fuel, i: 1, pass: {} }; this.nl.pass[r[0].n] = [this.sim("E:ZULU TIME", "seconds"), fuel]; }
        const n = this.nl, i = this.legNow(r); if (i > n.i) { const q = r[i - 1]; if (!n.pass[q.n]) { n.pass[q.n] = [this.sim("E:ZULU TIME", "seconds"), fuel]; this.next = 0; } n.i = i; }
    },
    nlEnd(fuel) { const r = this.routePts().pts, n = this.nl, q = r[r.length - 1], me = this.me(); if (n && q && me && this.gc(q, me) < 8) { n.pass[q.n] = [this.sim("E:ZULU TIME", "seconds"), fuel]; } },
    nlAct(a) {
        const q = this.routePts().pts[Number(a)]; if (!q) { return; } const n = this.nl = this.nl || { off: 0, fuel: NaN, i: 1, pass: {} };
        if (n.pass[q.n]) { const o = n.pass[q.n]; delete n.pass[q.n]; this.toast("Rubbed out " + q.n + ".", 6000, () => { n.pass[q.n] = o; this.next = 0; }); } else { n.pass[q.n] = [this.sim("E:ZULU TIME", "seconds"), this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds")]; }
    },
    pNlog(p) {
        this.head(p, this.unitBtns()); if (this.gpsClash()) { this.pClash(p); return; } const r = this.routePts().pts;
        if (this.mode() === "none" || r.length < 2) { p.appendChild(this.box("position:absolute;left:0;top:140px;font-size:44px", "", "Set up a flight and its route is listed here.")); const b = this.btn("Set up flight", "tab:summary", "dk"); b.style.cssText = "position:absolute;left:0;top:230px"; p.appendChild(b); return; }
        const g = this.ground(), n = this.nl || { pass: {} }, act = g ? 0 : this.legNow(r), me = this.me(), z = this.sim("E:ZULU TIME", "seconds"), two = (x) => ("0" + Math.floor(x)).slice(-2), hm = (s) => { s = ((Math.round(s / 60) * 60) % 86400 + 86400) % 86400; return two(s / 3600) + two(s % 3600 / 60); };
        const cum = [0]; for (let i = 1; i < r.length; i++) { cum.push(cum[i - 1] + this.gc(r[i - 1], r[i])); } const all = cum[cum.length - 1];
        /* before takeoff: the plan's own time and fuel, spread over the distance */
        const need = this.mode() === "own" ? this.fuelNeed(this.planIn()) : null, hr = this.plan ? dc6Num((this.plan.times || {}).est_time_enroute) / 3600 : need ? need.hr : NaN, kt = !g ? this.speed() : hr > 0 ? all / hr : 215;
        if (g || !n.trip) { n.trip = this.plan ? this.sbWt((this.plan.fuel || {}).enroute_burn) : need ? need.trip : NaN; } const f0 = isFinite(n.fuel) ? n.fuel : this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), num = (x) => isFinite(x) ? dc6Thousands(this.units === "kg" ? x * KG_PER_LB : x) : "";
        const w = [0, 170, 190, 170, 170, 210, 230, 250], cell = (i, t, css, cls) => this.box((i ? "width:" + w[i] + "px;text-align:center" : "flex:1 1 auto;overflow:hidden") + ";white-space:nowrap;" + (css || ""), cls || "", t);
        const hd = this.box("position:absolute;left:0;right:0;top:114px;height:58px;line-height:50px;display:flex;border-bottom:5px solid #212326;font-size:32px;font-weight:700;color:#3e4044;padding:0 14px"); ["Point", "Course", "Distance", "Time", "ETA", "Plan fuel", "Passed", "Fuel left"].forEach((t, i) => hd.appendChild(cell(i, t))); p.appendChild(hd);
        const area = this.box("top:172px;bottom:112px", "x-scroll"); area.id = "xScroll"; area.setAttribute("data-drag", "nlog"); p.appendChild(area); let from = me && act ? this.gc(me, r[act]) : NaN;
        r.forEach((q, i) => {
            const l = i ? this.leg(r[i - 1], q) : null, on = i === act && i > 0, P = n.pass[q.n], ahead = !g && i >= act && act > 0, togo = ahead ? from + cum[i] - cum[act] : NaN, j = i * 7 % 5 - 2, line = this.box("position:relative;display:flex;align-items:center;height:98px;padding:0 14px;border-bottom:2px solid #a9abaa" + (P && !on ? ";color:#55585c" : ""), "", null, "nl:" + i);
            if (on) { line.appendChild(this.box("position:absolute;left:0;right:0;top:8px;bottom:8px;background:" + (this.dark ? "#6b5f1e" : DC6_HI))); }
            const pf = isFinite(n.trip) && all > 0 ? f0 - n.trip * cum[i] / all : NaN, less = P && isFinite(pf) && P[1] < pf - Math.max(200, n.trip * 0.05), T = ";font-size:38px;position:relative";
            const nm = this.box("position:relative;" + DC6_ST.grow); dc6Add(nm, this.box("font-size:44px;line-height:50px;font-weight:700", "", q.n), this.box("font-size:30px;line-height:36px;color:#55585c", "", q.aid ? (q.aid.nm ? q.aid.nm + " " : "") + q.aid.f : q.end ? (DC6Data.airport(q.n) || {}).name || "" : "Waypoint"));
            dc6Add(line, nm, cell(1, l ? this.deg(l.inn) : "", T, "x-t"), cell(2, l ? Math.round(l.nm) + " nm" : "", T, "x-t"), cell(3, l ? this.hm(l.nm / kt * 3600).replace(" min", "") + (l.nm / kt < 1 ? " min" : "") : "", T, "x-t"), cell(4, ahead && !P && isFinite(togo) ? hm(z + togo / kt * 3600) : "", T, "x-t"), cell(5, num(pf), T, "x-t"));
            [P ? hm(P[0]) : "", P ? num(P[1]) : ""].forEach((t, k) => { const c = cell(6 + k, null, "position:relative;height:98px"); if (t) { c.appendChild(this.hand("font-size:64px;line-height:92px;transform:rotate(" + (j * 0.8).toFixed(1) + "deg)" + (k && less ? ";color:#b32f35" : ""), t)); } else { c.appendChild(this.box("position:absolute;left:26px;right:26px;bottom:20px;border-bottom:2px dashed #66696c")); } line.appendChild(c); }); this.copList().filter((c) => c.seg === i).forEach((c) => area.appendChild(this.copLine(c))); area.appendChild(line);
        });
        const ft = this.box("position:absolute;left:0;right:0;bottom:0;height:92px;display:flex;align-items:center"), u = this.btn("Up", "scroll:up"), dn = this.btn("Down", "scroll:down"); u.style.width = dn.style.width = "170px"; dn.style.marginLeft = "12px";
        dc6Add(ft, this.box("flex:1 1 auto;font-size:35px;font-weight:600", "", dc6Thousands(all) + " nm at " + Math.round(kt) + " kt. " + (g && !Object.keys(n.pass).length ? "Fills in by itself after takeoff." : "Tap a line to write or rub out a time.")), u, dn); p.appendChild(ft);
    },

    /* ----- engine history: level flight only, and each engine against the other three, so power and weather cancel out ----- */
    hKey() { return (this.cargoPlane() ? "HEALTHA_" : "HEALTHB_") + this.livTag(); },
    hRead() { const k = this.hKey(); if (this.hFor === k) { return this.hist; } this.hFor = k; this.hist = []; try { const l = JSON.parse(DC6Store.get(k) || "[]"); if (Array.isArray(l)) { this.hist = l.filter((x) => x && x.length === 5); } } catch (e) { /* start afresh */ } return this.hist; },
    hSample(f, now) {
        if (now - (f.hs || 0) < 5000) { return; } f.hs = now; const E = [1, 2, 3, 4], v = (n, u) => E.map((i) => this.sim(n + ":" + i, u)), rpm = v("GENERAL ENG RPM", "rpm");
        if (!(this.sim("PLANE ALT ABOVE GROUND", "feet") > 2500) || Math.abs(this.sim("VERTICAL SPEED", "feet per minute") || 0) > 400 || rpm.some((x) => !(x > 1300 && x < 2450))) { return; }
        const s = [v("RECIP ENG CYLINDER HEAD TEMPERATURE", "celsius"), v("GENERAL ENG OIL TEMPERATURE", "celsius"), v("GENERAL ENG OIL PRESSURE", "psi")]; if (s.some((l) => l.some((x) => !isFinite(x)))) { return; }
        f.hn = (f.hn || 0) + 1; f.hv = f.hv || s.map(() => [0, 0, 0, 0]); s.forEach((l, i) => l.forEach((x, e) => { f.hv[i][e] += x; }));
    },
    hSave(f, date) {
        if (!(f.hn >= 12)) { return; } const l = this.hRead(), avg = f.hv.map((a) => a.map((x) => Math.round(x / f.hn * 10) / 10)); l.push([date, avg[0], avg[1], avg[2], [1, 2, 3, 4].map((i) => Math.round(this.L("Engine" + i + "Health") || 0))]); this.hist = l.slice(-24); this.save(this.hKey(), JSON.stringify(this.hist));
    },
    hTrend(l, e) {
        /* a repair starts the comparison again */
        let s = 0; for (let i = 1; i < l.length; i++) { if (l[i][4][e] < l[i - 1][4][e]) { s = i; } } const a = l.slice(s); if (a.length < 4) { return { n: a.length }; }
        const dev = (x, k) => x[k][e] - [0, 1, 2, 3].filter((q) => q !== e).reduce((t, q) => t + x[k][q], 0) / 3, mean = (b, k) => b.reduce((t, x) => t + dev(x, k), 0) / b.length, h = Math.max(2, Math.min(5, a.length - 2)), first = a.slice(0, h), last = a.slice(-2), d = [1, 2, 3].map((k) => mean(last, k) - mean(first, k));
        const o = []; if (d[0] > 8) { o.push("Heads " + Math.round(d[0]) + " C hotter"); } if (d[1] > 6) { o.push("Oil " + Math.round(d[1]) + " C hotter"); } if (d[2] < -5) { o.push("Oil pressure down " + Math.round(-d[2]) + " psi"); } return { n: a.length, bad: o };
    },
    pHealth(p) {
        const l = this.hRead(); this.head(p, l.length ? [this.btn(this.armed === "healthclear" ? "Press again" : "Clear history", "healthclear", this.armed === "healthclear" ? "rd" : "")] : []);
        if (!l.length) { p.appendChild(this.box("position:absolute;left:0;top:140px;right:0;font-size:42px;line-height:58px", "", "Nothing here yet. Each flight with a few minutes of level cruise adds one entry: cylinder head and oil temperature, and oil pressure, for every engine.")); return; }
        const K = [["Cylinder heads", 1, "C"], ["Oil temperature", 2, "C"], ["Oil pressure", 3, "psi"]], R = K.map((k) => { const v = []; l.forEach((x) => v.push.apply(v, x[k[1]])); const a = Math.min.apply(null, v), b = Math.max.apply(null, v), m = Math.max(4, (b - a) * 0.15); return [a - m, b + m]; }), W = 452, sm = this.box("position:absolute;left:0;right:0;top:114px;display:flex"); p.appendChild(sm);
        [0, 1, 2, 3].forEach((e) => {
            const t = this.hTrend(l, e), lv = l[l.length - 1][4][e], worn = lv >= 2, bad = t.bad && t.bad.length || worn, c = this.box("position:relative;width:" + W + "px;height:1056px;margin-right:" + (e < 3 ? 29 : 0) + "px;padding:20px 26px", "x-card"); sm.appendChild(c);
            c.appendChild(this.box("font-size:46px;line-height:58px;font-weight:800", "", "Engine " + (e + 1))); const note = t.bad && t.bad.length ? "getting worse" : worn ? "needs service" : t.bad ? "steady" : "looks fine";
            c.appendChild(this.hand("font-size:58px;line-height:66px;color:" + (bad ? "#b32f35" : "#2c5f43"), note)); c.appendChild(this.box("font-size:30px;line-height:38px;height:80px;overflow:hidden" + (bad ? ";color:#b32f35;font-weight:700" : ";color:#55585c"), "", t.bad && t.bad.length ? t.bad.slice(0, 2).join(". ") : worn ? "PMDG rates it " + DC6_LEVEL[Math.min(lv, DC6_LEVEL.length - 1)][0].toLowerCase() + "." : t.bad ? "No change against the other three." : "Trends show after " + (4 - t.n) + " more flight" + (t.n === 3 ? "." : "s.")));
            K.forEach((k, i) => {
                const y = 226 + i * 280, v = l.map((x) => x[k[1]][e]), a = R[i][0], b = R[i][1], w = W - 60, X = (q) => v.length > 1 ? 8 + q / (v.length - 1) * (w - 16) : w / 2, Y = (q) => 132 - (q - a) / (b - a) * 124, d = v.map((q, j) => (j ? "L" : "M") + X(j).toFixed(0) + " " + Y(q).toFixed(0)).join(" "), z = v.length - 1;
                dc6Add(c, this.box("position:absolute;left:26px;top:" + y + "px;font-size:30px;line-height:44px;font-weight:600", "", k[0]), this.box("position:absolute;right:26px;top:" + y + "px;font-size:36px;line-height:44px", "x-t", Math.round(v[z]) + " " + k[2]));
                c.appendChild(this.svg(26, y + 52, w, 146, "", this.line_("M0 140 H" + w, "#a9abaa", 3) + (z ? this.line_(d, "#212326", 5) : "") + '<circle cx="' + X(z).toFixed(0) + '" cy="' + Y(v[z]).toFixed(0) + '" r="9" style="fill:' + this.ink(bad ? "#b32f35" : "#3b45b4") + '"/>'));
            });
        });
        p.appendChild(this.box("position:absolute;left:0;bottom:0;right:0;font-size:32px;line-height:44px", "x-mut", (l.length === 1 ? "One flight" : l.length + " flights") + ", the last on " + l[l.length - 1][0] + ". Measured in level flight on the " + (this.cargoPlane() ? "DC-6A" : "DC-6B") + "."));
    }
});
