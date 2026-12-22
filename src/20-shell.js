/* ---------- theme ---------- */
function hsl(h, s, l) { s /= 100; l /= 100; var a = s * Math.min(l, 1 - l), f = function (n) { var k = (n + h / 30) % 12, c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return pad(Math.round(255 * c).toString(16)); }; return '#' + f(0) + f(8) + f(4); }
var WP = [
    { id: 'terrain', n: 'Terrain map', f: 'terrain.jpg', h: 207 }, { id: 'night', n: 'Night map', f: 'night.jpg', h: 212 }, { id: 'coast', n: 'Luzon coast', f: 'coast.jpg', h: 128 },
    { id: 'delta', n: 'Pearl River', f: 'delta.jpg', h: 186 }, { id: 'dusk', n: 'Dusk', f: 'dusk.jpg', h: 350 }, { id: 'slate', n: 'Plain slate', c: '#26323D', h: 207 }];
var Look = {
    walls: function () { return WP.map(function (w) { return Object.assign({ u: w.f ? CFG.base + '/wallpapers/' + w.f : '' }, w); }).concat((USER.wallpapers || []).filter(function (w) { return !w.airline; }).map(function (w) { return { id: 'u:' + w.file, n: w.name, u: CFG.base + '/user/' + w.file, h: w.hue }; })); },
    airline: function () {
        var L = USER.liveries || {}, k = ['LIVERY NAME', 'LIVERY FOLDER', 'TITLE'], i, v;
        for (i = 0; i < k.length; i++) { v = str(Sim.v(k[i], 'string')).toLowerCase(); if (v && L[v]) { return L[v]; } v = v.replace(/^.*[\\/]/, ''); if (v && L[v]) { return L[v]; } }
        v = str(Sim.v('ATC AIRLINE', 'string')).toUpperCase(); return /^[A-Z]{3}$/.test(v) ? v : '';
    },
    current: function () {
        if (Store.get('wpAir', true)) { var a = this.airline(), g = function (x) { return (USER.wallpapers || []).filter(function (w) { return w.airline === x; })[0]; }, m = a && (g(a) || g(a.split('_')[0])); if (m) { return { id: 'a', n: a, u: CFG.base + '/user/' + m.file, h: m.hue, air: a }; } }
        var id = Store.get('wp', 'terrain'), all = this.walls(); return all.filter(function (w) { return w.id === id; })[0] || all[0];
    },
    day: function () { var t = Store.get('theme', 'auto'); return t === 'day' || (t === 'auto' && (Sim.d.tod === 0 || Sim.d.tod === 1)); },
    apply: function () {
        var w = this.current(), d = this.day(), h = Store.get('wpCol', true) && w.h !== undefined ? w.h : 207, r = $('sky'); if (!r) { return; }
        var v = d ? { bg: '#F8F9FF', c1: '#ECEEF4', c2: '#E1E4EA', c3: '#D3D7DE', on: '#191C20', ov: '#42474E', line: '#C2C7CF', p: hsl(h, 52, 34), op: '#FFFFFF', pc: hsl(h, 88, 88), opc: hsl(h, 70, 20), sc: hsl(h, 45, 86), osc: hsl(h, 30, 18), warn: '#7A5200', wc: '#FFDEA8', owc: '#4A3000', good: '#1B6B3C', bad: '#BA1A1A' }
            : { bg: '#101418', c1: '#1C2024', c2: '#272A2F', c3: '#363A40', on: '#E3E5EA', ov: '#C2C7CF', line: '#42474E', p: hsl(h, 92, 80), op: hsl(h, 95, 16), pc: hsl(h, 72, 26), opc: hsl(h, 95, 91), sc: hsl(h, 20, 29), osc: hsl(h, 60, 91), warn: '#FFC66B', wc: '#5C4200', owc: '#FFDEA8', good: '#8BD8A5', bad: '#FFB4AB' };
        this.v = v; Object.keys(v).forEach(function (k) { r.style.setProperty('--' + k, v[k]); });
        var im = $('sky-wall'), key = w.u || w.c; if (im.getAttribute('data-k') !== key) { im.setAttribute('data-k', key); im.style.backgroundColor = w.c || '#0F2C49'; im.innerHTML = w.u ? '<img src="' + esc(w.u) + '">' : ''; fit(im); }
        $('sky-dim').style.opacity = Store.get('wpDim', true) ? 0.42 : 0; r.className = (d ? 'day' : 'night') + (r.className.indexOf(' pmdg') >= 0 ? ' pmdg' : ''); this.was = d; if (SKY.cur && $('sky-pill')) { $('sky-pill').className = d ? 'lt' : ''; }
    }
};
/* object-fit is not dependable in the sim's browser, so cover is done by hand */
function fit(box) { var im = box.querySelector('img'); if (!im) { return; } var go = function () { var W = box.clientWidth, Ht = box.clientHeight, a = im.naturalWidth || 4, b = im.naturalHeight || 3, k = Math.max(W / a, Ht / b); im.style.width = a * k + 'px'; im.style.height = b * k + 'px'; im.style.left = (W - a * k) / 2 + 'px'; im.style.top = (Ht - b * k) / 2 + 'px'; }; im.onload = go; if (im.complete) { go(); } }

