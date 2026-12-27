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
    /* every app has the colour of its icon: hue, strength, and the main colour by day and by night */
    tint: { ground: [44, 100, '#F5B316', '#F5B316', '#2B1D00'], briefing: [22, 85, '#A93C00', '#FFA873'], flight: [214, 80, '#1E4FA3', '#9CC3FF'], charts: [150, 55, '#14724A', '#7FD8A8'], checklists: [165, 55, '#0B6E57', '#7DDCC2'], performance: [250, 75, '#5B45D6', '#BDB2FF'], ready: [142, 50, '#1B7F45', '#8BD8A5'], airports: [190, 65, '#0B7285', '#7AD3E3'], divert: [6, 75, '#B3261E', '#FFB4AB'], hold: [262, 70, '#6A41D1', '#CDBBFF'], etops: [178, 55, '#00696B', '#80D5D0'], logbook: [338, 70, '#A81F57', '#FFB1C8'], notes: [34, 85, '#8A4B00', '#FFC078'], documents: [208, 75, '#155FA8', '#9CCBFB'], settings: [215, 22, '#3F4F66', '#B9C8DE'] },
    colors: function (d, id) {
        var t = this.tint[id], w, h, s, m = d ? { on: '#191C20', ov: '#42474E', warn: '#7A5200', wc: '#FFDEA0', owc: '#3A2700', good: '#17693A', gc: '#D5F2DF', ogc: '#0E5029', bad: '#B3261E', bc: '#FFDAD6', obc: '#7A0C06' } : { on: '#E6E8EC', ov: '#C2C7CF', warn: '#FFC66B', wc: '#4A3600', owc: '#FFE3AE', good: '#8BD8A5', gc: '#143D26', ogc: '#A9E8BF', bad: '#FFB4AB', bc: '#5C1712', obc: '#FFDAD6' };
        if (!t) { w = this.current(); h = Store.get('wpCol', false) && w.h !== undefined ? w.h : 217; t = [h, 60, hsl(h, 69, 38), hsl(h, 92, 80)]; } h = t[0]; s = t[1];
        return Object.assign(m, d ? { bg: hsl(h, s, 96), c1: '#FFFFFF', c2: hsl(h, s * .55, 92), c3: hsl(h, s * .42, 85), line: hsl(h, 16, 84), p: t[2], op: t[4] || '#FFFFFF', pt: t[4] ? '#6B4700' : t[2], pc: hsl(h, Math.min(95, s + 12), 88), opc: hsl(h, 80, 20), h: t[2], oh: t[4] || '#FFFFFF' }
            : { bg: hsl(h, 22, 6), c1: hsl(h, 14, 11), c2: hsl(h, 13, 16), c3: hsl(h, 12, 23), line: hsl(h, 11, 26), p: t[3], op: t[4] || hsl(h, 90, 14), pt: t[4] ? '#FFD470' : t[3], pc: hsl(h, 60, 22), opc: hsl(h, 95, 90), h: hsl(h, 62, 22), oh: hsl(h, 95, 93) }, d ? { sc: hsl(h, s * .7, 88), osc: hsl(h, 75, 18) } : { sc: hsl(h, 20, 25), osc: hsl(h, 70, 91) });
    },
    apply: function () {
        var w = this.current(), d = this.day(), r = $('sky'); if (!r) { return; }
        var v = this.colors(d, SKY.cur); this.v = v; Object.keys(v).forEach(function (k) { r.style.setProperty('--' + k, v[k]); $('sky-app').style.setProperty('--' + k, v[k]); });
        var im = $('sky-wall'), key = w.u || w.c; if (im.getAttribute('data-k') !== key) { im.setAttribute('data-k', key); im.style.backgroundColor = w.c || '#0F2C49'; im.innerHTML = w.u ? '<img src="' + esc(w.u) + '">' : ''; fit(im); }
        $('sky-dim').style.opacity = Store.get('wpDim', true) ? 0.42 : 0.12; r.className = (d ? 'day' : 'night') + (r.className.indexOf(' pmdg') >= 0 ? ' pmdg' : ''); if (Store.get('eco', false)) { r.classList.add('eco'); } else { r.classList.remove('eco'); } this.was = d; SKY.nav();
    }
};
/* object-fit is not dependable in the sim's browser, so cover is done by hand */
function fit(box) { var im = box.querySelector('img'); if (!im) { return; } var go = function () { var W = box.clientWidth, Ht = box.clientHeight, a = im.naturalWidth || 4, b = im.naturalHeight || 3, k = Math.max(W / a, Ht / b); im.style.width = a * k + 'px'; im.style.height = b * k + 'px'; im.style.left = (W - a * k) / 2 + 'px'; im.style.top = (Ht - b * k) / 2 + 'px'; }; im.onload = go; if (im.complete) { go(); } }

