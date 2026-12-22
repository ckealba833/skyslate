/* ---------- theme ---------- */
function hsl(h, s, l) { s /= 100; l /= 100; var a = s * Math.min(l, 1 - l), f = function (n) { var k = (n + h / 30) % 12, c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return pad(Math.round(255 * c).toString(16)); }; return '#' + f(0) + f(8) + f(4); }
var WP = [{ id: 'citylights', n: 'City lights', f: 'citylights.jpg', h: 225 }, { id: 'canyon', n: 'Canyon dusk', f: 'canyon.jpg', h: 215 }, { id: 'dolomites', n: 'Dolomites', f: 'dolomites.jpg', h: 30 }, { id: 'dunes', n: 'Dunes', f: 'dunes.jpg', h: 215 }, { id: 'lake', n: 'Still lake', f: 'lake.jpg', h: 35 }, { id: 'mesa', n: 'Desert mesas', f: 'mesa.jpg', h: 205 }, { id: 'stars', n: 'Star trails', f: 'stars.jpg', h: 225 }, { id: 'moon', n: 'Moon', f: 'moon.jpg', h: 195 }, { id: 'teal', n: 'Teal curves', f: 'teal.jpg', h: 185 }, { id: 'slate', n: 'Plain slate', c: '#26323D', h: 207 }];
var Look = {
    walls: function () { return WP.map(function (w) { return Object.assign({ u: w.f ? CFG.base + '/wallpapers/' + w.f : '' }, w); }).concat((USER.wallpapers || []).filter(function (w) { return !w.airline; }).map(function (w) { return { id: 'u:' + w.file, n: w.name, u: CFG.base + '/user/' + w.file, h: w.hue }; })); },
    airline: function () {
        var L = USER.liveries || {}, k = ['LIVERY NAME', 'LIVERY FOLDER', 'TITLE'], i, v;
        for (i = 0; i < k.length; i++) { v = str(Sim.v(k[i], 'string')).toLowerCase(); if (v && L[v]) { return L[v]; } v = v.replace(/^.*[\\/]/, ''); if (v && L[v]) { return L[v]; } }
        v = str(Sim.v('ATC AIRLINE', 'string')).toUpperCase(); return /^[A-Z]{3}$/.test(v) ? v : '';
    },
    current: function () {
        if (Store.get('wpAir', true)) { var a = this.airline(), g = function (x) { return (USER.wallpapers || []).filter(function (w) { return w.airline === x; })[0]; }, m = a && (g(a) || g(a.split('_')[0])); if (m) { return { id: 'a', n: a, u: CFG.base + '/user/' + m.file, h: m.hue, air: a }; } }
        var id = Store.get('wp', 'citylights'), all = this.walls(); return all.filter(function (w) { return w.id === id; })[0] || all[0];
    },
    day: function () { var t = Store.get('theme', 'auto'); return t === 'day' || (t === 'auto' && (Sim.d.tod === 0 || Sim.d.tod === 1)); },
    apply: function () {
        var w = this.current(), d = this.day(), h = Store.get('wpCol', true) && w.h !== undefined ? w.h : 207, r = $('sky'); if (!r) { return; }
        var v = d ? { bg: '#F8F9FF', c1: '#ECEEF4', c2: '#E1E4EA', c3: '#D3D7DE', on: '#191C20', ov: '#42474E', line: '#C2C7CF', p: hsl(h, 52, 34), op: '#FFFFFF', pc: hsl(h, 88, 88), opc: hsl(h, 70, 20), sc: hsl(h, 45, 86), osc: hsl(h, 30, 18), warn: '#7A5200', wc: '#FFDEA8', owc: '#4A3000', good: '#1B6B3C', bad: '#BA1A1A' }
            : { bg: '#101418', c1: '#1C2024', c2: '#272A2F', c3: '#363A40', on: '#E3E5EA', ov: '#C2C7CF', line: '#42474E', p: hsl(h, 92, 80), op: hsl(h, 95, 16), pc: hsl(h, 72, 26), opc: hsl(h, 95, 91), sc: hsl(h, 20, 29), osc: hsl(h, 60, 91), warn: '#FFC66B', wc: '#5C4200', owc: '#FFDEA8', good: '#8BD8A5', bad: '#FFB4AB' };
        this.v = v; Object.keys(v).forEach(function (k) { r.style.setProperty('--' + k, v[k]); });
        var im = $('sky-wall'), key = w.u || w.c; if (im.getAttribute('data-k') !== key) { im.setAttribute('data-k', key); im.style.backgroundColor = w.c || '#0F2C49'; im.innerHTML = w.u ? '<img src="' + esc(w.u) + '">' : ''; fit(im); }
        $('sky-dim').style.opacity = Store.get('wpDim', true) ? 0.3 : 0; r.className = (d ? 'day' : 'night') + (r.className.indexOf(' pmdg') >= 0 ? ' pmdg' : ''); if (Store.get('eco', false)) { r.classList.add('eco'); } else { r.classList.remove('eco'); } this.was = d; if (SKY.cur && $('sky-pill')) { $('sky-pill').className = d ? 'lt' : ''; }
    }
};
/* object-fit is not dependable in the sim's browser, so cover is done by hand */
function fit(box) { var im = box.querySelector('img'); if (!im) { return; } var go = function () { var W = box.clientWidth, Ht = box.clientHeight, a = im.naturalWidth || 4, b = im.naturalHeight || 3, k = Math.max(W / a, Ht / b); im.style.width = a * k + 'px'; im.style.height = b * k + 'px'; im.style.left = (W - a * k) / 2 + 'px'; im.style.top = (Ht - b * k) / 2 + 'px'; }; im.onload = go; if (im.complete) { go(); } }

