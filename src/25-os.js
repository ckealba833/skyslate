/* ================= SkySlate OS: home pages, folders, lock screen, panels ================= */
var CSS2 = `
#sky-home{padding:0}.wg{position:absolute;left:40px;right:40px;top:66px;display:flex;height:264px;color:#191C20}.wg>*{margin-right:16px}.wg>*:last-child{margin-right:0}.wd{border-radius:30px;padding:22px 26px;background:#fff;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}.wd .k{color:#42474E}.wd.fl{background:#1E4FA3;color:#fff}.wd.fl .k{color:#fff}.wd.wt{background:#D9EEFF;color:#06263F}.wd.wt .k{color:#0A3A5E}
.nx{position:absolute;left:40px;right:40px;height:104px;border-radius:30px;background:#fff;color:#191C20;display:flex;align-items:center;padding:0 20px}.nx .t{flex:1 1 0;min-width:0;padding:0 18px}.nx .t b{font-size:26px;font-weight:700}.nx .t div{font-size:19px;color:#42474E}#sky .nx .btn{height:62px;border-radius:31px;padding:0 38px;font-size:21px;font-weight:700}#sky .nx .sk{height:62px;padding:0 24px;font-size:20px;font-weight:500;color:#42474E}.nx .pr{display:flex;margin-right:10px}.nx .pr i{width:30px;height:11px;border-radius:6px;background:#D5D9DF;margin-left:8px}
.pgs{position:absolute;left:0;right:0;top:0;bottom:0;overflow:hidden}.pg{position:absolute;top:96px;width:1140px;display:flex;flex-wrap:wrap;align-content:flex-start;transition:left .3s ease-out}.edit .pg{padding-top:0}
.tile{width:228px;height:198px;display:flex;flex-direction:column;align-items:center;color:#fff;font-size:21px;font-weight:500;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.9)}
.tile .o{width:122px;height:122px;border-radius:32px;margin-bottom:12px;background-size:cover;background-position:center;background-repeat:no-repeat;position:relative;overflow:hidden;flex:none}.tile:active .o{opacity:.75}
.tile .o.fo{background:rgba(232,238,246,.5);display:flex;flex-wrap:wrap;align-content:flex-start;padding:14px 0 0 14px}.fo i{width:43px;height:43px;margin:0 8px 8px 0;border-radius:12px;background-size:cover;background-position:center;background-repeat:no-repeat;display:block}
.dock{position:absolute;left:50%;bottom:60px;height:124px;border-radius:38px;background:rgba(236,241,248,.34);display:flex;align-items:center;padding:0 12px;box-sizing:border-box}.dock .tile{flex:none;width:120px;height:auto;padding:0}.dock .tile .o{width:92px;height:92px;border-radius:22px;margin:0}.dock .tile span{display:none}
.dots{position:absolute;left:0;right:0;bottom:190px;height:12px;display:flex;justify-content:center}.dots i{width:12px;height:12px;border-radius:6px;background:#fff;opacity:.5;margin:0 6px}.dots i.on{opacity:1;width:36px}
.edit .tile .o{box-shadow:0 0 0 4px rgba(255,255,255,.55)}.edit .tile.over .o{box-shadow:0 0 0 8px #fff}.tile.gone{opacity:.25}
.mv{position:absolute;left:40px;right:40px;top:40px;height:116px;border-radius:30px;background:#fff;color:#191C20;display:flex;align-items:center;padding:0 18px 0 26px;z-index:6}#sky .mv .btn.dn{height:84px;border-radius:42px;padding:0 58px;font-size:28px;font-weight:700;background:#1E4FA3;color:#fff}.mvs{position:absolute;left:40px;right:40px;top:170px;display:flex;z-index:6}.mvs>div{flex:1 1 0;height:70px;border-radius:24px;background:#F1F3F6;color:#191C20;display:flex;align-items:center;justify-content:space-between;padding:0 18px 0 22px;margin-right:14px;font-weight:700;font-size:20px;cursor:pointer}.mvs>div:last-child{margin-right:0}.mvs .sw{background:#79818C}.mvs .sw i{background:#fff}.mvs .sw.on{background:#1E4FA3}
#sky-ghost{position:absolute;z-index:990;pointer-events:none;width:128px;height:128px;border-radius:30px;background-size:cover;background-position:center;background-repeat:no-repeat;box-shadow:0 16px 40px rgba(0,0,0,.6)}
#sky-folder{position:absolute;left:0;top:0;width:100%;height:100%;z-index:925;background:rgba(6,10,16,.8);display:none;flex-direction:column;align-items:center;justify-content:center}.fbx{width:820px;border-radius:44px;background:#3B4756;padding:26px 22px 14px;display:flex;flex-wrap:wrap;min-height:240px}.fbx .tile{width:25%;height:176px}
#sky #sky-folder .fn{width:560px;height:64px;font-size:32px;font-weight:500;text-align:center;background:transparent;color:#fff;border:0;outline:none;margin-bottom:22px;border-radius:16px}#sky .fn.ed{background:rgba(255,255,255,.16)!important}
#sky-lock{position:absolute;left:0;top:0;width:100%;height:100%;z-index:965;color:#fff;display:none;cursor:pointer;overflow:hidden;background:#0B1420}.lkw{position:absolute;left:0;top:0;width:100%;height:100%}.lkw img{position:absolute;max-width:none}.lkc{position:absolute;left:0;right:0;top:0;height:100%;background:rgba(4,8,14,.34);display:flex;flex-direction:column;align-items:center;transition:top .25s ease-in;text-shadow:0 1px 8px rgba(0,0,0,.55)}.lkc.up{top:-100%}
.lkc .tm{font-size:176px;font-weight:500;line-height:1;margin-top:128px}.lkc .dt{font-size:30px;font-weight:500;margin-bottom:10px}.lkn{width:640px;border-radius:26px;background:rgba(18,24,32,.72);padding:18px 24px;margin-top:14px;font-size:20px;display:flex;align-items:center;text-shadow:none}
#sky-setup{position:absolute;left:0;top:0;width:100%;height:100%;z-index:968;background:var(--bg);display:none;flex-direction:column;align-items:center;justify-content:center}.sbx{width:820px;min-height:520px;display:flex;flex-direction:column}
#sky #sky-setup h1{font-size:46px;font-weight:500;margin-bottom:12px}#sky-setup p{font-size:23px;color:var(--ov);margin-bottom:30px!important}#sky #sky-setup .btn{height:60px;border-radius:30px;font-size:21px;padding:0 34px}#sky #sky-setup .fld{height:66px;font-size:26px;border-radius:16px}
#sky-quick{position:absolute;left:40px;right:40px;top:66px;z-index:940;display:none}.qc{border-radius:32px;background:var(--c1);padding:24px;box-shadow:0 10px 44px rgba(0,0,0,.6);max-height:900px}#sky-shade{position:absolute;left:0;top:0;width:100%;height:100%;z-index:935;background:rgba(0,0,0,.5);display:none}
.qt{display:flex;flex-wrap:wrap;margin:0 -6px 8px}#sky .qb{width:50%;padding:6px}#sky .q3 .qb{width:33.33%}.q3 .qb div{justify-content:center}.qb{cursor:pointer}.qb div{height:80px;border-radius:26px;background:var(--c2);display:flex;align-items:center;padding:0 20px;font-size:19px;font-weight:500;text-align:left}.qb .ic{margin-right:14px}.qb.on div{background:var(--p);color:var(--op)}
#sky-rec{position:absolute;left:0;top:0;width:100%;height:100%;z-index:926;background:rgba(6,10,16,.86);display:none;flex-direction:column;color:#fff;padding:78px 90px 80px}.rcs{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;flex:1 1 0;min-height:0}.rc{width:380px;height:350px;margin:14px;border-radius:32px;background:#fff;color:#191C20;overflow:hidden;position:relative;cursor:pointer;display:flex;flex-direction:column}.rc .p{flex:1 1 0;display:flex;align-items:center;justify-content:center}.rc .p i{width:150px;height:150px;border-radius:40px;background-size:cover;background-position:center;display:block}.rc .t{height:84px;display:flex;align-items:center;justify-content:space-between;padding:0 10px 0 26px;font-size:24px;font-weight:700}.rc .x{width:64px;height:64px;border-radius:32px;display:flex;align-items:center;justify-content:center;color:#42474E}
#sky.eco *{animation:none!important;transition:none!important}
.stp{display:flex;align-items:center;min-height:78px;border-top:1px solid var(--line);font-size:21px;padding:8px 0}.stp:first-child{border-top:0}.stp .m{width:46px;height:46px;border-radius:23px;margin-right:20px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--c3);color:var(--ov)}.stp .m.ok{background:#1B6B3C;color:#fff}.stp .m.no{background:#BA1A1A;color:#fff}.stp .m.see{background:var(--wc);color:var(--owc)}
`;
function app(id, o) { o.id = id; SKY.apps[id] = o; SKY.order.push(id); }
function art(id) { return SKY.apps[id] ? "background-image:url('" + CFG.base + '/icons/' + id + ".jpg')" : ''; }
/* the icon beside an app's name */
function hic() { return '<i class="hic" style="' + art(SKY.cur) + '"></i>'; }
/* the weather as a picture: sun or moon, cloud, rain, snow, thunder or fog */
function wxPic(w, z) {
    var m = w && w.raw || '', n = Sim.d.tod === 3, c = w ? w.cloud || '' : '', cl = /Broken|Overcast|Obscured/.test(c) ? 2 : /Few|Scattered/.test(c) ? 1 : 0, ra = /\s[-+]?(?:VC)?(?:SH|TS|FZ|DZ)?(?:RA|DZ)\b|\sVCSH|\s[-+]?SHRA|\sTSRA/.test(m), sn = /\s[-+]?(?:SH|BL)?SN\b/.test(m), ts = /\s[-+]?(?:VC)?TS/.test(m), fg = /\s(?:BR|FG|HZ|MIFG|BCFG)\b/.test(m) && !cl; if (ra || sn || ts) { cl = 2; }
    var sun = n ? '<path d="M50 14a26 26 0 1 0 30 34a22 22 0 0 1-30-34Z" fill="#F4E3A1"/>' : '<circle cx="' + (cl ? 40 : 60) + '" cy="' + (cl ? 36 : 48) + '" r="' + (cl ? 24 : 32) + '" fill="#FFB300"/>', cloud = '<path d="M38 84a20 20 0 0 1 0-40a28 28 0 0 1 53-3a22 22 0 0 1 3 43Z" fill="' + (cl === 2 ? '#B9C6D6' : '#FFFFFF') + '" stroke="#8FA3BA" stroke-width="2.5"/>', dr = function (f) { return [44, 62, 80].map(f).join(''); };
    return '<svg viewBox="0 0 120 112" width="' + z + 'px" height="' + z * 112 / 120 + 'px" style="flex:none;display:block">' + (cl < 2 ? sun : '') + (cl ? cloud : '') + (ts ? '<path d="M66 78L52 98h11l-5 14 18-22H64l8-12Z" fill="#FFB300"/>' : sn ? dr(function (x) { return '<circle cx="' + x + '" cy="98" r="5" fill="#6FB6E8"/>'; }) : ra ? dr(function (x) { return '<path d="M' + x + ' 92l-6 16" stroke="#2F7FC4" stroke-width="6" stroke-linecap="round"/>'; }) : fg ? '<path d="M22 92H98M32 104H88" stroke="#8FA3BA" stroke-width="6" stroke-linecap="round"/>' : '') + '</svg>';
}

