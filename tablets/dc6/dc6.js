"use strict";
/*
 * SkySlate for the PMDG DC-6, by Ridgeback. Original code; contains nothing from PMDG.
 * Parts of the LIDO chart code (DC6Charts, dc6Lcc, dc6Georef) are used under the MIT License. See LICENSE.txt.
 */
const DC6_VERSION = "1.8.4";
const KG_PER_LB = 0.45359237; // exact, by definition

/* ---------- helpers ---------- */
function dc6El(cls, text, act) {
    const e = document.createElement("div");
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = String(text); }
    if (act) { e.setAttribute("data-act", act); }
    return e;
}
function dc6Add(parent) {
    for (let i = 1; i < arguments.length; i++) { parent.appendChild(arguments[i]); }
    return parent;
}
/* SimBrief turns empty XML elements into {}, which must read as "nothing". */
function dc6Str(v) { return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : ""; }
function dc6Num(v) { const s = dc6Str(v); const n = s === "" ? NaN : Number(s); return isFinite(n) ? n : NaN; }
function dc6Arr(v) { return Array.isArray(v) ? v : v && typeof v === "object" && Object.keys(v).length ? [v] : []; }
function dc6Thousands(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

/* The sim does not let a canvas be copied, so for the real tablet the same drawing is written down: a stand-in for the canvas that keeps
   every line, area and word. link.js sends the list and the tablet draws it */
function dc6Recorder(real, out) {
    let p = ""; const n = (v) => Math.round(v), s = { fillStyle: "#000", strokeStyle: "#000", lineWidth: 1, lineJoin: "miter", textAlign: "left", dash: [] };
    const r = {
        beginPath() { p = ""; }, moveTo(x, y) { p += "M" + n(x) + " " + n(y); }, lineTo(x, y) { p += (p ? "L" : "M") + n(x) + " " + n(y); }, closePath() { p += "Z"; },
        arc(x, y, q) { p += "M" + n(x + q) + " " + n(y) + "A" + q + " " + q + " 0 1 1 " + n(x - q) + " " + n(y) + "A" + q + " " + q + " 0 1 1 " + n(x + q) + " " + n(y) + "Z"; },
        fill(rule) { out.push(["f", s.fillStyle, p, rule || "nonzero"]); }, stroke() { out.push(["s", s.strokeStyle, p, s.lineWidth, s.dash, s.lineJoin]); }, fillRect(x, y, w, h) { out.push(["f", s.fillStyle, "M" + n(x) + " " + n(y) + "h" + n(w) + "v" + n(h) + "h" + -n(w) + "Z", "nonzero"]); },
        fillText(t, x, y) { out.push(["t", s.fillStyle, t, n(x), n(y), real.font, s.textAlign]); }, measureText(t) { return real.measureText(t); }, setLineDash(d) { s.dash = d; },
        save() { out.push(["q"]); }, restore() { out.push(["Q"]); }, translate(x, y) { out.push(["m", n(x), n(y)]); }, rotate(a) { out.push(["r", Math.round(a * 1e4) / 1e4]); }
    };
    Object.keys(s).forEach((k) => Object.defineProperty(r, k, { get: () => s[k], set: (v) => { s[k] = v; } })); Object.defineProperty(r, "font", { get: () => real.font, set: (v) => { real.font = v; } }); return r;
}

/* Settings live in the sim's own storage (/JS/dataStorage.js), which lasts between flights. The browser copy can be cleared
   by the sim, so it is only a spare, and anything found only there is moved across. */
const DC6Store = {
    sim() { return typeof GetStoredData === "function" && typeof SetStoredData === "function"; },
    fromSim(key) { try { const v = this.sim() ? GetStoredData("DC6EFB_" + key) : ""; return v ? String(v) : ""; } catch (e) { return ""; } },
    get(key) {
        const s = this.fromSim(key); if (s) { return s; }
        let v = ""; try { v = window.localStorage.getItem("DC6EFB_" + key) || ""; } catch (e) { /* none */ }
        if (v && this.sim()) { try { SetStoredData("DC6EFB_" + key, v); } catch (e) { /* spare copy stands */ } }
        return v;
    },
    /* True only when the sim's storage gives the value back. */
    set(key, val) {
        try { window.localStorage.setItem("DC6EFB_" + key, val); } catch (e) { /* none */ }
        try { if (this.sim()) { SetStoredData("DC6EFB_" + key, val); return !val || this.fromSim(key) === String(val); } } catch (e) { /* not saved */ }
        return false;
    }
};

/* ---------- LIDO charts from the sim ----------
 * One chart view is created and then reused for good. Destroying a view while
 * its surface is on screen can crash the sim, so nothing here ever does. */
const DC6Charts = {
    listener: null, ready: null, nextId: 0, waiting: {}, live: {}, viewId: null, chain: Promise.resolve(),
    setup() {
        if (this.ready) { return this.ready; }
        this.ready = new Promise((resolve, reject) => {
            if (typeof RegisterViewListener !== "function") { reject(new Error("The sim's chart service is not available here.")); return; }
            this.listener = RegisterViewListener("JS_LISTENER_CHARTS", () => resolve(), true);
            const done = (id, data) => { const f = this.waiting[id]; if (f) { delete this.waiting[id]; f(data); } };
            this.listener.on("SendChartIndex", done);
            this.listener.on("SendChartPages", done);
            this.listener.on("SendLiveViewName", (id, name) => { const f = this.live[id]; if (f) { delete this.live[id]; f(name); } });
            setTimeout(resolve, 4000);
        });
        return this.ready;
    },
    ask(call, a, b) {
        return this.setup().then(() => new Promise((resolve) => {
            const id = ++this.nextId;
            const t = setTimeout(() => { delete this.waiting[id]; resolve(null); }, 10000);
            this.waiting[id] = (d) => { clearTimeout(t); resolve(d); };
            if (b === undefined) { this.listener.call(call, id, a); } else { this.listener.call(call, id, a, b); }
        }));
    },
    index(icao) { return this.ask("GET_CHARTS_INDEX", { __Type: "JS_ICAO", ident: icao, type: "A", airport: "", region: "" }, "LIDO"); },
    pages(guid) { return this.ask("GET_CHART_PAGES", guid); },
    view() {
        if (this.viewId) { return Promise.resolve(this.viewId); }
        return Promise.resolve(this.listener.call("CREATE_CHART_VIEW")).then((id) => { this.viewId = id; return id; });
    },
    surface(url) {
        const run = () => this.setup().then(() => this.view()).then((id) => new Promise((resolve) => {
            const t = setTimeout(() => { delete this.live[id]; resolve(null); }, 12000);
            this.live[id] = (n) => { clearTimeout(t); resolve(n); };
            this.listener.call("SET_CHART_VIEW_URL", id, url);
        }));
        const p = this.chain.then(run, run);
        this.chain = p.catch(() => null);
        return p;
    }
};
function dc6ChartList(index) {
    const group = { SID: "SID", SIDPT: "SID", STAR: "STAR", IAC: "APP", AFC: "APT", APC: "APT", AGC: "APT", AOI: "APT" };
    const out = [];
    dc6Arr(index && index.charts).forEach((cat) => dc6Arr(cat.charts).forEach((c) => {
        out.push({ guid: c.guid, name: (c.name || "Chart") + (cat.name === "SIDPT" ? " (text)" : ""), cat: group[cat.name] || "REF" });
    }));
    const order = ["APT", "SID", "STAR", "APP", "REF"];
    return out.sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
function dc6Lcc(sp1, sp2, cm) {
    const r = Math.PI / 180, p1 = sp1 * r, p2 = sp2 * r, l0 = cm * r;
    const n = Math.abs(p1 - p2) < 1e-9 ? Math.sin(p1)
        : Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
    if (!isFinite(n) || n === 0) { return null; }
    return (lat, lon) => {
        const q = Math.pow(Math.tan(Math.PI / 4 + lat * r / 2), -n), th = n * (lon * r - l0);
        return [q * Math.sin(th), -q * Math.cos(th)];
    };
}
/* Returns (lat, lon) -> [x, y] as fractions of the chart page, or null. */
function dc6Georef(page) {
    let best = null, size = 0;
    dc6Arr(page && page.areas).forEach((a) => {
        if (!a.geoReferenced || !a.chartRectangle || !a.worldRectangle) { return; }
        const c = a.chartRectangle, s = Math.abs((c.lowerRight[0] - c.upperLeft[0]) * (c.lowerRight[1] - c.upperLeft[1]));
        if (s > size) { size = s; best = a; }
    });
    if (!best || !page.width || !page.height) { return null; }
    const c = best.chartRectangle, w = best.worldRectangle, pj = best.projection || {};
    let proj = [pj.standardParallel1, pj.standardParallel2, pj.centralMeridian].every((v) => typeof v === "number")
        ? dc6Lcc(pj.standardParallel1, pj.standardParallel2, pj.centralMeridian) : null;
    if (!proj) {
        const k = Math.cos((w.upperLeft[1] + w.lowerRight[1]) / 2 * Math.PI / 180);
        proj = (lat, lon) => [lon * k, lat];
    }
    const A = proj(w.upperLeft[1], w.upperLeft[0]), B = proj(w.lowerRight[1], w.lowerRight[0]);
    const px = B[0] - A[0], py = B[1] - A[1], d = px * px + py * py;
    if (!d) { return null; }
    const ix = c.lowerRight[0] - c.upperLeft[0], iy = c.lowerRight[1] - c.upperLeft[1];
    const a = (px * ix - py * iy) / d, b = (py * ix + px * iy) / d;
    return (lat, lon) => {
        const P = proj(lat, lon), x = P[0] - A[0], y = P[1] - A[1];
        return [(c.upperLeft[0] + a * x + b * y) / page.width, (c.upperLeft[1] + b * x - a * y) / page.height];
    };
}

/* ---------- takeoff and landing ----------
 * Figures read from PMDG's DC-6 Operation Manual, Section VIII: the speed table on p.318
 * and the CB-16 runway charts on pp.288, 289, 298 and 299. Columns are sea level to 8,000 ft. */
const DC6_PERF = {"wet":{"t":[[64000,1952,2049,2147,2245,2369,2545,2730,2937,3168],[66000,2087,2198,2309,2421,2554,2738,2941,3160,3397],[68000,2235,2354,2473,2593,2734,2933,3150,3390,3652],[70000,2401,2526,2651,2776,2939,3149,3379,3629,3899],[72000,2566,2704,2841,2978,3135,3360,3609,3887,4194],[74000,2709,2863,3016,3169,3342,3573,3838,4139,4473],[76000,2876,3038,3200,3361,3548,3805,4091,4416,4784],[78000,3087,3245,3403,3562,3771,4053,4369,4723,5117],[80000,3253,3427,3601,3775,4004,4316,4661,5041,5456],[82000,3436,3624,3812,3999,4249,4588,4961,5372,5827],[84000,3654,3839,4023,4207,4480,4860,5280,5746,6265],[86000,3890,4090,4291,4492,4779,5180,5630,6133,6695],[88000,4113,4332,4552,4771,5078,5522,6023,6578,7183],[90000,4318,4563,4808,5053,5382,5849,6400,7044,7649],[92200,4581,4845,5108,5371,5729,6260,6868,7512,8117],[94000,4840,5128,5416,5704,6085,6674,7282,7926,8531],[96000,5115,5423,5732,6041,6484,7073,7681,8325,8930],[97200,5304,5626,5950,6274,6796,7385,7993,8637,9242]],"cap":[[0,97200],[4200,97200],[4650,96000],[5550,94000],[6440,92200],[7240,90000],[8000,88000]],"wind":[0.811,0.906,1,1.061,1.133,1.215,1.305,1.427]},"dry":{"t":[[64000,2242,2358,2480,2608,2743,2887,3060,3277,3532],[66000,2385,2525,2666,2807,2948,3089,3274,3542,3834],[68000,2543,2696,2849,3002,3155,3307,3520,3810,4133],[70000,2756,2918,3080,3242,3404,3566,3797,4104,4452],[72000,2964,3124,3289,3460,3636,3817,4065,4397,4774],[74000,3167,3350,3533,3716,3899,4080,4363,4730,5151],[76000,3396,3584,3778,3977,4181,4391,4664,5062,5501],[78000,3620,3829,4038,4247,4456,4669,4979,5400,5855],[80000,3861,4088,4315,4542,4769,4996,5335,5774,6256],[82000,4104,4351,4600,4848,5097,5349,5685,6138,6678],[84000,4384,4641,4898,5155,5412,5673,6046,6555,7095],[86000,4667,4931,5199,5473,5752,6038,6424,6933,7473],[88000,4927,5216,5509,5808,6113,6425,6811,7320,7860],[90000,5228,5518,5809,6100,6405,6717,7103,7612,8152],[92200,5586,5876,6167,6458,6763,7075,7461,7970,8510]],"cap":[[0,92200],[430,92200],[3050,90000],[5430,88000],[6460,86000],[7400,84000],[8000,82800]],"wind":[0.818,0.909,1,1.068,1.14,1.226,1.32,1.418]},"f40":{"t":[[60000,2513,2577,2642,2709,2777,2847,2918,2990,3064],[61000,2548,2615,2683,2752,2822,2893,2965,3039,3114],[62000,2579,2646,2713,2783,2853,2926,3000,3075,3153],[63000,2615,2684,2755,2827,2899,2973,3048,3124,3202],[64000,2649,2718,2789,2860,2933,3008,3083,3161,3240],[65000,2688,2759,2831,2905,2979,3055,3132,3210,3290],[66000,2721,2793,2866,2941,3017,3093,3171,3251,3331],[67000,2762,2836,2910,2985,3061,3139,3218,3299,3383],[68000,2790,2865,2941,3018,3097,3177,3259,3342,3428],[69000,2825,2902,2980,3059,3139,3221,3304,3389,3476],[70000,2857,2935,3014,3095,3176,3259,3342,3426,3512],[71000,2895,2973,3054,3135,3217,3301,3385,3471,3557],[72000,2925,3006,3089,3173,3257,3342,3428,3514,3601],[73000,2961,3045,3129,3214,3299,3385,3471,3558,3646],[74000,2996,3080,3166,3252,3338,3426,3514,3604,3693],[75000,3034,3119,3204,3291,3378,3466,3556,3646,3737],[76000,3069,3154,3241,3329,3417,3507,3598,3690,3783],[77000,3099,3188,3277,3367,3458,3550,3643,3736,3830],[78000,3133,3222,3313,3404,3496,3590,3684,3779,3874],[79000,3168,3260,3353,3446,3540,3633,3728,3822,3917],[80000,3205,3297,3390,3483,3576,3670,3765,3858,3953]],"cap":[[0,80000],[7000,80000],[7480,79000],[8000,78000]],"wind":[0.675,0.825,1,1.097,1.208,1.315,1.443,1.575]},"f50":{"t":[[60000,2216,2275,2336,2397,2460,2524,2590,2658,2729],[61000,2256,2314,2373,2434,2497,2563,2631,2703,2778],[62000,2283,2341,2401,2462,2525,2591,2659,2733,2815],[63000,2316,2375,2435,2498,2563,2631,2702,2777,2856],[64000,2345,2405,2467,2530,2595,2662,2732,2806,2886],[65000,2374,2437,2502,2568,2637,2707,2780,2856,2936],[66000,2408,2470,2534,2600,2668,2739,2812,2889,2970],[67000,2439,2504,2570,2638,2709,2782,2857,2936,3019],[68000,2467,2533,2600,2669,2740,2813,2888,2968,3053],[69000,2502,2568,2636,2707,2780,2856,2935,3016,3100],[70000,2535,2601,2669,2739,2811,2885,2963,3046,3134],[71000,2568,2636,2705,2776,2849,2925,3004,3087,3177],[72000,2592,2661,2733,2806,2882,2959,3040,3122,3207],[73000,2627,2697,2769,2842,2917,2995,3076,3163,3256],[74000,2654,2725,2797,2871,2947,3025,3106,3193,3287],[75000,2687,2760,2834,2910,2988,3068,3150,3238,3332],[76000,2719,2790,2865,2942,3022,3104,3188,3275,3369],[77000,2750,2824,2901,2980,3061,3144,3229,3316,3410],[78000,2783,2857,2934,3013,3095,3180,3267,3354,3448],[79000,2817,2893,2970,3049,3131,3216,3303,3390,3484],[80000,2851,2928,3006,3084,3161,3230,3317,3404,3498]],"cap":[[0,80000],[5000,80000],[5520,79000],[6010,78000],[6550,77000],[7150,76000],[7680,75000],[8000,74000]],"wind":[0.698,0.836,1,1.091,1.193,1.302,1.402,1.585]}};
const DC6_VTO = { w: [80, 82, 84, 86, 88, 90, 92, 94, 96, 98, 100, 103], wet: [80, 83, 85, 88, 90, 93, 95, 97, 99, 102, 105, 107], dry: [85, 88, 90, 93, 96, 99, 101], v2: [101, 103, 104, 106, 107, 108, 109, 110, 111, 112, 114, 115] };
const DC6_VAT = { w: [70, 72, 74, 76, 78, 80, 82, 84, 86, 88], f50: [94, 95, 97, 98, 99, 100, 102, 103, 104, 106], f40: [101, 103, 104, 105, 106, 107, 108, 109, 110, 111] };
/* Zero fuel and landing weight from the FAA type data of the DC-6A. The manual's 74,000 and 80,000 lb belong to the shorter first DC-6. */
const DC6_MZFW = 83200, DC6_MLW = 88200, DC6_MTOW = 102800;
/* Above this weight takeoff is wet. The chart itself allows dry power up to 92,200 lb at sea level. */
const DC6_DRY = 87600;

function dc6Interp(xs, ys, x) {
    const n = Math.min(xs.length, ys.length);
    if (x <= xs[0]) { return ys[0]; }
    for (let i = 1; i < n; i++) { if (x <= xs[i]) { return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); } }
    return ys[n - 1];
}
/* wind in knots, headwind positive. The charts already count half of a headwind and one and a half of a tailwind. */
function dc6Distance(key, lb, alt, wind) {
    const d = DC6_PERF[key], a = Math.max(0, alt), cap = dc6Interp(d.cap.map((c) => c[0]), d.cap.map((c) => c[1]), a), t = d.t, top = t[t.length - 1][0];
    if (alt > 8000) { return { err: "No runway figures above 8,000 ft density altitude." }; }
    /* The takeoff charts are in mph. The landing charts name no unit, so each wind is taken the unfavourable way. */
    const w = wind < 0 || key === "wet" || key === "dry" ? wind * 1.15078 : wind;
    if (w < -10) { return { err: "Tailwind is over the 9 kt limit." }; }
    const at = (r) => { const i = Math.min(7, Math.floor(a / 1000)); return r[1 + i] + (r[2 + i] - r[1 + i]) * (a / 1000 - i); };
    if (DC6_VAT[key] && lb > top) {
        /* The landing charts end at 80,000 lb. Above it: the longer of the chart's own trend and the square of the threshold speed, which
           follows the chart closely below that weight. The altitude limit goes on along its line, up to the landing weight. */
        const v = (x) => dc6Interp(DC6_VAT.w, DC6_VAT[key], x / 1000), b = at(t[t.length - 1]), up = (b - at(t[t.length - 11])) / 10000, k = d.cap, lim = Math.min(DC6_MLW, a < k[1][0] ? k[1][1] + (k[1][0] - a) * (k[1][1] - k[2][1]) / (k[2][0] - k[1][0]) : cap);
        return { ft: Math.max(b + (lb - top) * up, b * Math.pow(v(lb) / v(top), 2)) / dc6Interp([-10, -5, 0, 10, 20, 30, 40, 50], d.wind, Math.min(w, 50)), cap: lim, over: true, heavy: lb > lim + 1, top: top };
    }
    let i = 1; while (i < t.length - 1 && lb > t[i][0]) { i++; }
    const lo = Math.max(lb, t[0][0]), f = (lo - t[i - 1][0]) / (t[i][0] - t[i - 1][0]), base = at(t[i - 1]) + (at(t[i]) - at(t[i - 1])) * f;
    return { ft: base / dc6Interp([-10, -5, 0, 10, 20, 30, 40, 50], d.wind, Math.min(w, 50)), cap: cap, over: lb > top + 1, heavy: lb > cap + 1 && cap < top - 1, top: top };
}
function dc6Takeoff(q) {
    const k = q.lb / 1000, dry = q.mode === "dry", v2 = dc6Interp(DC6_VTO.w, DC6_VTO.v2, k);
    let v1 = dc6Interp(DC6_VTO.w, dry ? DC6_VTO.dry : DC6_VTO.wet, k);
    v1 = q.slush ? 85 : v1 + Math.max(0, q.elev) / 1000 + 4 * q.slope + (q.wind > 0 ? q.wind / 15 : q.wind * 2 / 5);
    const vr = v2 - 5, r = dc6Distance(dry ? "dry" : "wet", q.lb, q.da, q.wind);
    return { v1: Math.round(Math.max(78, Math.min(vr, v1))), vr: Math.round(vr), v2: Math.round(v2), vf: Math.round(v2 + 15), need: r.ft, r: r };
}
function dc6Landing(q) {
    const r = dc6Distance(q.mode, q.lb, q.da, q.wind);
    return { vat: Math.round(dc6Interp(DC6_VAT.w, DC6_VAT[q.mode], q.lb / 1000)), dist: r.ft, need: r.ft / 0.6, r: r };
}
function dc6Metar(m) {
    const s = dc6Str(m), w = s.match(/\b(\d{3}|VRB)(\d{2,3})(?:G\d{2,3})?(KT|MPS)\b/), t = s.match(/\s(M?\d{2})\/(?:M?\d{2})?(?=\s|$)/), q = s.match(/\bQ(\d{4})\b/), a = s.match(/\bA(\d{4})\b/);
    const gs = s.match(/\b(?:\d{3}|VRB)\d{2,3}G(\d{2,3})(KT|MPS)\b/);
    return { gst: gs ? Number(gs[1]) * (gs[2] === "MPS" ? 1.944 : 1) : NaN, dir: w && w[1] !== "VRB" ? Number(w[1]) : NaN, kt: w ? Number(w[2]) * (w[3] === "MPS" ? 1.944 : 1) : NaN, oat: t ? Number(t[1].replace("M", "-")) : NaN, hpa: q ? Number(q[1]) : a ? Number(a[1]) * 0.338639 : NaN };
}

/* ---------- checklists ----------
 * Condensed from the check-out list in PMDG's DC-6 Operation Manual, Section V.
 * An optional third entry reads the aircraft and returns [is it right, what it reads now]. */
const DC6_CHT = (i, lim, above) => { const v = [1, 2, 3, 4].map((n) => i.sim("RECIP ENG CYLINDER HEAD TEMPERATURE:" + n, "celsius")), x = above ? Math.min.apply(null, v) : Math.max.apply(null, v); return [above ? x >= lim : x <= lim, Math.round(x) + " C"]; };
const DC6_FLAP = (i, a, b) => { const f = i.sim("TRAILING EDGE FLAPS LEFT ANGLE", "degrees"); return [f >= a - 1.5 && f <= b + 1.5, Math.round(f) + " deg"]; };
const DC6_BRAKE = (i) => { const b = i.sim("BRAKE PARKING INDICATOR", "bool") > 0; return [b, b ? "Set" : "Off"]; };
const DC6_GEAR = (i, down) => { const g = i.sim("GEAR TOTAL PCT EXTENDED", "percent"); return [down ? g > 99 : g < 1, g > 99 ? "Down" : g < 1 ? "Up" : "Moving"]; };
const DC6_DOORS = (i) => { const o = [0, 1, 2, 3, 6].some((n) => i.sim("EXIT OPEN:" + n, "percent") > 0); return [!o, o ? "Open" : "Closed"]; };
/* Reads four like switches at once: all in the wanted position or not. */
const DC6_SW = (from, want, yes, no) => (i) => { const n = Array.isArray(from) ? from : [0, 1, 2, 3].map((k) => from + k), g = n.every((k) => (typeof want === "function" ? want(i.L("dc6_" + k + "_obj")) : i.L("dc6_" + k + "_obj") === want)); return [g, g ? yes : no]; };
const DC6_MIX = (w) => (i) => { const v = [400, 401, 402, 403].map((n) => i.L("dc6_" + n + "_obj")), s = ["Cut-off", "Lean", "Rich"]; return [v.every((x) => x === w), v.every((x) => x === v[0]) ? s[v[0]] || "--" : "Mixed"]; };
const DC6_TNK = (w) => (i) => { const v = [520, 521, 522, 523].map((n) => i.L("dc6_" + n + "_obj")), s = ["Off", "Alternate", "Main"]; return [v.every((x) => x === w), v.every((x) => x === v[0]) ? s[v[0]] || "--" : "Mixed"]; };
const DC6_XF = DC6_SW([539, 540], 2, "Off", "On"), DC6_BYP = (on) => (i) => { const b = i.L("dc6_415_obj") === 0; return [b === on, b ? "On" : "Off"]; }, DC6_SIGN = (on) => DC6_SW([38, 39].map((n) => "0" + n), on ? 1 : 0, on ? "On" : "Off", on ? "Off" : "On");
const DC6_ON = (n, yes, no) => DC6_SW([n], (v) => v > 0, yes || "On", no || "Off"), DC6_NOT = (n, yes, no) => DC6_SW([n], (v) => !(v > 0), yes || "Off", no || "On");
const DC6_ADI = (on) => DC6_SW(["023", "024", "025", "026"], on ? 1 : 0, on ? "On" : "Off", on ? "Off" : "On"), DC6_IGN = DC6_SW(["052", "053", "054", "055"], 0, "Off", "On"), DC6_GEN = (on) => DC6_SW(["083", "084", "085", "086"], on ? 1 : 0, on ? "On" : "Off", on ? "Off" : "On"), DC6_INV = (w) => DC6_SW(["063", "064", "065"], w, w === 2 ? "On" : "Off", "Check");
const DC6_COWL = (i) => { const v = Math.min.apply(null, [1, 2, 3, 4].map((n) => i.sim("RECIP ENG COWL FLAP POSITION:" + n, "percent"))); return isFinite(v) ? [v > 85, Math.round(v) + "%"] : null; };
const DC6_RPM = (lo, hi) => (i) => { const v = [1, 2, 3, 4].map((n) => i.sim("GENERAL ENG RPM:" + n, "rpm")), a = Math.min.apply(null, v), b = Math.max.apply(null, v); return [a >= lo && b <= hi, Math.round((a + b) / 2) + " rpm"]; };
const DC6_CHECKS = [
    ["Power up", [["Ground power", "Connected", (i) => { const g = i.on("dc6_892_obj"); return [g, g ? "On" : "Off"]; }], ["Battery and ground power switch", "On", DC6_ON("082")], ["Battery selector", "Ground power", DC6_NOT("078", "Ground", "Battery")], ["Inverters", "All three on", DC6_INV(2)], ["Generators", "On", DC6_GEN(true)], ["Ignition", "All off", DC6_IGN], ["Water injection", "Off", DC6_ADI(false)], ["Cowl flaps", "Open", DC6_COWL], ["Booster pumps", "Off"], ["Cabin signs", "On", DC6_SIGN(true)], ["Fire warning lights", "Test"]]],
    ["Before start", [["Parking brake", "Set", DC6_BRAKE], ["Hydraulic bypass", "On, lever down", DC6_BYP(true)], ["Hydraulic pressure", "2,700 to 3,050 psi"], ["Fuel selectors", "Main tanks", DC6_TNK(2)], ["Crossfeed", "Off", DC6_XF], ["Fuel, oil and water levels", "Check"], ["Superchargers", "Low"], ["Propeller master", "Full forward", DC6_SW([518], (v) => v > 96, "Forward", "Back")], ["Throttles", "Slightly open"], ["Mixtures", "Idle cut-off", DC6_MIX(0)], ["Flaps", "Up", (i) => DC6_FLAP(i, 0, 0)]]],
    ["Engine start", [["Start order", "3, 4, 2, 1"], ["Engine selector", "Engine to start"], ["Booster pump, that engine", "Low"], ["Safety, then start switch", "On"], ["After 9 to 12 blades", "Ignition on"], ["Primer", "As needed"], ["Mixture, once it fires", "Auto rich"], ["Throttle", "800 to 1,000 rpm"], ["Oil pressure", "Up within 30 seconds"], ["Booster pump", "Off"], ["All four running", "Battery to plane, ground power off", (i) => { const g = i.on("dc6_892_obj"); return [!g, g ? "On" : "Off"]; }]]],
    ["Taxi and run-up", [["Doors", "Closed", DC6_DOORS], ["Wheel chocks", "Removed", (i) => { const c = i.on("WheelChocks"); return [!c, c ? "In place" : "Removed"]; }], ["Oil, before going over 1,000 rpm", "40 C or more", (i) => { const x = Math.min.apply(null, [1, 2, 3, 4].map((n) => i.sim("GENERAL ENG OIL TEMPERATURE:" + n, "celsius"))); return [x >= 40, Math.round(x) + " C"]; }], ["Reverse", "Check"], ["Propellers, at 1,700 rpm", "Exercise"], ["Feathering", "Check"], ["Superchargers", "High, then low"], ["Cylinder heads, for magnetos", "120 C or more", (i) => DC6_CHT(i, 120, true)], ["Magnetos", "Drop under 100 rpm"], ["Water injection", "27 to 32 psi, then off"], ["Throttles", "1,000 rpm"]]],
    ["Before takeoff", [["Takeoff speeds and runway", "Reviewed"], ["Flight instruments", "Check"], ["Flaps", "20 degrees", (i) => DC6_FLAP(i, 20, 20)], ["Cowl flaps", "4 degrees"], ["Booster pumps", "Low if above 24 C or 2,500 ft"], ["Trim", "Set"], ["Gust lock", "Off", DC6_ON("398", "Off", "On")], ["Flight controls", "Free"], ["Mixtures", "Auto rich", DC6_MIX(2)], ["Cylinder heads", "232 C or less", (i) => DC6_CHT(i, 232)]]],
    ["Takeoff and climb", [["Water injection, wet takeoff", "On"], ["Throttles", "Takeoff power"], ["Landing gear", "Up", (i) => DC6_GEAR(i, false)], ["Power", "Reduce to METO"], ["Flaps, at V2 plus 15", "Up", (i) => DC6_FLAP(i, 0, 0)], ["Gear lever, lights out", "Neutral"], ["Water injection", "Off"], ["Cylinder heads", "260 C or less", (i) => DC6_CHT(i, 260)], ["Cabin signs", "Off"], ["Superchargers", "High above critical altitude"]]],
    ["Cruise", [["Mixtures", "Auto lean", DC6_MIX(1)], ["Hydraulic bypass", "Off, lever up", DC6_BYP(false)], ["Cylinder heads", "232 C or less", (i) => DC6_CHT(i, 232)], ["Fuel selectors", "Alternate tanks", DC6_TNK(1)], ["Cabin pressure", "Set for destination"], ["Superchargers", "Shift every two hours"]]],
    ["Descent", [["Landing speed and runway", "Reviewed"], ["Superchargers", "Low below 12,000 ft"], ["Altimeters", "Set"], ["Fuel selectors", "Main tanks", DC6_TNK(2)], ["Crossfeed", "Off", DC6_XF], ["Carburetor air", "As needed"], ["Hydraulic bypass", "On, lever down", DC6_BYP(true)], ["Flaps, below 168 knots", "As needed, up to 30"]]],
    ["Approach", [["Cabin signs", "On", DC6_SIGN(true)], ["Landing gear, below 168 knots", "Down", (i) => DC6_GEAR(i, true)], ["Hydraulic and brake pressure", "Check"], ["Mixtures", "Auto rich", DC6_MIX(2)], ["Carburetor air", "Cold"], ["Propellers", "2,400 rpm", DC6_RPM(2330, 2470)], ["Cowl flaps", "4 degrees"], ["Flaps, below 135 knots", "40 or full", (i) => DC6_FLAP(i, 40, 50)]]],
    ["After landing", [["Brakes and reverse", "As needed"], ["Cowl flaps", "Open", DC6_COWL], ["Flaps", "Up", (i) => DC6_FLAP(i, 0, 0)], ["Propellers", "Full forward"], ["Cabin", "Depressurized"], ["Propeller de-icing", "Off", DC6_NOT("217")]]],
    ["Parking", [["Parking brake", "Set", DC6_BRAKE], ["Cylinder heads, before stopping", "150 C or less", (i) => DC6_CHT(i, 150)], ["Mixtures", "Idle cut-off", DC6_MIX(0)], ["Fuel selectors", "Off", DC6_TNK(0)], ["Ignition", "All off", DC6_IGN], ["Inverters", "Off", DC6_INV(1)], ["Generators", "Off", DC6_GEN(false)], ["Gust lock", "On", DC6_NOT("398", "On", "Off")], ["Electrical switches", "As needed"]]]
];

/* ---------- power settings ----------
 * Cruise rows: rpm, BMEP, fuel flow per engine in lb/h, then dial and true airspeed in knots for each weight band, heaviest first.
 * Rows run from sea level up in thousands of feet. The high supercharger applies from the heights in DC6_HIGH. */
const DC6_CRZ = {"1000":[[1820,155,434,6,176,182,178,184,182,187,184,189,185,190,187,192],[1820,155,434,6,175,182,178,185,181,189,183,190,184,193,186,194],[1820,155,434,6,174,184,176,187,179,189,182,192,184,195,184,196],[1820,155,434,6,171,184,176,188,178,191,181,194,183,196,184,197],[1820,155,434,6,169,185,174,189,177,193,180,196,182,198,183,199],[1820,155,434,6,168,186,173,190,176,195,178,197,181,200,182,202],[1820,155,434,6,166,187,172,191,175,196,178,199,179,202,181,202],[1820,155,434,6,164,188,170,193,173,197,176,201,178,203,180,205],[1870,151,439,6,162,189,169,195,172,199,176,202,177,205,179,207],[1910,148,443,6,161,189,167,196,171,201,174,203,176,207,178,209],[1940,145,447,6,160,191,166,196,169,202,172,205,176,209,177,210],[1980,143,451,6,161,192,164,197,168,202,172,207,174,210,176,213],[2020,140,455,6,156,192,162,199,167,204,170,208,172,212,175,214],[2050,138,460,6,154,192,161,200,166,206,169,210,172,214,174,216],[2090,135,464,6,151,192,160,201,163,207,168,211,170,216,172,219],[2130,133,470,5,157,202,162,208,167,213,169,217,172,220],[2170,130,475,5,156,202,161,209,165,214,168,219,170,222],[2220,127,481,5,154,202,159,210,163,216,167,221,169,224],[2260,125,487,5,151,203,156,211,162,217,166,222,168,226],[2070,137,495,5,149,204,156,213,161,219,164,224,167,229],[2120,133,500,5,148,205,153,213,159,220,162,226,166,230],[2170,130,506,5,144,205,150,214,157,222,161,228,164,232],[2220,127,512,5,142,204,149,214,156,223,159,230,162,235],[2270,124,518,4,146,215,153,224,156,231,161,236],[2300,123,524,4,143,215,149,225,156,233,158,238]],"1100":[[2010,155,500,6,188,193,188,193,189,196,191,196,193,198,195,199],[2010,155,500,6,186,195,187,195,189,196,190,199,192,200,193,202],[2010,155,500,6,184,196,185,196,187,199,189,201,190,202,192,202],[2010,155,500,6,182,196,184,197,186,201,189,202,189,203,191,205],[2010,155,500,6,181,197,183,199,184,202,187,203,189,206,189,207],[2010,155,500,6,179,198,182,201,184,203,186,206,188,207,189,209],[2010,155,500,6,177,199,180,202,182,205,184,208,187,209,189,211],[2010,155,500,6,176,200,179,203,182,207,184,209,185,211,187,213],[2010,155,500,6,173,201,178,205,180,208,183,211,184,213,186,215],[2010,155,500,6,172,202,176,207,179,210,182,213,183,216,184,217],[2030,153,503,6,170,203,175,208,178,212,181,215,182,217,184,219],[2070,150,509,6,169,205,173,209,177,214,179,216,182,219,183,221],[2110,147,515,6,167,207,172,211,176,216,178,219,180,222,182,223],[2150,145,520,6,166,208,170,212,174,217,177,220,179,223,181,224],[2190,142,526,6,164,209,169,213,172,219,176,222,178,225,180,227],[2230,139,532,6,162,209,167,215,172,220,175,224,177,228,178,229],[2260,137,537,6,161,209,166,216,170,222,173,225,176,229,178,231],[2070,150,543,6,157,209,164,217,169,223,172,228,175,231,176,234],[2120,147,547,6,156,209,162,219,167,224,171,229,173,234,176,235],[2170,143,550,6,153,210,161,220,166,226,169,230,172,235,174,238],[2220,140,554,6,150,210,158,221,164,228,168,233,171,238,173,242],[2280,136,557,6,148,210,156,222,162,229,167,235,169,240,172,243]],"1200":[[2190,155,584,6,192,198,196,201,196,202,197,203,199,205,201,206],[2190,155,584,6,191,200,194,202,196,203,196,206,197,207,199,208],[2190,155,584,6,190,202,193,204,195,206,196,207,196,209,198,209],[2190,155,584,6,189,203,191,206,193,207,195,209,196,210,196,212],[2190,155,584,6,188,205,189,207,191,209,193,211,195,213,196,213],[2190,155,584,6,186,207,189,209,190,211,192,213,193,214,195,216],[2190,155,584,6,184,208,188,211,189,213,190,215,192,216,194,218],[2190,155,584,6,184,209,186,213,189,215,189,217,190,219,192,219],[2190,155,584,6,182,211,184,214,187,216,189,219,189,220,191,222],[2190,155,584,6,181,213,183,216,185,219,187,221,189,222,189,224],[2190,155,584,6,180,215,182,218,184,221,186,223,188,224,189,226],[2190,155,584,6,178,216,182,219,184,222,185,224,187,227,189,229],[2190,155,584,6,178,218,180,221,182,224,184,227,186,229,188,230],[2220,153,590,6,176,219,178,222,181,226,183,229,184,230,186,233],[2270,150,599,6,174,221,177,224,179,228,182,230,184,233,185,235],[2300,147,608,6,172,222,176,226,178,230,181,233,182,235,184,237],[2260,150,623,6,171,223,174,228,177,231,180,235,182,237,183,240],[2260,150,623,6,169,224,172,229,176,234,178,237,180,240,182,242],[2260,150,623,6,168,226,172,230,175,235,177,239,179,242,181,244],[2260,150,623,6,166,227,170,233,173,237,176,242,178,245,180,248],[2300,147,633,6,164,228,169,235,172,239,175,242,176,247,178,249]]};
const DC6_HIGH = { 1000: 19, 1100: 17, 1200: 16 };
const DC6_PHASES = [["Ground", "warm", [["warm", "Warm-up and taxi"], ["run", "Run-up"]]], ["Takeoff", "wet", [["wet", "Wet, 2400 hp"], ["dry", "Dry, 1950 hp"]]], ["METO power", "meto", [["meto", "METO"]]], ["Climb", "c14", [["c14", "Normal, 1400 hp"], ["c15", "Faster, 1500 hp"]]], ["Cruise", "1100", [["1200", "Fast, 1200"], ["1100", "Normal, 1100"], ["1000", "Saver, 1000"], ["900", "Slow, 900"], ["800", "Slowest, 800"]]], ["Descent", "desc", [["desc", "Descent"]]], ["Approach", "app", [["app", "Approach"]]]];
/* Phases with one fixed setting: rpm, BMEP, fuel flow, manifold pressure. A null is left to the pilot. */
const DC6_FIXED = {
    warm: { rpm: 1000, bmep: null, ff: null, map: null, how: "Set 1,000 RPM with the throttles, propellers full forward. Don't stay between 1,200 and 1,500 RPM on the ground. Wait for 40 C oil before going over 1,000 RPM." },
    run: { rpm: 2250, bmep: 120, ff: 480, map: 30, how: "Propellers full forward. Open the throttles to 30 inches, or to the field's own air pressure if that is lower. The other figures are for sea level. Each magneto may drop 100 RPM and 12 psi at most." },
    wet: { rpm: 2800, bmep: 242, how: "Water injection on first, then the throttles. Two minutes at most. Gear up, flaps up at V2 plus 15 and above 75 ft, then METO power. For a go-around use the same power and climb at 139 kt." },
    dry: { rpm: 2800, bmep: 197, how: "Two minutes at most, never over 53 inches at 2,800 RPM. Gear up, flaps up at V2 plus 15 and above 75 ft, then METO power. For a go-around use the same power and climb at 139 kt." },
    app: { rpm: 2400, bmep: null, ff: null, map: null, how: "Set 2,400 RPM, then use the throttles to hold your speed: 130 kt with the gear down, 120 kt with flaps 30, 110 kt with full flaps. Cross the threshold at the speed on the Landing page. Propellers full forward after touchdown." }
};
/* Mixture, cowl flaps, hottest cylinder heads in C, airspeed */
const DC6_SETUP = { warm: ["Auto rich", "Open", 0, ""], run: ["Auto rich", "Open", 0, ""], wet: ["Auto rich", "4 degrees", 260, ""], dry: ["Auto rich", "4 degrees", 260, ""], meto: ["Auto rich", "4 degrees", 260, "140 kt"], c14: ["Auto rich", "4 degrees", 260, "140 to 160 kt"], c15: ["Auto rich", "4 degrees", 260, "140 to 160 kt"], desc: ["Auto lean", "Closed", 232, ""], app: ["Auto rich", "4 degrees", 260, ""] };
/* top of the step in thousands of feet, rpm, fuel flow */
const DC6_LOWCRZ = { 900: [[4.5, 1650, 385], [6.5, 1700, 388], [7.5, 1800, 395], [9.5, 1900, 403], [12.5, 2000, 409], [14.5, 2100, 418], [16.5, 2200, 426]], 800: [[3.5, 1500, 339], [6.5, 1600, 344], [8.5, 1700, 351], [10.5, 1800, 357], [12.5, 1900, 366], [14.5, 2000, 373], [16.5, 2100, 383], [18.5, 2200, 391]] };
/* Section VIII power charts. Each climb setting has steps: rpm, BMEP, fuel flow, high supercharger. The height where one step ends depends on
   the carburetor air, because cold air lets the low supercharger hold its power higher up: [warmer than, top in thousands of feet]. */
const DC6_CLIMB = {
    meto: { top: 19, s: [[2600, 196, 1385, 0], [2600, 185, 1385, 1]], up: [[[-99, 9]]] },
    c15: { top: 20.5, s: [[2400, 177, 1040, 0], [2400, 177, 1075, 1], [2500, 170, 1100, 1]], up: [[[15, 9], [-5, 11], [-25, 13], [-99, 15]], [[-5, 15], [-15, 17], [-99, 19]]] },
    c14: { top: 20.5, s: [[2400, 166, 940, 0], [2300, 172, 920, 1], [2400, 165, 965, 1], [2500, 158, 1025, 1]], up: [[[15, 9], [-5, 11], [-25, 13], [-99, 15]], [[-15, 15], [-99, 17]], [[-5, 17], [-99, 19]]] }
};
/* Manifold pressure from a fit to 534 published points, typically within a quarter of an inch. The high supercharger needs about a tenth more. */
function dc6Map(hp, rpm, k, cat, high) { const t = Math.max(-30, Math.min(35, cat)); return Math.exp(0.28957988532490453 + 0.6500986459859395 * Math.log(283 * hp / rpm) + 0.22073913807750026 * Math.log(rpm / 2000) - 0.005498304894955328 * k - 4.943820581959635e-05 * k * k + 0.0017726937673983876 * t + 7.3436663690362725e-06 * k * t) * (high ? 1.1 : 1); }
/* Manifold pressure as printed: heights in thousands of feet, carburetor air in C, then a row for each height. A short row ends where the
   throttles are fully open. */
const DC6_CLIMAP = {
    wet: { k: [0, 2, 4], c: [-30, -20, -10, 0, 10, 15], m: [[54.7, 55.9, 57, 57.9, 59, 59.5], [54.7, 55.9, 57, 57.9, 59, 59.1], [54.7, 55.9, 57, 57.9, 58.7]] },
    dry: { k: [0, 2, 4], c: [-30, -20, -10, 0, 10, 15], m: [[48.8, 49.8, 50.7, 51.5, 52.5, 53], [48.8, 49.8, 50.7, 51.5, 52.5, 52.6], [48.8, 49.8, 50.7, 51.5, 52.2]] },
    meto0: { k: [0, 2, 4, 6, 8], c: [-30, -20, -10, 0, 10, 15], m: [[44.5, 45.5, 46.5, 47.2, 48, 48.5], [44.5, 45.5, 46.4, 47.2, 48, 48.1], [44.4, 45.4, 46.3, 47, 47.6], [44.4, 45.4, 46.2, 47, 47.2], [44.4, 45.4, 46.2, 46.8]] },
    meto1: { k: [10, 12, 14, 16, 18], c: [-30, -20, -10], m: [[46.8, 47.8, 48.5], [46.7, 47.6, 48.5], [46.5, 47.5, 48], [46.5, 47.5], [46.4, 47.2]] },
    c150: { k: [0, 2, 4, 6, 8, 10, 12, 14], c: [-30, -20, -10, 0, 10, 20, 30], m: [[38.4, 39.2, 39.9, 40.6, 41.4, 41.8, 41.8], [37.9, 38.7, 39.5, 40.2, 40.9, 41.6, 41.8], [37.5, 38.3, 39.1, 39.8, 40.5, 41.3, 41.8], [37.3, 38, 38.7, 39.5, 40.2, 40.9, 41.6], [36.9, 37.7, 38.4, 39, 39.8, 40.5, 41.2], [36.7, 37.4, 38.1, 38.8, 39.5], [36.5, 37.2, 37.9], [36.3]] },
    c151: { k: [14, 16, 18, 20], c: [-30, -20, -10], m: [[39.7, 40.5, 41], [39.7, 40.4, 41], [39.6, 41], [40.2]] },
    c140: { k: [0, 2, 4, 6, 8, 10, 12, 14], c: [-30, -20, -10, 0, 10, 20, 30], m: [[36.3, 37, 37.6, 38.2, 39, 39.4, 39.5], [36, 36.7, 37.3, 37.9, 38.5, 39.1, 39.5], [35.6, 36.3, 36.9, 37.6, 38.2, 38.8, 39.5], [35.3, 36, 36.6, 37.3, 37.9, 38.5, 39.2], [35, 35.7, 36.4, 37, 37.6, 38.2, 39], [34.7, 35.4, 36.2, 36.8, 37.4], [34.5, 35.2, 36], [34.2]] },
    c141: { k: [14, 16, 18, 20], c: [-30, -20], m: [[36.8, 37.5], [36.8, 37.5], [36.7, 37.5], [37.3, 37.5]] }
};
function dc6Chart(t, k, cat) {
    const at = (r) => dc6Interp(t.c.slice(0, r.length), r, Math.max(t.c[0], Math.min(t.c[r.length - 1], cat))), v = t.m.map(at); return v.length > 1 ? dc6Interp(t.k, v, Math.max(t.k[0], Math.min(t.k[t.k.length - 1], k))) : v[0];
}
/* Beyond a row's last temperature the chart is blank or says full throttle. */
function dc6Full(t, k, cat) { let i = 0; t.k.forEach((x, n) => { if (Math.abs(x - k) < Math.abs(t.k[i] - k)) { i = n; } }); return cat > t.c[t.m[i].length - 1] + 5; }
function dc6Step(id, k, cat) { const c = DC6_CLIMB[id]; if (k > c.top) { return -1; } let i = 0; while (i < c.up.length && k > c.up[i].filter((x) => cat >= x[0])[0][1]) { i++; } return i; }
function dc6Power(id, alt, cat) {
    const k = Math.max(0, alt) / 1000, none = { err: "This power isn't available at " + dc6Thousands(alt) + " ft. Choose a lower one." };
    if (id === "wet" || id === "dry") { const f = DC6_FIXED[id], t = DC6_CLIMAP[id]; return { rpm: f.rpm, bmep: f.bmep, ff: null, map: dc6Chart(t, k, cat), high: false, note: "", how: (dc6Full(t, k, cat) ? "In air this warm, stop at this manifold pressure even if BMEP stays a little low. " : "") + f.how + (k > 4.5 ? " The chart ends at 4,000 ft, so expect less power up here." : "") }; }
    if (DC6_FIXED[id]) { const f = DC6_FIXED[id]; return { rpm: f.rpm, bmep: f.bmep, ff: f.ff, map: f.map, high: false, note: "", how: f.how }; }
    /* Coming down, the highest cruise power is the most the lean mixture allows. */
    if (id === "desc") { const m = dc6Power("1200", Math.min(alt, 20000), cat); if (m.err) { return none; } m.high = alt >= 12000 && m.high; m.limit = true; m.how = "These are the most you may use on lean mixture. Keep your cruise RPM and close the throttles a little for the speed and descent you want. Superchargers low below 12,000 ft."; return m; }
    if (DC6_CLIMB[id]) {
        const c = DC6_CLIMB[id], i = dc6Step(id, k, cat); if (i < 0) { return none; } const s = c.s[i], t = DC6_CLIMAP[id + (s[3] ? 1 : 0)]; let nx = "";
        /* Where the next change comes, with the air getting colder on the way up. */
        for (let x = Math.floor(k * 2) / 2 + 0.5; x <= c.top && !nx; x += 0.5) { const n = dc6Step(id, x, cat - (x - k) * 1.98); if (n > i) { const q = c.s[n]; nx = "From about " + dc6Thousands(x * 1000) + " ft: " + (q[3] && !s[3] ? "superchargers high, " : "") + dc6Thousands(q[0]) + " RPM, BMEP " + q[1] + "."; } }
        return { next: nx, rpm: s[0], bmep: s[1], ff: s[2], high: !!s[3], map: dc6Chart(t, k, cat), note: (dc6Full(t, k, cat) ? "In air this warm, stop at this manifold pressure even if BMEP stays a little low. " : "") + (id === "meto" ? "Set it as the flaps come up, then turn water injection and autofeather off. Hold 140 kt to 500 ft above the field, or 1,500 ft where noise rules apply." : "Set it from 500 ft above the field, once you reach 140 to 160 kt.") };
    }
    if (DC6_LOWCRZ[id]) { const s = DC6_LOWCRZ[id].filter((x) => k <= x[0])[0], hp = Number(id); return s ? { rpm: s[1], bmep: 283 * hp / s[1], ff: s[2], high: false, map: dc6Map(hp, s[1], k, cat, 0), note: "" } : none; }
    const t = DC6_CRZ[id], i = Math.round(k); if (i > t.length - 1) { return none; }
    const r = t[i], h = i >= DC6_HIGH[id]; return { rpm: r[0], bmep: r[1], ff: r[2], high: h, map: dc6Map(Number(id), r[0], k, cat, h), note: "" };
}
function dc6PowerSpeed(id, alt, lb) {
    const t = DC6_CRZ[id]; if (!t || !isFinite(lb)) { return null; } const i = Math.round(Math.max(0, alt) / 1000), r = t[i]; if (!r) { return null; }
    const n = r[3], w = [94850, 90000, 85000, 80000, 75000, 70000].slice(6 - n).reverse(), g = (o) => { const v = []; for (let j = 0; j < n; j++) { v.unshift(r[4 + 2 * j + o]); } return Math.round(dc6Interp(w, v, lb)); };
    return lb > w[n - 1] + 3000 ? null : { ias: g(0), tas: g(1) };
}
/* ---------- night colours ---------- */
const DC6_NIGHT = {"#e7e7e3":"#1d1b17","#f3f3f0":"#28251f","#212326":"#d9cdb2","#fff":"#14130f","#b32f35":"#e58a7c","#3b45b4":"#9aa3f0","#55585c":"#a39b86","#a9abaa":"#4a4d4b","#66696c":"#8f8a78","#cfe0d2":"#2f4a35","#ede36a":"#6b5a1e","#dc9552":"#86551a","#c3caee":"#2c4356","#1a1a1a":"#c9c9c9","#2c5f43":"#7cc29a","#6d2470":"#c98fd0","#d6d6d1":"#14130f","#9aa6d0":"#33406a","#3c4570":"#8f9bd0","#bfd3d8":"#1d3540","#5e6b49":"#7d8a62","#6f7550":"#7d7254","#8a3b6b":"#c48bb0"};
const DC6_DARK = {"FG": {"#2c5f43": "#8fc9a4", "#ffffff": "#ffffff", "#212326": "#d9cdb2", "#f3f3f0": "#f2ead6", "#e7e7e3": "#d9cdb2", "#fff": "#ffffff", "#b32f35": "#e58a7c", "#3b45b4": "#9aa3f0", "#3e4044": "#d9cdb2", "#55585c": "#a39a84", "#66696c": "#9a9480", "#f2f2ee": "#d9cfb4", "#a9abaa": "#45403a", "#8a3b6b": "#d3a0c1"}, "BD": {"#66696c": "#8f8a78", "#2c5f43": "#2c7048", "#212326": "#6b6454", "#f3f3f0": "#d9cdb2", "#b32f35": "#d06a5c", "#3b45b4": "#7c86e0", "#a9abaa": "#45403a", "#e7e7e3": "#1d1b17", "#8a3b6b": "#c48bb0", "#55585c": "#a39a84"}, "BG": {"#c9cdeb": "#2c2f4a", "#ffffff": "#ffffff", "#e7e7e3": "#1d1b17", "#f3f3f0": "#28251f", "#212326": "#4a4437", "#b32f35": "#9c3f38", "#3b45b4": "#4a52a6", "#a9abaa": "#4a5358", "#d6d6d1": "#14130f", "#cfe0d2": "#2f4a35", "#ede36a": "#6b5a1e", "#dc9552": "#86551a", "#c3caee": "#2c4356", "#1a1a1a": "#000000", "#2c5f43": "#2c7048", "#6d2470": "#7f3384", "#3a3d42": "#34302a"}};
function dc6NightText(s) {
    const hex = (c) => { if (c[0] === "#") { return c.toLowerCase(); } const n = c.match(/\d+/g).map((x) => ("0" + Number(x).toString(16)).slice(-2)).join(""); return "#" + (n === "ffffff" ? "fff" : n); };
    return s.split(";").map((d) => { const m = /^\s*background/.test(d) ? DC6_DARK.BG : /^\s*border/.test(d) ? DC6_DARK.BD : /^\s*fill/.test(d) ? DC6_DARK.BG : DC6_DARK.FG; return d.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgb\(\d+, ?\d+, ?\d+\)/g, (c) => m[hex(c)] || c); }).join(";");
}
/* ---------- trip estimate: climb, cruise in five parts as the weight comes off, and descent ---------- */
function dc6Trip(nm, alt, id, lb, wind) {
    const up = alt / 700 / 60, dn = alt / 500 / 60, c = up * (165 + wind), d = dn * (195 + wind), k = Math.min(1, nm / Math.max(1, c + d)), rest = Math.max(0, nm - (c + d) * k); let hr = (up + dn) * k, f = up * k * 3760 + dn * k * 1404, w = lb - up * k * 3760, tas = 0;
    const p = dc6Power(id, alt, 15 - 0.00198 * alt); if (p.err) { return null; }
    for (let i = 0; i < 5; i++) { const s = dc6PowerSpeed(id, alt, Math.min(w, 97200)); if (!s || w > 104000 || w > 97200 && alt > 16000) { return null; } const gs = Math.max(60, s.tas + wind), t = rest / 5 / gs; tas += s.tas / 5; hr += t; f += t * 4 * p.ff; w -= t * 4 * p.ff; }
    return { hr: hr, lb: f, tas: tas };
}
const DC6_NOTES = [["squawk", "Squawk", 4, "num", 150], ["clear", "Clearance", 200, "", 240], ["atis", "ATIS", 200, "", 236], ["freq", "Frequencies", 160, "", 200], ["free", "Other notes", 200, "", 220]];
/* Balance: every payload station where the aircraft's own flight model puts it, in feet behind its datum. Station 1 is the captain and 2 the
   first officer, then seven rows or deck positions, cabin crew, forward hold and aft hold. PMDG writes the passengers to stations 1 to 7 and
   the baggage to 8 to 10, so what counts is where those stations are, not what was meant to go there. main: the main wheels, where it tips. */
/* Seats in each part of the cabin, front to back, as PMDG fills them. */
const DC6_SEATS = [6, 11, 14, 11, 9, 8, 9];
const DC6_ARMS = { B: [4, 4, 14.33, 28.21, 38.21, 46.54, 54.88, 64.96, 71.63, 58.21, 17.92, 59.58], A: [4, 4, 14.33, 23.88, 33.43, 42.98, 52.53, 62.08, 71.63, 58.21, 17.92, 59.58], tanks: [38.33, 37.57, 37.57, 38.33, 37.63, 38.98, 38.98, 37.63], bags: 64.7, main: 40.586, empty: 38, lead: 36.536, chord: 12.488 };
/* ---------- airports, runways and weather ---------- */
/* The airport list and the map come in after the tablet is up, so they don't hold up the aircraft loading. */
const DC6Files = {
    tries: {}, busy: {}, done() { /* set by the page */ },
    have(n) {
        if (window[n === "airports" ? "DC6_AIRPORTS" : "DC6_MAP"]) { return true; } if (this.busy[n] || (this.tries[n] || 0) > 5) { return false; }
        const t = this.tries[n] = (this.tries[n] || 0) + 1, s = document.createElement("script"), again = () => { if (this.busy[n] === t) { this.busy[n] = 0; this.have(n); } }; this.busy[n] = t;
        s.onload = () => { this.busy[n] = 0; this.done(n); }; s.onerror = () => setTimeout(again, 1500 * t); setTimeout(again, 30000); s.src = "/Pages/VCockpit/Instruments/SkySlateDC6/" + n + ".js"; document.head.appendChild(s); return false;
    }
};
const DC6Data = {
    map: null, list: null, rw: {}, wx: {}, fac: null, changed() { /* set by the page */ },
    load() {
        if (this.map || !DC6Files.have("airports")) { return; }
        this.map = {}; this.list = [];
        String(window.DC6_AIRPORTS || "").split("\n").forEach((l) => {
            const p = l.split("|"); if (p.length < 6) { return; }
            const a = { icao: p[0], name: p[1], lat: Number(p[2]), lon: Number(p[3]), elev: Number(p[4]), raw: p[5] };
            this.map[a.icao] = a; this.list.push(a);
        });
    },
    airport(icao) { this.load(); return this.map && this.map[icao] || null; },
    nearest(lat, lon, nm) {
        this.load(); if (!this.list) { return null; }
        let best = null, d = nm;
        const k = Math.cos(lat * Math.PI / 180);
        this.list.forEach((a) => { const y = (a.lat - lat) * 60, x = (a.lon - lon) * 60 * k, q = Math.sqrt(x * x + y * y); if (q < d) { d = q; best = a; } });
        return best;
    },
    /* The list shipped with the tablet answers at once. The sim's own scenery replaces it as soon as it replies. */
    runways(icao) {
        if (!icao) { return null; }
        if (this.rw[icao]) { return this.rw[icao]; }
        const a = this.airport(icao), e = this.rw[icao] = { src: a ? "airport list" : "", list: a ? a.raw.split(";").map((r) => { const p = r.split(","); return { id: p[0], len: Number(p[1]), hdg: p[2] === "" ? parseInt(p[0], 10) * 10 : Number(p[2]), disp: Number(p[3] || 0) }; }) : [] };
        this.askSim(icao, e);
        return e;
    },
    listen(f) { this.ask(null); if (this.fac) { this.fac.then(f); } },
    ask(call, icao, flags) {
        try {
            if (typeof RegisterViewListener !== "function" || typeof Coherent === "undefined") { return; }
            if (!this.fac) {
                this.fac = new Promise((ok) => {
                    const l = RegisterViewListener("JS_LISTENER_FACILITY", () => {
                        l.on("SendAirport", (f) => this.gotAirport(f)); ["SendVor", "SendNdb"].forEach((n) => l.on(n, (f) => DC6Nav.got(f))); l.on("NearestSearchCompletedWithStruct", (r) => DC6Nav.found(r)); setTimeout(ok, 2000);
                    }, true);
                });
            }
            if (!call) { return; }
            this.fac.then(() => flags === undefined ? Coherent.call(call, icao) : Coherent.call(call, icao, flags)).catch(() => null);
        } catch (e) { /* the shipped list stands */ }
    },
    askSim(icao) { this.ask("LOAD_AIRPORT_FROM_STRUCT", { __Type: "JS_ICAO", type: "A", region: "", airport: "", ident: icao }, 127); },
    gotAirport(f) {
        const id = f && f.icaoStruct ? String(f.icaoStruct.ident).trim() : f && f.icao ? String(f.icao).slice(7).trim() : "", e = this.rw[id];
        if (!e || !f.runways || !f.runways.length) { return; }
        const L = ["", "L", "R", "C"], out = [];
        f.runways.forEach((r) => {
            const n = String(r.designation || "").split("-"), len = Math.round(r.length * 3.28084);
            if (!(len > 1000)) { return; }
            [[n[0], r.designatorCharPrimary, r.direction, r.primaryThresholdLength, r.primaryILSFrequency], [n[1], r.designatorCharSecondary, r.direction + 180, r.secondaryThresholdLength, r.secondaryILSFrequency]].forEach((x) => {
                const num = parseInt(x[0], 10); if (!(num >= 1 && num <= 36)) { return; }
                out.push({ id: ("0" + num).slice(-2) + (L[x[1]] || ""), len: len, hdg: ((x[2] % 360) + 360) % 360, disp: Math.round((x[3] || 0) * 3.28084), ils: x[4] && x[4].freqMHz > 100 ? { f: Number(x[4].freqMHz).toFixed(2), crs: x[4].localizerCourse, id: String(x[4].icaoStruct && x[4].icaoStruct.ident || "").trim(), gs: !!x[4].hasGlideslope } : null });
            });
        });
        if (out.length) { e.list = out; e.src = "sim"; this.changed(); }
    },
    weather(icao, force) {
        if (!icao) { return null; }
        const now = Date.now(), old = this.wx[icao];
        if (old && !force && (old.busy || now - old.at < (old.raw ? 600000 : 60000))) { return old; }
        const e = this.wx[icao] = { raw: old ? old.raw : "", at: now, busy: true, msg: "" };
        const end = (raw, msg) => { e.busy = false; if (raw) { e.raw = raw; e.got = Date.now(); } e.msg = msg; this.changed(); };
        try {
            const x = new XMLHttpRequest();
            x.open("GET", "https://metar.vatsim.net/" + encodeURIComponent(icao), true); x.timeout = 15000;
            x.onload = () => { const t = String(x.responseText || "").trim().split("\n")[0]; if (x.status === 200 && t.indexOf(icao) === 0) { end(t, ""); } else { end("", x.status === 200 ? "No report from this airport." : "The weather service answered with an error."); } };
            x.onerror = () => end("", "Couldn't reach the weather service."); x.ontimeout = () => end("", "The weather service took too long."); x.send();
        } catch (err) { end("", "Couldn't reach the weather service."); }
        return e;
    }
};
function dc6Sky(m) {
    const s = dc6Str(m).split(/\sRMK\b/)[0], w = dc6Metar(s), out = { wind: "", vis: "", cloud: "", temp: "", qnh: "", cat: "" };
    const g = s.match(/\b(?:\d{3}|VRB)\d{2,3}G(\d{2,3})(?:KT|MPS)\b/);
    if (isFinite(w.kt)) { out.wind = w.kt < 0.5 ? "Calm" : (isFinite(w.dir) ? ("00" + w.dir).slice(-3) + " at " : "Variable, ") + Math.round(w.kt) + " kt" + (g ? ", gusts " + Math.round(Number(g[1]) * (/MPS\b/.test(s) ? 1.944 : 1)) : ""); }
    let km = NaN; const cavok = /\bCAVOK\b/.test(s), sm = s.match(/\s(?:(\d{1,2})\s)?(M|P)?(\d{1,2})(?:\/(\d{1,2}))?SM\b/), mt = s.match(/\s(\d{4})(?:NDV)?(?=\s)/);
    if (cavok) { km = 10; out.vis = "10 km or more"; }
    else if (sm) { const q = Number(sm[3]) / Number(sm[4] || 1) + Number(sm[1] || 0); km = q * 1.609; out.vis = (sm[1] ? sm[1] + " " : "") + sm[3] + (sm[4] ? "/" + sm[4] : "") + " miles"; }
    else if (mt) { km = Number(mt[1]) / 1000; out.vis = km >= 9.9 ? "10 km or more" : km >= 5 ? Math.round(km) + " km" : Number(mt[1]) + " m"; }
    const c = [], re = /\b(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?/g, n = { FEW: "Few", SCT: "Scattered", BKN: "Broken", OVC: "Overcast", VV: "Sky hidden" }; let r, ceil = Infinity;
    while ((r = re.exec(s))) { const f = Number(r[2]) * 100; c.push(n[r[1]] + " " + dc6Thousands(f) + (r[3] ? " " + r[3] : "")); if (/BKN|OVC|VV/.test(r[1])) { ceil = Math.min(ceil, f); } }
    out.cloud = cavok ? "None below 5,000" : c.slice(0, 3).join(", ") || (/\b(SKC|CLR|NSC|NCD)\b/.test(s) ? "Clear" : "");
    if (isFinite(w.oat)) { out.temp = w.oat + " C"; }
    if (isFinite(w.hpa)) { out.qnh = Math.round(w.hpa) + " hPa, " + (w.hpa / 33.8639).toFixed(2); }
    const mi = km / 1.609; if (isFinite(mi)) { out.cat = mi < 1 || ceil < 500 ? "LIFR" : mi < 3 || ceil < 1000 ? "IFR" : mi <= 5 || ceil <= 3000 ? "MVFR" : "VFR"; }
    return out;
}

/* ---------- VORs and NDBs from the sim ----------
 * The sim is asked for the stations around a place, one circle at a time. Inside a circle that came back complete, only the
 * sim's stations count. Everywhere else, and if the sim doesn't answer, the list shipped with the tablet stands in. */
const DC6Nav = {
    MAX: 1000, jobs: [], job: null, got_: {}, need: {}, kinds: { V: { type: 3, id: null, set: {}, discs: [], bad: 0 }, N: { type: 4, id: null, set: {}, discs: [], bad: 0 } }, early: [], changed() { /* set by the page */ }, expect() { return 0; },
    key(x) { return [x.type, x.region, x.airport, x.ident].map((v) => String(v || "").trim()).join("."); },
    gc(a, b, c, d) { const R = Math.PI / 180, q = Math.sin(a * R) * Math.sin(c * R) + Math.cos(a * R) * Math.cos(c * R) * Math.cos((d - b) * R); return Math.acos(Math.max(-1, Math.min(1, q))) / R * 60; },
    inside(k, lat, lon, pad) { return this.kinds[k].discs.some((d) => Math.abs(d.lat - lat) * 60 <= d.r && this.gc(d.lat, d.lon, lat, lon) + (pad || 0) <= d.r); },
    able() { return typeof RegisterViewListener === "function" && typeof Coherent !== "undefined" && !!Coherent.call; },
    /* Wants every station within so many miles of a place. */
    want(lat, lon, pad) {
        if (!this.able() || !isFinite(lat) || !isFinite(lon)) { return; }
        ["V", "N"].forEach((k) => { const s = this.kinds[k]; if (s.bad > 2 || this.inside(k, lat, lon, pad) || this.jobs.concat(this.job || []).some((j) => j.k === k && this.gc(j.lat, j.lon, lat, lon) + pad <= j.r)) { return; } if (this.jobs.length < 60) { this.jobs.push({ k: k, lat: lat, lon: lon, r: 250 }); } });
        this.go();
    },
    call(name, ...a) { return new Promise((ok, no) => { DC6Data.listen(() => { try { Coherent.call(name, ...a).then(ok, no); } catch (e) { no(e); } }); }); },
    go() {
        if (this.job || !this.jobs.length) { return; } const j = this.job = this.jobs.shift(), s = this.kinds[j.k]; j.at = Date.now(); this.early = [];
        const start = s.id !== null ? Promise.resolve() : this.call("START_NEAREST_SEARCH_SESSION_WITH_STRUCT", s.type).then((id) => { if (typeof id !== "number") { throw new Error("no search"); } s.id = id; if (j.k === "V") { return this.call("SET_NEAREST_VOR_FILTER", id, 15, 38); } });
        start.then(() => this.call("SEARCH_NEAREST", s.id, j.lat, j.lon, j.r * 1852, this.MAX)).then((id) => { j.id = id; const e = this.early.filter((r) => r.searchId === id)[0]; if (e) { this.take(e); } }).catch(() => this.end(false));
        j.timer = setTimeout(() => { if (this.job === j) { this.end(false); } }, 20000);
    },
    /* The answer can come in just before the search's own number does, so keep it for a moment. */
    found(r) { const j = this.job; if (!j || !r || r.sessionId !== this.kinds[j.k].id) { return; } if (j.id === undefined) { this.early.push(r); } else if (r.searchId === j.id) { this.take(r); } },
    take(r) {
        const j = this.job, s = this.kinds[j.k]; if (j.done) { return; } j.done = true;
        (r.removed || []).forEach((x) => { delete s.set[this.key(x)]; }); (r.added || []).forEach((x) => { s.set[this.key(x)] = x; });
        const all = Object.keys(s.set), todo = all.filter((k) => this.got_[k] === undefined); j.all = all; j.left = todo.length; todo.forEach((k) => { this.need[k] = true; });
        const send = (i) => { if (this.job !== j) { return; } todo.slice(i, i + 25).forEach((k) => this.call("LOAD_" + (j.k === "V" ? "VOR" : "NDB") + "_FROM_STRUCT", s.set[k]).catch(() => null)); if (i + 25 < todo.length) { setTimeout(() => send(i + 25), 100); } }; send(0);
        if (!j.left) { this.end(true); } else { clearTimeout(j.timer); j.timer = setTimeout(() => { if (this.job === j) { this.end(j.left <= j.all.length * 0.05); } }, 15000); }
    },
    got(f) { const k = f && f.icaoStruct ? this.key(f.icaoStruct) : ""; if (!k || !this.need[k]) { return; } delete this.need[k]; this.got_[k] = f; const j = this.job; if (j && j.done && --j.left <= 0) { this.end(true); } },
    end(ok) {
        const j = this.job, s = this.kinds[j.k]; clearTimeout(j.timer); let r = j.r;
        if (ok) {
            /* A full basket means the sim stopped counting, so the circle only reaches as far as its last station. */
            const l = j.all.map((k) => this.got_[k]).filter((x) => x); if (l.length >= this.MAX) { r = l.reduce((m, x) => Math.max(m, this.gc(j.lat, j.lon, x.lat, x.lon)), 0); }
            /* Nothing at all where there should be plenty is a failed search, not an empty country. */
            if (!l.length && this.expect(j.k, j.lat, j.lon, j.r) > 12) { ok = false; }
        }
        if (ok) { s.bad = 0; s.discs.push({ lat: j.lat, lon: j.lon, r: r }); } else { s.bad++; if (s.bad > 2) { this.jobs = this.jobs.filter((x) => x.k !== j.k); } }
        this.job = null; if (ok) { this.dirty = true; } if (this.dirty && !this.jobs.length) { this.dirty = false; this.changed(); } setTimeout(() => this.go(), 50);
    },
    list(k) { return Object.keys(this.got_).filter((x) => x[0] === k).map((x) => this.got_[x]); }
};
/* ---------- the aircraft ----------
 * PMDG's tablet talks to the aircraft through its own L: variables and through
 * numbered K:ROTOR_BRAKE events. Everything here uses those same two routes. */
const DC6_TANKS = [["Main 1", "LEFT TIP"], ["Main 2", "LEFT MAIN"], ["Main 3", "RIGHT MAIN"], ["Main 4", "RIGHT TIP"],
    ["Alternate 1", "LEFT AUX"], ["Alternate 2", "CENTER"], ["Alternate 3", "CENTER2"], ["Alternate 4", "RIGHT AUX"]];
const DC6_AFE = [["Before start", "AfeBeforeStart"], ["After start", "AfeAfterStart"], ["Before takeoff", "AfeBeforeTakeoff"], ["Takeoff, dry", "AfeTakeoffDry"],
    ["Takeoff, wet", "AfeTakeoffWet"], ["Cruise", "AfeCruise"], ["Descent", "AfeDescent"], ["In range", "AfeInrange"],
    ["Before landing", "AfeBeforeLanding"], ["After landing", "AfeAfterLanding"], ["Parking", "AfeParking"]];
/* label, variable, code when switched on, code when switched off */
const DC6_OPTS = [["Engine damage", "EngineDamage", 68, 67], ["Realistic start", "RealisticStart", 70, 69], ["Carburetor icing", "CarbIcing", 72, 71],
    ["Circuit breaker failures", "CBFailure", 74, 73], ["Silence autopilot disconnect", "APDiscSound", 76, 75], ["Realistic autopilot engage", "RealAPEngage", 82, 81]];
const DC6_LEVEL = [["Good", "#cfe0d2", "#212326"], ["Fair", "#ede36a", "#212326"], ["Worn", "#dc9552", "#212326"], ["Poor", "#b32f35", "#fff"], ["Failed", "#1a1a1a", "#fff"]];
const DC6_STRESS = [["None", "#cfe0d2", "#212326"], ["Slight", "#ede36a", "#212326"], ["High", "#dc9552", "#212326"], ["Severe", "#b32f35", "#fff"], ["Failed", "#1a1a1a", "#fff"]];
const DC6_TEMP = [["Cold", "#c3caee", "#212326"], ["Normal", "#cfe0d2", "#212326"], ["Warm", "#ede36a", "#212326"], ["Hot", "#b32f35", "#fff"]];
/* Six groups, all the same width. */
/* Styles used in more than one place. They stay inline because text size and night colours are worked out from them. */
const DC6_ST = {
    title: "font-size:56px;line-height:72px;font-weight:700",
    line: "font-size:36px;line-height:46px;white-space:nowrap;overflow:hidden",
    small: "font-size:32px;line-height:40px",
    item: "font-size:40px;line-height:48px;font-weight:600",
    num: "width:225px;text-align:right",
    wrap: "display:flex;flex-wrap:wrap",
    sub: "font-size:32px;line-height:38px",
    side: "font-size:32px;white-space:nowrap",
    row: "display:flex;align-items:center;height:100px;border-bottom:2px solid #a9abaa",
    good: "font-size:36px;font-weight:600;color:#3b45b4",
    band: "position:absolute;left:0;right:0;top:114px;height:176px;display:flex",
    cap: "font-size:33px;line-height:42px;font-weight:700;color:#3e4044",
    cap2: "font-size:36px;line-height:46px;font-weight:700;color:#3e4044",
    grow: "flex:1 1 auto;overflow:hidden;white-space:nowrap"
};
/* The apps on the front page. Every page sits in one app only. */
const DC6_TABS = [["home", "Front page"], ["plan", "Plan"], ["load", "Load sheet"], ["perf", "Takeoff"], ["fly", "Fly"], ["land", "Landing"], ["lists", "Checklists"], ["maps", "Maps"], ["wx", "Weather"], ["note", "Notes"], ["ground", "Ramp"], ["eng", "Engines"], ["book", "Flight log"], ["options", "Settings"]];
const DC6_GROUPS = {
    plan: [["summary", "Flight"], ["route", "Route", (t) => t.mode() !== "none"], ["ofp", "OFP", (t) => !!t.plan]],
    load: [["load", "Fuel & load"]],
    perf: [["pto", "Takeoff"]],
    fly: [["fuelf", "Fuel in flight"], ["nlog", "Navigation log"]],
    land: [["descent", "Descent"], ["pld", "Landing"]],
    lists: [["checks", "Normal"], ["nn", "Non-normal"]],
    maps: [["map", "Map"], ["charts", "Charts"]],
    wx: [["weather", "Weather"], ["atc", "Controllers"]],
    note: [["notes", "Notes"]],
    ground: [["ramp", "Ramp", (t) => t.ground()], ["upkeep", "Upkeep"]],
    eng: [["engineer", "Engineer"], ["power", "Power settings"], ["engines", "Engines"], ["health", "History"]],
    book: [["log", "Flight log"]]
};
const DC6_LIVE = { home: 1, ramp: 1, load: 1, engineer: 1, upkeep: 1, engines: 1, options: 1, pto: 1, pld: 1, power: 1, checks: 1, weather: 1, route: 1, notes: 1, fuelf: 1, descent: 1, log: 1, nlog: 1, atc: 1, health: 1 };
const DC6_PAGES = { home: "pIndex", ramp: "pRamp", load: "pLoad", engineer: "pEngineer", upkeep: "pUpkeep", engines: "pEngines", options: "pOptions", summary: "pFlight", route: "pRoute", ofp: "pFlight", map: "pFlight", charts: "drawCharts", weather: "pWeather", pto: "pPerf", pld: "pPerf", power: "pPower", checks: "pChecks", notes: "pNotes", fuelf: "pFuelF", descent: "pDescent", log: "pLog", nlog: "pNlog", atc: "pAtc", health: "pHealth", nn: "pNn" };

class DC6Efb extends BaseInstrument {
    get templateID() { return "DC6EFB_APP"; }
    get isInteractive() { return true; }

    connectedCallback() {
        super.connectedCallback();
        this.tab = "home"; this.last = { maps: "map", ground: "ramp", plan: "summary", load: "load", perf: "pto", fly: "fuelf", land: "descent", lists: "checks", wx: "weather", note: "notes", eng: "engineer", book: "log" }; this.app = "home"; this.strokes = {}; this.pen = "";
        this.fl = {}; this.extra = []; DC6Online.changed = () => { this.next = 0; }; this.eco = DC6Store.get("ECO") === "ON"; this.net = DC6Store.get("NET") === "IVAO" ? "IVAO" : "VATSIM";
        DC6Files.done = (n) => { if (n === "airports") { Object.keys(DC6Data.rw).forEach((i) => { if (!DC6Data.rw[i].list.length) { delete DC6Data.rw[i]; } }); this.hereAt = 0; } else { this.vrTried = ""; } this.next = 0; if (this.tab === "map" && !this.kb) { this.mapFor = ""; this.render(); } };
        DC6Data.changed = () => { this.next = 0; if (this.tab === "map" && !this.kb && this.mapFor !== this.dep() + this.arr()) { this.render(); } };
        this.ck = { phase: 0, done: {} }; this.nn = { id: "", back: [], done: {} };
        this.pf = { side: "to", pick: false, to: { slush: false }, ld: { mode: "f50" } };
        this.units = DC6Store.get("UNITS") === "kg" ? "kg" : "lb";
        this.sbId = DC6Store.get("SIMBRIEF");
        this.saveOk = true; this.kept = {};
        this.plan = null; this.planMsg = ""; this.busy = false;
        this.ch = { icao: "", list: [], cat: "APT", msg: "", cur: null, pages: [], page: 0, surf: "", vmsg: "", night: false, zoom: 1, x: 0, y: 0, w: 0, h: 0, geo: null, seq: 0 };
        this.map = null; this.navSrc = ""; this.vr = null; this.pick = null; this.ofpZ = 1;
        this.menu = ""; this.edit = false; this.rowSel = -1; this.cops = {}; this.shows = { cop: true, trk: true, apt: true, vor: true, ndb: true }; this.fp = { p: "1100" }; this.notes = {}; this.tankSel = 0; this.sum = null; this.flown = false; this.logTab = "flights";
        this.typeWish = DC6Store.get("TYPING") === "ON"; this.autoOpen = DC6Store.get("AUTOPAGE") === "ON"; this.size = DC6Store.get("TEXT") || "NORMAL";
        this.pw = { p: "1100", auto: true }; this.size = this.size || "NORMAL"; this.cmp = false; this.vrTried = ""; this.ds = { rate: 500 }; this.logs = []; this.lg = null; this.gr = null;
        this.theme = DC6Store.get("THEME") || "DAY"; this.speedRead(); this.dark = false; this.logRead();
        this.smokePending = true; this.next = 0; this.scrollPos = {}; this.html = ""; this.queue = Promise.resolve();
        const root = this.el("xRoot");
        root.addEventListener("mousedown", (e) => this.down(e));
        root.addEventListener("mousemove", (e) => this.move(e));
        root.addEventListener("mouseup", (e) => this.up(e));
        root.addEventListener("mouseleave", () => { if (this.drag && this.drag.ink) { this.inkEnd(); } this.drag = null; this.letGo(); });
        root.addEventListener("wheel", (e) => this.wheel(e));
        this.ctrlWatch(); this.rootClass(); this.render(); this.themeCheck();
        this.link = skyLink({ redraw: () => this.mapNow(), root: () => this.el("xRoot"), depth: (e) => e.id === "xRoot" ? 1 : e.style.display === "none" ? 0 : 2, pen: () => !!this.pen, scrolled: (e) => { this.scrollPos[e.getAttribute("data-drag")] = e.scrollTop; this.paintInk(); }, slide: (e) => { const m = this.pen ? null : this.findAttr(e, "data-drag"); return m && (m.v === "map" || m.v === "e6b") && !this.findAttr(e, "data-act") ? m.node : null; } });
    }

    el(id) { return document.getElementById(id); }
    /* While a page is being drawn, each value is read from the sim once and reused. Outside of that every read is fresh. */
    sim(name, unit) {
        const u = unit || "number", m = this.memo, k = m ? name + "|" + u : ""; if (m && k in m) { return m[k]; }
        let v; try { v = SimVar.GetSimVarValue(name, u); } catch (e) { v = NaN; } if (v === null || v === undefined) { v = NaN; } if (m) { m[k] = v; } return v;
    }
    once(f) { if (this.memo) { return f(); } this.memo = Object.create(null); try { return f(); } finally { this.memo = null; } }
    L(name) { return this.sim("L:" + name, "number"); }
    on(name) { return this.L(name) > 0; }
    wt(lb) { return isFinite(lb) ? dc6Thousands(this.units === "kg" ? lb * KG_PER_LB : lb) + " " + this.units : "--"; }
    toLb(v) { return this.units === "kg" ? v / KG_PER_LB : v; }
    cargoPlane() { return this.L("DC6Variant") === 1; }
    ground() { return this.sim("SIM ON GROUND", "bool") > 0; }

    /* Commands go out strictly in order: an event must not overtake the variable it reads. */
    send(list) {
        list.forEach((c) => {
            this.queue = this.queue.then(() => typeof c === "number" ? SimVar.SetSimVarValue("K:ROTOR_BRAKE", "number", c) : SimVar.SetSimVarValue(c[0], c[2] || "number", c[1])).catch(() => null);
        });
        this.queue.then(() => { this.next = 0; });
    }
    toast(msg, ms, undo) {
        const h = this.el("xToast"); h.textContent = ""; this.undoFn = msg && undo || null;
        if (msg) { const t = dc6El("x-toast" + (ms <= 4000 || undo ? " ok" : ""), msg); if (undo) { t.appendChild(dc6El("x-undo", "Undo", "undo")); } h.appendChild(t); this.toastEnd = Date.now() + (ms || 7000); } else { this.toastEnd = 0; }
    }

    /* ----- touch ----- */
    findAttr(node, attr) {
        while (node && node.getAttribute) { const v = node.getAttribute(attr); if (v !== null) { return { node: node, v: v }; } node = node.parentNode; }
        return null;
    }
    down(e) {
        if (this.inkDown(e)) { return; }
        this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, at: Date.now(), moved: false, s: this.findAttr(e.target, "data-drag"), act: this.findAttr(e.target, "data-act") };
        this.touched = Date.now(); this.letGo(); const v = this.drag.act && this.drag.act.v;
        if (v && /^(tank:\d+,|cargo:\d+,|pax:|fuel:)-?1$/.test(v)) { const h = this.held = { n: 0 }, rep = () => { if (this.held !== h || !this.drag || h.n > 200) { return; } h.n++; this.act(v); h.t = setTimeout(rep, h.n > 12 ? 70 : 140); }; h.t = setTimeout(rep, 500); }
    }
    letGo() { const h = this.held; this.held = null; if (h) { clearTimeout(h.t); } return h && h.n > 0; }
    move(e) {
        const d = this.drag;
        if (!d) { return; }
        if (d.ink) { this.inkMove(e); return; }
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 24) { d.moved = true; }
        if (d.moved && d.s) {
            const dx = e.clientX - d.lx, dy = e.clientY - d.ly;
            if (d.s.v === "chart") { this.ch.x += dx; this.ch.y += dy; this.placeChart(); }
            else if (d.s.v === "map") { this.dragMap(dx, dy); }
            else { d.s.node.scrollTop -= dy; d.s.node.scrollLeft -= dx; this.scrollPos[d.s.v] = d.s.node.scrollTop; this.scrollPos[d.s.v + "X"] = d.s.node.scrollLeft; this.paintInk(); }
        }
        d.lx = e.clientX; d.ly = e.clientY;
    }
    up(e) {
        if (this.drag && this.drag.ink && this.inkUp(e)) { return; }
        const d = this.drag, held = this.letGo();
        /* Some cockpit clicks report only the press and the release, so count the distance between them as a drag. */
        if (d && (e.clientX !== d.lx || e.clientY !== d.ly)) { this.move(e); }
        this.drag = null; if (held) { return; }
        if (this.menu && d && !d.act && !d.moved) { this.menu = ""; this.render(); return; }
        if (d && d.s && d.s.v === "map") { if (!d.moved && !d.act) { this.tapMap(e); } }
        if (!d || !d.act || (d.moved && d.s)) { return; }
        const a = this.findAttr(e.target, "data-act");
        if (a && a.v === d.act.v) { if (e.ctrlKey && /^(key:|type)/.test(a.v) === false && !this.kb) { this.typeWish = true; } this.act(a.v); }
    }
    wheel(e) {
        const s = this.findAttr(e.target, "data-drag");
        if (!s) { return; }
        if (s.v === "chart") { this.zoomChart(e.deltaY < 0 ? 1.2 : 1 / 1.2); }
        else if (s.v === "map") { this.zoomMap(e.deltaY < 0 ? 1.2 : 1 / 1.2); }
        else { s.node.scrollTop += e.deltaY > 0 ? 150 : -150; this.scrollPos[s.v] = s.node.scrollTop; this.paintInk(); }
    }
    group() { const has = (g) => DC6_GROUPS[g] && DC6_GROUPS[g].some((x) => x[0] === this.tab); return has(this.app) ? this.app : Object.keys(DC6_GROUPS).filter(has)[0] || this.tab; }
    subs(g) { return DC6_GROUPS[g].filter((x) => !x[2] || x[2](this)); }
    /* A page that has no use right now gives way to the first useful one beside it. */
    useful(tab) { const has = (k) => DC6_GROUPS[k] && DC6_GROUPS[k].some((x) => x[0] === tab), g = has(this.app) ? this.app : Object.keys(DC6_GROUPS).filter(has)[0]; if (!g) { return tab; } const s = this.subs(g); return s.some((x) => x[0] === tab) ? tab : s[0][0]; }
    /* sb: a SimBrief plan is loaded. own: two airports without SimBrief. none: nothing set yet. */
    mode() { return this.plan ? "sb" : this.arr() && this.dep() && this.arr() !== this.dep() ? "own" : "none"; }
    go(tab) {
        const was = this.tab; if (DC6_GROUPS[tab]) { this.app = tab; tab = this.last[tab]; } else if (!DC6_GROUPS[this.app] || !DC6_GROUPS[this.app].some((x) => x[0] === tab)) { this.app = tab; } tab = this.useful(tab); this.app = DC6_GROUPS[this.app] ? this.app : Object.keys(DC6_GROUPS).filter((g) => DC6_GROUPS[g].some((x) => x[0] === tab))[0] || tab; this.cmp = false; this.turn = was !== tab ? (tab === "home" ? -1 : 1) : 0;
        this.tab = tab; if (this.last[this.group()]) { this.last[this.group()] = tab; }
        this.armed = ""; this.typeOff(); this.kb = null; this.menu = ""; this.edit = false; this.ch.full = false; this.pf.pick = false; this.pick = null; if (tab === "pto" || tab === "pld") { this.pf.side = tab === "pto" ? "to" : "ld"; } this.renderKb(); if (!this.undoFn) { this.toast(""); } this.render();
    }
    act(v) {
        const i = v.indexOf(":"), k = i < 0 ? v : v.slice(0, i), a = i < 0 ? "" : v.slice(i + 1), c = this.ch;
        const armed = this.armed, menu = this.menu; this.armed = ""; this.menu = "";
        if (k === "pen") { this.penAct(a); return; }
        if (k === "lock") { this.lock(true); return; }
        if (k === "unlock") { this.lock(false); return; }
        if (k === "menu") { this.menu = menu === a ? "" : a; this.render(); return; }
        if (k === "undo") { const u = this.undoFn; this.toast(""); if (u) { u(); this.render(); } return; }
        if (k === "type") { this.typeWish = !this.typing; this.save("TYPING", this.typeWish ? "ON" : "OFF"); if (this.typing) { this.typeOff(); } else { this.typeOn(); } return; }
        if (k === "sum") { this.sum = null; if (a === "log") { this.go("log"); return; } }
        if (k === "show") { this.shows[a] = !this.shows[a]; this.menu = "show"; this.drawn = null; }
        if (k === "fp") { this.planAct(a); }
        if (k === "note") { this.noteAct(a); }
        if (k === "tab" || k === "lock") { this.qr = false; }
        if (k === "real") { this.qr = a === "on"; }
        if (k === "tsel") { this.tankSel = Number(a); }
        if (k === "logtab") { this.logTab = a; }
        if (k === "ils") { this.tuneIls(); }
        if (k === "typing") { this.typeWish = !this.typeWish; this.save("TYPING", this.typeWish ? "ON" : "OFF"); }
        if (k === "auto") { this.autoOpen = !this.autoOpen; this.save("AUTOPAGE", this.autoOpen ? "ON" : "OFF"); }
        if (k === "text") { this.size = a; this.save("TEXT", a); this.fresh = true; this.rootClass(); }
        if (k === "cmp") { this.cmp = a === "1"; }
        if (k === "tab") { this.go(a); return; }
        if (k === "load") { this.loadPlan(); }
        else if (k === "id") { this.keyboard("SimBrief username or Pilot ID", this.sbId, 40, false, (t) => { this.sbId = t; this.save("SIMBRIEF", t); this.planMsg = ""; if (t) { this.toast("ID saved. Load your plan in Plan.", 4000); } }); }
        else if (k === "units") { this.units = a; this.save("UNITS", a); }
        else if (k === "smoke") { this.send([["L:DC6EFB_SMOKE_OFF", a === "off" ? 1 : 0]]); this.save("SMOKE", a === "off" ? "OFF" : "ON"); }
        else if (k === "scroll") { const n = this.el("xScroll"); if (n) { n.scrollTop += a === "down" ? 850 : -850; this.scrollPos[n.getAttribute("data-drag")] = n.scrollTop; this.paintInk(); } return; }
        else if (k === "apt") { this.openAirport(a); }
        else if (k === "other") { this.keyboard("Airport ICAO code", "", 4, false, (t) => { if (t) { this.openAirport(t); } }); }
        else if (k === "cat") { c.cat = a; this.scrollPos.list = 0; }
        else if (k === "chart") { this.openChart(c.list[Number(a)]); }
        else if (k === "page") { this.showPage(c.page + Number(a)); }
        else if (k === "zoom") { if (a === "fit") { this.fitChart(); } else { this.zoomChart(a === "in" ? 1.4 : 1 / 1.4); } return; }
        else if (k === "mzoom") { this.mapAct(a); return; }
        else if (k === "nav") { this.navAct(a); }
        else if (k === "pw") { this.powerAct(a); }
        else if (k === "ds") { this.descentAct(a); }
        else if (k === "slow") { this.slowAct(a); }
        else if (k === "speed") { this.speedAct(a); }
        else if (k === "cop") { this.copAct(Number(a)); return; }
        else if (k === "theme") { this.theme = a; this.save("THEME", a); this.themeCheck(); }
        else if (k === "logclear") { const o = this.logs; this.logs = []; DC6Store.set(this.logKey(), "[]"); this.toast("Flight log cleared.", 10000, () => { this.logs = o; DC6Store.set(this.logKey(), JSON.stringify(o)); }); }
        else if (k === "forget") { const o = [this.plan, this.fl, this.vr, this.navSrc, this.fp, this.notes, this.strokes, this.pf]; this.strokes = {}; this.nn = { id: "", back: [], done: {} }; this.plan = null; this.planMsg = ""; this.fl = {}; this.vr = null; this.navSrc = ""; this.mapFor = ""; this.flown = false; this.sum = null; this.pf = { side: this.pf.side, pick: false, to: { slush: false }, ld: { mode: "f50" } }; this.fp = { p: "1100" }; this.notes = {}; this.gk = null; this.toast("Flight and notes cleared.", 10000, () => { this.plan = o[0]; this.fl = o[1]; this.vr = o[2]; this.navSrc = o[3]; this.fp = o[4]; this.notes = o[5]; this.strokes = o[6]; this.pf = o[7]; this.mapFor = ""; }); }
        else if (k === "ofpz") { const z = this.ofpZ = a === "fit" ? 1 : Math.max(0.6, Math.min(3, (this.ofpZ || 1) * (a === "in" ? 1.2 : 1 / 1.2))), n = this.el("xScroll"), t = this.el("xOfp"); if (t) { const f = n.scrollTop / Math.max(1, n.scrollHeight), x = n.scrollLeft / Math.max(1, n.scrollWidth); this.ofpSize(t, z); n.scrollTop = f * n.scrollHeight; n.scrollLeft = x * n.scrollWidth; this.scrollPos.ofp = n.scrollTop; this.scrollPos.ofpX = n.scrollLeft; this.paintInk(); } return; }
        else if (k === "night") { c.night = !c.night; this.showPage(c.page); }
        else if (k === "key") { this.key(a); return; }
        else if (k === "ramp") { this.rampSwitch(a); }
        else if (k === "state") { if (armed === a) { this.aircraftState(Number(a)); } else { this.armed = a; } }
        else if (k === "light") { this.send([["L:CockpitLighting", Number(a)], ["L:SetCockpitLights", 1]]); }
        else if (k === "tank" || k === "cargo" || k === "pax" || k === "fuel") { this.loading(k, a); }
        else if (k === "afe") { this.engineer(Number(a)); }
        else if (k === "serveall") {
            /* One job at a time, so the aircraft handles each command. */
            for (let n = 52; n <= 66; n++) { setTimeout(() => this.send([n]), (n - 52) * 200); }
            this.toast("Servicing the engines, propellers, oil and fluids.", 3500);
        }
        else if (k === "loadplan") { this.loadAll(); }
        else if (k === "serve") { this.send([Number(a)]); this.toast("Done.", 1500); }
        else if (k === "opt") { const o = DC6_OPTS[Number(a)], to = this.on(o[1]) ? 0 : 1; this.send([["L:" + o[1], to], to ? o[2] : o[3]]); }
        else if (k === "bright") {
            if (a === "auto") { this.send([["L:AutoBright", this.on("AutoBright") ? 0 : 1]]); }
            else { this.send([["L:AutoBright", 0], ["L:TabletSensor", Math.max(0.05, Math.min(1, this.L("TabletSensor") + Number(a)))]]); }
        }
        else if (k === "radio") {
            if (a === "gns" && this.L("GPSandRadioOptions") !== 0) { this.send([["L:NAV1oldPos", this.L("dc6_472_obj") + 1], ["L:GPSDrivesNav1Check", 1], ["L:InitChannelSpacing", 0], 143]); }
            if (a === "bendix" && this.L("GPSandRadioOptions") !== 2) { this.send([["L:GPSDrivesNav1Check", 1], ["L:InitChannelSpacing", 0], 145]); }
        }
        else if (k === "phase") { this.ck.phase = Math.max(0, Math.min(DC6_CHECKS.length - 1, Number(a))); }
        else if (k === "tick") { const d = this.ck.done, id = this.ck.phase + "." + a; d[id] = d[id] > 0 ? -1 : 1; }
        else if (k === "untick") { if (a === "all") { if (armed === "untick") { this.ck = { phase: 0, done: {} }; } else { this.armed = "untick"; } } else { Object.keys(this.ck.done).forEach((x) => { if (x.split(".")[0] === String(this.ck.phase)) { delete this.ck.done[x]; } }); } }
        else if (k === "pf") { this.perfAct(a); }
        else if (k === "rate") { this.simRate(Number(a)); }
        else if (k === "full") { c.full = !c.full; this.html = ""; this.render(); this.fitChart(); return; }
        else if (k === "wx") { this.weatherAct(a); }
        else if (k === "nn") { this.nnAct(a); }
        else if (k === "net") { this.netAct(a); }
        else if (k === "more") { this.moreAct(a); }
        else if (k === "nl") { this.nlAct(a); }
        else if (k === "eco") { this.eco = !this.eco; this.save("ECO", this.eco ? "ON" : "OFF"); this.rootClass(); }
        else if (k === "healthclear") { if (armed === "healthclear") { const o = this.hist; this.hist = []; this.save(this.hKey(), ""); this.toast("History cleared.", 8000, () => { this.hist = o; this.save(this.hKey(), JSON.stringify(o)); }); } else { this.armed = "healthclear"; } }
        this.render();
    }
    save(key, val) { this.kept[key] = true; this.saveOk = DC6Store.set(key, val); this.unsaved = this.unsaved || {}; if (this.saveOk) { delete this.unsaved[key]; } else { this.unsaved[key] = val; } }
    /* A setting the sim didn't store is tried again, or the old one would come back next time. */
    saveAgain() { const u = this.unsaved || {}, k = Object.keys(u); if (!k.length || Date.now() - (this.savedAt || 0) < 5000) { return; } this.savedAt = Date.now(); k.forEach((x) => { if (DC6Store.set(x, u[x])) { delete u[x]; } }); }
    /* What was typed in the SkySlate app on the PC: taken once, so it can still be changed here. */
    fromPC() {
        const P = window.SKYSLATE_PILOT || {}, take = (key, v, f) => { if (v && DC6Store.get("PC_" + key) !== v) { f(); this.save(key, v); DC6Store.set("PC_" + key, v); this.next = 0; } };
        if (this.kb) { return; }
        if (!this.kept.SIMBRIEF) { take("SIMBRIEF", P.sb, () => { this.sbId = P.sb; }); }
        if (!this.kept.UNITS) { take("UNITS", P.wt === "kg" ? "kg" : P.wt === "lb" ? "lb" : "", () => { this.units = P.wt; }); }
    }
    /* The sim's storage can wake up a little after the tablet, so keep looking for half a minute. */
    restore() {
        if (this.restN > 2) { this.fromPC(); }
        const id = this.kept.SIMBRIEF ? "" : DC6Store.get("SIMBRIEF"), u = this.kept.UNITS ? "" : DC6Store.get("UNITS");
        if (u && u !== this.units) { this.units = u === "kg" ? "kg" : "lb"; this.next = 0; }
        const f = this.kept.SMOKE ? "" : DC6Store.get("SMOKE"); if (f && !this.smokePending && f !== this.smokeSet) { this.smokeSet = f; this.send([["L:DC6EFB_SMOKE_OFF", f === "OFF" ? 1 : 0]]); }
        if (id && id !== this.sbId && !this.kb) { this.sbId = id; this.next = 0; }
        const t = this.kept.THEME ? "" : DC6Store.get("THEME"); if (t && t !== this.theme) { this.theme = t; this.themeCheck(); }
        if (!this.kept.LOADSPEED) { this.speedRead(); }
        const x = (n) => this.kept[n] ? "" : DC6Store.get(n); if (x("ECO") && !this.eco && x("ECO") === "ON") { this.eco = true; this.rootClass(); } if (x("NET")) { this.net = x("NET") === "IVAO" ? "IVAO" : "VATSIM"; } if (x("TYPING")) { this.typeWish = x("TYPING") === "ON"; } if (x("AUTOPAGE")) { this.autoOpen = x("AUTOPAGE") === "ON"; } if (x("TEXT") && x("TEXT") !== this.size) { this.size = x("TEXT"); this.rootClass(); this.next = 0; }
        if (!this.logs.length) { this.logRead(); }
    }

    /* ----- ramp ----- */
    rampSwitch(a) {
        const still = this.sim("WHEEL RPM:0", "rpm") < 10 && this.ground(), open = (n) => this.sim("EXIT OPEN:" + n, "percent");
        const flip = (n) => ["L:" + n, this.on(n) ? 0 : 1], exit = (n) => ["K:TOGGLE_AIRCRAFT_EXIT_FAST", n];
        const gear = { tow: "dc6_455_obj", chocks: "dc6_456_obj", pitot: "dc6_457_obj", oil: "dc6_458_obj", stands: "dc6_459_obj" }[a];
        if (gear) { this.send([flip(gear)]); return; }
        if (a === "gpu") { this.send([this.on("dc6_892_obj") ? 158 : 157]); return; }
        if (!still) { this.toast("Doors and stairs only work when parked."); return; }
        if (a === "front") { if (open(3) > 0) { this.toast("Stow the front stairs first."); } else { this.send([flip("dc6_446_obj"), exit(2)]); } }
        if (a === "frontstairs") { if (open(1) > 99) { this.send([flip("dc6_447_obj"), exit(4)]); } else { this.toast("Open the front cabin door fully first."); } }
        if (a === "holds") { this.send([flip("dc6_448_obj"), exit(3)]); }
        if (a === "main") { this.send([flip("dc6_451_obj"), exit(1)]); }
        if (a === "mainstairs") { this.send([flip("dc6_452_obj")]); }
        if (a === "cargodoor") { this.send([flip("dc6_454_obj"), exit(7)]); }
        if (a === "cargoentry") { this.send([flip("dc6_453_obj"), exit(1)]); }
    }
    /* The three states repeat PMDG's own button scripts, step by step. */
    aircraftState(n) {
        const s = [["L:DC6AircraftState", n], n - 1], bendix = this.L("GPSandRadioOptions") === 2, vol = n === 1 ? 0 : 100;
        const L = (o) => Object.keys(o).forEach((k) => s.push(["L:" + k, o[k]]));
        if (n === 1) { if (this.L("CockpitLighting") !== 0) { L({ CockpitLighting: 0, SetCockpitLights: 1 }); } }
        if (n === 3) { L({ KillEngines: 0, StartEngines: 1 }); } else { L({ StartEngines: 0, LocalKillTimerStart: 1, KillEngines: 1 }); }
        L({ dc6_271_obj: n === 1 ? 0 : 1, dc6_550_obj: [0, 0, 1, 3][n], dc6_970_obj: [0, 0, 1, 3][n], dc6_163_obj: vol, dc6_168_obj: vol, dc6_138_obj: vol });
        if (n > 1) { L({ AirStairRailsShow: 0 }); }
        if (!(this.sim("BRAKE PARKING INDICATOR", "bool") > 0)) { s.push(["K:PARKING_BRAKES", 0]); }
        s.push(["K:COM1_VOLUME_SET", vol], ["K:COM2_VOLUME_SET", vol]);
        if (bendix) { s.push(["K:NAV1_VOLUME_SET", vol]); L({ dc6_472_obj: vol }); }
        s.push(["K:NAV2_VOLUME_SET", vol], ["K:ADF_VOLUME_SET", vol]);
        L({ dc6_466_obj: vol, dc6_038_obj: n === 1 ? 0 : 1, dc6_039_obj: n === 1 ? 0 : 1, dc6_040_obj: n === 1 ? 1 : 0, dc6_041_obj: n === 1 ? 0 : 1 });
        if (n === 1) { L({ LandLightsCaD: 1 }); }
        if (n === 3) { L({ LandLightsRfT: 1 }); }
        this.send(s);
        this.toast(["", "Setting cold and dark.", "Setting ready for start.", "Starting the engines."][n]);
        /* PMDG's Ramp page runs the start and shutdown timers. If it is asleep behind ours, show it so they finish. */
        setTimeout(() => {
            const busy = n === 3 ? "StartEngines" : "KillEngines", clock = n === 3 ? "StartEngTimer" : "KillEngTimer";
            if (this.on(busy) && !(this.L(clock) > 0)) { this.showing = busy; this.send([["L:DC6EFB_PMDG", 1], ["L:TabletMode", 0]]); }
        }, 4000);
    }

    /* The sim only offers "faster" and "slower", so step and check until it reads the rate asked for. */
    rate() { const v = this.sim("E:SIMULATION RATE", "number"); return v > 0 ? v : this.sim("SIMULATION RATE", "number"); }
    simRate(to) {
        const id = this.rateRun = (this.rateRun || 0) + 1; let n = 0;
        const step = () => {
            const now = this.rate();
            if (id !== this.rateRun || !(now > 0) || Math.abs(now - to) < 0.01) { this.next = 0; return; }
            if (++n > 8) { this.toast("The sim stayed at " + now + "x."); return; }
            this.send([[now < to ? "K:SIM_RATE_INCR" : "K:SIM_RATE_DECR", 0]]); setTimeout(step, 500);
        };
        if (!(this.rate() > 0)) { this.toast("The sim isn't reporting its time rate."); return; }
        step();
    }
    rateBtns() { const v = this.rate(); return [1, 2, 4].map((x) => this.btn(x + "x", "rate:" + x, Math.abs(v - x) < 0.01 ? "sel" : "")); }

    /* ----- which airports this flight uses ----- */
    here() {
        if (this.hereAt && Date.now() - this.hereAt < 20000) { return this.hereId; }
        const a = this.sim("PLANE LATITUDE", "degree latitude"), o = this.sim("PLANE LONGITUDE", "degree longitude"), x = isFinite(a) && isFinite(o) ? DC6Data.nearest(a, o, 5) : null;
        this.hereAt = Date.now(); this.hereId = x && this.ground() ? x.icao : ""; return this.hereId;
    }
    dep() { return this.fl.dep || (this.plan ? dc6Str(this.plan.origin.icao_code) : "") || this.here(); }
    arr() { return this.fl.arr || (this.plan ? dc6Str(this.plan.destination.icao_code) : "") || ""; }
    left() {
        const a = DC6Data.airport(this.arr()), la = this.sim("PLANE LATITUDE", "degree latitude"), lo = this.sim("PLANE LONGITUDE", "degree longitude"), R = Math.PI / 180;
        if (!a || !isFinite(la) || !isFinite(lo)) { return null; }
        const c = Math.sin(la * R) * Math.sin(a.lat * R) + Math.cos(la * R) * Math.cos(a.lat * R) * Math.cos((lo - a.lon) * R), nm = Math.acos(Math.max(-1, Math.min(1, c))) / R * 60, gs = this.sim("GROUND VELOCITY", "knots");
        return { nm: nm, sec: gs > 50 ? nm / gs * 3600 : NaN };
    }

    /* ----- fuel and load ----- */
    density() { const d = this.sim("FUEL WEIGHT PER GALLON", "pounds"); return d > 4 && d < 8 ? d : 6; }
    tankLb(i) { return this.sim("FUEL TANK " + DC6_TANKS[i][1] + " QUANTITY", "gallons") * this.density(); }
    tankCap(i) { return this.sim("FUEL TANK " + DC6_TANKS[i][1] + " CAPACITY", "gallons") * this.density(); }
    stations(from, to) { let s = 0; for (let i = from; i <= to; i++) { s += this.sim("PAYLOAD STATION WEIGHT:" + i, "pounds") || 0; } return s; }
    weights() {
        const n = Math.min(this.sim("PAYLOAD STATION COUNT") || 0, 30), freight = this.cargoPlane();
        return { empty: this.sim("EMPTY WEIGHT", "pounds"), people: this.corrected() ? this.stations(3, 9) : this.stations(1, 7), cargo: this.corrected() ? this.stations(11, 12) + (freight ? this.stations(10, 10) : 0) : this.stations(8, n), fuel: this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"),
            gross: this.sim("TOTAL WEIGHT", "pounds"), max: this.sim("MAX GROSS WEIGHT", "pounds"), freight: freight };
    }
    /* Remembers the newest request, so quick taps add up and only the last one is checked. */
    wish(key, v) { this.wishes = this.wishes || {}; this.wishes[key] = { v: v, at: Date.now() }; }
    wished(key, now) { const w = (this.wishes || {})[key]; return w && Date.now() - w.at < 3000 ? w.v : now; }
    /* PMDG keeps its own fuel record and rewrites the sim's tanks every frame, so fuel moves only through PMDG's
       own commands: plus or minus 500, 100 or 10 lb on a tank, and 1,000, 100 or 10 lb on the total. Each command
       reads the tank as it stands, so wait until the last one shows before sending the next. */
    totalLb() { return DC6_TANKS.reduce((x, t, i) => x + this.tankLb(i), 0); }
    setTanks(targets) {
        const f = this.fj && this.fj.tanks ? this.fj : { tanks: {} };
        targets.forEach((t) => { this.wish("T" + t[0], t[1]); f.tanks[t[0]] = t[1]; }); this.fuelStart(f);
    }
    setTotal(lb, now) { this.wish("total", lb); const v = this.spd.fuel; this.fuelStart(v !== "I" && !now ? { total: lb, slow: true, told: true } : { total: lb }); }
    fuelStart(job) { const run = !!this.fj; job.miss = 0; this.fj = job; if (!run) { this.fuelStep(); } }
    fuelNext() {
        const f = this.fj, pick = (d, sizes) => sizes.filter((x) => x <= Math.abs(d) + 5)[0] || 10;
        if (f.total !== undefined) {
            const all = DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0), now = this.totalLb(), d = f.total - now, z = f.slow ? [100, 10] : [1000, 100, 10];
            if (f.total <= 0) { return now > 1 ? [122, () => this.totalLb()] : null; }
            if (f.total >= all - 5 && !f.slow) { return d > 1 ? [121, () => this.totalLb()] : null; }
            if (Math.abs(d) <= 5) { return null; }
            /* Going a little past and back takes fewer steps than creeping up. */
            const big = Math.abs(d), one = f.slow ? pick(d, z) : big > 550 ? 1000 : big > 55 ? 100 : 10;
            return [{ 1000: 123, 100: 48, 10: 141 }[one] + (d < 0 ? 1 : 0), () => this.totalLb()];
        }
        for (const k of Object.keys(f.tanks)) {
            const i = Number(k), t = f.tanks[k], d = t - this.tankLb(i), edge = t <= 0 || t >= this.tankCap(i) - 0.5;
            if (Math.abs(d) <= (edge ? 1 : 5)) { delete f.tanks[k]; continue; }
            const z = edge ? (Math.abs(d) > 100 ? 500 : 100) : pick(d, [500, 100, 10]);
            return [{ 500: 91 + 4 * i, 100: 32 + 2 * i, 10: 125 + 2 * i }[z] + (d < 0 ? 1 : 0), () => this.tankLb(i), DC6_TANKS[i][0]];
        }
        return null;
    }
    fuelStep() {
        const f = this.fj, n = f && this.fuelNext();
        if (!n || !this.ground()) { this.fj = null; if (f && f.shown) { this.toast(""); } this.next = 0; return; }
        if (!f.told && Date.now() - (f.at = f.at || Date.now()) > 1200) { f.told = true; if (!this.undoFn) { f.shown = true; this.toast("Moving fuel.", 60000); } }
        const was = n[1](), t0 = Date.now(); this.send([n[0]]);
        const wait = () => {
            if (!this.fj) { return; }
            if (Math.abs(n[1]() - was) > 0.5) { this.fj.miss = 0; if (f.slow && this.fj === f) { this.next = 0; setTimeout(() => { if (this.fj && !this.slowHalt()) { this.fuelStep(); } }, this.spd.fuel === "R" ? 2900 : 900); } else { this.fuelStep(); } return; }
            if (Date.now() - t0 < 1000) { setTimeout(wait, 40); return; }
            if (++this.fj.miss < 4) { this.fuelStep(); return; }
            this.fj = null; this.wishes = {}; this.toast("PMDG didn't change the fuel" + (n[2] ? " in " + n[2] : "") + ". Try once more.", 12000);
        };
        setTimeout(wait, 40);
    }
    /* PMDG weighs each passenger at 185 lb across stations 1 to 7, which hold the main deck cargo on the DC-6A. Its count can
       say 68 with nobody aboard, because the weight only moves when something loads it. Once the tablet has taken over the
       places (see weight.part.js), the cabin is 3 to 9 and the holds are 11 and 12. */
    crew() { return this.corrected() ? this.stations(1, 2) + (this.cargoPlane() ? 0 : this.stations(10, 10)) : 0; }
    aboard(h) {
        const people = h[0] === "pax" || h[3] === "MainCargoLBS";
        if (this.corrected()) { return people ? this.stations(3, 9) : this.stations(11, 12); }
        return people ? this.stations(1, 7) : this.stations(8, 10);
    }
    wanted(h) { const v = this.L(h[3]) || 0; return h[0] === "pax" ? Math.round(v) * 185 : v; }
    unloaded(h) { return this.ground() && !this.gr && !(h[0] === "pax" && !this.wanted(h) && this.aboard(h) < 345) && Math.abs(this.aboard(h) - this.wanted(h)) > 20 && !(this.wishes && this.wishes[h[3]] && Date.now() - this.wishes[h[3]].at < 4000); }
    holds() {
        return this.cargoPlane() ? [["cargo", "0", "Lower holds", "LowerCargoLBS", 5230], ["cargo", "1", "Main deck", "MainCargoLBS", 23608]]
            : [["cargo", "0", "Baggage and cargo", "TotalBaggageLBS", 9310], ["pax", "", "Passengers", "NumberOfPax", 68]];
    }
    /* What the SimBrief plan wants aboard. Its cargo figure already includes the bags. */
    planLoad() {
        const j = this.plan; if (!j) { if (this.mode() !== "own") { return null; } const f = this.fuelNeed(this.planIn()); const o = this.fp, fr0 = this.cargoPlane(), c0 = isFinite(o.cargo) ? o.cargo : NaN; return f ? { pax: fr0 || !isFinite(o.pax) ? NaN : o.pax, cargo: c0, low: fr0 ? Math.min(c0, 5230) : c0, deck: fr0 ? Math.max(0, c0 - 5230) : NaN, fuel: Math.ceil(f.all / 10) * 10, own: true } : null; }
        const w = j.weights || {}, c = this.sbWt(w.cargo), f = this.sbWt((j.fuel || {}).plan_ramp), p = dc6Num(w.pax_count), fr = this.cargoPlane(), all = fr && !(c > 0) ? this.sbWt(w.payload) : c;
        return { pax: fr ? NaN : p, cargo: all, low: fr ? Math.min(all, 5230) : all, deck: fr ? Math.max(0, all - 5230) : NaN, fuel: f };
    }
    loadAll() {
        const p = this.planLoad(); if (!p) { return; }
        if (!this.ground()) { this.toast("Loading is locked in flight."); return; }
        const h = this.holds(), cut = [], undo = this.loadUndo();
        if (isFinite(p.low)) { this.putLoad(h[0], p.low); if (p.low > h[0][4] + 1) { cut.push(h[2] ? "" : h[0][2].toLowerCase() + " to " + this.wt(h[0][4])); } }
        if (this.cargoPlane()) { if (isFinite(p.deck)) { this.putLoad(h[1], p.deck); if (p.deck > h[1][4] + 1) { cut.push("main deck to " + this.wt(h[1][4])); } } }
        else if (isFinite(p.pax)) { this.putLoad(h[1], p.pax); if (p.pax > 68) { cut.push("passengers to 68"); } }
        if (isFinite(p.fuel)) { this.setTotal(Math.min(p.fuel, DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0))); }
        this.toast(cut.length ? "Loading your plan. More than the aircraft holds, so limited " + cut.join(" and ") + "." : p.own ? isFinite(p.pax) || isFinite(p.low) ? "Loading " + [isFinite(p.pax) ? "passengers" : "", isFinite(p.low) ? "cargo" : ""].filter((x) => x).join(", ") + " and fuel from your plan." : "Loading the planned fuel." : "Loading passengers, cargo and fuel from your SimBrief plan.", 12000, undo);
    }
    putLoad(h, x, now) {
        if (this.spd[h[0] === "pax" ? "pax" : "cargo"] !== "I" && !now) { const g = this.gr = this.gr || { items: [], at: 0 }; g.items = g.items.filter((q) => q[0][3] !== h[3]).concat([[h, h[0] === "pax" ? Math.round(Math.max(0, Math.min(h[4], x))) : Math.max(0, Math.min(h[4], x))]]); return; }
        const v = "L:" + h[3], code = h[0] === "pax" ? 30 : 31; x = Math.max(0, Math.min(h[4], h[0] === "pax" ? Math.round(x) : x));
        this.wish(h[3], x); this.send([[v, x]]); if (this.wcReady()) { this.wcLoad(h, x); } else { this.send([code]); }
        let n = 0; const check = () => {
            if (this.wished(h[3], x) !== x || Math.abs(this.aboard(h) - this.wanted(h)) <= 20) { this.next = 0; return; }
            /* The tablet's own writes are repeated by wcTick. PMDG's commands are repeated here. */
            if (++n > (this.corrected() ? 8 : 3)) { this.toast("The " + h[2].toLowerCase() + " didn't load. Try once more.", 12000); return; }
            this.wish(h[3], x); if (!this.corrected()) { this.send([code]); } setTimeout(check, 900);
        }; setTimeout(check, 900);
    }
    loading(k, a) {
        if (!this.ground()) { this.toast("Loading is locked in flight."); return; }
        const p = a.split(","), step = this.toLb(this.units === "kg" ? 50 : 100), clamp = (v, m) => Math.max(0, Math.min(m, v)), lim = (m) => " (0 to " + this.wt(m) + ")";
        if (k === "tank") {
            const i = Number(p[0]), cap = this.tankCap(i);
            if (p[1] === "set") { this.keyboard(DC6_TANKS[i][0] + lim(cap), "", 6, true, (t) => { if (t) { const u = this.loadUndo(); this.setTanks([[i, clamp(this.toLb(Number(t)), cap)]]); this.toast("Fuel changed.", 6000, u); } }); }
            else { this.setTanks([[i, clamp((this.fj && this.fj.tanks && this.fj.tanks[i] !== undefined ? this.fj.tanks[i] : this.wished("T" + i, this.tankLb(i))) + Number(p[1]) * step, cap)]]); }
        } else if (k === "fuel") {
            if (a === "max") { const w = this.weights(); if (w.gross - w.fuel >= w.max) { this.toast("The aircraft is already at its maximum without fuel."); return; } this.toast("Filling to the maximum weight.", 8000, this.loadUndo()); this.setTotal(Math.floor(Math.min(DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0), w.max - (w.gross - w.fuel)) / 10) * 10 - 5, true); return; }
            const caps = DC6_TANKS.map((t, i) => this.tankCap(i)), all = caps.reduce((x, y) => x + y, 0);
            const fill = (lb) => { this.setTotal(clamp(lb, all)); if (lb > all + 1) { this.toast("That's more than the tanks hold. Filled to " + this.wt(all) + "."); } };
            if (a === "plan") { const lb = this.sbWt((this.plan.fuel || {}).plan_ramp); if (isFinite(lb)) { fill(lb); } }
            else if (a === "-1" || a === "1") {
                this.setTotal(clamp((this.fj && this.fj.total !== undefined ? this.fj.total : this.wished("total", this.totalLb())) + Number(a) * this.toLb(this.units === "kg" ? 250 : 500), all), true);
            }
            else { this.keyboard("Total fuel" + lim(all), "", 6, true, (t) => { if (t) { const u = this.loadUndo(), lb = this.toLb(Number(t)); fill(lb); if (lb <= all + 1) { this.toast("Fuel changed.", 6000, u); } } }); }
        } else {
            const h = k === "pax" ? this.holds()[1] : this.holds()[Number(p[0])], what = p[p.length - 1];
            const put = (x, now) => { if (now && this.gr) { this.gr.items = this.gr.items.filter((q) => q[0][3] !== h[3]); } this.putLoad(h, x, now); };
            if (what === "set") { this.keyboard(k === "pax" ? "Passengers (0 to 68)" : h[2] + lim(h[4]), "", 6, true, (t) => { if (t) { const u = this.loadUndo(); put(k === "pax" ? Math.round(Number(t)) : this.toLb(Number(t))); this.toast("Load changed.", 6000, u); } }); }
            else if (what === "load") { put(this.L(h[3])); }
            else { put(this.wished(h[3], this.L(h[3])) + Number(what) * (k === "pax" ? 1 : step), true); }
        }
    }

    engineer(i) {
        const s = [], was = i >= 0 && this.on(DC6_AFE[i][1]);
        DC6_AFE.forEach((x, j) => { if (j !== i) { s.push(["L:" + x[1], 0]); } });
        if (i < 0) { s.push(["L:AFEMode", 0], 29); }
        else { s.push(["L:" + DC6_AFE[i][1], was ? 0 : 1], ["L:AFEMode", was ? 0 : i + 1], (was ? 7 : 8) + 2 * i); }
        this.send(s);
    }

    /* ----- keyboard, on screen so typing never reaches the aircraft ----- */
    /* sure(value), optional: what to show before the value is taken, as { v: big, s: explanation, n: what comes after }. Only Confirm takes it then */
    keyboard(title, val, max, num, done, long, sure) { this.typeOff(); this.kb = { title: title, val: val || "", max: max, num: num, done: done, long: !!long && !num, sure: sure }; this.renderKb(); if (this.typeWish) { this.typeOn(); } }
    key(k) {
        const kb = this.kb;
        if (!kb) { return; }
        if (kb.at) { if (k === "Change") { kb.at = null; this.renderKb(); return; } if (k !== "OK" && k !== "Cancel") { return; } }
        else if (k === "OK" && kb.sure && (kb.at = kb.sure(kb.val.trim()))) { this.renderKb(); return; }
        if (k === "Cancel" || k === "OK") {
            this.typeOff(); this.kb = null; this.renderKb();
            if (k === "OK") { kb.done(kb.val.trim()); this.render(); }
            return;
        }
        if (k === "Delete") { kb.val = kb.val.slice(0, -1); }
        else if (k === "Clear") { kb.val = ""; }
        else if (kb.val.length < kb.max) { kb.val += k === "Space" ? " " : k; }
        this.el("xKbv").textContent = kb.val + (kb.num === true && kb.val && kb.title.indexOf("Passengers") ? " " + this.units : "");
    }
    renderKb() {
        const h = this.el("xKb");
        h.textContent = "";
        if (!this.kb) { return; }
        const num = this.kb.num, box = dc6El("x-kb"), v = dc6El("x-kbv x-t" + (this.kb.long ? " long" : ""), this.kb.val), mk = dc6El("x-kbm", "", "type");
        v.id = "xKbv"; mk.id = "xKbM"; box.appendChild(mk);
        dc6Add(box, dc6El("x-kbt", this.kb.title), v);
        if (this.kb.at) {
            const a = this.kb.at, b = dc6El("x-kr"), d = this.box("position:absolute;left:136px;right:136px;top:470px;font-size:46px;line-height:66px", "", a.s); v.textContent = a.v; if (!this.typing) { mk.style.display = "none"; } b.style.top = "760px";
            [["Change", "Change", ""], ["Confirm", "OK", " go"]].forEach((x) => { const y = dc6El("x-key w" + x[2], x[0], "key:" + x[1]); y.style.width = "640px"; b.appendChild(y); });
            dc6Add(h, dc6Add(box, d, b)); if (a.n) { box.appendChild(this.box("position:absolute;left:0;right:0;top:960px;text-align:center;font-size:36px;opacity:.75", "", "Next: " + a.n)); } this.typeMark(); return;
        }
        (num ? ["123", "456", "789", this.kb.num === "sign" ? "-0." : "0"] : ["1234567890", "QWERTYUIOP", "ASDFGHJKL", this.kb.long ? "ZXCVBNM.,/-" : "ZXCVBNM_-."]).forEach((r, i) => {
            const row = dc6El("x-kr"); row.style.top = 440 + i * 190 + "px";
            r.split("").forEach((c) => row.appendChild(dc6El("x-key" + (num ? " num" : ""), c, "key:" + c)));
            box.appendChild(row);
        });
        const row = dc6El("x-kr"); row.style.top = "1236px";
        (this.kb.long ? ["Cancel", "Clear", "Space", "Delete", "OK"] : ["Cancel", "Clear", "Delete", "OK"]).forEach((c) => row.appendChild(dc6El("x-key w" + (this.kb.long ? " five" : "") + (c === "OK" ? " go" : ""), c, "key:" + c)));
        dc6Add(h, dc6Add(box, row)); this.typeMark();
    }

    /* ----- SimBrief ----- */
    loadPlan() {
        if (this.busy) { return; }
        if (!this.sbId) { this.go("options"); this.toast("Add your SimBrief ID here first."); return; }
        this.busy = true; this.planMsg = "Getting your flight from SimBrief..."; this.render();
        const id = this.sbId;
        const end = (msg, plan) => {
            this.busy = false;
            if (id !== this.sbId) { this.loadPlan(); return; }
            this.planMsg = msg;
            if (plan) { this.plan = plan; this.fl = {}; this.scrollPos = {}; this.navSrc = "sb"; this.flown = false; this.mapFor = ""; this.rowSel = -1; if (this.gpsClash()) { this.go("summary"); } }
            this.render();
        };
        try {
            const x = new XMLHttpRequest();
            x.open("GET", "https://www.simbrief.com/api/xml.fetcher.php?" + (/^\d+$/.test(id) ? "userid=" : "username=") + encodeURIComponent(id.toLowerCase()) + "&json=1", true);
            x.timeout = 25000;
            x.onload = () => {
                let j = null;
                try { j = JSON.parse(x.responseText); } catch (e) { /* handled below */ }
                if (j && j.origin && j.destination && j.general) {
                    /* Only a DC-6 plan is taken. The plan already loaded, if any, stays as it was. */
                    const ac = j.aircraft || {}, type = dc6Str(ac.icaocode || ac.icao_code).toUpperCase().replace(/[^A-Z0-9]/g, "");
                    if (/^(DC6|C118)/.test(type)) { end("", j); this.toast(""); }
                    else { end("Your latest SimBrief plan is for " + (type ? "the " + type : "an unknown aircraft") + ", so it wasn't loaded. Make a DC-6 plan on SimBrief, then load it again."); this.toast(this.planMsg, 12000); }
                    return;
                }
                const why = j && j.fetch ? dc6Str(j.fetch.status) : "";
                end("SimBrief didn't return a flight" + (why ? ": " + why.replace(/^Error:\s*/i, "") : " (code " + x.status + ")") + ".");
            };
            x.onerror = () => end("Couldn't reach SimBrief. Check your internet connection, then try again.");
            x.ontimeout = () => end("SimBrief took too long to answer. Try again.");
            x.send();
        } catch (e) { end("Couldn't contact SimBrief: " + e); }
    }
    sbWt(v) {
        const n = dc6Num(v), u = dc6Str(this.plan && this.plan.params && this.plan.params.units).toLowerCase();
        return u.indexOf("kg") === 0 ? n / KG_PER_LB : n;
    }
    hm(sec) { const m = Math.round(dc6Num(sec) / 60); return !isFinite(m) ? "--" : m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); }
    alt(ft) { const n = dc6Num(ft); return isFinite(n) ? dc6Thousands(n) + " ft" : "--"; }

    alternates() { return dc6Arr(this.plan && this.plan.alternate).filter((a) => dc6Str(a.icao_code)); }

    linked() { return !(this.bootAt && Date.now() - this.bootAt > 15000) || this.on("DC6EFB_LINK"); }

    /* ----- drawing ----- */
    render(live) { this.once(() => { this.draw(live); this.seen = this.memo; }); this.drewAt = Date.now(); }
    draw(live) {
        this.autoRoute(); const u = this.useful(this.tab); if (u !== this.tab) { this.go(u); return; }
        let pad = dc6El("x-pad");
        this[DC6_PAGES[this.tab]](pad);
        const body = this.el("xBody"), full = this.tab === "charts" && this.ch.full, old = body.firstChild;
        if (full) { pad.style.cssText = "left:0;right:0;top:0;bottom:0"; }
        if (this.size !== "NORMAL") { this.resize(pad, this.size === "LARGE" ? 4 : -5); }
        if (this.dark) { this.paintNight(pad); }
        if (live && pad.innerHTML === this.html) { this.header(full); return; }
        this.html = pad.innerHTML;
        this.header(full);
        /* The same live page only gets its changes. Anything else is put up fresh. */
        if (old && this.shown === this.tab && DC6_LIVE[this.tab] && !this.fresh) { this.morph(old, pad); pad = old; } else { body.textContent = ""; if (this.turn) { pad.className += this.turn > 0 ? " turn" : " back"; } body.appendChild(pad); } this.turn = 0;
        this.shown = this.tab; this.fresh = false;
        const s = this.el("xScroll"); if (s) { s.scrollTop = this.scrollPos[s.getAttribute("data-drag")] || 0; s.scrollLeft = this.scrollPos[s.getAttribute("data-drag") + "X"] || 0; }
        if (this.tab === "charts") { const l = this.el("xList"); if (l) { l.scrollTop = this.scrollPos.list || 0; } if (this.ch.surf && this.ch.w) { this.placeChart(); } }
        if (this.tab === "map") { this.paintMap(); }
        this.paintInk();
    }
    /* Text size: reading text goes up or down a step. The big figures stay. */
    rootClass() { this.el("xRoot").className = "x-root" + (this.dark ? " night" : "") + (this.size === "SMALL" ? " small" : "") + (this.eco ? " eco" : ""); }
    resize(n, d) { const l = n.querySelectorAll("[style*=font-size]"); for (let i = 0; i < l.length; i++) { const z = parseInt(l[i].style.fontSize, 10); if (z >= 28 && z <= (d > 0 ? 38 : 50) && !(d > 0 && l[i].getAttribute("data-fix"))) { l[i].style.fontSize = z + d + "px"; } } }
    box(css, cls, text, act) { const d = dc6El(cls || "", text, act); d.style.cssText = css; return d; }
    btn(text, act, cls) { return dc6El("x-btn" + (cls ? " " + cls : ""), text, act); }
    kv(k, v, act) { const r = dc6Add(dc6El("x-kv", null, act), dc6El("k", k), dc6El("v", v)); return r; }
    /* The row under the tabs: this group's sections on the left, the page's own buttons on the right. */
    head(p, btns) {
        const r = this.box("display:flex;align-items:center;height:96px;margin-bottom:18px"), l = this.box("display:flex;flex:1 1 auto;align-items:center"), subs = DC6_GROUPS[this.group()] ? this.subs(this.group()) : [];
        if (subs.length > 1) { subs.forEach((x) => l.appendChild(dc6El("x-sub" + (this.tab === x[0] ? " on" : ""), x[1], "tab:" + x[0]))); }
        r.appendChild(l); (btns || []).forEach((b) => { b.style.marginLeft = "14px"; r.appendChild(b); }); p.appendChild(r);
    }
    /* Percent of the wing's mean chord, worked out from where each load sits. The sim's own figure doesn't match this aircraft. */
    /* The aft hold is station 12 in the aircraft's own list. If the sim numbers its stations differently, their names give it away. */
    arms() {
        const l = this.cargoPlane() ? DC6_ARMS.A : DC6_ARMS.B, q = this.armC = this.armC || { off: 0, tries: 0 };
        if (q.tries < 20) { q.tries++; for (let i = 1; i <= 14; i++) { let n = ""; try { n = String(SimVar.GetSimVarValue("PAYLOAD STATION NAME:" + i, "string") || ""); } catch (e) { /* no names */ } if (/Cargo.*AFT/i.test(n)) { q.off = 12 - i; q.tries = 99; break; } } }
        return q.off > 0 ? l.slice(q.off) : l;
    }
    cg(list, dry) {
        const e = this.sim("EMPTY WEIGHT", "pounds"), k = this.arms(); if (!(e > 0)) { return NaN; } let m = e * DC6_ARMS.empty, w = e;
        k.forEach((x, i) => { const v = list ? list[i] || 0 : this.sim("PAYLOAD STATION WEIGHT:" + (i + 1), "pounds") || 0; m += v * x; w += v; }); DC6_ARMS.tanks.forEach((x, i) => { const v = dry ? 0 : this.tankLb(i) || 0; m += v * x; w += v; });
        return (m / w - DC6_ARMS.lead) / DC6_ARMS.chord * 100;
    }
    /* Fuel the tablet's own plan burns up to landing, taxi included. */
    ownTrip() { if (this.mode() !== "own") { return NaN; } const n = this.planIn(), f = n.nm > 0 ? this.fuelNeed(n) : null; return f ? f.trip + f.taxi : NaN; }
    /* The nose gear needs more weight behind it on the ground: 14% up to 90,200 lb, then rising evenly to 18% at 102,800 lb. In the air 12% will do.
       The rear limit is 34%, but standing on its wheels the aircraft falls on its tail from about 31%. */
    cgLimits(lb) { return [!this.ground() && !(this.sim("GEAR HANDLE POSITION", "bool") > 0) ? 12 : lb > 90200 ? Math.min(18, 14 + (lb - 90200) / 12600 * 4) : 14, this.ground() ? 31 : 34]; }
    /* -1 nose heavy, 1 tail heavy, 0 fine. Compared as shown, to a tenth. */
    balance(w) { const c = Math.round(this.cg() * 10) / 10, l = this.cgLimits(w.gross); return !isFinite(c) ? 0 : c > l[1] || this.tailDown() ? 1 : c < Math.round(l[0] * 10) / 10 ? -1 : 0; }
    /* Sitting on its tail: standing still with the nose well up, whatever the sums say. */
    tailDown() { return this.ground() && !(this.sim("GROUND VELOCITY", "knots") > 5) && this.sim("PLANE PITCH DEGREES", "degrees") < -5; }
    /* Baggage that would bring the balance to a given figure with everything else as it is. */
    bagsFor(pct) { if (this.corrected()) { return NaN; } const w = this.weights(), c = this.cg(), T = DC6_ARMS.lead + pct / 100 * DC6_ARMS.chord; if (!isFinite(c) || !(w.gross > 0)) { return NaN; } return w.cargo + (T - DC6_ARMS.lead - c / 100 * DC6_ARMS.chord) * w.gross / (DC6_ARMS.bags - T); }
    /* The way out of a bad balance, in baggage. */
    balanceFix(w, bal) {
        const step = (x, up) => { const k = this.units === "kg" ? 0.45359237 : 1; return dc6Thousands((up ? Math.ceil : Math.floor)(x * k / 50) * 50) + " " + this.units; };
        if (bal > 0 && (!this.ground() || this.corrected())) { return this.tailDown() ? "The tail is on the ground" : "Tail heavy"; }
        if (this.corrected()) { const more = this.ground() ? this.wcAddBags() : NaN; return more > 0 ? "Nose heavy, add " + step(more, true) : "Nose heavy"; }
        if (bal > 0) { const out = w.cargo - Math.max(0, this.bagsFor(29)); return this.tailDown() && !(out > 0) ? "The tail is on the ground" : "Tail tips over, take out " + step(out, true); }
        const l = this.cgLimits(w.gross)[0], add = this.bagsFor(l + 0.3) - w.cargo, room = Math.min(this.holds()[0][4] - w.cargo, DC6_MZFW - w.gross + w.fuel); return add > 0 && add <= room ? "Nose heavy, add " + step(add, true) : "Nose heavy";
    }
    unitBtns() { return ["lb", "kg"].map((u) => this.btn(u, "units:" + u, this.units === u ? "sel" : "")); }

    card(p, l, t, w, h, title, act) {
        const c = this.box("position:absolute;left:" + l + "px;top:" + t + "px;width:" + w + "px;height:" + h + "px;padding:16px 28px", "x-card", null, act);
        c.appendChild(this.box("font-size:34px;line-height:46px;font-weight:700;color:#3e4044", "", title)); p.appendChild(c); return c;
    }
    stamp(c, text, bad) { c.appendChild(this.box("position:absolute;left:28px;right:28px;bottom:26px;height:92px;line-height:92px;border-radius:20px;background:" + (bad ? "#b32f35" : "#2c5f43") + ";color:#ffffff;font-size:38px;font-weight:800;text-align:center;white-space:nowrap", "", text)); }
    big(c, v, size) { c.appendChild(this.box("font-size:" + (size || 72) + "px;line-height:" + Math.round((size || 72) * 1.16) + "px;white-space:nowrap", "x-t", v)); }
    alerts() {
        const g = this.ground(), w = this.weights(), out = [], ch = [1, 2, 3, 4], run = ch.some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300), add = (t, a) => out.push([t, a]);
        if (w.gross > w.max + 1) { add("Over maximum weight", "tab:load"); }
        if (this.balance(w) > 0) { add(!g ? "Tail heavy" : this.tailDown() ? "The tail is on the ground" : "Too much weight in the tail", "tab:load"); }
        ch.forEach((i) => { if (this.L("Engine" + i + "Health") >= 3) { add("Engine " + i + " needs repair", "tab:upkeep"); } });
        ch.forEach((i) => { if (run && (this.L("CylinderHeadTemp_Eng" + i) >= 3 || this.L("OilTemp_Eng" + i) >= 3)) { add("Engine " + i + " is too hot", "tab:engines"); } });
        ch.forEach((i) => { if (run && ["Overboost", "MixtureTooLean", "ExcessiveRPM", "OilPress"].some((n) => this.L(n + "_Eng" + i) >= 2)) { add("Engine " + i + " is under stress", "tab:engines"); } });
        if (run || !g) {
            if (!DC6_DOORS(this)[0]) { add("A door is open", "tab:ramp"); }
            if (g && this.on("WheelChocks")) { add("Wheel chocks in place", "tab:ramp"); }
            if (this.on("PitotCovers")) { add("Pitot covers on", "tab:ramp"); }
            if (g && this.on("TractorTowBar")) { add("Tow bar attached", "tab:ramp"); }
        }
        if (!g) {
            const co = this.copNow(); if (co && co.past && !this.copTuned(co)) { add("Change to " + co.b.id + " " + co.b.f, "tab:route"); }
            const d = this.descent(); if (!d.err && d.drop > 1500 && d.go > 10 && d.till < 5) { add(d.till < -3 ? "Past the descent point" : "Start down now", "tab:descent"); }
            const fp = this.fuelPlan(); if ([0, 1, 2, 3].some((i) => this.tankMins(fp, i) < 10)) { add("Tank running low, under 10 min", "tab:fuelf"); } else if (!fp.ok && this.sim("PLANE ALT ABOVE GROUND", "feet") > 3000) { add("Fuel selectors need changing", "tab:fuelf"); }
        }
        if (this.rate() > 1.01) { add("Time is running at " + this.rate() + "x", ""); }
        return out;
    }
    pIndex(p) {
        const w = this.weights(), g = this.ground(), dep = this.dep(), arr = this.arr(), l = this.left(), z = this.sim("E:ZULU TIME", "seconds"), two = (n) => ("0" + Math.floor(n)).slice(-2);
        const side = g ? "to" : "ld", nm = (i) => { const a = DC6Data.airport(i); return a ? a.name : ""; };
        /* flight */
        const top = this.box("position:absolute;left:0;right:0;top:0;height:150px;display:flex;align-items:center", "", null, "tab:summary"), a = this.box("flex:1 1 auto");
        dc6Add(a, this.box("font-size:84px;line-height:92px;font-weight:700;white-space:nowrap", "", dep || arr ? (dep || "----") + (arr ? " to " + arr : "") : "No flight set"),
            this.box(DC6_ST.line, "x-mut", arr && l && !g ? dc6Thousands(l.nm) + " nm to go" + (isFinite(l.sec) ? ", about " + this.hm(l.sec) : "") : this.flightLine() || nm(dep) || "No flight yet"));
        top.appendChild(a);
        const nx = this.nextStep(); if (nx) { const rb = this.btn(nx[0], nx[1], "dk"); rb.style.marginRight = "40px"; top.appendChild(rb); }
        if (isFinite(z)) { top.appendChild(this.box("font-size:84px;white-space:nowrap", "x-t", two(z / 3600) + ":" + two(z % 3600 / 60) + "Z")); }
        p.appendChild(top);
        /* weight */
        const c1 = this.card(p, 0, 166, 624, 436, "Weight", "tab:load"), over = w.gross - w.max, bar = dc6El(""); this.big(c1, this.wt(w.gross));
        bar.style.cssText = "background:#212326;width:" + Math.max(0, Math.min(100, 100 * w.gross / w.max || 0)).toFixed(1) + "%";
        dc6Add(c1, dc6Add(dc6El("x-bar"), bar), this.kv("Maximum", this.wt(w.max)), this.kv("Fuel", this.wt(w.fuel))); const bal = this.balance(w); this.stamp(c1, over > 1 ? "Over by " + this.wt(over) : bal ? (bal < 0 ? "Nose heavy" : this.ground() ? "Tail tips over" : "Tail heavy") : "Within limits", over > 1 || !!bal);
        /* speeds */
        const c2 = this.card(p, 656, 166, 624, 436, g ? "Takeoff" : "Landing", "pf:open," + side), q = this.perfInputs(side), miss = [q.lb, q.elev, q.oat, q.wind].some((x) => !isFinite(x[0]));
        if (miss) { c2.appendChild(this.box("font-size:38px;line-height:52px;margin-top:20px", "", g ? "Waiting for airport weather." : "Set an arrival airport to see landing speeds.")); }
        else {
            const o = this.perfResult(side, q), row = this.box("display:flex;margin-bottom:6px");
            o.speeds.slice(0, 3).forEach((x) => row.appendChild(dc6Add(this.box("flex:1 1 0"), this.box("font-size:32px;line-height:38px;font-weight:600", "", x[0]), this.box("font-size:72px;line-height:80px;white-space:nowrap", "x-t", String(x[1]))))); c2.appendChild(row);
            c2.appendChild(this.kv("Runway " + (q.rwy[0] || "--"), isFinite(q.len[0]) ? dc6Thousands(q.len[0]) + " ft" : "--")); c2.appendChild(this.kv("Needed", isFinite(o.need) ? dc6Thousands(o.need) + " ft" : "--")); this.stamp(c2, o.stamp, o.bad);
        }
        /* checklist */
        this.autoTick(); const ph = DC6_CHECKS[this.ck.phase], open = ph[1].map((x, i) => i).filter((i) => !(this.ck.done[this.ck.phase + "." + i] > 0)), more = this.ck.phase + 1 < DC6_CHECKS.length, c3 = this.card(p, 1312, 166, 624, 436, "Checklist", "tab:checks");
        c3.appendChild(this.box("font-size:50px;line-height:62px;font-weight:700;white-space:nowrap", "", ph[0])); c3.appendChild(this.box("font-size:34px;line-height:44px", "x-mut", (ph[1].length - open.length) + " of " + ph[1].length + " done"));
        if (open.length) { const n = ph[1][open[0]]; dc6Add(c3, this.box("font-size:38px;line-height:50px;margin-top:14px;white-space:nowrap;overflow:hidden", "", n[0]), this.box(DC6_ST.line, "x-t", n[1])); }
        else { c3.appendChild(this.box("font-size:38px;line-height:50px;margin-top:14px", "", "List complete.")); }
        const nb = this.btn(open.length ? "Tick and go on" : more ? "Next list" : "Finished", open.length ? "tick:" + open[0] : more ? "phase:" + (this.ck.phase + 1) : "none", "dk"); nb.style.cssText = "position:absolute;left:28px;right:28px;bottom:20px"; c3.appendChild(nb);
        /* weather */
        const c4 = this.card(p, 0, 634, 1280, 476, "Weather", "tab:weather");
        [["Departure", dep], ["Arrival", arr]].forEach((x, i) => {
            const e = DC6Data.weather(x[1]), k = e && e.raw ? dc6Sky(e.raw) : null, b = this.box("height:188px;border-top:2px solid #a9abaa;padding-top:10px");
            const h = this.box("display:flex;align-items:center;height:56px"); dc6Add(h, this.box("font-size:42px;font-weight:700;width:150px", "", x[1] || "----"), this.box("font-size:32px;flex:1 1 auto", "x-mut", x[0])); if (k && k.cat) { h.appendChild(this.cat(k.cat)); } b.appendChild(h);
            b.appendChild(this.box("font-size:36px;line-height:84px;white-space:nowrap;overflow:hidden", k ? "x-t" : "x-mut", k ? [k.wind, k.temp, k.qnh].filter((y) => y).join(" / ") : !x[1] ? "Not set" : e.busy ? "Loading" : e.msg)); c4.appendChild(b);
        });
        /* attention */
        const al = this.alerts(), c5 = this.card(p, 1312, 634, 624, 476, "Needs attention", null);
        if (!al.length) { c5.appendChild(this.box("font-size:42px;line-height:56px;margin-top:14px", "", "Nothing right now.")); }
        al.slice(0, 6).forEach((x, i) => c5.appendChild(this.box("height:62px;line-height:60px;font-size:36px;font-weight:600;color:#b32f35;border-top:2px solid #a9abaa;white-space:nowrap;overflow:hidden", "", i === 5 && al.length > 6 ? "And " + (al.length - 5) + " more" : x[0], x[1])));
        /* time */
        const t = this.box("position:absolute;left:0;right:0;bottom:0;height:150px;border-top:6px solid #212326;display:flex;align-items:center"); t.appendChild(this.box("flex:1 1 auto;font-size:42px;font-weight:600", "", "Time acceleration"));
        this.rateBtns().forEach((b) => { b.style.width = "190px"; b.style.marginLeft = "16px"; b.style.padding = "0"; t.appendChild(b); }); p.appendChild(t); this.summary(p);
    }
    cat(c) { const k = { VFR: "#2c5f43", MVFR: "#3b45b4", IFR: "#b32f35", LIFR: "#6d2470" }[c]; return this.box("height:48px;line-height:46px;padding:0 20px;border-radius:24px;font-size:32px;font-weight:700;color:#fff;background:" + k, "", c); }

    /* ----- weather ----- */
    weatherAct(a) {
        const p = a.split(","), icao = (t, f, sure) => this.keyboard(t, "", 4, false, (v) => { if (!v) { return; } if (/^[A-Z][A-Z0-9]{2,3}$/.test(v)) { f(v); DC6Data.weather(v, true); } else { this.toast("Enter an airport's ICAO code, such as RPLL."); } }, false, sure);
        const named = (next) => (v) => { if (!/^[A-Z][A-Z0-9]{2,3}$/.test(v)) { return null; } const x = DC6Data.airport(v); return { v: v, s: x ? x.name : "This airport is not in the tablet's list. Check the code.", n: next }; }, ask = !isFinite(this.fp.pax) && !isFinite(this.fp.cargo) && this.ground() && this.mode() !== "sb";
        const add = (v) => { this.extra = [v].concat(this.extra.filter((x) => x !== v)).slice(0, 6); this.wxShow = v; };
        if (p[0] === "dep") { icao("Departure airport, ICAO code", (v) => { this.fl.dep = v; this.fp = { p: this.fp.p, pax: this.fp.pax, cargo: this.fp.cargo }; }, named("")); }
        else if (p[0] === "arr") { icao("Arrival airport, ICAO code", (v) => { this.fl.dep = this.fl.dep || this.dep(); this.fl.arr = v; this.flown = false; this.fp = { p: this.fp.p, pax: this.fp.pax, cargo: this.fp.cargo }; setTimeout(() => this.askLoad(), 60); }, named(ask ? this.cargoPlane() ? "cargo" : "passengers" : "")); }
        else if (p[0] === "find") { icao("Search weather by ICAO code", add); }
        else if (p[0] === "show") { this.wxShow = p[1]; }
        else if (p[0] === "refresh") { [this.dep(), this.arr(), this.wxShow].forEach((i) => { if (i) { DC6Data.weather(i, true); } }); }
    }
    pWeather(p) {
        this.head(p, [this.btn("Refresh", "wx:refresh")]);
        const one = (t, h, title, i, btn, act) => {
            const c = this.box("position:absolute;left:0;right:0;top:" + t + "px;height:" + h + "px;padding:14px 28px", "x-card"), e = DC6Data.weather(i), a = DC6Data.airport(i), k = e && e.raw ? dc6Sky(e.raw) : null, hd = this.box("display:flex;align-items:center;height:92px");
            dc6Add(hd, this.box("font-size:34px;font-weight:700;color:#3e4044;width:210px", "", title), this.box("font-size:58px;font-weight:700;margin-right:26px", "", i || "Not set"), this.box("font-size:36px;flex:1 1 auto;white-space:nowrap;overflow:hidden", "x-mut", a ? a.name + ", " + dc6Thousands(a.elev) + " ft" : ""));
            if (k && k.cat) { const q = this.cat(k.cat); q.style.marginRight = "24px"; hd.appendChild(q); } if (btn) { const b = this.btn(btn, act); b.style.height = "80px"; b.style.lineHeight = "72px"; hd.appendChild(b); } c.appendChild(hd);
            if (k) {
                const g = this.box("display:flex;height:112px"); [["Wind", k.wind, 1.15], ["Visibility", k.vis, 1], ["Cloud, ft", k.cloud, 1.9], ["Temp", k.temp, 0.5], ["Pressure", k.qnh, 1.1]].forEach((x) => g.appendChild(dc6Add(this.box("flex:" + x[2] + " 1 0;overflow:hidden;padding-right:14px"), this.box("font-size:32px;line-height:36px", "x-mut", x[0]), this.box("font-size:35px;line-height:38px;font-weight:600", "", x[1] || "--")))); c.appendChild(g);
                c.appendChild(this.box("font-size:32px;line-height:36px;border-top:2px solid #a9abaa;padding-top:10px", "x-t", e.raw));
            } else { c.appendChild(this.box("font-size:38px;line-height:52px", "x-mut", !i ? "Set the flight in Plan." : e.busy ? "Loading" : e.msg)); }
            p.appendChild(c);
        };
        one(114, 316, "Departure", this.dep(), null, null); one(446, 316, "Arrival", this.arr(), null, null);
        const r = this.box("position:absolute;left:0;right:0;top:782px;display:flex;align-items:center"); r.appendChild(this.btn("Search any airport", "wx:find", "dk"));
        this.extra.forEach((i) => { const b = this.btn(i, "wx:show," + i, i === this.wxShow ? "sel" : ""); b.style.marginLeft = "14px"; r.appendChild(b); }); p.appendChild(r);
        if (this.wxShow) { one(892, 316, "Search", this.wxShow); } else { p.appendChild(this.box("position:absolute;left:0;top:900px;font-size:38px", "x-mut", "Look up any airport by its ICAO code. Your last six stay here.")); }
    }
    pRamp(p) {
        this.head(p);
        const c = this.box("position:absolute;top:114px;left:1326px;width:530px"), D = this.box("position:absolute;left:0;top:114px;width:1230px;height:1140px"), ex = (n) => this.sim("EXIT OPEN:" + n, "percent"); D.appendChild(this.drawPlane()); dc6Add(p, D, c);
        /* Each tag sits beside its place on the aircraft, with a line to it. x and s: inches from the centre line and from the nose. */
        const tag = (l, y, n, st, on, act, x, s) => {
            const wd = y === 312 ? 262 : 292, px = 615 + x * 0.858, py = 25 + s * 0.858, x0 = l ? wd : 1230 - wd, ym = y + 47, k = l ? 1 : -1, bend = Math.max(12, Math.min(Math.abs(px - x0) - 10, Math.abs(px - x0) - Math.abs(py - ym) * 0.8)), col = on ? "#3b45b4" : "#8d9092", ln = this.box("position:absolute;left:0;top:0;width:1230px;height:1140px;pointer-events:none");
            ln.innerHTML = '<svg width="1230" height="1140" viewBox="0 0 1230 1140"><path d="M' + x0 + " " + ym + " L" + (x0 + k * bend).toFixed(1) + " " + ym + " L" + px.toFixed(1) + " " + py.toFixed(1) + '" style="fill:none;stroke:' + col + ';stroke-width:4;stroke-linejoin:round"/><circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="10" style="fill:' + col + ';stroke:#f3f3f0;stroke-width:3"/></svg>';
            const t = this.box("position:absolute;top:" + y + "px;left:" + (l ? 0 : 1230 - wd) + "px;width:" + wd + "px;height:94px;padding:2px 18px;border-radius:18px;border:4px solid " + (on ? "#3b45b4;background:#3b45b4;color:#fff" : "#212326;background:#f3f3f0"), "", null, act); dc6Add(D, ln, dc6Add(t, this.box("font-size:34px;line-height:42px;font-weight:600;white-space:nowrap", "", n), this.box("font-size:32px;line-height:38px", "", st))); };
        const door = (l, y, n, k, act, x, s) => { const v = ex(k); tag(l, y, n, v > 0 && v < 99 ? "Moving" : v > 0 ? "Open" : "Closed", v > 0, act, x, s); }, gear = (l, y, n, k, act, x, s, yes, no) => { const v = this.on(k); tag(l, y, n, v ? yes : no, v, act, x, s); };
        gear(true, 0, "Pitot covers", "PitotCovers", "ramp:pitot", -18, 58, "On", "Off"); gear(true, 104, "Ground power", "dc6_892_obj", "ramp:gpu", 0, 180, "Connected", "Off"); gear(true, 312, "Stands", "MechStands", "ramp:stands", -357, 412, "Placed", "Off");
        gear(false, 0, "Tow bar", "TractorTowBar", "ramp:tow", 0, 10, "Attached", "Off"); door(false, 104, "Front door", 1, "ramp:front", 45, 162); door(false, 208, "Front stairs", 3, "ramp:frontstairs", 70, 192); gear(false, 312, "Oil pans", "EngOilPans", "ramp:oil", 316, 420, "Placed", "Off");
        gear(false, 600, "Wheel chocks", "WheelChocks", "ramp:chocks", 147, 572, "In place", "Off"); door(false, 704, "Cargo holds", 2, "ramp:holds", 60, 790);
        if (this.cargoPlane()) { door(true, 638, "Cargo entry", 0, "ramp:cargoentry", -60, 753); door(true, 742, "Cargo doors", 6, "ramp:cargodoor", -60, 834); }
        else { door(true, 638, "Main door", 0, "ramp:main", -51, 754); gear(true, 742, "Main stairs", "MainStairs", "ramp:mainstairs", -78, 792, "In place", "Off"); }
        c.appendChild(dc6El("x-sec", "Set the aircraft to"));
        [["Cold and dark", "1"], ["Ready for start", "2"], ["Ready for taxi", "3"]].forEach((x) => { const y = this.btn(this.armed === x[1] ? "Press again to confirm" : x[0], "state:" + x[1], this.armed === x[1] ? "rd" : ""); y.style.marginTop = "18px"; c.appendChild(y); });
    }
    pLoad(p) {
        const w = this.weights(), busy = this.slowBusy(), b = [];
        if (busy) { b.push(this.btn("Finish", "slow:finish"), this.btn("Stop", "slow:stop", "rd")); }
        else if (this.loadTime()) { const own = this.mode() === "own"; b.push(this.matched() ? this.box("font-size:36px;font-weight:600;color:#3b45b4;padding:0 14px", "", own ? "Fuel matches your plan" : "Matches SimBrief") : this.btn(own ? "Load planned fuel" : "Match SimBrief", "loadplan", "dk")); }
        this.head(p, b.concat(this.unitBtns()));
        const card = (name, val, frac, max, act) => {
            const c = dc6El("x-card"), st = dc6El("x-row"), bar = dc6El(""), v = this.box("font-size:47px;line-height:58px;white-space:nowrap", "x-t", val, act + "set");
            bar.style.width = Math.max(0, Math.min(100, frac * 100 || 0)).toFixed(1) + "%";
            const n = this.box("font-size:34px;font-weight:600;line-height:42px;white-space:nowrap", "", name, act + "set"), m = this.box(DC6_ST.small, "x-mut", "of " + max);
            const less = dc6El("x-step", "-", act + "-1"), more = dc6El("x-step", "+", act + "1"); more.style.cssText = "background:#212326;color:#f3f3f0;margin-left:12px";
            return dc6Add(c, n, v, dc6Add(dc6El("x-bar"), bar), m, dc6Add(st, less, more));
        };
        const pl = this.loadTime() ? this.planLoad() : null, all = DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0), tf = this.box("position:absolute;left:0;top:114px;width:1225px;height:150px;display:flex;align-items:center;padding:0 26px;background:#212326;color:#f3f3f0;border-radius:8px");
        const num = this.box("flex:1 1 auto", "", null, "fuel:set"), sb = (t, a) => { const x = dc6El("x-step", t, a); x.style.cssText = "flex:none;width:130px;height:96px;line-height:88px;margin-left:14px;background:#f3f3f0;color:#212326"; return x; };
        dc6Add(num, this.box("font-size:34px;line-height:42px;font-weight:600", "", "Total fuel, of " + this.wt(all) + (pl && isFinite(pl.fuel) ? ". Plan " + this.wt(pl.fuel) : "")), this.box("font-size:72px;line-height:82px;white-space:nowrap", "x-t", this.wt(w.fuel)));
        const ed = this.btn("Edit", "fuel:set"); ed.style.height = "96px"; ed.style.lineHeight = "88px"; dc6Add(tf, num, ed, sb("-", "fuel:-1"), sb("+", "fuel:1")); p.appendChild(tf);
        const diff = pl && this.ground() ? this.planDiff(pl) : [], off = (k) => diff.indexOf(k) >= 0;
        const wing = this.box("position:absolute;left:0;top:282px;width:1225px;height:400px"); wing.appendChild(this.drawWing()); p.appendChild(wing);
        /* Tanks sit where they are in the wing, left to right. Tap one to change it. */
        [[0, 34], [4, 174], [1, 314], [5, 444], [6, 664], [2, 794], [7, 934], [3, 1074]].forEach((q) => {
            const i = q[0], lb = this.tankLb(i), cap = this.tankCap(i), f = Math.max(0, Math.min(1, lb / cap || 0)), on = this.tankSel === i, d = this.box("position:absolute;top:140px;left:" + q[1] + "px;width:117px;height:250px", "", null, "tsel:" + i), g = this.box("position:absolute;left:0;right:0;top:0;height:132px;border-radius:10px;overflow:hidden;background:#e7e7e3;border:" + (on ? "8px solid #3b45b4" : "4px solid #212326"));
            g.appendChild(this.box("position:absolute;left:0;right:0;bottom:0;background:#3b45b4;height:" + (f * 100).toFixed(1) + "%")); d.appendChild(g);
            dc6Add(d, this.box("position:absolute;left:-10px;right:-10px;top:168px;font-size:32px;line-height:36px;text-align:center;font-weight:" + (on ? 700 : 500) + (on ? ";color:#3b45b4" : ""), "", (i < 4 ? "Main " : "Alt ") + (i % 4 + 1)), this.box("position:absolute;left:-14px;right:-14px;top:206px;font-size:32px;line-height:38px;text-align:center;white-space:nowrap", "x-t", dc6Thousands(this.units === "kg" ? lb * KG_PER_LB : lb))); wing.appendChild(d);
        });
        const ti = this.tankSel, tb = this.box("position:absolute;left:0;top:700px;width:1225px;height:124px;display:flex;align-items:center;padding:0 26px", "x-card"), stp = (t, a) => { const x = dc6El("x-step", t, a); x.style.cssText = "flex:none;width:130px;margin-left:14px" + (t === "+" ? ";background:#212326;color:#f3f3f0" : ""); return x; }, te = this.btn("Edit", "tank:" + ti + ",set");
        te.style.height = "86px"; te.style.lineHeight = "78px"; dc6Add(tb, dc6Add(this.box("flex:1 1 auto", "", null, "tank:" + ti + ",set"), this.box(DC6_ST.item, "", DC6_TANKS[ti][0]), this.box("font-size:36px;line-height:44px", "x-t", this.wt(this.tankLb(ti)) + " of " + this.wt(this.tankCap(ti)))), te, stp("-", "tank:" + ti + ",-1"), stp("+", "tank:" + ti + ",1")); p.appendChild(tb);
        const grid = this.box("position:absolute;left:0;top:842px;width:1240px;display:flex");
        this.holds().forEach((h) => {
            const v = this.L(h[3]), pax = h[0] === "pax", tip = this.ground() ? Math.max(0, Math.floor(this.bagsFor(30) / 100) * 100) : NaN, sb = pl ? (pax ? pl.pax : h[3] === "MainCargoLBS" ? pl.deck : pl.low) : undefined, act = pax ? "pax:" : "cargo:" + h[1] + ",", bad = off(pax ? "pax" : h[3]), c = card(h[2], pax ? dc6Thousands(v || 0) : this.wt(v), v / h[4], (pax ? "68 seats" : this.wt(h[4]) + (tip < h[4] && h[1] === "0" ? ", tail tips over " + this.wt(tip) : "")), act); c.style.cssText = "width:605px;margin:0 15px 0 0" + (bad ? ";border-color:#b32f35" : "");
            if (sb !== undefined && isFinite(sb)) { c.children[3].textContent = (bad ? "Plan says " : "Matches the plan, ") + (pax ? sb : this.wt(sb)); if (bad) { c.children[3].style.color = "#b32f35"; c.children[3].style.fontWeight = "600"; } }
            if (this.unloaded(h)) { const st = c.lastChild, b = dc6El("x-step", "Not aboard yet, tap to load", act + "load"); b.style.cssText = "background:#b32f35;color:#fff;font-size:36px"; st.textContent = ""; st.appendChild(b); }
            grid.appendChild(c);
        });
        const s = this.box("position:absolute;left:1262px;right:0;top:114px;bottom:0;padding:22px 34px", "x-card"), over = w.gross - w.max;
        const zf = w.gross - w.fuel, trip = this.plan ? this.sbWt((this.plan.fuel || {}).enroute_burn) + (this.sbWt((this.plan.fuel || {}).taxi) || 0) : this.ownTrip(), ldg = this.ground() ? w.gross - trip : this.landLb() || w.gross;
        dc6Add(s, this.box("font-size:36px;font-weight:600;line-height:44px", "", "Current weight"), this.box("font-size:80px;line-height:92px;white-space:nowrap", "x-t", this.wt(w.gross)));
        const bar = dc6El(""); bar.style.cssText = "background:" + (over > 1 ? "#b32f35" : "#212326") + ";width:" + Math.max(0, Math.min(100, 100 * w.gross / w.max || 0)).toFixed(1) + "%";
        dc6Add(s, dc6Add(dc6El("x-bar"), bar), this.box("font-size:36px;line-height:50px", "", "Maximum " + this.wt(w.max)));
        const row = (n, a, m, hd) => { const bad = !hd && a > m + 1, d = this.box("display:flex;height:" + (hd ? 48 : 64) + "px;line-height:" + (hd ? 46 : 62) + "px;border-bottom:" + (hd ? 5 : 2) + "px solid " + (hd ? "#212326" : "#a9abaa") + (hd ? ";font-size:32px;font-weight:700;color:#3e4044" : ";font-size:35px")), f = (x) => hd ? x : isFinite(x) ? this.wt(x) : "--";
            d.setAttribute("data-fix", "1");
            s.appendChild(dc6Add(d, this.box("flex:1 1 auto", "", n), this.box("width:225px;text-align:right" + (bad ? ";color:#b32f35;font-weight:700" : ""), hd ? "" : "x-t", f(a)), this.box(DC6_ST.num, hd ? "" : "x-t", f(m)))); };
        s.appendChild(this.box("height:14px")); row("Limits", "Current", "Maximum", true); row("Zero fuel", zf, DC6_MZFW); row("Takeoff", w.gross, w.max); row("Landing", ldg, DC6_MLW);
        const cg = this.cg(), bl = this.cgLimits(w.gross), cbad = this.balance(w), cr = this.box("display:flex;height:64px;line-height:62px;border-bottom:2px solid #a9abaa;font-size:35px");
        s.appendChild(dc6Add(cr, this.box("flex:1 1 auto", "", "Balance"), this.box("width:150px;text-align:right" + (cbad ? ";color:#b32f35;font-weight:700" : ""), "x-t", isFinite(cg) ? cg.toFixed(1) + "%" : "--"), this.box(DC6_ST.num + ";white-space:nowrap", "x-t", bl[0].toFixed(bl[0] % 1 ? 1 : 0) + " to " + bl[1] + (bl[0] % 1 ? "" : "%"))));
        s.appendChild(this.box("height:14px")); row("Load", "Weight", "", true);
        [[this.corrected() ? "Empty and crew" : "Empty", w.empty + this.crew()], [w.freight ? "Main deck" : "Passengers", w.people], [w.freight ? "Lower holds" : "Baggage", w.cargo], ["Fuel", w.fuel]].forEach((x) => { const d = this.kv(x[0], this.wt(x[1])); d.style.fontSize = "36px"; d.style.lineHeight = "50px"; d.style.padding = "2px 0"; s.appendChild(d); });
        if (this.corrected() && w.cargo > 1) { const n = (x) => dc6Thousands(this.units === "kg" ? x * KG_PER_LB : x), d = this.kv("Front / rear hold", n(this.stations(11, 11)) + " / " + n(this.stations(12, 12))); d.style.fontSize = "36px"; d.style.lineHeight = "50px"; d.style.padding = "2px 0"; s.appendChild(d); }
        const fm = this.btn("Fuel to maximum weight", "fuel:max"); fm.style.cssText = "position:absolute;left:34px;right:34px;bottom:128px;text-align:center;padding:0"; s.appendChild(fm);
        const bads = [cbad > 0 ? this.balanceFix(w, cbad) : "", over > 1 ? "Over by " + this.wt(over) : "", zf > DC6_MZFW + 1 ? "Zero fuel over by " + this.wt(zf - DC6_MZFW) : "", cbad < 0 ? this.balanceFix(w, cbad) : "", ldg > DC6_MLW + 1 ? "Landing over by " + this.wt(ldg - DC6_MLW) : ""].filter((x) => x), c = bads.length ? "#b32f35" : "#3b45b4";
        s.appendChild(this.box("position:absolute;left:34px;right:34px;bottom:22px;height:92px;line-height:82px;border:6px solid " + c + ";color:" + c + ";font-size:38px;font-weight:700;text-align:center;white-space:nowrap", "", bads[0] || "Within limits, " + this.wt(-over) + " left"));
        p.appendChild(grid); p.appendChild(s);
        p.appendChild(this.box("position:absolute;left:0;bottom:0;font-size:32px;line-height:40px", "x-mut", busy ? this.slowText() : "Hold + or - to keep changing. Tap any weight to type it."));
    }
    pEngineer(p) {
        const cur = DC6_AFE.filter((x) => this.on(x[1]))[0];
        this.head(p, [this.btn("Stop engineer", "afe:-1", cur ? "rd" : "")]);
        const m = this.box("font-size:42px;line-height:56px;height:84px", "", cur ? "Working on: " + cur[0].toLowerCase() + "." : "Standing by. Choose a phase and the flight engineer runs it.");
        const g = this.box(DC6_ST.wrap); dc6Add(p, m, g);
        DC6_AFE.forEach((x, i) => { const on = this.on(x[1]), b = this.btn(x[0], "afe:" + i, on ? "sel" : ""); b.style.cssText = "width:600px;height:200px;line-height:190px;font-size:52px;margin:0 " + (i % 3 === 2 ? 0 : 28) + "px 28px 0" + (on ? "" : ";background:#f3f3f0"); g.appendChild(b); });
    }
    grid4(p, rows) {
        rows.forEach((r) => {
            const d = this.box("display:flex;align-items:center;height:" + (r.h || 94) + "px;border-bottom:2px solid #a9abaa"), n = this.box("width:420px;font-size:38px;font-weight:600", "", r.n); d.appendChild(n);
            r.c.forEach((c) => { const x = typeof c === "string" ? this.box("text-align:center;font-size:" + (r.t || 40) + "px", r.b ? "" : "x-t", c) : c; x.style.flex = "1 1 0"; if (r.b) { x.style.fontWeight = "700"; } d.appendChild(x); }); p.appendChild(d);
        });
    }
    lamp(table, v) { const l = table[Math.round(v)] || ["--", "#e7e7e3", "#212326"], d = dc6El("x-lamp", l[0]); d.style.cssText = "margin:0 8px;height:72px;line-height:66px;background:" + l[1] + ";color:" + l[2]; return d; }
    pUpkeep(p) {
        this.head(p, [this.box("font-size:38px", "x-mut", "Airframe " + (this.L("AirframeHrs") || 0).toFixed(1) + " hours")]);
        const four = (f) => [1, 2, 3, 4].map(f), b = (t, a) => { const x = this.btn(t, a); x.style.margin = "0 8px"; x.style.padding = "0"; return x; }, d1 = (v) => isFinite(v) ? v.toFixed(1) : "--";
        this.grid4(p, [{ n: "", b: 1, h: 60, c: four((i) => "Engine " + i) }, { n: "Condition", c: four((i) => this.lamp(DC6_LEVEL, this.L("Engine" + i + "Health"))) }, { n: "Engine hours", h: 74, c: four((i) => d1(this.L("Engine" + i + "Hours"))) }, { n: "", h: 116, c: four((i) => b("Repair engine", "serve:" + (51 + i))) },
            { n: "Propeller hours", h: 74, c: four((i) => d1(this.L("Propeller" + i + "Hours"))) }, { n: "", h: 116, c: four((i) => b("Service propeller", "serve:" + (55 + i))) }, { n: "Oil quantity", h: 74, c: four((i) => d1(this.L("Eng" + i + "OilQty"))) }, { n: "", h: 116, c: four((i) => b("Top up oil", "serve:" + (59 + i))) }]);
        const r = this.box("display:flex;margin-top:30px"); p.appendChild(r);
        [["Water and alcohol", [1, 2, 3, 4].reduce((s, i) => s + (this.L("Adi" + i + "WaterQty") || 0), 0), 64], ["Auxiliary oil", this.L("AuxOilQty"), 65], ["Anti-ice fluid", this.L("AntiIceQty"), 66]].forEach((x, i) => {
            const c = this.box("flex:1 1 0;padding:18px 24px" + (i ? ";margin-left:24px" : ""), "x-card"), y = this.btn("Top up", "serve:" + x[2]); y.style.marginTop = "14px";
            r.appendChild(dc6Add(c, this.kv(x[0], d1(x[1])), y));
        });
        const all = this.btn("Service all", "serveall", "dk"); all.style.cssText = "margin-top:30px;height:116px;line-height:108px;font-size:46px;text-align:center"; p.appendChild(all);
    }
    pEngines(p) {
        this.head(p);
        const four = (f) => [1, 2, 3, 4].map(f), q = (n, u, dp) => four((i) => { const v = this.sim(n + ":" + i, u); return isFinite(v) ? v.toFixed(dp) : "--"; }), st = (n, t) => four((i) => this.lamp(t, this.L(n + "_Eng" + i)));
        const s = (t) => { const x = dc6El("x-sec", t); x.style.marginTop = "18px"; return x; };
        this.grid4(p, [{ n: "", b: 1, h: 56, c: four((i) => "Engine " + i) }]);
        this.grid4(p, [{ n: "RPM", h: 74, c: q("GENERAL ENG RPM", "rpm", 0) }, { n: "Manifold, inHg", h: 74, c: q("RECIP ENG MANIFOLD PRESSURE", "inHg", 1) }, { n: "Cylinder head, C", h: 74, c: q("RECIP ENG CYLINDER HEAD TEMPERATURE", "celsius", 0) }, { n: "Oil, C", h: 74, c: q("GENERAL ENG OIL TEMPERATURE", "celsius", 0) }]);
        p.appendChild(s("Temperatures"));
        this.grid4(p, [["Cylinder heads", "CylinderHeadTemp"], ["Carburetor", "CarbTemp"], ["Oil", "OilTemp"]].map((x) => ({ n: x[0], h: 88, c: st(x[1], DC6_TEMP) })));
        p.appendChild(s("Stress"));
        this.grid4(p, [["Overboost", "Overboost"], ["Too lean", "MixtureTooLean"], ["Overspeed", "ExcessiveRPM"], ["Oil pressure", "OilPress"]].map((x) => ({ n: x[0], h: 88, c: st(x[1], DC6_STRESS) })));
    }
    /* the code that connects a real tablet or phone */
    pReal(p) {
        const s = this.link.state(), w = SKYFAR[s], u = this.link.urls()[0], q = (s === "ready" || s === "on") && u ? skyQR(u) : null; this.head(p, [this.btn("Back to Settings", "real:off")]);
        const t = this.box("position:absolute;top:150px;" + (q ? "left:860px;right:60px" : "left:0;right:0")); if (q) { const c = this.box("position:absolute;left:0;top:140px;border:4px solid #212326;border-radius:18px;overflow:hidden;background:#fff"); c.innerHTML = q.svg(760); p.appendChild(c); }
        dc6Add(p, dc6Add(t, this.box("font-size:62px;line-height:72px;font-weight:800;margin-bottom:26px", "", w[0]), this.box("font-size:40px;line-height:58px", "", w[1])));
    }
    pOptions(p) {
        if (this.qr) { this.pReal(p); return; }
        this.head(p);
        const col = (l) => { const c = this.box("position:absolute;top:114px;width:892px;left:" + l + "px"); p.appendChild(c); return c; }, a = col(0), b = col(964);
        const row = (c, n, bs, h, wd) => { const r = dc6Add(dc6El("x-sw"), dc6El("n", n)); r.style.height = (h || 106) + "px"; bs.forEach((x) => { x.style.marginLeft = "12px"; if (bs.length > 1) { x.style.width = (bs.length === 2 ? 210 : bs.length === 4 ? 134 : wd || 158) + "px"; x.style.padding = "0"; } r.appendChild(x); }); c.appendChild(r); };
        a.appendChild(dc6El("x-sec", "Realism"));
        DC6_OPTS.forEach((o, i) => { const on = this.on(o[1]); a.appendChild(dc6Add(dc6El("x-sw", null, "opt:" + i), dc6El("n", o[0]), dc6El("x-pill" + (on ? " on" : ""), on ? "On" : "Off"))); });
        const off = this.on("DC6EFB_SMOKE_OFF"), g = this.L("GPSandRadioOptions"), sel = (x) => x ? "sel" : "";
        const fx = dc6El("x-sec", "Aircraft"); fx.style.marginTop = "34px"; a.appendChild(fx);
        a.appendChild(dc6Add(dc6El("x-sw", null, "smoke:" + (off ? "on" : "off")), dc6El("n", "Startup smoke"), dc6El("x-pill" + (off ? "" : " on"), off ? "Off" : "On")));
        b.appendChild(dc6El("x-sec", "Tablet"));
        row(b, "Weight units", this.unitBtns());
        row(b, "SimBrief: " + (this.sbId || "not set"), [this.btn(this.sbId ? "Change" : "Enter ID", "id")]);
        row(b, "Screen", [["Day", "DAY"], ["Night", "NIGHT"], ["Auto", "AUTO"]].map((x) => this.btn(x[0], "theme:" + x[1], sel(this.theme === x[1]))));
        row(b, "Text size", [["Small", "SMALL"], ["Normal", "NORMAL"], ["Large", "LARGE"]].map((x) => this.btn(x[0], "text:" + x[1], sel(this.size === x[1]))));
        row(b, "Brightness " + Math.round((this.L("TabletSensor") || 0) * 100) + "%", [this.btn("-", "bright:-0.1"), this.btn("+", "bright:0.1"), this.btn("Auto", "bright:auto", sel(this.on("AutoBright")))]);
        row(a, "Radios", [this.btn("GNS 430", "radio:gns", sel(g === 0)), this.btn("Bendix", "radio:bendix", sel(g === 2))]);
        const sw = (n, on, act, d) => b.appendChild(dc6Add(dc6El("x-sw", null, act), dc6Add(dc6El("n"), this.box("line-height:46px", "", n), this.box(DC6_ST.sub, "x-mut", d)), dc6El("x-pill" + (on ? " on" : ""), on ? "On" : "Off")));
        row(b, "Cockpit lights", ["Off", "White", "Red", "Flood"].map((n, i) => { const y = this.btn(n, "light:" + i, sel(this.L("CockpitLighting") === i)); return y; }));
        sw("Battery saver", this.eco, "eco", "Slower updates, for busy airports"); row(b, "Loading speed", [["Instant", "I"], ["Fast", "F"], ["Realistic", "R"]].map((x) => this.btn(x[0], "speed:all," + x[1], sel(this.speedAll() === x[1]))), 0, 178); sw("Open pages automatically", this.autoOpen, "auto", "Takeoff at taxi, Descent when it's time"); sw("Type on your keyboard", this.typeWish, "typing", "Starts whenever a box opens. Ctrl stops it.");
        row(a, "Your real tablet", [this.btn("Show the code", "real:on")]);
        const bad = [this.linked() ? "" : "The cockpit file isn't ours. Another package may be replacing it.", this.saveOk ? "" : "The sim didn't save your settings, so you may need to enter them again next flight."].filter((x) => x).join(" ");
        if (bad) { b.appendChild(this.box("font-size:32px;line-height:42px;margin-top:26px;color:#b32f35", "", bad)); }
    }

    /* ----- checklists ----- */
    /* Ticks what the aircraft can show for itself on the list in hand. A tick or untick by hand always wins. 2 means ticked by the aircraft. */
    autoTick() {
        const c = this.ck; DC6_CHECKS[c.phase][1].forEach((x, i) => { if (!x[2]) { return; } const id = c.phase + "." + i, v = c.done[id]; if (v === 1 || v === -1) { return; } const l = x[2](this); if (l && l[0]) { c.done[id] = 2; } else { delete c.done[id]; } });
    }
    pChecks(p) {
        this.autoTick(); const c = this.ck, ph = DC6_CHECKS[c.phase], done = (n) => DC6_CHECKS[n][1].filter((x, i) => c.done[n + "." + i] > 0).length;
        this.head(p, [this.btn("Clear list", "untick:one"), this.btn(this.armed === "untick" ? "Press again" : "Clear all", "untick:all", this.armed === "untick" ? "rd" : "")]);
        const left = this.box("position:absolute;left:0;top:114px;width:520px"), right = this.box("position:absolute;left:572px;right:0;top:114px;bottom:0"); dc6Add(p, left, right);
        DC6_CHECKS.forEach((x, n) => {
            const d = done(n), full = d === x[1].length, r = this.box("display:flex;height:96px;line-height:94px;padding:0 18px;border-bottom:2px solid #a9abaa;font-size:38px" + (n === c.phase ? ";background:#212326;color:#f3f3f0;font-weight:600" : ""), "", null, "phase:" + n), t = this.box("flex:1 1 auto", "", x[0]);
            left.appendChild(dc6Add(r, t, this.box("font-size:32px" + (full && n !== c.phase ? ";color:#3b45b4;font-weight:700" : ""), "x-t", full ? "Done" : d + "/" + x[1].length)));
        });
        ph[1].forEach((x, i) => {
            const on = c.done[c.phase + "." + i] > 0, live = x[2] ? x[2](this) : null, r = this.box("display:flex;align-items:center;height:90px;border-bottom:2px solid #a9abaa;font-size:38px" + (on ? ";color:#66696c" : ""), "", null, "tick:" + i);
            const b = this.box("width:58px;height:58px;border:4px solid #212326;border-radius:8px;margin-right:26px;flex:0 0 auto;background:" + (on ? "#3b45b4" : "#f3f3f0"));
            if (on) { b.innerHTML = '<svg viewBox="0 0 24 24" width="50" height="50" style="fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round"><path d="M5 13 L10 18 L19 6"/></svg>'; }
            dc6Add(r, b, this.box("flex:1 1 auto;white-space:nowrap", "", x[0]));
            if (live) { r.appendChild(this.box("margin-right:26px;padding:0 16px;height:52px;line-height:48px;font-size:32px;font-weight:600;border:3px solid;border-radius:26px;white-space:nowrap;color:" + (live[0] ? "#3b45b4" : "#b32f35"), "", "Now " + live[1])); }
            right.appendChild(dc6Add(r, this.box("font-size:37px;white-space:nowrap", "x-t", x[1])));
        });
        const n = done(c.phase), f = this.box("position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center"), next = c.phase + 1 < DC6_CHECKS.length;
        f.appendChild(this.box("flex:1 1 auto;font-size:38px", n === ph[1].length ? "" : "x-mut", n === ph[1].length ? ph[0] + " complete." : n + " of " + ph[1].length + " done"));
        if (c.phase) { f.appendChild(this.btn("Previous", "phase:" + (c.phase - 1))); }
        if (next) { const b = this.btn("Next: " + DC6_CHECKS[c.phase + 1][0].toLowerCase(), "phase:" + (c.phase + 1), n === ph[1].length ? "dk" : ""); b.style.marginLeft = "14px"; f.appendChild(b); }
        right.appendChild(f);
    }

    /* What you will weigh at the landing, in pounds: now, less the fuel still to burn. Level in the cruise that is what the engines really use,
       for the way that is left. In the climb and descent it is the plan's fuel, corrected by what the cruise has shown. NaN when it isn't known. */
    landLb() {
        const n = Date.now(), c = this.lwC; if (c && n - c.at < 5000) { return c.v; }
        const w = this.weights(), l = this.left(), done = (v) => { this.lwC = { at: n, v: v }; return v; }; if (this.ground()) { this.lwK = 0; } if (this.ground() || !l || !isFinite(w.gross)) { return done(NaN); }
        const r = this.routePts().pts, me = this.me(), i = me && r.length > 1 ? this.legNow(r) : 0; let nm = l.nm; if (i) { let s = this.gc(me, r[i]); for (let k = i + 1; k < r.length; k++) { s += this.gc(r[k - 1], r[k]); } if (s < l.nm * 1.6) { nm = Math.max(nm, s); } }
        const j = this.plan, d = j ? dc6Num((j.general || {}).route_distance) : NaN, own = j ? NaN : this.ownTrip(), base = j && d > 0 ? this.sbWt((j.fuel || {}).enroute_burn) * Math.min(1, nm / d) : own;
        const gs = this.sim("GROUND VELOCITY", "knots"), fl = this.flow(), vs = this.sim("VERTICAL SPEED", "feet per minute"), live = Math.abs(vs) < 300 && gs > 120 && fl > 800 && this.sim("PLANE ALT ABOVE GROUND", "feet") > 3000 ? fl * nm / gs : NaN;
        if (isFinite(live) && base > 50) { const k = Math.max(0.6, Math.min(1.6, live / base)); this.lwK = this.lwK ? this.lwK + (k - this.lwK) * 0.15 : k; }
        const burn = isFinite(base) ? base * (this.lwK || 1) : live; return done(isFinite(burn) ? Math.round((w.gross - Math.min(w.fuel, Math.max(0, burn))) / 50) * 50 : NaN);
    }
    /* ----- takeoff and landing ----- */
    perfInputs(side) {
        const o = this.pf[side], j = this.plan, to = side === "to", icao = o.apt || (to ? this.dep() : this.arr()), pa_ = j ? (to ? j.origin : j.destination) : null, mine = pa_ && dc6Str(pa_.icao_code) === icao ? pa_ : null, air = DC6Data.airport(icao), rw = DC6Data.runways(icao), w = this.weights(), g = this.ground();
        if (o.at !== icao) { o.at = icao; ["rwy", "len", "elev", "oat", "wind", "slope"].forEach((k) => delete o[k]); }
        const e = DC6Data.weather(icao), raw = e && e.raw ? e.raw : mine ? dc6Str(mine.metar) : "", m = dc6Metar(raw), parked = to && g && icao === this.here(), live = parked && !raw, src = live ? "aircraft now" : "METAR";
        const pick = (k, v, from) => o[k] !== undefined ? [o[k], "typed"] : isFinite(v) ? [v, from] : [NaN, ""], q = { icao: icao, name: air ? air.name : "", list: rw ? rw.list : [], src: rw ? rw.src : "" };
        const mag = this.sim("MAGVAR", "degrees") || 0, dir = live ? this.sim("AMBIENT WIND DIRECTION", "degrees") : m.dir, kt = live ? this.sim("AMBIENT WIND VELOCITY", "knots") : m.kt;
        /* A variable wind counts as no headwind. */
        const along = (h) => !isFinite(kt) ? NaN : kt < 0.5 || !isFinite(dir) ? 0 : kt * Math.cos((dir - h) * Math.PI / 180), norm = (x) => { const t = String(x || "").toUpperCase().match(/^(\d{1,2})([LRC]?)$/); return t ? ("0" + t[1]).slice(-2) + t[2] : ""; }, find = (x) => q.list.filter((r) => r.id === norm(x))[0];
        q.along = along; q.vrb = kt >= 0.5 && !isFinite(dir);
        /* Crosswind, from the right when positive. Gusts count in full. */
        const across = (h, v) => !isFinite(v) || !isFinite(dir) ? NaN : v * Math.sin((dir - h) * Math.PI / 180); q.across = (h) => { const a = across(h, kt), b = across(h, m.gst); return !live && Math.abs(b) > Math.abs(a) ? b : kt < 0.5 ? 0 : a; };
        const max = q.list.reduce((a, r) => Math.max(a, r.len), 0), best = q.list.filter((r) => r.len >= max * 0.7).sort((a, b) => Math.round(along(b.hdg) || 0) - Math.round(along(a.hdg) || 0) || b.len - a.len)[0], sb = mine ? norm(dc6Str(mine.plan_rwy)) : "";
        q.rwy = o.rwy ? [o.rwy, "chosen"] : sb ? [sb, "SimBrief"] : best ? [best.id, "best for wind"] : ["", ""];
        const hit = q.hit = find(q.rwy[0]), hdg = hit ? hit.hdg : parseInt(q.rwy[0], 10) * 10 + mag;
        q.len = pick("len", hit ? hit.len - (to ? 0 : hit.disp) : NaN, q.src === "sim" ? "sim" : "airport list");
        const trip = j ? this.sbWt((j.fuel || {}).enroute_burn) + (this.sbWt((j.fuel || {}).taxi) || 0) : this.ownTrip();
        q.lb = o.lb !== undefined ? [o.lb, "typed"] : o.plan && j ? [this.sbWt((j.weights || {})[to ? "est_tow" : "est_ldw"]), "SimBrief"] : !to && g && isFinite(trip) ? [w.gross - trip, "now less trip fuel"] : !to && !g && isFinite(this.landLb()) ? [this.landLb(), "forecast"] : [w.gross, "aircraft now"];
        q.elev = pick("elev", mine ? dc6Num(mine.elevation) : air ? air.elev : parked ? this.sim("GROUND ALTITUDE", "feet") : NaN, mine ? "SimBrief" : air ? "airport list" : "aircraft now");
        q.oat = pick("oat", live ? this.sim("AMBIENT TEMPERATURE", "celsius") : m.oat, src); q.wind = pick("wind", q.rwy[0] ? along(hdg) : NaN, src); q.cross = q.rwy[0] ? q.across(hdg) : NaN;
        q.slope = o.slope !== undefined ? [o.slope, "typed"] : [0, "assumed"];
        const hpa = live ? this.sim("SEA LEVEL PRESSURE", "millibars") : m.hpa, pa = q.elev[0] + (isFinite(hpa) && hpa > 900 ? (1013.25 - hpa) * 27.3 : 0);
        q.da = pa + 118.8 * (q.oat[0] - (15 - 1.98 * pa / 1000));
        return q;
    }
    /* Dry power as long as the weight allows it at this density altitude and the runway is long enough for it. Otherwise wet. */
    toPower(q) {
        q = q || this.perfInputs("to"); const o = this.pf.to, lb = q.lb[0]; if (!isFinite(lb)) { return { m: o.mode || "wet", auto: "wet", why: "" }; }
        const d = dc6Distance("dry", lb, isFinite(q.da) ? q.da : 0, isFinite(q.wind[0]) ? q.wind[0] : 0), top = d.err ? NaN : Math.min(DC6_DRY, d.top, d.cap), auto = d.err || lb > top + 1 || isFinite(q.len[0]) && d.ft > q.len[0] ? "wet" : "dry";
        return { m: o.mode || auto, auto: auto, why: o.mode ? "your choice" : d.err ? "" : lb > top + 1 ? "over " + this.wt(top) : auto === "wet" ? "runway too short for dry" : "up to " + this.wt(top) };
    }
    water() { return [1, 2, 3, 4].map((i) => this.L("Adi" + i + "WaterQty") || 0); }
    /* Speeds, runway and verdict, shared by Home and the Takeoff & landing page. */
    perfResult(side, q) {
        const to = side === "to", o = this.pf[side], pw = to ? this.toPower(q) : null, mode = to ? pw.m : o.mode, has = (x) => isFinite(x[0]), mtow = this.weights().max || DC6_MTOW, notes = [], s = { lb: q.lb[0], elev: q.elev[0], da: q.da, wind: q.wind[0], slope: q.slope[0], mode: mode, slush: o.slush }, r = to ? dc6Takeoff(s) : dc6Landing(s), d = r.r;
        const drySlow = to && d.over && mode === "dry", ldOver = !to && s.lb > DC6_MLW, out = { speeds: to ? [["V1", drySlow && !o.slush ? "--" : r.v1], ["VR", r.vr], ["V2", r.v2]] : [["Over the threshold", r.vat + " kt"]], vf: r.vf, dist: r.dist, need: d.err || drySlow || ldOver ? NaN : r.need, notes: notes, stamp: "", bad: false };
        const say = (t, bad) => { out.stamp = t; out.bad = bad; return out; };
        const cw = Math.abs(q.cross), cross = cw > 26.5;
        if (drySlow) { notes.push("Dry power isn't available above " + this.wt(d.top) + ". Use wet power or reduce weight."); }
        if (to && mode === "wet" && this.ground() && Math.min.apply(null, this.water()) < 1) { notes.push("Wet power needs full water tanks. Fill them in Ramp, Upkeep."); }
        if (cross) { notes.push("The crosswind is above the 26 kt this aircraft was tested to."); } else if (cw >= 20) { notes.push("Strong crosswind."); }
        if (to && s.lb > mtow + 1) { say("Over takeoff weight by " + this.wt(s.lb - mtow), true); }
        else if (drySlow) { say("Too heavy for dry power", true); }
        else if (ldOver) { say("Over landing weight by " + this.wt(s.lb - DC6_MLW), true); }
        else if (d.err) { notes.push(d.err); say("No figure available", true); }
        else if (d.heavy) { say("Too heavy for this altitude", true); notes.push(to ? "The most it can lift here is " + this.wt(d.cap) + "." : "The limit here is " + this.wt(d.cap) + "." + (mode === "f50" && !dc6Distance("f40", s.lb, s.da, s.wind).heavy ? " Flaps 40 allow this weight." : "")); }
        else if (!has(q.len)) { say("Choose a runway", false); }
        else if (q.len[0] < r.need) { say("Runway too short", true); }
        else if (cross) { say("Too much crosswind", true); }
        else { say("Runway is long enough", false); }
        if (d.over && !drySlow && !ldOver) { notes.push("Runway length is an estimate at this weight."); }
        if (to && o.slush) { notes.push("The runway length doesn't allow for slush or water."); }
        if (to && s.slope) { notes.push("The runway length assumes a level runway."); }
        return out;
    }
    tuneIls() { const q = this.perfInputs("ld"), k = q.hit && q.hit.ils; if (k) { this.tune(1, { id: k.id || "the ILS", f: k.f }, k.crs); } }
    perfAct(a) {
        const p = a.split(","), o = this.pf[this.pf.side], ask = (t, k, max, f, keys) => this.keyboard(t, "", max, keys, (v) => { if (v === "") { delete o[k]; } else { const x = f(v); if (x === null) { this.toast("That value doesn't look right."); } else { o[k] = x; } } });
        const n = (lo, hi, f) => (v) => { const x = Number(v); return isFinite(x) && x >= lo && x <= hi ? (f ? f(x) : x) : null; };
        if (p[0] === "open") { this.go(p[1] === "to" ? "pto" : "pld"); }
        else if (p[0] === "pick") { this.pf.pick = !this.pf.pick; }
        else if (p[0] === "use") { o.rwy = p[1]; delete o.len; delete o.wind; this.pf.pick = false; }
        else if (p[0] === "apt") { this.keyboard("Airport for this page only. Leave empty for your flight.", "", 4, false, (v) => { if (!v) { delete o.apt; } else if (DC6Data.airport(v)) { o.apt = v; } else { this.toast("That airport isn't in the list."); } }); }
        else if (p[0] === "mode") { o.mode = p[1]; if (this.pf.side === "to") { const m = o.mode; delete o.mode; if (this.toPower().auto !== m) { o.mode = m; } } }
        else if (p[0] === "slush") { o.slush = p[1] === "1"; }
        else if (p[0] === "now") { delete o.lb; o.plan = false; }
        else if (p[0] === "sb") { delete o.lb; o.plan = true; }
        else if (p[0] === "reset") { this.pf[this.pf.side] = this.pf.side === "to" ? { slush: false, at: o.at } : { mode: o.mode, at: o.at }; }
        else if (p[0] === "lb") { ask("Weight in " + this.units, "lb", 6, n(1, 200000, (x) => this.toLb(x)), "num"); }
        else if (p[0] === "rwy") { ask("Runway, for example 06 or 24L", "rwy", 3, (v) => /^(0?[1-9]|[12]\d|3[0-6])[LRC]?$/i.test(v) ? (delete o.len, delete o.wind, v.toUpperCase().replace(/^(\d)(?!\d)/, "0$1")) : null, false); this.pf.pick = false; }
        else if (p[0] === "len") { ask("Runway length in feet", "len", 5, n(500, 20000), "num"); }
        else if (p[0] === "elev") { ask("Airport elevation in feet", "elev", 5, n(-1500, 15000), "sign"); }
        else if (p[0] === "oat") { ask("Temperature in C", "oat", 3, n(-60, 60), "sign"); }
        else if (p[0] === "wind") { ask("Wind along the runway in knots. Minus for a tailwind.", "wind", 3, n(-50, 60), "sign"); }
        else if (p[0] === "slope") { ask("Runway slope in percent. Minus for downhill.", "slope", 4, n(-3, 3), "sign"); }
    }
    pPerf(p) {
        const to = this.pf.side === "to", o = this.pf[this.pf.side], q = this.perfInputs(this.pf.side), ft = (v) => dc6Thousands(v) + " ft";
        this.head(p);
        const top = this.box("position:absolute;left:0;right:0;top:114px;display:flex"), add = (b, w, last) => { b.style.cssText = "width:" + w + "px;padding:0;margin-right:" + (last ? 70 : 14) + "px"; top.appendChild(b); }, name = (t) => top.appendChild(this.box("height:92px;line-height:90px;margin-right:24px;font-size:38px;font-weight:700;color:#3e4044;white-space:nowrap", "", t));
        const pw = to ? this.toPower(q) : null;
        if (to) { name("Engine power"); add(this.btn("Wet", "pf:mode,wet", pw.m === "wet" ? "sel" : ""), 210); add(this.btn("Dry", "pf:mode,dry", pw.m === "dry" ? "sel" : ""), 210, true); name("Runway"); add(this.btn("Dry", "pf:slush,0", o.slush ? "" : "sel"), 210); add(this.btn("Slush or water", "pf:slush,1", o.slush ? "sel" : ""), 340); }
        else { name("Flaps"); add(this.btn("Full", "pf:mode,f50", o.mode === "f50" ? "sel" : ""), 210); add(this.btn("40 degrees", "pf:mode,f40", o.mode === "f40" ? "sel" : ""), 280); }
        const L = this.box("position:absolute;left:0;top:236px;width:824px"), R = this.box("position:absolute;left:872px;right:0;top:236px;bottom:0;padding:22px 36px", "x-card"); dc6Add(p, top, L, R);
        L.appendChild(dc6El("x-sec", "Conditions, tap to change"));
        const row = (n, v, src, act) => { const r = this.box("display:flex;align-items:center;height:90px;border-bottom:2px solid #a9abaa", "", null, "pf:" + act); dc6Add(r, this.box("width:290px;font-size:38px", "", n), this.box("flex:1 1 auto;font-size:40px;white-space:nowrap;overflow:hidden" + (v ? "" : ";color:#b32f35"), "x-t", v || "Enter"), this.box(DC6_ST.side, "x-mut", src)); L.appendChild(r); };
        const has = (x) => isFinite(x[0]);
        row("Airport", q.icao, o.apt ? "this page only" : q.name.slice(0, 24), "apt"); row("Runway", q.rwy[0], q.rwy[1], q.list.length ? "pick" : "rwy"); row("Runway length", has(q.len) ? ft(q.len[0]) : "", q.len[1], "len"); row("Weight", has(q.lb) ? this.wt(q.lb[0]) : "", q.lb[1], "lb"); row("Elevation", has(q.elev) ? ft(q.elev[0]) : "", q.elev[1], "elev");
        row("Temperature", has(q.oat) ? Math.round(q.oat[0]) + " C" : "", q.oat[1], "oat"); row("Wind", has(q.wind) ? (Math.round(q.wind[0]) === 0 ? "None along it" : Math.abs(Math.round(q.wind[0])) + " kt " + (q.wind[0] > 0 ? "headwind" : "tailwind")) : "", q.wind[1], "wind");
        if (to) { row("Slope", q.slope[0] ? q.slope[0] + "%" : "Level", q.slope[1], "slope"); }
        const b = this.box("display:flex;margin-top:20px"), y = (t, a, s) => { const z = this.btn(t, a, s); z.style.marginRight = "12px"; b.appendChild(z); };
        y("Automatic", "pf:reset"); if (this.plan) { y(to ? "SimBrief takeoff weight" : "SimBrief landing weight", "pf:sb", o.lb === undefined && o.plan ? "sel" : ""); } L.appendChild(b);
        if (this.pf.pick) {
            R.appendChild(this.box("font-size:46px;font-weight:700;line-height:60px;margin-bottom:10px", "", q.icao + " runways"));
            const f = this.box(DC6_ST.wrap); R.appendChild(f);
            q.list.slice(0, 16).forEach((x) => { const v = Math.round(q.along(x.hdg)), c = this.box("width:457px;height:96px;margin:0 14px 12px 0;padding:0 22px;display:flex;align-items:center;border:4px solid #212326;border-radius:8px" + (x.id === q.rwy[0] ? ";background:#212326;color:#f3f3f0" : ";background:#e7e7e3"), "", null, "pf:use," + x.id);
                f.appendChild(dc6Add(c, this.box("font-size:48px;font-weight:700;width:130px", "", x.id), dc6Add(this.box("flex:1 1 auto"), this.box(DC6_ST.sub, "x-t", ft(x.len - (to ? 0 : x.disp))), this.box("font-size:32px;line-height:34px", "", isFinite(v) ? (v === 0 ? "No headwind" : Math.abs(v) + " kt " + (v > 0 ? "head" : "tail")) + (isFinite(q.across(x.hdg)) ? ", " + Math.abs(Math.round(q.across(x.hdg))) + " kt cross" : "") : "")))); });
            const t = this.btn("Type another", "pf:rwy"), cl = this.btn("Close", "pf:pick", "dk"); t.style.cssText = "position:absolute;left:36px;bottom:28px"; cl.style.cssText = "position:absolute;right:36px;bottom:28px"; dc6Add(R, t, cl); return;
        }
        const miss = [["airport", [q.icao ? 1 : NaN]], ["weight", q.lb], ["elevation", q.elev], ["temperature", q.oat], ["wind", q.wind]].filter((x) => !has(x[1])).map((x) => x[0]);
        if (miss.length) { const e = DC6Data.wx[q.icao]; R.appendChild(this.box("font-size:44px;line-height:62px;margin-top:20px", "", !q.icao ? "Set the " + (to ? "departure" : "arrival") + " airport to fill everything in." : e && e.busy ? "Getting the weather." : "Enter the " + miss.join(", ").replace(/, ([^,]*)$/, " and $1") + " to see the figures.")); return; }
        const r = this.perfResult(this.pf.side, q), sp = this.box("display:flex;border-bottom:6px solid #212326;padding-bottom:6px");
        (to ? r.speeds.concat([["Flaps up", r.vf]]) : r.speeds).forEach((x) => sp.appendChild(dc6Add(this.box("flex:1 1 0"), this.box("font-size:38px;font-weight:600", "", x[0]), this.box("font-size:122px;line-height:106px;white-space:nowrap", "x-hand", String(x[1]))))); R.appendChild(sp);
        if (to) { R.appendChild(this.kv("Engine power", (pw.m === "wet" ? "Wet" : "Dry") + (pw.why ? ", " + pw.why : ""))); }
        if (isFinite(r.need)) {
            if (!to) { R.appendChild(this.kv("Distance from 50 ft", ft(r.dist))); }
            R.appendChild(this.kv("Runway needed", ft(r.need))); R.appendChild(this.kv("Runway available", has(q.len) ? ft(q.len[0]) : "Not known"));
            if (has(q.len)) { R.appendChild(this.kv(q.len[0] >= r.need ? "Spare" : "Short by", ft(Math.abs(q.len[0] - r.need)))); }
        }
        const x = Math.round(q.cross), cx = this.kv("Crosswind", isFinite(x) ? (x === 0 ? "None" : Math.abs(x) + " kt from the " + (x > 0 ? "right" : "left")) : q.vrb ? "Variable" : "--"); if (Math.abs(q.cross) >= 20) { cx.lastChild.style.color = "#b32f35"; } R.appendChild(cx);
        if (!to) { const h = q.hit, k = h && h.ils; if (k) { const b = this.btn("Tune NAV 1", "ils"), d = this.box(DC6_ST.row); b.style.height = "78px"; b.style.lineHeight = "70px"; R.appendChild(dc6Add(d, this.box("width:110px;white-space:nowrap", "", k.gs ? "ILS" : "LOC"), this.box("flex:1 1 auto;font-size:38px;white-space:nowrap", "x-t", (k.id ? k.id + " " : "") + k.f + ", course " + this.deg(k.crs)), b)); } else { R.appendChild(this.kv("ILS", q.src === "sim" ? "None" : "Not known yet")); } }
        R.appendChild(this.kv("Density altitude", ft(q.da)));
        if (isFinite(r.need) && has(q.len) && r.notes.length < (to ? 2 : 1)) { R.appendChild(this.runway(r.need, q.len[0])); }
        r.notes.forEach((n) => R.appendChild(this.box("font-size:36px;line-height:" + (r.notes.length > 3 ? "43px;margin-top:6px" : "48px;margin-top:16px") + ";font-weight:600;color:#b32f35", "", n)));
        const c = r.bad ? "#b32f35" : "#2c5f43";
        R.appendChild(this.box("position:absolute;left:36px;right:36px;bottom:24px;height:96px;line-height:96px;border-radius:20px;background:" + c + ";color:#ffffff;font-size:44px;font-weight:800;text-align:center;white-space:nowrap", "", r.stamp));
    }

    /* ----- flight: SimBrief summary, route, OFP and map ----- */
    pFlight(p) {
        const j = this.plan;
        if (this.tab === "map") { this.drawMap(p); return; }
        if (!j && this.mode() === "own") { this.pOwn(p); return; }
        if (this.tab === "summary" && this.gpsClash()) { this.head(p, []); this.pClash(p); return; }
        this.head(p, j && this.tab === "ofp" ? [this.btn("-", "ofpz:out"), this.btn("+", "ofpz:in"), this.btn("Fit", "ofpz:fit")] : j ? [this.btn(this.busy ? "Loading" : "Load again", "load"), this.btn(this.flown ? "New flight" : "Clear flight", "forget", this.flown ? "dk" : "")] : []);
        if (!j) { this.startPage(p); return; }
        const area = this.box("top:114px", "x-scroll"); area.id = "xScroll"; area.setAttribute("data-drag", this.tab);
        if (this.tab !== "summary") {
            const u = this.btn("Up", "scroll:up"), d = this.btn("Down", "scroll:down"), r = this.box("position:absolute;right:0;bottom:0;display:flex"); d.style.marginLeft = "12px"; dc6Add(r, u, d); p.appendChild(r); area.style.bottom = "112px";
        }
        this[{ summary: "fSummary", ofp: "fOfp" }[this.tab]](area, p);
        p.appendChild(area);
    }
    fSummary(area) {
        const j = this.plan, g = j.general || {}, f = j.fuel || {}, w = j.weights || {}, o = j.origin, d = j.destination, S = (v) => this.wt(this.sbWt(v));
        const type = dc6Str((j.aircraft || {}).icaocode || (j.aircraft || {}).icao_code), gen = dc6Num((j.params || {}).time_generated), age = isFinite(gen) ? Math.max(0, Date.now() / 1000 - gen) : NaN;
        area.appendChild(this.box("height:58px;line-height:50px;font-size:38px", "", [dc6Str(o.icao_code) + " to " + dc6Str(d.icao_code), dc6Str((j.atc || {}).callsign), type, this.alternates().length ? "alternate " + this.alternates().map((a) => dc6Str(a.icao_code)).join(", ") : "no alternate",
            isFinite(age) ? "planned " + (age < 5400 ? Math.round(age / 60) + " min ago" : age < 172800 ? Math.round(age / 3600) + " hours ago" : Math.round(age / 86400) + " days ago") : ""].filter((s) => s).join("  /  ")));
        if (this.planMsg && !this.busy) { area.appendChild(dc6El("x-warn", this.planMsg)); }
        const pl = this.planLoad(), strip = this.box("display:flex;align-items:center;margin:8px 0 22px;padding:16px 28px", "x-card"), big = (t, v) => strip.appendChild(dc6Add(this.box("flex:1 1 0"), this.box("font-size:32px;line-height:40px;font-weight:600;color:#3e4044", "", t), this.box("font-size:58px;line-height:70px;white-space:nowrap", "x-t", v)));
        if (!this.cargoPlane()) { big("Passengers", isFinite(pl.pax) ? String(pl.pax) : "--"); } big(this.cargoPlane() ? "Cargo" : "Baggage and cargo", this.wt(pl.cargo)); big("Fuel at the ramp", this.wt(pl.fuel));
        if (this.loadTime()) { strip.appendChild(this.matched() ? this.box(DC6_ST.good, "", "Loaded") : this.btn("Load into aircraft", "loadplan", "dk")); } area.appendChild(strip);
        const cols = dc6El("x-row"), col = (t, rows, last) => { const c = this.box("flex:1 1 0;margin-right:" + (last ? 0 : 50) + "px"); c.appendChild(dc6El("x-sec", t)); rows.forEach((r) => c.appendChild(this.kv(r[0], r[1]))); cols.appendChild(c); };
        col("Flight", [["Cruise", this.alt(g.initial_altitude)], ["Distance", (dc6Str(g.route_distance) || dc6Str(g.air_distance) || "--") + " nm"], ["Time enroute", this.hm((j.times || {}).est_time_enroute)], ["Departure runway", dc6Str(o.plan_rwy) || "--"], ["Arrival runway", dc6Str(d.plan_rwy) || "--"]]);
        col("Fuel", [["Trip", S(f.enroute_burn)], ["Alternate", S(f.alternate_burn)], ["Reserve", S(f.reserve)], ["Taxi", S(f.taxi)], ["Load at the ramp", S(f.plan_ramp)], ["Left at landing", S(f.plan_landing)]]);
        col("Weights", [["Payload", S(w.payload)], ["Zero fuel", S(w.est_zfw)], ["Takeoff", S(w.est_tow)], ["Landing", S(w.est_ldw)]], true);
        area.appendChild(cols);
        const block = (t, x) => { const s = dc6El("x-sec", t); s.style.marginTop = "18px"; dc6Add(area, s, dc6El("x-wx", x || "Not in this plan")); };
        block("Route", dc6Str(g.route)); block(dc6Str(o.icao_code) + " weather", dc6Str(o.metar)); block(dc6Str(d.icao_code) + " weather", dc6Str(d.metar));
        this.alternates().slice(0, 1).forEach((a) => block(dc6Str(a.icao_code) + " weather", dc6Str(a.metar)));
    }
    tr(cells, hd) { const r = dc6El("x-tr" + (hd ? " hd" : "")); cells.forEach((c, i) => r.appendChild(dc6El((i < 2 ? "l" : "") + (hd ? "" : " x-t"), c))); return r; }
    fixes() { return dc6Arr((this.plan && this.plan.navlog || {}).fix); }
    fOfp(area) {
        const raw = dc6Str((this.plan.text || {}).plan_html).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p|tr|h\d)>/gi, "\n").replace(/<[^>]*>/g, "")
            .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");
        const t = dc6El("x-ofp", raw || "This plan has no text version."); t.id = "xOfp"; this.ofpSize(t, this.ofpZ || 1); area.appendChild(t);
    }
    ofpSize(t, z) { t.style.fontSize = Math.round(31 * z) + "px"; t.style.lineHeight = Math.round(39 * z) + "px"; }
    /* ----- map: coastlines, airports and radio aids carried with the tablet, plus the route set in the sim ----- */
    /* Radio aids, for routes. The coast is only worked out when the map is opened. */
    mapLoad() {
        if (this.aidsOwn) { return true; } DC6Data.load(); if (!DC6Files.have("mapdata") || !DC6Data.list) { return false; }
        this.aids = this.aidsOwn = String(window.DC6_NAVAIDS || "").split("\n").map((l) => { const q = l.split("|"); return { id: q[0], k: q[1], v: q[1] !== "N", f: q[2], lat: Number(q[3]), lon: Number(q[4]), m: this.merc(Number(q[3])), sv: Number(q[5] || 0), mv: Number(q[6] || 0), pw: q[7] || "", nm: q[8] || "" }; }).filter((q) => isFinite(q.m)); return true;
    }
    coastLoad() {
        if (this.geo_ && this.ports) { return; } if (!this.mapLoad()) { return; }
        const dec = (s) => {
            const p = []; let i = 0, x = 0, y = 0, a = 999, b = 999, c = -999, d = -999;
            const n = () => { let v = 0, k = 0, t; do { t = s.charCodeAt(i++) - 63; v |= (t & 31) << k; k += 5; } while (t >= 32); return v & 1 ? ~(v >> 1) : v >> 1; };
            while (i < s.length) { x += n(); y += n(); const lo = x / 500, me = this.merc(y / 500); p.push(lo, me); a = Math.min(a, lo); c = Math.max(c, lo); b = Math.min(b, me); d = Math.max(d, me); }
            return { p: p, a: a, b: b, c: c, d: d };
        };
        const m = window.DC6_MAP; this.geo_ = { coast: m.coast.map(dec), border: m.border.map(dec) }; m.coast = m.border = [];
        this.ports = DC6Data.list.map((a) => ({ id: a.icao, lon: a.lon, m: this.merc(a.lat), len: a.raw.split(";").reduce((x, r) => Math.max(x, Number(r.split(",")[1])), 0) }));
    }
    /* The sim's stations where it has answered, the tablet's own list elsewhere. */
    aidsMix() {
        const keep = this.aidsOwn.filter((a) => !DC6Nav.inside(a.v ? "V" : "N", a.lat, a.lon)), at = {}; this.aidsOwn.forEach((a) => { const k = a.id + (a.v ? "V" : "N"); (at[k] = at[k] || []).push(a); });
        const nice = (n) => { const t = String(n || "").trim(); return /^TT:/.test(t) ? "" : t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s\-\/(])([a-z\u00e0-\u00ff])/g, (m, p, c) => p + c.toUpperCase()) : t; };
        const mk = (f, v) => {
            const id = String(f.icaoStruct.ident).trim(), q = Number(f.freqMHz), was = (at[id + (v ? "V" : "N")] || []).filter((a) => Math.abs(a.lat - f.lat) < 0.2 && this.gc(a, f) < 8)[0], sv = f.magneticVariation === undefined ? was ? was.sv : 0 : ((-f.magneticVariation + 540) % 360) - 180;
            if (!id || !isFinite(f.lat) || !isFinite(f.lon) || (v ? !(q >= 107.9 && q < 118) || [1, 2, 5].indexOf(f.type) < 0 : !(q > 100 && q < 2000))) { return null; }
            const m = Number(v ? f.navRange : f.range) / 1852, pw = v ? { 1: "L", 2: "M", 3: "H" }[f.vorClass] || "M" : ["L", "L", "M", "H"][f.type] || "M";
            const a = { id: id, k: v ? f.type === 1 && !f.dme ? "V" : "D" : "N", v: v, f: v ? q.toFixed(2) : String(Math.round(q * 10) / 10), lat: f.lat, lon: f.lon, m: this.merc(f.lat), sv: v ? sv : 0, mv: 0, pw: pw, nm: was && was.nm || nice(f.name), sim: true };
            if (m >= 10) { a.rg = Math.min(v ? 195 : 150, m); } if (v) { if (was) { a.mv = was.mv; } else { let b = null, d = 300; this.aidsOwn.forEach((x) => { if (x.v && Math.abs(x.lat - f.lat) * 60 < d) { const y = this.gc(x, f); if (y < d) { d = y; b = x; } } }); a.mv = b ? b.mv : sv; } } return a;
        };
        this.aids = keep.concat(DC6Nav.list("V").map((f) => mk(f, true)), DC6Nav.list("N").map((f) => mk(f, false))).filter((x) => x);
        this.varC = {}; this.tieC = {}; this.rowC = {}; this.remakeVor(); this.next = 0; if (this.tab === "map" && !this.kb) { this.paintMap(); }
    }
    /* Asks for what is needed now: around the aircraft, along the route, and the middle of the map once it is close in. */
    aidsWant() {
        if (!this.aidsOwn && !(Date.now() - (this.bootAt || 0) > 5000) || !this.mapLoad()) { return; }
        if (!DC6Nav.ready) { DC6Nav.ready = true; DC6Nav.changed = () => this.aidsMix(); DC6Nav.expect = (k, la, lo, r) => this.aidsOwn.filter((a) => a.v === (k === "V") && Math.abs(a.lat - la) * 60 < r && this.gc(a, { lat: la, lon: lo }) < r * 0.8).length; }
        const me = this.me(), D = DC6Data.airport(this.dep()), A = DC6Data.airport(this.arr()), key = this.dep() + this.arr(); if (me) { DC6Nav.want(me.lat, me.lon, 120); }
        if (D && A && D !== A && this.askedFor !== key) { this.askedFor = key; const n = Math.max(1, Math.ceil(this.gc(D, A) / 150)); for (let i = 0; i <= n; i++) { const q = this.way(D, A, i / n); DC6Nav.want(q.lat, q.lon, 160); } }
        if (this.tab === "map" && this.map && this.map.k > 90 && !this.drag) { const lon = ((this.map.cx + 540) % 360 + 360) % 360 - 180; DC6Nav.want(this.unmerc(this.map.cy), lon, 100); }
    }
    /* A point part of the way along the great circle. */
    way(a, b, t) { const R = Math.PI / 180, d = this.gc(a, b) / 60 * R; if (d < 1e-6) { return a; } const s = Math.sin((1 - t) * d) / Math.sin(d), u = Math.sin(t * d) / Math.sin(d), c = (p) => [Math.cos(p.lat * R) * Math.cos(p.lon * R), Math.cos(p.lat * R) * Math.sin(p.lon * R), Math.sin(p.lat * R)], p = c(a), q = c(b), x = [0, 1, 2].map((i) => s * p[i] + u * q[i]); return { lat: Math.atan2(x[2], Math.hypot(x[0], x[1])) / R, lon: Math.atan2(x[1], x[0]) / R }; }
    merc(lat) { const R = Math.PI / 180; return Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * R / 2)) / R; }
    unmerc(m) { const R = Math.PI / 180; return (2 * Math.atan(Math.exp(m * R)) - Math.PI / 2) / R; }
    gc(a, b) { const R = Math.PI / 180, c = Math.sin(a.lat * R) * Math.sin(b.lat * R) + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return Math.acos(Math.max(-1, Math.min(1, c))) / R * 60; }
    fitMap() {
        const r = this.routePts().pts, me = this.me(), pts = r.length > 1 ? r : me ? [{ lat: me.lat - 1.2, lon: me.lon - 1.8 }, { lat: me.lat + 1.2, lon: me.lon + 1.8 }] : r.length ? [{ lat: r[0].lat - 1.2, lon: r[0].lon - 1.8 }, { lat: r[0].lat + 1.2, lon: r[0].lon + 1.8 }] : [{ lat: -50, lon: -170 }, { lat: 65, lon: 170 }];
        let lon = pts[0].lon, x0 = lon, x1 = lon, y0 = 999, y1 = -999;
        pts.forEach((q) => { let d = q.lon - lon; d = ((d + 540) % 360) - 180; lon += d; x0 = Math.min(x0, lon); x1 = Math.max(x1, lon); y0 = Math.min(y0, this.merc(q.lat)); y1 = Math.max(y1, this.merc(q.lat)); });
        this.map = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: Math.min(3000, 1500 / Math.max(x1 - x0, 0.2), 890 / Math.max(y1 - y0, 0.2)), follow: false };
    }
    me() { const la = this.sim("PLANE LATITUDE", "degree latitude"), lo = this.sim("PLANE LONGITUDE", "degree longitude"); return isFinite(la) && isFinite(lo) && (Math.abs(la) > 0.01 || Math.abs(lo) > 0.01) ? { lat: la, lon: lo } : null; }
    mapAct(a) {
        if (a === "fit") { this.fitMap(); } else if (a === "me") { this.map.follow = true; this.map.k = Math.max(this.map.k, 150); this.map.at = 0; } else { this.zoomMap(a === "in" ? 1.5 : 1 / 1.5); return; }
        this.paintMap();
    }
    zoomMap(k) { this.map.k = Math.max(4, Math.min(6000, this.map.k * k)); this.mapSoon(); }
    dragMap(dx, dy) { const m = this.map; m.follow = false; m.cx -= dx / m.k; m.cy = Math.max(-150, Math.min(150, m.cy + dy / m.k)); this.mapSoon(); }
    /* Drawing the map takes many times longer than moving it. So while it is dragged or zoomed, the drawing that is there only slides or
       grows, at most once a frame, and a new one is made when the hand rests. */
    mapSoon() {
        clearTimeout(this.mapT); this.mapT = setTimeout(() => { this.mapT = 0; if (this.tab === "map" && !this.locked) { this.paintMap(); } }, 180);
        if (!this.mapF) { this.mapF = requestAnimationFrame(() => this.mapNow()); }
    }
    mapNow() { if (!this.mapF) { return; } cancelAnimationFrame(this.mapF); this.mapF = 0; if (this.tab === "map") { this.paintMap(); } }
    /* What can be done with the radio aid that was tapped. */
    drawPick(h) {
        h.textContent = ""; const a = this.pick; if (!a) { return; }
        const me = this.me(), c = this.box("pointer-events:auto;margin:0 16px 16px;padding:18px 26px;display:flex;align-items:center", "x-card"), t = this.box(DC6_ST.grow), far = me ? this.gc(me, a) : NaN;
        dc6Add(t, this.box("font-size:46px;line-height:54px;font-weight:700", "", a.id + " " + a.f + (a.nm ? "  " + a.nm : "")), this.box("font-size:32px;line-height:42px", "x-mut", (a.v ? "VOR" + (a.k === "D" ? " with DME" : "") : "NDB") + (me ? ", " + (far < 20 ? far.toFixed(1) : dc6Thousands(far)) + " nm, course to it " + this.deg(this.bearing(a, me) + 180 - (a.v ? a.sv : this.varAt(me))) : "") + (a.sim ? ". From the sim" : ". From the backup list"))); c.appendChild(t);
        const inR = this.navSource() === "vor" && this.vr.list.some((x) => this.aidKey(x) === this.aidKey(a));
        (a.v ? [["NAV 1", "1", "dk"], ["NAV 2", "2", "dk"], inR ? ["Take off route", "drop"] : this.navSource() === "vor" ? ["Add to route", "add"] : null].filter((x) => x) : [["Set ADF", "adf", "dk"], inR ? ["Take off route", "drop"] : this.navSource() === "vor" ? ["Add to route", "add"] : null].filter((x) => x)).concat([["Close", "close"]]).forEach((x) => { const b = this.btn(x[0], "nav:pick," + x[1], x[2]); b.style.marginLeft = "14px"; c.appendChild(b); });
        h.appendChild(c); if (this.dark) { this.paintNight(h); }
    }
    /* A tap on a VOR or NDB opens it. A tap on open map brings that spot to the middle. */
    tapMap(e) { const v = this.el("xMap"), b = v && v.getBoundingClientRect(); if (!b || !b.width) { return; } const s = 1928 / b.width, m = this.map, tx = (e.clientX - b.left) * s - 964, ty = (e.clientY - b.top) * s - 604, near = (lon) => lon + 360 * Math.round((m.cx - lon) / 360);
        let hit = null, far = 46; const seen = this.routePts().pts.filter((q) => q.aid).map((q) => q.aid); (m.k > 90 ? seen.concat(this.aids || []) : seen).forEach((a) => { if (!a.v && (m.k <= 200 || !this.shows.ndb) || a.v && !this.shows.vor && seen.indexOf(a) < 0) { return; } const x = Math.hypot((near(a.lon) - m.cx) * m.k - tx, -(a.m - m.cy) * m.k - ty); if (x < far) { far = x; hit = a; } });
        this.pick = hit; this.drawPick(this.el("xPick")); if (hit) { return; }
        this.dragMap((b.left + b.width / 2 - e.clientX) * s, (b.top + b.height / 2 - e.clientY) * s); }
    drawMap(p) {
        this.coastLoad(); if (!this.geo_) { this.head(p, []); p.appendChild(this.box("position:absolute;left:0;top:140px;font-size:44px", "", "Getting the map ready.")); return; }
        const dep = this.dep(), arr = this.arr();
        this.head(p, [this.ddBtn("Show", "show")]);
        const v = this.box("left:0;top:114px", "x-view"); v.id = "xMap"; v.setAttribute("data-drag", "map");
        const hold = this.box("position:absolute;left:0;top:0;width:0;height:0;pointer-events:none"); hold.id = "xMapC"; v.style.background = this.dark ? "#1f2740" : "#aeb9df"; v.appendChild(hold);
        const cap = this.box("position:absolute;left:0;bottom:0;height:60px;line-height:58px;padding:0 24px;background:#212326;color:#f3f3f0;font-size:32px;font-weight:600;white-space:nowrap;pointer-events:none"); cap.id = "xMapT"; v.appendChild(cap);
        [["+", "in", 16], ["-", "out", 120], ["Fit", "fit", 224], ["Me", "me", 328]].forEach((x) => { const q = dc6El("x-btn x-vb", x[0], "mzoom:" + x[1]); q.style.top = x[2] + "px"; v.appendChild(q); });
        const pk = this.box("position:absolute;left:0;right:0;bottom:60px;pointer-events:none"); pk.id = "xPick"; v.appendChild(pk); p.appendChild(v); this.drawPick(pk); this.showMenu(p, "right:0;top:104px");
        const key = dep + arr; if (!this.map || this.mapFor !== key) { this.mapFor = key; this.fitMap(); }
        this.drawn = null;
    }
    /* The sim doesn't refresh a canvas that is already on the page. So each drawing is a new canvas, drawn wider than the
       view, and dragging only slides it. The aircraft and the caption are ordinary elements on top. */
    paintMap(fresh) {
        const hold = this.el("xMapC"), m = this.map; if (!hold || !m) { return; }
        const W = 1928, H = 1208, M = 300, me = this.me();
        if (m.follow && me && (fresh || !m.at || Math.abs((me.lon - m.cx) * m.k) > 160 || Math.abs((this.merc(me.lat) - m.cy) * m.k) > 160)) { m.cx = me.lon; m.cy = this.merc(me.lat); m.at = 1; }
        m.cx = ((m.cx + 540) % 360 + 360) % 360 - 180;
        const near = (lon, c) => lon + 360 * Math.round((c - lon) / 360), r = this.routePts(), key = [JSON.stringify(this.shows), this.dark, r.src, r.pts.map((q) => q.n + q.lat.toFixed(2)).join(), this.copList().map((c) => c.at.toFixed(0)).join()].join("|");
        let b = this.drawn, sx = b ? (near(b.cx, m.cx) - m.cx) * m.k : 0, sy = b ? (m.cy - b.cy) * m.k : 0, z = b ? m.k / b.k : 1;
        const far = Math.max(Math.abs(sx), Math.abs(sy)), edge = Math.min((W / 2 + M) * z - W / 2 - Math.abs(sx), (H / 2 + M) * z - H / 2 - Math.abs(sy));
        if (fresh || !b || b.key !== key || !hold.firstChild || (this.mapT ? edge < (z === 1 ? 0 : -500) || z > 6 : b.q < 1 || z !== 1 || far > 200)) {
            const cv = document.createElement("canvas"), w = W + 2 * M, h = H + 2 * M, o = { cx: m.cx, cy: m.cy, k: m.k }, q = this.mapT && b && !fresh ? 0.5 : 1; // on the move, a quick drawing at half size
            cv.width = w * q; cv.height = h * q; cv.style.cssText = "position:absolute;left:" + -M + "px;top:" + -M + "px;width:" + w + "px;height:" + h + "px;pointer-events:none";
            const lay = (g) => this.paintBase(g, w, h, o, (lon) => w / 2 + (near(lon, o.cx) - o.cx) * o.k, (y) => h / 2 - (y - o.cy) * o.k, r), real = cv.getContext("2d"); real.scale(q, q); lay(real);
            cv.skyDraw = () => { const l = []; lay(dc6Recorder(real, l)); return JSON.stringify([w, h, l]); };
            const was = hold.querySelector("canvas"), sl = this.box("position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0"); hold.textContent = ""; hold.appendChild(sl); sl.appendChild(cv); if (was) { was.width = was.height = 0; } // give its memory back now
            const pl = this.box("position:absolute;width:0;height:0"); pl.id = "xMe"; pl.innerHTML = '<svg width="90" height="90" viewBox="-45 -45 90 90" style="position:absolute;left:-45px;top:-45px"><g transform="scale(1.5)"><path d="M0 -20 C3 -20 4 -14 4 -8 L26 4 V9 L4 4 L3 15 L10 20 V23 L0 21 L-10 23 V20 L-3 15 L-4 4 L-26 9 V4 L-4 -8 C-4 -14 -3 -20 0 -20 Z" fill="' + (this.dark ? "#f0e4c6" : "#212326") + '" stroke="' + (this.dark ? "#1d1b17" : "#ffffff") + '" stroke-width="2"/></g></svg>'; sl.appendChild(pl);
            b = this.drawn = { cx: o.cx, cy: o.cy, k: o.k, q: q, key: key }; sx = sy = 0; z = 1;
        }
        /* on a layer of its own: the real tablet moves the one around it */
        hold.firstChild.style.transform = "translate3d(" + (sx + W / 2 * (1 - z)).toFixed(0) + "px," + (sy + H / 2 * (1 - z)).toFixed(0) + "px,0)" + (z === 1 ? "" : " scale(" + z.toFixed(4) + ")");
        const pl = this.el("xMe"); pl.style.display = me ? "block" : "none";
        if (me) { pl.style.left = (W / 2 + (near(me.lon, b.cx) - b.cx) * b.k).toFixed(0) + "px"; pl.style.top = (H / 2 - (this.merc(me.lat) - b.cy) * b.k).toFixed(0) + "px"; pl.style.transform = "rotate(" + Math.round(this.sim("PLANE HEADING DEGREES TRUE", "degrees") || 0) + "deg)" + (z === 1 ? "" : " scale(" + (1 / z).toFixed(4) + ")"); }
        let nm = 0; for (let i = 1; i < r.pts.length; i++) { nm += this.gc(r.pts[i - 1], r.pts[i]); }
        const l = this.left(), t = [r.pts.length > 1 ? r.pts[0].n + " to " + r.pts[r.pts.length - 1].n + ", " + (r.src ? dc6Thousands(nm) + " nm, " + r.src : "no VORs on the way") : "Set the two airports in Plan to draw a route", l && !this.ground() ? dc6Thousands(l.nm) + " nm to go" : ""].filter((x) => x).join(".  "), cap = this.el("xMapT");
        if (cap.textContent !== t) { cap.textContent = t; }
        this.paintInk();
    }
    paintBase(g, W, H, m, X, Y, r) {
        const k = m.k, hx = W / 2 / k, hy = H / 2 / k, x0 = m.cx - hx, x1 = m.cx + hx, y0 = m.cy - hy, y1 = m.cy + hy;
        const sea = this.dark ? "#1f2740" : "#aeb9df", land = this.dark ? "#34382a" : "#c6cc9c"; g.fillStyle = sea; g.fillRect(0, 0, W, H);
        /* land: outlines are closed, so they can be coloured in. Points far outside the view fold onto a frame around it, and points that
           would land on nearly the same spot are left out, so the sim gets a few thousand of them instead of a hundred thousand */
        const F = 300, L0 = -F, R0 = W + F, B0 = H + F, sk = k < 12 ? 6 : k < 30 ? 3 : 1, fx = (x) => x < L0 ? L0 : x > R0 ? R0 : x, fy = (y) => y < L0 ? L0 : y > B0 ? B0 : y;
        const trace = (list, shut) => {
            g.beginPath();
            list.forEach((c) => {
                if (c.d < y0 || c.b > y1 || Math.max(c.c - c.a, c.d - c.b) * k < 3) { return; }
                for (let o = -360; o <= 360; o += 360) {
                    if (c.c + o < x0 || c.a + o > x1) { continue; }
                    const p = c.p, n = p.length, st = 2 * (n > 60 ? sk : 1), q = []; let u = NaN, w = NaN, e = 0;
                    for (let i = 0; i < n; i += st) {
                        if (i + st >= n) { i = n - 2; }
                        const x = Math.round(fx(W / 2 + (p[i] + o - m.cx) * k)), y = Math.round(fy(Y(p[i + 1]))), s = (x === L0 ? 1 : x === R0 ? 2 : 0) | (y === L0 ? 4 : y === B0 ? 8 : 0), l = q.length;
                        /* along one side of the frame only the two ends count */
                        if (s & e && l > 3 && (x === q[l - 4] && x === u || y === q[l - 3] && y === w)) { q[l - 2] = u = x; q[l - 1] = w = y; e = s; continue; }
                        if (l && Math.abs(x - u) + Math.abs(y - w) < 4 && i < n - 2) { continue; }
                        q.push(x, y); u = x; w = y; e = s;
                    }
                    if (q.length < 4) { continue; } g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) { g.lineTo(q[i], q[i + 1]); } if (shut) { g.closePath(); }
                }
            });
        };
        trace(this.geo_.coast, true); g.fillStyle = land; g.fill("evenodd"); g.lineJoin = "bevel"; g.strokeStyle = this.ink("#5e6b49"); g.lineWidth = 3; g.stroke();
        /* graticule */
        const step = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20].filter((s) => s * k > 170)[0] || 30, lab = (v, a, b) => { const q = Math.abs(v), d = Math.floor(q + 1e-6), n = Math.round((q - d) * 60); return d + "\u00b0" + (n ? ("0" + n).slice(-2) + "'" : "") + (v < 0 ? b : a); };
        g.strokeStyle = this.ink("#9aa6d0"); g.fillStyle = this.ink("#3c4570"); g.lineWidth = 2; g.font = "500 25px Paper";
        for (let v = Math.ceil(x0 / step) * step; v < x1; v += step) { const x = W / 2 + (v - m.cx) * k; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.fillText(lab(((v + 540) % 360 + 360) % 360 - 180, "E", "W"), x + 8, 330); }
        for (let v = Math.ceil(this.unmerc(y0) / step) * step; v < this.unmerc(y1); v += step) { const y = Y(this.merc(v)); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillText(lab(v, "N", "S"), 310, y - 8); }
        g.setLineDash([14, 10]); trace(this.geo_.border, false); g.strokeStyle = this.ink("#6f7550"); g.lineWidth = 3; g.stroke(); g.setLineDash([]); g.lineJoin = "round";
        /* route */
        const open = !r.src, xy = r.pts.map((q) => [X(q.lon), Y(this.merc(q.lat)), q]), used = [], seen = {}, on = (x, y) => x > -20 && x < W + 20 && y > -20 && y < H + 20;
        const put = (t, x, y) => { const b = [x + 14, y - 32, x + 22 + g.measureText(t).width, y + 6]; if (used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) { return false; } used.push(b); g.fillText(t, x + 18, y - 6); return true; };
        if (xy.length > 1 && !open) { g.strokeStyle = this.ink("#b32f35"); g.lineWidth = 9; g.beginPath(); xy.forEach((q, i) => { if (i) { const d = q[0] - xy[i - 1][0]; if (Math.abs(d) > 180 * k) { g.moveTo(q[0], q[1]); } else { g.lineTo(q[0], q[1]); } } else { g.moveTo(q[0], q[1]); } }); g.stroke(); }
        const cops = this.shows.cop && !open ? this.copList() : [];
        /* magnetic track and distance along each leg */
        if (this.shows.trk && !open) {
            g.font = "700 28px Paper"; g.textAlign = "center";
            for (let i = 1; i < xy.length; i++) {
                const a = xy[i - 1], b = xy[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy); if (len < 190 || Math.abs(dx) > 180 * k) { continue; }
                /* Label the part of the leg that is on the screen. */
                let lo = 0, hi = 1; [[-dx, a[0] - 300], [dx, W - 300 - a[0]], [-dy, a[1] - 300], [dy, H - 300 - a[1]]].forEach((e) => { if (Math.abs(e[0]) < 1e-9) { if (e[1] < 0) { hi = -1; } } else { const t = e[1] / e[0]; if (e[0] < 0) { lo = Math.max(lo, t); } else { hi = Math.min(hi, t); } } });
                if (hi <= lo) { continue; }
                const l = this.leg(a[2], b[2]), f = lo + (hi - lo) * (cops.some((c) => c.seg === i) ? 0.25 : 0.5), x = a[0] + dx * f, y = a[1] + dy * f, t = this.deg(l.out) + "\u00b0  " + Math.round(l.nm) + " nm", w = g.measureText(t).width + 20; let an = Math.atan2(dy, dx); if (an > Math.PI / 2 || an <= -Math.PI / 2) { an += Math.PI; }
                g.save(); g.translate(x, y); g.rotate(an); g.fillStyle = this.dark ? "#d9cdb2" : "#212326"; g.fillRect(-w / 2, -21, w, 42); g.fillStyle = this.dark ? "#1d1b17" : "#ffffff"; g.fillText(t, 0, 10); g.restore();
                used.push([x - 60, y - 40, x + 60, y + 40]);
            }
            g.textAlign = "left";
        }
        /* changeover points: a bar across the leg, with the miles from each VOR */
        cops.forEach((c) => {
            const a = xy[c.seg - 1], b = xy[c.seg], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), x = a[0] + dx * c.f, y = a[1] + dy * c.f; if (Math.abs(dx) > 180 * k || len < 60 || !on(x, y)) { return; }
            const blue = this.dark ? "#8f9bff" : "#3b45b4"; let an = Math.atan2(dy, dx), l = c.at, m = c.nm - c.at; if (an > Math.PI / 2 || an <= -Math.PI / 2) { an += Math.PI; const s = l; l = m; m = s; }
            g.save(); g.translate(x, y); g.rotate(an); g.fillStyle = blue; g.fillRect(-6, -30, 12, 60);
            if (len > 300) { g.font = "700 28px Paper"; g.textAlign = "center"; const t = (l === c.at ? Math.round(l) + " | " + (Math.round(c.nm) - Math.round(l)) : (Math.round(c.nm) - Math.round(m)) + " | " + Math.round(m)), w = g.measureText(t).width + 24; g.fillRect(-w / 2, 34, w, 40); g.fillStyle = this.dark ? "#1d1b17" : "#ffffff"; g.fillText(t, 0, 64); g.textAlign = "left"; }
            g.restore(); used.push([x - 70, y - 70, x + 70, y + 70]);
        });
        g.font = "700 32px Paper"; g.fillStyle = this.ink("#212326");
        xy.filter((q) => q[2].end).concat(xy.filter((q) => !q[2].end)).forEach((q) => { seen[q[2].n] = 1; if (!on(q[0], q[1])) { return; } g.beginPath(); if (q[2].end) { g.arc(q[0], q[1], 13, 0, 7); } else { g.moveTo(q[0], q[1] - 11); g.lineTo(q[0] + 10, q[1] + 7); g.lineTo(q[0] - 10, q[1] + 7); } g.fill(); put(q[2].n + (q[2].aid && k > 25 ? " " + q[2].aid.f : ""), q[0], q[1]); });
        /* airports and radio aids thin out as the view widens */
        const minLen = k > 260 ? 0 : k > 110 ? 5000 : k > 45 ? 7500 : k > 20 ? 10500 : 99999;
        g.font = "28px Paper"; g.lineWidth = 4;
        this.ports.filter((a) => this.shows.apt && a.len >= minLen && a.m > y0 && a.m < y1 && !seen[a.id]).map((a) => [X(a.lon), Y(a.m), a]).filter((q) => on(q[0], q[1])).sort((a, b) => b[2].len - a[2].len).slice(0, 160).forEach((q) => { g.fillStyle = this.ink("#212326"); if (put(q[2].id, q[0], q[1])) { g.strokeStyle = this.ink("#212326"); g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.stroke(); } });
        if (k > 90) {
            g.font = "500 24px Paper";
            this.aids.filter((a) => a.m > y0 && a.m < y1).map((a) => [X(a.lon), Y(a.m), a]).filter((q) => (q[2].v ? this.shows.vor : k > 200 && this.shows.ndb) && on(q[0], q[1])).slice(0, 300).forEach((q) => {
                const c = this.ink(q[2].v ? "#3b45b4" : "#8a3b6b"); g.fillStyle = c; if (!put(q[2].id + " " + q[2].f, q[0], q[1])) { return; }
                g.strokeStyle = c; g.lineWidth = 3; g.beginPath();
                if (q[2].v) { for (let i = 0; i < 6; i++) { g.lineTo(q[0] + 12 * Math.cos(i * Math.PI / 3), q[1] + 12 * Math.sin(i * Math.PI / 3)); } g.closePath(); } else { g.setLineDash([4, 4]); g.arc(q[0], q[1], 11, 0, 7); }
                g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(q[0], q[1], 3, 0, 7); g.fill();
            });
        }
    }

    /* ----- VOR navigation. Everything here uses the sim's NAV 1, NAV 2 and course settings, which PMDG's GNS 430 and Bendix
       versions share, so one page serves both. ----- */
    bearing(a, b) { const R = Math.PI / 180, d = (b.lon - a.lon) * R; return (Math.atan2(Math.sin(d) * Math.cos(b.lat * R), Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos(d)) / R + 360) % 360; }
    deg(v) { const n = Math.round(((v % 360) + 360) % 360) || 360; return ("00" + n).slice(-3); }
    reach(a) { return a.rg ? a.rg : a.v ? { H: 130, M: 70, L: 40 }[a.pw] || 70 : { H: 75, M: 50, L: 25 }[a.pw] || 50; }
    /* The closest radio aid that passes the test, within so many miles. */
    nearAid(p, nm, ok) {
        this.mapLoad(); let best = null, d = nm;
        (this.aids || []).forEach((a) => { if (Math.abs(a.lat - p.lat) * 60 > d || !ok(a)) { return; } const x = this.gc(a, p); if (x < d) { d = x; best = a; } });
        return best ? { a: best, nm: d } : null;
    }
    /* Magnetic variation, east positive. A VOR keeps the value it was aligned to; anywhere else uses the closest VOR's local value. */
    varAt(p) {
        if (p.aid && p.aid.v) { return p.aid.sv; }
        const k = p.lat.toFixed(1) + p.lon.toFixed(1), c = this.varC = this.varC || {};
        if (c[k] === undefined) { const n = this.nearAid(p, 700, (a) => a.v); c[k] = n ? n.a.mv : this.sim("MAGVAR", "degrees") || 0; }
        return c[k];
    }
    /* Ties a route point to the radio aid of the same name, taking the plan's or the sim's own frequency when it gives one. */
    tie(p) {
        if (p.end) { return p; }
        const k = p.n + p.lat.toFixed(2) + p.lon.toFixed(2) + (p.f || ""), c = this.tieC = this.tieC || {};
        if (c[k] === undefined) {
            this.mapLoad();
            let a = (this.aids || []).filter((x) => x.id === p.n && Math.abs(x.lat - p.lat) < 0.15 && this.gc(x, p) < 6 && (p.ty === "N" ? !x.v : p.ty === "V" ? x.v : true)).sort((x, y) => (y.v ? 1 : 0) - (x.v ? 1 : 0))[0] || null;
            if (p.ty === "W") { a = null; }
            if (a && a.v && p.f >= 108 && p.f < 118 && Math.abs(p.f - a.f) > 0.001) { a = Object.assign({}, a, { f: p.f.toFixed(2) }); }
            if (a && a.v && isFinite(p.sv)) { a = Object.assign({}, a, { sv: p.sv }); }
            if (!a && p.ty === "V" && p.f >= 108 && p.f < 118) { a = { id: p.n, v: true, k: "D", f: p.f.toFixed(2), lat: p.lat, lon: p.lon, m: this.merc(p.lat), sv: isFinite(p.sv) ? p.sv : this.varAt({ lat: p.lat, lon: p.lon }), mv: 0, pw: "H", nm: "" }; }
            c[k] = a;
        }
        return c[k] ? Object.assign({}, p, { aid: c[k] }) : p;
    }
    /* The one route every page shows. It changes only when the pilot picks another. */
    navSources() {
        const dep = this.dep(), arr = this.arr(), o = [], j = this.plan;
        if (j && dc6Str(j.origin.icao_code) === dep && dc6Str(j.destination.icao_code) === arr) { o.push(["sb", "SimBrief"]); }
        if (this.vr && this.vr.list.length && this.vr.key === dep + arr) { o.push(["vor", "VOR route"]); }
        return o;
    }
    /* Points of a SimBrief route that only GPS can find. Without it a route goes from station to station, so a point must be a VOR or NDB,
       or lie on the straight line between the stations around it with one of them in range. Close to the airports the charts take over. */
    gpsOnly() {
        const j = this.plan; if (!j) { return []; } this.mapLoad(); if (this.gpsC && this.gpsC.j === j && this.gpsC.a === this.aids) { return this.gpsC.l; }
        const end = (i) => { const a = DC6Data.airport(i); return a ? [{ n: i, lat: a.lat, lon: a.lon, end: true }] : []; }, p = end(this.dep()).concat(this.sbPts().map((q) => this.tie(q)), end(this.arr())), R = Math.PI / 180, l = [];
        const fixed = (q) => q.end || q.aid || q.ty === "V" || q.ty === "N", hears = (q, x) => !q.end && this.gc(q, x) <= (q.aid ? this.reach(q.aid) : 70);
        p.forEach((q, i) => {
            if (fixed(q) || p.some((e) => e.end && this.gc(e, q) < 30)) { return; }
            let a = i - 1, b = i + 1; while (a > 0 && !fixed(p[a])) { a--; } while (b < p.length - 1 && !fixed(p[b])) { b++; } a = p[a]; b = p[b];
            const off = a && b ? Math.abs(Math.asin(Math.sin(this.gc(a, q) / 60 * R) * Math.sin((this.bearing(a, q) - this.bearing(a, b)) * R)) / R * 60) : 99;
            if (off > 3 || !(hears(a, q) || hears(b, q))) { l.push(q.n); }
        });
        this.gpsC = { j: j, a: this.aids, l: l }; return l;
    }
    /* The Bendix radios have no GPS, so they can't take such a route. */
    gpsClash() { return this.L("GPSandRadioOptions") === 2 && !!this.plan && this.navSource() === "sb" && this.gpsOnly().length > 0; }
    pClash(p) {
        const l = this.gpsOnly(), c = this.box("position:absolute;left:0;right:0;top:114px;padding:40px 48px 48px", "x-card"), b = (t, a, k) => { const x = this.btn(t, a, k); x.style.cssText = "height:124px;line-height:116px;font-size:46px;margin-top:24px"; c.appendChild(x); };
        dc6Add(c, this.box(DC6_ST.title, "", "This SimBrief route needs GPS"), this.box("font-size:40px;line-height:56px;margin-top:10px", "", "Your Bendix radios don't have GPS, so they can't follow it. " + (l.length === 1 ? "This point" : "These " + l.length + " points") + " can't be found on VORs or NDBs: " + l.slice(0, 6).join(", ") + (l.length > 6 ? " and more." : ".")));
        c.appendChild(this.box("height:20px")); b("Switch to GNS 430", "radio:gns", "dk"); b("Keep Bendix and fly VOR to VOR", "nav:choose,vor"); b("Clear flight", "forget"); p.appendChild(c);
    }
    navSource() { const o = this.navSources().map((x) => x[0]); return o.indexOf(this.navSrc) >= 0 ? this.navSrc : o[0] || "none"; }
    sbPts() { const dep = this.dep(), arr = this.arr(); return this.fixes().filter((f) => !/^(TOC|TOD)$/.test(dc6Str(f.ident)) && dc6Str(f.type) !== "apt").map((f) => ({ n: dc6Str(f.ident), lat: dc6Num(f.pos_lat), lon: dc6Num(f.pos_long), f: dc6Num(f.frequency), al: dc6Num(f.altitude_feet), ty: { vor: "V", ndb: "N", wpt: "W" }[dc6Str(f.type).toLowerCase()] || "" })).filter((q) => isFinite(q.lat) && isFinite(q.lon) && q.n !== arr && q.n !== dep); }
    routePts() {
        const ap = (i) => { const a = DC6Data.airport(i); return a ? [{ n: i, lat: a.lat, lon: a.lon, end: true }] : []; }, dep = this.dep(), arr = this.arr(), src = this.gpsClash() ? "none" : this.navSource(); let mid = [];
        if (src === "sb") {
            mid = this.sbPts();
        } else if (src === "vor") { mid = this.vr.list.map((a) => ({ n: a.id, lat: a.lat, lon: a.lon, aid: a })); }
        return { src: { sb: "SimBrief", vor: "VOR route", none: "" }[src], pts: dep === arr ? ap(dep) : ap(dep).concat(mid.map((p) => p.aid ? p : this.tie(p)), ap(arr)) };
    }
    /* Magnetic course out of the first point and into the second, each by its own station's variation. */
    leg(a, b) { return { nm: this.gc(a, b), out: this.bearing(a, b) - this.varAt(a), inn: this.bearing(b, a) + 180 - this.varAt(b) }; }
    /* The leg being flown is the one the aircraft strays from least. */
    legNow(p) {
        const me = this.me(); if (!me || p.length < 2) { return 0; } if (this.ground()) { return 1; }
        let best = 1, d = 1e9; for (let i = 1; i < p.length; i++) { const x = this.gc(p[i - 1], me) + this.gc(me, p[i]) - this.gc(p[i - 1], p[i]); if (x < d - 0.3) { d = x; best = i; } } return best;
    }
    speed() { const g = this.sim("GROUND VELOCITY", "knots"); return !this.ground() && g > 80 ? g : 215; }

    /* ----- building a VOR-to-VOR route ----- */
    makeVor(quiet) {
        if (!this.mapLoad()) { return; }
        const D = DC6Data.airport(this.dep()), A = DC6Data.airport(this.arr());
        if (!D || !A || D === A) { return; }
        const all = this.gc(D, A), n = [{ lat: D.lat, lon: D.lon, r: 0 }];
        (this.aids || []).forEach((a) => { if (a.v && Math.abs(a.lat - (D.lat + A.lat) / 2) * 60 < all + 100) { const x = this.gc(D, a), y = this.gc(a, A); if (x + y <= all * 1.2 + 50) { n.push({ lat: a.lat, lon: a.lon, r: this.reach(a), a: a }); } } });
        n.push({ lat: A.lat, lon: A.lon, r: 0 });
        /* Shortest way across. Each station costs a little, so the route isn't a string of short hops, and flying beyond radio range costs a lot. */
        const N = n.length, cost = n.map(() => 1e12), from = [], done = []; cost[0] = 0;
        for (;;) {
            let u = -1; for (let i = 0; i < N; i++) { if (!done[i] && (u < 0 || cost[i] < cost[u])) { u = i; } } if (u < 0 || u === N - 1) { break; } done[u] = true;
            for (let v = 1; v < N; v++) { if (done[v]) { continue; } const d = this.gc(n[u], n[v]), c = cost[u] + d + 3 * Math.max(0, d - n[u].r - n[v].r) + (n[v].a ? (n[v].a.k === "D" ? 8 : 16) + (d < 20 ? 15 : 0) : 0); if (c < cost[v]) { cost[v] = c; from[v] = u; } }
        }
        const vors = []; for (let i = from[N - 1]; i > 0; i = from[i]) { vors.unshift(n[i].a); }
        const list = this.fillGaps([D].concat(vors, [A]));
        if (!list.length) { if (!quiet) { this.navSrc = "sb"; this.toast("No VORs or NDBs between these airports."); } return; }
        this.vr = { key: this.dep() + this.arr(), list: list, own: true, at: Date.now() }; this.vrTried = ""; this.navSrc = "vor"; this.mapFor = ""; this.rowSel = -1;
        if (!this.hush) { this.toast(""); }
    }
    /* The sim's stations have come in. A route nobody has edited is made again with them, unless it is already being flown. */
    remakeVor() {
        if (this.vrTried) { this.vrTried = ""; return; } const v = this.vr; if (!v) { return; }
        const same = (a) => (this.aids || []).filter((x) => x.id === a.id && x.v === a.v && Math.abs(x.lat - a.lat) < 0.2 && this.gc(x, a) < 8)[0];
        if (!v.own || !this.ground() && Date.now() - v.at > 60000) { v.list = v.list.map((a) => same(a) || a); return; }
        const src = this.navSrc, sel = this.rowSel, was = v.list.map((a) => a.id).join(); this.hush = true; this.makeVor(true); this.hush = false; if (this.vr === v) { this.vr = null; this.vrTried = v.key; return; } this.vr.at = v.at; this.navSrc = src; this.rowSel = this.vr.list.map((a) => a.id).join() === was ? sel : -1;
    }
    /* VORs come first. Only where they leave a stretch without a signal, NDBs are looked for, and kept when they really shorten it. */
    fillGaps(p) {
        const out = [], r = (x) => x.f && x.id ? this.reach(x) : 0, hole = (a, b) => Math.max(0, this.gc(a, b) - r(a) - r(b));
        for (let k = 1; k < p.length; k++) {
            const S = p[k - 1], E = p[k], d = this.gc(S, E), was = hole(S, E);
            if (was > 25) {
                const n = [S]; (this.aids || []).forEach((a) => { if (a.v || Math.abs(a.lat - (S.lat + E.lat) / 2) * 60 > d) { return; } if (this.gc(S, a) + this.gc(a, E) <= d * 1.12 + 10 && this.gc(S, a) > 15 && this.gc(a, E) > 15) { n.push(a); } }); n.push(E);
                const N = n.length, cost = n.map(() => 1e12), from = [], done = [], len = (a, b) => this.gc(a, b) + 3 * hole(a, b); cost[0] = 0;
                for (;;) { let u = -1; for (let i = 0; i < N; i++) { if (!done[i] && (u < 0 || cost[i] < cost[u])) { u = i; } } if (u < 0 || u === N - 1) { break; } done[u] = true; for (let v = 1; v < N; v++) { if (done[v]) { continue; } const c = cost[u] + len(n[u], n[v]) + (v === N - 1 ? 0 : 20); if (c < cost[v]) { cost[v] = c; from[v] = u; } } }
                const add = []; for (let i = from[N - 1]; i > 0; i = from[i]) { add.unshift(n[i]); }
                const q = [S].concat(add, [E]); let now = 0; for (let i = 1; i < q.length; i++) { now += hole(q[i - 1], q[i]); } if (add.length && was - now >= 10) { add.forEach((a) => out.push(a)); }
            }
            if (k < p.length - 1) { out.push(E); }
        }
        return out;
    }
    addVor(a) {
        const key = this.dep() + this.arr(), D = DC6Data.airport(this.dep()), A = DC6Data.airport(this.arr()); if (!D || !A) { this.toast("Set the From and To airports first."); return; }
        if (!this.vr || this.vr.key !== key) { this.vr = { key: key, list: this.routePts().pts.filter((p) => p.aid).map((p) => p.aid) }; }
        const l = this.vr.list; if (l.some((x) => x.id === a.id && x.f === a.f)) { this.navSrc = "vor"; return; }
        const p = [D].concat(l, [A]); let at = 0, best = 1e9; for (let i = 1; i < p.length; i++) { const x = this.gc(p[i - 1], a) + this.gc(a, p[i]) - this.gc(p[i - 1], p[i]); if (x < best) { best = x; at = i - 1; } }
        l.splice(at, 0, a); this.vr.own = false; this.navSrc = "vor";
    }
    aidKey(a) { return a.id + "/" + a.f + "/" + Math.round(a.lat * 10); }

    /* ----- tuning ----- */
    gps() { return this.L("GPSandRadioOptions") === 0; }
    tune(n, a, crs) {
        const hz = Math.round(Number(a.f) * 1e6), cmd = [["K:NAV" + n + "_RADIO_SET_HZ", hz]];
        if (isFinite(crs)) { cmd.push(["K:VOR" + n + "_SET", Number(this.deg(crs)) % 360]); }
        /* The GNS 430 can hold the number 1 needle, so hand it back to the VOR. */
        if (n === 1 && this.gps() && this.sim("GPS DRIVES NAV1", "bool") > 0) { cmd.push(["K:TOGGLE_GPS_DRIVES_NAV1", 0]); }
        this.send(cmd);
        setTimeout(() => {
            const f = this.sim("NAV ACTIVE FREQUENCY:" + n, "MHz");
            if (Math.abs(f - Number(a.f)) > 0.01) { this.toast("NAV " + n + " didn't change. Check that the radio is on."); } else { this.toast("NAV " + n + " on " + a.id + " " + a.f + (isFinite(crs) ? ", course " + this.deg(crs) : "") + ".", 3000); }
        }, 1500);
    }
    /* The sim's number format for this event isn't documented the same way everywhere, so check the dial and try the other form once. */
    tuneAdf(a) {
        const bcd = (v) => { let r = 0, s = 1; for (let x = Math.round(v); x > 0; x = Math.floor(x / 10)) { r += x % 10 * s; s *= 16; } return r; }, ok = () => Math.abs(this.sim("ADF ACTIVE FREQUENCY:1", "KHz") - Number(a.f)) < 0.6, hz = Number(a.f) * 1000;
        this.send([["K:ADF_COMPLETE_SET", bcd(hz * 10)]]);
        setTimeout(() => { if (ok()) { this.toast("ADF on " + a.id + " " + a.f + ".", 3000); return; } this.send([["K:ADF_COMPLETE_SET", bcd(hz)]]); setTimeout(() => this.toast(ok() ? "ADF on " + a.id + " " + a.f + "." : "The ADF didn't change. Set " + a.f + " by hand.", ok() ? 3000 : 7000), 1200); }, 1200);
    }
    navAct(a) {
        const p = a.split(","), r = this.routePts().pts;
        if (p[0] === "make") { this.makeVor(); }
        else if (p[0] === "choose") { this.choose(p[1]); }
        else if (p[0] === "adf") { const q = r[Number(p[1])]; if (q && q.aid) { this.tuneAdf(q.aid); } }
        else if (p[0] === "edit") { this.edit = !this.edit; this.rowSel = -1; }
        else if (p[0] === "row") { const i = Number(p[1]); this.rowSel = this.rowSel === i ? -1 : i; }
        else if (p[0] === "tune") { this.tuneRow(Number(p[1]), Number(p[2]), r); }
        else if (p[0] === "leg") { this.tuneLeg(r); }
        else if (p[0] === "drop" && this.vr) { this.vr.own = false; this.vr.list = this.vr.list.filter((x) => this.aidKey(x) !== p[1]); }
        else if (p[0] === "gps") { if ((this.sim("GPS DRIVES NAV1", "bool") > 0) !== (p[1] === "1")) { this.send([["K:TOGGLE_GPS_DRIVES_NAV1", 0]]); } }
        else if (p[0] === "pick") {
            const x = this.pick; this.pick = null; if (!x || p[1] === "close") { return; }
            if (p[1] === "adf") { this.tuneAdf(x); } else if (p[1] === "add") { this.addVor(x); } else if (p[1] === "drop") { this.vr.own = false; this.vr.list = this.vr.list.filter((y) => this.aidKey(y) !== this.aidKey(x)); }
            else { const me = this.me(); this.tune(Number(p[1]), x, me ? this.bearing(x, me) + 180 - x.sv : NaN); }
        }
    }
    /* Which station a row tunes: the point itself if it is a VOR, otherwise the closest VOR that can reach it. */
    rowAid(q) {
        if (q.aid && q.aid.v) { return { a: q.aid, self: true }; }
        const k = q.n + q.lat.toFixed(2), c = this.rowC = this.rowC || {}; if (c[k] === undefined) { const n = this.nearAid(q, 130, (x) => x.v && x.k === "D" && this.gc(x, q) <= this.reach(x)); c[k] = n; }
        return c[k] ? { a: c[k].a, nm: c[k].nm, rad: this.bearing(c[k].a, q) - c[k].a.sv } : null;
    }
    tuneRow(n, i, r) {
        const q = r[i], w = q && this.rowAid(q); if (!w) { this.toast("No VOR in range of this point."); return; }
        this.tune(n, w.a, w.self ? (i ? this.leg(r[i - 1], q).inn : this.leg(q, r[1]).out) : q.end ? (i ? this.bearing(w.a, r[i - 1]) + 180 : this.bearing(w.a, r[1])) - w.a.sv : w.rad);
    }
    /* NAV 1 on the station ahead, NAV 2 on the one behind, so the needles hand over mid-leg. */
    tuneLeg(r) {
        const i = this.legNow(r); if (!i) { return; }
        const v = (k) => r[k] && r[k].aid && r[k].aid.v; let f = i; while (f < r.length && !v(f)) { f++; } let b = i - 1; while (b >= 0 && !v(b)) { b--; }
        if (v(f)) { this.tuneRow(1, f, r); } if (v(b)) { this.tune(2, r[b].aid, this.leg(r[b], r[b + 1]).out); }
        /* The ADF takes an NDB at either end of the leg, the one ahead first. */
        const nd = [r[i], r[i - 1]].filter((x) => x && x.aid && !x.aid.v)[0]; if (nd) { this.tuneAdf(nd.aid); }
        if (!v(f) && !v(b) && !nd) { this.toast("No stations on this leg."); }
    }
    /* ----- power settings ----- */
    crzAlt() { const a = this.sim("PRESSURE ALTITUDE", "feet"), c = this.cruise(), i = this.sim("INDICATED ALTITUDE", "feet"); return this.ground() && c > 0 ? c : isFinite(a) ? a : i; }
    powerNow() {
        /* On the ground, takeoff and climb start from the field. Only cruise and descent look at the planned altitude. */
        const o = this.pw, up = !!DC6_FIXED[o.p] || !!DC6_CLIMB[o.p], field = this.ground() && up, plus = !field ? 0 : o.p === "meto" ? 500 : DC6_CLIMB[o.p] ? 1000 : 0, live = field ? Math.max(0, this.sim("PRESSURE ALTITUDE", "feet") || 0) + plus : this.crzAlt(), alt = o.alt !== undefined ? o.alt : isFinite(live) ? Math.max(0, live) : 0, atNow = o.alt === undefined && !this.ground(), oat = this.sim("AMBIENT TEMPERATURE", "celsius"), cv = this.sim("RECIP CARBURETOR TEMPERATURE:1", "celsius");
        const here = this.sim("PRESSURE ALTITUDE", "feet"), off = isFinite(oat) && isFinite(here) ? oat - (15 - 0.00198 * here) : 0, air = 15 - 0.00198 * alt + Math.max(-30, Math.min(30, off));
        const cat = o.cat !== undefined ? o.cat : atNow && isFinite(cv) && Math.abs(cv) > 0.01 ? cv : air;
        return { alt: alt, cat: cat, src: o.alt !== undefined ? "typed" : this.ground() ? (!field && this.cruise() > 0 ? "planned" : plus ? "above field" : "field") : "now", csrc: o.cat !== undefined ? "typed" : atNow && isFinite(cv) && Math.abs(cv) > 0.01 ? "now" : "estimated" };
    }
    bhp(i) { return this.sim("RECIP ENG BRAKE POWER:" + i, "foot pounds per second") / 550; }
    powerAct(a) {
        const o = this.pw, ask = (t, k, lo, hi) => this.keyboard(t, "", 5, "sign", (v) => { const x = Number(v); if (v === "") { delete o[k]; } else if (x >= lo && x <= hi) { o[k] = x; } else { this.toast("That value doesn't look right."); } });
        if (a === "alt") { ask("Altitude in feet", "alt", 0, 25000); } else if (a === "cat") { ask("Carburetor air temperature in C", "cat", -40, 50); } else if (a === "live") { this.pw = { p: "1100", auto: true }; } else { o.p = a === "to" ? this.toPower().m : a; o.auto = false; }
    }
    /* Which part of the flight this is. A change in the air has to last a few seconds, so a bump doesn't swap the page. */
    powerPhase() {
        const x = this.phaseNow(), t = Date.now(), a = this.phA; if (!a || this.ground() || a.g || t - a.seen > 5000) { this.phA = { p: x, seen: t, g: this.ground() }; return x; }
        a.seen = t; if (x === a.p) { a.to = 0; return x; } if (a.nx !== x || !a.to) { a.nx = x; a.to = t; } if (t - a.to >= 3000) { a.p = x; a.to = 0; } return a.p;
    }
    phaseNow() {
        const h = this.sim("PLANE ALT ABOVE GROUND", "feet"), vs = this.sim("VERTICAL SPEED", "feet per minute") || 0, max = (n, u) => [1, 2, 3, 4].reduce((m, i) => Math.max(m, this.sim(n + ":" + i, u) || 0), 0), off = this.lg && this.lg.off ? this.clock() - this.lg.off : 1e9, to = this.ground() || !this.toM ? this.toM = this.toPower().m : this.toM;
        if (this.ground()) { const q = max("GENERAL ENG RPM", "rpm"), mp = max("RECIP ENG MANIFOLD PRESSURE", "inHg"); return q > 2300 && mp > 35 ? to : q > 1500 && !(this.sim("GROUND VELOCITY", "knots") > 5) ? "run" : "warm"; }
        /* As the takeoff pattern has it: takeoff power until gear and flaps are up, METO to 500 ft and 140 kt, then climb power. */
        if (off < 100 && h < 1500 && (this.sim("GEAR HANDLE POSITION", "bool") > 0 || this.sim("FLAPS HANDLE INDEX", "number") > 0)) { return to; } if (off < 240 && h < 1500 && (h < 500 || this.sim("AIRSPEED INDICATED", "knots") < 138)) { return "meto"; } if (vs > 250) { return "c14"; }
        const l = this.left(); if (h < 6000 && (this.sim("GEAR HANDLE POSITION", "bool") > 0 || off > 180 && l && l.nm < 12)) { return "app"; }
        return vs < -300 ? "desc" : this.mode() === "own" ? this.fp.p : "1100";
    }
    pPower(p) {
        const o = this.pw; if (o.auto) { o.p = this.powerPhase(); }
        this.head(p, o.auto && o.alt === undefined && o.cat === undefined ? [this.box(DC6_ST.good, "", "Follows your flight")] : [this.btn("Automatic", "pw:live")]);
        /* First the part of the flight, then only that part's choices. */
        const top = this.box("position:absolute;left:0;right:0;top:114px;display:flex;align-items:center"), ph = DC6_PHASES.filter((x) => x[2].some((y) => y[0] === o.p))[0]; p.appendChild(top);
        DC6_PHASES.forEach((x) => { const b = this.btn(x[0], "pw:" + (x[1] === "wet" ? "to" : x[1]), x === ph ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0;font-size:34px" + (x === DC6_PHASES[0] ? "" : ";margin-left:12px"); b.setAttribute("data-fix", "1"); top.appendChild(b); });
        const two = ph[2].length > 1, y = two ? 334 : 230; if (two) { const sub = this.box("position:absolute;left:0;right:0;top:218px;display:flex;align-items:center"); p.appendChild(sub); ph[2].forEach((x, i) => { const b = this.btn(x[1], "pw:" + x[0], o.p === x[0] ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0;font-size:34px" + (i ? ";margin-left:12px" : ""); b.setAttribute("data-fix", "1"); sub.appendChild(b); }); }
        const n = this.powerNow(), t = dc6Power(this.pw.p, n.alt, n.cat), w = this.weights(), L = this.box("position:absolute;left:0;top:" + y + "px;width:640px"), R = this.box("position:absolute;left:692px;right:0;top:" + y + "px;bottom:0"); dc6Add(p, L, R);
        const row = (k, v, s, act) => L.appendChild(dc6Add(this.box("display:flex;align-items:center;height:82px;border-bottom:2px solid #a9abaa", "", null, act), this.box("width:270px;font-size:38px", "", k), this.box("flex:1 1 auto;font-size:42px;white-space:nowrap", "x-t", v), this.box(DC6_ST.side, "x-mut", s || "")));
        const fix = !!DC6_FIXED[o.p] && !/^(wet|dry)$/.test(o.p); L.appendChild(dc6El("x-sec", fix ? "Conditions" : "Conditions, tap to change")); if (!fix) { row("Altitude", dc6Thousands(n.alt) + " ft", n.src, "pw:alt"); row("Carburetor air", Math.round(n.cat) + " C", n.csrc, "pw:cat"); } row("Weight", this.wt(w.gross), "now");
        const s = dc6El("x-sec", "Set up and expect"); s.style.marginTop = "24px"; L.appendChild(s);
        if (t.err) { R.appendChild(this.box("font-size:44px;line-height:60px", "", t.err)); return; }
        const su = DC6_SETUP[o.p] || ["Auto lean", "Closed", 232, ""], sp = dc6PowerSpeed(o.p, n.alt, w.gross), fl = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), h = fl / (4 * t.ff);
        row("Supercharger", t.high ? "High" : "Low"); row("Mixture", su[0]); row("Cowl flaps", su[1]); if (su[2]) { row("Cylinder heads", su[2] + " C", "at most"); }
        if (sp) { row("Airspeed", sp.ias + " kt", "true " + sp.tas); } else if (su[3]) { row("Airspeed", su[3]); } if (t.ff && !t.limit && o.p !== "run") { if (h > 0 && h < 40) { row("Fuel lasts", this.hm(h * 3600), this.wt(4 * t.ff) + "/h"); } else { row("Fuel flow", this.wt(4 * t.ff) + "/h"); } }
        /* target against the four engines */
        const cols = this.box("display:flex;height:64px;line-height:58px;border-bottom:6px solid #212326;font-size:33px;font-weight:700;color:#3e4044"); ["", t.limit ? "At most" : "Set", "1", "2", "3", "4"].forEach((x, i) => cols.appendChild(this.box(i ? "flex:" + (i === 1 ? 1.35 : 1) + " 1 0;text-align:center" : "width:300px", "", x))); R.appendChild(cols);
        const run = !this.ground() || [1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300);
        const line = (k, set, f, tol, dp, hi) => {
            const r = this.box("display:flex;align-items:center;height:150px;border-bottom:2px solid #a9abaa"); r.appendChild(this.box("width:300px;font-size:40px;font-weight:600;line-height:46px", "", k)); r.appendChild(this.box("flex:1.35 1 0;text-align:center;font-size:72px", "x-t", set === null ? "--" : set.toFixed(dp)));
            [1, 2, 3, 4].forEach((i) => { const v = f(i), ok = set !== null && !t.limit && Math.abs(v - set) <= tol, over = set !== null && hi && v > set + tol; r.appendChild(this.box("flex:1 1 0;text-align:center;font-size:44px;height:92px;line-height:88px;margin-left:12px;border-radius:8px;border:4px solid " + (!run || !isFinite(v) ? "#a9abaa" : ok ? "#3b45b4" : over ? "#b32f35" : "#a9abaa") + (ok && run ? ";background:#3b45b4;color:#fff" : over && run ? ";color:#b32f35" : ""), "x-t", run && isFinite(v) ? v.toFixed(dp) : "--")); }); R.appendChild(r);
        };
        const kg = this.units === "kg" ? KG_PER_LB : 1;
        line("RPM", t.rpm, (i) => this.sim("GENERAL ENG RPM:" + i, "rpm"), 40, 0, true);
        line("BMEP, psi", t.bmep, (i) => { const q = this.sim("GENERAL ENG RPM:" + i, "rpm"); return q > 300 ? 283 * this.bhp(i) / q : NaN; }, 4, 0, true);
        line("Manifold, inHg", t.map, (i) => this.sim("RECIP ENG MANIFOLD PRESSURE:" + i, "inHg"), 1, 1, true);
        line("Fuel flow, " + this.units + "/h", t.ff ? t.ff * kg : null, (i) => this.gaugeFlow(i) * kg, 40 * kg, 0, false);
        const warn = (x) => R.appendChild(this.box("font-size:36px;line-height:46px;margin-top:18px;font-weight:600;color:#b32f35", "", x));
        if (t.high && n.cat > 15) { warn("Carburetor air is too warm for high supercharger. Keep it at 15 C or less, or stay in low."); } else if (!t.high && n.cat > 40) { warn("Carburetor air is over 40 C. Set carburetor heat to cold."); }
        if (DC6_CRZ[o.p] && !sp) { warn("Too heavy to cruise here on this power. Go lower or use more power."); }
        if (DC6_CLIMB[o.p] && o.p !== "meto" && t.rpm > 2450 && w.gross > 80000) { warn("Over " + this.wt(80000) + ", don't stay above 2,450 RPM for long."); }
        R.appendChild(this.box("font-size:34px;line-height:46px;margin-top:22px", "", (t.how || "Set RPM first, then the throttles until BMEP matches. Manifold pressure is a guide, within about 1 inch.") + (t.note ? " " + t.note : "") + (t.next ? " " + t.next : "")));
    }

    /* ----- fuel in flight ----- */
    /* The aircraft burns more than the sim's own fuel flow above 2,125 RPM, and 5% more in high supercharger. The needles show it without that 5%, and differ a little per engine. */
    burn(i, needle) { const q = this.sim("GENERAL ENG RPM:" + i, "rpm") || 0, f = this.sim("RECIP ENG FUEL FLOW:" + i, "pounds per hour") || this.sim("ENG FUEL FLOW PPH:" + i, "pounds per hour") || 0; return f * (q > 2425 ? 1 + (q - 1800) / 1600 : q > 2125 ? 1 + (q - 2100) / 780 : 1) * (!needle && this.L("dc6_128" + i + "_obj") === 1 ? 1.05 : 1); }
    gaugeFlow(i) { const g = this.L("dc6_" + (328 + i) + "_obj") * 10; return g > 0 ? g : this.burn(i, true); }
    flow() { return [1, 2, 3, 4].reduce((s, i) => s + this.burn(i), 0); }
    /* Mains for takeoff, climb and landing; alternates in cruise; the two inner alternates then feed both engines on their side. */
    fuelPlan() {
        const q = DC6_TANKS.map((t, i) => this.tankLb(i)), sel = [520, 521, 522, 523].map((n) => this.L("dc6_" + n + "_obj")), x = [this.L("dc6_539_obj"), this.L("dc6_540_obj")], vs = this.sim("VERTICAL SPEED", "feet per minute") || 0, l = this.left(), alt = this.sim("PLANE ALT ABOVE GROUND", "feet"), m0 = this.lg && this.lg.mains;
        const burnt = m0 ? Math.min(m0[0] - q[0], m0[1] - q[1], m0[2] - q[2], m0[3] - q[3]) : 0, low = this.ground() || alt < 3000 || (l && l.nm < 40 && vs < 200) || vs < -400, climb = !low && vs > 300 && burnt < 440, A = q.slice(4), r = (sel_, x_, why) => ({ sel: sel_, x: x_, why: why });
        let w;
        if (low || climb) { w = r([2, 2, 2, 2], [2, 2], climb ? "Climb on the main tanks. Change over at the top of climb." : "Use the main tanks for takeoff, landing and low flying."); }
        else if (Math.min(A[0], A[1], A[2], A[3]) > 60) { w = r([1, 1, 1, 1], [2, 2], "Cruise on the alternate tanks, each feeding its own engine."); }
        else if (Math.min(A[1], A[2]) > 60) { w = r([0, 1, 1, 0], [1, 1], "The outer alternates are used up. Feed each side from its inner alternate. Set the crossfeed first, then turn tanks 1 and 4 off."); }
        else { w = r([2, 2, 2, 2], [2, 2], "The alternates are used up. Set all four to main first, then the crossfeed off."); }
        w.now = { sel: sel, x: x }; w.q = q; w.ok = sel.every((s, i) => s === w.sel[i]) && x.every((s, i) => s === w.x[i]); return w;
    }
    /* Minutes left in the tank each engine is drawing from. */
    tankMins(w, i) { const s = w.now.sel[i], f = this.burn(i + 1); if (!(f > 50) || !s) { return NaN; } const both = w.now.x[i < 2 ? 0 : 1] === 1 && !w.now.sel[[1, 0, 3, 2][i]] ? 2 : 1; return w.q[s === 2 ? i : i + 4] / (f * both) * 60; }
    /* what will be left at the arrival, for every page that shows it */
    landFuel() { const lw = this.landLb(), W = this.weights(), l = this.left(), f = this.flow(), g = this.sim("GROUND VELOCITY", "knots"); return this.ground() || !(g > 60) ? NaN : isFinite(lw) ? lw - (W.gross - W.fuel) : l && f > 100 ? W.fuel - f * l.nm / g : NaN; }
    pFuelF(p) {
        this.head(p, this.unitBtns());
        const fl = this.flow(), tot = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), gs = this.sim("GROUND VELOCITY", "knots"), h = fl > 100 ? tot / fl : NaN, fly = !this.ground() && gs > 60, at = this.landFuel(), w = this.fuelPlan();
        const top = this.box(DC6_ST.band); p.appendChild(top);
        [["Fuel on board", this.wt(tot)], ["Flow", isFinite(h) ? this.wt(fl) + "/h" : "--"], ["Lasts", isFinite(h) ? this.hm(h * 3600) : "--"], ["Range", fly && isFinite(h) ? dc6Thousands(h * gs) + " nm" : "--"], ["At " + (this.arr() || "arrival"), isFinite(at) ? this.wt(Math.max(0, at)) : "--", isFinite(at) && at < fl * 0.75]].forEach((x, i) => top.appendChild(dc6Add(this.box("flex:1 1 0;padding:16px 24px" + (i ? ";margin-left:16px" : ""), "x-card"), this.box(DC6_ST.cap, "", x[0]), this.box("font-size:52px;line-height:76px;white-space:nowrap" + (x[2] ? ";color:#b32f35" : ""), "x-t", x[1]))));
        const g = this.box("position:absolute;left:0;top:322px;width:1130px"); p.appendChild(g);
        const names = ["Off", "Alternate", "Main"], line = (c, st, hd) => { const d = this.box("display:flex;align-items:center;" + st); c.forEach((x, i) => { const b = x && x.nodeType ? x : this.box("white-space:nowrap", i && !hd ? "x-t" : "", x); b.style.flex = i ? "1 1 0" : "0 0 150px"; if (i) { b.style.textAlign = "center"; } d.appendChild(b); }); g.appendChild(d); };
        line(["", "Main", "Alternate", "Feeding from", "Set to", "Time left"], "height:58px;font-size:32px;border-bottom:6px solid #212326;font-weight:700;color:#3e4044", true);
        [0, 1, 2, 3].forEach((i) => { const m = this.tankMins(w, i), bad = w.now.sel[i] !== w.sel[i]; const s = this.box("font-size:36px;height:72px;line-height:64px;margin:0 8px;border-radius:8px;font-weight:600;border:4px solid " + (bad ? "#b32f35;background:#b32f35;color:#fff" : "#3b45b4;color:#3b45b4"), "", names[w.sel[i]]); const tl = this.box("font-size:36px" + (m < 10 ? ";color:#b32f35" : ""), "x-t", isFinite(m) ? this.hm(m * 60) : "--"); line(["Tank " + (i + 1), this.wt(w.q[i]), this.wt(w.q[i + 4]), names[w.now.sel[i]] || "--", s, tl], "height:112px;font-size:36px;border-bottom:2px solid #a9abaa"); });
        const xn = (s, v) => ["All engines", "Engines " + s, "Off"][v] || "--";
        [["Crossfeed 1-2", 0, "1-2"], ["Crossfeed 3-4", 1, "3-4"]].forEach((x) => { const bad = w.now.x[x[1]] !== w.x[x[1]], r = this.box("display:flex;height:96px;align-items:center;font-size:38px;border-bottom:2px solid #a9abaa"); dc6Add(r, this.box("flex:1 1 auto;font-weight:600", "", x[0]), this.box("width:330px", "x-t", xn(x[2], w.now.x[x[1]])), this.box("width:360px;text-align:right;font-weight:600;color:" + (bad ? "#b32f35" : "#3b45b4"), "", bad ? "Set to " + xn(x[2], w.x[x[1]]).toLowerCase() : "Correct")); g.appendChild(r); });
        const c = this.box("position:absolute;left:1180px;right:0;top:322px;bottom:0;padding:26px 34px", "x-card"); p.appendChild(c);
        c.appendChild(this.box(DC6_ST.cap2, "", "Fuel selectors")); c.appendChild(this.box("font-size:44px;line-height:58px;margin-top:10px", "", w.why));
        const mins = [0, 1, 2, 3].map((i) => this.tankMins(w, i)).filter((x) => isFinite(x)), mn = Math.min.apply(null, mins.concat([1e9])); if (mn < 10) { c.appendChild(this.box("font-size:40px;line-height:54px;margin-top:24px;font-weight:700;color:#b32f35", "", "A tank in use has under 10 minutes left.")); }
        const ds = this.descent(); if (!ds.err && ds.drop > 300) { const k = this.box("margin-top:34px;padding-top:18px;border-top:2px solid #a9abaa", "", null, "tab:descent"), late = !ds.g && ds.till < -3; dc6Add(k, this.box("font-size:44px;line-height:56px;font-weight:700" + (late ? ";color:#b32f35" : ""), "", "Start down " + Math.round(ds.need) + " nm out"), this.box("font-size:34px;line-height:46px", late ? "" : "x-mut", ds.g ? "Tap for the descent" : late ? "You are past it. Tap for the descent" : ds.till < 1 ? "Now. Tap for the descent" : "In " + Math.round(ds.till) + " nm, " + this.hm(ds.till / ds.gs * 3600) + ". Tap for the descent")); c.appendChild(k); }
        this.stamp(c, w.ok ? "Selectors are correct" : "Change the selectors", !w.ok);
    }

    /* ----- descent ----- */
    descent() {
        const o = this.ds, a = DC6Data.airport(this.arr()), g = this.ground(), alt = g ? this.cruise() : this.sim("INDICATED ALTITUDE", "feet"), el = a ? a.elev : 0, to = o.to !== undefined ? o.to : Math.ceil((el + 1500) / 500) * 500, gs = this.speed(), l = this.left(), drop = alt - to;
        if (!a) { return { err: "Set an arrival airport to plan the descent." }; } if (!(alt > 0)) { return { err: "Waiting for a cruise altitude." }; }
        const mins = Math.max(0, drop) / o.rate, need = mins * gs / 60 + 10, go = l ? l.nm : NaN, till = go - need;
        return { alt: alt, to: to, gs: gs, mins: mins, need: need, go: go, till: till, el: el, drop: drop, must: go > 10 ? Math.max(0, drop) / ((go - 10) / gs * 60) : NaN, g: g };
    }
    descentAct(a) {
        const o = this.ds; if (Number(a)) { o.rate = Number(a); } else if (a === "to") { this.keyboard("Altitude to level at, in feet", "", 5, "num", (v) => { const x = Number(v); if (v === "") { delete o.to; } else if (x >= 0 && x <= 20000) { o.to = x; } else { this.toast("That value doesn't look right."); } }); }
    }
    /* The way down from the side: cruise, the slope, the level part and the runway, with the aircraft where it is now. */
    sideView(L, d) {
        const W = 930, H = 300, base = 236, top = 60, span = Math.max(d.need * 1.35, d.g || !isFinite(d.go) ? 0 : Math.min(d.go * 1.05, d.need * 2.2), 30), X = (nm) => W - 70 - nm / span * (W - 110), Y = (ft) => base - Math.max(0, Math.min(1.15, (ft - d.el) / Math.max(1000, d.alt - d.el))) * (base - top), f = (v) => v.toFixed(1), ink = this.ink("#212326"), t = (x, y, s, a) => '<text x="' + f(x) + '" y="' + y + '" style="font-family:Paper;font-size:30px;font-weight:700;fill:' + ink + ";text-anchor:" + a + '">' + s + "</text>";
        const x1 = X(d.need), x2 = X(10), me = d.g || !isFinite(d.go) || d.go > span ? null : [X(d.go), Y(this.sim("INDICATED ALTITUDE", "feet"))], late = !d.g && d.till < -3 && d.drop >= 300;
        L.appendChild(dc6Add(this.box("position:relative;height:" + H + "px;margin-top:16px"), this.svg(0, 0, W, H, "", '<path d="M0 ' + base + " H" + W + '" style="fill:none;stroke:' + ink + ';stroke-width:4"/><path d="M' + f(x1) + " " + f(Y(d.alt)) + " L" + f(x2) + " " + f(Y(d.to)) + " L" + f(X(0)) + " " + base + " L" + f(x1) + " " + base + ' Z" style="fill:' + (this.dark ? "#2d3050" : "#c9cdeb") + '"/>' + this.line_("M8 " + f(Y(d.alt)) + " H" + f(x1), "#8d9092", 4) + this.line_("M" + f(x1) + " " + f(Y(d.alt)) + " L" + f(x2) + " " + f(Y(d.to)) + " L" + f(X(0)) + " " + base, "#3b45b4", 7) + this.line_("M" + f(x1) + " " + f(Y(d.alt)) + " V" + base, "#8d9092", 3) +
            '<rect x="' + f(X(0) - 4) + '" y="' + (base - 6) + '" width="60" height="12" rx="3" style="fill:' + ink + '"/>' + (me ? '<circle cx="' + f(me[0]) + '" cy="' + f(me[1]) + '" r="15" style="fill:' + (late ? "#b32f35" : "#e0b020") + ";stroke:" + ink + ';stroke-width:4"/>' : "") + t(x1, Y(d.alt) - 22, "Start down", "middle") + t(x1, base + 40, Math.round(d.need) + " nm", "middle") + (x2 - x1 > 190 && X(0) - x2 > 150 ? t(x2, base + 40, "10 nm", "middle") : "") + t(W, base + 40, this.arr(), "end"))));
    }
    pDescent(p) {
        const d = this.descent(), o = this.ds; this.head(p);
        if (d.err) { p.appendChild(this.box("position:absolute;left:0;top:140px;font-size:44px", "", d.err)); if (!this.arr()) { const b = this.btn("Set up flight", "tab:summary", "dk"); b.style.cssText = "position:absolute;left:0;top:230px"; p.appendChild(b); } return; }
        const L = this.box("position:absolute;left:0;top:114px;width:930px"), R = this.box("position:absolute;left:986px;right:0;top:114px;bottom:0;padding:26px 36px", "x-card"); dc6Add(p, L, R);
        const c = (t, v, bad) => { const x = this.box("padding:12px 34px;margin-bottom:14px", "x-card"); dc6Add(x, this.box(DC6_ST.cap2, "", t), this.box("font-size:80px;line-height:92px;white-space:nowrap" + (bad ? ";color:#b32f35" : ""), "x-t", v)); L.appendChild(x); return x; };
        c("Start down", Math.round(d.need) + " nm out");
        if (!d.g) { const late = d.till < -3; c(d.drop < 300 ? "Descent" : late ? "Late, needs" : "Start in", d.drop < 300 ? "Done" : late ? (isFinite(d.must) ? dc6Thousands(Math.ceil(d.must / 50) * 50) + " ft/min" : "--") : d.till < 1 ? "Now" : Math.round(d.till) + " nm, " + this.hm(d.till / d.gs * 3600), late && d.drop >= 300); }
        const rb = this.box("display:flex;margin-bottom:4px"); [300, 500, 700].forEach((r, i) => { const b = this.btn(r + " ft/min", "ds:" + r, o.rate === r ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0;font-size:34px" + (i ? ";margin-left:14px" : ""); rb.appendChild(b); }); L.appendChild(rb);
        const s = this.box(""); L.appendChild(s); [["From", dc6Thousands(d.alt) + " ft"], ["Level at, 10 nm out", dc6Thousands(d.to) + " ft", "ds:to"], ["Takes", this.hm(d.mins * 60)], ["Ground speed", Math.round(d.gs) + " kt"], [this.arr() + " elevation", dc6Thousands(d.el) + " ft"]].forEach((x) => { const k = this.kv(x[0] + (x[2] ? " (tap to change)" : ""), x[1], x[2]); s.appendChild(k); });
        this.sideView(L, d);
        /* cabin: what the pressure system can hold at each height */
        const cab = (a) => dc6Interp([9000, 10000, 15000, 20000, 25000], [0, 800, 4500, 8000, 11300], a), ca = this.sim("PRESSURIZATION CABIN ALTITUDE", "feet");
        R.appendChild(dc6El("x-sec", "Cabin pressure")); R.appendChild(this.kv("Cabin now", d.g ? "On the ground" : isFinite(ca) ? dc6Thousands(ca) + " ft" : "--")); R.appendChild(this.kv("Lowest cabin at " + dc6Thousands(Math.round(d.alt / 100) * 100) + " ft", dc6Thousands(Math.max(0, cab(d.alt))) + " ft"));
        const h = dc6El("x-sec", "Before you start down"); h.style.marginTop = "40px"; R.appendChild(h);
        ["Set the cabin start marker to " + dc6Thousands(Math.ceil(d.el / 100) * 100) + " ft, before descending.", "Fuel selectors to main, crossfeed off.", "Superchargers low, below 12,000 ft.", "Hydraulic bypass on, lever down.", "Cabin pressure difference under 1.8 psi to land."].forEach((t, i) => R.appendChild(dc6Add(this.box("display:flex;padding:18px 0;border-bottom:2px solid #a9abaa;font-size:38px;line-height:50px"), this.box("width:56px;font-weight:700;color:#3e4044", "", String(i + 1)), this.box("flex:1 1 0", "", t))));
    }

    /* ----- flight log: kept by the tablet, saved with the settings ----- */
    clock() { const t = this.sim("E:ABSOLUTE TIME", "seconds"); return t > 1e6 ? t : Date.now() / 1000; }
    track() {
        const now = Date.now(); if (now - (this.trkAt || 0) < 100) { return; } this.trkAt = now; this.livLook(now);
        if (this.logDirty && now - this.logDirty > 30000) { this.logDirty = DC6Store.set(this.logKey(), JSON.stringify(this.logs)) ? 0 : now; }
        const g = this.ground(), gs = this.sim("GROUND VELOCITY", "knots") || 0, f = this.lg, t = this.clock(), fuel = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds");
        if (!g) { this.vsAir = this.sim("VERTICAL SPEED", "feet per minute"); }
        if (this.sim("IS SLEW ACTIVE", "bool") > 0) { this.lg = null; return; }
        if (!f) {
            const near = () => { const a = this.sim("PLANE LATITUDE", "degree latitude"), o = this.sim("PLANE LONGITUDE", "degree longitude"), x = DC6Data.nearest(a, o, 5); return x ? x.icao : ""; };
            if (g && gs > 3 && [1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300)) { this.flown = false; this.sum = null; this.lg = { dep: near(), out: t, fuel: fuel }; } else if (!g && gs > 80) { this.lg = { dep: "", out: t, off: t, fuel: fuel, mains: [0, 1, 2, 3].map((i) => this.tankLb(i)) }; } return;
        }
        if (!g && !f.air && gs > 60) { f.air = true; if (!f.off) { f.off = t; } f.mains = f.mains || [0, 1, 2, 3].map((i) => this.tankLb(i)); f.on = 0; }
        if (!g && f.air) { this.hSample(f, now); if (now - (f.nt || 0) > 2000) { f.nt = now; this.nlTrack(t, fuel, f); } }
        if (g && f.air) {
            f.air = false; this.nlEnd(fuel); const td = Math.abs(this.sim("PLANE TOUCHDOWN NORMAL VELOCITY", "feet per second")) * 60, r = td > 5 && td < 3000 ? td : Math.abs(this.vsAir || 0); f.rate = f.last && t - f.last < 60 ? Math.max(f.rate, r) : r; f.last = t; f.on = t; this.next = 0;
        }
        if (g && f.on && gs < 1 && (this.sim("BRAKE PARKING INDICATOR", "bool") > 0 || ![1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 100))) {
            if (!f.stop) { f.stop = now; return; } if (now - f.stop < 3000) { return; }
            this.lg = null; if (f.on - f.off < 60) { return; }
            const a = DC6Data.nearest(this.sim("PLANE LATITUDE", "degree latitude"), this.sim("PLANE LONGITUDE", "degree longitude"), 5), D = DC6Data.airport(f.dep), two = (x) => ("0" + x).slice(-2), y = this.sim("E:ZULU YEAR", "number"), date = y > 1900 ? y + "-" + two(this.sim("E:ZULU MONTH OF YEAR", "number")) + "-" + two(this.sim("E:ZULU DAY OF MONTH", "number")) : new Date().toISOString().slice(0, 10);
            this.logs = [[date, f.dep, a ? a.icao : "", Math.round(t - f.out), Math.round(f.on - f.off), Math.round(Math.max(0, f.fuel - fuel)), Math.round(f.rate), a && D ? Math.round(this.gc(a, D)) : 0]].concat(this.logs).slice(0, 60); this.sum = this.logs[0]; this.flown = true; this.hSave(f, date);
            this.logDirty = DC6Store.set(this.logKey(), JSON.stringify(this.logs)) ? 0 : now; this.next = 0;
        } else { f.stop = 0; }
    }
    /* the flight log and the engine history belong to the livery. Its name can come a little after the tablet starts */
    livery() { for (const k of ["LIVERY NAME", "LIVERY FOLDER", "TITLE"]) { let v = ""; try { v = String(SimVar.GetSimVarValue(k, "string") || "").trim().toLowerCase(); } catch (e) { /* not known */ } if (v) { return k + ":" + v; } } return ""; }
    livTag() { let h = 5381; const t = this.livery(); for (let i = 0; i < t.length; i++) { h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; } return h.toString(36); }
    logKey() { return "LOG_" + this.livTag(); }
    /* looked at every five seconds: another livery means its own log, and a tablet that starts again, empty */
    livLook(now) {
        if (now - (this.livAt || 0) < 5000) { return; } this.livAt = now; const v = this.livery(), o = this.livWas; if (!v) { return; }
        if (!o || o.split(":")[0] !== v.split(":")[0]) { this.livWas = v; if (this.logFor !== this.logKey()) { this.logs = []; this.hFor = ""; this.logRead(); } return; }
        if (o === v) { this.livN = 0; return; } this.livN = (this.livN || 0) + 1; if (this.livN > 1) { this.livWas = v; this.logDirty = 0; window.location.reload(); }
    }
    logRead() { const v = DC6Store.get(this.logFor = this.logKey()); this.next = 0; if (!v) { return; } try { const l = JSON.parse(v); if (Array.isArray(l)) { this.logs = this.logs.concat(l.filter((x) => !this.logs.some((y) => JSON.stringify(y) === JSON.stringify(x)))).slice(0, 60); this.next = 0; } } catch (e) { /* start afresh */ } }
    landWord(r) { return r < 150 ? "smooth" : r < 300 ? "normal" : r < 700 ? "firm" : "hard"; }
    pLog(p) {
        const l = this.logs, f = this.lg, sum = (i) => l.reduce((s, x) => s + (x[i] || 0), 0), tab = this.logTab; this.head(p, l.length ? [this.btn("Clear log", "logclear")] : []);
        const top = this.box("position:absolute;left:0;right:0;top:114px;height:166px;display:flex"), best = l.length ? Math.min.apply(null, l.map((x) => x[6])) : NaN; p.appendChild(top);
        [["Flights", String(l.length)], ["Block time", this.hm(sum(3))], ["Distance", dc6Thousands(sum(7)) + " nm"], ["Fuel used", this.wt(sum(5))], ["Best landing", isFinite(best) ? best + " ft/min" : "--"]].forEach((x, i) => top.appendChild(dc6Add(this.box("flex:1 1 0;padding:14px 24px" + (i ? ";margin-left:16px" : ""), "x-card"), this.box(DC6_ST.cap, "", x[0]), this.box("font-size:46px;line-height:70px;white-space:nowrap", "x-t", x[1]))));
        const tb = this.box("position:absolute;left:0;right:0;top:300px;display:flex"); [["flights", "Flights"], ["routes", "Routes"], ["land", "Best landings"]].forEach((x, i) => { const b = this.btn(x[1], "logtab:" + x[0], tab === x[0] ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0;font-size:34px" + (i ? ";margin-left:14px" : ""); tb.appendChild(b); }); p.appendChild(tb);
        const W = tab === "routes" ? [1.6, 0.8, 1.1, 1.1, 1.3, 1.7] : tab === "land" ? [0.5, 1.9, 1.3, 1.4] : [1.2, 1.3, 0.9, 0.9, 0.9, 1.1, 1.6], tr = (c, hd) => { const d = this.box("display:flex;align-items:center;height:" + (hd ? 56 : 84) + "px;padding:0 10px;border-bottom:" + (hd ? "6px solid #212326;font-size:32px;font-weight:700;color:#3e4044" : "2px solid #a9abaa;font-size:36px")); c.forEach((x, i) => d.appendChild(this.box("flex:" + W[i] + " 1 0;white-space:nowrap", hd ? "" : "x-t", x))); return d; }, ld = (r) => r + " ft/min, " + this.landWord(r), rt = (x) => (x[1] || "----") + " " + (x[2] || "----");
        const hd = tr(tab === "routes" ? ["Route", "Flights", "Average block", "Total block", "Total fuel", "Average landing"] : tab === "land" ? ["", "Landing", "Flight", "Date"] : ["Date", "Flight", "Block", "Air", "Distance", "Fuel", "Landing"], true); hd.style.cssText += ";position:absolute;left:0;right:0;top:408px"; p.appendChild(hd);
        if (!l.length) { p.appendChild(this.box("position:absolute;left:0;top:496px;font-size:40px", "x-mut", (f ? "Recording this flight, " + this.hm(this.clock() - f.out) + " so far. " : "") + "Each flight is added when you park.")); return; }
        const a = this.box("top:464px;bottom:0", "x-scroll"); a.id = "xScroll"; a.setAttribute("data-drag", "log" + tab); p.appendChild(a);
        if (tab === "routes") { const g = {}; l.forEach((x) => { const k = rt(x), o = g[k] = g[k] || { k: k, n: 0, b: 0, f: 0, r: 0 }; o.n++; o.b += x[3]; o.f += x[5]; o.r += x[6]; }); Object.keys(g).map((k) => g[k]).sort((x, y) => y.n - x.n || y.b - x.b).forEach((o) => a.appendChild(tr([o.k, String(o.n), this.hm(o.b / o.n), this.hm(o.b), this.wt(o.f), ld(Math.round(o.r / o.n))]))); }
        else if (tab === "land") { l.slice().sort((x, y) => x[6] - y[6]).slice(0, 10).forEach((x, i) => a.appendChild(tr([String(i + 1), ld(x[6]), rt(x), x[0]]))); }
        else { l.forEach((x) => a.appendChild(tr([x[0], rt(x), this.hm(x[3]), this.hm(x[4]), x[7] + " nm", this.wt(x[5]), ld(x[6])]))); }
    }

    /* ----- loading speed, for fuel, passengers and cargo: I instant, F fast, R realistic -----
       Fast is about five minutes for a full aircraft, one passenger every four seconds. Realistic is an estimate of a real turnaround:
       100 lb of fuel every three to four seconds, one passenger every twelve, and 20 to 30 minutes for full holds */
    speedRead() { const s = (DC6Store.get("LOADSPEED") || (DC6Store.get("GRADUAL") === "ON" ? "F,F,F" : "I,I,I")).split(","), ok = (x) => /^[IFR]$/.test(x) ? x : "I"; this.spd = { fuel: ok(s[0]), pax: ok(s[1]), cargo: ok(s[2]) }; }
    speedAll() { const s = this.spd; return this.cargoPlane() ? s.fuel === s.cargo ? s.fuel : "" : s.fuel === s.pax && s.pax === s.cargo ? s.fuel : ""; }
    speedAct(a) {
        const p = a.split(","), next = { I: "F", F: "R", R: "I" }, all = p[0] === "all", v = p[1] || next[all ? this.speedAll() || "R" : this.spd[p[0]]], k = all ? ["fuel", "pax", "cargo"] : [p[0]]; k.forEach((x) => { this.spd[x] = v; }); this.save("LOADSPEED", [this.spd.fuel, this.spd.pax, this.spd.cargo].join(","));
        if (!p[1]) { this.menu = "speed"; } if (v !== "I" || !this.slowBusy()) { return; }
        /* what was going slowly and is now instant goes aboard at once */
        const g = this.gr; if (g) { const now = g.items.filter((q) => k.indexOf(q[0][0] === "pax" ? "pax" : "cargo") >= 0); g.items = g.items.filter((q) => now.indexOf(q) < 0); if (!g.items.length) { this.gr = null; } now.forEach((q) => this.putLoad(q[0], q[1], true)); }
        if (k.indexOf("fuel") >= 0 && this.fj && this.fj.slow) { const t = this.fj.total; this.fj = null; this.wishes = {}; setTimeout(() => this.setTotal(t, true), 1200); }
    }
    /* how much goes in every four seconds */
    slowStep(h) { const r = this.spd[h[0] === "pax" ? "pax" : "cargo"] === "R"; return h[0] === "pax" ? r ? 1 / 3 : 1 : h[4] / (!r ? 75 : h[4] > 10000 ? 450 : 300); }
    slowLeft() {
        let s = 0; if (this.gr) { this.gr.items.forEach((q) => { const at = q[2] === undefined ? this.aboard(q[0]) / (q[0][0] === "pax" ? 185 : 1) : q[2]; s = Math.max(s, Math.abs(q[1] - at) / this.slowStep(q[0]) * 4); }); }
        if (this.fj && this.fj.slow) { s = Math.max(s, Math.abs(this.fj.total - this.totalLb()) / 100 * (this.spd.fuel === "R" ? 3.1 : 1.1)); } return s;
    }
    /* loading stops when an engine turns or the aircraft moves */
    slowHalt() {
        if (!this.slowBusy()) { return false; } const eng = [1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300), go = this.sim("GROUND VELOCITY", "knots") > 1; if (!eng && !go && this.ground()) { return false; }
        this.gr = null; if (this.fj && this.fj.slow) { this.fj = null; this.wishes = {}; } this.next = 0; this.toast("Loading has stopped, because " + (eng ? "an engine is running" : "the aircraft is moving") + ". Load again when you are parked.", 15000); return true;
    }
    gradTick() {
        const g = this.gr; if (!g || Date.now() - g.at < 4000) { return; } g.at = Date.now();
        if (this.slowHalt()) { return; }
        g.items = g.items.filter((q) => { const h = q[0], pax = h[0] === "pax", have = pax ? Math.round(this.aboard(h) / 185) : this.aboard(h), at = q[2] === undefined ? Math.min(have, h[4]) : q[2], d = q[1] - at, st = this.slowStep(h); if (Math.abs(d) < (pax ? 0.01 : 0.5) && q[2] !== undefined) { return false; } q[2] = Math.abs(d) <= st ? q[1] : at + st * (d < 0 ? -1 : 1); if (!pax || Math.floor(q[2] + 1e-6) !== q[3]) { q[3] = Math.floor(q[2] + 1e-6); this.putLoad(h, pax ? q[3] : q[2], true); } return true; });
        if (!g.items.length) { this.gr = null; this.next = 0; }
    }
    slowBusy() { return !!this.gr || !!(this.fj && this.fj.slow); }
    slowAct(a) {
        const g = this.gr, t = this.fj && this.fj.slow ? this.fj.total : undefined; this.gr = null; if (t !== undefined) { this.fj = null; this.wishes = {}; }
        if (a === "finish") { if (g) { g.items.forEach((q) => this.putLoad(q[0], q[1], true)); } if (t !== undefined) { setTimeout(() => this.setTotal(t, true), 1200); } }
    }
    slowText() { const o = []; if (this.gr) { this.gr.items.forEach((q) => { const pax = q[0][0] === "pax", v = q[2] === undefined ? 0 : q[2]; o.push(q[0][2] + " " + (pax ? Math.floor(v + 1e-6) + " of " + q[1] : this.wt(v) + " of " + this.wt(q[1]))); }); } if (this.fj && this.fj.slow) { o.push("Fuel " + this.wt(this.totalLb()) + " of " + this.wt(this.fj.total)); } const m = Math.ceil(this.slowLeft() / 60); return o.join(".  ") + (o.length ? ".  " + (m <= 1 ? "Under a minute" : m + " min") + " left" : ""); }

    /* ----- day and night ----- */
    isNight() { if (this.theme !== "AUTO") { return this.theme === "NIGHT"; } const t = this.sim("E:TIME OF DAY", "enum"); return t === 3; }
    themeCheck() { const n = this.isNight(); if (n === this.dark) { return; } this.dark = n; this.rootClass(); this.drawn = null; this.html = ""; this.fresh = true; this.render(); this.renderKb(); }
    ink(c) { return this.dark ? DC6_NIGHT[c] || c : c; }
    paintNight(n) { const l = n.querySelectorAll("[style]"); for (let i = 0; i < l.length; i++) { const s = l[i].getAttribute("style"), r = dc6NightText(s); if (r !== s) { l[i].setAttribute("style", r); } } const own = n.getAttribute("style"); if (own) { n.setAttribute("style", dc6NightText(own)); } }

    /* Changes only what differs, so a live page isn't rebuilt under your finger. */
    morph(a, b) {
        if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
        if (a.nodeType === 3) { if (a.data !== b.data) { a.data = b.data; } return; }
        if (a.nodeName.toLowerCase() === "svg") { if (a.outerHTML !== b.outerHTML) { a.parentNode.replaceChild(b, a); } return; }
        ["class", "style", "data-act", "data-drag", "id"].forEach((k) => { const v = b.getAttribute(k); if (v !== a.getAttribute(k)) { if (v === null) { a.removeAttribute(k); } else { a.setAttribute(k, v); } } });
        const x = Array.prototype.slice.call(a.childNodes), y = Array.prototype.slice.call(b.childNodes);
        y.forEach((n, i) => { if (x[i]) { this.morph(x[i], n); } else { a.appendChild(n); } }); for (let i = y.length; i < x.length; i++) { a.removeChild(x[i]); }
    }
    /* ----- where the load sits -----
       The aircraft's own list has 12 places: two pilots, seven parts of the cabin, the cabin crew and the two holds.
       PMDG's load commands start at the first place, so everything lands two places off: passengers in the pilots' seats
       and baggage in the rear cabin. The tablet writes the places itself. PMDG's commands do nothing but place weights,
       so none of its own functions are lost. When PMDG loads a saved aircraft, the weights are moved over as well.
       this.wc holds the 12 weights the tablet wants. It is null until the aircraft has been read once, or when the
       sim's list isn't the one above; then loading goes through PMDG's commands as before. */
    corrected() { return !!this.wc; }
    wcRead() { const o = []; for (let i = 1; i <= 12; i++) { o.push(this.sim("PAYLOAD STATION WEIGHT:" + i, "pounds") || 0); } return o; }
    wcFits() { this.arms(); return !this.wcOff && this.sim("PAYLOAD STATION COUNT") === 12 && !this.armC.off; }
    wcCrew() { return this.cargoPlane() ? 0 : 250; }
    /* Passengers take turns over the seven parts of the cabin until a part is full. Main deck cargo spreads evenly. */
    wcCabin(h, x) {
        if (h[0] !== "pax") { return DC6_SEATS.map(() => x / 7); }
        const n = DC6_SEATS.map(() => 0), order = [3, 2, 4, 1, 5, 0, 6]; let left = Math.round(x);
        while (left > 0 && order.some((i) => n[i] < DC6_SEATS[i])) { order.forEach((i) => { if (left > 0 && n[i] < DC6_SEATS[i]) { n[i]++; left--; } }); }
        return n.map((k) => k * 185);
    }
    /* Both pilots weigh 170 lb. PMDG never leaves that in their places, except with all seven parts of its deck at 170. */
    wcOurs(now) { const p = (i) => Math.abs(now[i] - 170) < 1; return p(0) && p(1) && !(p(2) && p(6) && now[7] < 1); }
    /* From PMDG's places to the right ones. */
    wcMove(now) { return [170, 170].concat(now.slice(0, 7), [this.wcCrew(), now[7] + now[8], now[9]]); }
    /* Something else wrote to the places. Take over what PMDG just loaded, and leave any other change alone. */
    wcAdopt(now) {
        const want = this.wc.want, h = this.holds(), moved = (a, b) => now.slice(a, b).some((x, i) => Math.abs(x - want[a + i]) > 2), sum = (a, b) => now.slice(a, b).reduce((x, y) => x + y, 0);
        const cabin = moved(0, 7) && Math.abs(sum(0, 7) - this.wanted(h[1])) <= 20, bags = moved(8, 10) && Math.abs(sum(8, 10) - this.wanted(h[0])) <= 20;
        if (!cabin && !bags) { return now; }
        return [170, 170].concat(cabin ? now.slice(0, 7) : want.slice(2, 9), [this.wcCrew()], bags ? now.slice(8, 10) : want.slice(10, 12));
    }
    /* Shares the baggage between the holds. Half each, as PMDG does, unless that leaves the nose heavy: then just enough
       goes to the rear hold instead, for the fuel aboard now and for empty tanks. Neither hold gets more than it can take. */
    wcTrim(want) {
        const w = want.slice(), bags = w[10] + w[11], cap = this.cargoPlane() ? [2500, 2730] : [4365, 4945]; if (!(bags > 1)) { return w; }
        w[10] = w[11] = bags / 2; let more = 0;
        [false, true].forEach((dry) => {
            const lb = this.sim("EMPTY WEIGHT", "pounds") + w.reduce((x, y) => x + y, 0) + (dry ? 0 : this.totalLb()), short = this.cgLimits(lb)[0] + 0.3 - this.cg(w, dry);
            if (short > 0) { more = Math.max(more, short / 100 * DC6_ARMS.chord * lb / (DC6_ARMS.B[11] - DC6_ARMS.B[10])); }
        });
        w[11] = Math.min(bags, cap[1], Math.max(bags / 2 + Math.ceil(more / 10) * 10, bags - cap[0])); w[10] = bags - w[11]; return w;
    }
    /* Baggage to add, in pounds, until the nose is no longer heavy. NaN when no amount does it. */
    wcAddBags() {
        const c = this.wc.want, had = c[10] + c[11], max = Math.min(this.holds()[0][4], had + DC6_MZFW - this.weights().gross + this.weights().fuel);
        for (let b = had + 50; b <= max; b += 50) { const t = c.slice(); t[10] = t[11] = b / 2; const w = this.wcTrim(t), lb = this.weights().gross + b - had; if (this.cg(w) >= this.cgLimits(lb)[0]) { return b - had; } }
        return NaN;
    }
    /* Fuel moves the balance a little, so the holds are shared again once it has settled. Never after engine start. */
    wcShare(c) {
        const f = this.totalLb(), calm = Math.abs(f - (this.wcFuel || 0)) < 5; this.wcFuel = f;
        if (!calm || c.hands || this.slowBusy() || this.fj || !this.ground() || this.sim("GROUND VELOCITY", "knots") > 1 || [1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300)) { return; }
        const w = this.wcTrim(c.want); if (Math.abs(w[11] - c.want[11]) > 50) { this.wcSend(w); }
    }
    wcSend(list) { const want = this.wcTrim(list); this.wc = { want: want, at: Date.now(), tries: 0 }; this.send(want.map((x, i) => ["PAYLOAD STATION WEIGHT:" + (i + 1), x, "pounds"])); }
    /* Puts one kind of load in its places. Quick taps build on what was asked for last, not on what the sim shows. */
    wcLoad(h, x) {
        const w = this.wc.want.slice();
        if (h[0] === "pax" || h[3] === "MainCargoLBS") { this.wcCabin(h, x).forEach((v, i) => { w[2 + i] = v; }); } else { w[10] = w[11] = x / 2; }
        w[0] = w[1] = 170; w[9] = this.wcCrew(); this.wcSend(w);
    }
    /* A load asked for before the first look at the aircraft: look now. */
    wcReady() { if (!this.wc && this.wcFits()) { const now = this.wcRead(); this.wc = { want: this.wcOurs(now) ? now : this.wcMove(now), at: 0, tries: 0 }; } return !!this.wc; }
    /* Twice a second, also with the tablet switched off, so a saved load is right before the tablet is even opened.
       Only while parked, and only once the weights have stopped changing. */
    wcTick() {
        const t = Date.now(); if (t - (this.wcAt || 0) < 500) { return; } this.wcAt = t;
        if (!this.wcFits()) { this.wc = null; return; }
        /* The sim can say late which of the two aircraft this is. Only the passenger one has cabin crew. */
        const kind = this.cargoPlane(); if (this.wcKind !== kind) { this.wcKind = kind; if (this.wc && this.wc.at && this.wc.want[9] !== this.wcCrew()) { const w = this.wc.want.slice(); w[9] = this.wcCrew(); this.wcSend(w); return; } }
        const now = this.wcRead(), same = (a, b) => !!a && a.every((x, i) => Math.abs(x - b[i]) <= 2), still = same(this.wcLast, now), c = this.wc; this.wcLast = now;
        if (!still) { return; }
        if (!c) {
            if (this.wcOurs(now)) { this.wc = { want: now, at: 0, tries: 0 }; }
            else if (this.ground() && !(this.sim("GROUND VELOCITY", "knots") > 1)) { this.wcSend(this.wcMove(now)); }
            return;
        }
        if (same(c.want, now)) { c.tries = 0; c.seen = true; this.wcShare(c); return; }
        if (t - c.at < 1500 || !this.ground() || this.sim("GROUND VELOCITY", "knots") > 1) { return; }
        /* Our own write hasn't arrived. After three tries the sim won't take it, and PMDG's commands have to do. */
        if (c.at && !c.seen && c.tries < 3) { const n = c.tries + 1, w = this.wcAdopt(now); this.wcSend(w === now ? c.want : w); this.wc.tries = n; return; }
        if (c.at && !c.seen) { this.wcOff = true; this.wc = null; this.next = 0; return; }
        const w = this.wcAdopt(now);
        if (w === now) { this.wc = { want: now, at: 0, tries: 0, hands: true }; } else { this.wcSend(w); }
    }
    /* ----- one route for every page, picked from one list ----- */
    caret() { const c = this.box("display:inline-block;width:26px;height:16px;margin-left:16px"); c.innerHTML = '<svg width="26" height="16" viewBox="0 0 26 16"><path d="M2 2 L13 14 L24 2" style="fill:none;stroke:currentColor;stroke-width:4"/></svg>'; return c; }
    ddBtn(text, menu) { const b = this.btn(text, "menu:" + menu, this.menu === menu ? "open" : ""); b.appendChild(this.caret()); return b; }
    /* A list that drops over the page. Rows are title, detail, action, chosen. */
    menuBox(p, css, rows) {
        const m = this.box("position:absolute;z-index:5;width:760px;" + css, "x-menu");
        rows.forEach((r) => { const d = this.box("display:flex;align-items:center;height:116px;padding:0 28px;border-bottom:2px solid #a9abaa", "", null, r[2]), k = this.box("width:52px;height:52px;margin-right:24px;border-radius:26px;border:4px solid #3b45b4;padding:8px"); if (r[3]) { k.appendChild(this.box("width:28px;height:28px;border-radius:14px;background:#3b45b4")); }
            m.appendChild(dc6Add(d, k, dc6Add(this.box(DC6_ST.grow), this.box(DC6_ST.item, "", r[0]), this.box(DC6_ST.small, "x-mut", r[1])))); });
        p.appendChild(m);
    }
    routeName() { return { sb: "SimBrief", vor: "VOR to VOR", none: "" }[this.navSource()]; }
    /* Without SimBrief the flight is always VOR to VOR, made as soon as both airports are known. */
    autoRoute() {
        const m = this.mode(), key = this.dep() + this.arr(); if (m === "none" || m === "sb" && this.navSrc !== "vor" || this.vr && this.vr.key === key || this.vrTried === key || !this.mapLoad()) { return; }
        this.vrTried = key; this.makeVor(m === "own"); if (m === "own" && this.navSrc === "sb") { this.navSrc = ""; }
    }
    choose(a) { this.navSrc = a; this.edit = false; this.rowSel = -1; this.mapFor = ""; this.vrTried = ""; }
    /* The one thing worth doing next, shown on Home until it is done. */
    nextStep() { if (this.gpsClash()) { return ["Route needs GPS", "tab:summary"]; } if (this.flown) { return ["New flight", "forget"]; } if (this.mode() === "none") { return this.ground() ? ["Set up flight", "tab:summary"] : null; } return this.loadTime() && !this.matched() ? [this.mode() === "own" && !isFinite(this.fp.pax) && !isFinite(this.fp.cargo) ? "Load planned fuel" : "Load the aircraft", "tab:load"] : null; }
    /* Loading is on offer only while parked with the engines off, before the flight. */
    loadTime() { return this.mode() !== "none" && !this.gpsClash() && this.ground() && !this.flown && !(this.lg && this.lg.on) && ![1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300); }
    cruise() { if (this.plan) { return dc6Num((this.plan.general || {}).initial_altitude); } return this.mode() === "own" ? this.planIn().alt : NaN; }
    flightLine() { const m = this.mode(); if (m === "none") { return ""; } const n = this.routeNm(), c = this.cruise(), f = m === "own" && this.ground() ? this.fuelNeed(this.planIn()) : null; return [this.routeName() || "No VORs on the way", isFinite(n) ? dc6Thousands(n) + " nm" : "", c > 0 ? dc6Thousands(c) + " ft" : "", f ? this.hm(f.hr * 3600) : ""].filter((x) => x).join(", "); }
    showMenu(p, css) {
        if (this.menu !== "show") { return; } const s = this.shows;
        this.menuBox(p, css, [["Tracks and distances", "On each leg", "show:trk", s.trk], ["Changeover points", "Where to change to the next VOR", "show:cop", s.cop], ["Airports", "More appear as you zoom in", "show:apt", s.apt], ["VORs", "Tap one to tune it", "show:vor", s.vor], ["NDBs", "Tap one to tune it", "show:ndb", s.ndb]]);
    }
    /* What kind of point it is, in the same colours as the map. */
    aidTag(q, on) {
        const t = q.aid ? q.aid.v ? q.aid.k === "D" ? "VOR DME" : "VOR" : "NDB" : q.end ? "Airport" : "Waypoint", c = on ? "#f3f3f0" : q.aid ? q.aid.v ? "#3b45b4" : "#8a3b6b" : "#55585c";
        return this.box("margin-left:18px;padding:0 14px;height:40px;line-height:34px;font-size:28px;font-weight:700;border:3px solid " + c + ";border-radius:20px;color:" + c, "", t);
    }
    pRoute(p) {
        if (this.gpsClash()) { this.head(p, []); this.pClash(p); return; }
        const now = this.navSource(), r = this.routePts().pts, hb = [];
        if (now === "vor") { hb.push(this.btn(this.edit ? "Done" : "Edit route", "nav:edit", this.edit ? "dk" : "")); } if (this.plan && !this.edit) { hb.push(this.btn(now === "sb" ? "Fly VOR to VOR" : "Use SimBrief route", "nav:choose," + (now === "sb" ? "vor" : "sb"))); } this.head(p, hb);
        const top = this.box(DC6_ST.band); p.appendChild(top);
        [1, 2].forEach((n) => {
            const f = this.sim("NAV ACTIVE FREQUENCY:" + n, "MHz"), id = String(this.sim("NAV IDENT:" + n, "string") || "").trim(), has = this.sim("NAV HAS NAV:" + n, "bool") > 0, dme = this.sim("NAV HAS DME:" + n, "bool") > 0 ? this.sim("NAV DME:" + n, "nautical miles") : NaN;
            const c = this.box("flex:1 1 0;margin-right:20px;padding:12px 24px", "x-card");
            dc6Add(c, this.box("font-size:32px;line-height:40px;font-weight:700;color:#3e4044", "", "NAV " + n + (n === 1 && this.gps() && this.sim("GPS DRIVES NAV1", "bool") > 0 ? ", needle on GPS" : "")), this.box("font-size:50px;line-height:60px;white-space:nowrap", "x-t", (isFinite(f) && f > 100 ? f.toFixed(2) : "--") + (has && id && id !== "NaN" ? " " + id : "")),
                this.box("font-size:33px;line-height:42px;white-space:nowrap", "", "Course " + this.deg(this.sim("NAV OBS:" + n, "degrees") || 0) + (has ? (dme > 0 ? ", " + dme.toFixed(dme < 20 ? 1 : 0) + " nm" : ", receiving") : ", no signal"))); top.appendChild(c);
        });
        const rt = this.box("width:560px"), gps = this.gps(), g = gps && this.sim("GPS DRIVES NAV1", "bool") > 0, tl = this.btn("Tune this leg", "nav:leg", "dk"); tl.style.cssText = gps ? "height:92px" : "height:176px;line-height:166px"; rt.appendChild(tl); top.appendChild(rt);
        if (gps) { const b = this.btn(g ? "Switch needle to VOR" : "Switch needle to GPS", "nav:gps," + (g ? 0 : 1)); b.style.cssText = "height:72px;line-height:62px;font-size:33px;margin-top:12px"; rt.appendChild(b); }
        const w = [0, 210, 170, 210, 200, 360], cell = (i, t, cls, x) => this.box((i ? "width:" + w[i] + "px" : "flex:1 1 auto;overflow:hidden") + ";white-space:nowrap" + (x || ""), cls || "", t);
        const hd = this.box("position:absolute;left:0;right:0;top:306px;height:52px;line-height:48px;display:flex;border-bottom:5px solid #212326;font-size:32px;font-weight:700;color:#3e4044;padding:0 14px");
        ["Point", "Frequency", "Course", "Distance", "Time", ""].forEach((t, i) => hd.appendChild(cell(i, t))); p.appendChild(hd);
        if (now === "none") { p.appendChild(this.box("position:absolute;left:0;top:392px;right:0;font-size:42px;line-height:56px", "", "No VORs or NDBs between these airports, so there is no route to show.")); return; }
        const area = this.box("top:360px;bottom:112px", "x-scroll"), act = this.ground() ? 0 : this.legNow(r), me = this.me(), kt = this.speed(); area.id = "xScroll"; area.setAttribute("data-drag", "route"); let nm = 0;
        r.forEach((q, i) => {
            const l = i ? this.leg(r[i - 1], q) : null, on = i === act && i > 0, a = this.rowAid(q), self = a && a.self, sel = this.rowSel === i, line = this.box("display:flex;align-items:center;height:104px;padding:0 14px;border-bottom:2px solid #a9abaa" + (on ? ";background:#212326;color:#f3f3f0" : sel ? ";background:#f3f3f0" : ""), "", null, "nav:row," + i); if (l) { nm += l.nm; }
            const gap = l ? l.nm - (r[i - 1].aid ? this.reach(r[i - 1].aid) : 0) - (q.aid ? this.reach(q.aid) : 0) : 0, far = now === "vor" && gap > 25;
            const name = this.box(DC6_ST.grow), sub = (far ? "About " + dc6Thousands(gap) + " nm without a signal before this" : self ? q.aid.nm : q.aid ? (q.aid.nm || "Use the ADF") : a ? a.a.id + " " + a.a.f + ", radial " + this.deg(a.rad) + ", " + Math.round(a.nm) + " nm" : q.end ? (DC6Data.airport(q.n) || {}).name || "" : "No VOR in range") + (q.al > 0 ? ", " + dc6Thousands(q.al) + " ft" : "");
            dc6Add(name, dc6Add(this.box("display:flex;align-items:center;font-size:44px;line-height:50px;font-weight:700"), this.box("", "", q.n), this.aidTag(q, on)), this.box("font-size:32px;line-height:38px" + (on ? "" : far ? ";color:#b32f35;font-weight:600" : ";color:#55585c"), "", sub));
            const left = on && me ? this.gc(me, q) : NaN, d = isFinite(left) ? left : l ? l.nm : NaN;
            dc6Add(line, name, cell(1, q.aid ? q.aid.f : "", "x-t", ";font-size:42px"), cell(2, l ? this.deg(l.inn) : "", "x-t", ";font-size:42px"), cell(3, l ? Math.round(d) + (on ? " to go" : " nm") : "", "x-t", ";font-size:" + (on ? 34 : 38) + "px"), cell(4, l ? this.hm(d / kt * 3600) : "", "x-t", ";font-size:34px"));
            const bs = this.box("width:360px;display:flex;justify-content:flex-end"), sm = (t, ac, wd) => { const b = this.btn(t, ac); b.style.cssText = "width:" + wd + "px;padding:0;height:78px;line-height:70px;font-size:33px;margin-left:10px" + (on ? ";border-color:#f3f3f0;background:#212326;color:#f3f3f0" : ""); bs.appendChild(b); };
            if (this.edit && now === "vor") { if (q.aid) { sm("Remove", "nav:drop," + this.aidKey(q.aid), 180); } } else if (sel) { if (q.aid && !q.aid.v) { sm("Tune ADF", "nav:adf," + i, 220); } else if (a) { sm("NAV 1", "nav:tune,1," + i, 160); sm("NAV 2", "nav:tune,2," + i, 160); } else { bs.appendChild(this.box("font-size:32px", "", "Nothing to tune")); } }
            if (!this.edit) { this.copList().filter((c) => c.seg === i).forEach((c) => area.appendChild(this.copLine(c))); }
            area.appendChild(dc6Add(line, bs));
        });
        p.appendChild(area);
        const ft = this.box("position:absolute;left:0;right:0;bottom:0;height:92px;display:flex;align-items:center"), u = this.btn("Up", "scroll:up"), so = this.btn("Start over", "nav:make"), dn = this.btn("Down", "scroll:down"); u.style.width = dn.style.width = "170px"; dn.style.marginLeft = "12px";
        dc6Add(ft, this.box("flex:1 1 auto;font-size:38px;font-weight:600", "", this.edit ? "Tap a VOR or NDB on the map to add it." : r[0].n + " to " + r[r.length - 1].n + ", " + dc6Thousands(nm) + " nm, " + this.hm(nm / kt * 3600) + " at " + Math.round(kt) + " kt" + (this.rowSel < 0 ? ". Tap a point to tune it." : ""))); if (this.edit) { so.style.marginRight = "12px"; ft.appendChild(so); } dc6Add(ft, u, dn); p.appendChild(ft);
    }
    /* Two ways to begin, side by side. Nothing else until one is chosen. */
    startPage(p) {
        const c = (l, n, t, s) => { const x = this.box("position:absolute;top:210px;left:" + l + "px;width:910px;height:620px;padding:40px 44px", "x-card"); dc6Add(x, this.box(DC6_ST.title, "", t), this.box("font-size:38px;line-height:52px;margin:8px 0 40px;height:104px", "x-mut", s)); p.appendChild(x); return x; };
        p.appendChild(this.box("position:absolute;left:0;top:112px;font-size:46px;line-height:64px", "", "How do you want to plan this flight?"));
        const a = c(0, 1, "With SimBrief", this.sbId ? "Loads your latest DC-6 plan: route, passengers, cargo and fuel." : "Add your SimBrief ID in Settings once. The tablet remembers it."), b = c(946, 2, "Without SimBrief", "Pick two airports. The VOR route, altitude and fuel are worked out for you.");
        if (this.planMsg && !this.busy) { const m = a.children[1]; m.textContent = this.planMsg; m.style.color = "#b32f35"; }
        const w = (t, ac, k) => { const x = this.btn(t, ac, k); x.style.cssText = "height:124px;line-height:116px;font-size:46px;margin-bottom:24px"; return x; }, nm = (i) => { const x = DC6Data.airport(i); return i ? i + (x ? ", " + x.name : "") : "choose"; };
        a.appendChild(this.sbId ? w(this.busy ? "Loading" : "Load SimBrief", "load", "dk") : w("Open Settings", "tab:options", "dk"));
        b.appendChild(w("From: " + nm(this.dep()), "wx:dep", this.dep() ? "" : "dk")); b.appendChild(w("To: " + nm(this.arr()), "wx:arr", "dk"));
    }
    /* The flight plan made on the tablet. Everything is filled in; any line can be changed. */
    pOwn(p) {
        if (this.cmp) { this.pBest(p); return; }
        const n = this.planIn(), o = this.fp, A = DC6Data.airport(o.altn || ""), nm = (i) => { const x = DC6Data.airport(i); return x ? x.name : ""; }, vs = this.vr && this.vr.list.length ? this.vr.list.map((a) => a.id).join(", ") : "None on the way", own = ["alt", "wind", "res", "zfw", "altn"].some((k) => o[k] !== undefined) || o.p !== "1100";
        this.head(p, (own ? [this.btn("Automatic", "fp:auto")] : []).concat([this.btn(this.flown ? "New flight" : "Clear flight", "forget", this.flown ? "dk" : "")]));
        const L = this.box("position:absolute;left:0;top:114px;width:1010px"), R = this.box("position:absolute;left:1062px;right:0;top:114px;bottom:0;padding:26px 38px", "x-card"); dc6Add(p, L, R); L.appendChild(dc6El("x-sec", "Flight plan, tap a line to change it"));
        const row = (k, v, s, act) => L.appendChild(dc6Add(this.box(DC6_ST.row, "", null, act), this.box("width:250px;font-size:39px;white-space:nowrap", "", k), this.box("flex:1 1 auto;font-size:42px;white-space:nowrap;overflow:hidden", "x-t", v), this.box(DC6_ST.side, "x-mut", s)));
        row("From", this.dep(), nm(this.dep()).slice(0, 26), "wx:dep"); row("To", this.arr(), nm(this.arr()).slice(0, 26), "wx:arr"); if (!n.air) { if (!this.cargoPlane()) { row("Passengers", isFinite(o.pax) ? String(o.pax) : "Tap to enter", isFinite(o.pax) ? this.wt(o.pax * 185) : "0 to 68", "fp:pax"); } row(this.cargoPlane() ? "Cargo" : "Bags, cargo", isFinite(o.cargo) ? this.wt(o.cargo) : "Tap to enter", "", "fp:cargo"); }
        row("VOR route", vs.length > 26 ? this.vr.list.length + " stations" : vs, dc6Thousands(n.nm) + " nm", "tab:route"); row("Altitude", dc6Thousands(n.alt) + " ft", o.alt !== undefined ? "yours" : "automatic", "cmp:1");
        row("Power", "Cruise " + o.p, { 1000: "saves fuel", 1100: "normal", 1200: "faster" }[o.p], "fp:power"); row("Wind", n.wind ? Math.abs(n.wind) + " kt " + (n.wind < 0 ? "headwind" : "tailwind") : "None", "average", "fp:wind"); row("Alternate", A ? o.altn : "None", A ? dc6Thousands(n.anm) + " nm away" : "optional", "fp:altn"); row("Reserve", n.res + " min", o.res !== undefined ? "yours" : "usual", "fp:res");
        L.appendChild(this.box("font-size:34px;line-height:46px;margin-top:12px;font-weight:600;color:#b32f35", "", "Check that the altitude clears the mountains on your way."));
        const f = n.nm > 0 ? this.fuelNeed(n) : null; if (!f) { R.appendChild(this.box("font-size:42px;line-height:58px", "", "This power doesn't work at that altitude. Tap Altitude and choose another.")); return; }
        const bad = this.fuelBad(n, f), t = this.loadTime();
        dc6Add(R, this.box("font-size:38px;line-height:48px;font-weight:700;color:#3e4044", "", n.air ? "Fuel needed from here" : "Fuel for this flight"), this.box("font-size:104px;line-height:122px;white-space:nowrap", "x-t", this.wt(f.all)));
        [["Trip, " + this.hm(f.hr * 3600), f.trip], ["Alternate", f.altn], ["Reserve", f.res], ["Taxi", f.taxi]].forEach((x) => { if (x[1] > 0) { R.appendChild(this.kv(x[0], this.wt(x[1]))); } }); R.appendChild(this.box("height:26px")); R.appendChild(this.kv("Fuel aboard", this.wt(n.w.fuel))); if (!n.air) { R.appendChild(this.kv("Takeoff weight", this.wt(n.zfw + f.all - f.taxi))); }
        const pc = n.air ? NaN : this.planCg(), lim = this.cgLimits(n.zfw + f.all), off = isFinite(pc) && (pc < lim[0] || pc > lim[1]); if (isFinite(pc)) { const k = this.kv("Balance when loaded", pc.toFixed(1) + "%"); if (off) { k.lastChild.style.color = "#b32f35"; } R.appendChild(k); } R.appendChild(this.kv(n.air ? "Left at landing" : "Landing weight", this.wt(n.air ? n.w.fuel - f.trip : f.land)));
        R.appendChild(this.box("font-size:36px;line-height:50px;margin-top:24px" + (bad || off ? ";font-weight:600;color:#b32f35" : ""), bad || off ? "" : "x-mut", bad ? bad + "." : off ? (pc < lim[0] ? "Nose heavy" : "Tail heavy") + ". The balance must be between " + lim[0].toFixed(0) + " and " + lim[1] + "%." : t && !isFinite(o.pax) && !isFinite(o.cargo) && n.w.people + n.w.cargo < 400 ? "Enter passengers and cargo first. The fuel follows their weight." : "An estimate. Add extra for weather or holding."));
        if (t) { const ok = this.matched(), b = ok ? this.box("", "", "Aircraft is loaded") : this.btn(isFinite(o.pax) || isFinite(o.cargo) ? "Load aircraft" : "Load this fuel", "loadplan", "dk"); b.style.cssText = "position:absolute;left:38px;right:38px;bottom:30px;height:116px;line-height:108px;font-size:44px;text-align:center" + (ok ? ";font-weight:700;color:#3b45b4;border:5px solid #3b45b4" : ""); R.appendChild(b); }
    }
    fuelBad(n, f) { const cap = DC6_TANKS.reduce((x, t, i) => x + this.tankCap(i), 0), tow = n.zfw + f.all - f.taxi; return f.all > cap + 5 ? "More than the tanks hold, " + this.wt(cap) : !n.air && tow > n.w.max ? "Over takeoff weight by " + this.wt(tow - n.w.max) : f.land > DC6_MLW ? "Over landing weight by " + this.wt(f.land - DC6_MLW) : ""; }
    /* Best cruise height: fuel against time, with a real cruise in the middle, above the airports, and on the usual odd or even thousands for the direction. */
    autoAlt(nm, zfw) {
        const D = DC6Data.airport(this.dep()), A = DC6Data.airport(this.arr()); if (!D || !A || !(nm > 0)) { return 10000; } const k = [this.dep(), this.arr(), this.fp.p, this.fp.wind || 0, Math.round(nm / 10), Math.round(zfw / 2000)].join(); if (this.altK === k) { return this.altV; }
        const c = this.bearing(D, A) - this.varAt(D), east = ((c % 360) + 360) % 360 < 180, low = Math.max(D.elev, A.elev) + 3000, by = Math.min(14000, 4000 + nm * 25); let best = 0, v = 1e12;
        for (let a = east ? 5000 : 4000; a <= 20000; a += 2000) { if (a < low || a < by) { continue; } const t = dc6Trip(nm, a, this.fp.p, zfw + 8000, this.fp.wind || 0), cd = a / 700 / 60 * 165 + a / 500 / 60 * 195; if (!t || cd > nm * 0.6 && best) { continue; } const x = t.lb + 1500 * t.hr; if (x < v) { v = x; best = a; } }
        this.altK = k; return this.altV = best || Math.min(20000, Math.ceil(low / 1000) * 1000);
    }

    /* ----- fuel planner and best altitude: the same estimate behind both ----- */
    routeNm() { const r = this.routePts().pts; let n = 0; for (let i = 1; i < r.length; i++) { n += this.gc(r[i - 1], r[i]); } return r.length > 1 ? n * (this.navSource() === "none" ? 1.07 : 1) : NaN; }
    planIn() {
        const o = this.fp, w = this.weights(), air = !this.ground(), l = this.left(), A = DC6Data.airport(this.arr()), nm = air && l ? l.nm : this.routeNm(), ppl = air || this.cargoPlane() || !isFinite(o.pax) ? NaN : o.pax * 185, crg = air || !isFinite(o.cargo) ? NaN : o.cargo, fr = this.cargoPlane(), zfw = o.zfw !== undefined ? o.zfw : w.gross - w.fuel + (isFinite(ppl) ? ppl - w.people : 0) + (isFinite(crg) ? crg - w.cargo - (fr ? w.people : 0) : 0), alt2 = DC6Data.airport(o.altn || "");
        return { nm: nm, alt: o.alt !== undefined ? o.alt : air && this.altV ? this.altV : this.autoAlt(nm, zfw), wind: o.wind || 0, res: o.res !== undefined ? o.res : 45, zfw: zfw, anm: alt2 && A ? this.gc(A, alt2) * 1.05 : 0, w: w, air: air };
    }
    fuelNeed(n) {
        const taxi = n.air ? 0 : 500; let f = 8000, t = null, a = null, r = 0;
        for (let i = 0; i < 7; i++) { t = dc6Trip(n.nm, n.alt, this.fp.p, n.zfw + f, n.wind); if (!t) { return null; } const land = n.zfw + f - t.lb; a = n.anm > 0 ? dc6Trip(n.anm, Math.min(n.alt, 8000), "1000", land, 0) : { lb: 0, hr: 0 }; r = n.res / 60 * 4 * dc6Power("1000", 5000, 5).ff; f = taxi + t.lb + (a ? a.lb : 0) + r; }
        return { taxi: taxi, trip: t.lb, hr: t.hr, altn: a.lb, res: r, all: f, land: n.zfw + f - taxi - t.lb };
    }
    /* A new flight without SimBrief: who and what is coming along, one question after the other. Both can be skipped. */
    askLoad() { if (this.kb || this.mode() !== "own" || !this.ground() || isFinite(this.fp.pax) || isFinite(this.fp.cargo)) { return; } if (this.cargoPlane()) { this.askCargo(); } else { this.askPax(() => this.askCargo()); } }
    askPax(then) { const o = this.fp; this.keyboard("Passengers on this flight (0 to 68)", "", 2, true, (v) => { const x = Number(v); if (v === "") { delete o.pax; } else if (x <= 68) { o.pax = x; } else { this.toast("The DC-6B has 68 seats."); return; } if (then) { setTimeout(then, 60); } }, false, (v) => v === "" ? { v: "No number", s: "You can enter the passengers later, on the Plan page.", n: then ? "baggage and cargo" : "" } : Number(v) <= 68 ? { v: String(Number(v)), s: (Number(v) === 1 ? "One passenger, " : Number(v) + " passengers, ") + this.wt(Number(v) * 185), n: then ? "baggage and cargo" : "" } : null); }
    askCargo() { const o = this.fp, m = this.cargoPlane() ? 5230 + 23608 : 9310; this.keyboard((this.cargoPlane() ? "Cargo" : "Baggage and cargo") + " on this flight (0 to " + this.wt(m) + ")", "", 6, true, (v) => { const x = this.toLb(Number(v)); if (v === "") { delete o.cargo; } else if (x <= m + 2) { o.cargo = Math.min(m, x); } else { this.toast("That's more than fits. The most is " + this.wt(m) + "."); } }, false, (v) => v === "" ? { v: "No weight", s: "You can enter the cargo later, on the Plan page.", n: "" } : this.toLb(Number(v)) <= m + 2 ? { v: this.wt(Math.min(m, this.toLb(Number(v)))), s: (this.cargoPlane() ? "Cargo" : "Baggage and cargo") + " on this flight", n: "" } : null); }
    /* Balance once the plan is loaded, with the fuel aboard now. */
    planCg() { const q = this.planLoad(); if (!q || !this.wc) { return NaN; } const h = this.holds(), w = this.wc.want.slice(), cab = isFinite(q.pax) ? q.pax : q.deck; if (isFinite(cab)) { this.wcCabin(h[1], cab).forEach((v, i) => { w[2 + i] = v; }); } if (isFinite(q.low)) { w[10] = w[11] = q.low / 2; } return this.cg(this.wcTrim(w)); }
    planAct(a) {
        const o = this.fp, num = (t, k, lo, hi, f, s) => this.keyboard(t, "", 6, s || "num", (v) => { const x = Number(v); if (v === "") { delete o[k]; } else if (x >= lo && x <= hi) { o[k] = f ? f(x) : x; } else { this.toast("That value doesn't look right."); } });
        if (a === "nm") { num("Distance in nautical miles", "nm", 10, 4000); } else if (a === "alt") { num("Cruise altitude in feet", "alt", 2000, 20000); } else if (a === "wind") { num("Average wind in knots. Minus for a headwind.", "wind", -120, 120, null, "sign"); } else if (a === "res") { num("Reserve in minutes", "res", 0, 240); } else if (a === "zfw") { num("Weight without fuel, in " + this.units, "zfw", 1, 200000, (x) => this.toLb(x)); }
        else if (a === "altn") { this.keyboard("Alternate airport, ICAO code. Leave empty for none.", "", 4, false, (v) => { if (!v) { delete o.altn; } else if (DC6Data.airport(v)) { o.altn = v; } else { this.toast("That airport isn't in the list."); } }); }
        else if (a === "auto") { this.fp = { p: "1100", pax: o.pax, cargo: o.cargo }; }
        else if (a === "pax") { this.askPax(); } else if (a === "cargo") { this.askCargo(); }
        else if (a.indexOf("p,") === 0) { o.p = a.slice(2); } else if (a === "power") { o.p = { 1000: "1100", 1100: "1200", 1200: "1000" }[o.p]; } else if (a.indexOf("use,") === 0) { o.alt = Number(a.slice(4)); this.cmp = false; }
    }
    powerRow() { const r = this.box("display:flex;margin-bottom:20px"); [["1000", "Cruise 1000"], ["1100", "Cruise 1100"], ["1200", "Cruise 1200"]].forEach((x, i) => { const b = this.btn(x[1], "fp:p," + x[0], this.fp.p === x[0] ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0" + (i ? ";margin-left:14px" : ""); r.appendChild(b); }); return r; }
    pBest(p) {
        const n = this.planIn(); this.head(p, [this.btn("Type altitude", "fp:alt"), this.btn("Done", "cmp:0", "dk")]); const t = this.box("position:absolute;left:0;right:0;top:114px"); p.appendChild(t); t.appendChild(this.powerRow());
        const lb = n.air ? n.w.gross : n.zfw + 8000, auto = this.autoAlt(n.nm, n.zfw), rows = []; for (let a = auto % 2000 ? 5000 : 4000; a <= 20000; a += 2000) { rows.push([a, dc6Trip(n.nm, a, this.fp.p, lb, n.wind)]); }
        const ok = rows.filter((x) => x[1]), q = ok.reduce((b, x) => !b || x[1].hr < b[1].hr - 0.004 ? x : b, null), f = ok.reduce((b, x) => !b || x[1].lb < b[1].lb - 5 ? x : b, null), mf = ok.reduce((m, x) => Math.max(m, x[1].lb), 1);
        const line = (c, hd, act) => { const d = this.box("display:flex;align-items:center;height:" + (hd ? 56 : 88) + "px;padding:0 14px;border-bottom:" + (hd ? "6px solid #212326;font-size:33px;font-weight:700;color:#3e4044" : "2px solid #a9abaa;font-size:42px"), "", null, act); c.forEach((x, i) => { const e = x && x.nodeType ? x : this.box("white-space:nowrap", hd ? "" : "x-t", x); e.style.width = [270, 230, 250, 310, 420, 420][i] + "px"; d.appendChild(e); }); t.appendChild(d); };
        line(["Altitude", "Time", "True speed", "Fuel", "", ""], true);
        rows.forEach((x) => { const r = x[1], b = this.box("font-size:33px;font-weight:600;white-space:nowrap;color:#3b45b4", "", [x[0] === auto ? "Automatic" : "", r && x === q ? "Quickest" : "", r && x === f ? "Least fuel" : ""].filter((y) => y).join(", ")), g = this.box("height:26px;padding-right:30px"); if (r) { g.appendChild(this.box("height:26px;border-radius:4px;background:" + (x === f ? "#3b45b4" : "#a9abaa") + ";width:" + (100 * r.lb / mf).toFixed(1) + "%")); } line([dc6Thousands(x[0]) + " ft", r ? this.hm(r.hr * 3600) : "--", r ? Math.round(r.tas) + " kt" : "", r ? this.wt(r.lb) : "Not available", g, b], false, r ? "fp:use," + x[0] : null); if (x[0] === n.alt) { t.lastChild.style.background = "#f3f3f0"; } });
        t.appendChild(this.box("font-size:34px;line-height:46px;margin-top:24px", "x-mut", dc6Thousands(n.nm) + " nm at " + this.wt(lb) + (n.wind ? ", " + Math.abs(n.wind) + " kt " + (n.wind < 0 ? "headwind" : "tailwind") : ", no wind") + ". Tap a row to use it."));
    }

    /* ----- notes ----- */
    noteAct(a) { const f = DC6_NOTES.filter((x) => x[0] === a)[0]; if (a === "wipe") { const o = this.notes; this.notes = {}; this.toast("Notes cleared.", 8000, () => { this.notes = o; }); return; } this.keyboard(f[1], this.notes[a] || "", f[2], f[3], (v) => { this.notes[a] = v; }, true); }
    pNotes(p) {
        this.head(p, DC6_NOTES.some((x) => this.notes[x[0]]) ? [this.btn("Clear notes", "note:wipe")] : []); let y = 114;
        DC6_NOTES.forEach((x) => { const c = this.box("position:absolute;left:0;right:0;top:" + y + "px;height:" + x[4] + "px;padding:14px 28px;overflow:hidden", "x-card", null, "note:" + x[0]), v = this.notes[x[0]]; y += x[4] + 18; dc6Add(c, this.box(DC6_ST.cap, "", x[1]), this.box("line-height:" + (x[3] ? 76 : 52) + "px;font-size:" + (x[3] ? 68 : 42) + "px;word-wrap:break-word", v ? "x-t" : "x-mut", v || "Tap to write")); if (!v) { c.lastChild.style.fontSize = "38px"; } p.appendChild(c); });
    }

    /* ----- typing on the real keyboard: while it is on, the sim is told to leave the keys alone ----- */
    typeOn() {
        if (!this.kb || this.typing) { return; } const h = this.el("xKb"), i = document.createElement("input"); i.type = "text"; const fm = document.createElement("form"); i.id = "xKbIn"; i.setAttribute("autocomplete", "off"); i.style.cssText = "position:absolute;left:0;top:0;width:4px;height:4px;opacity:0;border:0;padding:0"; fm.onsubmit = (e) => { if (e && e.preventDefault) { e.preventDefault(); } this.enter(); return false; }; fm.appendChild(i); h.appendChild(fm);
        this.typing = { el: i, at: Date.now(), cam: this.sim("CAMERA STATE", "enum") }; i.onkeydown = (e) => this.typed(e); i.onblur = () => { setTimeout(() => { if (this.typing && this.typing.el === i && Date.now() - this.typing.at > 400) { this.typeOff(); } }, 250); };
        try { i.focus(); } catch (e) { /* the sim call below still applies */ }
        try { Coherent.trigger("FOCUS_INPUT_FIELD", i.id, "", "", "", false); } catch (e) { /* not in the sim */ }
        this.typeMark();
    }
    typeOff() {
        const t = this.typing; if (!t) { return; } this.typing = null;
        try { Coherent.trigger("UNFOCUS_INPUT_FIELD", t.el.id); } catch (e) { /* not in the sim */ }
        t.el.onblur = null; try { t.el.blur(); } catch (e) { /* gone */ } const f = t.el.parentNode; if (f && f.parentNode) { f.parentNode.removeChild(f); } this.typeMark();
    }
    typeMark() { const m = this.el("xKbM"); if (m) { m.textContent = this.typing ? "Typing on your keyboard. Aircraft keys are off. Enter confirms, Ctrl stops." : "Press Ctrl or tap here to type on your keyboard"; m.className = "x-kbm" + (this.typing ? " on" : ""); } }
    typed(e) {
        const c = e.keyCode || e.which || 0, t = this.typing, kb = this.kb; if (!t || !kb) { return; } if (e.preventDefault) { e.preventDefault(); } if (e.stopPropagation) { e.stopPropagation(); } t.at = Date.now();
        if (c === 17) { if (!e.repeat) { this.ctrlAt = Date.now(); this.typeWish = false; this.typeOff(); } return; }
        if (this.isEnter(e)) { this.enter(); return; } if (c === 27) { this.key("Cancel"); return; } if (c === 8 || c === 46) { this.key("Delete"); return; } if (e.ctrlKey || e.altKey || e.metaKey) { return; }
        let k = e.key && e.key.length === 1 ? e.key.toUpperCase() : c >= 48 && c <= 90 ? String.fromCharCode(c) : c >= 96 && c <= 105 ? String(c - 96) : { 32: " ", 109: "-", 189: "-", 110: ".", 190: ".", 188: ",", 191: "/", 111: "/" }[c] || "";
        const ok = kb.num === "sign" ? /[0-9.\-]/ : kb.num ? /[0-9]/ : kb.long ? /[A-Z0-9 .,\/\-+:()]/ : /[A-Z0-9_\-.]/; if (k && ok.test(k)) { this.key(k); }
    }
    /* Ctrl switches typing on when a box is open, wherever the sim lets the tablet hear the key. */
    /* Enter, on either side of the keyboard. The sim may pass it on as a key press, a key release or a form being sent, so any of them
       counts, once. Holding the key or letting it go never answers the next box. */
    isEnter(e) { const c = e.keyCode || e.which || 0; return c === 13 || c === 10 || c === 108 || /^(Enter|Return|NumpadEnter)$/.test(e.key || "") || /^(Enter|NumpadEnter)$/.test(e.code || ""); }
    enter() { const n = Date.now(), old = this.enterAt || 0; this.enterAt = n; if (this.kb && n - old > 600) { this.key("OK"); } }
    ctrlWatch() {
        ["keydown", "keypress", "keyup"].forEach((k) => window.addEventListener(k, (e) => { if (this.isEnter(e) && (this.kb || Date.now() - (this.enterAt || 0) < 600)) { if (e.preventDefault) { e.preventDefault(); } if (e.stopPropagation) { e.stopPropagation(); } this.enter(); } }, true));
        window.addEventListener("keydown", (e) => { if ((e.keyCode || e.which) !== 17 || e.repeat || this.typing || !this.kb || Date.now() - (this.ctrlAt || 0) < 250) { return; } this.typeWish = true; this.typeOn(); }, true);
        try { if (Coherent.on) { Coherent.on("mousePressOutsideView", () => this.typeOff()); } } catch (e) { /* not in the sim */ }
    }
    /* Never leave the sim without its keys: let go when the view changes, the tablet goes off or nobody types for a minute. */
    typeCheck() { const t = this.typing; if (!t) { return; } const c = this.sim("CAMERA STATE", "enum"); if (Date.now() - t.at > 60000 || !this.kb || !this.on("TabletOnOff") || isFinite(c) && isFinite(t.cam) && c !== t.cam) { this.typeOff(); } }

    /* ----- where the flight has got to ----- */
    matched() { const q = this.planLoad(); if (!q) { return true; } return this.planDiff(q).length === 0; }
    planDiff(q) { const o = [], w = this.weights(), h = this.holds(); if (isFinite(q.pax) && Math.round(this.L("NumberOfPax") || 0) !== Math.min(68, q.pax)) { o.push("pax"); } if (isFinite(q.low) && Math.abs((this.L(h[0][3]) || 0) - Math.min(h[0][4], q.low)) > 15) { o.push(h[0][3]); } if (isFinite(q.deck) && Math.abs((this.L("MainCargoLBS") || 0) - Math.min(h[1][4], q.deck)) > 15) { o.push("MainCargoLBS"); } if (isFinite(q.fuel) && Math.abs(w.fuel - q.fuel) > (q.own ? 120 : 25)) { o.push("fuel"); } return o; }
    stage() {
        const run = [1, 2, 3, 4].some((i) => this.sim("GENERAL ENG RPM:" + i, "rpm") > 300);
        if (!this.ground()) { const d = this.descent(); return !d.err && d.drop > 300 && d.till < 5 || this.sim("VERTICAL SPEED", "feet per minute") < -300 && !d.err && d.go < 120 ? 5 : 4; }
        if (this.lg && this.lg.on || this.flown) { return 6; } if (run) { return 3; } if (!this.arr()) { return 0; } return this.matched() ? 2 : 1;
    }
    /* Opens Takeoff at taxi and Landing in the descent, unless the tablet was touched just now. */
    autoPage() {
        const s = this.stage(), was = this.stageWas; this.stageWas = s; if (!this.autoOpen || was === undefined || s === was || this.kb || Date.now() - (this.touched || 0) < 20000) { return; }
        if (s === 3) { this.go("pto"); } else if (s === 5) { this.go("descent"); } else if (s === 6) { this.go("home"); }
    }
    summary(p) {
        const s = this.sum; if (!s) { return; } const c = this.box("position:absolute;z-index:4;left:268px;top:180px;width:1400px;padding:44px 56px", "x-menu"); c.appendChild(this.box("font-size:60px;line-height:76px;font-weight:700", "", "Flight finished: " + (s[1] || "----") + " to " + (s[2] || "----")));
        [["Block time", this.hm(s[3])], ["In the air", this.hm(s[4])], ["Distance", dc6Thousands(s[7]) + " nm"], ["Fuel used", this.wt(s[5])], ["Landing", s[6] + " ft/min, " + this.landWord(s[6])]].forEach((x) => { const k = this.kv(x[0], x[1]); k.style.cssText = "height:92px;line-height:92px;font-size:42px"; c.appendChild(k); });
        const b = this.box("display:flex;margin-top:40px"), x = this.btn("Close", "sum:close", "dk"), y = this.btn("Open flight log", "sum:log"); x.style.cssText = y.style.cssText = "flex:1 1 0"; y.style.marginLeft = "20px"; c.appendChild(dc6Add(b, x, y)); p.appendChild(c);
    }

    /* ----- undo ----- */
    loadUndo() { const h = this.holds().map((x) => [x, this.L(x[3]) || 0]), t = DC6_TANKS.map((x, i) => [i, this.tankLb(i)]); return () => { this.gr = null; this.fj = null; this.wishes = {}; h.forEach((x) => { if (Math.abs((this.L(x[0][3]) || 0) - x[1]) > 0.5) { this.putLoad(x[0], x[1], true); } }); setTimeout(() => this.setTanks(t), 1100); }; }

    /* ----- aircraft drawings: an ordinary four-engined airliner seen from above ----- */
    drawWing() { const e = (x) => '<rect x="' + (x - 17) + '" y="58" width="34" height="84" rx="16" style="fill:#e7e7e3;stroke:#212326;stroke-width:4"/><path d="M' + (x - 52) + " 54 L" + (x + 52) + ' 54" style="stroke:#212326;stroke-width:5"/>'; const b = this.box("position:absolute;left:0;top:0;width:1225px;height:400px;pointer-events:none"); b.innerHTML = '<svg width="1225" height="400" viewBox="0 0 1225 400">' + [205, 400, 825, 1020].map(e).join("") + '<path d="M612 96 L30 124 Q6 126 6 150 L6 262 Q8 282 30 284 L612 306 L1195 284 Q1217 282 1219 262 L1219 150 Q1219 126 1195 124 Z" style="fill:#f3f3f0;stroke:#212326;stroke-width:5"/><path d="M566 400 L566 70 Q568 4 612 4 Q656 4 659 70 L659 400" style="fill:#e7e7e3;stroke:#212326;stroke-width:5"/></svg>'; return b; }
    /* The DC-6A and B from above, drawn in inches from the nose (down) and from the centre line (right), to the dimensions in the
       DC-6 operation manual: span 117 ft 6 in, length 105 ft 7 in, tail 46 ft 6 in, body 10 ft 5 in, propellers 13 ft 1 in. */
    drawPlane() {
        const ink = "stroke:#212326;stroke-width:4.6;stroke-linejoin:round;stroke-linecap:round", paper = "fill:#f3f3f0;" + ink, grey = "fill:#e7e7e3;" + ink, thin = "fill:none;stroke:#8d9092;stroke-width:2.6;stroke-linecap:round", line = (d, st) => '<path d="' + d + '" style="' + st + '"/>';
        /* one side is drawn, the other is its mirror */
        const wing = "M56 441 H91 L216 453 L390 468 L581 484 L655 491.500 C686 495 705 511 705 532 C705 553 690 571 660 575.500 L581 585 L390 610 L230 630 L92 651 C78 676 69 700 60 722 Z";
        const wingIn = "M419 606 V572 L680 552 M400 580 L92 614 M400 580 V608 M560 561 V586";
        const tail = "M30 1099 L116 1112 L216 1134 L252 1141 C269 1145 278 1155 278 1169 C278 1184 270 1192 250 1194 L166 1201 L43 1210 V1219 C30 1221 18 1231 12 1246 L0 1246 V1099 Z", tailIn = "M43 1210 V1163 L275 1172 M100 1166 V1206 M205 1170 V1198";
        const engine = (x, y, end) => { const X = (n) => x + n;
            return line("M" + X(-78) + " " + (y + 1) + " Q" + X(-40) + " " + (y - 5) + " " + X(-7) + " " + (y - 1.5) + " L" + X(7) + " " + (y - 1.5) + " Q" + X(40) + " " + (y - 5) + " " + X(78) + " " + (y + 1) + " Q" + X(40) + " " + (y + 6) + " " + X(7) + " " + (y + 3) + " L" + X(-7) + " " + (y + 3) + " Q" + X(-40) + " " + (y + 6) + " " + X(-78) + " " + (y + 1) + " Z", "fill:#212326;stroke:#212326;stroke-width:1.500")
                + line("M" + X(-22) + " " + (y + 13) + " C" + X(-29) + " " + (y + 17) + " " + X(-30) + " " + (y + 26) + " " + X(-30) + " " + (y + 40) + " V" + (y + 118) + " C" + X(-29) + " " + (y + 160) + " " + X(-20) + " " + (end - 22) + " " + X(-13) + " " + (end - 6) + " Q" + x + " " + (end + 6) + " " + X(13) + " " + (end - 6) + " C" + X(20) + " " + (end - 22) + " " + X(29) + " " + (y + 160) + " " + X(30) + " " + (y + 118) + " V" + (y + 40) + " C" + X(30) + " " + (y + 26) + " " + X(29) + " " + (y + 17) + " " + X(22) + " " + (y + 13) + " Z", grey)
                + line("M" + X(-9) + " " + (y + 13) + " C" + X(-9) + " " + y + " " + X(-6) + " " + (y - 14) + " " + x + " " + (y - 20) + " C" + X(6) + " " + (y - 14) + " " + X(9) + " " + y + " " + X(9) + " " + (y + 13) + " Z", paper)
                + line("M" + X(-30) + " " + (y + 58) + " Q" + x + " " + (y + 66) + " " + X(30) + " " + (y + 58) + " M" + X(-30) + " " + (y + 72) + " Q" + x + " " + (y + 80) + " " + X(30) + " " + (y + 72) + " M" + X(-8) + " " + (y + 78) + " V" + (y + 108) + " Q" + x + " " + (y + 118) + " " + X(8) + " " + (y + 108) + " V" + (y + 78), thin); };
        const wheel = (x, y, w, h) => '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="6" style="fill:none;stroke:#8d9092;stroke-width:2.6;stroke-dasharray:6 5"/>';
        const side = line(wing, paper) + line(wingIn, thin) + wheel(132, 545, 15, 45) + wheel(163, 545, 15, 45) + engine(146.5, 315, 552) + engine(316, 348, 566) + line(tail, paper) + line(tailIn, thin);
        const half = [[14, 11.5], [28, 17.5], [53, 25], [83, 35], [113, 43], [149, 51], [182, 56], [216, 59], [255, 62]], back = [[912, 60], [946, 57.5], [979, 54.5], [1012, 50.5], [1045, 45.5], [1078, 40], [1111, 34], [1150, 27], [1200, 17], [1240, 9], [1267, 3]];
        const pts = [[0, 0], [4, 6]].concat(half, [[300, 62.5], [360, 62.5], [560, 62.5], [760, 62.5], [820, 62.5], [865, 61.8]], back, [[1272, 0]]).map((q) => [q[1], q[0]]), n = (v) => v.toFixed(1), curve = (l) => l.slice(1).map((q, i) => { const o = l[i], u = l[i - 1] || o, v = l[i + 2] || q; return "C" + n(o[0] + (q[0] - u[0]) / 6) + " " + n(o[1] + (q[1] - u[1]) / 6) + " " + n(q[0] - (v[0] - o[0]) / 6) + " " + n(q[1] - (v[1] - o[1]) / 6) + " " + n(q[0]) + " " + n(q[1]); }).join(" ");
        const body = "M0 0 " + curve(pts) + " " + curve(pts.slice().reverse().map((q) => [-q[0], q[1]])) + " Z";
        const door = (x, k, from, to, d) => line("M" + (x - k * 3) + " " + from + " L" + (x - k * (d - 6)) + " " + from + " Q" + (x - k * d) + " " + from + " " + (x - k * d) + " " + (from + 6) + " V" + (to - 6) + " Q" + (x - k * d) + " " + to + " " + (x - k * (d - 6)) + " " + to + " L" + (x - k * 3) + " " + to, "fill:none;stroke:#212326;stroke-width:3.4;stroke-linecap:round");
        const win = "M1.500 84 L20 95 L34 108 L41.500 126 L37 133 L30 118 L18 106 L1.500 95 Z", glass = line(win, "fill:#212326;stroke:#212326;stroke-width:2;stroke-linejoin:round") + line("M19 94 L17 107 M34 107 L29 119", "fill:none;stroke:#f3f3f0;stroke-width:2.6");
        const fin = line("M0 858 C2 940 4 1010 6 1062 C7.500 1090 7.500 1130 5 1170 L0 1246 L-5 1170 C-7.500 1130 -7.500 1090 -6 1062 C-4 1010 -2 940 0 858 Z", "fill:#e7e7e3;stroke:#212326;stroke-width:3.4;stroke-linejoin:round");
        const mir = (g) => g + '<g transform="scale(-1 1)">' + g + "</g>", b = this.box("position:absolute;left:3px;top:20px;width:1224px;height:1106px;pointer-events:none");
        b.innerHTML = '<svg width="1224" height="1106" viewBox="-713 -5.760 1426 1289">' + mir(side) + line(body, paper) + wheel(0, 116, 14, 40) + mir(glass) + fin + '<circle cx="0" cy="177" r="6" style="' + thin + '"/>'
            + door(55, 1, 152, 186, 18) + door(62, 1, 288, 333, 18) + door(62, 1, 768, 813, 18) + (this.cargoPlane() ? door(-62, -1, 735, 772, 22) + door(-62, -1, 779, 890, 30) : door(-62, -1, 738, 784, 22)) + "</svg>"; return b;
    }
    /* ----- charts ----- */
    openAirport(icao) {
        const c = this.ch, seq = ++c.seq;
        c.icao = icao.toUpperCase(); c.list = []; c.cat = "APT"; c.cur = null; c.surf = ""; c.vmsg = ""; c.pages = []; c.geo = null; this.scrollPos.list = 0;
        c.msg = "Loading charts..."; this.render();
        DC6Charts.index(c.icao).then((ix) => {
            if (seq !== c.seq) { return; }
            c.list = dc6ChartList(ix);
            c.msg = c.list.length ? "" : ix ? "No LIDO charts for " + c.icao + "." : "The sim didn't answer. Try again.";
            if (c.list.length && !c.list.some((x) => x.cat === c.cat)) { c.cat = c.list[0].cat; }
            this.redrawCharts();
        }).catch((e) => { if (seq === c.seq) { c.msg = e.message || String(e); this.redrawCharts(); } });
    }
    redrawCharts() { if (this.tab === "charts") { this.render(); } }
    openChart(ch) {
        const c = this.ch;
        if (!ch) { return; }
        const seq = ++c.seq;
        c.cur = ch; c.pages = []; c.surf = ""; c.geo = null; c.vmsg = "Loading chart..."; this.render();
        DC6Charts.pages(ch.guid).then((r) => {
            if (seq !== c.seq) { return; }
            c.pages = dc6Arr(r && r.pages);
            if (!c.pages.length) { c.vmsg = "This chart couldn't be loaded."; this.redrawCharts(); return; }
            this.showPage(0);
        }).catch((e) => { if (seq === c.seq) { c.vmsg = e.message || String(e); this.redrawCharts(); } });
    }
    showPage(i) {
        const c = this.ch;
        if (i < 0 || i >= c.pages.length) { return; }
        const seq = ++c.seq, pg = c.pages[i], pick = (n) => { const u = dc6Arr(pg.urls).filter((x) => x.name === n)[0]; return u ? u.url : ""; };
        const url = c.night ? pick("dark_png") || pick("light_png") : pick("light_png") || pick("dark_png");
        c.page = i; c.adr = url; c.surf = ""; c.geo = null; c.vmsg = "Loading chart..."; this.redrawCharts();
        if (!url) { c.vmsg = "This chart has no image."; this.redrawCharts(); return; }
        DC6Charts.surface(url).then((s) => {
            if (seq !== c.seq) { return; }
            c.surf = s || ""; c.vmsg = s ? "" : "This chart couldn't be drawn."; c.w = 0;
            c.geo = s ? dc6Georef(pg) : null;
            this.redrawCharts();
        }).catch((e) => { if (seq === c.seq) { c.vmsg = e.message || String(e); this.redrawCharts(); } });
    }
    fitChart() {
        const c = this.ch, v = this.el("xView");
        if (!v || !c.w) { return; }
        c.zoom = Math.min((v.clientWidth - 160) / c.w, v.clientHeight / c.h);
        c.x = (v.clientWidth - 140 - c.w * c.zoom) / 2; c.y = (v.clientHeight - c.h * c.zoom) / 2;
        this.placeChart();
    }
    zoomChart(k) {
        const c = this.ch, v = this.el("xView");
        if (!v || !c.w) { return; }
        const lim = v.clientHeight / c.h, z = Math.max(lim * 0.5, Math.min(lim * 8, c.zoom * k)), cx = v.clientWidth / 2, cy = v.clientHeight / 2;
        c.x = cx - (cx - c.x) * z / c.zoom; c.y = cy - (cy - c.y) * z / c.zoom; c.zoom = z;
        this.placeChart();
    }
    placeChart() {
        const c = this.ch, im = this.el("xImg"), dot = this.el("xPlane");
        if (!im || !c.w) { return; }
        im.style.left = c.x + "px"; im.style.top = c.y + "px"; im.style.width = c.w * c.zoom + "px"; im.style.height = c.h * c.zoom + "px";
        const q = c.geo ? c.geo(this.sim("PLANE LATITUDE", "degree latitude"), this.sim("PLANE LONGITUDE", "degree longitude")) : null;
        const on = q && q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1;
        dot.style.display = on ? "block" : "none";
        if (on) { dot.style.left = c.x + q[0] * c.w * c.zoom + "px"; dot.style.top = c.y + q[1] * c.h * c.zoom + "px"; }
        this.paintInk();
    }

    drawCharts(p) {
        const c = this.ch, chips = dc6El("x-chips"), cats = dc6El("x-chips"), apts = [];
        [this.dep(), this.arr()].concat(this.alternates().slice(0, 1).map((a) => dc6Str(a.icao_code))).forEach((i) => { if (i && apts.indexOf(i) < 0) { apts.push(i); } });
        if (c.icao && apts.indexOf(c.icao) < 0) { if (apts.length > 2) { apts.pop(); } apts.push(c.icao); }
        apts.forEach((i) => chips.appendChild(this.btn(i, "apt:" + i, c.icao === i ? "sel" : "")));
        chips.appendChild(this.btn(apts.length ? "Other" : "Enter airport", "other"));
        ["APT", "SID", "STAR", "APP", "REF"].forEach((k) => cats.appendChild(this.btn(k, "cat:" + k, c.cat === k ? "sel" : "")));
        const list = dc6El("x-list"); list.id = "xList"; list.setAttribute("data-drag", "list");
        const shown = c.list.filter((x) => x.cat === c.cat);
        if (c.msg || !c.icao || !shown.length) { list.appendChild(dc6El("x-item", c.msg || (c.icao ? "No " + c.cat + " charts here." : "Choose an airport."))); }
        shown.forEach((x) => list.appendChild(dc6El("x-item" + (x === c.cur ? " sel" : ""), x.name, "chart:" + c.list.indexOf(x))));
        const v = dc6El("x-view"); v.id = "xView"; v.setAttribute("data-drag", "chart");
        if (c.surf) {
            const im = document.createElement("img"); im.id = "xImg"; im.skyUrl = /^https:/.test(c.adr || "") ? c.adr : "";
            im.onload = () => { if (!c.w) { c.w = im.naturalWidth || 1; c.h = im.naturalHeight || 1; this.fitChart(); } };
            im.onerror = () => { c.surf = ""; c.vmsg = "This chart couldn't be drawn."; this.redrawCharts(); };
            const dot = dc6El("x-dot"); dot.id = "xPlane"; dot.style.display = "none";
            dc6Add(v, im, dot); im.src = c.surf;
        } else { v.appendChild(dc6El("x-msg", c.vmsg || "Choose a chart from the list.")); }
        const vb = (t, act, top) => { const b = dc6El("x-btn x-vb", t, act); b.style.top = top + "px"; v.appendChild(b); return b; };
        if (c.surf) { vb("+", "zoom:in", 16); vb("-", "zoom:out", 120); vb("Fit", "zoom:fit", 224); }
        if (c.surf || c.full) { vb(c.full ? "Close" : "Full", "full", 328).style.fontSize = "34px"; }
        if (c.pages.length) { vb(c.night ? "Day" : "Night", "night", 432).style.fontSize = "34px"; }
        if (c.pages.length > 1) { vb((c.page + 1) + "/" + c.pages.length, "none", 560).style.fontSize = "36px"; vb("Next", "page:1", 664).style.fontSize = "34px"; vb("Prev", "page:-1", 768).style.fontSize = "34px"; }
        if (c.full) { v.style.cssText = "left:0;right:0;top:0;bottom:0;border:0"; p.appendChild(v); return; }
        this.head(p); list.style.top = "330px"; v.style.top = "114px"; dc6Add(p, chips, cats, list, v);
    }

    Update() {
        super.Update();
        if (!this.ch) { return; }
        this.saveAgain();
        if (Date.now() - (this.restAt || 0) > 2000 && !(this.restN > 15)) { this.restAt = Date.now(); this.restN = (this.restN || 0) + 1; this.restore(); }
        this.wcTick();
        /* Start-up screen. PMDG's own timer needs about ten seconds and sits in its hidden Ramp page, so finish the start-up here. */
        const lit = this.on("TabletOnOff"), up = this.on("TabletPower"), sp = this.el("xSplash");
        if (lit && !up) {
            if (!this.boot) { this.boot = Date.now(); this.typeOff(); this.menu = ""; this.kb = null; this.renderKb(); this.toast(""); this.ch.full = false; this.pen = ""; this.penOpen = false; this.pens(); this.render(); sp.style.display = "block"; this.lock(false, true); }
            const f = Math.min(1, (Date.now() - this.boot) / 4000); this.el("xBoot").style.width = (f * 100).toFixed(0) + "%";
            if (f === 1 && Date.now() - (this.bootSent || 0) > 1000) { this.bootSent = Date.now(); this.send([["L:TabletBootTimer", 201], ["L:TabletHasBooted", 1], ["L:TabletMode", 4], ["L:TabletPower", 1]]); }
            return;
        }
        if (up && this.boot || !lit) { this.boot = 0; if (lit) { this.lock(true); } else { sp.style.display = "block"; } if (!lit) { this.el("xBoot").style.width = "0"; this.track(); return; } }
        this.track(); this.gradTick(); this.typeCheck(); this.cover();
        const now = Date.now(), mode = this.L("TabletMode"), theirs = this.on("DC6EFB_PMDG");
        if (!this.bootAt) { this.bootAt = now; }
        /* Keep PMDG's page number parked on ours unless one of its own pages was asked for. */
        if (!theirs && mode !== 4 && this.on("TabletPower") && now - (this.modeAt || 0) > 500) { this.modeAt = now; this.send([["L:TabletMode", 4]]); }
        if (theirs && this.showing && !this.on(this.showing)) { this.showing = ""; this.send([["L:TabletMode", 4], ["L:DC6EFB_PMDG", 0]]); }
        if (this.toastEnd && now > this.toastEnd) { this.toast(""); }
        if (now < this.next) { return; } const due = this.next === 0;
        this.next = now + (this.eco ? 2000 : 700); this.themeCheck(); this.autoPage(); if (now - (this.aidAt || 0) > 2500) { this.aidAt = now; this.aidsWant(); this.moreTick(); }
        if (this.smokePending) {
            this.smokePending = false;
            const s = DC6Store.get("SMOKE");
            this.smokeSet = s;
            if (s) { this.send([["L:DC6EFB_SMOKE_OFF", s === "OFF" ? 1 : 0]]); }
        }
        if (this.drag && now - this.drag.at < 8000) { return; }
        if (this.locked) { return; } // nothing to see behind the cover
        if (DC6_LIVE[this.tab]) { if (due || !this.same()) { this.render(true); } }
        else if (this.tab === "charts") { this.placeChart(); }
        else if (this.tab === "map") { this.paintMap(); }
    }
}

/* ---------- non-normal checklists: short steps based on Section VI of the DC-6 operation manual ----------
 * A row is [item, action]. "?" starts a branch, "!" is a warning, "-" a note, ">" opens another list, and "=" repeats another list's rows. */
const DC6_NN = [
    ["Fire and smoke", [
        ["engfire", "Engine fire in flight", "The engine's fire handle and both CO2 handles light up.", [
            ["Propeller master control", "Manual"], ["Propeller, failed engine", "Feather"], ["Mixture, failed engine", "Idle cut-off"], ["Lit fire handle", "Pull fully out"],
            ["!", "Everything above comes first, before the rest."],
            ["Crew oxygen masks", "On, 100%"], ["One CO2 handle", "Pull fully out"],
            ["Cowl flaps", "Open until the fire is out"], ["Gear and flaps", "Check"], ["Fuel booster pump", "Off"], ["Generator", "Off"], ["Ignition", "Off"], ["Fuel selector", "Off"], ["Crossfeed", "Off"], ["Carburetor heat", "Cold"],
            ["?", "The fire is still burning, or comes back"], ["!", "Use the second CO2 only when the first has clearly not worked."], ["Same fire handle", "Pull fully out again"], ["Other CO2 handle", "Pull fully out"],
            ["?", "Then"], ["Landing", "As soon as practicable"], ["!", "Never restart this engine. Leave gear and flaps up until the last possible moment before landing."]]],
        ["startfire", "Fire during engine start", "Fuel burns in the intake while starting.", [
            ["Engine", "Keep it turning"], ["-", "Keep turning until the burning fuel is drawn in or the fire is out."]]],
        ["prelim", "Smoke or fire, first steps", "Any smoke or fire in the cabin, cockpit or holds. Do these before you fight the fire.", [
            ["Crew oxygen masks", "On, 100%"], ["All combustion heaters", "Off"], ["Cockpit temperature control", "Normal"], ["Windshield heat", "Off"], ["Cooling turbine", "Off"], ["Cabin temperature control", "Fully counterclockwise"], ["Fuel booster pumps", "Off"], ["Alcohol system", "Off"], ["Fuel crossfeed", "Off"], ["Hydraulic system", "Off, bypassed"], ["Passenger oxygen", "Off"],
            ["?", "Then choose what you found"], [">", "underfire"], [">", "undersmoke"], [">", "heaterfire"], [">", "elec"], [">", "vent"], [">", "evac"]]],
        ["underfire", "Fire below the floor", "A hold or compartment fire handle and both CO2 handles light up.", [
            [">", "prelim", "Do the first steps before this"], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["!", "If this valve stays closed, a dangerous amount of CO2 gets into the cockpit and cabin."],
            ["Passengers", "Sit upright, first three rows move aft"], ["Lit fire handle", "Pull out"], ["One CO2 handle", "Pull out"], ["Compartment", "Inspect"], ["-", "CO2 vapor looks like smoke, so look carefully."],
            ["!", "Don't use the second CO2 bank unless you can see that the fire is still burning. Both banks together can be dangerous to breathe."],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Cabin superchargers", "Leave declutched"]]],
        ["undersmoke", "Smoke warning below the floor", "Only the smoke light is on for a compartment.", [
            [">", "prelim", "Do the first steps before this"], ["Smoke reset button", "Push"], ["-", "If the light stays off, it was probably a false warning. Look anyway."], ["Compartment", "Inspect through the floor viewer"], ["Compartments beside it", "Inspect if needed"],
            ["?", "You see fire"], ["Viewer", "Remove, close and latch the cover"], [">", "underfire"], ["?", "You see no fire"], [">", "evac"]]],
        ["heaterfire", "Cabin heater fire", "The cabin heater fire light is on.", [
            ["-", "If the heater compartment fire handle and the CO2 handles are lit too, use the main CO2 system instead of the heater panel."],
            [">", "prelim", "Do the first steps before this"], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["!", "If this valve stays closed, a dangerous amount of CO2 gets into the cockpit and cabin."],
            ["Cabin heater selector, under the cover", "Press"], ["Wait", "5 to 10 seconds"], ["CO2 discharge button", "Push"], ["Compartment", "Inspect"],
            ["?", "It needs more CO2"], ["Heater compartment fire handle", "Pull fully out"], ["One CO2 handle", "Pull"], ["Compartment", "Inspect again"],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Cabin heater", "Leave off"], ["Cabin superchargers", "Leave declutched"], ["-", "The airfoil heaters may be used again, but not with heater fuel crossfeed."]]],
        ["airfoilfire", "Airfoil heater fire", "A wing or tail heater fire light is on.", [
            ["Crew oxygen masks", "On if the main CO2 is used"], ["Airfoil and cabin heater masters", "Off, with the gang bar"], ["Heater selector by the light", "Press"], ["Wait", "5 to 10 seconds"], ["CO2 discharge button", "Push, hold about 2 seconds"], ["Tail compartment, for a tail fire", "Inspect"],
            ["?", "It needs more CO2, from the main system"], ["CO2 cylinder selector", "Other bank"], ["CO2 discharge button", "Push again"], ["CO2 handle of each used bank", "Pull, to show it is empty"],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Airfoil heaters", "Leave all off"], ["-", "The cabin heater may be used if needed, but not with heater fuel crossfeed."]]],
        ["elec", "Electrical fire", "Smoke or fire that is clearly electrical.", [
            [">", "prelim", "Do the first steps before this"],
            ["?", "You know where it comes from"], ["Emergency instrument power and lights", "On"], ["Battery and generators", "Off"], ["Hand fire extinguisher", "Use"], ["!", "The gas from this extinguisher on hot surfaces is very poisonous. Don't breathe it."], ["Circuit breaker of the burned circuit", "Check it is out"], ["Power", "Restore"],
            ["?", "You don't know where it comes from"], ["All circuit breakers", "Out"], ["Generators and field breakers", "Set, one at a time"], ["Battery", "On"], ["One inverter", "On"], ["Voltage regulator blower", "On"], ["Other circuit breakers", "Set, one at a time"], ["Circuit that smokes", "Leave off"]]],
        ["vent", "Smoke from the air vents", "Smoke or vapor in the ventilation.", [
            [">", "prelim", "Do the first steps before this"], ["-", "Those steps turn off the heaters and the cooling turbine. Go on only if the smoke continues."], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["Compartments below the floor", "Inspect"], ["Landing", "As soon as practicable"]]],
        ["evac", "Clear heavy smoke", "Thick smoke in the cabin or cockpit.", [
            ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["Cockpit door", "Closed"], ["Side windows and clear view panels", "Closed"], ["-", "A clear view panel may be opened for a moment to help the pressure out."],
            ["?", "Smoke is still thick, and the cabin has no pressure"], ["Door or hatch nearest the smoke", "Open to the detent"], ["!", "Be very careful. An outside door can jump open two or three feet in flight."]]]]],
    ["Engines and propellers", [
        ["tofail", "Engine failure on takeoff", "", [
            ["?", "Below V1"], ["All throttles", "Closed"], ["Airplane", "Stop"],
            ["?", "Above V1"], ["Gear, once safely airborne", "Up"], ["Propeller, failed engine", "Feather at once"], ["Cowl flaps, failed engine", "Closed"], ["Climb", "Straight ahead, takeoff power"], ["Flaps, at a safe altitude", "Up"], ["Power, other engines", "Reduce to rated (METO)"], [">", "feather", "Then finish securing the engine"]]],
        ["feather", "Shut down an engine", "For a failed or damaged engine without fire.", [
            ["-", "If engine 2 or 3 is the one to feather, first put the propeller synchronizer on the other inboard engine."],
            ["Propeller master control", "Manual"], ["Propeller, failed engine", "Feather"], ["Mixture, failed engine", "Idle cut-off"], ["Fire handle, after it feathers", "Pull fully out"], ["!", "Everything above comes first, before the rest."],
            ["Cowl flaps", "Closed"], ["Gear and flaps", "Check"], ["Fuel booster pump", "Off"], ["Generator", "Off"], ["Ignition", "Off"], ["Fuel selector", "Off"], ["Crossfeed", "Off"],
            ["?", "It will not feather and keeps turning, with no fire"], ["Fire handle", "Push half way in, to the oil-on detent"], ["-", "This lets oil reach the engine so it doesn't seize. Fuel and hydraulic fluid stay shut off."]]],
        ["unfeather", "Unfeather and restart", "Never after an engine fire.", [
            ["Booster pump", "Low"], ["Generator", "On"], ["Ignition", "Both"], ["Cowl flaps", "As needed"], ["Fire handle", "Fully in"], ["Fuel selector and crossfeed", "As needed"], ["Airspeed", "135 kt or less"], ["Throttle", "Closed"],
            ["Propeller governor", "Lowest RPM, light on"], ["Feathering button", "Pull 2 seconds at most, release"], ["!", "Never hold it longer than 2 seconds, or the propeller can go into reverse."], ["Wait", "10 seconds, watch it turn"], ["Governor", "Let it take over at low RPM"],
            ["Mixture", "Auto rich"], ["Engine", "Warm up slowly"], ["Throttle and propeller", "Set"]]],
        ["overspeed", "Propeller overspeed", "", [
            ["All throttles", "Closed"], ["Airspeed", "Below 139 kt, quickly"], ["Mixture, that engine", "Idle cut-off"], ["Propeller, that engine", "Feather"], ["Speed, once the propeller stops", "As needed"],
            ["?", "It keeps turning fast"], ["Passengers", "Move aft of the propellers"], ["Altitude", "Descend, it slows down lower"]]],
        ["sync", "Propellers out of step", "", [
            ["?", "One propeller is out of step"], ["Resynchronizing button", "Push"], ["Its propeller switch, if needed", "Bring it back in step"], ["Synchronizer, if it drifts again", "Other inboard engine, push button"], ["Synchronizer, if that fails", "Manual, set each one"],
            ["?", "All engines hunt or surge"], ["Synchronizer", "Other inboard engine"], ["If it continues", "Manual"]]],
        ["fuelpress", "Low fuel pressure", "Also when an engine stops for lack of fuel.", [
            ["Fuel in that engine's tank", "Check"], ["Throttle", "Retard"], ["Booster pump for that tank", "Low"], ["?", "Crossfeed was in use"], ["Good engine on that side", "Its own tank"], ["!", "Don't use fuel from the failed side."],
            ["?", "Pressure doesn't come back"], [">", "feather"],
            ["?", "Pressure drops to zero with the light on, but the engine runs smoothly"], ["!", "A fuel line may be broken and spraying fuel. Shut the engine down at once."], [">", "feather"],
            ["?", "Pressure reads wrong, but there is no light and fuel flow is normal"], ["-", "It is probably only the gauge."]]],
        ["surge", "Engine surging", "Fuel pressure and flow swing up and down.", [
            ["Booster pump", "Low"], ["-", "This clears vapor in the fuel line."], ["?", "It still surges"], ["Mixture", "Auto rich"], ["Carburetor heat", "On for a few minutes"], ["Carburetor temperature", "Back to normal"]]],
        ["carbice", "Carburetor icing", "Manifold pressure and fuel flow drop for no reason.", [
            ["Carburetor heat", "On for a short time"], ["-", "Manifold pressure drops more at first. A slow rise after that means ice is melting."], ["?", "It was ice"], ["Carburetor heat", "Leave on until clear of icing"], ["Manifold pressure and temperatures", "Watch closely"], ["Carburetor temperature, when clear", "Back to normal"], ["?", "Heat doesn't remove it"], ["Carburetor alcohol", "On until the engine runs well"]]],
        ["deton", "Detonation or rough engine", "Hot cylinders, too much power, or a bad spark plug.", [
            ["Manifold pressure", "Reduce"], ["RPM", "Increase"], ["Mixture", "Richer"], ["Cowl flaps", "Open as needed"], ["Carburetor air", "Below 15 C in high blower, 40 C in low"], ["!", "Don't add manifold pressure to win back lost power."]]],
        ["oil", "Low oil pressure", "", [
            ["Oil temperature and warning light", "Check"], ["?", "Temperature is normal and the light is off"], ["-", "It is probably only the gauge."], ["?", "The light is on, but temperature is normal"], ["!", "The oil line to the gauge may be broken and pumping oil into the nacelle, which can start a fire."], ["-", "Shutting the engine down removes the danger."], [">", "feather"], ["?", "Pressure falls and temperature rises"], ["-", "The engine may be about to fail."], [">", "feather"]]]]],
    ["Gear, brakes and hydraulics", [
        ["gearlock", "Gear will not lock", "Or will not come down.", [
            ["?", "A main gear is down, but not locked"], ["Gear lever", "Neutral for a moment"], ["Auxiliary hydraulic pump", "On"], ["Gear lever", "Down"], ["-", "If it still isn't locked, land normally and get the nose wheel down quickly."],
            ["?", "The gear will not release"], ["Gear lever", "Down"], ["Auxiliary hydraulic pump", "On, full pressure"], ["-", "The gear falls by its own weight without pressure. Pulling G will not free it."],
            ["?", "The nose gear is down, but not locked"], ["Landing", "Hold the nose wheel off as long as possible"], ["Brakes", "Use little, use the whole runway"],
            ["?", "One main gear will not come down"], ["Gear", "Up again"], [">", "belly"], ["?", "Only the nose gear stays up"], [">", "noseup"]]],
        ["belly", "All gear up landing", "", [["Gear", "All up"], ["Flaps", "Full"], ["-", "If only one main gear fails to come down, retract the others and land this way."]]],
        ["noseup", "Nose gear up landing", "", [
            ["Passengers", "Move aft, balance about 33%"], ["-", "Two people from the middle to the rear move it about 1%. Past 35%, the tail can settle on the ground."], ["Seat belts", "Fastened"], ["Touchdown", "Normal, tail slightly low"], ["Elevator", "Hold the airplane level until it runs out"], ["Fuel selectors, while rolling", "Off"], ["Mixtures", "Idle cut-off"], ["Ignition", "Off"], ["Battery", "Off"], ["Brakes", "As little as possible"],
            ["?", "It stops with the tail on the ground"], ["!", "Keep everyone in their seats until the ground crew supports the airplane."]]],
        ["tire", "Flat tire", "", [
            ["?", "Nose wheel"], ["Passengers", "Move aft, balance 33%"], ["Nose wheel", "Hold off as long as possible"], ["Brakes", "Use little"],
            ["?", "Main gear"], ["Nose wheel", "Down quickly"], ["Direction", "Brake on the good side, steer with the nose wheel"], ["Control column", "Forward"], ["Outboard engine, flat side", "A little power if needed"], ["Taxi", "Slowly"]]],
        ["shimmy", "Nose wheel shimmy", "", [["?", "On takeoff"], ["Nose wheel", "Lift off as soon as possible"], ["?", "On landing"], ["Speed", "Slow down gradually"], ["?", "You know about it before landing"], ["Nose wheel", "Hold off as long as possible"]]],
        ["hyd", "Losing hydraulic fluid", "The quantity gauge is going down.", [
            ["Gear lever", "Neutral"], ["Flap lever", "5 degrees"], ["Windshield wipers", "Off"], ["Brakes", "Off"], ["Bypass valve", "Closed, let pressure build"], ["-", "Too fast means a drop from 3,000 to 2,700 psi in under a minute."], ["Pressure drop", "Check"], ["Gear lever", "Up, check the drop"], ["Flap lever", "Up, check the drop"], ["Gear, below 168 kt", "Down, check the drop"], ["Brakes", "Hold on, check the drop"],
            ["?", "The leak is in the gear-down line"], ["Gear lever", "Neutral at once"], ["Flaps, before landing", "Down first"], ["Gear lever", "Down after the flaps"],
            ["?", "The main fluid is gone"], ["-", "Nose wheel steering will not work."], ["Auxiliary pump selector", "Brake system, forward"], ["Auxiliary pump, just before touchdown", "Hold on"], ["-", "There is enough for full flaps and normal braking."], [">", "airbrake", "No brake pressure"],
            ["?", "Pressure or temperature is too high"], ["Bypass valve", "Open until you need hydraulics"]]],
        ["airbrake", "Stop with the air brakes", "No hydraulic pressure for the brakes.", [["Nose wheel", "On the ground first"], ["Speed", "Let it roll and slow down"], ["Air brakes", "Slowly, on and off, then more"], ["!", "Don't apply them suddenly, or before the nose wheel is down."]]]]],
    ["Flight and landing", [
        ["descent", "Emergency descent", "", [["=", "down"]]],
        ["ga4", "Go-around, four engines", "", [["Power", "Takeoff"], ["Airspeed", "Best climb"], ["Gear", "Up"], ["Flaps", "20 degrees"], ["Airspeed", "139 kt"], ["Then", "As a normal takeoff"]]],
        ["ga3", "Go-around, three engines", "", [["Power", "Takeoff"], ["Airspeed", "Best climb"], ["Gear", "Up"], ["Flaps, at the same time", "20 degrees"], ["Airspeed", "139 kt"], ["!", "Stay above the minimum engine-out control speed."]]],
        ["dump", "Dump fuel", "To get down to landing weight.", [
            ["Attitude", "Level"], ["Airspeed", "191 kt or less"], ["Gear and flaps", "Up"], ["Fuel quantity", "Check"], ["Dump handles, under the floor plate", "Fully aft, note the time"], ["-", "Dumping everything takes about 6 to 7 minutes, and leaves fuel for about 45 minutes at 75% power."],
            ["When done, dump handles", "Forward to drain"], ["Wait", "5 minutes"], ["Chutes, from the aft cabin", "Check no fuel runs out"], ["Dump handles", "Closed, fully forward"]]],
        ["ditch", "Ditching", "", [
            ["Cabin and airfoil heaters", "Off"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Open"], ["Relief valve, when pressure is gone", "Closed"], ["Loose items", "Secured"], ["Doors and windows", "Closed and latched"], ["Life rafts", "Out, and secured"], ["Extra fuel", "Dump, then close and retract"], ["Passengers", "Belts on, heads down, braced"],
            ["Gear", "Up"], ["Flaps", "Full"], ["-", "Ditch while you still have power."], ["Direction, calm sea", "Into the wind"], ["Direction, heavy sea", "Along the swells, on the back of one"], ["Approach", "Flat, power on, just above the stall"], ["Nose at touchdown", "5 to 10 degrees up"], ["!", "Never stall it in from a steep approach. Stay braced for a second, harder impact."],
            ["?", "Both engines are out on one side"], ["Power", "Only the good inboard engine"], ["?", "Any engine is out"], ["Airspeed", "Well above the stall until the flare"], ["?", "After it stops"], ["Lights", "Leave on"], ["Everyone", "Out into the rafts"]]]]],
    ["Electrical and autopilot", [
        ["genout", "Generator shows no load", "One ammeter reads zero, the others are normal.", [
            ["Its voltage", "Check, about 28"], ["Generator switch", "Off, watch the other ammeters"], ["?", "The other ammeters go up"], ["-", "Only the ammeter has failed."], ["Generator switch", "On, leave it on"],
            ["?", "Its voltage is zero"], ["Field circuit breaker", "Reset once"], ["If it trips again", "Leave it out, generator off"], ["Reverse-current breaker, junction box", "Check"], ["If it shows orange", "Generator off, use three"]]],
        ["genhigh", "Generator voltage too high", "One ammeter at full scale, others at zero, lights too bright.", [["Generator with the high reading", "Off"], ["Its field circuit breaker", "Out"], ["-", "It can't be repaired in flight."]]],
        ["inv", "Inverter failure", "The inverter light is on.", [["Inverter", "Other one"], ["-", "With one generator out, use only one inverter for takeoff and landing."]]],
        ["cb", "Circuit breaker out", "", [["Circuit breaker", "Reset once"], ["?", "It opens again"], ["Circuit", "Leave it off"], ["!", "Hold a breaker in only for a booster pump or feathering, and only if safety depends on it. It can start a fire."]]],
        ["vreg", "Voltage regulator too hot", "The red light on the overhead panel is on.", [["Auxiliary blower", "On at once"], ["?", "The light stays on for a few minutes"], ["Regulator compartment door", "Open and look"], ["If there is little air", "Leave the door open"], ["-", "Don't adjust the regulators in flight."]]],
        ["ap", "Autopilot problems", "", [
            ["?", "It will not turn on"], ["Turn knob", "In the detent"], ["Servo levers", "Off, down"], ["AC voltage", "Check, use the other inverter if low"], ["AC power", "On for 2 minutes first"], ["Release buttons on the wheels", "Out, not stuck"], ["Autopilot breakers and fuse", "Check"],
            ["?", "It turns itself off"], ["AC and DC power", "Check"], ["Turn knob, before engaging", "In the detent"], ["Autopilot breakers and fuse", "Check"],
            ["?", "Altitude control will not stay on"], ["Servo levers and pilot switch", "On first"], ["-", "The pitch knob does nothing while altitude control is on."],
            ["?", "It will not let go"], ["Servo levers", "Fully down, off"]]]]],
    ["Cabin and heating", [
        ["press", "Pressure control failure", "", [["Manual control door, supercharging panel", "Open, leave it open"], ["Cabin altitude buttons", "Press as needed"], ["-", "Closing the door goes back to automatic."], ["?", "The buttons don't work"], ["Cabin pressure relief valve", "Use it to control the pressure"]]],
        ["diff", "Cabin pressure too high", "The difference is above 4.2 psi.", [["Manual control door", "Open"], ["Altitude increase button", "Push"], ["?", "It stays high"], ["Cabin pressure relief valve", "Open as needed"], ["Cabin pressure breakers", "Check set"]]],
        ["super", "Cabin supercharger trouble", "", [
            ["?", "Oil pressure drops suddenly below 35 psi"], ["Supercharger", "Declutch"], ["?", "Oil pressure drops slowly and it gets hot"], ["Cooling turbine", "Off"], ["If pressure doesn't rise", "Declutch"], ["?", "No airflow, pressure and temperature normal"], ["Supercharger", "Declutch"],
            ["?", "Airflow jumps wildly"], ["Cooling turbine", "Off"], ["Engine RPM", "Up a lot, then back"], ["If it continues", "Declutch"], ["?", "Airflow swings regularly"], ["Cooling turbine", "Off"], ["-", "Declutch only if the oil is too hot or its pressure is low."], ["?", "Airflow stays high at lower RPM"], ["Cooling turbine", "Off"], ["?", "Airflow follows RPM and doesn't settle"], ["Supercharger", "Declutch"]]],
        ["heathot", "Cabin heater too hot", "Above 150 C.", [["Cabin heater master", "Off"], ["-", "It should cool down at once."], ["?", "You want it back"], ["Heater fuel system", "Other system"], ["Cabin heater master", "On"], ["Windshield heat", "35 to 0 vinyl warming"], ["Heater temperature", "Watch"], ["?", "Only the cabin is too hot"], ["Temperature control", "Lower"], ["Cabin attendant's panel, if needed", "Decrease, wait 10 minutes"]]],
        ["heatcold", "Cabin heater gives no heat", "", [
            ["Cabin heater breakers", "Check set"], ["?", "Fuel pressure shows, but no heat"], ["Heater", "Off 30 seconds, then on"], ["Heater, if still cold", "Off 30 seconds, other ignition, on"], ["Heater, if still cold", "Off 30 seconds, other fuel system, on"],
            ["?", "No fuel pressure and no heat"], ["Fuel in main tank 2", "Check"], ["Heater fuel system", "Other system"], ["If still cold", "Crossfeed"], ["If still cold, automatic bypass", "On"]]],
        ["antihot", "Airfoil heater too hot", "", [["Airfoil heater master", "Off"], ["?", "You need it"], ["Its fuel system", "Other system"], ["Airfoil heater master", "On, watch the temperature"], ["?", "It gets too hot again"], ["Airfoil heater master", "Off"], ["De-icer switch, if you must have it", "On and off by hand"], ["-", "Limits: 150 C, 185 C or 210 C, depending on the thermostats fitted."]]],
        ["anticold", "Airfoil heater gives no heat", "", [
            ["?", "Temperature shows, but no fuel pressure"], ["-", "Only the gauge has failed. Do nothing."], ["?", "Fuel pressure shows, but no heat"], ["Heater", "Off 30 seconds, then on"], ["Heater, if still cold", "Off 30 seconds, other ignition, on"], ["Heater, if still cold", "Off 30 seconds, other fuel system, on"],
            ["?", "One heater shows nothing"], ["Its fuel system", "Other system"], ["?", "All heaters show nothing"], ["Airfoil heater breakers", "Check set"], ["Inverter", "Check 26 volts"], ["Fuel in main tank 3", "Check"], ["Airfoil heater fuel system", "Crossfeed"], ["If still nothing", "Master off, fuel system normal"],
            ["?", "One wing heater is bad"], ["Wing heater breaker", "Out, the tail stays on"], ["?", "The tail heater is bad"], ["Tail heater breaker", "Out, the wings stay on"]]],
        ["windice", "Ice stays on the windshield", "After 10 to 15 minutes of anti-ice.", [["Passenger cold air outlets", "Close, 20 open at most"]]],
        ["blower", "Heater ground blowers", "On the ground only.", [["Cabin blower", "Needs ground power, or engines 2 and 3 above 1,000 RPM"], ["Airfoil blowers", "Need engines 2 and 4 above 1,000 RPM"], ["Their generators", "On"], ["Ground blower breakers", "Check set"]]]]]
];
const DC6_NNDOWN = [["Throttles", "Closed"], ["Descend, gear and flaps up", "Never-exceed speed, 260 kt at most"], ["-", "If you can't, descend as fast as the gear and flap speed limits allow, at 135 kt or more. If you must stay level, keep maximum cruise speed."]];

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
        const FP = this.fcPlan(this.fcRoute()), PL = FP ? FP.l : [], trip = FP ? PL[0][1] - PL[PL.length - 1][1] : 0, num = (x) => isFinite(x) ? dc6Thousands(this.units === "kg" ? x * KG_PER_LB : x) : "";
        const w = [0, 170, 190, 170, 170, 210, 230, 250], cell = (i, t, css, cls) => this.box((i ? "width:" + w[i] + "px;text-align:center" : "flex:1 1 auto;overflow:hidden") + ";white-space:nowrap;" + (css || ""), cls || "", t);
        const hd = this.box("position:absolute;left:0;right:0;top:114px;height:58px;line-height:50px;display:flex;border-bottom:5px solid #212326;font-size:32px;font-weight:700;color:#3e4044;padding:0 14px"); ["Point", "Course", "Distance", "Time", "ETA", "Plan fuel", "Passed", "Fuel left"].forEach((t, i) => hd.appendChild(cell(i, t))); p.appendChild(hd);
        const area = this.box("top:172px;bottom:112px", "x-scroll"); area.id = "xScroll"; area.setAttribute("data-drag", "nlog"); p.appendChild(area); let from = me && act ? this.gc(me, r[act]) : NaN;
        r.forEach((q, i) => {
            const l = i ? this.leg(r[i - 1], q) : null, on = i === act && i > 0, P = n.pass[q.n], ahead = !g && i >= act && act > 0, togo = ahead ? from + cum[i] - cum[act] : NaN, j = i * 7 % 5 - 2, line = this.box("position:relative;display:flex;align-items:center;height:98px;padding:0 14px;border-bottom:2px solid #a9abaa" + (P && !on ? ";color:#55585c" : ""), "", null, "nl:" + i);
            if (on) { line.appendChild(this.box("position:absolute;left:0;right:0;top:8px;bottom:8px;background:" + (this.dark ? "#6b5f1e" : DC6_HI))); }
            const pf = this.fcAt(PL, all - cum[i]), less = P && isFinite(pf) && P[1] < pf - Math.max(200, trip * 0.05), T = ";font-size:38px;position:relative";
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

/* NOTAMs in ordinary words, for every SkySlate tablet. Nothing is added to a notice, and the original stays one tap away. */
var PlainNotam = {
    D: [[/\bEXER(CISE)? CAUTION\b|\bCTN ADZ\b/g, 'take care'], [/\bWHEN TAX(G|IING)?\b/g, 'when taxiing on'], [/\bTAX\b/g, 'taxi'], [/\bPERS(ONNEL)? AND EQPT\b|\bMEN AND EQPT\b/g, 'people and equipment'], [/\bEQPT\b/g, 'equipment'], [/\bABM\b/g, 'beside'], [/\bFM\b/g, 'from'], [/\bRMK\s*:?/g, 'note:'], [/\bCONST\b/g, 'construction'], [/\bAPN\b/g, 'apron'], [/\bTHR\b/g, 'threshold'], [/\bSFC\b/g, 'surface'], [/\bVEH\b/g, 'vehicles'], [/\bFREQ\b/g, 'frequency'], [/\bOPS\b/g, 'operations'], [/\bEXP\b/g, 'expect'], [/\bDLA\b/g, 'delay'], [/\bMNM\b/g, 'minimum'], [/\bMIL\b/g, 'military'], [/\bU\/S\b|\bUNSERVICEABLE\b|\bOUT OF SERVICE\b|\bOTS\b/g, 'not working'], [/\bNOT AVBL\b|\bNOT AVAILABLE\b/g, 'not available'], [/\bCLSD\b/g, 'closed'], [/\bRWY\b/g, 'runway'], [/\bTWY\b/g, 'taxiway'], [/\bBTN\b/g, 'between'], [/\bDUE TO WIP\b|\bDUE WIP\b/g, 'because of work'], [/\bWIP\b/g, 'work in progress'], [/\bDUE( TO)?\b/g, 'because of'], [/\bMAINT\b/g, 'maintenance'], [/\bAVBL\b/g, 'available'], [/\bAPCH\b/g, 'approach'], [/\bACFT\b/g, 'aircraft'], [/\bOBST\b/g, 'obstacle'], [/\bLGTD?\b/g, 'lights'], [/\bPRKG\b/g, 'parking'], [/\bEXC\b/g, 'except'], [/\bTEMPO\b/g, 'for now'], [/\bAD\b/g, 'airport'], [/\bGP\b/g, 'glide path'], [/\bHGT\b/g, 'height'], [/\bELEV\b/g, 'elevation'], [/\bCTC\b/g, 'contact'], [/\bFLT\b/g, 'flight'], [/\bDEP\b/g, 'departure'], [/\bARR\b/g, 'arrival'], [/\bPROC\b/g, 'procedure'], [/\bSVC\b/g, 'service'], [/\bCTN\b/g, 'caution'], [/\bREF\b/g, 'see'], [/\bWEF\b/g, 'from'], [/\bTIL(L)?\b/g, 'until'], [/\bNR\b/g, 'number'], [/\bVCY\b/g, 'near'], [/\bWI\b/g, 'within'], [/\bADJ\b/g, 'next to'], [/\bINTL\b/g, 'international'], [/\bREQ\b/g, 'required'], [/\bPSN\b/g, 'position'], [/\bOPR\b/g, 'operating'], [/\bSTD\b/g, 'stand'], [/\bERECTED\b/g, 'standing']],
    KEEP: /^(ILS|LOC|VOR|DME|NDB|RNP|RNAV|GNSS|GPS|PAPI|ATIS|ATC|QNH|AGL|AMSL|AIP|SUP|SID|STAR|CAT|LDA|TORA|TODA|ASDA|UTC|MSL|FL|II|III|I|N|S|E|W|NE|NW|SE|SW|M|FT|NM|KM)$/,
    text: function (t) { var s = this; t = t.replace(/\s+/g, ' ').trim(); if (/[a-z]{4}/.test(t)) { return t; } this.D.forEach(function (d) { t = t.replace(d[0], '\u0001' + d[1] + '\u0002'); }); t = t.replace(/\u0001[^\u0002]*\u0002|[^\s\u0001]+/g, function (w) { if (w.charAt(0) === '\u0001') { return w.slice(1, -1); } var c = w.replace(/[^A-Z]/g, ''); return /\d/.test(w) || s.KEEP.test(c) || c.length === 1 ? w : w.toLowerCase(); }); return t.charAt(0).toUpperCase() + t.slice(1); },
    date: function (v) { v = typeof v === 'string' ? v.trim() : ''; var x = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):?(\d\d)/.exec(v); if (x) { return Date.UTC(+x[1], x[2] - 1, +x[3], +x[4], +x[5]) / 1000; } x = /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(v); return x ? Date.UTC(2000 + +x[1], x[2] - 1, +x[3], +x[4], +x[5]) / 1000 : null; },
    /* from and until, in seconds, or null when the notice does not say */
    times: function (n) { var r = [n.notam_raw, n.notam_report].filter(function (x) { return typeof x === 'string'; }).join(' '), b = /\bB\)\s*(\d{10})/.exec(r), c = /\bC\)\s*(\d{10})/.exec(r); return [this.date(n.date_effective) || (b ? this.date(b[1]) : null), this.date(n.date_expire) || (c ? this.date(c[1]) : null)]; },
    /* closed runways and dead approach aids first, cranes last */
    rank: function (t) { t = t.toUpperCase(); return /(RWY|RUNWAY)[^.]{0,60}(CLSD|CLOSED|NOT AVBL)|AD CLSD|AIRPORT CLOSED|AERODROME CLOSED/.test(t) ? 0 : /(ILS|LOC|GP|GLIDE|VOR|DME|RNP|PAPI|ALS)[^.]{0,50}(U\/S|UNSERVICEABLE|OUT OF SERVICE|NOT AVBL|OTS|SUSPENDED)|DISPLACED|(TORA|LDA|ASDA) /.test(t) ? 1 : /(TWY|TAXIWAY|APRON|STAND|GATE)/.test(t) ? 2 : /(CRANE|OBST|BIRD|GRASS|WIP)/.test(t) ? 4 : 3; },
    /* n is { t, a, b, r }: text, from, until, rank. 0 affects you, 1 take care, 2 for information, 3 not while you are there */
    level: function (n, at, rw) {
        if (at && ((n.a && n.a > at + 3600) || (n.b && n.b < at - 3600))) { return 3; } if (n.r > 1) { return n.r === 2 ? 1 : 2; }
        var T = n.t.toUpperCase(), q = T.match(/\b(?:RWY|RUNWAY|ILS|LOC|GP)\b[^.]{0,30}?\b(\d{2}[LRC]?)((?:\s*[\/,&]\s*|\s+AND\s+)\d{2}[LRC]?)*/), m = q && q[0].match(/\d{2}[LRC]?/g); if (!rw || !m || m.indexOf(rw) >= 0) { return 0; }
        return /CLSD|CLOSED/.test(T) && m.some(function (x) { return x.slice(0, 2) === rw.slice(0, 2) || Math.abs(parseInt(x, 10) - parseInt(rw, 10)) === 18; }) ? 0 : 1;
    }
};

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
        this.keyboard("Miles from " + c.a.id + " to the changeover point (1 to " + Math.floor(c.nm - 1) + "). Empty is automatic", "", 3, "nm", (v) => { const back = this.aidKey(c.b) + ">" + this.aidKey(c.a); if (v === "") { delete this.cops[c.id]; delete this.cops[back]; } else if (Number(v) >= 1 && Number(v) <= c.nm - 1) { delete this.cops[back]; const k = Object.keys(this.cops); if (k.length > 40) { delete this.cops[k[0]]; } this.cops[c.id] = Number(v); } else { this.toast("Use a number from 1 to " + Math.floor(c.nm - 1) + "."); return; } this.drawn = null; });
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

/* ---------- fuel chart in flight, ground speed between two VORs, and the flight computer ---------- */
DC6_GROUPS.eng.push(["fchart", "Fuel chart"]); DC6_GROUPS.fly.push(["gscheck", "Ground speed"], ["e6b", "Flight computer"]);
Object.assign(DC6_PAGES, { fchart: "pFchart", gscheck: "pGscheck", e6b: "pE6b" }); Object.assign(DC6_LIVE, { fchart: 1, gscheck: 1 });
const dc6NlTrack = DC6Efb.prototype.nlTrack, dc6MoreAct = DC6Efb.prototype.moreAct, dc6Move = DC6Efb.prototype.move, dc6Up = DC6Efb.prototype.up, dc6MoreTick = DC6Efb.prototype.moreTick;
Object.assign(DC6Efb.prototype, {
    /* a line that looks drawn by hand, always the same way for the same points */
    wob(P, a, seed) {
        let s = seed || 7; const r = () => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * a; }, o = []; P.forEach((p, i) => { if (!i) { o.push(p); return; } const q = P[i - 1], n = Math.max(1, Math.round(Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])) / 34)); for (let k = 1; k < n; k++) { o.push([q[0] + (p[0] - q[0]) * k / n + r(), q[1] + (p[1] - q[1]) * k / n + r()]); } o.push(p); });
        return "M" + o.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
    },
    svgText(x, y, t, z, c, a, hand, turn) { return '<text x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '"' + (turn ? ' transform="rotate(' + turn + " " + x.toFixed(0) + " " + y.toFixed(0) + ')"' : "") + ' style="font-family:' + (hand ? "PaperHand" : "Paper") + ";font-size:" + z + "px;font-weight:700;fill:" + this.ink(c) + ";text-anchor:" + (a || "middle") + '">' + String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>"; },
    zhm(s) { s = ((Math.round(s / 60) * 60) % 86400 + 86400) % 86400; const two = (x) => ("0" + Math.floor(x)).slice(-2); return two(s / 3600) + ":" + two(s % 3600 / 60); },

    /* ----- fuel chart: fuel aboard against the miles that are left, like the flight engineer's own graph ----- */
    fcRoute() { const r = this.routePts().pts, cum = [0]; for (let i = 1; i < r.length; i++) { cum.push(cum[i - 1] + this.gc(r[i - 1], r[i])); } return { r: r, cum: cum, all: cum[cum.length - 1] }; },
    fcGo(q) { const me = this.me(); if (!me || q.r.length < 2) { return NaN; } if (this.ground()) { return this.flown ? 0 : q.all; } const i = this.legNow(q.r); return this.gc(me, q.r[i]) + q.all - q.cum[i]; },
    /* the plan's line: [miles to go, pounds], and what has to stay in the tanks */
    fcPlan(q) {
        const F = this.plan && this.plan.fuel;
        if (F && this.navSource() !== "sb") { const a = this.sbWt(F.plan_takeoff), b = this.sbWt(F.plan_landing); if (a > 0 && b >= 0) { return { l: [[q.all, a], [0, b]], res: (this.sbWt(F.alternate_burn) || 0) + (this.sbWt(F.reserve) || 0), by: "SimBrief" }; } }
        if (F && this.navSource() === "sb") {
            let la = dc6Num(this.plan.origin.pos_lat), lo = dc6Num(this.plan.origin.pos_long), d = 0; const l = [[0, this.sbWt(F.plan_takeoff)]]; dc6Arr((this.plan.navlog || {}).fix).forEach((x) => { const a = dc6Num(x.pos_lat), b = dc6Num(x.pos_long), f = this.sbWt(x.fuel_plan_onboard); if (!isFinite(a) || !isFinite(b)) { return; } d += this.gc({ lat: la, lon: lo }, { lat: a, lon: b }); la = a; lo = b; if (isFinite(f) && f > 0) { l.push([d, f]); } });
            const end = this.sbWt(F.plan_landing), z = l[l.length - 1]; if (isFinite(end)) { if (d - z[0] < 1 && l.length > 1) { z[1] = end; } else { l.push([Math.max(d, 1), end]); } } const D = l[l.length - 1][0] || 1; return { l: l.filter((x) => isFinite(x[1])).map((x) => [q.all * (1 - x[0] / D), x[1]]), res: (this.sbWt(F.alternate_burn) || 0) + (this.sbWt(F.reserve) || 0), by: "SimBrief" };
        }
        const n = this.nl, k = n && n.fcp && !this.ground() ? n.fcp : null; if (k) { return k; } const w = this.planIn(), f = w.nm > 0 ? this.fuelNeed(w) : null; if (!f) { return null; } const air = !this.ground(), go = this.fcGo(q), have = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), top = air ? have : f.all - f.taxi, from = air && isFinite(go) ? go : q.all; const o = { l: [[from, top], [0, top - f.trip]], res: f.altn + f.res, by: "the tablet's own plan" }; if (air && n) { n.fcp = o; } return o;
    },
    fcAt(l, d) { if (!l.length) { return NaN; } if (d >= l[0][0]) { return l[0][1]; } for (let i = 1; i < l.length; i++) { if (d >= l[i][0]) { const a = l[i - 1], b = l[i]; return b[1] + (a[1] - b[1]) * (d - b[0]) / Math.max(0.1, a[0] - b[0]); } } return l[l.length - 1][1]; },
    fcMark(own) {
        const n = this.nl; if (!n) { return false; } const q = this.fcRoute(), go = this.fcGo(q), f = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"); if (!isFinite(go) || !(f > 0) || !(q.all > 0)) { return false; } n.fc = n.fc || []; const z = n.fc[n.fc.length - 1]; if (z && Math.abs(z[0] - go) < 2) { return false; } n.fc.push([Math.round(go * 10) / 10, Math.round(f), Math.round(this.sim("E:ZULU TIME", "seconds")), own ? 1 : 0]); if (n.fc.length > 60) { n.fc.splice(1, 1); } return true;
    },
    nlTrack(t, fuel, f) { dc6NlTrack.call(this, t, fuel, f); const n = this.nl; if (!n) { return; } if (!n.fcp && !this.plan) { this.fcPlan(this.fcRoute()); } if (n.fct === undefined || t - n.fct >= 900 || t < n.fct) { if (this.fcMark()) { n.fct = t; this.next = 0; } } },
    pFchart(p) {
        this.head(p, this.unitBtns()); const q = this.fcRoute(), note = (t) => p.appendChild(this.box("position:absolute;left:0;top:140px;right:0;font-size:44px;line-height:60px", "", t)); if (this.gpsClash()) { this.pClash(p); return; } if (this.mode() === "none" || q.r.length < 2) { note("Set up a flight, and your fuel is drawn here against the plan."); const b = this.btn("Set up flight", "tab:summary", "dk"); b.style.cssText = "position:absolute;left:0;top:240px"; p.appendChild(b); return; }
        const P = this.fcPlan(q); if (!P || P.l.length < 2) { note("There is no fuel plan for this flight yet."); return; } const g = this.ground(), n = this.nl && !(g && !this.flown && !(this.lg && this.lg.on)) ? this.nl : null, D = n && n.fc || [], go = this.fcGo(q), have = this.sim("FUEL TOTAL QUANTITY WEIGHT", "pounds"), air = !g && isFinite(go), k = this.units === "kg" ? KG_PER_LB : 1, all = Math.max(q.all, P.l[0][0], 1);
        const W = 1240, H = 930, x0 = 130, x1 = W - 20, y0 = 830, top = Math.max.apply(null, P.l.map((x) => x[1]).concat(D.map((x) => x[1])).concat([air ? have : 0])) * 1.08, X = (d) => x0 + (all - Math.max(0, Math.min(all, d))) / all * (x1 - x0), Y = (f) => y0 - Math.max(0, f) / top * (y0 - 30), nice = (v) => { const e = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), m = v / e; return (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1) * e; }, sf = nice(top * k / 6), sd = nice(all / 7); let s = "";
        for (let f = 0; f <= top * k; f += sf) { s += this.line_("M" + x0 + " " + Y(f / k).toFixed(1) + " H" + x1, (this.dark ? "#3a362f" : "#c3c5bf"), 2) + this.svgText(x0 - 16, Y(f / k) + 11, dc6Thousands(f), 30, "#55585c", "end"); } for (let d = 0; d <= all; d += sd) { s += this.line_("M" + X(d).toFixed(1) + " 30 V" + y0, (this.dark ? "#3a362f" : "#c3c5bf"), 2) + this.svgText(X(d), y0 + 44, Math.round(d), 30, "#55585c"); }
        if (P.res > 0) { s += '<path d="M' + x0 + " " + Y(P.res).toFixed(1) + " H" + x1 + " V" + y0 + " H" + x0 + ' Z" style="fill:#b32f35;opacity:.13"/>' + this.line_(this.wob([[x0, Y(P.res)], [x1, Y(P.res)]], 2, 11), "#b32f35", 4) + this.svgText(x0 + 24, Y(P.res) - 16, "to keep, " + this.wt(P.res), 44, "#b32f35", "start", 1); }
        s += this.line_("M" + x0 + " 30 V" + y0 + " H" + x1, "#212326", 5) + this.svgText((x0 + x1) / 2, y0 + 86, "Nautical miles to go", 30, "#212326"); const pl = P.l.map((x) => [X(x[0]), Y(x[1])]); s += this.line_(this.wob(pl, 1.6, 5), "#212326", 5); const m = all * 0.3; s += this.svgText(X(m), Y(this.fcAt(P.l, m)) - 24, "plan", 46, "#212326", "middle", 1);
        const now = D.concat(air ? [[go, have]] : []).map((x) => [X(x[0]), Y(x[1])]); if (now.length > 1) { s += this.line_(this.wob(now, 2.4, 8), "#3b45b4", 7); } D.forEach((x) => { const a = X(x[0]), b = Y(x[1]); s += this.line_("M" + (a - 11).toFixed(1) + " " + (b - 11).toFixed(1) + " L" + (a + 11).toFixed(1) + " " + (b + 12).toFixed(1) + " M" + (a + 12).toFixed(1) + " " + (b - 11).toFixed(1) + " L" + (a - 11).toFixed(1) + " " + (b + 11).toFixed(1), "#3b45b4", 6); });
        /* where you end up when nothing changes: what you really burned for each planned pound, over the part flown so far */
        const F0 = D[0], pn = air ? this.fcAt(P.l, go) : NaN, used = F0 && air ? F0[1] - have : NaN, want = F0 && air ? this.fcAt(P.l, F0[0]) - pn : NaN, rate = want > Math.max(300, (P.l[0][1] - P.l[P.l.length - 1][1]) * 0.08) ? Math.max(0.5, Math.min(2, used / want)) : 1, le = P.l[P.l.length - 1][1], lf = air ? this.landFuel() : NaN, end = isFinite(lf) ? lf : air ? have - (pn - le) * rate : NaN, ahead = pn - le > 1 ? (have - end) / (pn - le) : 1; if (air && go > 5) { const e = P.l.filter((x) => x[0] < go).map((x) => [X(x[0]), Y(have - (pn - x[1]) * ahead)]); s += '<path d="' + this.wob([[X(go), Y(have)]].concat(e), 1.2, 9) + '" style="fill:none;stroke:#3b45b4;stroke-width:4;stroke-dasharray:16 14;stroke-linecap:round"/>'; s += this.svgText(Math.max(x0 + 150, X(go) - 24), Y(have) + 62, "now, " + this.zhm(this.sim("E:ZULU TIME", "seconds")), 46, "#3b45b4", X(go) - 24 < x0 + 200 ? "start" : "end", 1); }
        p.appendChild(this.svg(0, 108, W, H, "", s)); const c = this.box("position:absolute;left:1290px;right:0;top:114px"), row = (a, v, col) => { const r = this.box("display:flex;align-items:center;height:92px;border-bottom:2px solid #a9abaa"); dc6Add(r, this.box("flex:1 1 auto;font-size:36px;white-space:nowrap", "", a), this.hand("font-size:60px;line-height:84px;color:" + (col || "#212326"), v)); c.appendChild(r); }, df = have - pn, B = "#3b45b4", red = "#b32f35", fl = this.flow(); p.appendChild(c);
        if (air) { row("Aboard now", this.wt(have), B); row("Plan says", this.wt(pn)); row("Difference", Math.abs(df) < 20 ? "none" : this.wt(Math.abs(df)) + (df < 0 ? " less" : " more"), df < -Math.max(200, want * 0.05) ? red : ""); row("Used an hour", fl > 100 ? this.wt(fl) : "--"); row("On landing", end > 0 ? this.wt(end) : "none left", end < P.res ? red : ""); row(end < P.res ? "Missing" : "To spare", this.wt(Math.abs(end - P.res)), end < P.res ? red : ""); const pc = Math.round((rate - 1) * 100); c.appendChild(this.box("margin-top:20px;font-size:52px;line-height:56px;color:" + (end < P.res || pc > 4 ? red : "#2c5f43"), "x-hand", end < P.res ? "not enough to keep the reserve" : pc > 4 ? "burning " + pc + "% more than planned, check mixtures" : pc < -4 ? "burning " + -pc + "% less than planned" : "going as planned")); }
        else { row("At takeoff", this.wt(P.l[0][1])); row("For the trip", this.wt(P.l[0][1] - P.l[P.l.length - 1][1])); row("On landing", this.wt(P.l[P.l.length - 1][1])); row("To keep", this.wt(P.res), red); if (D.length) { row("Points drawn", String(D.length), B); } }
        const f = this.box("position:absolute;left:1290px;right:0;bottom:70px;display:flex;flex-direction:column"), b1 = this.btn("Mark a point now", "more:fcm", air ? "dk" : ""), b2 = this.btn("Rub out the last one", "more:fcr"); b2.style.marginTop = "14px"; if (air) { f.appendChild(b1); } if (D.length > 0) { f.appendChild(b2); } p.appendChild(f);
        p.appendChild(this.box("position:absolute;left:0;bottom:0;font-size:30px;line-height:40px;white-space:nowrap", "x-mut", (air ? "A point is drawn every 15 minutes. The dashed line shows where you end up if nothing changes." : "Points are drawn by themselves after takeoff, every 15 minutes.") + " Plan by " + P.by + "."));
    },

    /* ----- ground speed between two VORs, by the clock ----- */
    gsPairs() { const r = this.routePts().pts.filter((x) => x.aid && x.aid.v), o = []; for (let i = 1; i < r.length; i++) { const nm = this.gc(r[i - 1], r[i]); if (nm >= 8) { o.push({ a: r[i - 1], b: r[i], nm: nm, crs: this.leg(r[i - 1], r[i]).inn }); } } return o; },
    gsLeg() {
        const l = this.gsPairs(), s = this.gk = this.gk || { log: [] }, mk = (x) => ({ a: x.a.n, af: x.a.aid.f, b: x.b.n, bf: x.b.aid.f, nm: x.nm, crs: x.crs }); if (s.own) { return s.own; } if (!l.length) { return null; }
        let i = s.i; if (i === undefined || !l[i] || s.key !== l.map((x) => x.a.n + x.b.n).join()) { s.key = l.map((x) => x.a.n + x.b.n).join(); const n = this.ground() ? null : this.copNow(); i = n ? l.findIndex((x) => x.a.n === n.a.id && x.b.n === n.b.id) : 0; s.i = i = i < 0 ? 0 : i; s.t0 = null; } return mk(l[i]);
    },
    gsTas() { const v = this.sim("AIRSPEED TRUE", "knots"); return v > 60 ? v : NaN; },
    /* over the station: the first starts the clock, the second stops it and starts the next leg */
    gsOver() {
        const L = this.gsLeg(), s = this.gk, z = this.sim("E:ZULU TIME", "seconds"); if (!L) { return; } if (s.t0 === null || s.t0 === undefined) { s.t0 = z; s.tas = [0, 0]; this.toast("The clock runs from " + L.a + ".", 4000); return; }
        const dt = ((z - s.t0) % 86400 + 86400) % 86400; if (dt < 60) { this.toast("That's too soon after " + L.a + "."); return; } const gs = L.nm / dt * 3600, tas = s.tas && s.tas[1] ? s.tas[0] / s.tas[1] : this.gsTas(); s.log.unshift({ n: L.a + " to " + L.b, nm: L.nm, dt: dt, gs: gs, w: isFinite(tas) ? gs - tas : NaN }); s.log = s.log.slice(0, 5); this.toast(L.a + " to " + L.b + ": " + Math.round(gs) + " knots over the ground.", 9000); const P = this.gsPairs(); if (!s.own && P[s.i + 1]) { s.i++; s.t0 = z; } else { s.t0 = null; } s.tas = [0, 0];
    },
    /* The needle of NAV 1 turns from TO to FROM when you pass over the station it is tuned to */
    gsWatch() {
        if (this.ground()) { if (this.gk) { this.gk.flag = 0; if (!this.flown) { this.gk.t0 = null; } } return; } const L = this.gsLeg(), s = this.gk; if (!L) { if (s) { s.flag = 0; } return; } const run = s.t0 !== null && s.t0 !== undefined, t = this.gsTas(); if (run && isFinite(t)) { s.tas = s.tas || [0, 0]; s.tas[0] += t; s.tas[1]++; }
        const f = this.sim("NAV ACTIVE FREQUENCY:1", "MHz"), st = Math.abs(f - Number(run ? L.bf : L.af)) < 0.01, fl = this.sim("NAV TOFROM:1", "enum"); if (!st || !(this.sim("NAV HAS NAV:1", "bool") > 0)) { s.flag = 0; return; } if (fl === 2 && s.flag === 1) { this.gsOver(); s.flag = 0; this.next = 0; return; } if (fl === 1 || fl === 2) { s.flag = fl; }
    },
    moreTick() { dc6MoreTick.call(this); this.gsWatch(); },
    pGscheck(p) {
        this.head(p); const L = this.gsLeg(), s = this.gk, z = this.sim("E:ZULU TIME", "seconds"); if (!L) { p.appendChild(this.box("position:absolute;left:0;top:140px;right:0;font-size:44px;line-height:60px", "", "Your route needs two VORs for this. You can also write in a distance from your chart.")); const b = this.btn("Write in a distance", "more:gsown", "dk"); b.style.cssText = "position:absolute;left:0;top:290px"; p.appendChild(b); return; }
        const run = s.t0 !== null && s.t0 !== undefined, dt = run ? ((z - s.t0) % 86400 + 86400) % 86400 : 0, f = this.sim("NAV ACTIVE FREQUENCY:1", "MHz"), dme = this.sim("NAV HAS DME:1", "bool") > 0 ? this.sim("NAV DME:1", "nautical miles") : NaN; let done = NaN; if (run && dme > 0) { done = Math.abs(f - Number(L.af)) < 0.01 ? dme : Math.abs(f - Number(L.bf)) < 0.01 ? L.nm - dme : NaN; } const gs = done > 6 && dt > 100 ? done / dt * 3600 : NaN, tas = this.gsTas(), kt = isFinite(gs) ? gs : isFinite(tas) && s.log[0] && isFinite(s.log[0].w) ? tas + s.log[0].w : NaN;
        const W = 1850, y = 120, x0 = 130, x1 = W - 130, hx = (x) => "M" + (x - 38) + " " + y + " L" + (x - 19) + " " + (y - 33) + " H" + (x + 19) + " L" + (x + 38) + " " + y + " L" + (x + 19) + " " + (y + 33) + " H" + (x - 19) + " Z", fr = Math.max(0, Math.min(1, isFinite(done) ? done / L.nm : isFinite(kt) ? dt / 3600 * kt / L.nm : 0)), px = x0 + 60 + (x1 - x0 - 120) * fr; let v = this.line_(this.wob([[x0 + 40, y], [x1 - 40, y]], 1.5, 3), "#212326", 5);
        if (run) { v += this.line_(this.wob([[x0 + 40, y], [px, y]], 2.2, 6), "#3b45b4", 10); } [[x0, L.a, L.af], [x1, L.b, L.bf]].forEach((q) => { v += '<path d="' + hx(q[0]) + '" style="fill:#e7e7e3;stroke:#212326;stroke-width:6"/><circle cx="' + q[0] + '" cy="' + y + '" r="7" style="fill:#212326"/>' + this.svgText(q[0], 56, q[1], 48, "#212326") + this.svgText(q[0], y + 82, q[2] || "", 32, "#55585c"); }); v += this.svgText(W / 2, y + 74, Math.round(L.nm) + " nm" + (isFinite(L.crs) ? ", course " + this.deg(L.crs) : ""), 34, "#55585c"); if (run) { v += this.svgText(x0 + 70, y - 34, "over at " + this.zhm(s.t0), 48, "#3b45b4", "start", 1) + '<path transform="translate(' + px.toFixed(0) + " " + y + ') rotate(90) scale(1.7)" d="M0 -26 C4 -26 5 -18 5 -12 L5 -5 L27 9 V15 L5 8 V18 L12 24 V28 L0 25 L-12 28 V24 L-5 18 V8 L-27 15 V9 L-5 -5 V-12 C-5 -18 -4 -26 0 -26Z" style="fill:#212326"/>'; }
        p.appendChild(this.svg(0, 108, W, 230, "", v)); const r = this.box("position:absolute;left:0;right:0;top:350px;display:flex"), one = (k, a, u, i) => { const c = this.box("flex:1 1 0;height:252px;padding:20px 30px" + (i ? ";margin-left:18px" : ""), "x-card"); dc6Add(c, this.box("font-size:34px;line-height:44px;color:#55585c", "", k), this.hand("font-size:104px;line-height:110px", a), this.box("font-size:32px;line-height:42px;white-space:nowrap;overflow:hidden", "", u)); r.appendChild(c); }, two = (x) => ("0" + Math.floor(x)).slice(-2), wd = isFinite(gs) && isFinite(tas) ? gs - tas : NaN; p.appendChild(r);
        one("Clock", run ? Math.floor(dt / 60) + ":" + two(dt % 60) : "0:00", run ? "minutes from " + L.a : "starts over " + L.a, 0); one("Ground speed", isFinite(gs) ? String(Math.round(gs)) : "--", isFinite(gs) ? "knots, so far" : run ? dme > 0 ? "one moment" : "known over " + L.b : "knots", 1); one("Wind", isFinite(wd) ? String(Math.abs(Math.round(wd))) : "--", isFinite(wd) ? "knots " + (wd >= 0 ? "behind you" : "against you") : isFinite(tas) ? "airspeed is " + Math.round(tas) + " knots true" : "knots", 1); one("Over " + L.b, run && isFinite(kt) ? this.zhm(s.t0 + L.nm / kt * 3600) : "--", run && isFinite(kt) ? "UTC" : "UTC, when the speed is known", 1);
        const a = this.box("position:absolute;left:0;top:632px;display:flex"); [["Over " + (run ? L.b : L.a) + " now", "more:gsover", "dk"]].concat(run ? [["Start again", "more:gsno", ""]] : [], this.gsPairs().length > 1 && !s.own ? [["Next leg", "more:gsnext", ""]] : [], [[s.own ? "Use my route" : "Write in a distance", "more:gsown", ""]]).forEach((x, i) => { const b = this.btn(x[0], x[1], x[2]); if (i) { b.style.marginLeft = "16px"; } a.appendChild(b); }); p.appendChild(a);
        const t = this.box("position:absolute;left:0;right:0;top:770px"), w = [0, 230, 300, 330, 340], cell = (i, x, css, cls) => this.box((i ? "width:" + w[i] + "px" : "flex:1 1 auto") + ";white-space:nowrap;" + (css || ""), cls || "", x), hd = this.box("display:flex;height:54px;border-bottom:5px solid #212326;font-size:32px;font-weight:700;color:#3e4044"); p.appendChild(t); ["Legs before", "Miles", "Time", "Ground speed", "Wind"].forEach((x, i) => hd.appendChild(cell(i, x))); t.appendChild(hd); if (!s.log.length) { t.appendChild(this.box("font-size:36px;line-height:72px", "x-mut", "Nothing yet.")); }
        s.log.slice(0, 3).forEach((x) => { const q = this.box("display:flex;align-items:center;height:80px;border-bottom:2px solid #a9abaa"), h = (i, y_) => { const c = cell(i, null); c.appendChild(this.hand("font-size:54px;line-height:74px", y_)); return c; }; dc6Add(q, cell(0, x.n, "font-size:40px;font-weight:700"), h(1, String(Math.round(x.nm))), h(2, Math.floor(x.dt / 60) + " min " + two(x.dt % 60)), h(3, Math.round(x.gs) + " kt"), h(4, isFinite(x.w) ? Math.abs(Math.round(x.w)) < 1 ? "none" : Math.abs(Math.round(x.w)) + (x.w > 0 ? " behind" : " against") : "--")); t.appendChild(q); });
        p.appendChild(this.box("position:absolute;left:0;bottom:0;font-size:30px;line-height:40px", "x-mut", "With the VOR on NAV 1 it starts and stops by itself when the needle turns from TO to FROM. No GPS is used. The speed so far needs a DME signal."));
    },

    /* ----- flight computer: the round slide rule, and the wind ----- */
    e6() { return this.e6v = this.e6v || { m: "time", gs: 215, nm: 100, ff: 2400, min: 45, tas: 225, crs: 90, wd: 45, ws: 20, cas: 180, alt: 10000, oat: -5 }; },
    /* what each page works out. r: what stands on the outer scale over 60, or over the inner number of the second mark */
    e6Out(o) {
        if (o.m === "time") { const h = o.nm / o.gs; return { t: "Time", v: h < 1 ? Math.floor(h * 60) + " min " + ("0" + Math.floor(h * 3600 % 60)).slice(-2) : Math.floor(h) + " h " + Math.round(h * 60 % 60) + " min", r: o.gs / 60, a: 60, b: h * 60, c: "Speed", d: Math.round(o.gs) + " kt" }; }
        if (o.m === "fuel") { const f = o.ff * o.min / 60; return { t: "Fuel", v: dc6Thousands(f) + " " + this.units, r: o.ff / 60, a: 60, b: o.min, c: "Fuel flow", d: dc6Thousands(o.ff) + " " + this.units }; }
        if (o.m === "air") { const p = Math.pow(1 - 6.8756e-6 * o.alt, 5.2559), th = (o.oat + 273.15) / 288.15, sg = p / th, tas = o.cas / Math.sqrt(sg), da = (1 - Math.pow(sg, 0.234969)) / 6.8756e-6; return { t: "True airspeed", v: Math.round(tas) + " kt", s: "Density altitude " + dc6Thousands(Math.round(da / 50) * 50) + " ft", r: tas / o.cas, a: null, b: o.cas, c: "Altitude", d: dc6Thousands(o.alt) + " ft" }; }
        const R = Math.PI / 180, x = (o.wd - o.crs) * R, si = o.ws * Math.sin(x) / o.tas; if (Math.abs(si) >= 1) { return { t: "Heading", v: "--", s: "The wind is too strong for this airspeed" }; } const wca = Math.asin(si) / R, gs = o.tas * Math.cos(wca * R) - o.ws * Math.cos(x); return { t: "Heading", v: this.deg(o.crs + wca), s: "Ground speed " + Math.round(gs) + " kt, drift " + Math.abs(Math.round(wca)) + (Math.round(wca) ? wca > 0 ? " left" : " right" : ""), gs: gs, wca: wca, hd: o.crs + wca };
    },
    e6Ring(r, inward, c) { let d = "", t = ""; const L10 = (v) => Math.log(v) / Math.LN10; for (let n = 100; n < 1000; n++) { const big = n < 200 ? n % 10 === 0 : n < 500 ? n % 50 === 0 : n % 100 === 0, mid = n < 200 ? n % 5 === 0 : n < 500 ? n % 10 === 0 : n % 50 === 0, ok = n < 200 ? n % 2 === 0 : n < 500 ? n % 5 === 0 : n % 10 === 0; if (!big && !mid && !ok) { continue; } const a = L10(n / 100) * 2 * Math.PI, s = big ? 34 : mid ? 23 : 14, q = inward ? r - s : r + s; d += "M" + (r * Math.sin(a)).toFixed(1) + " " + (-r * Math.cos(a)).toFixed(1) + "L" + (q * Math.sin(a)).toFixed(1) + " " + (-q * Math.cos(a)).toFixed(1); } [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90].forEach((v) => { const g = L10(v / 10) * 360; t += '<text transform="rotate(' + g.toFixed(2) + ") translate(0 " + (-(inward ? r - 60 : r + 42)) + ')" style="font-family:Paper;font-size:30px;font-weight:700;fill:' + this.ink(c) + ';text-anchor:middle">' + v + "</text>"; }); return '<path d="' + d + '" style="fill:none;stroke:' + c + ';stroke-width:3"/>' + t; },
    e6Turn(o) { const x = this.e6Out(o), L10 = (v) => Math.log(v) / Math.LN10; return x.r ? (L10(x.r) % 1 + 1) % 1 * 360 : 0; },
    pE6b(p) {
        const o = this.e6(), M = [["time", "Time and distance"], ["fuel", "Fuel"], ["air", "Airspeed"], ["wind", "Wind"]], x = this.e6Out(o), K = this.units, self = this; this.head(p, [this.btn("From the aircraft", "more:e6now")]); const tb = this.box("position:absolute;left:0;top:114px;display:flex;right:0"); M.forEach((q, i) => { const b = this.btn(q[1], "more:e6m," + q[0], o.m === q[0] ? "sel" : ""); b.style.cssText = "flex:1 1 0;padding:0" + (i ? ";margin-left:14px" : ""); tb.appendChild(b); }); p.appendChild(tb);
        const w = this.box("position:absolute;left:0;top:246px;width:880px;height:880px"); if (o.m !== "wind") {
            const g = this.e6Turn(o), L10 = (v) => (Math.log(v) / Math.LN10 % 1 + 1) % 1 * 360, mk = (v, c, op) => { const a = L10(v) + g; return '<path transform="rotate(' + a.toFixed(2) + ')" d="M0 -432 V-214" style="stroke:' + c + ";stroke-width:44;opacity:" + op + '"/>'; }; w.setAttribute("data-drag", "e6b");
            w.innerHTML = '<svg width="880" height="880" viewBox="-440 -440 880 880"><circle r="434" style="fill:#f3f3f0;stroke:#212326;stroke-width:5"/>' + this.e6Ring(330, false, "#212326") + '<circle r="328" style="fill:' + (this.dark ? "#322e26" : "#fffdf2") + ';stroke:#212326;stroke-width:4"/><g id="xDisc" transform="rotate(' + g.toFixed(2) + ')">' + this.e6Ring(326, true, "#212326") + "</g>" + (x.a ? mk(x.a, "#b32f35", ".28") : "") + mk(x.b, "#e3d64a", ".55") + '<circle r="196" style="fill:#e7e7e3;stroke:#212326;stroke-width:4"/>' + self.svgText(0, -56, x.c, 34, "#55585c") + self.svgText(0, 14, x.d, 62, "#212326") + self.svgText(0, 66, x.a ? "for 60 minutes" : "", 32, "#55585c") + "</svg>";
        } else if (isFinite(x.hd)) {
            const R = Math.PI / 180, k = 330 / Math.max(o.tas, x.gs), P = (a, l) => [l * Math.sin(a * R), -l * Math.cos(a * R)], G = P(o.crs, x.gs * k), H = P(x.hd, o.tas * k), cx = -(G[0] + H[0]) / 4, cy = -(G[1] + H[1]) / 4, ar = (a, b, c, z) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]), h = (t) => (b[0] - 30 * Math.cos(d + t)).toFixed(1) + " " + (b[1] - 30 * Math.sin(d + t)).toFixed(1); return self.line_("M" + a[0].toFixed(1) + " " + a[1].toFixed(1) + " L" + b[0].toFixed(1) + " " + b[1].toFixed(1) + " M" + h(0.45) + " L" + b[0].toFixed(1) + " " + b[1].toFixed(1) + " L" + h(-0.45), c, z); };
            w.innerHTML = '<svg width="880" height="880" viewBox="-440 -440 880 880"><circle r="434" style="fill:#f3f3f0;stroke:#212326;stroke-width:5"/>' + [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => { const q = P(a, 402); return self.svgText(q[0], q[1] + 11, a % 90 ? String(a / 10) : ["N", "E", "S", "W"][a / 90], a % 90 ? 30 : 38, a % 90 ? "#55585c" : "#212326"); }).join("") + '<g transform="translate(' + cx.toFixed(1) + " " + cy.toFixed(1) + ')">' + ar([0, 0], H, "#212326", 7) + ar([0, 0], G, "#3b45b4", 9) + (o.ws > 0 ? ar(H, G, "#b32f35", 7) : "") + "</g>" + [["heading and airspeed", "#212326"], ["course over the ground", "#3b45b4"], ["wind", "#b32f35"]].map((q, i) => self.svgText(0, 236 + i * 42, q[0], 42, q[1], "middle", 1)).join("") + "</svg>";
        } p.appendChild(w);
        const F = { time: [["gs", "Ground speed, kt"], ["nm", "Distance, nm"]], fuel: [["ff", "Fuel an hour, " + K], ["min", "Minutes"]], air: [["cas", "Airspeed, indicated, kt"], ["alt", "Altitude, ft"], ["oat", "Outside air, C"]], wind: [["tas", "True airspeed, kt"], ["crs", "Course"], ["wd", "Wind from"], ["ws", "Wind, kt"]] }[o.m], c = this.box("position:absolute;left:960px;right:0;top:262px"); p.appendChild(c);
        F.forEach((f) => { const r = this.box("display:flex;align-items:center;height:112px;border-bottom:2px solid #a9abaa", "", null, "more:e6e," + f[0]), v = this.box("width:270px;height:84px;border-radius:14px;background:#f3f3f0;padding:0 24px;text-align:right"); v.appendChild(this.hand("font-size:62px;line-height:80px", f[0] === "crs" || f[0] === "wd" ? this.deg(o[f[0]]) : dc6Thousands(o[f[0]]).replace(/^-?0$/, "0"))); dc6Add(r, this.box("flex:1 1 auto;font-size:40px", "", f[1]), v); c.appendChild(r); });
        const a = this.box("margin-top:34px;border-radius:10px;background:" + (this.dark ? "#6b5f1e" : DC6_HI) + ";padding:22px 34px 26px"); dc6Add(a, this.box("font-size:36px;line-height:46px;font-weight:600", "", x.t), this.hand("font-size:118px;line-height:120px", x.v)); if (x.s) { a.appendChild(this.box("font-size:36px;line-height:48px;font-weight:600", "", x.s)); } c.appendChild(a);
        c.appendChild(this.box("margin-top:26px;font-size:32px;line-height:44px", "x-mut", o.m === "wind" ? "Tap a number to change it. Course and wind both true, or both magnetic." : "Turn the wheel with your finger, or tap a number to write it. " + (o.m === "air" ? "True airspeed is on the outer scale, over the indicated one." : "The red mark is 60 minutes, the yellow one is your answer.")));
    },
    move(e) {
        const d = this.drag; if (!d || d.ink || !d.s || d.s.v !== "e6b") { dc6Move.call(this, e); return; } if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 10) { d.moved = true; } const b = d.s.node.getBoundingClientRect(), an = Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; if (d.an === undefined) { d.an = Math.atan2(d.y - b.top - b.height / 2, d.x - b.left - b.width / 2) * 180 / Math.PI; }
        let t = an - d.an; t = ((t + 540) % 360) - 180; d.an = an; d.lx = e.clientX; d.ly = e.clientY; const o = this.e6(), f = Math.pow(10, t / 360); if (o.m === "time") { o.gs = Math.max(60, Math.min(600, o.gs * f)); } else if (o.m === "fuel") { o.ff = Math.max(100, Math.min(9900, o.ff * f)); } else { o.cas = Math.max(80, Math.min(400, o.cas * f)); } d.e6 = true; const g = this.el("xDisc"); if (g && o.m !== "air" && Date.now() - (d.e6t || 0) < 90) { g.setAttribute("transform", "rotate(" + this.e6Turn(o).toFixed(2) + ")"); return; } d.e6t = Date.now(); const s = d.s.node; this.render(); d.s.node = document.querySelector("[data-drag=e6b]") || s;
    },
    up(e) { const d = this.drag; if (d && d.e6) { this.drag = null; this.letGo(); const o = this.e6(); ["gs", "ff", "cas"].forEach((k) => { o[k] = k === "ff" ? Math.round(o[k] / 10) * 10 : Math.round(o[k]); }); this.render(); return; } dc6Up.call(this, e); },
    moreAct(a) {
        const p = a.split(","), o = this.e6();
        if (p[0] === "fcm") { if (!this.fcMark(true)) { this.toast("There is a point here already."); } } else if (p[0] === "fcr") { const n = this.nl, z = n && n.fc && n.fc.pop(); if (z) { this.toast("Rubbed out the last point.", 6000, () => { n.fc.push(z); this.next = 0; }); } }
        else if (p[0] === "gsover") { this.gsOver(); } else if (p[0] === "gsno") { const s = this.gk, t = s.t0; s.t0 = null; this.toast("The clock is back to zero.", 6000, () => { s.t0 = t; this.next = 0; }); } else if (p[0] === "gsnext") { const s = this.gk, n = this.gsPairs().length; s.i = ((s.i || 0) + 1) % n; s.t0 = null; }
        else if (p[0] === "gsown") { this.gk = this.gk || { log: [] }; if (this.gk.own) { this.gk.own = null; this.gk.t0 = null; return; } this.keyboard("Miles between the two stations, from your chart", "", 4, "num", (v) => { const x = Number(v); if (v === "") { return; } if (x >= 5 && x <= 500) { this.gk.own = { a: "First", af: "", b: "Second", bf: "", nm: x, crs: NaN }; this.gk.t0 = null; } else { this.toast("Use a number from 5 to 500."); } this.drawn = null; }); }
        else if (p[0] === "e6m") { o.m = p[1]; } else if (p[0] === "e6e") { const D = { gs: ["Ground speed in knots", 30, 600], nm: ["Distance in nautical miles", 1, 5000], ff: ["Fuel an hour, in " + this.units, 50, 9900], min: ["Minutes", 1, 1440], cas: ["Indicated airspeed in knots", 60, 400], alt: ["Altitude in feet", 0, 30000], oat: ["Outside air temperature in C", -70, 50], tas: ["True airspeed in knots", 60, 500], crs: ["Course, 1 to 360", 0, 360], wd: ["Where the wind comes from, 1 to 360", 0, 360], ws: ["Wind in knots", 0, 200] }[p[1]]; this.keyboard(D[0], "", 5, p[1] === "oat" ? "sign" : "num", (v) => { const x = Number(v); if (v === "") { return; } if (x >= D[1] && x <= D[2]) { o[p[1]] = x; } else { this.toast("Use a number from " + D[1] + " to " + D[2] + "."); } this.drawn = null; }); }
        else if (p[0] === "e6now") {
            const v = (n, u) => this.sim(n, u), set = (k, x, lo, hi) => { if (isFinite(x) && x >= lo && x <= hi) { o[k] = Math.round(x); return true; } return false; }, g = this.ground(), f = this.flow() * (this.units === "kg" ? KG_PER_LB : 1), l = this.fcGo(this.fcRoute()); if (!g) { set("gs", v("GROUND VELOCITY", "knots"), 30, 600); set("tas", v("AIRSPEED TRUE", "knots"), 60, 500); set("cas", v("AIRSPEED INDICATED", "knots"), 60, 400); set("crs", v("GPS GROUND MAGNETIC TRACK", "degrees"), 0, 360); set("alt", v("PRESSURE ALTITUDE", "feet"), 0, 30000); }
            set("nm", l, 1, 5000); set("ff", f, 50, 9900); set("oat", v("AMBIENT TEMPERATURE", "celsius"), -70, 50); set("ws", v("AMBIENT WIND VELOCITY", "knots"), 0, 200); const m = v("MAGVAR", "degrees") || 0; set("wd", ((v("AMBIENT WIND DIRECTION", "degrees") - m) % 360 + 360) % 360, 0, 360); o.min = Math.max(1, Math.min(1440, Math.round(o.nm / o.gs * 60))); this.toast(g ? "On the ground: wind, air and distance only." : "Filled in from the aircraft. The wind is magnetic.", 4000);
        } else { dc6MoreAct.call(this, a); }
    }
});

/* ---------- your real tablet ----------
 * Used by every tablet. While an iPad, tablet or phone is looking, this sends what is on the cockpit tablet's screen to the SkySlate
 * app on this PC, a changed part at a time, and does here what is touched there. Nothing runs unless the pilot turned it on in the
 * app, which then adds SKYSLATE_LINK to this package. When nobody looks, it only says every 10 seconds that the aircraft is here.
 *
 * o.root()     the element that is the whole screen
 * o.depth(el)  0: hidden, send it empty. 1: send its children one by one. 2: send all of it at once
 * o.pen()      a pen is in hand, so a drag writes and does not scroll
 * o.scrolled(el), o.watch(on)   optional
 * o.slide(el)  the map or chart that this element belongs to when a finger can move it, else null. The real tablet then moves its own
 *              picture under the finger at once, and the cockpit's picture replaces it when it arrives
 * o.redraw(el) draw a moved map now instead of a little later
 * A canvas with skyDraw() is sent as a list of lines and words, and drawn again on the real tablet */
function skyLink(o) {
    var port = 0, bad = 0, boot = Date.now().toString(36) + Math.random().toString(36).substr(2, 6), on = false, sent = {}, meta = '', tops = {}, dirty = true, busy = false, full = true, eye = null, pics = 0, late = 0, turn = 1, soon = null, last = 0, whole = 0, urls = {}, round = 0;
    function each(l, f) { for (var i = 0; i < l.length; i++) { f(l[i], i); } }
    function post(path, body, ms, cb) {
        var L = window.SKYSLATE_LINK, done = false, x = null, end = function (r) { if (done) { return; } done = true; if (x) { x.onload = x.onerror = x.ontimeout = null; x = null; } cb(r); };
        if (!L || !L.key) { return; }
        body.key = L.key; body.family = L.family; body.boot = boot;
        try {
            x = new XMLHttpRequest(); x.open('POST', 'http://127.0.0.1:' + L.ports[port % L.ports.length] + path, true); x.timeout = ms; x.setRequestHeader('Content-Type', 'text/plain');
            x.onload = function () { var r = null; try { r = x.status === 200 ? JSON.parse(x.responseText) : null; } catch (e) { /* none */ } end(r); }; x.onerror = x.ontimeout = function () { end(null); };
            x.send(JSON.stringify(body));
        } catch (e) { end(null); }
    }
    /* is the app there, and is anyone looking. The answer also has the address for the real tablet, which the cockpit shows as a QR code */
    var info = { urls: [], up: null, seen: false }, helloT = null;
    function hello() {
        clearTimeout(helloT); post('/cockpit', {}, 5000, function (r) {
            clearTimeout(helloT);
            info.up = !!r; info.seen = !!(r && r.watching); info.old = !!(r && !r.urls); if (r && r.urls) { info.urls = r.urls; } if (!r) { info.urls = []; }
            if (!r) { bad++; port++; look(false); helloT = setTimeout(hello, bad < 4 ? 4000 : 15000); return; }
            bad = 0; look(!!r.watching); helloT = setTimeout(hello, r.watching ? 4000 : asked && Date.now() - asked < 5000 ? 1500 : 10000);
        });
    }
    function restart() { sent = {}; whole = 0; meta = ''; tops = {}; full = true; dirty = true; each(o.root().querySelectorAll('canvas,img'), function (c) { c.skyPic = null; }); }
    function look(v) {
        if (v === on) { return; } on = v; restart(); if (o.watch) { try { o.watch(on); } catch (e) { /* none */ } }
        if (eye) { eye.disconnect(); eye = null; } guard(on);
        if (!on) { if (hold) { act(['up', hold.lx, hold.ly, false]); } return; }
        if (window.MutationObserver) { eye = new MutationObserver(function (l) { each(l, function (m) { mark(m.target); }); dirty = true; hurry(15); }); eye.observe(o.root(), { attributes: true, childList: true, characterData: true, subtree: true }); }
        round++; show(round); touch(round); // a new round ends the loops of the one before
    }
    /* what changed since the last look: the element and everything it is in. Only these are read again, so the sim has little to do */
    function mark(e) { while (e && e !== document && e.skyT !== turn) { e.skyT = turn; e = e.parentNode; } }
    /* what is on the screen */
    function html(e) {
        each(e.getElementsByTagName('input'), function (i) { if (i.getAttribute('value') !== i.value) { i.setAttribute('value', i.value); } });
        return e.outerHTML;
    }
    /* A chart lives in the sim's own memory. Navigraph's picture can be read and sent. LIDO's cannot be copied, so its address goes to the
       SkySlate app on this PC, which gets it for the real tablet. Everything else is copied from the screen */
    function pictures(e, out) {
        each(e.getElementsByTagName('canvas'), function (c) {
            if (c.skyPic || !c.width) { return; } var d = ''; try { d = c.skyDraw ? 'draw:' + c.skyDraw() : c.toDataURL('image/jpeg', 0.82); } catch (x) { /* the sim may not allow it */ }
            c.skyPic = boot + (++pics); c.setAttribute('data-pic', c.skyPic); out[c.skyPic] = d.length > 100 ? d : '';
        });
        each(e.querySelectorAll('#ch-c img,#xView img'), function (g) {
            var k; if (g.skyPic || !(g.skyBlob || g.skyUrl)) { if (!g.skyPic) { copy(g, out); } return; } k = g.skyPic = boot + (++pics); g.setAttribute('data-pic', k);
            if (g.skyBlob) { var r = new FileReader(); r.onload = function () { later(g, k, '' + r.result); }; r.readAsDataURL(g.skyBlob); return; }
            setTimeout(function () { if (g.skyPic === k) { post('/fetch', { url: g.skyUrl, pic: k }, 25000, function (a) { if (!a || !a.ok) { later(g, k, paint(g) || 'none'); } }); } }, 500);
        });
    }
    function paint(g) { var c, k, d = ''; try { c = document.createElement('canvas'); k = Math.min(1, 1900 / Math.max(g.naturalWidth, g.naturalHeight)); c.width = Math.round(g.naturalWidth * k); c.height = Math.round(g.naturalHeight * k); c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 0; } catch (x) { d = ''; } return d.length > 100 ? d : ''; }
    /* taken again after a while, in case the sim was still drawing it */
    function copy(g, out) {
        if (!g.complete || !g.naturalWidth) { return; } var k = g.skyPic = boot + (++pics), d = paint(g); g.setAttribute('data-pic', k); out[k] = d || 'none';
        if (d) { setTimeout(function () { var n = on && g.skyPic === k && document.contains(g) ? paint(g) : ''; if (n && n.length !== d.length) { later(g, k, n); } }, 1800); }
    }
    /* a picture that is ready after its place on the screen was sent */
    function later(g, k, d) { if (on && g.skyPic === k) { urls[k] = d; dirty = true; hurry(0); } }
    /* A big part of the screen is sent in pieces, so that a clock or a bar that moves does not send everything around it again. Drawings (svg) stay whole */
    function parts(e) {
        if (e.skyBig === undefined) { e.skyBig = 0; } if (e.skyBig < 9000 || e.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !e.children.length || e.children.length > 80) { return false; }
        for (var i = 0; i < e.childNodes.length; i++) { var n = e.childNodes[i]; if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { return false; } if (/^(canvas|img|br)$/i.test(n.nodeName)) { return false; } } return true;
    }
    function walk(e, path, now, out, all) {
        var d = o.depth(e), h, n; if (!all && e.skyT !== turn - 1 && e.skyAt === path && e.skyD0 === d && sent[path] !== undefined) { keep.push(path); return; } e.skyAt = path; e.skyD0 = d;
        if (d === 2 && parts(e)) { d = 1; }
        if (d === 2) { pictures(e, out.pics); h = html(e); e.skyBig = h.length; if (parts(e)) { d = 1; h = e.cloneNode(false).outerHTML; } } else { h = e.cloneNode(false).outerHTML; } n = d === 1 ? e.children.length : 0;
        now[path] = 1; if (sent[path] !== h + d + (n || '')) { sent[path] = h + d + (n || ''); out.parts.push([path, d, h, n]); }
        if (d === 1) { each(e.children, function (c, i) { walk(c, path + '.' + i, now, out, all); }); }
    }
    var keep = [];
    function find(path) { var e = o.root(), p = path.split('.'), i; for (i = 1; e && i < p.length; i++) { e = e.children[+p[i]]; } return e; }
    function where(e) { var r = o.root(), p = []; while (e && e !== r) { p.unshift([].indexOf.call(e.parentNode.children, e)); e = e.parentNode; } return e ? ['0'].concat(p).join('.') : ''; }
    /* at most about ten times a second, and at once after a touch */
    function hurry(ms) { if (!on) { return; } ms = Math.max(ms, ms ? 85 - (Date.now() - last) : 0); if (soon && soon.at <= Date.now() + ms) { return; } if (soon) { clearTimeout(soon.t); } soon = { at: Date.now() + ms, t: setTimeout(function () { soon = null; push(); }, ms) }; }
    function show(n) { if (!on || n !== round) { return; } if (Date.now() - late > 950) { dirty = true; push(); } setTimeout(function () { show(n); }, 1000); }
    function push() {
        if (!on || busy || !dirty) { return; }
        dirty = false; last = late = Date.now(); turn++; keep = []; var r = o.root(), out = { parts: [], pics: urls }, now = {}, sc = [], m, k, all = !eye || late - whole > 6000; urls = {}; if (!r) { return; } if (all) { whole = late; }
        try { walk(r, '0', now, out, all); } catch (e) { return; }
        for (k in sent) { if (!now[k] && !keep.some(function (p) { return k === p || k.indexOf(p + '.') === 0; })) { delete sent[k]; } }
        each(r.querySelectorAll('.scroll,.x-scroll,.x-list'), function (e) { var p; if (!e.clientHeight) { return; } p = where(e); if ((tops[p] || 0) !== e.scrollTop) { tops[p] = e.scrollTop; sc.push([p, e.scrollTop]); } });
        if (all) { css = []; each(document.querySelectorAll('link[rel=stylesheet]'), function (l) { css.push(l.getAttribute('href')); }); each(document.querySelectorAll('style'), function (s) { css.push('*' + s.textContent); }); }
        m = JSON.stringify({ v: 2, w: r.clientWidth, h: r.clientHeight, pen: !!o.pen(), css: css }); if (m === meta && !out.parts.length && !sc.length && !Object.keys(out.pics).length) { return; }
        busy = true; post('/push', { full: full, meta: m === meta ? null : JSON.parse(m), parts: out.parts, pics: out.pics, scroll: sc }, 8000, function (a) {
            busy = false; full = false; meta = m; if (!a || a.again) { restart(); hurry(a ? 0 : 1000); } else if (!a.watching) { look(false); } else if (dirty) { hurry(15); }
        });
    }
    var css = [];
    /* what is touched there */
    var hold = null, mine = false;
    function mouse(t, e, x, y) {
        var v; try { v = new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: t === 'mouseup' || t === 'click' ? 0 : 1 }); } catch (q) { v = document.createEvent('MouseEvents'); v.initMouseEvent(t, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null); }
        mine = true; try { e.dispatchEvent(v); } finally { mine = false; }
    }
    /* The PC's mouse rests somewhere on the cockpit's tablet and keeps reporting it. While a finger is down that would pull every line and map
       to it, so it is not heard then. Pressing its button ends a finger that was forgotten */
    var GUARD = ['mousemove', 'mouseover', 'mouseout', 'mouseenter', 'mouseleave', 'mouseup', 'mousedown', 'click'], ears = false;
    function hush(e) { if (mine || !hold) { return; } if (e.type === 'mousedown' && Date.now() - hold.t > 1500) { act(['up', hold.lx, hold.ly, false]); return; } e.stopImmediatePropagation(); e.preventDefault(); }
    function guard(v) { if (v === ears) { return; } ears = v; each(GUARD, function (t) { window[v ? 'addEventListener' : 'removeEventListener'](t, hush, true); }); each(['input', 'change', 'scroll'], function (t) { document[v ? 'addEventListener' : 'removeEventListener'](t, typed, true); }); }
    function typed(e) { if (e.type !== 'scroll') { mark(e.target); } dirty = true; hurry(15); }
    function wheel(e, x, y, d) { var v; try { v = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: d }); } catch (q) { v = document.createEvent('Event'); v.initEvent('wheel', true, true); v.deltaY = d; v.clientX = x; v.clientY = y; } e.dispatchEvent(v); }
    /* What was touched must still be there. The page may have moved a little while the finger came down, so when the place holds something else,
       the same button is looked for. Only when it is really gone, nothing is pressed */
    var KEYS = ['data-act', 'data-tile', 'data-at', 'data-nav', 'data-drag', 'data-slide', 'data-box', 'id'];
    function name(e) { var r = o.root(), i; for (; e && e !== r && e.getAttribute; e = e.parentNode) { for (i = 0; i < KEYS.length; i++) { if (e.getAttribute(KEYS[i])) { return KEYS[i] + '=' + e.getAttribute(KEYS[i]) + '|' + (e.getAttribute('data-a') || ''); } } } return ''; }
    function aim(q) {
        var e, n = q[4], b, x, y, k, best = null; b = o.root().getBoundingClientRect(); x = b.left + q[5]; y = b.top + q[6]; e = document.elementFromPoint(x, y); if (e && o.root().contains(e) && name(e) === n) { return { e: e, x: x, y: y }; }
        e = find(q[1]); if (e && name(e) === n) { b = e.getBoundingClientRect(); if (b.width) { return { e: e, x: b.left + b.width * q[2], y: b.top + b.height * q[3] }; } } if (!n) { return null; }
        k = n.split('='); each(o.root().querySelectorAll('[' + k[0] + ']'), function (c) { if (name(c) !== n) { return; } var r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x) + Math.abs(r.top + r.height / 2 - y); if (r.width && (!best || d < best.d)) { best = { e: c, x: r.left + r.width / 2, y: r.top + r.height / 2, d: d }; } }); return best;
    }
    /* how far the picture under the finger has moved, so the real tablet knows what it still has to add */
    function told(x, y) { if (!hold || !hold.s) { return; } if (o.redraw) { try { o.redraw(hold.s); } catch (e) { /* none */ } } hold.s.setAttribute('data-far', hold.id + ',' + x + ',' + y); mark(hold.s); }
    function act(q) {
        var e, b, x, y; dirty = true;
        if (q[0] === 'scroll') { e = find(q[1]); if (e) { e.scrollTop = q[2]; tops[q[1]] = e.scrollTop; if (o.scrolled) { o.scrolled(e); } } return; }
        if (q[0] === 'move' || q[0] === 'up') {
            if (!hold) { return; } hold.t = Date.now(); hold.lx = q[1]; hold.ly = q[2]; x = hold.x + q[1]; y = hold.y + q[2]; b = document.elementFromPoint(x, y); b = b && o.root().contains(b) ? b : hold.e; if (!document.contains(hold.e)) { hold.e = b; }
            if (q[0] === 'move') { mouse('mousemove', b, x, y); told(q[1], q[2]); return; } e = hold; b = Math.abs(q[1]) + Math.abs(q[2]) < 12 ? e.e : b; if (Math.abs(q[1]) + Math.abs(q[2]) >= 12) { mouse('mousemove', b, x, y); } mouse('mouseup', b, x, y); told(q[1], q[2]); if (q[3]) { mouse('click', b, x, y); } hold = null; return;
        }
        if (hold) { act(['up', hold.lx, hold.ly, false]); } b = aim(q); if (!b) { return; } e = b.e; x = b.x; y = b.y;
        if (q[0] === 'tap') { hold = { t: Date.now(), lx: 0, ly: 0 }; mouse('mousedown', e, x, y); mouse('mouseup', e, x, y); mouse('click', e, x, y); hold = null; } else if (q[0] === 'down') { hold = { e: e, x: x, y: y, lx: 0, ly: 0, t: Date.now(), id: q[7], s: o.slide ? o.slide(e) : null }; each(o.root().querySelectorAll('[data-far]'), function (c) { c.removeAttribute('data-far'); }); mouse('mousedown', e, x, y); } else if (q[0] === 'wheel') { wheel(e, x, y, q[7]); }
    }
    /* moves that came together count as one, except when a line is drawn */
    function take(l) { l = l || []; each(l, function (q, i) { var n = l[i + 1]; if (q[0] === 'move' && n && (n[0] === 'move' || n[0] === 'up') && hold && hold.s) { return; } try { act(q); } catch (e) { /* the next one */ } }); if (l.length) { hurry(0); } }
    function touch(n) {
        if (!on || n !== round) { return; }
        post('/wait', {}, 16000, function (r) { if (r) { take(r.events); } setTimeout(function () { touch(n); }, r ? 0 : 1000); });
    }
    setTimeout(hello, 3000); var asked = 0;
    /* for the page with the QR code: off, wait, gone, ready or on */
    return { state: function () { var n = Date.now(), L = window.SKYSLATE_LINK; if (!L || !L.key) { return 'off'; } if (n - asked > 5000 && !info.seen) { clearTimeout(helloT); hello(); } asked = n; return info.up === null ? 'wait' : !info.up ? 'gone' : info.old ? 'old' : info.seen ? 'on' : info.urls.length ? 'ready' : 'wait'; }, urls: function () { return info.urls; } };
}
/* the words for that page, the same in every aircraft: headline and text */
var SKYFAR = {
    off: ['Switch it on once on your PC', 'Open SkySlate on your PC, choose Settings, and switch on Your real tablet. Then restart your flight. After that, the code is always here.'],
    wait: ['Getting the address', 'One moment.'],
    gone: ['SkySlate is not running on your PC', 'Open the SkySlate app on your PC. The code appears here by itself.'],
    old: ['Update the SkySlate app on your PC', 'It is older than this tablet. Open it on your PC and update it, then come back here.'],
    ready: ['Scan this code with your tablet', 'Use the camera of your Android tablet, iPad or phone, on the same Wi-Fi as your PC. Then tap the page once, so it fills the screen.'],
    on: ['Your tablet is connected', 'Everything you do on one shows on the other. To add another tablet or phone, scan the code with it.']
};

/* ---------- a QR code for a short address, as an svg path ----------
 * Byte mode, error correction L, version 4 or 5, which holds up to 106 letters. One block, so no interleaving is needed. */
function skyQR(text) {
    var V = text.length <= 78 ? [33, 80, 20, 26] : text.length <= 106 ? [37, 108, 26, 30] : null, i, j, k, x, y, d = '', B = [], G = [1], E = [], L = [], n, M, F; if (!V) { return null; } n = V[0]; for (i = 0; i < text.length; i++) { if (text.charCodeAt(i) > 126) { return null; } }
    var bits = function (v, l) { for (var q = l - 1; q >= 0; q--) { d += v >> q & 1; } }; bits(4, 4); bits(text.length, 8); for (i = 0; i < text.length; i++) { bits(text.charCodeAt(i), 8); } bits(0, 4); while (d.length % 8) { d += '0'; } for (i = 0; i < d.length; i += 8) { B.push(parseInt(d.substr(i, 8), 2)); } for (i = 0; B.length < V[1]; i++) { B.push(i % 2 ? 17 : 236); }
    /* the check bytes: division in GF(256) */
    for (i = 0, x = 1; i < 255; i++) { E[i] = x; L[x] = i; x <<= 1; if (x > 255) { x ^= 285; } } var mul = function (a, b) { return a && b ? E[(L[a] + L[b]) % 255] : 0; };
    for (i = 0; i < V[2]; i++) { var N = G.concat(0); for (j = 0; j < G.length; j++) { N[j + 1] ^= mul(G[j], E[i]); } G = N; } var R = B.slice(); for (i = 0; i < V[2]; i++) { R.push(0); } for (i = 0; i < V[1]; i++) { k = R[i]; if (k) { for (j = 0; j < G.length; j++) { R[i + j] ^= mul(G[j], k); } } } B = B.concat(R.slice(V[1]));
    /* M: dark or light. F: this place has a fixed meaning */
    M = []; F = []; for (y = 0; y < n; y++) { M.push([]); F.push([]); } var put = function (r, c, v) { if (r >= 0 && c >= 0 && r < n && c < n) { M[r][c] = v ? 1 : 0; F[r][c] = 1; } };
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) { for (y = -1; y < 8; y++) { for (x = -1; x < 8; x++) { put(p[0] + y, p[1] + x, y >= 0 && y < 7 && x >= 0 && x < 7 && (y === 0 || y === 6 || x === 0 || x === 6 || (y > 1 && y < 5 && x > 1 && x < 5))); } } });
    for (i = 8; i < n - 8; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); } for (y = -2; y < 3; y++) { for (x = -2; x < 3; x++) { put(V[3] + y, V[3] + x, Math.max(Math.abs(x), Math.abs(y)) !== 1); } } put(n - 8, 8, 1);
    /* level L with mask 0 */
    var f = 0x77C4; for (i = 0; i < 15; i++) { k = f >> i & 1; if (i < 6) { put(i, 8, k); } else if (i < 8) { put(i + 1, 8, k); } else { put(n - 15 + i, 8, k); } if (i < 8) { put(8, n - 1 - i, k); } else if (i === 8) { put(8, 7, k); } else { put(8, 14 - i, k); } }
    var bit = 0, up = true; for (x = n - 1; x > 0; x -= 2) { if (x === 6) { x = 5; } for (j = 0; j < n; j++) { y = up ? n - 1 - j : j; for (k = 0; k < 2; k++) { if (!F[y][x - k]) { M[y][x - k] = (B[bit >> 3] >> (7 - (bit & 7)) & 1) ^ ((y + x - k) % 2 === 0 ? 1 : 0); bit++; } } } up = !up; }
    d = ''; for (y = 0; y < n; y++) { for (x = 0; x < n; x++) { if (M[y][x]) { for (k = x; k < n && M[y][k]; k++) { /* one line for neighbours */ } d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + (k - x) + 'v1h-' + (k - x) + 'z'; x = k; } } }
    return { n: n + 8, d: d, svg: function (z) { return '<svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" width="' + z + '" height="' + z + '" style="display:block"><path fill="#fff" d="M0 0h' + (n + 8) + 'v' + (n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>'; } };
}

registerInstrument("dc6-efb-app", DC6Efb);