/* ---------- styles ---------- */
var CSS = `
#sky{position:absolute;left:0;top:0;width:100%;height:100%;z-index:900;overflow:hidden;font-family:'SkySlate','Google Sans','Inter',sans-serif;font-size:19px;line-height:1.3;color:var(--on);text-align:left;letter-spacing:0}
#sky *{box-sizing:border-box;-webkit-user-select:none;user-select:none}#sky input{-webkit-user-select:text;user-select:text}#sky br{margin-top:0!important}
#sky.pmdg{height:40px}#sky.pmdg #sky-wall,#sky.pmdg #sky-dim,#sky.pmdg #sky-home,#sky.pmdg #sky-app{display:none!important}#sky.pmdg #sky-bar{background:#101418;color:#fff}#sky.pmdg.open{height:100%}
#sky button{font-family:inherit;border:0;margin:0;padding:0;background:transparent;color:inherit;cursor:pointer;line-height:1.2;outline:none}
#sky h1,#sky h2,#sky p{margin:0;padding:0;font-family:inherit;color:inherit;line-height:1.25}#sky h2{font-size:21px;font-weight:500}
#sky .ic{fill:currentColor;flex:none;display:block}#sky input{font-family:inherit}
#sky-wall,#sky-dim,#sky-home,#sky-app{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}#sky-wall img{position:absolute;max-width:none}#sky-dim{background:#080E14;opacity:.42}
#sky-bar{position:absolute;left:0;top:0;width:100%;height:40px;padding:0 28px;display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:500;z-index:20;color:#fff;cursor:pointer}
#sky-bar.in{color:var(--on)}#sky-bar span{margin-right:18px}#sky-bar .r{display:flex;align-items:center}#sky-bar .r>*{margin:0 0 0 16px}
#sky-pill{position:absolute;left:50%;bottom:0;width:360px;height:30px;margin-left:-180px;z-index:930;display:none;cursor:pointer}#sky-pill div{position:absolute;left:60px;bottom:9px;width:240px;height:6px;border-radius:3px;background:#fff;opacity:.75;box-shadow:0 0 4px rgba(0,0,0,.6)}
#sky-pill.lt div{background:#191C20;opacity:.6;box-shadow:none}
.sk-row{display:flex;align-items:center}.sb{display:flex;align-items:center;justify-content:space-between}.sk-col{display:flex;flex-direction:column}.f1{flex:1 1 0;min-width:0;min-height:0}
.k{font-size:18px;color:var(--ov)}.big{font-size:34px;font-weight:500}.b{font-weight:500}.warn{color:var(--warn)!important}.good{color:var(--good)!important}.bad{color:var(--bad)!important}.p{color:var(--p)!important}
.sk-card{background:var(--c1);border-radius:16px;padding:20px 22px;margin-bottom:14px}.sk-card.hi{background:var(--pc);color:var(--opc)}.sk-card.hi .k{color:var(--opc)}
#sky .btn{height:50px;padding:0 24px;border-radius:25px;font-size:18px;font-weight:500;display:flex;align-items:center;justify-content:center;background:var(--sc);color:var(--osc);white-space:nowrap}#sky .btn .ic{margin-right:10px}
#sky .btn.pri{background:var(--p);color:var(--op)}#sky .btn.out{background:transparent;color:var(--on);box-shadow:inset 0 0 0 1px var(--ov)}#sky .btn.on{background:var(--p);color:var(--op);box-shadow:none}#sky .btn:active{opacity:.75}
#sky .ib{width:52px;height:52px;border-radius:26px;display:flex;align-items:center;justify-content:center;flex:none}#sky .ib:active{background:var(--c3)}#sky .ib.on{background:var(--pc);color:var(--opc)}
#sky .fab{width:56px;height:56px;border-radius:16px;margin-top:12px;background:var(--c2);display:flex;align-items:center;justify-content:center}#sky .fab.on{background:var(--pc);color:var(--opc)}
.seg{display:flex;background:var(--c2);border-radius:26px;padding:4px}#sky .seg button{height:44px;padding:0 20px;border-radius:22px;font-size:18px;font-weight:500;white-space:nowrap}#sky .seg button.on{background:var(--p);color:var(--op)}
.li{display:flex;align-items:center;justify-content:space-between;min-height:60px;border-top:1px solid var(--line);font-size:20px}.li:first-child{border-top:0}
.chip{border-radius:8px;padding:6px 12px;font-size:17px;font-weight:500;background:var(--c3);color:var(--on);white-space:nowrap}.chip.w{background:var(--wc);color:var(--owc)}.chip.h{background:var(--pc);color:var(--opc)}.chip.r{background:#BA1A1A;color:#fff}.chip.g{background:#1B6B3C;color:#fff}
#sky .fld{height:52px;border:0;border-radius:12px;background:var(--c2);color:var(--on);font-size:20px;padding:0 18px;outline:none;width:100%}#sky .fld:focus{box-shadow:inset 0 0 0 2px var(--p)}
.sw{width:58px;height:34px;border-radius:17px;background:var(--line);position:relative;flex:none}.sw i{position:absolute;left:4px;top:4px;width:26px;height:26px;border-radius:13px;background:var(--ov)}.sw.on{background:var(--p)}.sw.on i{left:28px;background:var(--op)}
.scroll{overflow-x:hidden;overflow-y:auto}.scroll::-webkit-scrollbar{width:6px}.scroll::-webkit-scrollbar-thumb{background:var(--line);border-radius:3px}.scroll::-webkit-scrollbar-track{background:transparent}
.app{position:absolute;left:0;top:0;width:100%;height:100%;background:var(--bg);padding:40px 0 30px;display:none;flex-direction:column}.app.show{display:flex}
@keyframes skyo{from{opacity:0;transform:scale(.93)}to{opacity:1;transform:scale(1)}}
.hdr{height:76px;flex:none;padding:0 28px;display:flex;align-items:center;justify-content:space-between}.hdr h1{font-size:30px;font-weight:500}.hdr .k{font-size:20px;margin-left:18px}.hdr .a{display:flex;align-items:center}.hdr .a>*{margin-left:12px!important}
.sk-body{flex:1 1 0;min-height:0;padding:4px 28px 8px}
.map{position:relative;overflow:hidden;background:#17242F;cursor:pointer}.map>div{position:absolute;left:0;top:0;width:100%;height:100%}.map img{position:absolute;max-width:none}.map>div>svg{position:absolute;left:0;top:0;overflow:visible}
.sl{height:52px;border-radius:26px;background:var(--c3);position:relative;overflow:hidden;cursor:pointer}.sl i{position:absolute;left:0;top:0;height:100%;background:var(--p)}.sl .ic{position:absolute;left:18px;top:12px;color:var(--op)}
#sky-toast{position:absolute;left:0;right:0;top:52px;z-index:960;display:flex;flex-direction:column;align-items:center;pointer-events:none}.toast{background:var(--c3);color:var(--on);border-radius:28px;padding:14px 26px;font-size:19px;font-weight:500;display:flex;align-items:center;margin-bottom:10px;box-shadow:0 4px 20px rgba(0,0,0,.5);animation:skyo .2s}.toast .ic{margin-right:12px;color:var(--p)}
#sky-dlg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:970;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center}#sky-dlg>div{width:640px;max-height:80%;background:var(--c2);border-radius:28px;padding:30px;display:flex;flex-direction:column}#sky-dlg h2{font-size:26px;margin-bottom:14px}#sky #sky-dlg .fld{background:var(--c1)}
#sky .opt{width:100%;min-height:58px;padding:0 18px!important;border-radius:14px;display:flex;align-items:center;justify-content:space-between;text-align:left;font-size:20px;flex:none}#sky .opt.on{background:var(--pc);color:var(--opc)}
#sky-kb{position:absolute;left:0;right:0;bottom:0;z-index:980;background:var(--c2);padding:14px 120px 34px;display:none;box-shadow:0 -6px 30px rgba(0,0,0,.5)}.kr{display:flex;justify-content:center}#sky .key{flex:1 1 0;max-width:104px;height:62px;margin:5px;border-radius:12px;background:var(--c1);font-size:24px;font-weight:500;display:flex;align-items:center;justify-content:center}#sky .key:active{background:var(--p);color:var(--op)}#sky .key.w{flex:2 1 0;max-width:230px}
.tb{width:100%}.tr{display:flex;align-items:center;min-height:62px;border-top:1px solid var(--line);font-size:21px;padding:0 22px}.tr.h{min-height:52px;border-top:0;font-size:18px;color:var(--ov);background:var(--c2)}.tr.on{background:var(--pc);color:var(--opc)}.tr>*{text-align:right}.tr>.l{text-align:left}
.empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px}.empty .ic{color:var(--ov);margin-bottom:18px}.empty h2{font-size:26px!important;margin-bottom:10px!important}.empty p{color:var(--ov);max-width:640px;margin-bottom:26px!important}
#StatusBar{height:40px!important;visibility:hidden}#autocruise_popup{visibility:visible;z-index:995}#AppContent{height:auto!important;position:absolute;top:40px;bottom:0;left:0;right:0}
#EFB,#OPT,#GroundOps,#WeightBalance,#Manuals{background-color:#101418}
` + '';

