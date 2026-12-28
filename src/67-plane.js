/* ================= The aircraft from above, to scale =================
   Our own drawing, nose up, in metres from the nose (m) and from the centre line. Measured from Boeing's airport planning
   documents: D6-58325-7 (737) and D6-58329 / D6-58329-2 (777). Each variant has its own length, wing place, wing tips and doors. */
var Craft = {
    /* half width of the body */
    b737: [[.05, .28], [.15, .39], [.3, .5], [.5, .61], [.8, .73], [1.2, .86], [1.7, 1.03], [2.3, 1.23], [3, 1.42], [3.8, 1.62], [4.7, 1.76], [5.6, 1.87], [6.6, 1.92], [7.8, 1.98], [9, 2.01], [13, 2.01], [25, 1.98], [28, 1.98], [29, 1.95], [30, 1.92], [31, 1.81], [32, 1.67], [33, 1.51], [33.7, 1.37], [35.5, .85], [37.24, .33], [38.02, .05]].map(function (p) { return p[0] < 35 ? [p[0], p[1] * .945] : p; }),
    b777: [[.1, .3], [.3, .59], [.6, .82], [1, 1.06], [1.5, 1.3], [2, 1.53], [2.6, 1.78], [3.3, 2.02], [4, 2.25], [5, 2.54], [6, 2.78], [7, 2.96], [8, 3.06], [9, 3.1], [16, 3.1], [45.36, 3.1], [49.5, 2.76], [53.76, 2.1], [55.3, 1.65], [58.3, 1.29], [59.99, .82], [62.93, .05]],
    /* what each variant changes: wing moved, tail moved, overall length, doors */
    V: {
        '737-600': { w: -4.36, t: -8.23, len: 31.24, g: 11.23 + 4.09, d2: 23.65, ac: 19.95, fc: 7, o: [13.3] }, '737-700': { w: -3, t: -5.84, len: 33.63, g: 16.69, d2: 26.04, ac: 22.3, fc: 8.45, o: [14.7], mc: 7.62 },
        '737-800': { w: 0, t: 0, len: 39.47, g: 19.69, d2: 31.88, ac: 27.9, fc: 8.53, o: [16.7, 17.79], mc: 9.75 }, '737-900': { w: 1.57, t: 2.64, len: 42.11, g: 21.26, d2: 34.5, ac: 30.7, fc: 8.45, o: [18.2, 19.3] },
        '777-200': { w: 0, t: 0, len: 63.73, g: 31.78, d: [6.74, 17.07, 36.32, 49.53], fc: 11.8, ac: 41.2, bk: 46.3, sq: 1 }, '777-200LR': { w: 0, t: 0, len: 63.73, g: 31.78, d: [6.74, 17.07, 36.32, 49.53], fc: 11.8, ac: 41.2, bk: 46.3 },
        '777F': { w: 0, t: 0, len: 63.73, g: 31.78, d: [6.74], fc: 11.8, ac: 41.2, bk: 46.3, mc: 41.7 }, '777-300ER': { w: 5.33, t: 10.13, len: 73.86, g: 37.11, d: [6.74, 17.07, 32.92, 46.46, 59.67], fc: 11.8, ac: 51.5, bk: 56.6 }
    },
    key: function () { var v = variant(); if (this.V[v]) { return v; } return /777.*F/.test(v) ? '777F' : /777-300/.test(v) ? '777-300ER' : /777-200LR/.test(v) ? '777-200LR' : /777/.test(v) ? '777-200' : /-6/.test(v) ? '737-600' : /-7/.test(v) ? '737-700' : /-9/.test(v) ? '737-900' : CFG.family === '777' ? '777-300ER' : '737-800'; },
    big: function () { return CFG.family === '777'; },
    /* the body's half width at a place, for this variant */
    body: function (v) { var q = this.V[v], b = this.big(), cut = b ? 45 : 25, w = b ? 10 : 13, B = this[b ? 'b777' : 'b737']; return B.filter(function (p) { return p[0] <= w + 6.1 || p[0] >= cut; }).map(function (p) { return [p[0] >= cut ? p[0] + q.t : p[0], p[1]]; }); },
    half: function (v, m) { var B = this.body(v), i; for (i = 1; i < B.length; i++) { if (m <= B[i][0]) { var a = B[i - 1], b = B[i]; return a[1] + (b[1] - a[1]) * clamp((m - a[0]) / Math.max(.01, b[0] - a[0]), 0, 1); } } return .1; },
    /* where doors, vehicles and connections are: [side, metres from the nose, metres from the centre (none: at the body), belly] */
    at: function (k, v) {
        var q = this.V[v], b = this.big(), x, L = /left|_(\d)l$/.test(k) ? -1 : 1, d = b ? q.d : [L < 0 ? 5.03 : 4.7, q.d2];
        if ((x = /^entry(\d)/.exec(k))) { return [L, d[x[1] - 1] || d[d.length - 1]]; } if ((x = /^emerg(\d)/.exec(k))) { return q.o && q.o[x[1] - 1] ? [L, q.o[x[1] - 1]] : null; } if ((x = /^stairs_(\d)/.exec(k))) { return [-1, d[x[1] - 1] || d[0]]; }
        var last = d[d.length - 1], M = { equipment_hatch: [-1, 6, 0, 1], ee_access: [-1, 8, 0, 1], avionics_access: [-1, 4.2, 0, 1], cargo_fwd: [1, q.fc], fwd_cargo: [1, q.fc], cargo_aft: [1, q.ac], aft_cargo: [1, q.ac], cargo_bulk: [1, q.bk], bulk_cargo: [1, q.bk], cargo_main: [-1, q.mc || (b ? q.ac : 7.8)], main_cargo: [-1, q.mc || (b ? q.ac : 7.8)], side_cargo: [-1, q.mc || (b ? q.ac : 7.8)],
            fwd_galley: [1, d[0]], aft_galley: [1, last], fuel_truck: [1, (b ? 33 : 20.5) + q.w, b ? 15 : 9], potable_water: [-1, last - (b ? 6 : 3.5)], lavatory_service: [-1, last + (b ? 3 : 1.5)], cabin_cleaning: [-1, b && d.length > 2 ? d[d.length - 2] : last], bbj_suvs: [-1, d[0] + 3],
            wheel_chocks: [-1, q.g, b ? 5.49 : 2.86], ground_power: [1, b ? 8 : 4.3, b ? 1.2 : .9], air_cond_unit: [1, (b ? 26 : 15.4) + q.w, 0, 1], air_start_unit: [1, (b ? 29 : 19.5) + q.w, 0, 1], jetway: [-1, d[0]] };
        return M[k] || null;
    },
    draw: function (v, S, cx, y0) {
        var q = this.V[v], b = this.big(), n = !Look.day(), c = n ? { a: '#2C323A', w: '#22282F', e: '#1A1F25', l: '#AEB8C4', g: '#5C6672' } : { a: '#FFFFFF', w: '#E6EBF2', e: '#CBD3DE', l: '#4C545F', g: '#8C96A3' }, o = '', P = function (m, l, s) { return (cx + l * s * S).toFixed(1) + ' ' + (y0 + m * S).toFixed(1); }, ln = 'stroke="' + c.l + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"', W = q.w, T = q.t;
        /* a path in metres: M/L points and C curves of three points */
        var path = function (a, s, dm) { return a.map(function (x) { return x[0] + x.slice(1).map(function (p) { return P(p[0] + dm, p[1], s); }).join(' '); }).join(' '); }, sh = function (a, s, dm, f) { o += '<path d="' + path(a, s, dm) + ' Z" fill="' + f + '" ' + ln + '/>'; };
        [-1, 1].forEach(function (s) {
            if (b) {
                sh([['M', [20.42, 11.21]], ['C', [21, 11.5], [22, 11.55], [22.74, 11.5]], ['L', [25.44, 11.2], [26.73, 10.5], [26.73, 8.75], [24.97, 7.98]], ['C', [24, 7.7], [23, 7.7], [22.74, 7.74]], ['L', [20.42, 8.03]], ['C', [20.1, 9], [20.1, 10.2], [20.42, 11.21]]], s, W, c.e);
                sh(q.sq ? [['M', [21.68, 2.6], [21.68, 3.1]], ['L', [39.94, 30.47], [42.06, 30.47], [39.3, 23.15], [35.13, 10.81], [34.78, 8.81], [34.78, 2.6]]] : [['M', [21.68, 2.6], [21.68, 3.1]], ['L', [40.83, 31.26]], ['C', [41.6, 32.1], [42.4, 32.4], [43.13, 32.37]], ['L', [43.89, 32.37], [42.13, 29.85], [39.3, 23.15], [35.13, 10.81], [34.78, 8.81], [34.78, 2.6]]], s, W, c.w);
                sh([['M', [53.76, 1.6], [54.6, 2.5]], ['L', [61.05, 10.46]], ['C', [61.4, 10.8], [61.6, 10.87], [61.9, 10.87]], ['L', [63.75, 10.69], [59.99, .6]]], s, T, c.w);
            } else {
                sh([['M', [13.36, 5.77]], ['C', [14.3, 6.02], [15.9, 6.12], [17.63, 5.69]], ['L', [16.32, 3.88]], ['C', [15.4, 3.75], [14.4, 3.75], [13.47, 3.9]], ['C', [13.2, 4.5], [13.2, 5.2], [13.36, 5.77]]], s, W, c.e);
                sh([['M', [14.98, 1.6]], ['L', [17.63, 5.72], [23.01, 16.23], [23.65, 17.21]], ['C', [24.1, 17.75], [24.8, 17.92], [26.01, 17.9]], ['C', [25.4, 17.68], [24.9, 17.45], [24.74, 17.07]], ['L', [21.37, 5.63], [21.37, 1.6]]], s, W, c.w);
                o += '<path d="' + path([['M', [23.65, 17.21]], ['L', [24.74, 17.07]]], s, W) + '" stroke="' + c.g + '" stroke-width="1.6"/>';
                sh([['M', [33.75, 1.1]], ['L', [37.6, 6.58]], ['C', [37.95, 7.05], [38.3, 7.2], [38.77, 7.2]], ['L', [39.47, 7.18], [37.24, .2]]], s, T, c.w);
            }
        });
        var B = this.body(v); o += '<path d="M' + P(0, 0, 1) + ' L' + B.map(function (p) { return P(p[0], p[1], 1); }).join(' L') + ' L' + B.slice().reverse().map(function (p) { return P(p[0], p[1], -1); }).join(' L') + ' Z" fill="' + c.a + '" ' + ln + '/>';
        var ws = b ? [[[2.98, 1.62], [2.4, 1.33], [1.82, .87], [1.34, 0]], [[1.62, 0], [2.06, .7], [2.55, 1.12], [2.98, 1.4]]] : [[[3.49, 1.17], [2.65, .84], [1.9, 0]], [[2.26, 0], [2.79, .68], [3.49, .98]]]; [-1, 1].forEach(function (s) { o += '<path d="M' + ws[0].concat(ws[1]).map(function (p) { return P(p[0], p[1], s); }).join(' L') + ' Z" fill="' + c.l + '"/>'; });
        var f = b ? [48.5, 62.9, .35] : [30.2, 38.02, .42]; o += '<path d="M' + P(f[0] + T, 0, 1) + ' C' + P(f[0] + T + .3, f[2] * .9, 1) + ' ' + P(f[0] + T + 1.2, f[2], 1) + ' ' + P(f[0] + T + 2.2, f[2], 1) + ' L' + P(f[1] + T, .05, 1) + ' L' + P(f[1] + T, .05, -1) + ' L' + P(f[0] + T + 2.2, f[2], -1) + ' C' + P(f[0] + T + 1.2, f[2], -1) + ' ' + P(f[0] + T + .3, f[2] * .9, -1) + ' ' + P(f[0] + T, 0, 1) + ' Z" fill="' + c.e + '" stroke="' + c.l + '" stroke-width="1.6"/>';
        return o;
    }
};
/* states have a colour, a word and an icon, never a colour alone */
var STC = { blue: ['#1D5FD1', '#DCE8FF', '#123E8C', '#7FAAFF', '#17294D', '#D3E2FF'], orange: ['#C75A00', '#FFE3CC', '#6B2E00', '#FFA552', '#4A2A0C', '#FFDFC4'], green: ['#1B7F45', '#D5F2DF', '#0E5029', '#63CB8E', '#143D26', '#BDF2D0'], red: ['#B3261E', '#FFDAD6', '#7A0C06', '#FFB4AB', '#5C1712', '#FFDAD6'], grey: ['#707985', '#FFFFFF', '#42474E', '#8C96A3', '#1D2126', '#C2C7CF'] };
function stc(c) { return STC[c].slice(Look.day() ? 0 : 3, Look.day() ? 3 : 6); }
/* The aircraft in the middle, a button for everything beside it, front to back, and a line from each to its place.
   Close to the aircraft the line is straight across, so it never follows the wing.
   list: { k, n, st, c (colour), i (icon), act } */