/* ---------- styles ---------- */
var CSS = `
#sky{position:absolute;left:0;top:0;width:100%;height:100%;z-index:900;overflow:hidden;font-family:'SkySlate','Google Sans','Inter',sans-serif;font-size:19px;line-height:1.3;color:#fff;text-align:left;letter-spacing:0}#sky-app,#sky-dlg,#sky-quick,#sky-setup,#sky-kb,.sktoast{color:var(--on)}
#sky *{box-sizing:border-box;-webkit-user-select:none;user-select:none}#sky input{-webkit-user-select:text;user-select:text}#sky br{margin-top:0!important}
#sky.pmdg{height:40px}#sky.pmdg #sky-wall,#sky.pmdg #sky-dim,#sky.pmdg #sky-home,#sky.pmdg #sky-app{display:none!important}#sky.pmdg #sky-bar{height:40px;background:#101418;color:#fff}#sky.pmdg.open{height:100%}
#sky button{font-family:inherit;border:0;margin:0;padding:0;background:transparent;color:inherit;cursor:pointer;line-height:1.2;outline:none}
#sky h1,#sky h2,#sky p{margin:0;padding:0;font-family:inherit;color:inherit;line-height:1.25}#sky h2{font-size:21px;font-weight:500}
#sky .ic{fill:currentColor;flex:none;display:block}#sky input{font-family:inherit}
#sky-wall,#sky-dim,#sky-home,#sky-app{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden}#sky-wall img{position:absolute;max-width:none}#sky-dim{background:#080E14;opacity:.42}
#sky-bar{position:absolute;left:0;top:0;width:100%;height:54px;padding:0 40px;display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:500;z-index:20;color:#fff;cursor:pointer}
#sky-bar.in{color:var(--on)}#sky.moving #sky-bar{display:none}#sky-bar span{margin-right:18px}#sky-bar .r{display:flex;align-items:center}#sky-bar .r>*{margin:0 0 0 16px}
#sky-nav{position:absolute;left:0;right:0;bottom:0;height:52px;z-index:930;display:none;align-items:center;justify-content:center;pointer-events:none;color:#fff}#sky-nav div{pointer-events:auto;width:170px;height:52px;display:flex;align-items:center;justify-content:center;cursor:pointer;margin:0 6px;border-radius:18px;opacity:.9}#sky-nav div:active{background:rgba(128,140,155,.35)}#sky-nav svg{fill:currentColor;display:block}
#sky-nav.lt{color:#191C20}#sky-nav.bk{background:#101418}
.sk-row{display:flex;align-items:center}.sb{display:flex;align-items:center;justify-content:space-between}.sk-col{display:flex;flex-direction:column}.f1{flex:1 1 0;min-width:0;min-height:0}
.k{font-size:18px;color:var(--ov)}.big{font-size:34px;font-weight:500}.b{font-weight:500}.warn{color:var(--warn)!important}.good{color:var(--good)!important}.bad{color:var(--bad)!important}.p{color:var(--pt)!important}
.sk-card{background:var(--c1);border-radius:26px;padding:20px 24px;margin-bottom:14px}.sk-card.hi{background:var(--h);color:var(--oh)}.sk-card.hi .k{color:var(--oh);opacity:.88}.sk-card.hi .good,.sk-card.hi .bad,.sk-card.hi .warn,.sk-card.hi .p{color:var(--oh)!important}#sky .sk-card.hi .btn.pri{background:var(--oh);color:var(--h)}
.tl{flex:none;display:flex;align-items:center;justify-content:center;background:var(--pc);color:var(--opc)}.fw{display:flex;flex-wrap:wrap;margin:0 -8px}.fc{display:flex;align-items:center;padding:8px;min-width:0}.fc>div{min-width:0;margin-left:14px}.fc .v{font-size:22px;font-weight:700;line-height:1.2}.fc .k{font-size:17px}
.hic{width:56px;height:56px;border-radius:15px;background-size:cover;background-position:center;margin-right:16px;flex:none;display:block}.oktag{border-radius:14px;padding:6px 14px;font-size:18px;font-weight:700;background:var(--gc);color:var(--ogc);white-space:nowrap;display:flex;align-items:center}.oktag .ic{margin-right:7px}.oktag.w{background:var(--wc);color:var(--owc)}.oktag.r{background:var(--bc);color:var(--obc)}
#sky .btn{height:50px;padding:0 24px;border-radius:25px;font-size:18px;font-weight:500;display:flex;align-items:center;justify-content:center;background:var(--sc);color:var(--osc);white-space:nowrap}#sky .btn .ic{margin-right:10px}
#sky .btn.pri{background:var(--p);color:var(--op)}#sky .btn.out{background:transparent;color:var(--on);box-shadow:inset 0 0 0 2px var(--c3)}#sky .btn.big{height:62px;border-radius:31px;font-size:21px;font-weight:700;padding:0 32px}#sky .btn.off{opacity:.45}#sky .btn.on{background:var(--p);color:var(--op);box-shadow:none}#sky .btn:active{opacity:.75}
#sky .ib{width:52px;height:52px;border-radius:26px;display:flex;align-items:center;justify-content:center;flex:none}#sky .ib:active{background:var(--c3)}#sky .ib.on{background:var(--pc);color:var(--opc)}
#sky .fab{width:60px;height:60px;border-radius:18px;margin-top:12px;background:var(--c1);color:var(--on);box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center}#sky .fab.on{background:var(--pc);color:var(--opc)}
.seg{display:flex;background:var(--c2);border-radius:28px;padding:4px}.hdr .seg{background:var(--c1)}#sky .seg button{height:48px;padding:0 18px;border-radius:24px;font-size:18px;font-weight:500;white-space:nowrap;display:flex;align-items:center;justify-content:center}#sky .seg .ic{margin-right:9px}#sky .seg button.on{background:var(--p);color:var(--op)}
.li{cursor:default;width:100%;text-align:left;display:flex;align-items:center;justify-content:space-between;min-height:60px;border-top:1px solid var(--line);font-size:20px}.li:first-child{border-top:0}
.chip{border-radius:8px;padding:6px 12px;font-size:17px;font-weight:500;background:var(--c3);color:var(--on);white-space:nowrap}.chip.w{background:var(--wc);color:var(--owc)}.chip.h{background:var(--pc);color:var(--opc)}.chip.r{background:#BA1A1A;color:#fff}.chip.g{background:#1B6B3C;color:#fff}.chip.b{background:#1D64B8;color:#fff}.chip.v{background:#7A2E9E;color:#fff}
#sky .fld{height:52px;border:0;border-radius:12px;background:var(--c2);color:var(--on);font-size:20px;padding:0 18px;outline:none;width:100%}#sky .fld:focus{box-shadow:inset 0 0 0 2px var(--p)}#sky .ntf{position:absolute;left:0;width:100%;background:transparent;border-radius:18px;font-size:34px;font-weight:500}#sky .ntf::placeholder{color:var(--ov);font-size:22px;font-weight:400;opacity:1}
.sw{width:58px;height:34px;border-radius:17px;background:var(--line);position:relative;flex:none}.sw i{position:absolute;left:4px;top:4px;width:26px;height:26px;border-radius:13px;background:var(--ov)}.sw.on{background:var(--p)}.sw.on i{left:28px;background:var(--op)}
.scroll{overflow-x:hidden;overflow-y:auto}.scroll::-webkit-scrollbar{width:6px}.scroll::-webkit-scrollbar-thumb{background:var(--line);border-radius:3px}.scroll::-webkit-scrollbar-track{background:transparent}
.app{position:absolute;left:0;top:0;width:100%;height:100%;background-color:var(--bg);padding:66px 0 56px;display:none;flex-direction:column}.app.show{display:flex}
@keyframes skyo{from{opacity:0}to{opacity:1}}
#sky-cov{position:absolute;z-index:18;display:none;align-items:center;justify-content:center;overflow:hidden}#sky-cov i{display:block;width:116px;height:116px;border-radius:30px;background-size:cover;background-position:center;flex:none}
.hdr{height:76px;flex:none;padding:0 40px 20px;display:flex;align-items:center}.hdr h1{font-size:33px;font-weight:700;white-space:nowrap}.hdr .k{font-size:20px;margin-left:18px}.hdr .a{display:flex;align-items:center;margin-left:auto}.hdr .a>*{margin-left:12px!important}
.sk-body{flex:1 1 0;min-height:0;padding:0 40px}
.map{position:relative;overflow:hidden;background:#17242F;cursor:pointer}.map>div{position:absolute;left:0;top:0;width:100%;height:100%}.map img{position:absolute;max-width:none}.map>div>svg{position:absolute;left:0;top:0;overflow:visible}
.sl{height:52px;border-radius:26px;background:var(--c3);position:relative;overflow:hidden;cursor:pointer}.sl i{position:absolute;left:0;top:0;height:100%;background:var(--p)}.sl .ic{position:absolute;left:18px;top:12px;color:var(--op)}
#sky-bar.in~#sky-toast{bottom:62px}#sky-toast{position:absolute;left:0;right:0;bottom:200px;z-index:960;display:flex;flex-direction:column;align-items:center;pointer-events:none}.sktoast button{pointer-events:auto}.sktoast{background:var(--c3);color:var(--on);border-radius:28px;padding:14px 26px;font-size:19px;font-weight:500;display:flex;align-items:center;margin-bottom:10px;box-shadow:0 4px 20px rgba(0,0,0,.5);animation:skyo .2s}.sktoast .ic{margin-right:12px;color:var(--pt)}#sky .sktoast .un{height:44px;border-radius:22px;padding:0 22px;margin:-6px -14px -6px 18px;background:var(--p);color:var(--op);font-size:18px;font-weight:700}
#sky-dlg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:970;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center}#sky-dlg>div{width:640px;max-height:80%;background:var(--c2);border-radius:28px;padding:30px;display:flex;flex-direction:column}#sky-dlg h2{font-size:26px;margin-bottom:14px}#sky #sky-dlg .fld{background:var(--c1)}
#sky .opt{cursor:pointer;width:100%;min-height:58px;padding:0 18px!important;border-radius:14px;display:flex;align-items:center;justify-content:space-between;text-align:left;font-size:20px;flex:none}#sky .opt.on{background:var(--pc);color:var(--opc)}
#sky-kb{position:absolute;left:0;right:0;bottom:0;z-index:980;background:var(--c2);padding:14px 120px 60px;display:none;box-shadow:0 -6px 30px rgba(0,0,0,.5)}.kr{display:flex;justify-content:center}#sky .key{flex:1 1 0;max-width:104px;height:62px;margin:5px;border-radius:12px;background:var(--c1);font-size:24px;font-weight:500;display:flex;align-items:center;justify-content:center}#sky .key:active{background:var(--p);color:var(--op)}#sky .key.w{flex:2 1 0;max-width:230px}
.tb{width:100%}.tr{display:flex;align-items:center;min-height:62px;border-top:1px solid var(--line);font-size:21px;padding:0 22px}.tr.h{min-height:52px;border-top:0;font-size:18px;color:var(--ov);background:var(--c2)}.tr.on{background:var(--pc);color:var(--opc)}.tr>*{text-align:right}.tr>.l{text-align:left}
.empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px}.empty .tl{margin-bottom:22px}.empty h2{font-size:26px!important;margin-bottom:10px!important}.empty p{color:var(--ov);max-width:640px;margin-bottom:26px!important}
#StatusBar{height:40px!important;visibility:hidden}#autocruise_popup{visibility:visible;z-index:995}#AppContent{height:auto!important;position:absolute;top:40px;bottom:52px;left:0;right:0}
#EFB,#OPT,#GroundOps,#WeightBalance,#Manuals{background-color:#101418}
` + '';

