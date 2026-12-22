/* ---------- backup: handed to the SkySlate app on this PC whenever it is open. A chosen backup comes back with the package ---------- */
var Keep = {
    one: ['accol', 'acsz', 'alerts', 'auto', 'big', 'cka', 'chauto', 'chday', 'chpin', 'dvmin', 'eco', 'home2', 'map', 'ntpg', 'ofpz', 'osk', 'pins', 'prov', 'recent', 'setup', 'theme', 'wp', 'wpAir', 'wpCol', 'wpDim'],
    big: ['book', 'ink-craft', 'ink-atis', 'ink-blank'], pmdg: ['simbrief_id', 'weight_unit', 'length_unit', 'altitude_unit', 'temperature_unit', 'pressure_unit', 'distance_unit'],
    link: function () { return window.SKYSLATE_LINK || {}; },
    all: function () {
        var o = {}, s = {}; this.one.forEach(function (k) { var v = Store.get(k, undefined); if (v !== undefined && v !== null) { o[k] = v; } }); this.big.forEach(function (k) { var v = Store.getBig(k); if (v && v.length) { o[k] = v; } });
        this.pmdg.forEach(function (k) { var v = str(safe(function () { return Settings[k]; })); if (v && v !== 'NONE' && v !== 'NULL') { s[k] = v; } }); if (Object.keys(s).length) { o.pmdg = s; } return o;
    },
    send: function () {
        var L = this.link(), t = this; if (!L.key || this.busy || side() !== 'CA') { return; } var d = this.all(), j; if (!d.setup && !d.book) { return; } j = JSON.stringify(d); if (j === this.last) { return; } this.busy = true;
        var go = function (i) {
            if (i >= L.ports.length) { t.busy = false; return; } var x = new XMLHttpRequest(), over = false, next = function () { if (!over) { over = true; go(i + 1); } };
            try { x.open('POST', 'http://127.0.0.1:' + L.ports[i] + '/backup', true); x.timeout = 8000; x.onreadystatechange = function () { if (x.readyState !== 4 || over) { return; } if (x.status === 200) { over = true; t.busy = false; t.last = j; t.at = Sim.d.zulu; } else { next(); } }; x.ontimeout = x.onerror = next; x.send(JSON.stringify({ key: L.key, family: CFG.family, flights: (d.book || []).length, data: d })); } catch (e) { next(); }
        }; go(0);
    },
    /* once for each restore, and flights flown since then stay in the logbook */
    back: function () {
        var r = this.link().restore, t = this; if (!r || !r.data || Store.get('restored', '') === r.id) { return; } var d = r.data;
        this.one.forEach(function (k) { if (d[k] !== undefined) { Store.set(k, d[k]); } }); this.big.forEach(function (k) { if (k !== 'book' && Array.isArray(d[k])) { Store.setBig(k, d[k]); } });
        if (Array.isArray(d.book)) { var a = Store.getBig('book') || [], id = function (c) { return [c.day, Math.round(c.out), c.a, c.to].join(); }, have = a.map(id), v = function (c) { var y = c.day || []; return (y[0] || 0) * 1e8 + (y[1] || 0) * 1e6 + (y[2] || 0) * 1e4 + (c.out || 0) / 10; }; Store.setBig('book', a.concat(d.book.filter(function (c) { return c && have.indexOf(id(c)) < 0; })).sort(function (x, y) { return v(y) - v(x); }).slice(0, 200)); }
        if (d.pmdg) { t.pmdg.forEach(function (k) { if (typeof d.pmdg[k] === 'string') { safe(function () { Settings.updateSetting(k, d.pmdg[k]); }); } }); }
        Store.set('restored', r.id); setTimeout(function () { toast('Your backup is back', 'check_circle'); }, 3000);
    }
};
on('closed', function () { setTimeout(function () { Keep.send(); }, 2000); });
