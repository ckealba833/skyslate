/* ================= SkySlate OS: home pages, folders, lock screen, panels ================= */
var CSS2 = `
#sky-home{padding:0}.wg{position:absolute;left:36px;right:36px;top:52px;display:flex;height:216px}.wg>*{margin-right:14px}.wg>*:last-child{margin-right:0}.wd{border-radius:28px;padding:20px 24px;background:var(--c2);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}.wd.hi{background:var(--pc);color:var(--opc)}.wd.hi .k{color:var(--opc)}
.nx{position:absolute;left:36px;right:36px;top:282px;height:98px;border-radius:28px;background:var(--p);color:var(--op);display:flex;align-items:center;padding:0 16px 0 24px}.nx .t{flex:1 1 0;min-width:0;padding:0 18px}.nx .t div{font-size:17px;opacity:.85}#sky .nx .btn{background:var(--op);color:var(--p);height:56px;border-radius:28px;padding:0 28px;font-size:20px}#sky .nx .sk{height:56px;padding:0 18px;font-size:18px;font-weight:500}
.pgs{position:absolute;left:0;right:0;top:0;bottom:0;overflow:hidden}.pg{position:absolute;top:44px;bottom:176px;left:36px;right:36px;display:flex;flex-wrap:wrap;align-content:flex-start;transition:transform .28s ease-out}.pg.p0{top:402px}.pg.p0 .tile{height:236px;padding-top:26px}
.tile{width:20%;height:188px;display:flex;flex-direction:column;align-items:center;color:#fff;font-size:19px;font-weight:500;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.85);padding-top:12px}
.tile .o{width:116px;height:116px;border-radius:27px;margin-bottom:10px;box-shadow:0 6px 14px rgba(0,0,0,.45);background-size:cover;background-position:center;background-repeat:no-repeat;position:relative;overflow:hidden;flex:none}.tile:active .o{opacity:.75}
.tile .o.fo{background:rgba(222,232,244,.34);display:flex;flex-wrap:wrap;align-content:flex-start;padding:13px 0 0 13px}.fo i{width:41px;height:41px;margin:0 8px 8px 0;border-radius:10px;background-size:cover;background-position:center;background-repeat:no-repeat;display:block}
.dock{position:absolute;left:50%;bottom:26px;height:124px;border-radius:38px;background:rgba(24,30,38,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);display:flex;align-items:center;padding:0 12px}.dock .tile{width:120px;height:auto;padding:0}.dock .tile .o{width:92px;height:92px;border-radius:22px;margin:0}.dock .tile span{display:none}
.dots{position:absolute;left:0;right:0;bottom:158px;height:12px;display:flex;justify-content:center}.dots i{width:10px;height:10px;border-radius:5px;background:#fff;opacity:.4;margin:0 5px}.dots i.on{opacity:1}
.edit .tile .o{animation:skyj .28s infinite alternate}@keyframes skyj{from{transform:rotate(-1.6deg)}to{transform:rotate(1.6deg)}}.tile.over .o{box-shadow:0 0 0 6px #fff}.tile.gone{opacity:.15}
#sky-ghost{position:absolute;z-index:990;pointer-events:none;width:128px;height:128px;border-radius:30px;background-size:cover;background-position:center;background-repeat:no-repeat;box-shadow:0 16px 40px rgba(0,0,0,.6)}
#sky-folder{position:absolute;left:0;top:0;width:100%;height:100%;z-index:925;background:rgba(6,10,16,.8);display:none;flex-direction:column;align-items:center;justify-content:center}.fbx{width:820px;border-radius:44px;background:#3B4756;padding:26px 22px 14px;display:flex;flex-wrap:wrap;min-height:240px}.fbx .tile{width:25%}
#sky #sky-folder .fn{width:560px;height:64px;font-size:32px;font-weight:500;text-align:center;background:transparent;color:#fff;border:0;outline:none;margin-bottom:22px;border-radius:16px}#sky .fn.ed{background:rgba(255,255,255,.16)!important}
#sky-lock{position:absolute;left:0;top:0;width:100%;height:100%;z-index:965;color:#fff;display:none;cursor:pointer;overflow:hidden;background:#0B1420}.lkw{position:absolute;left:0;top:0;width:100%;height:100%}.lkw img{position:absolute;max-width:none}.lkc{position:absolute;left:0;right:0;top:0;bottom:0;background:rgba(4,8,14,.34);display:flex;flex-direction:column;align-items:center;transition:transform .25s ease-in,opacity .25s;text-shadow:0 1px 8px rgba(0,0,0,.55)}.lkc.up{transform:translateY(-100%);opacity:0}
.lkc .tm{font-size:176px;font-weight:500;line-height:1;margin-top:128px}.lkc .dt{font-size:30px;font-weight:500;margin-bottom:10px}.lkn{width:640px;border-radius:26px;background:rgba(18,24,32,.72);padding:18px 24px;margin-top:14px;font-size:20px;display:flex;align-items:center;text-shadow:none}
#sky-setup{position:absolute;left:0;top:0;width:100%;height:100%;z-index:968;background:var(--bg);display:none;flex-direction:column;align-items:center;justify-content:center}.sbx{width:820px;min-height:520px;display:flex;flex-direction:column}
#sky #sky-setup h1{font-size:46px;font-weight:500;margin-bottom:12px}#sky-setup p{font-size:23px;color:var(--ov);margin-bottom:30px!important}#sky #sky-setup .btn{height:60px;border-radius:30px;font-size:21px;padding:0 34px}#sky #sky-setup .fld{height:66px;font-size:26px;border-radius:16px}
#sky-quick{position:absolute;left:24px;right:24px;top:48px;z-index:940;display:none}.qc{border-radius:32px;background:var(--c1);padding:24px;box-shadow:0 10px 44px rgba(0,0,0,.6);max-height:900px}#sky-shade{position:absolute;left:0;top:0;width:100%;height:100%;z-index:935;background:rgba(0,0,0,.5);display:none}
.qt{display:flex;flex-wrap:wrap;margin:0 -6px 8px}#sky .qb{width:50%;padding:6px}.qb div{height:76px;border-radius:26px;background:var(--c3);display:flex;align-items:center;padding:0 20px;font-size:18px;font-weight:500;text-align:left}.qb .ic{margin-right:12px}.qb.on div{background:var(--p);color:var(--op)}
.app.zoom{animation:skyz .26s cubic-bezier(.2,.8,.3,1)}@keyframes skyz{from{opacity:.2;transform:scale(.14);border-radius:140px}to{opacity:1;transform:scale(1);border-radius:0}}.app.bye{animation:skyb .18s ease-in forwards}@keyframes skyb{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.3)}}
.hin{animation:skyh .22s ease-out}@keyframes skyh{from{transform:scale(1.08);opacity:.4}to{transform:scale(1);opacity:1}}
#sky.eco *{animation:none!important;transition:none!important}
.stp{display:flex;align-items:center;min-height:78px;border-top:1px solid var(--line);font-size:21px;padding:8px 0}.stp:first-child{border-top:0}.stp .m{width:46px;height:46px;border-radius:23px;margin-right:20px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--c3);color:var(--ov)}.stp .m.ok{background:#1B6B3C;color:#fff}.stp .m.no{background:#BA1A1A;color:#fff}.stp .m.see{background:var(--wc);color:var(--owc)}
`;
function app(id, o) { o.id = id; SKY.apps[id] = o; SKY.order.push(id); }
/* PMDG's own apps keep PMDG's own icons, read from the installed aircraft */
var PMDG_APPS = [['efb', 'PMDG EFB', 'efb_icon.png'], ['opt', 'PMDG OPT', 'pmdg_logo_icon.png'], ['fs_actions', 'Ground Ops', 'ground_operations_icon.png'], ['weightbalance', 'Weight & Balance', 'wb_icon_outline.png'], ['manuals', 'Manuals', 'manuals_icon.png']];
PMDG_APPS.forEach(function (a) { SKY.apps['pmdg:' + a[0]] = { id: 'pmdg:' + a[0], pmdg: a[0], n: a[1], img: a[2] }; });
function art(id) { var a = SKY.apps[id]; if (!a) { return ''; } if (a.pmdg) { return "background-color:#0079C2;background-image:url('" + (window.pmdg_tablet_path || '') + '/Assets/' + a.img + "')"; } return "background-image:url('" + CFG.base + '/icons/' + id + ".jpg')"; }