/* ---------- small ui parts ---------- */
function btn(t, act, o) { o = o || {}; return '<button class="btn ' + (o.c || '') + '" data-act="' + act + '"' + (o.a !== undefined ? ' data-a="' + esc(o.a) + '"' : '') + (o.s ? ' style="' + o.s + '"' : '') + '>' + (o.i ? ic(o.i, 25) : '') + esc(t) + '</button>'; }
function seg(items, cur, act) { return '<div class="seg">' + items.map(function (i) { return '<button data-act="' + act + '" data-a="' + i[0] + '" class="' + (i[0] === cur ? 'on' : '') + '">' + (i[2] ? ic(i[2], 24) : '') + esc(i[1]) + '</button>'; }).join('') + '</div>'; }
function sw(v) { return '<span class="sw ' + (v ? 'on' : '') + '"><i></i></span>'; }
function tog(t, s, key, d) { return '<div class="li" style="cursor:pointer;min-height:76px" data-act="toggle" data-a="' + key + '|' + (d ? 1 : 0) + '">' + lab(t, s) + sw(Store.get(key, d)) + '</div>'; }
/* the same thing has the same icon in every app */
var KI = { 'Wind': 'air', 'Average wind': 'air', 'Headwind': 'air', 'Tailwind': 'air', 'Crosswind': 'swap_horiz', 'Crosswind limit': 'swap_horiz', 'Tailwind limit': 'air', 'Cloud': 'cloud', 'Visibility': 'visibility', 'Temperature': 'device_thermostat', 'Dew point': 'water_drop', 'QNH': 'compress', 'Pressure': 'compress', 'Runway': 'straight', 'Planned runway': 'straight', 'Best runway': 'straight', 'Length': 'straighten', 'Runway length': 'straighten', 'Condition': 'rainy', 'SID': 'flight_takeoff', 'STAR': 'flight_land', 'Procedure': 'route', 'Transition altitude': 'height', 'Transition level': 'height', 'Altitude': 'height', 'Cruise': 'height', 'Ground speed': 'speed', 'Airspeed': 'speed', 'Wind speed': 'air', 'Passengers': 'groups', 'Cargo': 'luggage', 'Fuel': 'local_gas_station', 'Block fuel': 'local_gas_station', 'Fuel used': 'local_gas_station', 'Trip': 'local_gas_station', 'Zero fuel': 'flight', 'Zero fuel weight': 'flight', 'Takeoff': 'flight_takeoff', 'Takeoff weight': 'flight_takeoff', 'Landing': 'flight_land', 'Landing weight': 'flight_land', 'Landing at': 'schedule', 'Landing in': 'timer', 'Alternate': 'alt_route', 'Cost index': 'payments', 'Distance': 'straighten', 'Block time': 'timer', 'Off block': 'schedule', 'NOTAMs': 'campaign', 'Fly': 'explore', 'Weight': 'balance', 'Landing weight': 'balance', 'Centre of gravity': 'balance', 'Flaps': 'tune', 'Rating': 'speed', 'Anti-ice': 'ac_unit', 'Air conditioning': 'mode_fan', 'Airport': 'cell_tower', 'Autobrakes': 'tire_repair', 'Reversers': 'undo', 'Non-normal': 'warning', 'VREF add': 'add', 'Outbound time': 'timer', 'Outbound heading': 'explore', 'Inbound heading': 'explore', 'Inbound course': 'explore', 'Highest speed': 'speed', 'Fix': 'my_location', 'Turns': 'sync', 'You arrive on heading': 'near_me', 'Touchdown': 'flight_land', 'Touched down': 'straighten', 'From the centreline': 'swap_horiz', 'Bounces': 'swap_vert', 'Off and on block': 'schedule', 'Takeoff and landing': 'schedule', 'Aircraft': 'flight', 'Livery': 'palette', 'Airline code': 'public', 'Fuel reading': 'local_gas_station', 'Screen': 'wallpaper', 'Contingency': 'add', 'Final reserve': 'timer', 'ETOPS': 'public', 'Extra': 'add', 'Taxi': 'directions_car', 'Block': 'local_gas_station',
    'SimBrief alias': 'account_circle', 'ATC network': 'headset_mic', 'Hoppie ID': 'account_circle', 'SayIntentions key': 'lock', 'Navigraph': 'map', 'Theme': 'light_mode', 'Tablet starts switched on': 'power_settings_new', 'Battery saver': 'energy_savings_leaf', 'Larger text': 'text_increase', 'Brightness': 'brightness_6', 'Airline wallpaper': 'flight', 'Match colours to wallpaper': 'palette', 'Dim wallpaper': 'dark_mode', 'Move icons': 'open_with', 'Reset the Home Screen': 'restart_alt', 'Run setup again': 'sync', 'Chart provider': 'swap_horiz', 'Pin charts for my flight': 'bookmark', 'Open the right chart by itself': 'wand_stars', 'Aircraft size on charts': 'open_in_full', 'Aircraft colour on charts': 'palette', 'Chart drawing': 'draw', 'Installed': 'check_circle', 'Valid': 'event', 'Latest available': 'download', 'Show alerts': 'notifications', 'Checklists tick themselves': 'checklist', 'Typing': 'keyboard', 'Flight card': 'flight', 'Fuel at landing card': 'local_gas_station', 'Weather card': 'partly_cloudy_day', 'Next step card': 'arrow_forward' };
