/* ---------- moving map: terrain, PMDG tiles or Navigraph tiles ----------
   Terrain is NASA's coloured relief (GIBS, ASTER GDEM), which looks the same in the cockpit and on a real tablet and costs the sim nothing.
   The sim's own map is only started for its weather radar. Very close to the ground the streets say more, so there the drawn map takes over. */
var PLANE = 'M12 2c1 0 1.6 1.3 1.6 3v4.6L21 14v2l-7.4-2.2V18l2.4 1.8V21L12 20l-4 1v-1.2L10.4 18v-4.2L3 16v-2l7.4-4.4V5c0-1.7.6-3 1.6-3z';
var BING = { EWeatherRadar: { OFF: 'Off', TOPVIEW: 'Topview', HORIZONTAL: 'Horizontal', VERTICAL: 'Vertical' }, EBingReference: { SEA: 'Sea', PLANE: 'Plane', AERIAL: 'Aerial' },
    EBingMode: { CURSOR: 'Cursor', PLANE: 'Plane', VFR: 'Vfr', HORIZON: 'Horizon', TOPVIEW: 'Topview' }, BingMapsFlags: { FL_BINGMAP_REF_PLANE: 1, FL_BINGMAP_REF_AERIAL: 2, FL_BINGMAP_3D: 4, FL_BINGMAP_3D_TOPVIEW: 8 } };
Object.keys(BING).forEach(function (k) { if (typeof window[k] === 'undefined') { window[k] = BING[k]; } });
function SkyMap(el) {
    var s = this; this.el = el; this.lat = 14.5; this.lon = 121; this.z = 6; this.follow = true; this.style = Store.get('map', 'terrain'); this.tiles = {}; this.on = false;
    el.className = 'map'; el.innerHTML = '<div class="maptr"></div><div class="maptl"></div><div></div>'; this.eT = el.children[0]; this.eL = el.children[1]; this.eO = el.children[2];
    drag(el, { down: function (d, e) { if (near(e.target, 'data-act', el)) { return false; } if (s.pen) { var b = el.getBoundingClientRect(); d.b = b; s.pen(e.clientX - b.left, e.clientY - b.top, true); return; } d.c = s.px(s.lat, s.lon); }, move: function (dx, dy, d, e) { if (d.b) { if (s.pen) { s.pen(e.clientX - d.b.left, e.clientY - d.b.top); } return; } s.follow = false; s.fitted = null; s.to(d.c.x - dx, d.c.y - dy); s.soon(); if (s.onfollow) { s.onfollow(); } } });
    el.addEventListener('wheel', function (e) { e.preventDefault(); s.zoom(e.deltaY < 0 ? 0.5 : -0.5); });
}
/* Each app keeps one map for the whole session and moves it into the page it draws. The sim never gives back a terrain map that
   was made, so making a new one each time would fill the memory. */