function board(list, Ht) {
    var v = Craft.key(), W = 1360, LW = 336, cx = W / 2, S = Math.min((Ht - 12) / Craft.V[v].len, Craft.big() ? 10 : 18), y0 = (Ht - Craft.V[v].len * S) / 2, svg = '', tags = '', on = Look.day() ? '#FFFFFF' : '#12161A';
    [-1, 1].forEach(function (s) {
        var l = list.map(function (x) { var p = Craft.at(x.k, v) || [1, Craft.V[v].len / 2, 0, 1]; return { x: x, m: p[1], lat: p[2], under: p[3], s: p[0] }; }).filter(function (q) { return q.s === s; }).sort(function (a, b) { return a.m - b.m; }), n = l.length, gap = 10, h = Math.min(84, (Ht - gap * (n - 1)) / Math.max(n, 1)), i, y = [];
        l.forEach(function (q, j) { y[j] = Math.max(y0 + q.m * S - h / 2, j ? y[j - 1] + h + gap : 0); }); for (i = n - 1; i >= 0; i--) { y[i] = Math.min(y[i], i === n - 1 ? Ht - h : y[i + 1] - h - gap); }
        l.forEach(function (q, j) {
            var c = stc(q.x.c), left = s < 0, x0 = left ? LW : W - LW, my = y[j] + h / 2, py = y0 + q.m * S, half = Craft.half(v, q.m), px = cx + s * (q.lat === undefined ? half : q.lat) * S, el = left ? Math.min(x0 + 110, px - 14) : Math.max(x0 - 110, px + 14), d = 'M' + x0 + ' ' + my.toFixed(1) + ' L' + el.toFixed(1) + ' ' + py.toFixed(1) + ' L' + px.toFixed(1) + ' ' + py.toFixed(1), z = Math.max(S * .9, 10);
            svg += '<path d="' + d + '" fill="none" stroke="' + on + '" stroke-opacity=".8" stroke-width="7"/><path d="' + d + '" fill="none" stroke="' + c[0] + '" stroke-width="3.2"' + (q.under ? ' stroke-dasharray="7 6"' : '') + '/>' + (q.lat === undefined ? '<rect x="' + (px - 6).toFixed(1) + '" y="' + (py - z / 2).toFixed(1) + '" width="12" height="' + z.toFixed(1) + '" rx="3" fill="' + c[0] + '" stroke="' + on + '" stroke-width="1.6"/>' : '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="7" fill="' + c[0] + '" stroke="' + on + '" stroke-width="2"/>');
            tags += '<div data-act="' + q.x.act + '" data-a="' + q.x.k + '" style="position:absolute;left:' + (left ? 0 : W - LW) + 'px;top:' + y[j].toFixed(1) + 'px;width:' + LW + 'px;height:' + h.toFixed(1) + 'px;border:3px solid ' + c[0] + ';border-radius:22px;background:' + c[1] + ';display:flex;align-items:center;padding:0 14px;cursor:pointer' + (q.x.off ? ';opacity:.55' : '') + '"><span style="flex:none;width:' + (h > 76 ? 50 : 44) + 'px;height:' + (h > 76 ? 50 : 44) + 'px;border-radius:15px;background:' + c[0] + ';color:' + (Look.day() ? '#fff' : '#101418') + ';display:flex;align-items:center;justify-content:center;margin-right:14px">' + ic(q.x.i, h > 76 ? 30 : 27) + '</span><span style="line-height:1.15;min-width:0"><b style="font-size:' + (h > 76 ? 21 : 19) + 'px;font-weight:700;white-space:nowrap;color:var(--on)">' + esc(q.x.n) + '</b><br><span style="font-size:18px;font-weight:500;color:' + c[2] + '">' + esc(q.x.st) + '</span></span></div>';
        });
    });
    return '<div style="position:relative;height:' + Ht + 'px;flex:none"><svg viewBox="0 0 ' + W + ' ' + Ht + '" width="' + W + 'px" height="' + Ht + 'px" style="position:absolute;left:0;top:0;display:block">' + Craft.draw(v, S, cx, y0) + svg + '</svg>' + tags + '</div>';
}