function tile(i, z) { z = z || 46; return '<span class="tl" style="width:' + z + 'px;height:' + z + 'px;border-radius:' + Math.round(z * .32) + 'px">' + ic(i, Math.round(z * .58)) + '</span>'; }
function lab(t, s) { return '<span class="sk-row" style="min-width:0">' + (KI[t] ? tile(KI[t], 44) + '<span style="width:16px;flex:none"></span>' : '') + '<span><span class="b">' + esc(t) + '</span>' + (s ? '<br><span class="k">' + s + '</span>' : '') + '</span></span>'; }
/* one fact: icon, name, and the value right under it. w is the part of the row it takes */
function fact(k, v, w, c, i) { return '<div class="fc" style="width:' + (w || 50) + '%">' + tile(i || KI[k] || 'info', 48) + '<div><div class="k">' + esc(k) + '</div><div class="v ' + (c || '') + '">' + v + '</div></div></div>'; }
function facts(l, w) { return '<div class="fw">' + l.map(function (x) { return fact(x[0], x[1], x[3] || w, x[2], x[4]); }).join('') + '</div>'; }
/* the whole colour of an app is touched, so the sim paints every part of it again and leaves nothing blank */
function fresh(el) { el = el || SKY.cur && $('app-' + SKY.cur); if (!el || !Look.v) { return; } var c = Look.v.bg, n = parseInt(c.slice(-2), 16); fresh.n = !fresh.n; el.style.backgroundColor = fresh.n ? c.slice(0, 5) + pad((n > 200 ? n - 1 : n + 1).toString(16)) : c; }
function freshen(ms) { (ms || [60, 350, 900]).forEach(function (t) { setTimeout(function () { fresh(); }, t); }); }
function kv(k, v, c) { return '<div class="sb" style="font-size:20px;min-height:40px;margin-top:6px"><span class="sk-row k" style="flex:none;margin-right:14px">' + (KI[k] ? ic(KI[k], 24, 'color:var(--pt);margin-right:12px') : '') + esc(k) + '</span><span class="b ' + (c || '') + '" style="text-align:right">' + v + '</span></div>'; }
function empty(i, t, p, b) { return '<div class="empty">' + tile(i, 96) + '<h2>' + esc(t) + '</h2><p>' + esc(p) + '</p>' + (b || '') + '</div>'; }
function noPlan() { return empty('flight_takeoff', Plan.busy ? 'Loading your flight' : 'No flight loaded', Plan.busy ? 'Getting your plan from SimBrief.' : 'Load your SimBrief plan to fill this app.', Plan.busy ? '' : btn('Load from SimBrief', 'loadplan', { c: 'pri big', i: 'sync' })); }
function set(id, h) { var e = $(id); if (e && e._h !== h) { e._h = h; e.innerHTML = H(h); } }
/* a message with a way back, for a few seconds */
function undo(m, f) { toast(m, 'undo', f); }
function toast(m, i, back) { var t = $('sky-toast'); if (!t) { return; } var d = document.createElement('div'); d.className = 'sktoast'; d.innerHTML = H(ic(i || 'info', 26)) + '<span>' + esc(m) + '</span>'; if (back) { var u = document.createElement('button'); u.className = 'un'; u.textContent = 'Undo'; u.addEventListener('click', function (e) { e.stopPropagation(); if (d.parentNode) { d.parentNode.removeChild(d); back(); toast('Undone', 'check_circle'); } }); d.appendChild(u); } while (t.children.length > 1) { t.removeChild(t.firstChild); } t.appendChild(d); setTimeout(function () { if (d.parentNode) { d.parentNode.removeChild(d); } }, back ? 7000 : 4000); }
var notes = [], ACTS = {};
function notify(m, i) { notes.unshift({ m: m, i: i, t: hm(Sim.d.zulu) }); notes.length = Math.min(notes.length, 20); if (Store.get('alerts', true)) { toast(m, i); } emit('notes'); }
function dialog(t, m) { showDlg('<h2>' + esc(t) + '</h2><p class="k" style="font-size:20px;margin-bottom:24px">' + m + '</p><div class="sk-row" style="justify-content:flex-end">' + btn('OK', 'dlgclose', { c: 'pri' }) + '</div>'); }
/* one question, one clear answer */
function ask(t, m, yes, f) { showDlg('<h2>' + esc(t) + '</h2><p class="k" style="font-size:20px;margin-bottom:26px">' + m + '</p><div class="sk-row" style="justify-content:flex-end"><span style="margin-right:12px">' + btn('Cancel', 'dlgclose', { c: 'out' }) + '</span>' + btn(yes, 'askyes', { c: 'pri' }) + '</div>'); ask.f = f; }
ACTS.askyes = function () { var f = ask.f; hideDlg(); if (f) { f(); } };
function showDlg(h) { var d = $('sky-dlg'); d.innerHTML = H('<div>' + h + '</div>'); d.style.display = 'flex'; cover(true); }
function hideDlg() { $('sky-dlg').style.display = 'none'; SKY.pick = null; cover(false); }
function pick(t, items, cur, cb) { SKY.pick = cb; showDlg('<h2>' + esc(t) + '</h2><div class="scroll f1" style="min-height:' + Math.min(items.length, 8) * 58 + 'px">' + items.map(function (i) { return '<div class="opt ' + ('' + i[0] === '' + cur ? 'on' : '') + '" data-act="picked" data-a="' + esc(i[0]) + '">' + esc(i[1]) + ('' + i[0] === '' + cur ? ic('check', 26) : '') + '</div>'; }).join('') + '</div><div class="sk-row" style="justify-content:flex-end;margin-top:18px">' + btn('Cancel', 'dlgclose', { c: 'out' }) + '</div>'); }
/* while a PMDG app is on screen our layer is only as tall as the status bar */
function cover(on) { var s = $('sky'), up = ['sky-dlg', 'sky-quick', 'sky-lock', 'sky-setup', 'sky-folder', 'sky-rec'].some(function (i) { var d = $(i).style.display; return d && d !== 'none'; }); if (on || up) { s.classList.add('open'); } else { s.classList.remove('open'); } SKY.nav(); }

