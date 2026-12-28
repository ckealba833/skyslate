/* ---------- start-up ---------- */
var tries = 0, wait = setInterval(function () {
    var t = document.querySelector('pmdg-tablet');
    if (!(t && t.loaded && t.eventBus && $('AppContent') && $('HomeScreen'))) { if (++tries > 900) { clearInterval(wait); log('PMDG tablet did not start'); } return; }
    clearInterval(wait); try { start(); } catch (e) { log('start failed', e && e.stack || e); var s = $('sky'); if (s) { s.parentNode.removeChild(s); } var c = $('sky-css'); if (c) { c.parentNode.removeChild(c); } }
}, 200);
function start() {
    var W = $('FullScreen').clientWidth || window.innerWidth, Ht = $('FullScreen').clientHeight || window.innerHeight; SKY.S = Math.max(0.4, Math.min(W / 1440, Ht / 1080)); log('v' + SKY.v, CFG.family, side(), W + 'x' + Ht);
    Sim.read(); shell(); if (Prefs.start()) { safe(function () { SKY.apps.settings.ids(); }); } 
    /* A tablet that starts belongs to a new flight, so it starts without a plan. Only when it was restarted by hand, or starts again in the air, the flight goes on */
    Fresh.start(); var t0 = Date.now();
    Look.apply();
    /* PMDG's own message box would open behind us, so show its text in ours */
    safe(function () { PMDGAlert.show = function () { var h = $('alert_card_heading'), m = $('alert_card_message'); if (h && /No Navigraph navigation data/i.test(h.textContent)) { return; } if (Date.now() < SKY.apps.performance.hush) { return; } dialog(h ? h.textContent : 'Message', m ? m.innerHTML : ''); }; });
    var S = bus().getSubscriber();
    S.on('current_app').handle(function (a) { if (a === 'homescreen') { SKY.atHome(); } else if (('' + a).indexOf('sky_') === 0) { if (SKY.cur !== a.substr(4)) { SKY.open(a.substr(4), true); } } else { SKY.leave(); $('sky').classList.add('pmdg'); $('sky-bar').className = 'in'; SKY.nav(); } });
    S.on('simbrief_data').handle(function (o) { if (o && Plan.ofp !== o && (Plan.asked || Date.now() - t0 > 30000)) { Plan.load(o); } }); S.on('fmc_route').handle(function (m) { SKY.fmc = m && m.data; if (SKY.cur === 'ready') { SKY.apps.ready.tick(); } }); S.on('fs_actions_state').handle(function (m) { SKY.gt = Date.now(); if (m === SKY.gsRaw) { return; } var o = safe(function () { return JSON.parse(m); }); if (o) { SKY.gsRaw = m; SKY.gs = o; SKY.gc = SKY.gt; if (SKY.cur && ['ground', 'ready'].indexOf(SKY.cur) >= 0) { SKY.apps[SKY.cur].tick(); } } }); S.on('get_message').handle(function (m) { var o = safe(function () { return JSON.parse(m); }); if (o) { SKY.apps.performance.got(o); } });
    /* a new report or runway shows at once on the page you are looking at. The other pages take the same one when they open */
    on('wx', function (i) { var p = Plan.p, a = SKY.cur && SKY.apps[SKY.cur], w = Wx.parse(Wx.have(i)); if (!p && SKY.cur !== 'airports') { return; } if (p && p.arr.icao === i) { Home.w = w; if (!SKY.cur) { Home.tick(); } } if ($('sky-dlg').style.display === 'flex') { return; }
        if (SKY.cur === 'airports' && a.ic === i && a.re) { a.re(); } else if (SKY.cur === 'briefing' && a.tab === 'sum' && a.wxup && $('bd')) { a.wxup(); } else if (SKY.cur === 'briefing' && a.tab === 'thr' && Thr.w[i]) { Thr.w[i] = w; Thr.draw($('br-b')); } else if (SKY.cur === 'performance') { a.wt = 0; a.warn(); } else if (SKY.cur === 'divert' && a.l) { a.l.forEach(function (x) { if (x.icao === i) { x.w = w; } }); if (!a.sel) { a.tick(); } } });
    on('rwy', function () { Ntm.c = null; Thr.t = 0; });
    on('plan', function () { Home.wi = null; if (!SKY.cur) { Home.draw(); } else if (['flight', 'briefing', 'etops', 'charts', 'airports', 'ready', 'ground'].indexOf(SKY.cur) >= 0 || (SKY.cur === 'performance' && !Plan.busy && $('sky-dlg').style.display !== 'flex')) { SKY.redraw(); } });
    SKY.home(); Lock.show(); SKY.query(); setInterval(function () { Land.fast(); }, 100); setInterval(beat, 1000); beat(); setInterval(function () { try { GSX.beat(); } catch (e) { if (!GSX.err) { GSX.err = 1; log('beat gsx', e && e.stack || e); } } }, 1000); var hb = 0; setInterval(function () { if (!SKY.cur || rest.v || (Store.get('eco', false) && ++hb % 6)) { return; } var m = SKY.apps[SKY.cur].m; if (m && m.follow) { Sim.pos(); m.tick(); } else if (SKY.cur === 'charts') { Sim.pos(); SKY.apps.charts.tick(); } }, 500); window.SkySlate = SKY; SKY.Home = Home; SKY.Flow = Flow; SKY.Ground = Ground; SKY.Load = Load; SKY.GSX = GSX; SKY.Liv = Liv; SKY.Tech = Tech; SKY.Store = Store; SKY.Plan = Plan; SKY.Fresh = Fresh; SKY.Next = { Thr: Thr, Ground: Ground, words: function (t) { return PlainNotam.text(t); }, Osm: Osm, Aport: Aport, AMap: AMap, Ice: Ice, Sheet: Sheet, Turn: Turn, Exit: Exit, Best: Best, Safe: Safe, Card: Card }; SKY.Wx = Wx; if (side() === 'CA') { SKY.link = skyLink(FAR); } log('ready');
}
function beat() {
    if (!$('sky')) { SKY.cur = null; Object.keys(SKY.apps).forEach(function (k) { SKY.apps[k].made = false; }); shell(); Look.apply(); SKY.home(); Lock.show(); return; }
    try {
        var d = Sim.read(); Rate.cap(); Rate.show(); Plan.tick(); Land.beat(); Rec.tick(); if (Look.day() !== Look.was) { Look.apply(); if (SKY.cur) { SKY.redraw(); } }
        if (safe(function () { return ScreenManager.isScreenOn(); }, true) === false && !SKY.far) { beat.off = true; rest(true); return; } if (beat.off) { beat.off = false; if (!Lock.on && !$('sky').classList.contains('pmdg')) { Lock.show(); } } Ready.tick(); Wx.look(); Fc.tick(); Lock.tick(); Ice.beat(); Best.beat(); rest(Lock.on); if (beat.n % 5 === 4) { Fresh.look(); } if (beat.n % 60 === 0 && d.ground && !d.eng && side() === 'CA') { SKY.query(); } if (beat.n % 30 === 0 && !d.ground && Plan.p) { Store.set('alive', Date.now()); } if (beat.n > 8 && beat.n % 5 === 0) { SKY.apps.performance.auto(); }
        set('sky-bar', '<div><span>' + hm(Math.floor(d.local / 60) * 60) + ' local</span><span style="opacity:.75">' + hm(Math.floor(d.zulu / 60) * 60) + ' UTC</span></div><div class="r">' + (Math.abs(d.rate - 1) > 0.01 ? '<span class="b">Sim rate ' + d.rate + 'x</span>' : '') + (notes.length ? ic('notifications', 22) : '') + ic(d.agl > 5000 ? 'flight' : 'wifi', 22) + ic('battery_full', 22) + '</div>');
        var a = SKY.cur && SKY.apps[SKY.cur]; if (a) { if (a.tick && !Lock.on && $('sky-dlg').style.display !== 'flex' && !(Store.get('eco', false) && beat.n % 3)) { a.tick(); } } else if (!$('sky').classList.contains('pmdg')) { Home.wx(); Home.tick(); }
        if (++beat.n % 60 === 0) { var k = (Look.current().u || ''); if (k !== beat.k) { beat.k = k; Look.apply(); } if (SKY.cur === 'performance') { SKY.apps.performance.warn(); } if (Plan.p) { [d.ground && !Plan.log[0] ? Plan.p.dep : Plan.p.arr, Plan.p.arr].forEach(function (a) { Wx.metar(a.icao, function () { }); }); } }
    } catch (e) { if (!beat.e) { beat.e = 1; log('beat', e && e.stack || e); } }
}
beat.n = 0;
/* nobody is looking: the map stops, while the flight is still followed */
function rest(v) { v = !!v; if (rest.v === v) { return; } rest.v = v; var a = SKY.cur && SKY.apps[SKY.cur]; if (a && a.m && a.m.show) { a.m.show(!v); } }