/* ---------- small ui parts ---------- */
function btn(t, act, o) { o = o || {}; return '<button class="btn ' + (o.c || '') + '" data-act="' + act + '"' + (o.a !== undefined ? ' data-a="' + esc(o.a) + '"' : '') + (o.s ? ' style="' + o.s + '"' : '') + '>' + (o.i ? ic(o.i, 24) : '') + esc(t) + '</button>'; }
function seg(items, cur, act) { return '<div class="seg">' + items.map(function (i) { return '<button data-act="' + act + '" data-a="' + i[0] + '" class="' + (i[0] === cur ? 'on' : '') + '">' + esc(i[1]) + '</button>'; }).join('') + '</div>'; }
function sw(v) { return '<span class="sw ' + (v ? 'on' : '') + '"><i></i></span>'; }
function tog(t, s, key, d) { return '<button class="li" style="width:100%;text-align:left;min-height:72px" data-act="toggle" data-a="' + key + '|' + (d ? 1 : 0) + '"><span><span class="b">' + esc(t) + '</span>' + (s ? '<br><span class="k">' + esc(s) + '</span>' : '') + '</span>' + sw(Store.get(key, d)) + '</button>'; }
function kv(k, v, c) { return '<div class="sb" style="font-size:20px;margin-top:10px"><span class="k">' + esc(k) + '</span><span class="b ' + (c || '') + '">' + v + '</span></div>'; }
function empty(i, t, p, b) { return '<div class="empty">' + ic(i, 64) + '<h2>' + esc(t) + '</h2><p>' + esc(p) + '</p>' + (b || '') + '</div>'; }
function noPlan() { return empty('flight_takeoff', Plan.busy ? 'Loading your flight' : 'No flight loaded', Plan.busy ? 'Getting your plan from SimBrief.' : 'Load your SimBrief plan to fill this app.', Plan.busy ? '' : btn('Load from SimBrief', 'loadplan', { c: 'pri', i: 'sync' })); }
function set(id, h) { var e = $(id); if (e && e._h !== h) { e._h = h; e.innerHTML = H(h); } }
function toast(m, i) { var t = $('sky-toast'); if (!t) { return; } var d = document.createElement('div'); d.className = 'toast'; d.innerHTML = H(ic(i || 'info', 26)) + '<span>' + esc(m) + '</span>'; while (t.children.length > 1) { t.removeChild(t.firstChild); } t.appendChild(d); setTimeout(function () { if (d.parentNode) { d.parentNode.removeChild(d); } }, 4000); }
var notes = [];
function notify(m, i) { notes.unshift({ m: m, i: i, t: hm(Sim.d.zulu) }); notes.length = Math.min(notes.length, 20); if (Store.get('alerts', true)) { toast(m, i); } emit('notes'); }
function dialog(t, m) { showDlg('<h2>' + esc(t) + '</h2><p class="k" style="font-size:20px;margin-bottom:24px">' + m + '</p><div class="sk-row" style="justify-content:flex-end">' + btn('OK', 'dlgclose', { c: 'pri' }) + '</div>'); }
function showDlg(h) { var d = $('sky-dlg'); d.innerHTML = H('<div>' + h + '</div>'); d.style.display = 'flex'; cover(true); }
function hideDlg() { $('sky-dlg').style.display = 'none'; SKY.pick = null; cover(false); }
function pick(t, items, cur, cb) { SKY.pick = cb; showDlg('<h2>' + esc(t) + '</h2><div class="scroll f1" style="min-height:' + Math.min(items.length, 8) * 58 + 'px">' + items.map(function (i) { return '<button class="opt ' + ('' + i[0] === '' + cur ? 'on' : '') + '" data-act="picked" data-a="' + esc(i[0]) + '">' + esc(i[1]) + ('' + i[0] === '' + cur ? ic('check', 26) : '') + '</button>'; }).join('') + '</div><div class="sk-row" style="justify-content:flex-end;margin-top:18px">' + btn('Cancel', 'dlgclose', { c: 'out' }) + '</div>'); }
/* while a PMDG app is on screen our layer is only as tall as the status bar */
function cover(on) { var s = $('sky'), up = ['sky-dlg', 'sky-quick', 'sky-lock', 'sky-setup', 'sky-folder'].some(function (i) { var d = $(i).style.display; return d && d !== 'none'; }); if (on || up) { s.classList.add('open'); } else { s.classList.remove('open'); } }