/* ---------- typing: on-screen or real keyboard ---------- */
var KB = {
    el: null, up: true,
    /* the app on screen may make room for the keyboard */
    tell: function (el) { var a = SKY.cur && SKY.apps[SKY.cur]; if (a && a.kb) { a.kb(el); } },
    open: function (el) {
        this.close(); this.el = el; safe(function () { Focuser.lastInputFocused = el; });
        if (Store.get('osk', true)) { this.num = el.getAttribute('data-num') === '1'; this.up = el.getAttribute('data-up') !== '0'; this.draw(); $('sky-kb').style.display = 'block'; el.style.boxShadow = 'inset 0 0 0 2px var(--p)'; }
        else { el.focus(); safe(function () { Focuser.focusView(el.id, el.value); }); }
        this.tell(el);
    },
    draw: function () {
        var up = this.up, rows = this.num ? ['123', '456', '789', '.0-/'] : ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm-./'], k = function (c) { return '<button class="key" data-act="key" data-a="' + c + '">' + (up ? c.toUpperCase() : c) + '</button>'; };
        $('sky-kb').innerHTML = H(rows.map(function (r) { return '<div class="kr">' + r.split('').map(k).join('') + '</div>'; }).join('') + '<div class="kr">' + (this.num ? '' : '<button class="key w" data-act="key" data-a="SHIFT">' + (up ? 'abc' : 'ABC') + '</button><button class="key w" style="flex:5 1 0;max-width:520px" data-act="key" data-a=" ">Space</button>') + '<button class="key w" data-act="key" data-a="BACK">' + ic('backspace', 28) + '</button><button class="key w" style="background:var(--p);color:var(--op)" data-act="key" data-a="DONE">Done</button></div>');
    },
    key: function (c) {
        var e = this.el; if (!e) { return; } if (c === 'DONE') { this.close(true); return; } if (c === 'SHIFT') { this.up = !this.up; this.draw(); return; }
        e.value = c === 'BACK' ? e.value.slice(0, -1) : e.value + (this.up ? c.toUpperCase() : c); fire(e, 'input');
    },
    close: function (ok) { var e = this.el; if (!e) { return; } this.el = null; $('sky-kb').style.display = 'none'; e.style.boxShadow = ''; safe(function () { Focuser.lastInputFocused = e; Focuser.unfocusView(e.id); }); if (ok) { fire(e, 'change'); } else { safe(function () { e.blur(); }); } this.tell(null); }
};
function fire(e, n) { var v; try { v = new Event(n, { bubbles: true }); } catch (x) { v = document.createEvent('Event'); v.initEvent(n, true, true); } e.dispatchEvent(v); }