var Home = {
    page: 0,
    ids: function () { return SKY.order.filter(function (i) { return !SKY.apps[i].hid && (!SKY.apps[i].fam || SKY.apps[i].fam === CFG.family); }); },
    fresh: function () { var all = this.ids(), dk = ['flight', 'charts', 'checklists', 'documents', 'notes', 'settings'], one = ['briefing', 'ground', 'performance', 'ready', 'airports', 'divert', 'hold', 'etops', 'logbook'], ok = function (i) { return all.indexOf(i) >= 0; }; return { dock: dk.filter(ok), pages: [one.filter(ok)] }; },
    /* the saved layout, with new apps added and missing ones removed */
    get: function () {
        if (this.L) { return this.L; } var L = Store.get('home2', null) || this.fresh(), all = this.ids(), seen = {}, keep = function (i) { if (typeof i === 'string') { if (all.indexOf(i) < 0 || seen[i]) { return false; } seen[i] = 1; return true; } if (!i || !i.a) { return false; } i.a = i.a.filter(keep); return i.a.length > 0; };
        L.dock = L.dock.filter(keep); L.pages = L.pages.map(function (p) { return p.filter(keep); }); all.forEach(function (i) { if (!seen[i]) { L.pages[L.pages.length - 1].push(i); } }); this.L = L; this.flow(); L.pages = L.pages.filter(function (p, i) { return !i || p.length; }); return L;
    },
    /* which cards are shown, and where the icons start under them */
    has: function (k) { return Store.get('hc' + k, true); },
    top: function (n) { if (this.edit) { return 268; } if (n) { return 96; } var c = this.has('Flight') || this.has('Fuel') || this.has('Wx'), y = c ? 346 : 66; if (this.has('Next')) { y += 104 + 46; } else { y += 40; } return y; },
    cap: function (n) { return n ? 15 : 5 * clamp(Math.floor((900 - (this.edit ? 346 + 150 : this.top(0))) / 190), 2, 3); },
    /* too many icons on one page move on to the next */
    flow: function () { var P = this.L.pages, i; for (i = 0; i < P.length; i++) { while (P[i].length > this.cap(i)) { if (!P[i + 1]) { P.push([]); } P[i + 1].unshift(P[i].pop()); } } },
    save: function () { var s = this; this.flow(); if (!this.edit) { this.L.pages = this.L.pages.filter(function (p, i) { return i === 0 || p.length; }); } Store.set('home2', this.L); this.page = clamp(this.page, 0, s.L.pages.length - 1); },
    done: function () { this.edit = false; this.save(); this.fold(null); this.draw(); },
    reset: function () { var s = this, o = JSON.stringify(this.get()); this.L = null; this.page = 0; Store.set('home2', null); this.L = this.fresh(); this.save(); undo('Icons are back in their first places', function () { s.L = JSON.parse(o); s.save(); if (!SKY.cur) { s.draw(); } }); },
    tile: function (i, at) { var f = typeof i !== 'string', n = f ? i.f : SKY.apps[i].n; return '<div class="tile" data-tile="' + (f ? '' : i) + '" data-at="' + at + '">' + (f ? '<div class="o fo">' + i.a.slice(0, 4).map(function (x) { return '<i style="' + art(x) + '"></i>'; }).join('') + '</div>' : '<div class="o" style="' + art(i) + '"></div>') + '<span>' + esc(n) + '</span></div>'; },
    draw: function () {
        var L = this.get(), s = this, n; if (this.edit && L.pages[L.pages.length - 1].length) { L.pages.push([]); } this.page = clamp(this.page, 0, L.pages.length - 1); n = L.pages.length;
        var X = function (i) { return (150 + (i - s.page) * 1440) + 'px'; };
        $('sky-home').className = this.edit ? 'edit' : ''; $('sky').classList[this.edit ? 'add' : 'remove']('moving');
        $('sky-home').innerHTML = H('<div class="pgs">' + L.pages.map(function (p, i) { return '<div class="pg p' + i + '" data-page="' + i + '" style="left:' + X(i) + ';top:' + s.top(i) + 'px">' + p.map(function (t, k) { return s.tile(t, i + '.' + k); }).join('') + '</div>'; }).join('') + '<div id="sky-top" style="position:absolute;top:0;width:1440px;transition:left .3s ease-out;left:' + -s.page * 1440 + 'px">' + (this.edit ? '' : '<div class="wg" id="sky-wg"></div><div id="sky-nx"></div>') + '</div></div>' + (n > 1 ? '<div class="dots">' + L.pages.map(function (p, i) { return '<i class="' + (i === s.page ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '') + '<div class="dock" id="sky-dock" style="width:' + (L.dock.length * 120 + 24) + 'px;margin-left:' + -(L.dock.length * 60 + 12) + 'px">' + L.dock.map(function (t, k) { return s.tile(t, 'd.' + k); }).join('') + '</div>' + (this.edit ? '<div class="mv"><span style="width:68px;height:68px;border-radius:22px;background:#DCE8FF;color:#1E4FA3;display:flex;align-items:center;justify-content:center;margin-right:22px;flex:none">' + ic('open_with', 38) + '</span><div class="f1"><div style="font-size:31px;font-weight:700">Moving icons</div><div style="font-size:20px;color:#42474E">Drag an icon to its new place. Drop one on another to make a folder.</div></div>' + btn('Reset layout', 'homereset', { s: 'background:transparent;color:#1E4FA3;font-weight:700;font-size:20px;margin-right:12px' }) + btn('Done', 'homedone', { c: 'dn', i: 'check' }) + '</div><div class="mvs">' + [['Flight', 'Flight card'], ['Fuel', 'Landing fuel'], ['Wx', 'Weather'], ['Next', 'Next step']].map(function (c) { return '<div data-act="homecard" data-a="' + c[0] + '">' + c[1] + sw(s.has(c[0])) + '</div>'; }).join('') + '</div>' : ''));
        this.wx(); this.tick();
    },
    turn: function (n) { var L = this.get(), P = document.querySelectorAll('#sky-home [data-page]'), s = this; n = clamp(n, 0, L.pages.length - 1); this.page = n; [].forEach.call(P, function (p, i) { p.style.left = (150 + (i - n) * 1440) * SKY.S + 'px'; }); $('sky-top').style.left = -n * 1440 * SKY.S + 'px'; [].forEach.call(document.querySelectorAll('#sky-home .dots i'), function (d, i) { d.className = i === s.page ? 'on' : ''; }); },
    find: function (at) { at = at.split('.'); var L = this.get(), l = at[0] === 'd' ? L.dock : at[0] === 'f' ? this.open.a : L.pages[+at[0]]; return { l: l, k: +at[1], i: l[+at[1]] }; },
    /* folders */
    fold: function (f) { var b = $('sky-folder'), s = this; this.open = f; if (!f) { b.style.display = 'none'; cover(false); return; } b.innerHTML = H('<input class="fn" id="sky-fn" data-in="folder" data-up="0" maxlength="18" value="' + esc(f.f) + '"><div class="fbx ' + (this.edit ? 'edit' : '') + '" data-box="1">' + f.a.map(function (t, k) { return s.tile(t, 'f.' + k); }).join('') + '</div>'); b.style.display = 'flex'; },
    inp: { folder: function (v) { if (Home.open) { Home.open.f = v.trim() || 'Folder'; Home.save(); } } },
    drop: function (it, from, t, x, y) {
        var L = this.get(), dst, k, box; from.l.splice(from.l.indexOf(it), 1); var gone = function (l) { l.slice().forEach(function (q, i) { if (typeof q !== 'string' && !q.a.length) { l.splice(l.indexOf(q), 1); } else if (typeof q !== 'string' && q.a.length === 1) { l[l.indexOf(q)] = q.a[0]; } }); };
        if (t && t.i !== it) { dst = t.l; k = dst.indexOf(t.i); box = t.box; var fx = (x - box.left) / box.width; if (typeof it === 'string' && dst !== L.dock && fx > 0.28 && fx < 0.72) { if (typeof t.i === 'string') { dst[k] = { f: 'Folder', a: [t.i, it] }; } else { t.i.a.push(it); } } else { dst.splice(k + (fx >= 0.5 ? 1 : 0), 0, it); } }
        else if (y > $('sky-dock').getBoundingClientRect().top) { L.dock.push(it); } else { L.pages[this.page].push(it); }
        if (L.dock.length > 6) { L.pages[this.page].unshift(L.dock.filter(function (q) { return q !== it; }).pop()); L.dock = L.dock.filter(function (q) { return L.pages[Home.page].indexOf(q) < 0; }); }
        gone(L.dock); L.pages.forEach(gone); this.save(); this.draw();
    },
    wx: function () { var p = Plan.p, s = this, i = p ? p.arr.icao : null; if (!i) { this.w = null; return; } if (this.wi === i && Date.now() - this.wt < 60000) { return; } this.wi = i; this.wt = Date.now(); Wx.metar(i, function (m) { s.w = Wx.parse(m); if (!SKY.cur) { s.tick(); } }); },
    tick: function () {
        if (SKY.cur || !$('sky-wg')) { return; } var p = Plan.p, n = Plan.now || Plan.progress(), h = '', d = Sim.d, st = function (i, v) { return '<span class="sk-row" style="margin-right:30px;font-size:21px;font-weight:700;white-space:nowrap">' + ic(i, 27, 'margin-right:11px;color:#B7D0FF') + v + '</span>'; }, nx = this.has('Next');
        if (this.has('Flight')) {
            if (!p) { h = '<div class="wd fl" style="flex:2.1 1 0"><div style="font-size:36px;font-weight:700">Good ' + (d.local < 43200 && d.local > 14400 ? 'morning' : d.local < 64800 && d.local >= 43200 ? 'afternoon' : 'evening') + '</div><div style="font-size:23px">Load a SimBrief plan for the ' + esc(variant()) + ' and your flight appears here.</div>' + (nx ? '<span></span>' : '<div class="sk-row">' + btn(Plan.busy ? 'Loading' : 'Load plan', 'loadplan', { i: 'cloud_download', s: 'background:#fff;color:#1E4FA3;font-weight:700;height:60px;border-radius:30px;font-size:21px' }) + '</div>') + '</div>'; }
            else {
                var f = n ? clamp(n.d / p.dist, 0, 1) : 0, cells, bx = 20 + 260 * f, by = 58 - 4 * 44 * f * (1 - f), an = 90 - Math.atan(4 * 44 * (1 - 2 * f) / 260) * 57.3, over = Plan.log[0] && d.ground && !d.eng;
                if (!n || !n.fly) { cells = d.ground && Plan.log[0] ? st('local_gas_station', U.wt(Plan.ramp() - (d.fuel || 0)) + ' used') + st('straighten', U.dist(p.dist)) : st('schedule', hm(p.out) + 'Z') + st('straighten', U.dist(p.dist)) + st('timer', dur((p.inn || 0) - (p.out || 0))) + st('local_gas_station', U.wt(Plan.ramp())); }
                else { cells = st('flight_land', hm(n.eta) + 'Z') + st('straighten', U.dist(n.togo)) + (n.todD > 0 ? st('trending_down', 'in ' + dur(n.todT)) : st('trending_down', Math.abs(n.path) < 300 ? 'On path' : tn(Math.round(Math.abs(n.path) / 100) * 100) + (n.path > 0 ? ' high' : ' low'))) + st('local_gas_station', U.wt(d.fuel)); }
                if (over && !nx) { cells = btn('New flight', 'turn', { i: 'restart_alt', s: 'background:#fff;color:#1E4FA3;font-weight:700' }); }
                h = '<div class="wd fl" style="flex:2.1 1 0"><div class="sb" style="font-size:21px"><span>' + esc(this.phase(n, d)) + '</span><span>' + esc(p.no) + '</span></div><div class="sk-row"><span><b style="font-size:47px;font-weight:700;line-height:1.05;display:block">' + esc(p.dep.icao) + '</b><span style="font-size:19px">' + esc(city(p.dep)) + '</span></span><div class="f1" style="padding:0 12px"><svg viewBox="0 0 300 76" width="100%" height="84px" style="display:block"><path d="M20 58Q150 -30 280 58" fill="none" stroke="#9DBDF5" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/><circle cx="20" cy="58" r="7" fill="#fff"/><circle cx="280" cy="58" r="6.500" fill="#1E4FA3" stroke="#fff" stroke-width="5"/>' + (f > 0.01 && f < 0.99 ? '<g transform="translate(' + bx.toFixed(1) + ' ' + by.toFixed(1) + ') rotate(' + an.toFixed(0) + ') scale(.044)"><path d="' + SKYSLATE_ICONS.flight + '" transform="translate(-480 480)" fill="#FFD166" stroke="#1E4FA3" stroke-width="60" style="paint-order:stroke"/></g>' : '') + '</svg></div><span style="text-align:right"><b style="font-size:47px;font-weight:700;line-height:1.05;display:block">' + esc(p.arr.icao) + '</b><span style="font-size:19px">' + esc(city(p.arr)) + '</span></span></div><div class="sk-row">' + cells + '</div></div>';
            }
        }
        if (this.has('Fuel')) {
            var dn = p && Plan.log[0] && d.ground, ld = dn ? d.fuel : n ? n.land : p && p.fuel.land, mg = dn ? ld - (p.fuel.alt || 0) - (p.fuel.res || 0) : n ? n.margin : p ? ld - (p.fuel.alt || 0) - (p.fuel.res || 0) : 0, need = (ld || 0) - mg, sc = Math.max(ld || 0, need) * 1.33 || 1;
            h += '<div class="wd" style="flex:1 1 0"><div class="sk-row" style="font-size:20px"><span class="tl" style="width:48px;height:48px;border-radius:15px;background:#FFEFC2;color:#7A4D00;margin-right:14px">' + ic('local_gas_station', 28) + '</span>' + (p && !dn ? 'Fuel at landing' : 'Fuel on board') + '</div><div style="font-size:41px;font-weight:700;white-space:nowrap">' + U.wtN(p ? ld : d.fuel) + ' <span style="font-size:22px">' + U.wtU() + '</span></div>' + (p ? '<div><div style="height:14px;border-radius:7px;background:#E6E9EE;overflow:hidden;display:flex"><i style="width:' + (Math.min(ld, need) / sc * 100).toFixed(1) + '%;background:#E5A100"></i><i style="width:' + (Math.max(0, mg) / sc * 100).toFixed(1) + '%;background:#1B7F45"></i></div><div style="font-size:19px;margin-top:9px;color:' + (mg < 0 ? '#B3261E;font-weight:700' : '#17693A') + '">' + U.wt(Math.abs(mg)) + (mg < 0 ? ' below reserves' : ' above reserves') + '</div></div>' : '<div class="k">Load a plan to see your landing fuel</div>') + '</div>';
        }
        if (this.has('Wx')) {
            var w = p ? this.w : null; h += '<div class="wd wt" style="flex:1 1 0"><div class="sb" style="font-size:20px;height:44px"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-right:10px">' + esc(p ? city(p.arr) : 'Outside') + '</span>' + (w ? '<span class="chip ' + { VFR: 'g', MVFR: 'b', IFR: 'r', LIFR: 'v' }[w.cat] + '" style="font-weight:700">' + w.cat + '</span>' : '') + '</div>' + (p && !w ? '<div style="font-size:21px">Waiting for the weather</div><span></span>' : '<div class="sb"><span style="font-size:50px;font-weight:700">' + U.temp(p ? w.t : Sim.n('AMBIENT TEMPERATURE', 'celsius')).replace(' °', '°').replace(/[CF]$/, '') + '</span>' + wxPic(w, 112) + '</div><div class="sk-row" style="font-size:20px">' + ic('air', 27, 'margin-right:11px;color:#1D64B8') + (p ? esc(w.wind || 'Calm') : deg3(d.wdir || 0) + ' at ' + Math.round(d.wspd || 0) + ' kt') + '</div>') + '</div>';
        }
        set('sky-wg', h); set('sky-nx', nx ? Flow.card(h ? 346 : 66) : '');
    },
    phase: function (n, d) { if (!n || !n.fly) { return Plan.log[0] ? 'Arrived' : d.eng ? (d.gs > 3 ? 'Taxi' : 'Engines running') : 'Before departure'; } if (n.todD > 0) { return d.vs > 500 && (d.alt || 0) < (Plan.p.fl || 0) - 1500 ? 'Climb' : 'Cruise'; } return n.togo < 30 ? 'Approach' : 'Descent'; }
};

/* 'Ninoy Aquino Intl' is a mouthful for a card: the town if the plan has it, else the name without the airport words */
function city(a) { var n = str(a && a.name).split(/\s*[\/,(-]\s*/)[0].replace(/\b(international|intl|airport|regional|municipal)\b\.?/gi, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); return n || str(a && a.icao); }

/* tap opens, hold rearranges, drag one icon onto another to make a folder, swipe changes page */
function homeDrag(r) {
    var hit = function (e) { var t = near(document.elementFromPoint(e.clientX, e.clientY), 'data-at', r); if (!t) { return null; } var f = Home.find(t.getAttribute('data-at')); if (!f.i) { return null; } f.el = t; f.box = t.getBoundingClientRect(); return f; };
    var h = {
        down: function (s, e) {
            if (near(e.target, 'data-act', r) || e.target.tagName === 'INPUT') { return false; } var t = near(e.target, 'data-at', r); s.at = t && t.getAttribute('data-at'); s.pg = Home.page; s.fo = !!Home.open;
            if (s.at) { var f = Home.find(s.at); s.it = f.i; s.src = f; s.h = setTimeout(function () { if (!s.m && !Home.edit) { Home.edit = true; s.held = true; Home.draw(); if (Home.open) { Home.fold(Home.open); } } }, 550); }
        },
        move: function (dx, dy, s, e) {
            clearTimeout(s.h);
            if (!(Home.edit && s.it)) { if (!s.fo && !Home.open) { s.sw = dx; } return; }
            var g = $('sky-ghost'), b = $('sky').getBoundingClientRect(), z = 128 * SKY.S; if (!g) { g = document.createElement('div'); g.id = 'sky-ghost'; g.style.cssText = typeof s.it === 'string' ? art(s.it) : 'background-color:rgba(222,232,244,.6)'; $('sky').appendChild(g); var o = document.querySelector('#sky [data-at="' + s.at + '"]'); if (o) { o.className += ' gone'; } }
            g.style.left = e.clientX - b.left - z / 2 + 'px'; g.style.top = e.clientY - b.top - z / 2 + 'px';
            if (Home.open) { var fb = document.querySelector('#sky-folder [data-box]').getBoundingClientRect(); if (e.clientX < fb.left || e.clientX > fb.right || e.clientY < fb.top || e.clientY > fb.bottom) { $('sky-folder').style.display = 'none'; s.out = true; } }
            [].forEach.call(document.querySelectorAll('#sky .tile.over'), function (q) { q.className = 'tile'; }); var t = hit(e); if (t && t.i !== s.it && (!Home.open || s.out)) { t.el.className = 'tile over'; }
            var ed = e.clientX - b.left < 46 * SKY.S ? -1 : b.right - e.clientX < 46 * SKY.S ? 1 : 0; if (!ed) { clearTimeout(s.e); s.e = null; } else if (!s.e) { s.e = setTimeout(function () { s.e = null; Home.turn(Home.page + ed); }, 550); }
        },
        up: function (dx, dy, s, e) {
            clearTimeout(s.h); clearTimeout(s.e); var g = $('sky-ghost'); if (g) { var t = hit(e); g.parentNode.removeChild(g); if (Home.open && !s.out) { if (t && t.i !== s.it) { var l = Home.open.a, k; l.splice(l.indexOf(s.it), 1); k = l.indexOf(t.i); l.splice(k + (e.clientX > t.box.left + t.box.width / 2 ? 1 : 0), 0, s.it); Home.save(); } Home.fold(Home.open); return; } var src = s.src; if (s.out) { Home.fold(null); } Home.drop(s.it, src, t, e.clientX, e.clientY); return; }
            if (s.m) { if (s.sw && Math.abs(dx) > 90 * SKY.S && Math.abs(dx) > Math.abs(dy)) { Home.turn(Home.page + (dx < 0 ? 1 : -1)); } return; }
            if (s.held) { return; } if (!s.it) { if (Home.open && !near(e.target, 'data-box', r)) { Home.fold(null); Home.draw(); } return; }
            if (typeof s.it !== 'string') { Home.fold(s.it); } else if (!Home.edit) { var o = near(e.target, 'data-at', r); SKY.from = o && o.getBoundingClientRect(); SKY.open(s.it); }
        }
    };
    drag($('sky-home'), h); drag($('sky-folder'), h);
    drag($('sky-lock'), { up: function () { Lock.hide(); } });
}

/* ---------- opening and closing apps ----------
   The app itself never moves or changes size: the sim's browser then leaves parts of it unpainted. An empty sheet in the app's colour,
   with its icon, grows from the icon until it covers the screen. The finished app is under it when it goes. */
var Cover = {
    n: 0,
    full: function () { return { left: 0, top: 0, width: $('sky').clientWidth, height: $('sky').clientHeight, r: 0 }; },
    put: function (b) { var c = $('sky-cov').style; ['left', 'top', 'width', 'height'].forEach(function (k) { c[k] = b[k].toFixed(1) + 'px'; }); c.borderRadius = b.r * SKY.S + 'px'; },
    icon: function (id) { var t = document.querySelector('#sky-home [data-tile="' + id + '"] .o'), w = $('sky').getBoundingClientRect(), b = t && t.getBoundingClientRect(); if (!b || b.left < w.left - 5 || b.right > w.right + 5) { return { left: w.width / 2 - 60 * SKY.S, top: w.height / 2 - 60 * SKY.S, width: 120 * SKY.S, height: 120 * SKY.S, r: 32 }; } return { left: b.left - w.left, top: b.top - w.top, width: b.width, height: b.height, r: 32 }; },
    run: function (id, from, to, col, end) {
        var c = $('sky-cov'), me = ++this.n, s = this; if (Store.get('eco', false) || !SKY.anim) { c.style.display = 'none'; end(); return; }
        c.innerHTML = H('<i style="' + art(id) + ';width:122px;height:122px;border-radius:32px"></i>'); c.style.backgroundColor = col; c.style.transition = 'none'; this.put(from); c.style.display = 'flex'; void c.offsetWidth;
        c.style.transition = ['left', 'top', 'width', 'height', 'border-radius'].map(function (k) { return k + ' .23s ease-out'; }).join(','); this.put(to); setTimeout(function () { if (me === s.n) { end(); } }, 250);
    },
    off: function () { var me = this.n, s = this; setTimeout(function () { if (me === s.n) { $('sky-cov').style.display = 'none'; } }, 70); }
};
SKY.anim = true;
/* what lies over an app or the Home Screen goes away */
SKY.tidy = function () { KB.close(); SKY.quick(false); if (Home.open) { Home.fold(null); } if ($('sky-dlg').style.display === 'flex') { hideDlg(); } $('sky-rec').style.display = 'none'; };
SKY.open = function (id, noPub, back) {
    if (id === 'log') { SKY.apps.flight.view = 'log'; id = 'flight'; }
    var a = SKY.apps[id]; if (!a) { return; } var from = Cover.icon(id), was = SKY.cur, held = Home.open; if (held && SKY.from) { var w = $('sky').getBoundingClientRect(), b = SKY.from; from = { left: b.left - w.left, top: b.top - w.top, width: b.width, height: b.height, r: 32 }; } SKY.from = null; SKY.tidy();
    if (was && was !== id) { if (!back) { SKY.hist = SKY.hist.filter(function (x) { return x !== was && x !== id; }).concat(was); } SKY.leave(); } else if (!was) { SKY.hist = []; }
    var rl = Store.get('recapps', []).filter(function (x) { return x !== id; }); rl.unshift(id); Store.set('recapps', rl.slice(0, 6));
    var el = $('app-' + id), sa = $('sky-app'); if (!el) { el = document.createElement('div'); el.id = 'app-' + id; el.className = 'app'; sa.appendChild(el); }
    SKY.cur = id; Home.edit = false; $('sky').classList.remove('moving'); sa.style.display = 'block'; $('sky').classList.remove('pmdg'); el.className = 'app show';
    var show = function () { if (SKY.cur !== id) { return; } sa.style.visibility = 'visible'; $('sky-home').style.display = 'none'; Look.apply(); $('sky-bar').className = 'in'; SKY.nav(); freshen(); Cover.off(); }, home = !was && $('sky-home').style.display !== 'none' && !Lock.on;
    if (home) { sa.style.visibility = 'hidden'; } Look.v = Look.colors(Look.day(), id); Object.keys(Look.v).forEach(function (k) { sa.style.setProperty('--' + k, Look.v[k]); });
    if (!noPub) { safe(function () { bus().getPublisher().pub('current_app', 'sky_' + id); }); }
    try { if (!a.made) { a.made = true; if (a.init) { a.init(el); } } a.draw(el); } catch (e) { log('app ' + id, e && e.stack || e); el.innerHTML = H(empty('warning', a.n + ' had a problem', 'Go back to the Home Screen and open it again. If it keeps happening, tap the top bar and restart the tablet.')); a.made = false; }
    if (home) { Cover.run(id, from, Cover.full(), Look.v.bg, show); } else { show(); }
    Flow.saw(id);
};
SKY.leave = function () { var a = SKY.apps[SKY.cur], el = a && $('app-' + a.id); if (el) { if (a.hide) { safe(function () { a.hide(); }); } el.className = 'app'; } SKY.cur = null; };
SKY.home = function () {
    var id = SKY.cur, bg = Look.v && Look.v.bg; SKY.tidy(); SKY.leave(); $('sky').classList.remove('pmdg'); $('sky-app').style.display = 'none'; $('sky-home').style.display = 'block'; $('sky-bar').className = ''; SKY.hist = []; Home.edit = false; Look.apply(); Home.draw();
    if (id && !Lock.on) { Cover.run(id, Cover.full(), Cover.icon(id), bg, function () { $('sky-cov').style.display = 'none'; }); } else { Cover.n++; $('sky-cov').style.display = 'none'; }
};
SKY.goHome = function () { if ($('sky-rec').style.display === 'flex') { SKY.recent(false); } safe(function () { bus().getPublisher().pub('current_app', 'homescreen'); }); SKY.atHome(); };
/* ---------- Back, Home and Recent apps, on every page as on any tablet ---------- */
SKY.hist = [];
SKY.nav = function () { var n = $('sky-nav'), s = $('sky'), st = $('sky-setup'); if (!n || !s) { return; } var pm = s.classList.contains('pmdg'), rc = $('sky-rec').style.display === 'flex', dim = rc || $('sky-dlg').style.display === 'flex' || $('sky-quick').style.display === 'block' || $('sky-folder').style.display === 'flex'; n.style.display = Lock.on || (st && st.style.display === 'flex') ? 'none' : 'flex'; n.className = pm && !rc ? 'bk' : SKY.cur && Look.day() && !dim ? 'lt' : ''; };
/* one step back: first what lies on top, then the page inside the app, then the app you came from, then Home */
SKY.back = function () {
    var a = SKY.cur && SKY.apps[SKY.cur]; if ($('sky-rec').style.display === 'flex') { SKY.recent(false); return; } if (KB.el) { KB.close(true); return; } if ($('sky-dlg').style.display === 'flex') { hideDlg(); return; } if ($('sky-quick').style.display === 'block') { SKY.quick(false); return; } if (Home.open) { Home.fold(null); Home.draw(); return; }
    if ($('sky').classList.contains('pmdg')) { SKY.goHome(); return; } if (!a) { SKY.atHome(); return; } if (a.back && a.back()) { return; } if (SKY.hist.length) { SKY.open(SKY.hist.pop(), false, true); } else { SKY.goHome(); }
};
SKY.recent = function (on) {
    var b = $('sky-rec'), l = Store.get('recapps', []).filter(function (i) { return SKY.apps[i] && Home.ids().indexOf(i) >= 0; }); if (on === false || (on === undefined && b.style.display === 'flex')) { b.style.display = 'none'; cover(false); return; } SKY.tidy();
    b.innerHTML = H('<div class="sb"><b style="font-size:34px;font-weight:700">Recent apps</b>' + (l.length ? btn('Clear all', 'rcall', { s: 'background:rgba(255,255,255,.18);color:#fff;height:58px;border-radius:29px' }) : '') + '</div><div class="rcs" data-act="rcoff">' + (l.length ? l.map(function (i) { var t = Look.tint[i] || Look.tint.settings; return '<div class="rc" data-act="rcgo" data-a="' + i + '"><div class="p" style="background:' + hsl(t[0], Math.min(70, t[1]), 88) + '"><i style="' + art(i) + '"></i></div><div class="t"><span>' + esc(SKY.apps[i].n) + '</span><span class="x" data-act="rcx" data-a="' + i + '">' + ic('close', 32) + '</span></div></div>'; }).join('') : '<div style="font-size:26px">Apps you open are listed here</div>') + '</div>'); b.style.display = 'flex'; cover(true);
};
Object.assign(ACTS, { rcgo: function (i) { SKY.recent(false); if (SKY.cur !== i) { SKY.open(i); } }, rcoff: function () { SKY.recent(false); }, rcall: function () { Store.set('recapps', []); SKY.recent(false); }, rcx: function (i) { var l = Store.get('recapps', []).filter(function (x) { return x !== i; }); Store.set('recapps', l); SKY.recent(l.length > 0); } });
/* the Home button always ends on a clean Home Screen: no panel, folder, question, keyboard or moving icons left open */
SKY.atHome = function () { if (SKY.cur || $('sky-home').style.display === 'none' || $('sky').classList.contains('pmdg')) { SKY.home(); return; } SKY.tidy(); if (Home.edit) { Home.done(); } else if (Home.page) { Home.turn(0); } };
SKY.redraw = function () { var a = SKY.cur && SKY.apps[SKY.cur]; if (a) { a.draw($('app-' + a.id)); freshen([30, 400]); } else { Home.draw(); } };

/* ---------- pull-down panel: notifications left, controls right ---------- */
SKY.quick = function (on) {
    var q = $('sky-quick'), b = Math.round((Sim.n('L:TabletSensor' + side(), 'number') || 0) * 100), c = SKY.gs.autocruise || {}; if (!on) { q.style.display = 'none'; $('sky-shade').style.display = 'none'; cover(false); return; } Rate.drawn = Rate.key();
    var qb = function (t, i, act, v, a) { return '<div class="qb ' + (v ? 'on' : '') + '" data-act="' + act + '"' + (a ? ' data-a="' + a + '"' : '') + '><div>' + ic(i, 28) + esc(t) + '</div></div>'; }, sub = function (t) { return '<div class="b" style="margin:16px 0 10px;font-size:19px">' + t + '</div>'; };
    q.innerHTML = H('<div class="sk-row" style="align-items:flex-start"><div class="qc f1" style="margin-right:16px"><div class="sb" style="margin-bottom:8px;min-height:50px"><h2>Notifications</h2>' + (notes.length ? btn('Clear all', 'qclear', { c: 'out' }) : '') + '</div><div class="scroll" style="max-height:640px">' + (notes.length ? notes.map(function (n) { return '<div class="li" style="justify-content:flex-start;padding:8px 0">' + tile(n.i || 'info', 44) + '<span class="f1" style="margin-left:16px">' + esc(n.m) + '</span><span class="k" style="margin-left:12px">' + n.t + 'Z</span></div>'; }).join('') : '<div class="sk-row" style="padding:22px 0;font-size:20px">' + tile('check_circle', 48) + '<span style="margin-left:16px">You are all caught up</span></div>') + '</div></div><div class="qc" style="width:620px"><div class="sl" data-slide="bright"><i style="width:' + b + '%"></i>' + ic('brightness_6', 28) + '</div><div class="qt" style="margin-top:16px">' + qb(Look.day() ? 'Day theme' : 'Night theme', Look.day() ? 'light_mode' : 'dark_mode', 'qtheme', Look.day()) + qb('Battery saver', 'energy_savings_leaf', 'qeco', Store.get('eco', false)) + '</div>' + sub('Sim rate') + '<div class="qt q3">' + [1, 2, 4].map(function (v) { return '<div class="qb ' + (Math.abs(Sim.d.rate - v) < 0.01 ? 'on' : '') + '" data-act="simrate" data-a="' + v + '"><div>' + v + 'x</div></div>'; }).join('') + '</div>' + sub('Cruise') + '<div class="qt">' + qb('Pause at descent', 'pause_circle', 'cruise', c.pause_at_top_of_decent === 1, 'pause_at_top_of_decent') + qb('Auto time skip', 'speed', 'cruise', c.auto_time_compression === 1, 'auto_time_compression') + (CFG.family === '777' ? qb('Auto step climbs', 'trending_up', 'cruise', c.auto_step_climbs === 1, 'auto_step_climbs') : '') + '</div><div style="border-top:1px solid var(--line);margin-top:10px;padding-top:18px" class="sb">' + btn('Lock', 'qlock', { i: 'lock' }) + btn('Restart tablet', 'qrestart', { c: 'out', i: 'power_settings_new' }) + '</div></div></div>');
    q.style.display = 'block'; $('sky-shade').style.display = 'block'; cover(true);
};

/* ---------- lock screen ---------- */
var Lock = {
    on: false,
    show: function () { var l = $('sky-lock'), w = Look.current(); this.on = true; l.innerHTML = '<div class="lkw" id="sky-lkw">' + (w.u ? '<img src="' + esc(w.u) + '">' : '') + '</div><div class="lkc" id="sky-lkc"></div>'; $('sky-lkw').style.backgroundColor = w.c || '#0F2C49'; l.style.display = 'block'; fit($('sky-lkw')); cover(true); this.tick(); },
    tick: function () { if (!this.on) { return; } var d = Sim.d, p = Plan.p, M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dt = d.year && d.month ? new Date(Date.UTC(d.year, d.month - 1, d.day)) : null, f = Flow.now(); set('sky-lkc', '<div class="tm">' + hm(Math.floor(d.local / 60) * 60) + '</div><div class="dt">' + (dt ? D[dt.getUTCDay()] + ', ' + dt.getUTCDate() + ' ' + M[dt.getUTCMonth()] : '') + '</div><div class="k" style="color:#fff;font-size:22px;margin-bottom:26px">' + hm(Math.floor(d.zulu / 60) * 60) + ' UTC, ' + U.temp(Sim.n('AMBIENT TEMPERATURE', 'celsius')) + '</div>' + (p ? '<div class="lkn">' + ic('flight_takeoff', 34, 'margin-right:18px') + '<span class="f1"><b style="font-weight:500;font-size:24px">' + esc(p.no) + ', ' + esc(p.dep.icao) + ' to ' + esc(p.arr.icao) + '</b><br>' + esc(f ? 'Next: ' + f.t : Home.phase(Plan.now, d)) + '</span></div>' : '') + notes.slice(0, 2).map(function (n) { return '<div class="lkn">' + ic(n.i || 'info', 28, 'margin-right:18px') + '<span class="f1">' + esc(n.m) + '</span><span>' + n.t + 'Z</span></div>'; }).join('') + '<div style="position:absolute;bottom:44px;font-size:23px;font-weight:500">Tap to unlock</div>'); },
    hide: function () { if (!this.on) { return; } this.on = false; rest(false); $('sky-lkc').className = 'lkc up'; setTimeout(function () { if (!Lock.on) { $('sky-lock').style.display = 'none'; cover(false); if (!Store.get('setup', false)) { Setup.show(); } SKY.nav(); } }, 240); SKY.nav(); }
};

/* ---------- first-time setup ---------- */
var Setup = {
    s: 0,
    show: function () { this.s = 0; $('sky-setup').style.display = 'flex'; cover(true); this.draw(); },
    draw: function () {
        var u = function (k, a, b) { var c = U.s(k, a[0]); return seg([a, b].map(function (v) { return [k + ':' + v[0], v[1]]; }), k + ':' + (c === a[0].toLowerCase() ? a[0] : b[0]), 'setup'); }, id = str(safe(function () { return Settings.simbrief_id; })), osk = Store.get('osk', true), row = function (t, x) { return '<div class="sb" style="min-height:82px;font-size:23px"><span>' + t + '</span>' + x + '</div>'; };
        var P = [
            ['Welcome to SkySlate EFB', 'Three quick questions and your ' + esc(variant()) + ' tablet is ready. You can change everything later in Settings.', '', 'Start'],
            ['What is your SimBrief username?', 'SkySlate uses it to load your flight plan. You can also find it in SimBrief under Account Settings.', '<input class="fld" id="su-id" data-up="0" placeholder="SimBrief username" value="' + esc(id === 'NONE' ? '' : id) + '">', 'Next'],
            ['Which units do you use?', 'These apply to every app.', row('Weight', u('weight', ['kg', 'Kilograms'], ['lb', 'Pounds'])) + row('Runway length', u('length', ['m', 'Metres'], ['ft', 'Feet'])) + row('Pressure', u('pressure', ['hpa', 'hPa'], ['inHg', 'inHg'])), 'Next'],
            ['How do you want to type?', 'With your PC keyboard, aircraft shortcuts are off while you type.', row('Keyboard', seg([['k:1', 'On-screen'], ['k:0', 'PC keyboard']], osk ? 'k:1' : 'k:0', 'setup')), 'Next'],
            ['You are ready to fly', 'The Next card on your Home Screen always shows the next step of your flight. Just follow it. You can hide it in Settings.', '', 'Go to Home Screen']], c = P[this.s];
        $('sky-setup').innerHTML = H('<div class="sbx"><div class="sk-row" style="margin-bottom:44px">' + P.map(function (x, i) { return '<div style="height:6px;flex:1;border-radius:3px;margin-right:8px;background:' + (i <= Setup.s ? 'var(--p)' : 'var(--c3)') + '"></div>'; }).join('') + '</div>' + (this.s ? '' : '<img src="' + esc(CFG.base) + '/icons/logo.png" style="width:120px;height:120px;margin-bottom:26px;display:block">') + '<h1>' + c[0] + '</h1><p>' + c[1] + '</p>' + c[2] + '<div class="f1"></div><div class="sb" style="margin-top:30px">' + (this.s && this.s < 4 ? btn('Back', 'setup', { c: 'out', a: 'back' }) : '<span></span>') + btn(c[3], 'setup', { c: 'pri', a: 'next' }) + '</div></div>');
    },
    go: function (a) {
        if (a === 'next') { var e = $('su-id'); if (e) { var v = e.value.trim(); KB.close(); Prefs.set('simbrief_id', v || 'NONE'); } if (++this.s > 4) { Store.set('setup', true); $('sky-setup').style.display = 'none'; cover(false); SKY.home(); return; } } else if (a === 'back') { this.s--; } else if (a.indexOf('k:') === 0) { Store.set('osk', a === 'k:1'); } else { a = a.split(':'); setUnit(a[0], a[1]); } this.draw();
    }
};