/* ---------- styles ---------- */
var CSS = `
#sky{position:absolute;left:0;top:0;width:100%;height:100%;z-index:900;overflow:hidden;font-family:'SkySlate','Inter',sans-serif;font-size:19px;line-height:1.3;color:var(--on);text-align:left;letter-spacing:0}
#sky *{box-sizing:border-box}#sky br{margin-top:0!important}
#sky.pmdg{height:40px}#sky.pmdg #sky-wall,#sky.pmdg #sky-dim,#sky.pmdg #sky-home,#sky.pmdg #sky-app{display:none!important}#sky.pmdg #sky-bar{background:#101418;color:#fff}#sky.pmdg.open{height:100%}
#sky button{font-family:inherit;border:0;margin:0;padding:0;background:transparent;color:inherit;cursor:pointer;line-height:1.2;outline:none}
#sky h1,#sky h2,#sky p{margin:0;padding:0;font-family:inherit;color:inherit;line-height:1.25}#sky h2{font-size:21px;font-weight:500}
#sky .ic{fill:currentColor;flex:none;display:block}#sky input{font-family:inherit}
#sky-wall,#sky-dim,#sky-home,#sky-app{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}#sky-wall img{position:absolute;max-width:none}#sky-dim{background:#080E14;opacity:.42}
#sky-bar{position:absolute;left:0;top:0;width:100%;height:40px;padding:0 28px;display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:500;z-index:20;color:#fff;cursor:pointer}
#sky-bar.in{color:var(--on)}#sky-bar span{margin-right:18px}#sky-bar .r{display:flex;align-items:center}#sky-bar .r>*{margin:0 0 0 16px}
#sky-pill{position:absolute;left:50%;bottom:0;width:360px;height:30px;margin-left:-180px;z-index:930;display:none;cursor:pointer}#sky-pill div{position:absolute;left:60px;bottom:9px;width:240px;height:6px;border-radius:3px;background:#fff;opacity:.75;box-shadow:0 0 4px rgba(0,0,0,.6)}
#sky-pill.lt div{background:#191C20;opacity:.6;box-shadow:none}
.row{display:flex;align-items:center}.sb{display:flex;align-items:center;justify-content:space-between}.col{display:flex;flex-direction:column}.f1{flex:1 1 0;min-width:0;min-height:0}
.k{font-size:18px;color:var(--ov)}.big{font-size:34px;font-weight:500}.b{font-weight:500}.warn{color:var(--warn)!important}.good{color:var(--good)!important}.bad{color:var(--bad)!important}.p{color:var(--p)!important}
.card{background:var(--c1);border-radius:16px;padding:20px 22px;margin-bottom:14px}.card.hi{background:var(--pc);color:var(--opc)}.card.hi .k{color:var(--opc)}
#sky .btn{height:50px;padding:0 24px;border-radius:25px;font-size:18px;font-weight:500;display:flex;align-items:center;justify-content:center;background:var(--sc);color:var(--osc);white-space:nowrap}#sky .btn .ic{margin-right:10px}
#sky .btn.pri{background:var(--p);color:var(--op)}#sky .btn.out{background:transparent;color:var(--on);box-shadow:inset 0 0 0 1px var(--ov)}#sky .btn.on{background:var(--p);color:var(--op);box-shadow:none}#sky .btn:active,.tile:active{opacity:.75}
#sky .ib{width:52px;height:52px;border-radius:26px;display:flex;align-items:center;justify-content:center;flex:none}#sky .ib:active{background:var(--c3)}#sky .ib.on{background:var(--pc);color:var(--opc)}
#sky .fab{width:56px;height:56px;border-radius:16px;margin-top:12px;background:var(--c2);display:flex;align-items:center;justify-content:center}#sky .fab.on{background:var(--pc);color:var(--opc)}
.seg{display:flex;background:var(--c2);border-radius:26px;padding:4px}#sky .seg button{height:44px;padding:0 20px;border-radius:22px;font-size:18px;font-weight:500;white-space:nowrap}#sky .seg button.on{background:var(--p);color:var(--op)}
.li{display:flex;align-items:center;justify-content:space-between;min-height:60px;border-top:1px solid var(--line);font-size:20px}.li:first-child{border-top:0}
.chip{border-radius:8px;padding:6px 12px;font-size:17px;font-weight:500;background:var(--c3);color:var(--on);white-space:nowrap}.chip.w{background:var(--wc);color:var(--owc)}.chip.h{background:var(--pc);color:var(--opc)}.chip.r{background:#BA1A1A;color:#fff}.chip.g{background:#1B6B3C;color:#fff}
#sky .fld{height:52px;border:0;border-radius:12px;background:var(--c2);color:var(--on);font-size:20px;padding:0 18px;outline:none;width:100%}#sky .fld:focus{box-shadow:inset 0 0 0 2px var(--p)}
.sw{width:58px;height:34px;border-radius:17px;background:var(--line);position:relative;flex:none}.sw i{position:absolute;left:4px;top:4px;width:26px;height:26px;border-radius:13px;background:var(--ov)}.sw.on{background:var(--p)}.sw.on i{left:28px;background:var(--op)}
.scroll{overflow-x:hidden;overflow-y:auto}.scroll::-webkit-scrollbar{width:6px}.scroll::-webkit-scrollbar-thumb{background:var(--line);border-radius:3px}.scroll::-webkit-scrollbar-track{background:transparent}
.app{position:absolute;left:0;top:0;width:100%;height:100%;background:var(--bg);padding:40px 0 30px;display:none;flex-direction:column}.app.show{display:flex}
.app.open{animation:skyo .2s ease-out}@keyframes skyo{from{opacity:0;transform:scale(.93)}to{opacity:1;transform:scale(1)}}
.hdr{height:76px;flex:none;padding:0 28px;display:flex;align-items:center;justify-content:space-between}.hdr h1{font-size:30px;font-weight:500}.hdr .k{font-size:20px;margin-left:18px}.hdr .a{display:flex;align-items:center}.hdr .a>*{margin-left:12px!important}
.body{flex:1 1 0;min-height:0;padding:4px 28px 8px}
#sky-home{padding:64px 48px 0}.wg{display:flex}.wg>*{margin-right:16px}.wg>*:last-child{margin-right:0}.wd{border-radius:28px;padding:26px 28px;background:var(--c2);min-height:226px;display:flex;flex-direction:column;justify-content:space-between}.wd.hi{background:var(--pc);color:var(--opc)}.wd.hi .k{color:var(--opc)}
.grid{position:absolute;left:60px;right:60px;top:330px;bottom:140px;display:flex;flex-wrap:wrap;align-content:center}.tile{width:20%;height:186px;display:flex;flex-direction:column;align-items:center;color:#fff;font-size:19px;font-weight:500;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.7)}
.tile .o{width:104px;height:104px;border-radius:52px;display:flex;align-items:center;justify-content:center;margin-bottom:12px}.dock{position:absolute;left:0;right:0;bottom:0;height:112px;background:rgba(28,32,36,.88);display:flex;align-items:center;justify-content:center}.dock .tile{width:auto;height:auto;margin:0 15px;font-size:0}.dock .o{width:76px;height:76px;border-radius:38px;margin:0}
.edit .tile .o{animation:skyj .3s infinite alternate}@keyframes skyj{from{transform:rotate(-2.5deg)}to{transform:rotate(2.5deg)}}.tile.pick .o{box-shadow:0 0 0 5px #fff}
.map{position:relative;overflow:hidden;background:#17242F;cursor:pointer}.map>div{position:absolute;left:0;top:0;width:100%;height:100%}.map img{position:absolute;max-width:none}.map>div>svg{position:absolute;left:0;top:0;overflow:visible}
#sky-quick{position:absolute;right:20px;top:50px;width:560px;max-height:85%;z-index:940;background:var(--c1);border-radius:28px;padding:24px;display:none;box-shadow:0 8px 40px rgba(0,0,0,.6)}#sky-shade{position:absolute;left:0;top:0;width:100%;height:100%;z-index:935;background:rgba(0,0,0,.35);display:none}
.qt{display:flex;flex-wrap:wrap;margin:0 -6px 8px}#sky .qb{width:50%;padding:6px}.qb div{height:68px;border-radius:24px;background:var(--c3);display:flex;align-items:center;padding:0 18px;font-size:18px;font-weight:500}.qb .ic{margin-right:12px}.qb.on div{background:var(--p);color:var(--op)}
.sl{height:52px;border-radius:26px;background:var(--c3);position:relative;overflow:hidden;cursor:pointer}.sl i{position:absolute;left:0;top:0;height:100%;background:var(--p)}.sl .ic{position:absolute;left:18px;top:12px;color:var(--op)}
#sky-toast{position:absolute;left:0;right:0;top:52px;z-index:960;display:flex;flex-direction:column;align-items:center;pointer-events:none}.toast{background:var(--c3);color:var(--on);border-radius:28px;padding:14px 26px;font-size:19px;font-weight:500;display:flex;align-items:center;margin-bottom:10px;box-shadow:0 4px 20px rgba(0,0,0,.5);animation:skyo .2s}.toast .ic{margin-right:12px;color:var(--p)}
#sky-dlg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:970;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center}#sky-dlg>div{width:640px;max-height:80%;background:var(--c2);border-radius:28px;padding:30px;display:flex;flex-direction:column}#sky-dlg h2{font-size:26px;margin-bottom:14px}
#sky .opt{width:100%;min-height:58px;padding:0 18px!important;border-radius:14px;display:flex;align-items:center;justify-content:space-between;text-align:left;font-size:20px;flex:none}#sky .opt.on{background:var(--pc);color:var(--opc)}
#sky-kb{position:absolute;left:0;right:0;bottom:0;z-index:980;background:var(--c2);padding:14px 120px 34px;display:none;box-shadow:0 -6px 30px rgba(0,0,0,.5)}.kr{display:flex;justify-content:center}#sky .key{flex:1 1 0;max-width:104px;height:62px;margin:5px;border-radius:12px;background:var(--c1);font-size:24px;font-weight:500;display:flex;align-items:center;justify-content:center}#sky .key:active{background:var(--p);color:var(--op)}#sky .key.w{flex:2 1 0;max-width:230px}
.tb{width:100%}.tr{display:flex;align-items:center;min-height:62px;border-top:1px solid var(--line);font-size:21px;padding:0 22px}.tr.h{min-height:52px;border-top:0;font-size:18px;color:var(--ov);background:var(--c2)}.tr.on{background:var(--pc);color:var(--opc)}.tr>*{text-align:right}.tr>.l{text-align:left}
.empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px}.empty .ic{color:var(--ov);margin-bottom:18px}.empty h2{font-size:26px!important;margin-bottom:10px!important}.empty p{color:var(--ov);max-width:640px;margin-bottom:26px!important}
#StatusBar{height:40px!important;visibility:hidden}#autocruise_popup{visibility:visible;z-index:995}#AppContent{height:auto!important;position:absolute;top:40px;bottom:0;left:0;right:0}
#EFB,#OPT,#GroundOps,#WeightBalance,#Manuals{background-color:#101418}
`;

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
function dialog(t, m) { showDlg('<h2>' + esc(t) + '</h2><p class="k" style="font-size:20px;margin-bottom:24px">' + m + '</p><div class="row" style="justify-content:flex-end">' + btn('OK', 'dlgclose', { c: 'pri' }) + '</div>'); }
function showDlg(h) { var d = $('sky-dlg'); d.innerHTML = H('<div>' + h + '</div>'); d.style.display = 'flex'; cover(true); }
function hideDlg() { $('sky-dlg').style.display = 'none'; SKY.pick = null; cover(false); }
function pick(t, items, cur, cb) { SKY.pick = cb; showDlg('<h2>' + esc(t) + '</h2><div class="scroll f1" style="min-height:' + Math.min(items.length, 8) * 58 + 'px">' + items.map(function (i) { return '<button class="opt ' + ('' + i[0] === '' + cur ? 'on' : '') + '" data-act="picked" data-a="' + esc(i[0]) + '">' + esc(i[1]) + ('' + i[0] === '' + cur ? ic('check', 26) : '') + '</button>'; }).join('') + '</div><div class="row" style="justify-content:flex-end;margin-top:18px">' + btn('Cancel', 'dlgclose', { c: 'out' }) + '</div>'); }
/* while a PMDG app is on screen our layer is only as tall as the status bar */
function cover(on) { var s = $('sky'); if (on) { s.classList.add('open'); } else if ($('sky-dlg').style.display !== 'flex' && $('sky-quick').style.display !== 'block') { s.classList.remove('open'); } }