/* ---------- sim rate: 1x, 2x or 4x, never more ----------
   The sim and PMDG only offer steps, and the sim takes a moment, so every step waits until the sim really reads the new rate.
   Faster is PMDG's own button and slower the sim's; when one does nothing, the other way is tried */
var Rate = {
    max: 4, now: function () { return Sim.n('E:SIMULATION RATE', 'number') || 1; },
    go: function (to) { this.to = Math.min(to, this.max); this.k = 0; this.was = null; this.bad = 0; clearTimeout(this.t); this.step(); },
    step: function () {
        var s = this, v = this.now(), up, alt; if (Math.abs(v - Sim.d.rate) > 0.01) { Sim.d.rate = v; this.show(); }
        if (Math.abs(v - this.to) < 0.01) { this.to = null; this.show(); return; }
        if (this.was === v && Date.now() - this.at < 1800) { this.t = setTimeout(function () { s.step(); }, 250); return; }
        this.bad = this.was === v ? this.bad + 1 : 0; if (this.bad > 3 || ++this.k > 12) { this.to = null; toast('The sim stayed at ' + v + 'x', 'info'); return; }
        up = v < this.to; alt = this.bad % 2 === 1; this.was = v; this.at = Date.now();
        if (up ? alt : (this.to !== 1) !== alt) { safe(function () { SimVar.SetSimVarValue(up ? 'K:SIM_RATE_INCR' : 'K:SIM_RATE_DECR', 'number', 0); }); } else { plane({ data: up ? { increment_sr: 'yes' } : { reset: 'yes' }, message_tag: 'auto_cruise' }); }
        this.t = setTimeout(function () { s.step(); }, 250);
    },
    /* PMDG's own time skip can go up to 16x; choice 2 is up to 4x */
    auto: function (now) { var c = SKY.gs.autocruise; if ((now || (c && c.time_compression_ratio > 2)) && (now || Date.now() - (this.an || 0) > 30000)) { this.an = Date.now(); if (c) { c.time_compression_ratio = 2; } plane({ data: { time_compression_ratio: 2 }, message_tag: 'auto_cruise' }); } },
    /* also when the keyboard or PMDG goes faster. One tablet looks after it, so the two never work against each other */
    cap: function () { if (side() !== 'CA') { return; } this.auto(); if (Sim.d.rate > this.max + 0.01 && !this.to && Date.now() - (this.ct || 0) > 4000) { this.ct = Date.now(); if (this.ct - (this.cn || 0) > 60000) { this.cn = this.ct; notify('Sim rate kept at 4x', 'speed'); } this.go(this.max); } },
    /* the quick panel is drawn again when something in it changed */
    key: function () { var c = SKY.gs.autocruise || {}; return [Sim.d.rate, c.pause_at_top_of_decent, c.auto_time_compression, c.auto_step_climbs].join(); },
    show: function () { if ($('sky-quick').style.display === 'block' && this.drawn !== this.key()) { SKY.quick(true); } }
};
/* ---------- actions ---------- */
var ACT = Object.assign(ACTS, {
    loadplan: function () { Plan.fetch(); SKY.redraw(); }, toggle: function (a) { a = a.split('|'); Store.set(a[0], !Store.get(a[0], a[1] === '1')); Look.apply(); SKY.redraw(); }, dlgclose: hideDlg, picked: function (a) { var c = SKY.pick; hideDlg(); if (c) { c(a); } }, key: function (a) { KB.key(a); },
    homedone: function () { Home.done(); }, homereset: function () { Home.reset(); Home.draw(); }, homecard: function (k) { Store.set('hc' + k, !Home.has(k)); Home.draw(); }, qclear: function () { var o = notes; notes = []; SKY.quick(true); undo('Notifications cleared', function () { notes = o; if ($('sky-quick').style.display === 'block') { SKY.quick(true); } }); }, qlock: function () { SKY.quick(false); Lock.show(); },
    qtheme: function () { Store.set('theme', Look.day() ? 'night' : 'day'); Look.apply(); SKY.quick(true); if (SKY.cur) { SKY.redraw(); } }, qrestart: function () { SKY.quick(false); ask('Restart the tablet?', 'It takes a few seconds. Your flight, notes and settings are kept.', 'Restart', function () { Store.set('keep', Date.now()); location.reload(); }); }, qeco: function () { Store.set('eco', !Store.get('eco', false)); Look.apply(); SKY.quick(true); },
    cruise: function (k) { var c = SKY.gs.autocruise || {}, d = {}; d[k] = c[k] === 1 ? 0 : 1; c[k] = d[k]; if (k === 'auto_time_compression' && d[k]) { Rate.auto(true); } plane({ data: d, message_tag: 'auto_cruise' }); SKY.query(); SKY.quick(true); },
    simrate: function (a) { Rate.go(+a); },
    next: function (a) { Flow.go(a); }, skip: function (a) { Flow.skip(a); }, unlock: function () { Lock.hide(); }, setup: function (a) { Setup.go(a); }, unit: function (a) { a = a.split(':'); setUnit(a[0], a[1]); SKY.redraw(); }, turn: function () { Flow.turn(); }
});
/* one drag helper for maps, charts, sliders and home gestures */
function drag(el, h) { el.addEventListener('mousedown', function (e) { if (e.button) { return; } var s = { x: e.clientX, y: e.clientY, t: Date.now(), m: false }; if (h.down && h.down(s, e) === false) { return; } var mv = function (q) { var dx = q.clientX - s.x, dy = q.clientY - s.y; if (!s.m && Math.abs(dx) + Math.abs(dy) < 7 * SKY.S) { return; } s.m = true; if (h.move) { h.move(dx, dy, s, q); } }, up = function (q) { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); if (h.up) { h.up(q.clientX - s.x, q.clientY - s.y, s, q); } if (s.m) { SKY.dragged = Date.now(); } }; document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true); }); }
function near(e, attr, stop) { while (e && e !== stop && e.getAttribute) { if (e.getAttribute(attr) !== null) { return e; } e = e.parentNode; } return null; }
function shell() {
    var st = document.createElement('style'); st.id = 'sky-css'; st.textContent = [400, 500, 700].map(function (w) { return "@font-face{font-family:'SkySlate';font-weight:" + w + ";font-style:normal;src:url('" + CFG.base + '/fonts/GoogleSans-' + w + ".ttf') format('truetype')}"; }).join('') + H(CSS + CSS2); var old = $('sky-css'); if (old) { old.parentNode.removeChild(old); } document.head.appendChild(st);
    if ($('sky')) { return; }
    var r = document.createElement('div'); r.id = 'sky'; r.innerHTML = '<div id="sky-wall"></div><div id="sky-dim"></div><div id="sky-home"></div><div id="sky-app"></div><div id="sky-cov"></div><div id="sky-bar" data-act="bar"></div><div id="sky-shade" data-act="shade"></div><div id="sky-quick"></div><div id="sky-toast"></div><div id="sky-dlg"></div><div id="sky-folder"></div><div id="sky-rec"></div><div id="sky-lock"></div><div id="sky-setup"></div><div id="sky-kb"></div>'; $('FullScreen').appendChild(r);
    var nv = document.createElement('div'); nv.id = 'sky-nav'; nv.innerHTML = H([['back', 'arrow_back'], ['home', 'home'], ['rec', 'crop_square']].map(function (x) { return '<div data-act="nav-' + x[0] + '" data-nav="' + x[0] + '">' + ic(x[1], 32) + '</div>'; }).join('')); $('FullScreen').appendChild(nv); nv.addEventListener('click', function (e) { var b = near(e.target, 'data-nav', nv); if (b) { try { ({ back: SKY.back, home: SKY.goHome, rec: SKY.recent })[b.getAttribute('data-nav')](); } catch (x) { log('nav', x && x.stack || x); } } });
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