/* ---------- typing: on-screen or real keyboard ---------- */
var KB = {
    el: null, up: true,
    open: function (el) {
        this.close(); this.el = el; safe(function () { Focuser.lastInputFocused = el; });
        if (Store.get('osk', true)) { this.num = el.getAttribute('data-num') === '1'; this.up = el.getAttribute('data-up') !== '0'; this.draw(); $('sky-kb').style.display = 'block'; el.style.boxShadow = 'inset 0 0 0 2px var(--p)'; }
        else { el.focus(); safe(function () { Focuser.focusView(el.id, el.value); }); }
    },
    draw: function () {
        var up = this.up, rows = this.num ? ['123', '456', '789', '.0-/'] : ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm-./'], k = function (c) { return '<button class="key" data-act="key" data-a="' + c + '">' + (up ? c.toUpperCase() : c) + '</button>'; };
        $('sky-kb').innerHTML = H(rows.map(function (r) { return '<div class="kr">' + r.split('').map(k).join('') + '</div>'; }).join('') + '<div class="kr">' + (this.num ? '' : '<button class="key w" data-act="key" data-a="SHIFT">' + (up ? 'abc' : 'ABC') + '</button><button class="key w" style="flex:5 1 0;max-width:520px" data-act="key" data-a=" ">Space</button>') + '<button class="key w" data-act="key" data-a="BACK">' + ic('backspace', 28) + '</button><button class="key w" style="background:var(--p);color:var(--op)" data-act="key" data-a="DONE">Done</button></div>');
    },
    key: function (c) {
        var e = this.el; if (!e) { return; } if (c === 'DONE') { this.close(true); return; } if (c === 'SHIFT') { this.up = !this.up; this.draw(); return; }
        e.value = c === 'BACK' ? e.value.slice(0, -1) : e.value + (this.up ? c.toUpperCase() : c); fire(e, 'input');
    },
    close: function (ok) { var e = this.el; if (!e) { return; } this.el = null; $('sky-kb').style.display = 'none'; e.style.boxShadow = ''; safe(function () { Focuser.lastInputFocused = e; Focuser.unfocusView(e.id); }); if (ok) { fire(e, 'change'); } else { safe(function () { e.blur(); }); } }
};
function fire(e, n) { var v; try { v = new Event(n, { bubbles: true }); } catch (x) { v = document.createEvent('Event'); v.initEvent(n, true, true); } e.dispatchEvent(v); }

