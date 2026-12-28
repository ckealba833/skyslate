/* ================= GSX as the ground crew =================
   Settings, Ground crew: PMDG or GSX, never both. With GSX the tablet calls GSX's services over the remote connection that GSX offers
   to other programs (its own manual, "Couatl Remote API"), shows its questions, and puts the real fuel, passengers and cargo aboard
   through PMDG while GSX works. GSX's own way of typing them into the FMC is switched off, so nothing is loaded twice */
var GSX = {
    /* id: name, picture, what GSX calls it in the shared variables */
    L: [['Refueling', 'Refuel', 'local_gas_station', 'REFUELING'], ['Catering', 'Catering', 'restaurant', 'CATERING'], ['Boarding', 'Board', 'groups', 'BOARDING'], ['Departure', 'Pushback', 'agriculture', 'DEPARTURE'], ['DeIce', 'De-ice', 'ac_unit', 'DEICE'], ['Deboarding', 'Deboard', 'flight_land', 'DEBOARDING'], ['OperateJetways', 'Jetway', 'meeting_room', 'OPERATEJETWAYS'], ['OperateStairs', 'Stairs', 'stairs', 'OPERATESTAIRS'], ['Cleaning', 'Cabin cleaning', 'mop', ''], ['Water', 'Drinking water', 'water_drop', ''], ['Lavatory', 'Toilets', 'wc', '']],
    s: {}, J: {}, up: false, live: false, run: false, note: {},
    v: function (n) { return Sim.n('L:FSDT_GSX_' + n, 'number') || 0; }, put: function (n, x) { safe(function () { SimVar.SetSimVarValue('L:FSDT_GSX_' + n, 'number', x); }); },
    on: function () { return Store.get('crew', 'pmdg') === 'gsx'; }, port: function () { return Store.get('gsxport', 0) || 8744; }, started: function () { return this.v('COUATL_STARTED') === 1; },
    svc: function (id) { return this.up ? arr(this.s.services).filter(function (x) { return x.id === id; })[0] || null : null; },
    /* 1 can be called, 2 not now, 3 skipped, 4 asked for, 5 at work, 6 done, 7 nearly done */
    st: function (id) { var x = this.svc(id), l = this.L.filter(function (q) { return q[0] === id; })[0]; return x ? +x.stateRaw || 0 : l && l[3] ? this.v(l[3] + '_STATE') : 0; },
    busy: function () { return this.on() && Object.keys(this.J).length > 0; },
    /* ---------- the connection ---------- */
    link: function () {
        var s = this, w; if (this.ws || Date.now() - (this.tr || 0) < 5000) { return; } this.tr = Date.now();
        try { w = new WebSocket('ws://127.0.0.1:' + this.port()); } catch (e) { return; } this.ws = w;
        w.onopen = function () { if (s.ws === w) { w.send(JSON.stringify({ type: 'subscribe', channels: ['state'] })); } };
        w.onmessage = function (e) { if (s.ws === w) { safe(function () { s.got(JSON.parse(e.data)); }); } };
        w.onclose = w.onerror = function () { if (s.ws === w) { s.drop(); } };
    },
    drop: function () { var w = this.ws; this.ws = null; this.up = this.live = false; this.s = {}; if (w) { w.onclose = w.onerror = w.onmessage = w.onopen = null; safe(function () { w.close(); }); } this.show(); },
    /* only what the page needs is kept: GSX also sends pictures, prices and every parking stand */
    KEEP: ['services', 'menu', 'menuShown', 'message', 'prompt', 'handlerData'],
    keep: function (k, v) { if (k === 'menu') { v = v && { title: v.title, subtitle: v.subtitle, entries: v.entries, disabled: v.disabled }; } else if (k === 'handlerData') { v = v && v.aircraft ? { refueling: v.aircraft.refueling } : null; } if (v === null || v === undefined) { delete this.s[k]; } else { this.s[k] = v; } },
    got: function (m) {
        var s = this; if (m.type === 'hello') { this.live = !!m.gsxRunning; }
        else if (m.type === 'snapshot') { this.s = {}; this.up = true; this.KEEP.forEach(function (k) { if (m[k] !== undefined) { s.keep(k, m[k]); } }); }
        else if (m.type === 'patch') { var k = ('' + m.path).slice(1); if (this.KEEP.indexOf(k) < 0) { return; } this.keep(k, m.value); }
        else if (m.type === 'event' && m.topic === 'engine') { this.live = !!m.gsxRunning; if (!this.live) { this.s = {}; } }
        else if (m.type === 'result' && !m.ok && m.id) { toast('GSX: ' + (((m.error || {}).code === 'gsx_not_running') ? 'still starting' : (m.error || {}).message || 'not possible right now'), 'info'); return; } else { return; }
        this.show();
    },
    cmd: function (verb, args) { if (!this.ws || !this.up) { return false; } this.id = (this.id || 0) + 1; var m = { type: 'command', id: 'sky-' + this.id, verb: verb }, w = this.ws; if (args) { m.args = args; } return safe(function () { w.send(JSON.stringify(m)); return true; }) || false; },
    show: function () { var a = SKY.apps.ground; if (SKY.cur === 'ground' && a.tab === 'gsx' && $('gr-b') && $('sky-dlg').style.display !== 'flex') { a.tick(); } },
    /* ---------- every second, also when the screen is off ---------- */
    beat: function () {
        var d = Sim.d, on; if (++this.n % 5 === 1) { this.same(); } on = this.on();
        if (!on) { if (this.ws) { this.drop(); } this.J = {}; this.Q = []; this.qa = null; if (this.n % 5 === 1) { this.auto(false); } return; }
        if (!d.ground) { if (this.ws) { this.drop(); } this.J = {}; this.Q = []; this.qa = null; return; }
        this.alone(); this.link(); this.next(); if (side() !== 'CA') { return; } if (this.n % 5 === 1) { this.auto(true); } this.work(); Turn.beat();
    },
    n: 0,
    /* a load that the tablet had started by itself ends when GSX is the ground crew */
    alone: function () { if (this.on() && Load.on()) { Load.j = {}; Load.halt = ''; Load.save(); } },
    /* the other tablet in the cockpit may have changed the choice */
    same: function () {
        var p = this.port(); ['crew', 'gsxdoor', 'lspd', 'gsxport', 'gsxta'].forEach(function (k) { delete Store.mem[k]; }); if (this.port() !== p) { this.drop(); this.tr = 0; } if (!this.on()) { return; } delete Store.mem['fl-fin'];
        /* the captain's tablet does the loading, so it takes over a plan that was loaded on the other one */
        if (side() === 'CA' && !Plan.p && !Plan.busy) { Object.keys(Store.mem).forEach(function (k) { if (/^plan-/.test(k)) { delete Store.mem[k]; } }); Plan.resume(); if (Plan.p) { emit('plan'); } }
    },
    /* GSX goes back to its own ways when it restarts, so this is looked at every five seconds */
    auto: function (on) {
        if (side() !== 'CA' || !this.started()) { return; } var s = this, was = Store.get('gsxset', false); if (!on && !was) { return; }
        [['AUTOMATION_FUEL', on ? 0 : 1], ['AUTOMATION_PAYLOAD', on ? 0 : 1], ['AUTOMATION_DOORS', on && !Store.get('gsxdoor', true) ? 0 : 1], ['SET_DETECT_CUST_REFUEL', on && Load.sp('fuel') !== 'inst' ? 1 : 0]].forEach(function (x) { if (s.v(x[0]) !== x[1]) { s.put(x[0], x[1]); } });
        if (on !== was) { Store.set('gsxset', on); }
        /* a profile that opens the sim's own fuel window would fill the tanks outside PMDG */
        if (on && this.up && (this.s.handlerData || {}).refueling === true) { this.s.handlerData.refueling = false; this.cmd('handler.set', { target: 'aircraft', name: 'refueling', value: false }); }
        var p = Plan.p; if (on && p && variant() !== '777F' && num(p.wt.pax) !== null && this.st('Boarding') < 4 && this.v('NUMPASSENGERS') !== +p.wt.pax) { this.put('NUMPASSENGERS', +p.wt.pax); }
    },
    /* ---------- what really goes aboard ---------- */
    lb: 0.453592, K: { fuel: 'fuel_total_lbs', pax: 'pax_count_total', cargo: 'cargo_weight_total' }, N: { fuel: 'Fuel', pax: 'Passengers', cargo: 'Cargo' },
    want: function (k) { var p = Plan.p; return !p ? null : k === 'fuel' ? Plan.ramp() / this.lb : k === 'pax' ? (variant() === '777F' ? null : num(p.wt.pax)) : (p.wt.cargo || 0) / this.lb; },
    have: function (k) { return SKY.apps.ground.have()[k]; },
    job: function (k, to, by) { if (to === null || this.J[k] || !SKY.gs.weight_balance) { return; } if (Load.j[k]) { delete Load.j[k]; Load.save(); } var a = this.have(k); delete this.miss[k]; this.J[k] = { a: a, b: to, by: by, f: 0, last: null, t: Date.now(), z: by === 'fuel' || (this.o[by] && this.o[by][k] !== this.raw(k, by)) ? null : this.count(k, by) }; },
    /* GSX's own counters, and what they showed before the service began */
    o: {}, raw: function (k, by) { var d = by === 'Deboarding' ? 'DE' : ''; return k === 'cargo' ? this.v(d + 'BOARDING_CARGO_PERCENT') : this.v('NUMPASSENGERS_' + d + 'BOARDING_TOTAL'); },
    /* bags or containers moved, 0 to 1, from GSX's live report */
    hold: function (id) { var x = this.svc(id) || {}, p = x.progress, l = arr((x.detail || {}).cargo), a = 0, b = 0; if (p && p.unit && p.unit !== 'pax' && +p.total > 0) { return clamp(p.current / p.total, 0, 1); } l.forEach(function (h) { a += +h.done || 0; b += +h.total || 0; }); if (b > 0) { return clamp(a / b, 0, 1); } a = (x.detail || {}).bagsPercent; return a !== undefined && a !== null && isFinite(a) ? clamp(+a / 100, 0, 1) : null; },
    /* passengers the same way. GSX can count one bus at a time, so its total is never taken smaller than our own */
    seats: function (id, all) { var x = this.svc(id) || {}, p = x.progress, d = (x.detail || {}).pax, n = p && p.unit === 'pax' ? [+p.current, +p.total] : d ? [+d.done, +d.total] : null; return n && isFinite(n[0]) && Math.max(n[1] || 0, all || 0) > 0 ? clamp(n[0] / Math.max(n[1] || 0, all || 0), 0, 1) : null; },
    /* the bags often start while the passengers still wait for the stairs, when GSX only says that it was asked */
    begun: function (id, x) { var o = this.o[id]; if (x < 4) { this.o[id] = { pax: this.raw('pax', id), cargo: this.raw('cargo', id) }; } return x === 5 || x === 7 || (x === 4 && (this.v((id === 'Deboarding' ? 'DE' : '') + 'BOARDING_CARGO') === 1 || this.hold(id) > 0 || this.seats(id, 1) > 0 || (!!o && (o.pax !== this.raw('pax', id) || o.cargo !== this.raw('cargo', id))))); },
    /* how far GSX is, 0 to 1. The counters can still show the flight before, so an old full one waits until it moves */
    count: function (k, by) { var de = by === 'Deboarding', q = this.J[k], n; if (k === 'cargo') { n = this.v((de ? 'DE' : '') + 'BOARDING_CARGO_PERCENT') / 100; } else { var all = q ? (de ? q.a : q.b) : de ? this.have('pax') : this.want('pax'); n = all ? this.v('NUMPASSENGERS_' + (de ? 'DE' : '') + 'BOARDING_TOTAL') / all : 1; } return clamp(n, 0, 1); },
    /* what is aboard is asked from PMDG first, so a job never starts from an old figure */
    fr: {}, fresh: function (k) { var n = Date.now(), t = this.fr[k]; if (!t) { t = this.fr[k] = n; } if ((SKY.gt || 0) > t || n - t > 15000) { delete this.fr[k]; return true; } SKY.query(true); return false; },
    work: function () {
        var s = this, r = this.st('Refueling'), b = this.st('Boarding'), e = this.st('Deboarding'), bb = this.begun('Boarding', b), ee = this.begun('Deboarding', e), hs = this.v('FUELHOSE_CONNECTED') === 1, was = this.w || {}, n = Date.now(), at = function (x) { return x === 5 || x === 7; }, J = this.J; this.w = { r: r, b: b, e: e };
        /* fuel: from the moment the hose is connected. All at once, the way GSX's manual describes it, or gradually with the loading speed Fast or Realistic */
        if (at(r) && !this.fd) { if (this.v('FUELHOSE_CONNECTED') === 1 && this.want('fuel') !== null && this.fresh('f')) { this.fd = true; if (Math.abs(this.have('fuel') - this.want('fuel')) > 100) { this.job('fuel', this.want('fuel'), 'fuel'); if (!J.fuel) { this.fd = false; } else { J.fuel.d = Load.sp('fuel') === 'inst' ? 1 : Load.secs('fuel', Math.abs(J.fuel.b - J.fuel.a)); } } } }
        /* the captain changes the final fuel while the hose is still on: the rest follows, from what is aboard by then */
        if (at(r) && this.fd && this.v('FUELHOSE_CONNECTED') === 1 && this.want('fuel') !== null) {
            var fw = this.want('fuel'), q0 = J.fuel; if (this.ft && Math.abs(fw - this.ft) > 100) { if (q0 && q0.last !== null) { SKY.gs.weight_balance.fuel_total_lbs = q0.last; } delete J.fuel; this.job('fuel', fw, 'fuel'); if (J.fuel) { J.fuel.d = Load.sp('fuel') === 'inst' ? 1 : Load.secs('fuel', Math.abs(J.fuel.b - J.fuel.a)); notify('Final fuel is now ' + U.wt(fw * this.lb) + '. The rest is being loaded', 'local_gas_station'); } } this.ft = fw;
        } else if (r < 4) { this.ft = 0; }
        if (J.fuel && J.fuel.by === 'fuel') { if (hs || J.fuel.d === 1) { J.fuel.f = Math.min(1, J.fuel.f + 1 / J.fuel.d); this.off = 0; } else { this.off = (this.off || 0) + 1; }
            /* the truck does not wait for a slow fuel speed: when it is done or the hose is off, the rest goes in at once */
            if (r === 6 || r < 4 || this.off > 1) { J.fuel.f = 1; } }
        if (r === 6 && was.r && was.r !== 6 && !this.fd && this.want('fuel') !== null) { this.fd = true; this.job('fuel', this.want('fuel'), 'fuel'); if (J.fuel) { J.fuel.f = 1; J.fuel.d = 1; } } if (r < 4) { this.fd = false; }
        if (bb && !this.bd && Plan.p && this.fresh('b')) { this.bd = true; this.job('pax', this.want('pax'), 'Boarding'); this.job('cargo', this.want('cargo'), 'Boarding'); if (!J.cargo) { this.bd = false; } } if (b < 4) { this.bd = false; }
        if (ee && !this.dd && this.fresh('d')) { this.dd = true; if (variant() !== '777F') { this.job('pax', 0, 'Deboarding'); } this.job('cargo', 0, 'Deboarding'); if (!J.cargo) { this.dd = false; } } if (e < 4) { this.dd = false; }
        /* boarding that was over before it was seen at work */
        if (b === 6 && was.b > 3 && was.b !== 6 && !this.bd && Plan.p) { this.bd = true; this.job('pax', this.want('pax'), 'Boarding'); this.job('cargo', this.want('cargo'), 'Boarding'); }
        ['pax', 'cargo'].forEach(function (k) { var q = J[k], x, c; if (!q) { return; } x = q.by === 'Boarding' ? b : e; c = s.count(k, q.by); if (q.z !== null) { if (c === q.z && c > 0.02) { c = 0; } else { q.z = null; } } var h = k === 'cargo' ? s.hold(q.by) : s.seats(q.by, q.by === 'Deboarding' ? q.a : q.b); if (h !== null) { c = Math.max(c, Math.min(h, 0.95)); } q.f = Math.max(q.f, c); if (x === 6) { q.f = 1; } else if (x < 4) { if (q.f > 0.97) { q.f = 1; } else { s.stop(k, (q.by === 'Boarding' ? 'Boarding' : 'Deboarding') + ' stopped'); } } });
        /* one request at a time, three seconds apart; PMDG is asked again until its figures are right */
        if (n - (this.sent || 0) < 3000) { return; } var K = Object.keys(J).sort(function (x, y) { return (J[x].at || 0) - (J[y].at || 0); }), k, q, v, i;
        for (i = 0; i < K.length; i++) { k = K[i]; q = J[k]; v = Math.round(q.a + (q.b - q.a) * q.f); if (v !== q.last) { this.give(k, v); return; } }
        for (i = 0; i < K.length; i++) {
            k = K[i]; q = J[k]; if (q.f < 1) { continue; } if (!q.ask || (SKY.gt || 0) < q.at) { q.ask = 1; q.w = (q.w || 0) + 1; if (q.w < 8) { SKY.query(true); continue; } }
            if (Math.abs(this.have(k) - q.b) <= { fuel: 150, pax: 0.5, cargo: 60 }[k]) { delete J[k]; this.said(k, q); } else if ((q.n = (q.n || 0) + 1) < 4) { q.w = 0; this.give(k, Math.round(q.b)); return; } else { delete J[k]; this.miss[k] = 1; notify(this.N[k] + ' did not load as planned. Tap Load the rest in Ground', 'warning'); }
        }
    },
    /* what GSX's truck or boarding left undone. Only this can be put right by hand, and only after GSX has finished */
    miss: {}, rest: function () { var s = this; if (!this.on() || !Plan.p || !SKY.gs.weight_balance || this.st('Deboarding') > 3) { return []; } return ['fuel', 'pax', 'cargo'].filter(function (k) { var w = s.want(k), t = s.st(k === 'fuel' ? 'Refueling' : 'Boarding'); return w !== null && !s.J[k] && t !== 4 && t !== 5 && t !== 7 && (s.miss[k] || t === 6) && Math.abs(s.have(k) - w) > (k === 'pax' ? 0.5 : 660); }); },
    give: function (k, v) { var q = this.J[k]; q.last = v; q.at = this.sent = Date.now(); q.ask = 0; Load.put(this.K[k], v); },
    said: function (k, q) { var t = q.by === 'Deboarding' ? '' : k === 'fuel' ? 'Fuel is loaded: ' + U.wt(q.b * this.lb) : k === 'pax' ? tn(q.b) + ' passengers are aboard' : 'Cargo is loaded: ' + U.wt(q.b * this.lb); if (t) { notify(t, 'check_circle'); } else if (!this.J.pax && !this.J.cargo) { notify('Passengers and cargo are off', 'check_circle'); } },
    stop: function (k, t) { delete this.J[k]; this.miss[k] = 1; if (Date.now() - (this.sa || 0) > 5000) { this.sa = Date.now(); notify(t + '. Not everything was loaded', 'warning'); } },
    /* ---------- what the buttons do ---------- */
    call: function (id) {
        var s = this, x = this.svc(id), n = this.L.filter(function (q) { return q[0] === id; })[0][1], go = function () { if (s.cmd('service.trigger', { service: id })) { s.note[id] = Date.now(); toast(n + ': GSX is asked', 'check_circle'); s.show(); } else { toast('No connection to GSX', 'warning'); } }, p = Plan.p, d; if (!x) { return; } if (this.Q.indexOf(id) >= 0) { if (this.qa && this.Q[0] === id) { toast(n + ': GSX is already asked', 'info'); return; } this.Q = this.Q.filter(function (q) { return q !== id; }); }
        if (!x.canTrigger) { toast(n + ': ' + this.word(id, x)[0].toLowerCase(), 'info'); return; }
        if (!p && (id === 'Refueling' || id === 'Boarding')) { ask('No flight plan yet', 'GSX will do its work, but no ' + (id === 'Refueling' ? 'fuel is' : 'passengers or cargo are') + ' loaded. Load your SimBrief plan first.', 'Call anyway', go); return; }
        if (id === 'Refueling') { d = this.have('fuel') * this.lb - Plan.ramp(); if (Math.abs(d) <= 100) { ask('Your fuel is already right', 'The aircraft has the ' + U.wt(Plan.ramp()) + ' from your plan, so there is nothing to fill.', 'Call anyway', go); return; } if (d > 0) { ask('Take fuel out?', 'You have ' + U.wt(d) + ' more than your plan. The fuel goes down to ' + U.wt(Plan.ramp()) + '.', 'Call the truck', go); return; } }
        go();
    },
    /* Load now: one tap calls the truck, and boarding follows by itself as soon as GSX can take it and has no question open. Each is asked once */
    Q: [], all: function () {
        var s = this, S = this.state(), d, go; if (!Plan.p) { toast('Load your flight plan first', 'info'); return; } if (this.Q.length || this.busy()) { toast('GSX is already at work', 'info'); this.tab(); return; } if (!S[0]) { toast(S[1], 'warning'); this.tab(); return; }
        var L = [], act = function (id) { return s.st(id) > 3 && s.st(id) !== 6; }, off = function (k) { var w = s.want(k); return w !== null && Math.abs(s.have(k) - w) > (k === 'pax' ? 0.5 : 110); };
        if (off('fuel') && !act('Refueling')) { L.push('Refueling'); } if ((off('pax') || off('cargo')) && !act('Boarding')) { L.push('Boarding'); } if (!L.length) { this.tab(); return; }
        go = function () { s.Q = L; s.qa = null; s.qs = s.qw = 0; s.tab(); s.next(); }; d = (this.have('fuel') - this.want('fuel')) * this.lb;
        if (L[0] === 'Refueling' && d > 50) { ask('Take fuel out?', 'You have ' + U.wt(d) + ' more than your plan. The fuel goes down to ' + U.wt(Plan.ramp()) + '.', 'Call the truck', go); } else { go(); }
    },
    tab: function () { SKY.apps.ground.tab = 'gsx'; if (SKY.cur === 'ground') { SKY.redraw(); } else { SKY.open('ground'); } },
    next: function () {
        var id = this.Q[0], a = this.qa, n = Date.now(), x, w; if (!id || !this.up) { return; }
        if (a) { if (this.st(id) > 3) { this.Q.shift(); this.qa = null; this.qw = this.qs = n; this.show(); } else if (this.s.menuShown || this.s.prompt) { a.t = n; } else if (n - a.t > 45000) { this.quit(a.n); } return; }
        x = this.svc(id); if (!x || this.s.menuShown || this.s.prompt) { this.qw = this.qs = n; return; }
        /* GSX can take a moment before its question comes up, and one question can follow another */
        if (n - (this.qs || 0) < 5000) { return; } w = this.L.filter(function (q) { return q[0] === id; })[0][1];
        /* boarding can have to wait until the truck has finished */
        if (!x.canTrigger) { if (this.st('Refueling') > 3 && this.st('Refueling') !== 6) { this.qw = n; } else if (n - (this.qw || (this.qw = n)) > 45000) { this.quit(w); } return; }
        if (this.cmd('service.trigger', { service: id })) { this.note[id] = n; this.qa = { t: n, n: w }; toast(w + ': GSX is asked', 'check_circle'); this.show(); }
    },
    quit: function (n) { this.Q = []; this.qa = null; this.qw = 0; notify('GSX did not start ' + n.toLowerCase() + '. Call it under Ground, GSX when it is ready', 'warning'); this.show(); },
    /* PMDG's own vehicles leave when GSX takes over */
    clear: function () { var l = Ground.cars().filter(function (x) { return x.on && x.en && !x.go; }); l.forEach(function (x, i) { setTimeout(function () { Ground.ask(x.k, false); Ground.send('ground_vehicles', x.k); }, i * 700); }); return l.length; },
    set: function (v) { if (this.on() === (v === 'gsx')) { return; } if (v !== 'gsx' && this.busy()) { toast('Wait until GSX has finished loading', 'info'); return; } Store.set('crew', v); this.tr = 0; this.miss = {}; this.alone(); var a = SKY.apps.ground; if (a.tab === 'cars' || a.tab === 'gsx' || a.tab === 'turn') { a.tab = v === 'gsx' ? 'gsx' : 'cars'; } if (v === 'gsx') { SKY.query(true); var n = Sim.d.ground ? this.clear() : 0; toast(n ? 'GSX is your ground crew. PMDG\'s vehicles are leaving' : 'GSX is your ground crew', 'local_shipping'); } else { toast('PMDG is your ground crew', 'local_shipping'); } this.beat(); SKY.redraw(); },
    /* what a service waits for, in GSX's own words, or our name when it is one of the services */
    why: function (x) { var d = x.detail || {}, w = d.waitingFor, L = this.L, l = (Array.isArray(w) ? w : w ? [w] : []).map(function (y) { y = '' + (y && typeof y === 'object' ? y.displayName || y.name || y.id || '' : y); var m = L.filter(function (q) { return q[0].toLowerCase() === y.toLowerCase(); })[0]; return m ? m[1].toLowerCase() : y.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase().trim(); }).filter(Boolean); return l.length ? ' for ' + l.slice(0, 2).join(' and ') : ''; },
    /* the count on a card: [number, of what] */
    tally: function (id, x) {
        var p = x.progress, q = this.J.fuel, u; if (id === 'Refueling' && q && q.b > 0 && q.d > 1) { return [Math.min(99, Math.floor((q.a + (q.b - q.a) * q.f) / q.b * 100)) + '%', 'of your plan']; }
        if (p && +p.total > 0 && p.unit) { u = { pax: 'passengers', bags: 'bags', ULDs: 'containers' }[p.unit]; if (u) { return [(+p.current || 0) + ' of ' + p.total, u]; } } return [x.progressText || '', ''];
    },
    /* [what to say, colour] */
    word: function (id, x) { var w = this.note[id], r = +x.stateRaw; if (w && r < 4 && Date.now() - w < 12000) { return ['Asked for', 'orange']; } if (x.waiting) { return ['Waiting' + this.why(x), 'orange']; } return { 1: ['Ready to call', 'blue'], 2: ['Not available now', 'grey'], 3: ['Skipped', 'grey'], 4: ['On its way', 'orange'], 5: ['At work', 'orange'], 6: ['Done', 'green'], 7: ['Nearly done', 'orange'] }[r] || ['Not available now', 'grey']; },
    /* how things stand, in one line: [good, title, what to do] */
    state: function () { return !this.started() && !this.up ? [0, 'GSX is not running', 'Start GSX with the sim. It needs version 4.0.6 or newer.'] : !this.up ? [0, 'No connection to GSX', 'In the sim, open GSX Settings, Network, and switch the Remote control server on. The port there must be ' + this.port() + ', the same as under Settings, Ground crew.'] : !this.live || !arr(this.s.services).length ? [0, 'GSX is getting ready', 'This takes a moment after the sim or GSX starts.'] : [1, 'Connected to GSX', '']; },
    page: function () {
        var s = this, S = this.state(), A = SKY.apps.ground, J = this.J; if (!S[0]) { return empty(S[1] === 'GSX is getting ready' ? 'sync' : 'cloud_off', S[1], S[2], '<div class="sk-row" style="margin-top:22px">' + btn('Use PMDG instead', 'crew', { a: 'pmdg', c: 'big out' }) + '</div>'); }
        var cell = this.L.map(function (l) {
            var x = s.svc(l[0]); if (!x) { return ''; } var w = s.word(l[0], x), c = stc(w[1]), dim = !x.canTrigger && +x.stateRaw < 4, more = s.tally(l[0], x);
            return '<div style="width:50%;padding:0 7px 12px"><div data-act="gcall" data-a="' + l[0] + '" class="sk-row" style="height:116px;border-radius:24px;border:3px solid ' + c[0] + ';background:' + c[1] + ';padding:0 16px;cursor:pointer' + (dim ? ';opacity:.55' : '') + '"><span style="flex:none;width:56px;height:56px;border-radius:17px;background:' + c[0] + ';color:' + (Look.day() ? '#fff' : '#101418') + ';display:flex;align-items:center;justify-content:center;margin-right:16px">' + ic(l[2], 33) + '</span><span class="f1" style="line-height:1.2;overflow:hidden"><b style="font-size:22px;font-weight:700">' + l[1] + '</b><br><span style="font-size:19px">' + esc(w[0]) + '</span></span>' + (more[0] ? '<span style="flex:none;text-align:right;line-height:1.2;margin-left:8px"><b style="font-size:20px;font-weight:700">' + esc(more[0]) + '</b>' + (more[1] ? '<br><span style="font-size:17px">' + more[1] + '</span>' : '') + '</span>' : '') + '</div></div>';
        }).join('');
        var m = this.s.menu || {}, E = arr(m.entries), q = this.s.prompt, msg = this.s.message, W = Object.keys(J), right;
        if (q && q.kind === 'text') { right = '<h2>' + esc(q.title || 'GSX asks') + '</h2><p class="k" style="margin:8px 0">' + esc(q.description || '') + '</p><p style="font-size:20px">Type the answer in GSX\'s own window in the sim.</p>'; }
        else if (this.s.menuShown && E.length) { right = '<div class="sb" style="margin-bottom:10px;flex:none"><span style="min-width:0"><h2>' + esc(m.title || 'GSX asks') + '</h2>' + (m.subtitle ? '<span class="k">' + esc(m.subtitle) + '</span>' : '') + '</span>' + btn('Close', 'gclose', { c: 'out' }) + '</div><div class="scroll f1" id="gsx-m">' + E.map(function (t, i) { var no = arr(m.disabled)[i]; return t ? '<div class="opt" style="min-height:64px;font-size:20px' + (no ? ';opacity:.45' : '') + '"' + (no ? '' : ' data-act="gpick" data-a="' + i + '"') + '>' + esc(t) + '</div>' : ''; }).join('') + '</div>'; }
        else {
            var row = ['fuel', 'pax', 'cargo'].filter(function (k) { return k !== 'pax' || variant() !== '777F'; }).map(function (k) { var j = J[k], h = s.have(k), t = j ? j.b : s.want(k), f = function (v) { return k === 'pax' ? tn(Math.round(v)) : U.wt(v * s.lb); }, ok = t !== null && Math.abs(h - t) <= { fuel: 660, pax: 0.5, cargo: 660 }[k]; return '<div style="padding:16px 0;border-top:1px solid var(--line)"><div class="sb" style="font-size:20px"><span class="sk-row">' + tile({ fuel: 'local_gas_station', pax: 'groups', cargo: 'package_2' }[k], 46) + '<b style="margin-left:14px;font-weight:700">' + s.N[k] + '</b></span><span style="text-align:right"><b style="font-size:23px;font-weight:700" class="' + (ok && !j ? 'ok' : '') + '">' + f(h) + '</b>' + (t !== null ? '<br><span class="k">' + (j && j.by === 'Deboarding' ? 'Leaving' : 'Plan ' + f(t)) + '</span>' : '') + '</span></div>' + (j ? '<div style="height:12px;border-radius:6px;background:var(--c3);margin-top:12px;overflow:hidden"><i style="display:block;height:100%;border-radius:6px;background:var(--p);width:' + Math.round(j.f * 100) + '%"></i></div>' : '') + '</div>'; }).join('');
            right = '<h2 style="margin-bottom:12px">Aboard now</h2>' + row + '<p class="k" style="border-top:1px solid var(--line);padding-top:16px;margin-top:auto">' + (msg && msg.visible && msg.text ? '<b>GSX:</b> ' + esc(msg.text) : Plan.p ? 'Fuel is loaded when the hose is connected. Passengers and cargo follow GSX.' : 'Load your flight plan first, so the right fuel, passengers and cargo go aboard.') + '</p>';
        }
        return A.bar('local_shipping', W.length ? 'GSX is at work' : 'GSX ground crew', this.Q.length > 1 || (this.Q[0] === 'Boarding' && !this.qa) ? 'Boarding is called next, by itself' : 'Power, air and chocks are under Connections', A.keys([['blue', 'Ready'], ['orange', 'At work'], ['green', 'Done']]) + btn('GSX menu', 'gmenu', { c: 'big out', i: 'menu' })) + '<div class="sk-row f1" style="align-items:stretch"><div class="sk-row scroll" style="width:836px;flex:none;flex-wrap:wrap;align-content:flex-start;margin:0 7px 0 -7px">' + cell + '</div><div class="sk-card f1 sk-col" style="margin:0;padding:22px 24px">' + right + '</div></div>';
    },
    /* the page under Settings */
    prefs: function (A) {
        var g = this.on(), S = this.state(); return '<div class="sk-card">' + A.li('Ground crew', 'Who boards, caters, fuels and pushes your aircraft. Never both', seg([['pmdg', 'PMDG'], ['gsx', 'GSX']], g ? 'gsx' : 'pmdg', 'crew')) + (g ? tog('GSX opens and closes the doors', 'Switch off to do the doors yourself, if GSX and the aircraft do not agree', 'gsxdoor', true) + A.li('GSX port', 'The number in GSX Settings, Network. Normally 8744', '<input class="fld" id="se-gp" data-in="gport" data-num="1" data-up="0" style="width:160px" value="' + this.port() + '">') + A.li('Status', S[2] || 'Call its services under Ground, GSX', '<span id="se-gs">' + chipc(S[1], S[0] ? 'g' : 'w') + '</span>') : '') + '</div><div class="sk-card"><h2 style="margin-bottom:8px">' + (g ? 'With GSX' : 'With PMDG') + '</h2><p style="font-size:20px">' + (g ? 'PMDG\'s vehicles stay away and their buttons are hidden. The tablet puts the real fuel, passengers and cargo aboard while GSX works, and checks them against your plan. Ground power, air conditioning, air start and chocks are always PMDG\'s.</p><p class="k" style="margin-top:12px">GSX needs version 4.0.6 or newer. In GSX, leave Auto mode for services off. When the fuel hose comes off, any fuel that is still missing goes in at once.' : 'Everything under Ground is PMDG\'s own crew, and the tablet never talks to GSX.') + '</p></div>';
    }
};