var MAPS = {};
function mapIn(id, box) {
    var m = MAPS[id]; if (!m) { m = MAPS[id] = new SkyMap(document.createElement('div')); }
    m.el.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%'; box.appendChild(m.el); m.W = 0; m.follow = true; m.extra = null; m.to_ = null; m.hook = null; return m;
}
SkyMap.prototype = {
    u: function () { return 256 * SKY.S * Math.pow(2, this.z); },
    px: function (la, lo) { var u = this.u(), m = Math.sin(clamp(la, -84, 84) * Geo.r); return { x: (lo + 180) / 360 * u, y: (0.5 - Math.log((1 + m) / (1 - m)) / (4 * Math.PI)) * u }; },
    to: function (x, y) { var u = this.u(); this.lon = ((x / u * 360) % 360 + 360) % 360 - 180; var n = Math.PI * (1 - 2 * clamp(y / u, 0.02, 0.98)); this.lat = Math.atan((Math.exp(n) - Math.exp(-n)) / 2) / Geo.r; },
    scr: function (la, lo) { var d = ((lo - this.lon + 540) % 360 + 360) % 360 - 180, a = this.px(la, this.lon + d), c = this.px(this.lat, this.lon); return { x: a.x - c.x + this.W / 2, y: a.y - c.y + this.Ht / 2 }; },
    soon: function () { var s = this; if (this.tm) { return; } this.tm = setTimeout(function () { s.tm = null; s.draw(); }, 40); },
    zoom: function (d) { this.fitted = null; this.z = clamp(this.z + d, 3, 17); this.draw(); },
    fit: function (pts) { if (!pts.length || !this.W) { return; } this.follow = false; this.fitted = pts; var a = 90, b = -90, c = 999, d = -999, o = pts[0].lon; pts.forEach(function (p) { var l = o + (((p.lon - o + 540) % 360 + 360) % 360 - 180); a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, l); d = Math.max(d, l); }); this.z = 0; var p1 = this.px(b, c), p2 = this.px(a, d); this.z = clamp(Math.min(Math.log((this.W * 0.8) / Math.max(p2.x - p1.x, 1e-6)), Math.log((this.Ht * 0.76) / Math.max(p2.y - p1.y, 1e-6))) / Math.LN2, 3, this.plain ? 17 : 13); p1 = this.px(b, c); p2 = this.px(a, d); this.to((p1.x + p2.x) / 2, (p1.y + p2.y) / 2); this.draw(); },
    size: function () { this.W = this.el.clientWidth; this.Ht = this.el.clientHeight; },
    setStyle: function (n) { this.style = n; this.noRel = false; this.relbad = 0; Store.set('map', n); Object.keys(this.tiles).forEach(function (k) { this.eL.removeChild(this.tiles[k]); }, this); this.tiles = {}; this.draw(); },
    rel: function () { return this.style === 'terrain' && !this.noRel && this.z < 13; },
    url: function () { var d = Look.day(); if (this.rel()) { return 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/ASTER_GDEM_Color_Shaded_Relief/default/GoogleMapsCompatible_Level12/{z}/{y}/{x}.jpg'; } if (this.style.indexOf('ng:') === 0) { var q = this.style.substr(3); return safe(function () { return getNavigraphTileURL({ source: q, theme: d ? 'DAY' : 'NIGHT', forceRetina: true }); }, null); } return 'https://maps.pmdg.com/styles/pmdg-' + (this.style === 'light' || (this.style === 'terrain' && !this.noRel && d) ? 'light' : 'dark') + '/{z}/{x}/{y}@2x.jpg'; },
    draw: function () {
        if (!this.on) { return; } if (!this.W) { this.size(); } if (!this.W) { return; }
        if (this.radar) { this.bing(); } var ter = this.radar && this.bound && !this.noBing; this.eT.style.display = ter ? 'block' : 'none'; this.eL.style.display = ter ? 'none' : 'block'; if (!ter || SKY.far) { this.tile(); } this.over();
    },
    tile: function () {
        var R = this.rel(), lk = (R ? 'r' : Look.day()) + this.style; if (this.lk !== lk) { this.lk = lk; Object.keys(this.tiles).forEach(function (k) { this.eL.removeChild(this.tiles[k]); }, this); this.tiles = {}; } var tz = R ? clamp(Math.round(this.z - 0.4), 1, 12) : clamp(Math.round(this.z - 1), 1, 16), t = this.u() / Math.pow(2, tz), c = this.px(this.lat, this.lon), l = c.x - this.W / 2, tp = c.y - this.Ht / 2, N = Math.pow(2, tz), url = this.url(), need = {}, x, y, k, im, s = this; if (!url) { return; }
        for (x = Math.floor(l / t); x <= Math.floor((l + this.W) / t); x++) { for (y = Math.max(0, Math.floor(tp / t)); y <= Math.min(N - 1, Math.floor((tp + this.Ht) / t)); y++) {
            k = tz + '/' + x + '/' + y; need[k] = 1; im = this.tiles[k]; if (!im) { im = document.createElement('img'); im.src = url.replace('{z}', tz).replace('{x}', ((x % N) + N) % N).replace('{y}', y); im.onerror = function () { this.style.visibility = 'hidden'; if (R && !s.relok) { s.relbad = (s.relbad || 0) + 1; if (s.relbad > 5) { s.noRel = true; s.soon(); if (s.onstyle) { s.onstyle(); } } } }; im.onload = function () { if (R) { s.relok = true; } }; this.tiles[k] = im; this.eL.appendChild(im); }
            im.style.left = Math.round(x * t - l) + 'px'; im.style.top = Math.round(y * t - tp) + 'px'; im.style.width = im.style.height = Math.ceil(t) + 'px';
        } }
        Object.keys(this.tiles).forEach(function (q) { if (!need[q]) { s.eL.removeChild(s.tiles[q]); delete s.tiles[q]; } });
    },
    /* the sim draws its own world map (terrain and weather radar) into an image for us. The words it wants are in a file of the sim
       that PMDG's tablet does not load, so they are given here when they are missing */
    bing: function () {
        var side = Math.max(this.W, this.Ht), mpp = 2 * Math.PI * 6378137 * Math.cos(this.lat * Geo.r) / this.u(), s = this;
        if (this.noBing) { return; } if (!this.bc) {
            try {
                this.eT.innerHTML = '<div></div>'; var ref = FSComponent.createRef(), cols = BingComponent.createEarthColorsArray('#12395C', [{ elev: 0, color: '#4C6B3A' }, { elev: 1500, color: '#5F7A41' }, { elev: 4000, color: '#8A8450' }, { elev: 8000, color: '#8C6F4C' }, { elev: 14000, color: '#A08C78' }, { elev: 20000, color: '#E4E4E4' }], 0, 24000, 61);
                this.wxr = Subject.create({ mode: EWeatherRadar.OFF, arcRadians: Math.PI }); FSComponent.render(FSComponent.buildComponent(BingComponent, { ref: ref, id: 'skyslate-map-' + side_() + '-' + (SkyMap.n = (SkyMap.n || 0) + 1), resolution: Vec2Subject.create(Vec2Math.create(1024, 1024)), earthColors: ArraySubject.create(cols), earthColorsElevationRange: Vec2Subject.create(Vec2Math.create(0, 24000)), wxrMode: this.wxr, onBoundCallback: function () { s.bound = true; s.soon(); if (s.onstyle) { s.onstyle(); } freshen([200, 1500, 4000]); } }), this.eT.firstChild); this.bc = ref.instance;
                /* the sim can be slow to hand over its first map: wait, try once more, then use the drawn map and say so */
                var late = function (n) { setTimeout(function () { if (s.bound || !s.bc) { return; } if (!s.on) { late(n); return; } if (n) { log('radar map is late, trying again'); try { if (!s.bc.isListenerRegistered) { s.bc.registerListener(); } s.bc.sleep(); s.bc.wake(); } catch (x) { log('terrain', x); } s.draw(); late(0); return; } s.noBing = true; s.radar = false; log('radar map did not start'); toast('The sim did not start its weather radar picture', 'rainy'); s.draw(); if (s.onfollow) { s.onfollow(); } if (s.onstyle) { s.onstyle(); } }, n ? 5000 : 14000); }; late(1);
            } catch (e) { log('terrain', e && e.stack || e); this.noBing = true; this.radar = false; toast('The sim did not start its weather radar picture', 'rainy'); return; }
        }
        var b = this.eT.firstChild; b.style.cssText = 'position:absolute;width:' + side + 'px;height:' + side + 'px;left:' + (this.W - side) / 2 + 'px;top:' + (this.Ht - side) / 2 + 'px'; var im = b.querySelector('img'); if (im) { im.style.width = im.style.height = side + 'px'; im.style.left = im.style.top = '0px'; }
        try { this.bc.setPositionRadius(new LatLong(this.lat, this.lon), side / 2 * mpp); this.wxr.set({ mode: this.radar ? EWeatherRadar.TOPVIEW : EWeatherRadar.OFF, arcRadians: Math.PI }); } catch (e2) { log('terrain', e2); }
    },
    over: function () {
        var s = this, S = SKY.S, h = '', p = this.plain ? null : Plan.p, d = Sim.d, used = [], C = { SID: '#FF8FC4', ENR: '#9CCBFB', STAR: '#A9F08B' }, W = this.W, Ht = this.Ht;
        var label = function (x, y, t, b, f) { var w = (t.length * 11 + 10) * S, hh = 24 * S, tries = [[14, 7], [-14 - w / S, 7], [-w / S / 2, -16], [-w / S / 2, 32]], i; if (x < -50 || y < -50 || x > W + 50 || y > Ht + 50) { return ''; } for (i = 0; i < 4; i++) { var a = x + tries[i][0] * S, c = y + tries[i][1] * S - hh * .8, ok = used.every(function (q) { return a > q[0] + q[2] || a + w < q[0] || c > q[1] + q[3] || c + hh < q[1]; }); if (ok) { used.push([a, c, w, hh]); var tx = 'x="' + a.toFixed(0) + '" y="' + (c + hh * .8).toFixed(0) + '" font-size="' + (b ? 22 : 19) * S + '" font-weight="' + (b ? 700 : 500) + '"'; return '<text ' + tx + ' fill="#071018" stroke="#071018" stroke-width="' + 5 * S + '" stroke-linejoin="round">' + esc(t) + '</text><text ' + tx + ' fill="' + (f || '#fff') + '">' + esc(t) + '</text>'; } } return ''; };
        if (p) {
            var q = p.fx.map(function (f) { return s.scr(f.lat, f.lon); }), i, j, run, n = Plan.now, dots = '', lab = '', cur = n && n.fly ? n.leg : -1;
            for (i = 1; i < q.length; i = j) { run = [q[i - 1]]; for (j = i; j < q.length && p.fx[j].st === p.fx[i].st; j++) { run.push(q[j]); } var ds = run.map(function (o) { return o.x.toFixed(1) + ' ' + o.y.toFixed(1); }).join(' L'); h += '<path d="M' + ds + '" fill="none" stroke="#071018" stroke-opacity=".6" stroke-width="' + 10 * S + '" stroke-linejoin="round"/><path d="M' + ds + '" fill="none" stroke="' + (C[p.fx[i].st] || C.ENR) + '" stroke-width="' + 5 * S + '" stroke-linejoin="round" stroke-linecap="round"/>'; }
            q.forEach(function (o, k) { var f = p.fx[k], ap = f.k === 'apt'; if (ap) { lab = label(o.x, o.y, f.id, true) + lab; } }); if (cur >= 0 && q[cur + 1]) { lab += label(q[cur + 1].x, q[cur + 1].y, p.fx[cur + 1].id, true, '#FFC66B'); }
            q.forEach(function (o, k) { var f = p.fx[k], t = f.k === 'tod' || f.k === 'toc'; if (o.x < -20 || o.y < -20 || o.x > W + 20 || o.y > Ht + 20) { return; } dots += '<circle cx="' + o.x.toFixed(1) + '" cy="' + o.y.toFixed(1) + '" r="' + (f.k === 'apt' ? 9 : 6.5) * S + '" fill="' + (t ? '#FFC66B' : k <= cur ? '#8A949E' : '#101418') + '" stroke="#fff" stroke-width="' + 3 * S + '"/>'; if (f.k !== 'apt' && k !== cur + 1) { lab += label(o.x, o.y, t ? (f.k === 'tod' ? 'T/D' : 'T/C') : f.id); } }); h += dots + lab;
            if (p.alt[0] && p.alt[0].lat !== null) { var al = this.scr(p.alt[0].lat, p.alt[0].lon), ar2 = q[q.length - 1]; h += '<path d="M' + ar2.x + ' ' + ar2.y + ' L' + al.x + ' ' + al.y + '" stroke="#D8DDE3" stroke-width="' + 2.5 * S + '" stroke-dasharray="' + 8 * S + ' ' + 8 * S + '" fill="none"/>' + label(al.x, al.y, p.alt[0].icao, false, '#D8DDE3'); }
        }
        if (this.to_ && d.lat) { var t1 = this.scr(d.lat, d.lon), t2 = this.scr(this.to_.lat, this.to_.lon), tl = 'd="M' + t1.x.toFixed(1) + ' ' + t1.y.toFixed(1) + ' L' + t2.x.toFixed(1) + ' ' + t2.y.toFixed(1) + '" fill="none" stroke-linecap="round"'; h += '<path ' + tl + ' stroke="#071018" stroke-opacity=".6" stroke-width="' + 10 * S + '"/><path ' + tl + ' stroke="#FFC66B" stroke-width="' + 5 * S + '"/>'; }
        if (this.hook) { h += this.hook(this); }
        (this.extra || []).forEach(function (e) { var o = s.scr(e.lat, e.lon); h += '<circle cx="' + o.x + '" cy="' + o.y + '" r="' + 8 * S + '" fill="' + (e.c || '#FFC66B') + '" stroke="#071018" stroke-width="' + 2 * S + '"/>' + (p && (e.t === p.dep.icao || e.t === p.arr.icao) ? '' : label(o.x, o.y, e.t, e.b, e.c)); });
        if (d.lat !== null && d.lat !== undefined) { var a = this.scr(d.lat, d.lon), k = 2.4 * S; h += '<g transform="translate(' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ') rotate(' + (d.hdg || 0).toFixed(1) + ') scale(' + k + ') translate(-12 -12)"><path d="' + PLANE + '" fill="#fff" stroke="#071018" stroke-width="1"/></g>'; }
        this.eO.innerHTML = '<svg width="' + W + '" height="' + Ht + '" viewBox="0 0 ' + W + ' ' + Ht + '" style="width:' + W + 'px;height:' + Ht + 'px;font-family:SkySlate,Inter,sans-serif">' + h + '</svg>';
    },
    show: function (v) { this.on = v; if (this.bc) { safe(function () { v ? this.bc.wake() : this.bc.sleep(); }.bind(this)); } if (v) { this.size(); this.draw(); } },
    tick: function () { if (!this.on) { return; } var d = Sim.d, w = this.el.clientWidth, h = this.el.clientHeight; if (w && h && (w !== this.W || h !== this.Ht)) { var again = this.fitted; this.size(); if (again && !this.follow) { this.fit(again); } else { this.draw(); } } if (this.follow && d.lat !== null) { this.lat = d.lat; this.lon = d.lon; this.draw(); } else { this.over(); } }
};
/* the map that is really on screen */
SkyMap.prototype.name = function () { if (this.radar && this.bound && !this.noBing) { return 'Radar map'; } var s = this.style === 'terrain' && this.noRel ? 'dark' : this.style; return (toggles().filter(function (t) { return t[0] === s; })[0] || ['', 'Map'])[1]; };
function side_() { return side(); }
function toggles(s) { return [['terrain', 'Terrain'], ['dark', 'Dark'], ['light', 'Light']].concat(safe(function () { return DualMap.isNGAuthed; }) ? [['ng:IFR HIGH', 'IFR high'], ['ng:IFR LOW', 'IFR low'], ['ng:WORLD', 'Navigraph world']] : []); }