/* ---------- actions ---------- */
var ACT = {
    loadplan: function () { Plan.fetch(); SKY.redraw(); }, toggle: function (a) { a = a.split('|'); Store.set(a[0], !Store.get(a[0], a[1] === '1')); Look.apply(); SKY.redraw(); }, dlgclose: hideDlg, picked: function (a) { var c = SKY.pick; hideDlg(); if (c) { c(a); } }, key: function (a) { KB.key(a); },
    homedone: function () { Home.done(); }, qclear: function () { notes = []; SKY.quick(true); }, qlock: function () { SKY.quick(false); Lock.show(); },
    qtheme: function () { Store.set('theme', Look.day() ? 'night' : 'day'); Look.apply(); SKY.quick(true); if (SKY.cur) { SKY.redraw(); } }, qrestart: function () { location.reload(); }, qeco: function () { Store.set('eco', !Store.get('eco', false)); Look.apply(); SKY.quick(true); },
    cruise: function (k) { var c = SKY.gs.autocruise || {}, d = {}; if (k === 'rate') { d.increment_sr = 'yes'; } else if (k === 'reset') { d.reset = 'yes'; } else { d[k] = c[k] === 1 ? 0 : 1; c[k] = d[k]; } plane({ data: d, message_tag: 'auto_cruise' }); SKY.query(); SKY.quick(true); },
    next: function (a) { Flow.go(a); }, skip: function (a) { Flow.skip(a); }, unlock: function () { Lock.hide(); }, setup: function (a) { Setup.go(a); }, unit: function (a) { a = a.split(':'); setUnit(a[0], a[1]); SKY.redraw(); }, turn: function () { Flow.turn(); }
};
/* one drag helper for maps, charts, sliders and home gestures */
function drag(el, h) { el.addEventListener('mousedown', function (e) { if (e.button) { return; } var s = { x: e.clientX, y: e.clientY, t: Date.now(), m: false }; if (h.down && h.down(s, e) === false) { return; } var mv = function (q) { var dx = q.clientX - s.x, dy = q.clientY - s.y; if (!s.m && Math.abs(dx) + Math.abs(dy) < 7 * SKY.S) { return; } s.m = true; if (h.move) { h.move(dx, dy, s, q); } }, up = function (q) { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); if (h.up) { h.up(q.clientX - s.x, q.clientY - s.y, s, q); } if (s.m) { SKY.dragged = Date.now(); } }; document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true); }); }
function near(e, attr, stop) { while (e && e !== stop && e.getAttribute) { if (e.getAttribute(attr) !== null) { return e; } e = e.parentNode; } return null; }
function shell() {
    var st = document.createElement('style'); st.id = 'sky-css'; st.textContent = [400, 500, 700].map(function (w) { return "@font-face{font-family:'SkySlate';font-weight:" + w + ";font-style:normal;src:url('" + CFG.base + '/fonts/GoogleSans-' + w + ".ttf') format('truetype')}"; }).join('') + H(CSS + CSS2); var old = $('sky-css'); if (old) { old.parentNode.removeChild(old); } document.head.appendChild(st);
    if ($('sky')) { return; }
    var r = document.createElement('div'); r.id = 'sky'; r.innerHTML = '<div id="sky-wall"></div><div id="sky-dim"></div><div id="sky-home"></div><div id="sky-app"></div><div id="sky-bar" data-act="bar"></div><div id="sky-shade" data-act="shade"></div><div id="sky-quick"></div><div id="sky-toast"></div><div id="sky-dlg"></div><div id="sky-folder"></div><div id="sky-lock"></div><div id="sky-setup"></div><div id="sky-kb"></div>'; $('FullScreen').appendChild(r);
    var pl = document.createElement('div'); pl.id = 'sky-pill'; pl.innerHTML = '<div></div>'; $('FullScreen').appendChild(pl); pillDrag(pl);
    ACT.bar = function () { SKY.quick($('sky-quick').style.display !== 'block'); }; ACT.shade = function () { SKY.quick(false); };
    r.addEventListener('click', function (e) {
        if (Date.now() - (SKY.dragged || 0) < 60) { return; }
        if (e.target.tagName === 'INPUT') { KB.open(e.target); return; }
        var b = near(e.target, 'data-act', r); if (KB.el && (!b || b.getAttribute('data-act') !== 'key') && !near(e.target, 'data-kb', r) && e.target.id !== 'sky-kb' && !$('sky-kb').contains(e.target)) { KB.close(true); }
        if (!b) { return; } var n = b.getAttribute('data-act'), a = b.getAttribute('data-a'), cur = SKY.cur && SKY.apps[SKY.cur], f = cur && cur.act && cur.act[n] || ACT[n];
        if (f) { try { f.call(cur, a, b, e); } catch (x) { log('action ' + n, x && x.stack || x); toast('That did not work. Please try again.', 'warning'); } }
    });
    var inp = function (e) { var a = SKY.cur ? SKY.apps[SKY.cur] : Home, n = e.target.getAttribute && e.target.getAttribute('data-in'); if (n && a && a.inp && a.inp[n]) { a.inp[n].call(a, e.target.value, e.type, e.target); } };
    r.addEventListener('input', inp); r.addEventListener('change', inp); r.addEventListener('keydown', function (e) { if (e.keyCode === 13 && e.target.tagName === 'INPUT') { KB.close(true); } });
    r.addEventListener('mousedown', function (e) {
        var s = near(e.target, 'data-slide', r), sc; if (s) { var go = function (q) { var b = s.getBoundingClientRect(), v = clamp((q.clientX - b.left) / b.width, 0.05, 1); s.firstChild.style.width = v * 100 + '%'; safe(function () { ScreenManager.setBrightness(side(), v); }); SKY.br = v; }, up = function () { document.removeEventListener('mousemove', go, true); document.removeEventListener('mouseup', up, true); safe(function () { Settings.updateSetting('brightness_' + side().toLowerCase(), '' + Math.round(SKY.br * 100)); }); }; go(e); document.addEventListener('mousemove', go, true); document.addEventListener('mouseup', up, true); return; }
        /* finger-style scrolling with a little glide */
        for (sc = e.target; sc && sc !== r; sc = sc.parentNode) { if (sc.classList && (sc.classList.contains('scroll') || sc.classList.contains('map') || sc.classList.contains('nodrag'))) { break; } } if (!sc || sc === r || !sc.classList.contains('scroll') || e.target.tagName === 'INPUT') { return; }
        var y = e.clientY, top = sc.scrollTop, ly = y, lt = Date.now(), v2 = 0, moved = false, mv = function (q) { if (!moved && Math.abs(q.clientY - y) < 7 * SKY.S) { return; } moved = true; sc.scrollTop = top - (q.clientY - y); var n = Date.now(); if (n > lt) { v2 = 0.7 * v2 + 0.3 * (ly - q.clientY) / (n - lt); ly = q.clientY; lt = n; } }, end = function () { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', end, true); if (!moved) { return; } SKY.dragged = Date.now(); var g = function () { if (Math.abs(v2) < 0.05) { return; } sc.scrollTop += v2 * 16; v2 *= 0.93; requestAnimationFrame(g); }; if (Date.now() - lt < 80) { g(); } };
        document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', end, true);
    });
    homeDrag(r);
}
