/* ---------- start-up ---------- */
var tries = 0, wait = setInterval(function () {
    var t = document.querySelector('pmdg-tablet');
    if (!(t && t.loaded && t.eventBus && $('AppContent') && $('HomeScreen'))) { if (++tries > 900) { clearInterval(wait); log('PMDG tablet did not start'); } return; }
    clearInterval(wait); try { start(); } catch (e) { log('start failed', e && e.stack || e); var s = $('sky'); if (s) { s.parentNode.removeChild(s); } var c = $('sky-css'); if (c) { c.parentNode.removeChild(c); } }
}, 200);
function start() {
    var W = $('FullScreen').clientWidth || window.innerWidth, Ht = $('FullScreen').clientHeight || window.innerHeight; SKY.S = Math.max(0.4, Math.min(W / 1440, Ht / 1080)); log('v' + SKY.v, CFG.family, side(), W + 'x' + Ht);
    Sim.read(); shell(); Plan.resume(); Look.apply();
    /* PMDG's own message box would open behind us, so show its text in ours */
    safe(function () { PMDGAlert.show = function () { var h = $('alert_card_heading'), m = $('alert_card_message'); if (h && /No Navigraph navigation data/i.test(h.textContent)) { return; } dialog(h ? h.textContent : 'Message', m ? m.innerHTML : ''); }; });
    var S = bus().getSubscriber();
    S.on('current_app').handle(function (a) { if (a === 'homescreen') { if (SKY.cur || $('sky').classList.contains('pmdg') || $('sky-home').style.display === 'none') { SKY.home(); } } else if (('' + a).indexOf('sky_') === 0) { if (SKY.cur !== a.substr(4)) { SKY.open(a.substr(4), true); } } else { SKY.leave(); $('sky').classList.add('pmdg'); $('sky-bar').className = 'in'; $('sky-pill').style.display = 'block'; $('sky-pill').className = ''; } });
    S.on('simbrief_data').handle(function (o) { if (o && Plan.ofp !== o) { Plan.load(o); } }); S.on('fmc_route').handle(function (m) { SKY.fmc = m && m.data; if (SKY.cur === 'briefing' && SKY.apps.briefing.tab === 'fmc') { SKY.redraw(); } }); S.on('fs_actions_state').handle(function (m) { var o = safe(function () { return JSON.parse(m); }); if (o) { SKY.gs = o; if (SKY.cur && ['ground', 'ready'].indexOf(SKY.cur) >= 0) { SKY.apps[SKY.cur].tick(); } } }); S.on('get_message').handle(function (m) { var o = safe(function () { return JSON.parse(m); }); if (o) { SKY.apps.performance.got(o); } });
    on('plan', function () { Home.wi = null; if (!SKY.cur) { Home.draw(); } else if (['flight', 'log', 'briefing', 'etops', 'charts', 'airports', 'ready', 'ground'].indexOf(SKY.cur) >= 0) { SKY.redraw(); } });
    SKY.home(); Lock.show(); SKY.query(); setInterval(function () { Land.fast(); }, 100); setInterval(beat, 1000); beat(); setInterval(function () { if (SKY.cur && SKY.apps[SKY.cur].m && SKY.apps[SKY.cur].m.follow) { Sim.pos(); SKY.apps[SKY.cur].m.tick(); } else if (SKY.cur === 'charts') { Sim.pos(); SKY.apps.charts.tick(); } }, 500); window.SkySlate = SKY; SKY.Home = Home; SKY.Flow = Flow; log('ready');
}
function beat() {
    if (!$('sky')) { SKY.cur = null; Object.keys(SKY.apps).forEach(function (k) { SKY.apps[k].made = false; }); shell(); Look.apply(); SKY.home(); Lock.show(); return; }
    try {
        var d = Sim.read(); Plan.tick(); Land.beat(); Rec.tick(); Ready.tick(); Lock.tick(); if (Look.day() !== Look.was) { Look.apply(); if (SKY.cur) { SKY.redraw(); } }
        if (safe(function () { return ScreenManager.isScreenOn(); }, true) === false) { beat.off = true; return; } if (beat.off) { beat.off = false; if (!Lock.on && !$('sky').classList.contains('pmdg')) { Lock.show(); } } if (beat.n % 15 === 0 && d.ground && !d.eng) { SKY.query(); }
        set('sky-bar', '<div><span>' + hm(Math.floor(d.local / 60) * 60) + ' local</span><span style="opacity:.75">' + hm(Math.floor(d.zulu / 60) * 60) + ' UTC</span></div><div class="r">' + (d.rate > 1 ? '<span class="b">Sim rate ' + d.rate + 'x</span>' : '') + (notes.length ? ic('notifications', 22) : '') + ic(d.agl > 5000 ? 'airplanemode_active' : 'wifi', 22) + ic('battery_full', 22) + '</div>');
        var a = SKY.cur && SKY.apps[SKY.cur]; if (a) { if (a.tick && $('sky-dlg').style.display !== 'flex') { a.tick(); } } else if (!$('sky').classList.contains('pmdg')) { Home.wx(); Home.tick(); }
        if (++beat.n % 60 === 0) { var k = (Look.current().u || ''); if (k !== beat.k) { beat.k = k; Look.apply(); } if (SKY.cur === 'performance') { SKY.apps.performance.warn(); } }
    } catch (e) { if (!beat.e) { beat.e = 1; log('beat', e && e.stack || e); } }
}
beat.n = 0;
