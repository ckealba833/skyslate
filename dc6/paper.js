/* ---------- the paper tablet: cover, front page, forms, pens ---------- */
const DC6_HI = "#ede36b", DC6_PENS = { black: "#212326", red: "#b32f35", blue: "#3b45b4", hi: "#e3d64a" };
const DC6_ICONS = (() => {
    const W = "#ffffff", p = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x || "") + "/>", l = (d, s, w) => '<path d="' + d + '" fill="none" stroke="' + s + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>', c = (x, y, r, f, e) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (e || "") + "/>", q = (x, y, w, h, r, f) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + f + '"/>';
    return {
        lists: ["#3e7a58", "#a9cdb8", (k, t) => q(36, 22, 58, 74, 13, W) + l("M48 46 l6 6 l11 -12 M48 71 l6 6 l11 -12", k, 6.5) + l("M75 47 h8 M75 72 h8", t, 6.5)],
        maps: ["#6a71c4", "#bfc4ec", (k, t) => '<ellipse cx="65" cy="90" rx="32" ry="10" fill="' + t + '"/>' + p("M65 91 C59 91 39 66 39 47 a26 26 0 0 1 52 0 C91 66 71 91 65 91 Z", W) + c(65, 47, 10, k)],
        wx: ["#87853a", "#dad88f", (k, t) => c(81, 44, 19, t) + p("M46 89 a17 17 0 0 1 -1 -34 a23 23 0 0 1 43 3 a15.5 15.5 0 0 1 -1 31 Z", W)],
        note: ["#b9504c", "#ebb9b4", (k, t) => l("M34 92 C50 84 60 98 76 90 C84 86 90 88 96 91", t, 7) + '<g transform="rotate(42 65 52)">' + p("M55 34 a10 10 0 0 1 20 0 V38 H55 Z", t) + p("M55 43 H75 V69 C75 73 69 85 65 85 C61 85 55 73 55 69 Z", W) + "</g>"],
        ground: ["#b4704f", "#ebcbb4", (k, t) => q(26, 34, 48, 44, 11, W) + p("M78 47 H89 C95 47 104 58 104 65 V70 a8 8 0 0 1 -8 8 H78 Z", t) + c(46, 80, 11, W, ' stroke="' + k + '" stroke-width="5"') + c(87, 80, 11, W, ' stroke="' + k + '" stroke-width="5"')],
        eng: ["#6f7f93", "#c6d0db", (k, t) => [0, 120, 240].map((a) => p("M65 60 C54 50 54 24 65 20 C76 24 76 50 65 60 Z", W, ' transform="rotate(' + a + ' 65 60)"')).join("") + c(65, 60, 12, t, ' stroke="' + k + '" stroke-width="5"')],
        book: ["#5b5f9e", "#bdc0e2", (k, t) => q(34, 22, 62, 74, 13, t) + p("M50 22 H83 a13 13 0 0 1 13 13 V83 a13 13 0 0 1 -13 13 H50 Z", W) + l("M62 46 H83 M62 62 H76", k, 6.5)],
        options: ["#77776f", "#c9c9c1", (k, t) => l("M34 43 H96 M34 76 H96", t, 10) + c(52, 43, 13, W) + c(79, 76, 13, W)]
    };
})();
Object.assign(DC6Efb.prototype, {
    /* ----- small paper pieces. Drawn by the tablet, so they never catch a tap ----- */
    svg(x, y, w, h, vb, body) { const b = this.box("position:absolute;left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;pointer-events:none"); b.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="' + (vb || "0 0 " + w + " " + h) + '" style="position:absolute;left:0;top:0">' + body + "</svg>"; return b; },
    line_(d, c, w) { return '<path d="' + d + '" style="fill:none;stroke:' + c + ";stroke-width:" + w + ';stroke-linecap:round;stroke-linejoin:round"/>'; },
    /* a red pen ring round something that needs attention */
    ring(x, y, w, h) { const X = (v) => (v * w).toFixed(1), Y = (v) => (v * h).toFixed(1); return this.svg(x - 8, y - 8, w + 16, h + 16, "-8 -8 " + (w + 16) + " " + (h + 16), this.line_("M" + X(0.18) + " " + Y(0.16) + " C" + X(0.48) + " " + Y(-0.05) + " " + X(0.98) + " " + Y(0.02) + " " + X(1) + " " + Y(0.44) + " C" + X(1.01) + " " + Y(0.98) + " " + X(0.24) + " " + Y(1.08) + " " + X(0.06) + " " + Y(0.8) + " C" + X(-0.05) + " " + Y(0.5) + " " + X(0.1) + " " + Y(0.16) + " " + X(0.42) + " " + Y(0.06), "#b32f35", 6)); },
    strike(x, y, w, n) { const j = (n || 0) * 7 % 5; return this.svg(x, y, w, 20, "", this.line_("M3 " + (11 + j % 3) + " C" + (w * 0.3).toFixed(0) + " " + (5 + j) + " " + (w * 0.65).toFixed(0) + " " + (15 - j) + " " + (w - 4) + " " + (8 + j % 2), "#212326", 4)); },
    hand(css, text, act) { return this.box("white-space:nowrap;" + css, "x-hand", text, act); },
    red(x, y, text, size, act) { return this.hand("position:absolute;left:" + x + "px;top:" + y + "px;font-size:" + (size || 56) + "px;color:#b32f35;transform:rotate(-3deg);transform-origin:left top", text, act); },

    /* ----- the top of the page: the folded corner goes back to the front page ----- */
    header(full) {
        const top = this.el("xTabs"), body = this.el("xBody"), home = this.tab === "home", key = [this.tab, full, this.app, this.dark, this.units, this.dep(), this.arr()].join(); if (this.topFor === key) { return; } this.topFor = key;
        const bare = full || home; body.style.top = bare ? "0" : "172px"; body.style.height = bare ? "1502px" : "1330px"; top.textContent = ""; top.style.display = full ? "none" : "block"; this.el("xPens").style.display = home || this.tab === "options" ? "none" : "block";
        const f = dc6El("x-fold", null, home ? "lock" : "tab:home"); f.innerHTML = '<svg width="88" height="88" viewBox="0 0 76 76"><path d="M0 0 H72 L0 72 Z" fill="' + (this.dark ? "#0f0e0c" : "#bdbdb6") + '"/><path d="M72 0 L72 58 Q72 72 58 72 L0 72 Z" fill="' + (this.dark ? "#35312a" : "#cfcfc9") + '"/></svg>'; top.appendChild(f);
        if (home) { return; }
        const t = DC6_TABS.filter((x) => x[0] === this.group())[0], a = this.arr(), d = this.dep(), g = this.group(), h = this.box("", "x-title", t ? t[1] : ""), r = this.box("", "x-trip", (d ? d + (a ? " to " + a : "") : "")); if (g === "options") { r.textContent = "SkySlate EFB " + DC6_VERSION; }
        dc6Add(top, h, r); if (this.dark) { this.paintNight(top); }
    },

    /* ----- the cover: shown when the tablet comes on, and from the front page's corner ----- */
    lock(on, boot) {
        this.next = 0;
        const s = this.el("xSplash"); this.locked = !!on; s.style.display = on || boot ? "block" : "none"; s.className = this.dark ? "night" : ""; this.el("xBar").style.display = boot ? "block" : "none"; const h = this.el("xCover"); h.textContent = ""; this.coverAt = 0;
        if (on) { s.setAttribute("data-act", "unlock"); } else { s.removeAttribute("data-act"); } this.cover();
    },
    cover() {
        if (!this.locked && !this.boot || Date.now() - (this.coverAt || 0) < 2000) { return; } this.coverAt = Date.now(); const h = this.el("xCover"), z = this.sim("E:LOCAL TIME", "seconds"), two = (n) => ("0" + Math.floor(n)).slice(-2), nx = this.nextStep(), d = this.dep(), a = this.arr(); h.textContent = "";
        dc6Add(h, dc6El("c-time", isFinite(z) ? two(z / 3600) + ":" + two(z % 3600 / 60) : ""), dc6El("c-trip", d && a ? d + " to " + a : this.cargoPlane() ? "DC-6A" : "DC-6B"), dc6El("c-next", this.locked ? nx ? "Next: " + nx[0].charAt(0).toLowerCase() + nx[0].slice(1) : "" : "SkySlate EFB"), dc6El("c-tap", this.locked ? "Tap to open" : ""));
    },

    /* ----- front page ----- */
    pIndex(p) {
        const w = this.weights(), g = this.ground(), dep = this.dep(), arr = this.arr(), l = this.left(), z = this.sim("E:ZULU TIME", "seconds"), two = (n) => ("0" + Math.floor(n)).slice(-2), nm = (i) => { const a = DC6Data.airport(i); return a ? a.name : i; }, plane = this.cargoPlane() ? "DC-6A" : "DC-6B";
        p.appendChild(this.box("position:absolute;left:0;top:74px;font-size:138px;line-height:132px;font-weight:800;letter-spacing:-6px;white-space:nowrap", "", dep && arr ? dep : "No flight", "tab:summary")); p.appendChild(this.box("position:absolute;left:0;top:204px;font-size:138px;line-height:132px;font-weight:800;letter-spacing:-6px;white-space:nowrap", "", dep && arr ? "to " + arr : "yet", "tab:summary"));
        p.appendChild(this.box("position:absolute;left:0;top:362px;width:930px;font-size:35px;line-height:46px;font-weight:700;white-space:nowrap;overflow:hidden", "", dep && arr ? plane + ", " + (l && !g ? dc6Thousands(l.nm) + " nm to go" + (isFinite(l.sec) ? ", about " + this.hm(l.sec) : "") : this.flightLine()) : plane + (dep ? " at " + nm(dep) : "")));
        /* the flight in five steps. The one to do now is highlighted */
        const st = this.stage(), now = [1, 2, 3, 3, 4, 5, 6][st], loadable = this.loadTime(), pl = loadable ? this.planLoad() : null, diff = pl ? this.planDiff(pl) : [];
        const perf = (s) => { const q = this.perfInputs(s), miss = [q.lb, q.elev, q.oat, q.wind].some((x) => !isFinite(x[0])); return miss ? null : { q: q, r: this.perfResult(s, q) }; }, T = perf("to"), D = perf("ld");
        const short = pl && isFinite(pl.fuel) ? pl.fuel - w.fuel : 0, bal = this.balance(w), over = w.gross - w.max;
        const load = over > 1 ? ["Over maximum weight by " + this.wt(over), 1] : w.people + w.cargo < 400 && !diff.length ? ["Nobody and nothing aboard yet", 0] : bal && !(bal < 0 && diff.length) ? [bal < 0 ? "Nose heavy" : g ? "Too much weight in the tail" : "Tail heavy", 1] : diff.indexOf("fuel") >= 0 && Math.abs(short) > 1 ? ["Fuel is " + this.wt(Math.abs(short)) + (short > 0 ? " short" : " over"), 1] : diff.length ? ["Not loaded yet", 1] : [this.wt(w.gross) + ", within limits", 0];
        const fly = this.cruise(), steps = [
            ["Plan", this.gpsClash() ? "This route needs GPS" : dep && arr ? (this.routeName() || "No VORs on the way") + (this.navSource() === "vor" && this.vr && this.vr.list.length ? " by " + this.vr.list.slice(0, 3).map((a) => a.id).join(", ") : "") : "Set up your flight", "plan", this.gpsClash()],
            ["Load", load[0], "load", !!load[1]],
            ["Take off", T ? "Runway " + (T.q.rwy[0] || "--") + ", V1 " + T.r.speeds[0][1] + (T.r.bad ? ". " + T.r.stamp : "") : dep ? "Waiting for the weather" : "Speeds and runway", "perf", !!(T && T.r.bad) && now <= 3],
            ["Fly", fly > 0 ? dc6Thousands(fly) + " ft" + (l && isFinite(l.sec) && !g ? ", " + this.hm(l.sec) + " left" : "") : "Fuel and navigation log", "fly", false],
            ["Land", arr && D ? "Runway " + (D.q.rwy[0] || "--") + ", " + D.r.speeds[0][1].replace(" kt", " knots") + (D.r.bad ? ". " + D.r.stamp : "") : arr ? "Waiting for the weather" : "Speeds and runway", "land", !!(arr && D && D.r.bad)]];
        steps.forEach((s, i) => {
            const n = i + 1, y = 448 + i * 152, done = n < now && now < 7 && !(n === 2 && s[3]), on = n === now, b = this.box("position:absolute;left:0;top:" + y + "px;width:860px;height:136px" + (done ? ";color:#66696c" : ""), "", null, on && now === 6 ? "forget" : "tab:" + s[2]);
            b.appendChild(this.box("position:absolute;left:0;top:14px;font-size:92px;line-height:92px;font-weight:800;letter-spacing:-3px", "", String(n)));
            if (on) { b.appendChild(this.box("position:absolute;left:90px;top:12px;width:" + (s[0].length * 23 + 34) + "px;height:48px;background:" + (this.dark ? "#6b5f1e" : DC6_HI))); }
            b.appendChild(this.box("position:absolute;left:104px;top:8px;font-size:43px;line-height:54px;font-weight:800", "", s[0])); b.appendChild(this.box("position:absolute;left:104px;top:62px;width:756px;font-size:34px;line-height:46px;white-space:nowrap;overflow:hidden" + (s[3] && !done ? ";color:#b32f35;font-weight:700" : ""), "", s[1]));
            if (done) { b.appendChild(this.strike(94, 26, s[0].length * 23 + 28, i)); } p.appendChild(b);
        });
        if (now === 6) { p.appendChild(this.red(4, 1250, "flight finished, tap here for a new one", 54, "forget")); }
        else if (loadable && diff.length && now === 2) { p.appendChild(this.ring(86, 658, Math.min(790, load[0].length * 17 + 44), 62)); }
        /* what needs attention, in red pen */
        const al = now === 6 ? [] : this.alerts().filter((x) => !/^(Over maximum|Tail heavy|The tail is|Too much weight)/.test(x[0]));
        al.slice(0, 3).forEach((x, i) => p.appendChild(this.red(4 + i * 14, 1226 + i * 56, i === 2 && al.length > 3 ? "and " + (al.length - 2) + " more things" : x[0].charAt(0).toLowerCase() + x[0].slice(1), 54, x[1])));
        /* right: date, picture, apps */
        const e = DC6Data.weather(g ? dep : arr), k = e && e.raw ? dc6Sky(e.raw) : null, X = 950, W = 906;
        p.appendChild(this.box("position:absolute;left:" + X + "px;top:84px;width:" + W + "px;text-align:right;font-size:34px;line-height:44px;font-weight:700", "", (isFinite(z) ? two(z / 3600) + ":" + two(z % 3600 / 60) + " UTC" : ""), "tab:weather"));
        p.appendChild(this.box("position:absolute;left:" + X + "px;top:128px;width:" + W + "px;text-align:right;font-size:34px;line-height:44px;font-weight:700;white-space:nowrap;overflow:hidden", "", k ? [(g ? dep : arr), k.temp, k.wind].filter((y) => y).join(", ") : "", "tab:weather"));
        p.appendChild(this.box("position:absolute;left:" + X + "px;top:190px;width:" + W + "px;height:470px", "x-photo"));
        ["lists", "maps", "wx", "note", "ground", "eng", "book", "options"].forEach((id, i) => {
            const o = DC6_ICONS[id], t = this.box("position:absolute;left:" + (X + i % 4 * 236) + "px;top:" + (704 + Math.floor(i / 4) * 274) + "px;width:198px;height:246px", "", null, "tab:" + id), c = dc6El("x-cover"); c.style.cssText = "background:" + o[0]; c.innerHTML = '<svg width="198" height="180" viewBox="0 0 130 118">' + o[2](o[0], o[1]) + "</svg>";
            p.appendChild(dc6Add(t, c, this.box("position:absolute;left:0;right:-30px;top:190px;font-size:33px;line-height:44px;font-weight:700;white-space:nowrap", "", DC6_TABS.filter((y) => y[0] === id)[0][1])));
        });
        /* time */
        const t = this.box("position:absolute;left:" + X + "px;top:1312px;width:" + W + "px;height:92px;border-top:3px solid #a9abaa;display:flex;align-items:center"); t.appendChild(this.box("flex:1 1 auto;font-size:34px;font-weight:700", "", "Time acceleration"));
        this.rateBtns().forEach((b) => { b.style.width = "120px"; b.style.height = "76px"; b.style.lineHeight = "70px"; b.style.marginLeft = "12px"; b.style.padding = "0"; t.appendChild(b); }); p.appendChild(t); this.summary(p);
    },

    /* ----- load sheet: a paper form with the figures written in ----- */
    pLoad(p) {
        const w = this.weights(), busy = this.slowBusy(), b = [], g = this.ground(), pl = this.loadTime() ? this.planLoad() : null, diff = pl && g ? this.planDiff(pl) : [], off = (k) => diff.indexOf(k) >= 0;
        if (busy) { b.push(this.btn("Finish", "slow:finish"), this.btn("Stop", "slow:stop", "rd")); }
        else if (pl) { b.push(this.matched() ? this.box("font-size:36px;font-weight:700;color:#2c5f43;padding:0 14px", "", this.mode() === "own" ? "Matches your plan" : "Matches SimBrief") : this.btn(this.mode() === "own" ? isFinite(pl.pax) || isFinite(pl.low) ? "Load your plan" : "Load planned fuel" : "Load from SimBrief", "loadplan", "dk")); }
        const W = { I: "Instant", F: "Fast", R: "Realistic" }; this.head(p, [this.ddBtn("Speed: " + (W[this.speedAll()] || "Mixed"), "speed")].concat(b, this.unitBtns()));
        if (this.menu === "speed") { this.menuBox(p, "right:0;top:104px", [["Everything", "all"], ["Fuel", "fuel"]].concat(this.cargoPlane() ? [] : [["Passengers", "pax"]], [["Cargo", "cargo"]]).map((x) => [x[0] + ": " + (W[x[1] === "all" ? this.speedAll() : this.spd[x[1]]] || "Mixed"), "Tap for the next speed", "speed:" + x[1], (x[1] === "all" ? this.speedAll() : this.spd[x[1]]) !== "I"])); }
        const num = (x) => isFinite(x) ? dc6Thousands(this.units === "kg" ? x * KG_PER_LB : x) : "--", L = this.box("position:absolute;left:0;top:114px;width:892px;bottom:0"), R = this.box("position:absolute;left:964px;right:0;top:114px;bottom:0"); dc6Add(p, L, R);
        const head = (t, r) => dc6Add(this.box("display:flex;height:56px;line-height:52px;border-bottom:4px solid #212326"), this.box("flex:1 1 auto;font-size:40px;font-weight:800", "", t), this.box("font-size:32px;color:#55585c", "", r || "")); L.appendChild(head("On board", "Tap a figure to write it"));
        const zf = w.gross - w.fuel, trip = this.plan ? this.sbWt((this.plan.fuel || {}).enroute_burn) + (this.sbWt((this.plan.fuel || {}).taxi) || 0) : this.ownTrip(), ldg = g ? w.gross - trip : this.landLb() || w.gross; let y = 56;
        /* label, figure, buttons or limit. note: red pen beside the figure */
        const row = (o) => {
            const H = 94, r = this.box("position:absolute;left:0;top:" + y + "px;width:892px;height:" + H + "px;border-bottom:2px solid #a9abaa"), v = String(o.v); y += H;
            r.appendChild(this.box("position:absolute;left:0;top:0;line-height:" + (o.sub ? 56 : 94) + "px;font-size:37px;white-space:nowrap;font-weight:" + (o.sum ? 800 : 500), "", o.n)); if (o.sub) { r.appendChild(this.box("position:absolute;left:0;top:50px;font-size:29px;line-height:36px;white-space:nowrap;color:#55585c", "", o.sub)); }
            r.appendChild(this.hand("position:absolute;right:" + (o.act ? 226 : 226) + "px;top:10px;font-size:74px;line-height:80px;text-align:right" + (o.bad ? ";color:#b32f35" : ""), v, o.act ? o.act + "set" : null));
            if (o.act) { const s = (t, a, l, d) => { const x = dc6El("x-step", t, a); x.style.cssText = "position:absolute;top:9px;left:" + l + "px;width:92px;height:76px;line-height:64px" + (d ? ";background:#212326;color:#f3f3f0" : ""); return x; }; dc6Add(r, s("-", o.act + "-1", 698, 0), s("+", o.act + "1", 800, 1)); }
            else if (o.max) { r.appendChild(this.box("position:absolute;right:0;top:0;width:206px;line-height:94px;font-size:32px;text-align:right;white-space:nowrap;color:#55585c", "", o.max)); }
            if (o.bad) { const cw = v.length * 29 + 46; r.appendChild(this.ring(892 - 226 - cw + 20, 4, cw, 84)); if (o.note) { r.appendChild(this.hand("position:absolute;right:" + (226 + cw + 6) + "px;top:20px;font-size:48px;line-height:54px;color:#b32f35;transform:rotate(-3deg)", o.note, o.fix || null)); } } L.appendChild(r);
        };
        row({ n: this.corrected() ? "Aircraft and crew" : "Aircraft", v: num(w.empty + this.crew()) });
        this.holds().slice().reverse().forEach((h) => {
            const pax = h[0] === "pax", v = this.L(h[3]) || 0, bad = off(pax ? "pax" : h[3]), want = pl ? (pax ? pl.pax : h[3] === "MainCargoLBS" ? pl.deck : pl.low) : NaN, act = pax ? "pax:" : "cargo:" + h[1] + ",", out = this.unloaded(h), tip = !pax && h[1] === "0" && g ? Math.max(0, Math.floor(this.bagsFor(30) / 100) * 100) : NaN;
            row({ n: h[2], sub: pax ? "68 seats, " + num(w.people) + " " + this.units : tip < h[4] ? "Tail tips over at " + this.wt(tip) : "Up to " + this.wt(h[4]) + (h[1] === "0" && !bad && this.corrected() && w.cargo > 1 ? ", " + num(this.stations(11, 11)) + " front, " + num(this.stations(12, 12)) + " rear" : ""), v: pax ? String(Math.round(v)) : num(v), act: act, bad: bad || out, note: out ? "tap to load" : isFinite(want) ? "plan " + (pax ? want : num(want)) : "", fix: out ? act + "load" : null });
        });
        const all = DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0);
        row({ n: "Zero fuel weight", v: num(zf), max: "of " + num(DC6_MZFW), sum: 1, bad: zf > DC6_MZFW + 1, note: "too heavy" });
        row({ n: "Fuel", sub: "Holds " + this.wt(all), v: num(w.fuel), act: "fuel:", bad: off("fuel"), note: pl ? "plan " + num(pl.fuel) : "" });
        const over = w.gross - w.max, cg = this.cg(), bl = this.cgLimits(w.gross), cbad = this.balance(w);
        row({ n: g ? "Takeoff weight" : "Weight now", v: num(w.gross), max: "of " + num(w.max), sum: 1, bad: over > 1, note: "too heavy" });
        row({ n: "Landing weight", v: num(ldg), max: "of " + num(DC6_MLW), bad: ldg > DC6_MLW + 1, note: "too heavy" });
        row({ n: "Balance", v: isFinite(cg) ? cg.toFixed(1) + "%" : "--", max: bl[0].toFixed(bl[0] % 1 ? 1 : 0) + " to " + bl[1] + "%", bad: !!cbad, note: cbad < 0 ? "nose heavy" : "tail heavy" });
        const bads = [cbad > 0 ? this.balanceFix(w, cbad) : "", over > 1 ? "Over by " + this.wt(over) : "", zf > DC6_MZFW + 1 ? "Zero fuel over by " + this.wt(zf - DC6_MZFW) : "", cbad < 0 ? this.balanceFix(w, cbad) : "", ldg > DC6_MLW + 1 ? "Landing over by " + this.wt(ldg - DC6_MLW) : ""].filter((x) => x), c = bads.length ? "#b32f35" : "#2c5f43";
        L.appendChild(this.box("position:absolute;left:0;top:" + (y + 26) + "px;width:532px;height:100px;line-height:100px;text-align:center;font-size:36px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;border-radius:20px;background:" + c, "", bads[0] || "Within limits, " + this.wt(-over) + " left"));
        const fm = this.btn("Fuel to maximum", "fuel:max"); fm.style.cssText = "position:absolute;left:556px;top:" + (y + 26) + "px;width:336px;height:100px;line-height:92px;padding:0"; L.appendChild(fm);
        L.appendChild(this.box("position:absolute;left:0;bottom:0;width:892px;font-size:31px;line-height:40px", "x-mut", busy ? this.slowText() : "Hold + or - to keep changing."));
        /* fuel by tank, left to right as they sit in the wing */
        R.appendChild(head("Fuel by tank", "Tap a tank")); const cw = 892;
        R.appendChild(this.svg(0, 70, cw, 250, "", [20, 77, 134].map((v) => this.line_("M0 " + v + " H" + cw, "#a9abaa", 1.5)).join("") + this.line_("M0 190 H" + cw, "#212326", 4)));
        [0, 4, 1, 5, 6, 2, 7, 3].forEach((i, n) => {
            const lb = this.tankLb(i), cap = this.tankCap(i), f = Math.max(0, Math.min(1, lb / cap || 0)), on = this.tankSel === i, main = i < 4, x = 4 + n * 110, d = this.box("position:absolute;left:" + x + "px;top:70px;width:100px;height:310px", "", null, "tsel:" + i);
            d.appendChild(this.box("position:absolute;left:10px;top:20px;width:80px;height:170px;border:3px dashed #66696c;border-bottom:0")); d.appendChild(this.box("position:absolute;left:10px;width:80px;top:" + (190 - f * 170).toFixed(1) + "px;height:" + (f * 170).toFixed(1) + "px;background:" + (main ? "#4f8e6c" : "#8d93d8")));
            if (on) { d.appendChild(this.box("position:absolute;left:-6px;top:198px;width:112px;height:44px;background:" + (this.dark ? "#6b5f1e" : DC6_HI))); }
            dc6Add(d, this.box("position:absolute;left:-10px;right:-10px;top:200px;font-size:30px;line-height:40px;text-align:center;white-space:nowrap;font-weight:" + (on ? 800 : 500), "", (main ? "Main " : "Alt ") + (i % 4 + 1)), this.hand("position:absolute;left:-14px;right:-14px;top:244px;font-size:42px;line-height:46px;text-align:center", num(lb))); R.appendChild(d);
        });
        const ti = this.tankSel, tr = this.box("position:absolute;left:0;top:378px;width:" + cw + "px;height:96px;border-top:2px solid #a9abaa;border-bottom:2px solid #a9abaa"), st = (t, a, l, d) => { const x = dc6El("x-step", t, a); x.style.cssText = "position:absolute;top:9px;left:" + l + "px;width:92px;height:76px;line-height:64px" + (d ? ";background:#212326;color:#f3f3f0" : ""); return x; };
        dc6Add(tr, this.box("position:absolute;left:0;top:0;line-height:92px;font-size:37px;font-weight:800", "", DC6_TANKS[ti][0]), this.hand("position:absolute;left:190px;top:8px;font-size:66px;line-height:76px", num(this.tankLb(ti)), "tank:" + ti + ",set"), this.box("position:absolute;left:400px;top:0;line-height:92px;font-size:32px;color:#55585c;white-space:nowrap", "", "of " + this.wt(this.tankCap(ti))), st("-", "tank:" + ti + ",-1", 698, 0), st("+", "tank:" + ti + ",1", 800, 1)); R.appendChild(tr);
        /* weight and balance */
        const hd = head("Weight and balance", ""); hd.style.position = "absolute"; hd.style.left = "0"; hd.style.top = "506px"; hd.style.width = cw + "px"; R.appendChild(hd);
        const k = this.units === "kg" ? KG_PER_LB : 1, x0 = 74, cx = (v) => x0 + (Math.max(4, Math.min(37, v)) - 4) * (cw - x0 - 20) / 33, cy = (v) => 484 - (Math.max(54000, Math.min(108000, v)) - 54000) * 424 / 54000, rear = bl[1], top = Math.min(w.max || DC6_MTOW, 108000), F = (v) => v.toFixed(1), fw = g ? 14 : 12;
        const env = "M" + F(cx(fw)) + " " + F(cy(54000)) + " L" + F(cx(fw)) + " " + F(cy(g ? Math.min(top, 90200) : top)) + (g && top > 90200 ? " L" + F(cx(Math.min(18, 14 + (top - 90200) / 12600 * 4))) + " " + F(cy(top)) : "") + " L" + F(cx(rear)) + " " + F(cy(top)) + " L" + F(cx(rear)) + " " + F(cy(54000)) + " Z";
        const txt = (x, yy, t, a, z) => '<text x="' + x + '" y="' + yy + '" style="font-family:Paper;font-size:' + (z || 28) + "px;fill:" + this.ink("#212326") + ";text-anchor:" + a + '">' + t + "</text>", grid = [60, 70, 80, 90, 100].map((t) => t * 1000), step = this.units === "kg" ? [25, 30, 35, 40, 45].map((t) => t * 1000 / KG_PER_LB) : grid;
        R.appendChild(this.svg(0, 566, cw, 540, "", '<path d="' + env + '" style="fill:#c9cdeb"/>' + step.map((v) => this.line_("M" + x0 + " " + F(cy(v)) + " H" + (cw - 10), "#a9abaa", 1.5) + txt(x0 - 14, F(cy(v) + 10), Math.round(v * k / 1000), "end")).join("") + [fw, 20, 26, rear].map((v) => txt(F(cx(v)), 524, v + "%", "middle")).join("") + this.line_(env, "#212326", 4)));
        const dot = (pct, lb, n, c2, up) => { if (!isFinite(pct) || !(lb > 0)) { return; } const px = cx(pct), py = cy(lb), right = pct < 24 && pct >= fw + 1, gap = lb > top + 1 || pct > rear || lb === w.gross && !!cbad ? 42 : 24, bad = pct > rear || lb > top + 1 || lb === w.gross && !!cbad, d = this.box("position:absolute;left:" + (px - 13).toFixed(0) + "px;top:" + (566 + py - 13).toFixed(0) + "px;width:26px;height:26px;border-radius:13px;background:" + (bad ? "#b32f35" : c2)); R.appendChild(d); R.appendChild(this.box("position:absolute;top:" + (566 + py - 22 + up).toFixed(0) + "px;" + (right ? "left:" + (px + gap).toFixed(0) + "px" : "right:" + (cw - px + gap).toFixed(0) + "px") + ";font-size:32px;line-height:44px;font-weight:700;white-space:nowrap" + (bad ? ";color:#b32f35" : ""), "", n)); if (bad) { R.appendChild(this.ring(px - 34, 566 + py - 34, 68, 68)); } };
        const near = Math.abs(cy(zf) - cy(w.gross)) < 40; dot(this.cg(null, true), zf, "Zero fuel", "#2c5f43", near ? 18 : 0); dot(cg, w.gross, g ? "Takeoff" : "Now", "#3b45b4", near ? -18 : 0);
    },

    /* the runway from above: the part this takeoff or landing uses is coloured */
    runway(need, len) {
        const W = 912, f = Math.max(0.04, Math.min(1, need / len)), bad = need > len, x = f * W, t = (v, a, s, b) => '<text x="' + v + '" y="142" style="font-family:Paper;font-size:30px;font-weight:' + (b ? 700 : 400) + ";fill:" + this.ink("#212326") + ";text-anchor:" + a + '">' + s + "</text>", d = this.box("position:relative;height:150px;margin-top:10px");
        d.appendChild(this.svg(0, 0, W, 160, "", '<rect x="0" y="16" width="' + W + '" height="78" rx="10" style="fill:' + (this.dark ? "#3a362e" : "#d0d0cb") + '"/><rect x="0" y="16" width="' + x.toFixed(0) + '" height="78" rx="10" style="fill:' + (bad ? "#b32f35" : "#4f8e6c") + '"/>' + '<path d="M26 55 H' + (W - 20) + '" style="fill:none;stroke:#ffffff;stroke-width:5;stroke-dasharray:36 26"/>' + (bad ? t(0, "start", "Needs " + dc6Thousands(need) + " ft, only " + dc6Thousands(len) + " ft here", 1) : this.line_("M" + x.toFixed(0) + " 4 V106", "#212326", 5) + t(Math.max(130, Math.min(W - 330, x)).toFixed(0), "middle", dc6Thousands(need) + " ft needed", 1) + t(W, "end", dc6Thousands(len) + " ft")))); return d;
    },

    /* ----- checklists: pencil ticks, finished lines crossed out, the next one highlighted ----- */
    pChecks(p) {
        this.autoTick(); const c = this.ck, ph = DC6_CHECKS[c.phase], isDone = (i) => c.done[c.phase + "." + i] > 0, done = (n) => DC6_CHECKS[n][1].filter((x, i) => c.done[n + "." + i] > 0).length, next = ph[1].findIndex((x, i) => !isDone(i));
        const hd = this.box("display:flex;align-items:center;height:96px"); hd.appendChild(this.box("flex:1 1 auto;font-size:56px;font-weight:800;letter-spacing:-1px", "", ph[0]));
        [this.btn("Clear list", "untick:one"), this.btn(this.armed === "untick" ? "Press again" : "Clear all", "untick:all", this.armed === "untick" ? "rd" : ""), this.btn("Non-normal", "tab:nn", "dk")].forEach((x) => { x.style.marginLeft = "14px"; hd.appendChild(x); }); p.appendChild(hd);
        const L = this.box("position:absolute;left:0;top:118px;width:1270px;bottom:0"), R = this.box("position:absolute;left:1330px;right:0;top:118px;bottom:0"); dc6Add(p, L, R);
        const H = Math.min(94, Math.floor(990 / ph[1].length));
        ph[1].forEach((x, i) => {
            const on = isDone(i), hi = i === next, live = x[2] ? x[2](this) : null, r = this.box("position:relative;display:flex;align-items:center;height:" + H + "px;border-bottom:2px solid #a9abaa;font-size:38px;padding-right:16px" + (on ? ";color:#66696c" : hi ? ";font-weight:700" : ""), "", null, "tick:" + i);
            if (hi) { r.appendChild(this.box("position:absolute;left:0;right:0;top:9px;bottom:9px;background:" + (this.dark ? "#6b5f1e" : DC6_HI))); }
            r.appendChild(this.box("position:relative;width:48px;height:48px;border:4px solid #212326;margin:0 32px 0 8px;flex:0 0 auto")); r.appendChild(this.box("position:relative;flex:1 1 auto;white-space:nowrap", "", x[0]));
            if (live && !on) { r.appendChild(this.box("position:relative;margin-right:26px;font-size:42px;color:" + (live[0] ? "#2c5f43" : "#b32f35"), "x-hand", "now " + live[1].toLowerCase())); }
            r.appendChild(this.box("position:relative;white-space:nowrap", "", x[1]));
            if (on) { const j = i * 7 % 5; r.appendChild(this.svg(4, H / 2 - 44, 90, 84, "", this.line_("M" + (8 + j) + " 44 C" + (14 + j) + " 48 20 56 25 64 C34 42 50 20 " + (72 + j) + " 6", "#212326", 7))); r.appendChild(this.strike(82, H / 2 - 10, 1176, i)); } L.appendChild(r);
        });
        const n = done(c.phase), full = n === ph[1].length, f = this.box("position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;height:104px"); f.appendChild(this.box("flex:1 1 auto;font-size:36px;font-weight:700", full ? "" : "x-mut", full ? "List complete." : ""));
        if (c.phase) { f.appendChild(this.btn("Previous", "phase:" + (c.phase - 1))); } if (c.phase + 1 < DC6_CHECKS.length) { const b = this.btn("Next: " + DC6_CHECKS[c.phase + 1][0].toLowerCase(), "phase:" + (c.phase + 1), full ? "dk" : ""); b.style.marginLeft = "14px"; f.appendChild(b); } L.appendChild(f);
        R.appendChild(this.box("font-size:40px;line-height:56px;font-weight:800;margin-bottom:6px", "", "All lists"));
        DC6_CHECKS.forEach((x, q) => { const d = done(q), k = d === x[1].length, r = this.box("position:relative;height:70px;line-height:68px;font-size:36px;white-space:nowrap" + (q === c.phase ? ";font-weight:800" : k ? ";color:#66696c" : ""), "", x[0], "phase:" + q); if (k && q !== c.phase) { r.appendChild(this.strike(-6, 26, x[0].length * 18 + 16, q)); } R.appendChild(r); });
        dc6Add(R, dc6Add(this.box("position:absolute;left:0;right:0;bottom:0;height:270px;padding:30px 34px;border-radius:20px;color:#fff;background:#2c5f43"), this.box("font-size:104px;line-height:104px;font-weight:800;letter-spacing:-5px;white-space:nowrap", "", n + " of " + ph[1].length), this.box("font-size:32px;line-height:42px;margin-top:12px", "", "Lines tick themselves where the switch can be read.")));
    },

    /* ----- pens: write on any page. Marks stay with the flight and are not saved ----- */
    pens() {
        const h = this.el("xPens"), t = ["black", "red", "blue", "hi", "rub"], P = { black: "M52 18 H20 L6 26 L20 34 H52 Z", hi: "M52 14 H22 V18 L8 21 V31 L22 34 V38 H52 Z", rub: "M52 14 H16 Q8 14 8 26 Q8 38 16 38 H52 Z" }; h.textContent = "";
        /* one spot at the edge. The pens come out of it, and tapping it again puts them away */
        const spot = dc6El("x-pens" + (this.penOpen ? " on" : ""), null, "pen:open"), sc = this.penOpen ? "#f3f3f0" : this.ink("#212326"); spot.innerHTML = this.penOpen ? '<svg width="76" height="76" viewBox="0 0 24 24"><path d="M7 7 L17 17 M17 7 L7 17" fill="none" stroke="' + sc + '" stroke-width="2.6" stroke-linecap="round"/></svg>' : '<svg width="76" height="76" viewBox="0 0 24 24"><path d="M5 19 L6 14.6 L15.4 5.2 Q16.4 4.200 17.4 5.2 L18.8 6.600 Q19.8 7.600 18.8 8.600 L9.4 18 Z" fill="' + sc + '" stroke="' + sc + '" stroke-width="1" stroke-linejoin="round"/></svg>'; h.appendChild(spot); if (!this.penOpen) { return; }
        t.forEach((n, i) => { const on = this.pen === n, d = dc6El("x-pen" + (on ? " on" : ""), null, "pen:" + n); d.style.top = 100 + i * 96 + "px"; d.innerHTML = '<svg width="96" height="96" viewBox="0 0 52 52"><path d="' + (P[n] || P.black) + '" fill="' + (n === "rub" ? "#d59a97" : this.dark && n === "black" ? "#e9dfc8" : this.dark && n === "blue" ? "#9aa3f0" : this.dark && n === "red" ? "#e07a6c" : n === "hi" && !this.dark ? "#d9cb3e" : DC6_PENS[n]) + '"/></svg>'; h.appendChild(d); });
        if (this.pen && (this.strokes[this.inkKey()] || []).length) { const d = dc6El("x-wipe", "Clear", "pen:wipe"); h.appendChild(d); }
    },
    penAct(a) {
        if (a === "open") { this.penOpen = !this.penOpen; this.pen = ""; }
        else if (a === "wipe") { const k = this.inkKey(), o = this.strokes[k]; delete this.strokes[k]; this.toast("Page cleared.", 8000, () => { this.strokes[k] = o; }); }
        else { this.pen = this.pen === a ? "" : a; if (this.pen && !this.penTold) { this.penTold = true; this.toast("Drag to write. Tap the cross to put the pens away.", 4000); } }
        this.pens(); this.paintInk(true);
    },
    /* Which sheet the marks are on, and how a point on the screen sits on it: a chart and the map carry their marks with them. */
    inkKey() { const c = this.ch; return this.tab === "charts" ? "chart:" + (c.cur ? c.cur.guid + ":" + c.page : "") : this.tab === "checks" ? "checks:" + this.ck.phase : this.tab === "nn" ? "nn:" + this.nn.id : this.tab; },
    inkMap() {
        const box = (id) => { const n = this.el(id), r = n && n.getBoundingClientRect(), q = this.el("xRoot").getBoundingClientRect(), s = 2048 / (q.width || 2048); return r ? { x: (r.left - q.left) * s, y: (r.top - q.top) * s, w: r.width * s, h: r.height * s } : null; };
        if (this.tab === "charts" && this.ch.surf && this.ch.w) { const v = box("xView"), c = this.ch; if (v) { return { v: v, to: (x, y) => [(x - v.x - c.x) / c.zoom, (y - v.y - c.y) / c.zoom], at: (x, y) => [v.x + c.x + x * c.zoom, v.y + c.y + y * c.zoom], z: c.zoom }; } }
        if (this.tab === "map" && this.map) { const v = box("xMap"), m = this.map; if (v) { const cx = v.x + v.w / 2, cy = v.y + v.h / 2; return { v: v, to: (x, y) => [m.cx + (x - cx) / m.k, m.cy - (y - cy) / m.k], at: (x, y) => [cx + (x + 360 * Math.round((m.cx - x) / 360) - m.cx) * m.k, cy - (y - m.cy) * m.k], z: 1 }; } }
        const s = this.el("xScroll"), v = s ? box("xScroll") : null, dx = s ? s.scrollLeft : 0, dy = s ? s.scrollTop : 0;
        const q = this.tab === "ofp" ? this.ofpZ || 1 : 1, ox = v ? v.x : 0, oy = v ? v.y : 0;
        return { v: v, to: (x, y) => [(x - ox + dx) / q, (y - oy + dy) / q], at: (x, y) => [ox + x * q - dx, oy + y * q - dy], z: q };
    },
    inkPt(e) { const q = this.el("xRoot").getBoundingClientRect(), s = 2048 / (q.width || 2048); return [(e.clientX - q.left) * s, (e.clientY - q.top) * s]; },
    inkDown(e) {
        if (!this.pen || this.kb || this.menu || this.locked || this.boot || this.tab === "home" || this.tab === "options") { return false; }
        const a = this.findAttr(e.target, "data-act"); if (a && /^(pen:|tab:|undo|lock)/.test(a.v)) { return false; }
        const pt = this.inkPt(e); if (pt[1] < 104 && !this.ch.full) { return false; }
        if (e.preventDefault) { e.preventDefault(); } this.touched = Date.now(); this.drag = { ink: true, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, at: Date.now(), moved: false, s: null, act: a, pts: [pt], map: this.inkMap(), key: this.inkKey(), gone: [] }; return true;
    },
    inkMove(e) {
        const d = this.drag, pt = this.inkPt(e), l = d.pts[d.pts.length - 1]; if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 12) { d.moved = true; } if (Math.hypot(pt[0] - l[0], pt[1] - l[1]) < 4) { return; } d.pts.push(pt);
        if (this.pen === "rub") { this.rub(d, l, pt); return; }
        if (!d.moved) { return; } const h = this.el("xInk"); let n = this.el("xInkNow"); if (!n) { n = document.createElementNS("http://www.w3.org/2000/svg", "path"); n.id = "xInkNow"; h.firstChild.appendChild(n); } this.inkStyle(n, this.pen, 1); n.setAttribute("d", this.inkPath(d.pts));
    },
    inkUp(e) { const d = this.drag; if (e.clientX !== d.lx || e.clientY !== d.ly) { this.inkMove(e); } if (!d.moved) { d.ink = false; d.s = null; return false; } this.inkEnd(); this.drag = null; return true; },
    inkEnd() {
        const d = this.drag, m = d.map; if (this.pen === "rub") { if (d.gone.length) { this.pens(); } this.paintInk(true); return; } if (!d.moved || d.pts.length < 2) { return; }
        const k = d.key, a = this.strokes[k] = this.strokes[k] || []; a.push({ c: this.pen, z: m.z, p: d.pts.map((q) => m.to(q[0], q[1])) }); if (a.length > 400) { a.shift(); } if (a.length === 1) { this.pens(); } this.paintInk(true);
    },
    /* the eraser takes away every line it touches */
    rub(d, a, b) {
        const l = this.strokes[d.key]; if (!l) { return; } const hit = (s) => s.p.some((q, i) => { const c = d.map.at(q[0], q[1]), o = i ? d.map.at(s.p[i - 1][0], s.p[i - 1][1]) : c; return [0, 0.5, 1].some((t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = c[0] - o[0], dy = c[1] - o[1], n = dx * dx + dy * dy, u = n ? Math.max(0, Math.min(1, ((x - o[0]) * dx + (y - o[1]) * dy) / n)) : 0; return Math.hypot(o[0] + u * dx - x, o[1] + u * dy - y) < 24; }); });
        const keep = l.filter((s) => !hit(s)); if (keep.length !== l.length) { d.gone.push(1); if (keep.length) { this.strokes[d.key] = keep; } else { delete this.strokes[d.key]; } this.paintInk(true); }
    },
    inkPath(p) { let s = "M" + p[0][0].toFixed(0) + " " + p[0][1].toFixed(0); for (let i = 1; i < p.length - 1; i++) { s += " Q" + p[i][0].toFixed(0) + " " + p[i][1].toFixed(0) + " " + ((p[i][0] + p[i + 1][0]) / 2).toFixed(0) + " " + ((p[i][1] + p[i + 1][1]) / 2).toFixed(0); } const l = p[p.length - 1]; return s + " L" + l[0].toFixed(0) + " " + l[1].toFixed(0); },
    inkStyle(n, pen, z) { const hi = pen === "hi", c = this.dark ? { black: "#e9dfc8", red: "#e07a6c", blue: "#9aa3f0", hi: "#c9a94a" }[pen] : DC6_PENS[pen]; n.setAttribute("style", "fill:none;stroke:" + c + ";stroke-width:" + ((hi ? 40 : 6) * Math.max(0.4, Math.min(3, z))).toFixed(1) + ";stroke-linecap:round;stroke-linejoin:round;opacity:" + (hi ? 0.45 : 1)); },
    paintInk(force) {
        const h = this.el("xInk"), l = this.strokes[this.inkKey()] || [], m = l.length ? this.inkMap() : null, o = m ? m.at(0, 0) : null, key = [this.inkKey(), l.length, this.dark, m ? o.map((x) => x.toFixed(0)) : "", m ? m.z.toFixed(3) : "", this.tab === "map" && this.map ? this.map.k + "," + this.map.cx.toFixed(4) + "," + this.map.cy.toFixed(4) : ""].join("|");
        const hide = this.tab === "home" || this.tab === "options" || !!this.kb, show = hide ? "none" : "block"; if (h.style.display !== show) { h.style.display = show; } if (!force && key === this.inkFor) { return; }
        /* no marks before and none now: leave this full-size layer alone, or the sim paints the whole screen again on every move of the map */
        if (!force && !l.length && this.inkNone && h.firstChild && this.inkFor && this.inkFor.split("|")[0] === this.inkKey()) { this.inkFor = key; return; } this.inkNone = !l.length; if (this.inkFor && this.inkFor.split("|")[0] !== this.inkKey()) { this.pens(); } this.inkFor = key;
        /* The marks on a chart, the map or a scrolling list stay inside it. */
        const v = m && m.v; h.style.cssText = "display:" + (hide ? "none" : "block") + ";left:" + (v ? v.x : 0).toFixed(0) + "px;top:" + (v ? v.y : 0).toFixed(0) + "px;width:" + (v ? v.w : 2048).toFixed(0) + "px;height:" + (v ? v.h : 1502).toFixed(0) + "px";
        const ox = v ? v.x : 0, oy = v ? v.y : 0; h.innerHTML = '<svg width="2048" height="1502" viewBox="0 0 2048 1502" style="position:absolute;left:' + (-ox).toFixed(0) + "px;top:" + (-oy).toFixed(0) + 'px"></svg>'; const g = h.firstChild;
        l.forEach((s) => { const n = document.createElementNS("http://www.w3.org/2000/svg", "path"); this.inkStyle(n, s.c, m.z / s.z); n.setAttribute("d", this.inkPath(s.p.map((q) => m.at(q[0], q[1])))); g.appendChild(n); });
        if (!l.length) { h.style.cssText = "display:" + (hide ? "none" : "block") + ";left:0;top:0;width:2048px;height:1502px"; }
    }
});