/* ---------- typing: on-screen or real keyboard ---------- */
var KB = {
    el: null, up: true,
    open: function (el) {
        this.close(); this.el = el; safe(function () { Focuser.lastInputFocused = el; });
        if (Store.get('osk', safe(function () { return Settings.on_screen_keyboard; }) === 'ON')) { this.num = el.getAttribute('data-num') === '1'; this.up = el.getAttribute('data-up') !== '0'; this.draw(); $('sky-kb').style.display = 'block'; el.style.boxShadow = 'inset 0 0 0 2px var(--p)'; }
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

/* ---------- apps and home screen ---------- */
function app(id, o) { o.id = id; SKY.apps[id] = o; SKY.order.push(id); }
var PMDG_APPS = [['fs_actions', 'Ground Ops', 'garage_home', '#C6C6CA', '#2F3033'], ['weightbalance', 'Weight & Balance', 'balance', '#D5BEE5', '#3A2A4A'], ['manuals', 'Manuals', 'menu_book', '#A6D4A0', '#0D390F']];
PMDG_APPS.forEach(function (a) { SKY.apps['pmdg:' + a[0]] = { id: 'pmdg:' + a[0], pmdg: a[0], n: a[1], i: a[2], bg: a[3], fg: a[4] }; });
var Home = {
    list: function () { return SKY.order.filter(function (i) { return !SKY.apps[i].fam || SKY.apps[i].fam === CFG.family; }).concat(PMDG_APPS.map(function (a) { return 'pmdg:' + a[0]; })); },
    layout: function () { var all = this.list(), l = Store.get('home', ['flight', 'charts', 'briefing', 'log', 'checklists']).filter(function (i) { return all.indexOf(i) >= 0; }); all.forEach(function (i) { if (l.indexOf(i) < 0) { l.push(i); } }); return l; },
    tile: function (i) { var a = SKY.apps[i], dk = this.layout().indexOf(i) < 5; return '<div class="tile ' + (this.sel === i ? 'pick' : '') + '" data-tile="' + i + '"><div class="o" style="background:' + a.bg + ';color:' + a.fg + '">' + ic(a.i, dk ? 40 : 54) + '</div>' + esc(a.n) + '</div>'; },
    draw: function () {
        var l = this.layout(), s = this; $('sky-home').className = this.edit ? 'edit' : '';
        $('sky-home').innerHTML = H('<div class="wg" id="sky-wg"></div><div class="grid">' + l.slice(5).map(function (i) { return s.tile(i); }).join('') + '</div><div class="dock">' + l.slice(0, 5).map(function (i) { return s.tile(i); }).join('') + '</div>' + (this.edit ? '<div style="position:absolute;right:48px;bottom:130px">' + btn('Done', 'homedone', { c: 'pri' }) + '</div>' : '')); this.wx(); this.tick();
    },
    wx: function () { var p = Plan.p, s = this, i = p ? p.arr.icao : null; if (!i) { this.w = null; return; } if (this.wi === i && Date.now() - this.wt < 300000) { return; } this.wi = i; this.wt = Date.now(); Wx.metar(i, function (m) { s.w = Wx.parse(m); if (!SKY.cur) { s.tick(); } }); },
    tick: function () {
        if (SKY.cur || !$('sky-wg')) { return; } var p = Plan.p, n = Plan.now || Plan.progress(), h, d = Sim.d, st = function (k, v) { return '<div class="f1"><div class="k">' + esc(k) + '</div><div style="font-size:29px;font-weight:500;margin-top:4px">' + v + '</div></div>'; };
        if (!p) { h = '<div class="wd hi" style="flex:1"><div><div style="font-size:28px;font-weight:500">No flight loaded</div><div class="k" style="margin-top:8px">Load your SimBrief plan to see your flight, fuel and weather here.</div></div><div class="row">' + (Plan.busy ? '<span class="b">Loading</span>' : btn('Load from SimBrief', 'loadplan', { c: 'pri', i: 'sync' })) + '</div></div>'; }
        else {
            var f = n ? clamp(n.d / p.dist, 0, 1) * 100 : 0, ph = this.phase(n, d), cells;
            if (!n || !n.fly) { cells = d.ground && Plan.log[0] ? st('Landed', 'Welcome') + st('Block fuel used', U.wt((p.fuel.ramp || 0) - (d.fuel || 0))) : st('Off block', hm(p.out)) + st('Block fuel', U.wt(p.fuel.ramp)) + st('On board', U.wt(d.fuel)) + st('Distance', U.dist(p.dist)); }
            else { cells = st('Next, ' + n.next.id, dur(n.nextD / Math.max(d.gs, 60) * 3600)) + (n.todD > 0 ? st('Descent in', dur(n.todT)) : st('Path', Math.abs(n.path) < 300 ? 'On path' : Math.abs(Math.round(n.path / 100) * 100) + (n.path > 0 ? ' high' : ' low'))) + st('Landing', hm(n.eta) + 'Z') + st('To go', U.dist(n.togo)); }
            h = '<div class="wd hi" style="flex:1.7 1 0"><div class="sb"><span style="font-size:22px;font-weight:500">' + esc(ph) + '</span><span class="k">' + esc(p.no) + '</span></div><div class="row"><span style="font-size:44px;font-weight:500">' + esc(p.dep.icao) + '</span><div class="f1" style="position:relative;height:40px;margin:0 22px"><div style="position:absolute;left:0;top:17px;height:6px;width:100%;border-radius:3px;background:var(--opc);opacity:.25"></div><div style="position:absolute;left:0;top:17px;height:6px;border-radius:3px;background:var(--p);width:' + f.toFixed(0) + '%"></div>' + ic('flight', 40, 'position:absolute;top:0;margin-left:-20px;left:' + f.toFixed(0) + '%;transform:rotate(90deg)') + '</div><span style="font-size:44px;font-weight:500">' + esc(p.arr.icao) + '</span></div><div class="row">' + cells + '</div></div>';
            var ld = n ? n.land : p.fuel.land, mg = n ? n.margin : 0;
            h += '<div class="wd" style="flex:1 1 0"><div class="row b" style="font-size:20px">' + ic('local_gas_station', 26, 'color:var(--warn);margin-right:12px') + 'Fuel at landing</div><div><div style="font-size:48px;font-weight:500">' + U.wt(ld) + '</div><div class="' + (mg < 0 ? 'bad' : 'k') + '" style="font-size:18px">' + U.wt(Math.abs(mg)) + (mg < 0 ? ' below reserves' : ' above reserves') + '</div></div></div>';
        }
        var w = this.w; h += '<div class="wd" style="flex:1 1 0"><div class="row b" style="font-size:20px">' + ic('partly_cloudy_day', 26, 'color:var(--p);margin-right:12px') + esc(p ? p.arr.icao + ' weather' : 'Outside') + '</div><div>' + (p ? (w ? '<div style="font-size:48px;font-weight:500">' + U.temp(w.t) + '</div><div class="k">' + esc(w.wind || '') + '</div><div class="b" style="color:' + Wx.color[w.cat] + '">' + w.cat + '</div>' : '<div class="k">Waiting for weather</div>') : '<div style="font-size:48px;font-weight:500">' + U.temp(Sim.n('AMBIENT TEMPERATURE', 'celsius')) + '</div><div class="k">Wind ' + deg3(d.wdir || 0) + ' at ' + Math.round(d.wspd || 0) + ' kt</div>') + '</div></div>';
        set('sky-wg', h);
    },
    phase: function (n, d) { if (!n || !n.fly) { return d.ground && Plan.log[0] && Plan.p && n && n.togo < 30 ? 'Arrived' : d.eng ? (d.gs > 3 ? 'Taxi' : 'Engines running') : 'Preflight'; } if (n.todD > 0) { return d.vs > 500 && (d.alt || 0) < (Plan.p.fl || 0) - 1500 ? 'Climb' : 'Cruise'; } return n.togo < 30 ? 'Approach' : 'Descent'; }
};
SKY.open = function (id, noPub) {
    var a = SKY.apps[id]; if (!a) { return; } KB.close(); SKY.quick(false);
    if (a.pmdg) { bus().getPublisher().pub('current_app', a.pmdg); return; }
    if (SKY.cur && SKY.cur !== id) { SKY.leave(); }
    var el = $('app-' + id); if (!el) { el = document.createElement('div'); el.id = 'app-' + id; el.className = 'app'; $('sky-app').appendChild(el); }
    SKY.cur = id; $('sky-app').style.display = 'block'; $('sky').classList.remove('pmdg'); $('sky-home').style.display = 'none'; el.className = 'app show open'; $('sky-bar').className = 'in'; $('sky-pill').style.display = 'block'; $('sky-pill').className = Look.day() ? 'lt' : '';
    if (!noPub) { safe(function () { bus().getPublisher().pub('current_app', 'sky_' + id); }); }
    try { if (!a.made) { a.made = true; if (a.init) { a.init(el); } } a.draw(el); } catch (e) { log('app ' + id, e && e.stack || e); el.innerHTML = H(empty('warning', a.n + ' had a problem', 'Go back to the Home Screen and open it again. If it keeps happening, restart the tablet from the quick panel.')); a.made = false; }
};
SKY.leave = function () { var a = SKY.apps[SKY.cur], el = a && $('app-' + a.id); if (el) { el.className = 'app'; if (a.hide) { safe(function () { a.hide(); }); } } SKY.cur = null; };
SKY.home = function () { KB.close(); SKY.leave(); $('sky').classList.remove('pmdg'); $('sky-home').style.display = 'block'; $('sky-app').style.display = 'none'; $('sky-bar').className = ''; $('sky-pill').style.display = 'none'; Home.draw(); };
SKY.goHome = function () { safe(function () { bus().getPublisher().pub('current_app', 'homescreen'); }); SKY.home(); };
SKY.redraw = function () { var a = SKY.cur && SKY.apps[SKY.cur]; if (a) { a.draw($('app-' + a.id)); } else { Home.draw(); } };
SKY.quick = function (on) {
    var q = $('sky-quick'), b = Math.round((Sim.n('L:TabletSensor' + side(), 'number') || 0) * 100); if (!on) { q.style.display = 'none'; $('sky-shade').style.display = 'none'; cover(false); return; }
    var qb = function (t, i, act, v) { return '<button class="qb ' + (v ? 'on' : '') + '" data-act="' + act + '"><div>' + ic(i, 26) + esc(t) + '</div></button>'; };
    q.innerHTML = H('<div class="qt">' + qb(Look.day() ? 'Day theme' : 'Night theme', Look.day() ? 'light_mode' : 'dark_mode', 'qtheme', Look.day()) + qb('Auto Cruise', 'speed', 'qcruise') + qb('Sim rate ' + Sim.d.rate + 'x', 'fast_forward', 'qrate', Sim.d.rate > 1) + qb('Restart tablet', 'restart_alt', 'qrestart') + '</div><div class="sl" data-slide="bright"><i style="width:' + b + '%"></i>' + ic('brightness_6', 28) + '</div><div class="sb" style="margin:22px 0 8px"><h2>Notifications</h2>' + (notes.length ? '<button class="k" data-act="qclear" style="padding:8px">Clear</button>' : '') + '</div><div class="scroll" style="max-height:420px">' + (notes.length ? notes.map(function (n) { return '<div class="li" style="justify-content:flex-start">' + ic(n.i || 'info', 26, 'margin-right:14px;color:var(--p)') + '<span class="f1">' + esc(n.m) + '</span><span class="k">' + n.t + 'Z</span></div>'; }).join('') : '<div class="k" style="padding:14px 0">Nothing new</div>') + '</div>');
    q.style.display = 'block'; $('sky-shade').style.display = 'block'; cover(true);
};

/* ---------- actions ---------- */
var ACT = {
    loadplan: function () { Plan.fetch(); SKY.redraw(); }, toggle: function (a) { a = a.split('|'); Store.set(a[0], !Store.get(a[0], a[1] === '1')); Look.apply(); SKY.redraw(); }, dlgclose: hideDlg, picked: function (a) { var c = SKY.pick; hideDlg(); if (c) { c(a); } }, key: function (a) { KB.key(a); },
    homedone: function () { Home.edit = false; Home.sel = null; Home.draw(); }, qclear: function () { notes = []; SKY.quick(true); },
    qtheme: function () { Store.set('theme', Look.day() ? 'night' : 'day'); Look.apply(); SKY.quick(true); if (SKY.cur) { SKY.redraw(); } }, qcruise: function () { SKY.quick(false); var p = $('autocruise_popup'); if (p) { p.style.display = 'block'; $('sky').style.zIndex = 5; var t = setInterval(function () { if (p.style.display !== 'block') { clearInterval(t); $('sky').style.zIndex = 900; } }, 300); } },
    qrate: function () { plane({ data: { increment_sr: 'yes' }, message_tag: 'auto_cruise' }); toast('Sim rate change requested', 'fast_forward'); }, qrestart: function () { location.reload(); }
};
/* one drag helper for maps, charts, sliders and home gestures */
function drag(el, h) { el.addEventListener('mousedown', function (e) { if (e.button) { return; } var s = { x: e.clientX, y: e.clientY, t: Date.now(), m: false }; if (h.down && h.down(s, e) === false) { return; } var mv = function (q) { var dx = q.clientX - s.x, dy = q.clientY - s.y; if (!s.m && Math.abs(dx) + Math.abs(dy) < 7 * SKY.S) { return; } s.m = true; if (h.move) { h.move(dx, dy, s, q); } }, up = function (q) { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); if (h.up) { h.up(q.clientX - s.x, q.clientY - s.y, s, q); } if (s.m) { SKY.dragged = Date.now(); } }; document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true); }); }
function near(e, attr, stop) { while (e && e !== stop && e.getAttribute) { if (e.getAttribute(attr) !== null) { return e; } e = e.parentNode; } return null; }
function shell() {
    var st = document.createElement('style'); st.id = 'sky-css'; st.textContent = (window.SKYSLATE_FONTS || '') + H(CSS); var old = $('sky-css'); if (old) { old.parentNode.removeChild(old); } document.head.appendChild(st);
    if ($('sky')) { return; }
    var r = document.createElement('div'); r.id = 'sky'; r.innerHTML = '<div id="sky-wall"></div><div id="sky-dim"></div><div id="sky-home"></div><div id="sky-app"></div><div id="sky-bar" data-act="bar"></div><div id="sky-shade" data-act="shade"></div><div id="sky-quick"></div><div id="sky-toast"></div><div id="sky-dlg"></div><div id="sky-kb"></div>'; $('FullScreen').appendChild(r);
    var pl = document.createElement('div'); pl.id = 'sky-pill'; pl.innerHTML = '<div></div>'; $('FullScreen').appendChild(pl); drag(pl, { up: function () { SKY.goHome(); } });
    ACT.bar = function () { SKY.quick($('sky-quick').style.display !== 'block'); }; ACT.shade = function () { SKY.quick(false); };
    r.addEventListener('click', function (e) {
        if (Date.now() - (SKY.dragged || 0) < 60) { return; }
        if (e.target.tagName === 'INPUT') { KB.open(e.target); return; }
        var b = near(e.target, 'data-act', r); if (KB.el && (!b || b.getAttribute('data-act') !== 'key') && !near(e.target, 'data-kb', r) && e.target.id !== 'sky-kb' && !$('sky-kb').contains(e.target)) { KB.close(true); }
        if (!b) { return; } var n = b.getAttribute('data-act'), a = b.getAttribute('data-a'), cur = SKY.cur && SKY.apps[SKY.cur], f = cur && cur.act && cur.act[n] || ACT[n];
        if (f) { try { f.call(cur, a, b, e); } catch (x) { log('action ' + n, x && x.stack || x); toast('That did not work. Please try again.', 'warning'); } }
    });
    var inp = function (e) { var a = SKY.cur && SKY.apps[SKY.cur], n = e.target.getAttribute && e.target.getAttribute('data-in'); if (n && a && a.inp && a.inp[n]) { a.inp[n].call(a, e.target.value, e.type, e.target); } };
    r.addEventListener('input', inp); r.addEventListener('change', inp); r.addEventListener('keydown', function (e) { if (e.keyCode === 13 && e.target.tagName === 'INPUT') { KB.close(true); } });
    r.addEventListener('mousedown', function (e) {
        var s = near(e.target, 'data-slide', r), sc; if (s) { var go = function (q) { var b = s.getBoundingClientRect(), v = clamp((q.clientX - b.left) / b.width, 0.05, 1); s.firstChild.style.width = v * 100 + '%'; safe(function () { ScreenManager.setBrightness(side(), v); }); SKY.br = v; }, up = function () { document.removeEventListener('mousemove', go, true); document.removeEventListener('mouseup', up, true); safe(function () { Settings.updateSetting('brightness_' + side().toLowerCase(), '' + Math.round(SKY.br * 100)); }); }; go(e); document.addEventListener('mousemove', go, true); document.addEventListener('mouseup', up, true); return; }
        /* finger-style scrolling with a little glide */
        for (sc = e.target; sc && sc !== r; sc = sc.parentNode) { if (sc.classList && (sc.classList.contains('scroll') || sc.classList.contains('map') || sc.classList.contains('nodrag'))) { break; } } if (!sc || sc === r || !sc.classList.contains('scroll') || e.target.tagName === 'INPUT') { return; }
        var y = e.clientY, top = sc.scrollTop, ly = y, lt = Date.now(), v2 = 0, moved = false, mv = function (q) { if (!moved && Math.abs(q.clientY - y) < 7 * SKY.S) { return; } moved = true; sc.scrollTop = top - (q.clientY - y); var n = Date.now(); if (n > lt) { v2 = 0.7 * v2 + 0.3 * (ly - q.clientY) / (n - lt); ly = q.clientY; lt = n; } }, end = function () { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', end, true); if (!moved) { return; } SKY.dragged = Date.now(); var g = function () { if (Math.abs(v2) < 0.05) { return; } sc.scrollTop += v2 * 16; v2 *= 0.93; requestAnimationFrame(g); }; if (Date.now() - lt < 80) { g(); } };
        document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', end, true);
    });
    /* home: tap opens, hold starts rearranging, drag moves */
    drag($('sky-home'), {
        down: function (s, e) { var t = near(e.target, 'data-tile', r); s.tile = t && t.getAttribute('data-tile'); if (!s.tile) { return Home.edit ? undefined : false; } if (!Home.edit) { s.h = setTimeout(function () { if (!s.m) { Home.edit = true; Home.sel = s.tile; s.held = true; Home.draw(); } }, 600); } else { Home.sel = s.tile; } },
        move: function (dx, dy, s, e) { clearTimeout(s.h); if (!Home.edit || !s.tile) { return; } var t = near(document.elementFromPoint(e.clientX, e.clientY), 'data-tile', r), o = t && t.getAttribute('data-tile'); if (o && o !== s.tile) { var l = Home.layout(), a = l.indexOf(s.tile), b = l.indexOf(o); l[a] = o; l[b] = s.tile; Store.set('home', l); Home.draw(); } },
        up: function (dx, dy, s) { clearTimeout(s.h); if (!s.m && !s.held && s.tile && !Home.edit) { SKY.open(s.tile); } }
    });
}