var Home = {
    page: 0,
    ids: function () { return SKY.order.filter(function (i) { return !SKY.apps[i].fam || SKY.apps[i].fam === CFG.family; }); },
    fresh: function () { var all = this.ids(), dk = ['flight', 'charts', 'checklists', 'documents', 'notes', 'settings'], one = ['briefing', 'ground', 'performance', 'ready', 'airports', 'log', 'divert', 'hold', 'etops', 'logbook'], ok = function (i) { return all.indexOf(i) >= 0; }; return { dock: dk.filter(ok), pages: [one.filter(ok).concat([{ f: 'PMDG', a: PMDG_APPS.map(function (a) { return 'pmdg:' + a[0]; }) }])] }; },
    /* the saved layout, with new apps added and missing ones removed */
    get: function () {
        if (this.L) { return this.L; } var L = Store.get('home2', null) || this.fresh(), all = this.ids().concat(PMDG_APPS.map(function (a) { return 'pmdg:' + a[0]; })), seen = {}, keep = function (i) { if (typeof i === 'string') { if (all.indexOf(i) < 0 || seen[i]) { return false; } seen[i] = 1; return true; } i.a = i.a.filter(keep); return i.a.length > 0; };
        L.dock = L.dock.filter(keep); L.pages = L.pages.map(function (p) { return p.filter(keep); }); all.forEach(function (i) { if (!seen[i]) { L.pages[L.pages.length - 1].push(i); } }); this.L = L; this.flow(); return L;
    },
    cap: function (n) { return n ? 20 : 10; },
    /* too many icons on one page move on to the next */
    flow: function () { var P = this.L.pages, i; for (i = 0; i < P.length; i++) { while (P[i].length > this.cap(i)) { if (!P[i + 1]) { P.push([]); } P[i + 1].unshift(P[i].pop()); } } },
    save: function () { var s = this; this.flow(); if (!this.edit) { this.L.pages = this.L.pages.filter(function (p, i) { return i === 0 || p.length; }); } Store.set('home2', this.L); this.page = clamp(this.page, 0, s.L.pages.length - 1); },
    done: function () { this.edit = false; this.save(); this.fold(null); this.draw(); },
    reset: function () { this.L = null; this.page = 0; Store.set('home2', null); this.L = this.fresh(); this.save(); },
    tile: function (i, at) { var f = typeof i !== 'string', n = f ? i.f : SKY.apps[i].n; return '<div class="tile" data-tile="' + (f ? '' : i) + '" data-at="' + at + '">' + (f ? '<div class="o fo">' + i.a.slice(0, 4).map(function (x) { return '<i style="' + art(x) + '"></i>'; }).join('') + '</div>' : '<div class="o" style="' + art(i) + '"></div>') + '<span>' + esc(n) + '</span></div>'; },
    draw: function () {
        var L = this.get(), s = this, n; if (this.edit && L.pages[L.pages.length - 1].length) { L.pages.push([]); } this.page = clamp(this.page, 0, L.pages.length - 1); n = L.pages.length;
        $('sky-home').className = this.edit ? 'edit' : '';
        $('sky-home').innerHTML = H('<div class="pgs">' + L.pages.map(function (p, i) { return '<div class="pg p' + i + '" data-page="' + i + '" style="transform:translateX(' + (i - s.page) * 106 + '%)">' + p.map(function (t, k) { return s.tile(t, i + '.' + k); }).join('') + '</div>'; }).join('') + '<div id="sky-top" style="transition:transform .28s ease-out;transform:translateX(' + -s.page * 106 + '%)"><div class="wg" id="sky-wg"></div><div id="sky-nx"></div></div></div>' + (n > 1 ? '<div class="dots">' + L.pages.map(function (p, i) { return '<i class="' + (i === s.page ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '') + '<div class="dock" id="sky-dock">' + L.dock.map(function (t, k) { return s.tile(t, 'd.' + k); }).join('') + '</div>' + (this.edit ? '<div style="position:absolute;right:36px;bottom:166px;z-index:5">' + btn('Done', 'homedone', { c: 'pri' }) + '</div>' : ''));
        $('sky-dock').style.marginLeft = -$('sky-dock').offsetWidth / 2 + 'px'; ['sky-wg', 'sky-nx'].forEach(function (i) { $(i)._h = null; }); this.wx(); this.tick();
    },
    turn: function (n) { var L = this.get(), P = document.querySelectorAll('#sky-home [data-page]'), s = this; n = clamp(n, 0, L.pages.length - 1); this.page = n; [].forEach.call(P, function (p, i) { p.style.transform = 'translateX(' + (i - n) * 106 + '%)'; }); $('sky-top').style.transform = 'translateX(' + -n * 106 + '%)'; [].forEach.call(document.querySelectorAll('#sky-home .dots i'), function (d, i) { d.className = i === s.page ? 'on' : ''; }); },
    find: function (at) { at = at.split('.'); var L = this.get(), l = at[0] === 'd' ? L.dock : at[0] === 'f' ? this.open.a : L.pages[+at[0]]; return { l: l, k: +at[1], i: l[+at[1]] }; },
    /* folders */
    fold: function (f) { var b = $('sky-folder'), s = this; this.open = f; if (!f) { b.style.display = 'none'; cover(false); return; } b.innerHTML = H('<input class="fn" id="sky-fn" data-in="folder" data-up="0" maxlength="18" value="' + esc(f.f) + '"><div class="fbx ' + (this.edit ? 'edit' : '') + '" data-box="1">' + f.a.map(function (t, k) { return s.tile(t, 'f.' + k); }).join('') + '</div>'); b.style.display = 'flex'; },
    inp: { folder: function (v) { if (Home.open) { Home.open.f = v.trim() || 'Folder'; Home.save(); } } },
    drop: function (it, from, t, x, y) {
        var L = this.get(), dst, k, box; from.l.splice(from.l.indexOf(it), 1); var gone = function (l) { l.slice().forEach(function (q, i) { if (typeof q !== 'string' && !q.a.length) { l.splice(l.indexOf(q), 1); } else if (typeof q !== 'string' && q.a.length === 1 && q.f !== 'PMDG') { l[l.indexOf(q)] = q.a[0]; } }); };
        if (t && t.i !== it) { dst = t.l; k = dst.indexOf(t.i); box = t.box; var fx = (x - box.left) / box.width; if (typeof it === 'string' && dst !== L.dock && fx > 0.28 && fx < 0.72) { if (typeof t.i === 'string') { dst[k] = { f: 'Folder', a: [t.i, it] }; } else { t.i.a.push(it); } } else { dst.splice(k + (fx >= 0.5 ? 1 : 0), 0, it); } }
        else if (y > $('sky-dock').getBoundingClientRect().top) { L.dock.push(it); } else { L.pages[this.page].push(it); }
        if (L.dock.length > 6) { L.pages[this.page].unshift(L.dock.filter(function (q) { return q !== it; }).pop()); L.dock = L.dock.filter(function (q) { return L.pages[Home.page].indexOf(q) < 0; }); }
        gone(L.dock); L.pages.forEach(gone); this.save(); this.draw();
    },
    wx: function () { var p = Plan.p, s = this, i = p ? p.arr.icao : null; if (!i) { this.w = null; return; } if (this.wi === i && Date.now() - this.wt < 300000) { return; } this.wi = i; this.wt = Date.now(); Wx.metar(i, function (m) { s.w = Wx.parse(m); if (!SKY.cur) { s.tick(); } }); },
    tick: function () {
        if (SKY.cur || !$('sky-wg')) { return; } var p = Plan.p, n = Plan.now || Plan.progress(), h, d = Sim.d, st = function (k, v) { return '<div class="f1"><div class="k">' + esc(k) + '</div><div style="font-size:27px;font-weight:500;margin-top:2px;white-space:nowrap">' + v + '</div></div>'; };
        if (!p) { h = '<div class="wd hi" style="flex:1.7 1 0"><div><div style="font-size:30px;font-weight:500">Good ' + (d.local < 43200 && d.local > 14400 ? 'morning' : d.local < 64800 && d.local >= 43200 ? 'afternoon' : 'evening') + '</div><div class="k" style="margin-top:8px;font-size:21px">Load a SimBrief plan for the ' + esc(variant()) + ' and your flight appears here.</div></div></div>'; }
        else {
            var f = n ? clamp(n.d / p.dist, 0, 1) * 100 : 0, ph = this.phase(n, d), cells;
            if (!n || !n.fly) { cells = d.ground && Plan.log[0] ? st('Fuel used', U.wt((p.fuel.ramp || 0) - (d.fuel || 0))) + st('Distance', U.dist(p.dist)) : st('Off block', hm(p.out) + 'Z') + st('Block fuel', U.wt(p.fuel.ramp)) + st('On board', U.wt(d.fuel)) + st('Distance', U.dist(p.dist)); }
            else { cells = st('To ' + (n.next.k === 'tod' ? 'descent' : n.next.k === 'toc' ? 'cruise' : n.next.id), dur(n.nextD / Math.max(d.gs, 60) * 3600)) + (n.todD > 0 ? st('Descent in', dur(n.todT)) : st('Path', Math.abs(n.path) < 300 ? 'On path' : Math.abs(Math.round(n.path / 100) * 100) + (n.path > 0 ? ' high' : ' low'))) + st('Landing', hm(n.eta) + 'Z') + st('To go', U.dist(n.togo)); }
            h = '<div class="wd hi" style="flex:1.8 1 0"><div class="sb"><span style="font-size:21px;font-weight:500">' + esc(ph) + '</span><span class="k">' + esc(p.no) + '</span></div><div class="sk-row"><span style="font-size:42px;font-weight:500">' + esc(p.dep.icao) + '</span><div class="f1" style="position:relative;height:40px;margin:0 22px"><div style="position:absolute;left:0;top:17px;height:6px;width:100%;border-radius:3px;background:var(--opc);opacity:.25"></div><div style="position:absolute;left:0;top:17px;height:6px;border-radius:3px;background:var(--p);width:' + f.toFixed(0) + '%"></div>' + ic('flight', 40, 'position:absolute;top:0;margin-left:-20px;left:' + f.toFixed(0) + '%;transform:rotate(90deg)') + '</div><span style="font-size:42px;font-weight:500">' + esc(p.arr.icao) + '</span></div><div class="sk-row">' + cells + '</div></div>';
            var ld = n ? n.land : p.fuel.land, mg = n ? n.margin : 0;
            h += '<div class="wd" style="flex:.8 1 0"><div class="sk-row b" style="font-size:19px">' + ic('local_gas_station', 25, 'color:var(--warn);margin-right:10px') + 'Fuel at landing</div><div><div style="font-size:42px;font-weight:500">' + U.wt(ld) + '</div><div class="' + (mg < 0 ? 'bad' : 'k') + '" style="font-size:17px">' + U.wt(Math.abs(mg)) + (mg < 0 ? ' below reserves' : ' above reserves') + '</div></div></div>';
        }
        var w = this.w; h += '<div class="wd" style="flex:.8 1 0"><div class="sk-row b" style="font-size:19px">' + ic('partly_cloudy_day', 25, 'color:var(--p);margin-right:10px') + esc(p ? p.arr.icao + ' weather' : 'Outside') + '</div><div>' + (p ? (w ? '<div class="sk-row" style="align-items:baseline"><span style="font-size:42px;font-weight:500;margin-right:14px">' + U.temp(w.t) + '</span><span class="b" style="color:' + Wx.color[w.cat] + '">' + w.cat + '</span></div><div class="k" style="font-size:17px">' + esc(w.wind || 'Calm') + '</div>' : '<div class="k">Waiting for weather</div>') : '<div style="font-size:42px;font-weight:500">' + U.temp(Sim.n('AMBIENT TEMPERATURE', 'celsius')) + '</div><div class="k" style="font-size:17px">' + deg3(d.wdir || 0) + ' at ' + Math.round(d.wspd || 0) + ' kt</div>') + '</div></div>';
        set('sky-wg', h); set('sky-nx', Flow.card());
    },
    phase: function (n, d) { if (!n || !n.fly) { return Plan.log[0] ? 'Arrived' : d.eng ? (d.gs > 3 ? 'Taxi' : 'Engines running') : 'Before departure'; } if (n.todD > 0) { return d.vs > 500 && (d.alt || 0) < (Plan.p.fl || 0) - 1500 ? 'Climb' : 'Cruise'; } return n.togo < 30 ? 'Approach' : 'Descent'; }
};

/* tap opens, hold rearranges, drag one icon onto another to make a folder, swipe changes page */
function homeDrag(r) {
    var hit = function (e) { var g = $('sky-ghost'), t = near(document.elementFromPoint(e.clientX, e.clientY), 'data-at', r); if (!t) { return null; } var f = Home.find(t.getAttribute('data-at')); if (!f.i) { return null; } f.el = t; f.box = t.getBoundingClientRect(); return f; };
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
/* the bar at the bottom of an app: tap it, or push the app up and away */
function pillDrag(el) { drag(el, { move: function (dx, dy) { var a = SKY.cur && $('app-' + SKY.cur); if (a) { a.className = 'app show'; a.style.transform = 'scale(' + clamp(1 + dy / (1400 * SKY.S), .55, 1) + ')'; } }, up: function (dx, dy, s) { var a = SKY.cur && $('app-' + SKY.cur); if (a) { a.style.transform = ''; } if (!s.m || dy < -70 * SKY.S) { SKY.goHome(); } } }); }

/* ---------- opening and closing apps ---------- */
SKY.open = function (id, noPub) {
    var a = SKY.apps[id]; if (!a) { return; } KB.close(); SKY.quick(false); Home.fold(null);
    if (a.pmdg) { bus().getPublisher().pub('current_app', a.pmdg); return; }
    if (SKY.cur && SKY.cur !== id) { SKY.leave(); }
    var el = $('app-' + id), b = SKY.from, w = $('sky').getBoundingClientRect(); SKY.from = null; if (!el) { el = document.createElement('div'); el.id = 'app-' + id; el.className = 'app'; $('sky-app').appendChild(el); }
    el.style.transformOrigin = b ? (b.left + b.width / 2 - w.left) + 'px ' + (b.top + b.height / 2 - w.top) + 'px' : '50% 50%';
    SKY.cur = id; $('sky-app').style.display = 'block'; $('sky').classList.remove('pmdg'); el.className = 'app show zoom'; $('sky-bar').className = 'in'; $('sky-pill').style.display = 'block'; $('sky-pill').className = Look.day() ? 'lt' : ''; setTimeout(function () { if (SKY.cur === id) { $('sky-home').style.display = 'none'; el.className = 'app show'; el.style.transformOrigin = '50% 100%'; } }, 280);
    if (!noPub) { safe(function () { bus().getPublisher().pub('current_app', 'sky_' + id); }); }
    try { if (!a.made) { a.made = true; if (a.init) { a.init(el); } } a.draw(el); } catch (e) { log('app ' + id, e && e.stack || e); el.innerHTML = H(empty('warning', a.n + ' had a problem', 'Go back to the Home Screen and open it again. If it keeps happening, tap the top bar and restart the tablet.')); a.made = false; }
    Flow.saw(id);
};
SKY.leave = function (soft) { var a = SKY.apps[SKY.cur], el = a && $('app-' + a.id); if (el) { if (a.hide) { safe(function () { a.hide(); }); } if (soft) { el.className = 'app show bye'; setTimeout(function () { if (SKY.cur !== a.id) { el.className = 'app'; if (!SKY.cur) { $('sky-app').style.display = 'none'; } } }, 170); } else { el.className = 'app'; } } SKY.cur = null; };
SKY.home = function () { KB.close(); var soft = !!SKY.cur; SKY.leave(soft); $('sky').classList.remove('pmdg'); $('sky-home').style.display = 'block'; if (!soft) { $('sky-app').style.display = 'none'; } $('sky-bar').className = ''; $('sky-pill').style.display = 'none'; Home.edit = false; Home.draw(); if (soft) { $('sky-home').className = 'hin'; } };
SKY.goHome = function () { safe(function () { bus().getPublisher().pub('current_app', 'homescreen'); }); if (SKY.cur || $('sky-home').style.display === 'none' || $('sky').classList.contains('pmdg')) { SKY.home(); } };
SKY.redraw = function () { var a = SKY.cur && SKY.apps[SKY.cur]; if (a) { a.draw($('app-' + a.id)); } else { Home.draw(); } };

/* ---------- pull-down panel: notifications left, controls right ---------- */
SKY.quick = function (on) {
    var q = $('sky-quick'), b = Math.round((Sim.n('L:TabletSensor' + side(), 'number') || 0) * 100), c = SKY.gs.autocruise || {}; if (!on) { q.style.display = 'none'; $('sky-shade').style.display = 'none'; cover(false); return; }
    var qb = function (t, i, act, v, a) { return '<button class="qb ' + (v ? 'on' : '') + '" data-act="' + act + '"' + (a ? ' data-a="' + a + '"' : '') + '><div>' + ic(i, 26) + esc(t) + '</div></button>'; };
    q.innerHTML = H('<div class="sk-row" style="align-items:flex-start"><div class="qc f1" style="margin-right:16px"><div class="sb" style="margin-bottom:8px"><h2>Notifications</h2>' + (notes.length ? '<button class="k" data-act="qclear" style="padding:8px">Clear all</button>' : '') + '</div><div class="scroll" style="max-height:640px">' + (notes.length ? notes.map(function (n) { return '<div class="li" style="justify-content:flex-start">' + ic(n.i || 'info', 26, 'margin-right:14px;color:var(--p)') + '<span class="f1">' + esc(n.m) + '</span><span class="k" style="margin-left:12px">' + n.t + 'Z</span></div>'; }).join('') : '<div class="k" style="padding:22px 0">You are all caught up</div>') + '</div></div><div class="qc" style="width:600px"><div class="qt">' + qb(Look.day() ? 'Day theme' : 'Night theme', Look.day() ? 'light_mode' : 'dark_mode', 'qtheme', Look.day()) + qb('Lock', 'lock', 'qlock') + qb('Battery saver', 'energy_savings_leaf', 'qeco', Store.get('eco', false)) + '</div><div class="k" style="margin:6px 0 8px">Brightness</div><div class="sl" data-slide="bright"><i style="width:' + b + '%"></i>' + ic('brightness_6', 28) + '</div><div class="k" style="margin:22px 0 4px">Cruise</div><div class="qt">' + qb('Sim rate ' + Sim.d.rate + 'x', 'fast_forward', 'cruise', Sim.d.rate > 1, 'rate') + qb('Back to 1x', 'restart_alt', 'cruise', false, 'reset') + qb('Pause at descent', 'pause_circle', 'cruise', c.pause_at_top_of_decent === 1, 'pause_at_top_of_decent') + qb('Auto time skip', 'speed', 'cruise', c.auto_time_compression === 1, 'auto_time_compression') + (CFG.family === '777' ? qb('Auto step climbs', 'trending_up', 'cruise', c.auto_step_climbs === 1, 'auto_step_climbs') : '') + qb('Restart tablet', 'restart_alt', 'qrestart') + '</div></div></div>');
    q.style.display = 'block'; $('sky-shade').style.display = 'block'; cover(true);
};

/* ---------- lock screen ---------- */
var Lock = {
    on: false,
    show: function () { var l = $('sky-lock'), w = Look.current(); this.on = true; l.innerHTML = '<div class="lkw" id="sky-lkw">' + (w.u ? '<img src="' + esc(w.u) + '">' : '') + '</div><div class="lkc" id="sky-lkc"></div>'; $('sky-lkw').style.backgroundColor = w.c || '#0F2C49'; l.style.display = 'block'; fit($('sky-lkw')); cover(true); this.tick(); },
    tick: function () { if (!this.on) { return; } var d = Sim.d, p = Plan.p, M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dt = d.year && d.month ? new Date(Date.UTC(d.year, d.month - 1, d.day)) : null, f = Flow.now(); set('sky-lkc', '<div class="tm">' + hm(Math.floor(d.local / 60) * 60) + '</div><div class="dt">' + (dt ? D[dt.getUTCDay()] + ', ' + dt.getUTCDate() + ' ' + M[dt.getUTCMonth()] : '') + '</div><div class="k" style="color:#fff;font-size:22px;margin-bottom:26px">' + hm(Math.floor(d.zulu / 60) * 60) + ' UTC, ' + U.temp(Sim.n('AMBIENT TEMPERATURE', 'celsius')) + '</div>' + (p ? '<div class="lkn">' + ic('flight', 34, 'margin-right:18px;transform:rotate(90deg)') + '<span class="f1"><b style="font-weight:500;font-size:24px">' + esc(p.no) + ', ' + esc(p.dep.icao) + ' to ' + esc(p.arr.icao) + '</b><br>' + esc(f ? 'Next: ' + f.t : Home.phase(Plan.now, d)) + '</span></div>' : '') + notes.slice(0, 2).map(function (n) { return '<div class="lkn">' + ic(n.i || 'info', 28, 'margin-right:18px') + '<span class="f1">' + esc(n.m) + '</span><span>' + n.t + 'Z</span></div>'; }).join('') + '<div style="position:absolute;bottom:44px;font-size:23px;font-weight:500">Tap to unlock</div>'); },
    hide: function () { if (!this.on) { return; } this.on = false; rest(false); $('sky-lkc').className = 'lkc up'; setTimeout(function () { if (!Lock.on) { $('sky-lock').style.display = 'none'; cover(false); if (!Store.get('setup', false)) { Setup.show(); } } }, 240); }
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
            ['You are ready to fly', 'The blue card on your Home Screen always shows the next step of your flight. Just follow it.', '', 'Go to Home Screen']], c = P[this.s];
        $('sky-setup').innerHTML = H('<div class="sbx"><div class="sk-row" style="margin-bottom:44px">' + P.map(function (x, i) { return '<div style="height:6px;flex:1;border-radius:3px;margin-right:8px;background:' + (i <= Setup.s ? 'var(--p)' : 'var(--c3)') + '"></div>'; }).join('') + '</div>' + (this.s ? '' : '<img src="' + esc(CFG.base) + '/icons/logo.png" style="width:120px;height:120px;margin-bottom:26px;display:block">') + '<h1>' + c[0] + '</h1><p>' + c[1] + '</p>' + c[2] + '<div class="f1"></div><div class="sb" style="margin-top:30px">' + (this.s && this.s < 4 ? btn('Back', 'setup', { c: 'out', a: 'back' }) : '<span></span>') + btn(c[3], 'setup', { c: 'pri', a: 'next' }) + '</div></div>');
    },
    go: function (a) {
        if (a === 'next') { var e = $('su-id'); if (e) { var v = e.value.trim(); KB.close(); safe(function () { Settings.updateSetting('simbrief_id', v || 'NONE'); }); } if (++this.s > 4) { Store.set('setup', true); $('sky-setup').style.display = 'none'; cover(false); SKY.home(); return; } } else if (a === 'back') { this.s--; } else if (a.indexOf('k:') === 0) { Store.set('osk', a === 'k:1'); } else { a = a.split(':'); setUnit(a[0], a[1]); } this.draw();
    }
};
