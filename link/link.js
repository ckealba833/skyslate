/* ---------- your real tablet ----------
 * Used by every tablet. While an iPad, tablet or phone is looking, this sends what is on the cockpit tablet's screen to the SkySlate
 * app on this PC, a changed part at a time, and does here what is touched there. Nothing runs unless the pilot turned it on in the
 * app, which then adds SKYSLATE_LINK to this package. When nobody looks, it only says every 10 seconds that the aircraft is here.
 *
 * o.root()     the element that is the whole screen
 * o.depth(el)  0: hidden, send it empty. 1: send its children one by one. 2: send all of it at once
 * o.pen()      a pen is in hand, so a drag writes and does not scroll
 * o.scrolled(el), o.watch(on)   optional */
function skyLink(o) {
    var port = 0, bad = 0, boot = Date.now().toString(36) + Math.random().toString(36).substr(2, 6), on = false, sent = {}, meta = '', tops = {}, dirty = true, busy = false, full = true, eye = null, pics = 0, late = 0;
    function each(l, f) { for (var i = 0; i < l.length; i++) { f(l[i], i); } }
    function post(path, body, ms, cb) {
        var L = window.SKYSLATE_LINK, done = false, x = null, end = function (r) { if (done) { return; } done = true; if (x) { x.onload = x.onerror = x.ontimeout = null; x = null; } cb(r); };
        if (!L || !L.key) { return; }
        body.key = L.key; body.family = L.family; body.boot = boot;
        try {
            x = new XMLHttpRequest(); x.open('POST', 'http://127.0.0.1:' + L.ports[port % L.ports.length] + path, true); x.timeout = ms; x.setRequestHeader('Content-Type', 'text/plain');
            x.onload = function () { var r = null; try { r = x.status === 200 ? JSON.parse(x.responseText) : null; } catch (e) { /* none */ } end(r); }; x.onerror = x.ontimeout = function () { end(null); };
            x.send(JSON.stringify(body));
        } catch (e) { end(null); }
    }
    /* is the app there, and is anyone looking */
    function hello() {
        post('/cockpit', {}, 5000, function (r) {
            if (!r) { bad++; port++; look(false); setTimeout(hello, bad < 4 ? 4000 : 15000); return; }
            bad = 0; look(!!r.watching); setTimeout(hello, r.watching ? 4000 : 10000);
        });
    }
    function restart() { sent = {}; meta = ''; tops = {}; full = true; dirty = true; each(o.root().querySelectorAll('canvas,img'), function (c) { c.skyPic = null; c.skyN = 0; c.skyD = -1; }); }
    function look(v) {
        if (v === on) { return; } on = v; restart(); if (o.watch) { try { o.watch(on); } catch (e) { /* none */ } }
        if (eye) { eye.disconnect(); eye = null; }
        if (!on) { return; }
        if (window.MutationObserver) { eye = new MutationObserver(function () { dirty = true; }); eye.observe(o.root(), { attributes: true, childList: true, characterData: true, subtree: true }); }
        show(); touch();
    }
    /* what is on the screen */
    function html(e) {
        each(e.getElementsByTagName('input'), function (i) { if (i.getAttribute('value') !== i.value) { i.setAttribute('value', i.value); } });
        return e.outerHTML;
    }
    function pictures(e, out) {
        each(e.getElementsByTagName('canvas'), function (c) {
            if (c.skyPic || !c.width) { return; } var d = ''; try { d = c.toDataURL('image/jpeg', 0.82); } catch (x) { /* the sim may not allow it */ }
            c.skyPic = boot + (++pics); c.setAttribute('data-pic', c.skyPic); out[c.skyPic] = d.length > 100 ? d : '';
        });
        /* a chart lives in the sim's own memory, so a copy of what is on the screen goes over. Taken twice, in case the sim was still drawing it */
        each(e.querySelectorAll('#ch-c img,#xView img'), function (g) {
            var age = Date.now() - (g.skyAt || 0), c, k, d = ''; if (!g.complete || !g.naturalWidth || (g.skyN || 0) > 1 || g.skyN && age < 1500) { if (g.skyN === 1) { dirty = true; } return; }
            g.skyN = (g.skyN || 0) + 1; g.skyAt = Date.now(); if (g.skyN === 1) { dirty = true; }
            try { c = document.createElement('canvas'); k = Math.min(1, 1900 / Math.max(g.naturalWidth, g.naturalHeight)); c.width = Math.round(g.naturalWidth * k); c.height = Math.round(g.naturalHeight * k); c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 0; } catch (x) { d = ''; }
            if (g.skyD === d.length) { return; } g.skyD = d.length; k = boot + (++pics); g.setAttribute('data-pic', k); out[k] = d.length > 100 ? d : '';
        });
    }
    function walk(e, path, now, out) {
        var d = o.depth(e), h; if (d === 2) { pictures(e, out.pics); h = html(e); } else { h = e.cloneNode(false).outerHTML; }
        now[path] = 1; if (sent[path] !== h + d + (d === 1 ? e.children.length : '')) { sent[path] = h + d + (d === 1 ? e.children.length : ''); out.parts.push([path, d, h, d === 1 ? e.children.length : 0]); }
        if (d === 1) { each(e.children, function (c, i) { walk(c, path + '.' + i, now, out); }); }
    }
    function find(path) { var e = o.root(), p = path.split('.'), i; for (i = 1; e && i < p.length; i++) { e = e.children[+p[i]]; } return e; }
    function where(e) { var r = o.root(), p = []; while (e && e !== r) { p.unshift([].indexOf.call(e.parentNode.children, e)); e = e.parentNode; } return e ? ['0'].concat(p).join('.') : ''; }
    function show() {
        if (!on) { return; } setTimeout(show, 100); if (busy || !dirty && Date.now() - late < 1000) { return; }
        if (eye) { dirty = false; } late = Date.now(); var r = o.root(), out = { parts: [], pics: {} }, now = {}, sc = [], m, k; if (!r) { return; }
        try { walk(r, '0', now, out); } catch (e) { return; }
        for (k in sent) { if (!now[k]) { delete sent[k]; } }
        each(r.querySelectorAll('.scroll,.x-scroll,.x-list'), function (e) { var p; if (!e.clientHeight) { return; } p = where(e); if ((tops[p] || 0) !== e.scrollTop) { tops[p] = e.scrollTop; sc.push([p, e.scrollTop]); } });
        var css = [], w = r.clientWidth, h = r.clientHeight; each(document.querySelectorAll('link[rel=stylesheet]'), function (l) { css.push(l.getAttribute('href')); }); each(document.querySelectorAll('style'), function (s) { css.push('*' + s.textContent); });
        m = JSON.stringify({ w: w, h: h, pen: !!o.pen(), css: css }); if (m === meta && !out.parts.length && !sc.length) { return; }
        busy = true; post('/push', { full: full, meta: m === meta ? null : JSON.parse(m), parts: out.parts, pics: out.pics, scroll: sc }, 8000, function (a) {
            busy = false; full = false; meta = m; if (!a || a.again) { restart(); } else if (!a.watching) { look(false); }
        });
    }
    /* what is touched there */
    var hold = null;
    function mouse(t, e, x, y) {
        var v; try { v = new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: t === 'mouseup' || t === 'click' ? 0 : 1 }); } catch (q) { v = document.createEvent('MouseEvents'); v.initMouseEvent(t, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null); }
        e.dispatchEvent(v);
    }
    function wheel(e, x, y, d) { var v; try { v = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: d }); } catch (q) { v = document.createEvent('Event'); v.initEvent('wheel', true, true); v.deltaY = d; v.clientX = x; v.clientY = y; } e.dispatchEvent(v); }
    /* the same thing must still be there: the page may have changed while the finger came down */
    function same(e, sig) { return e && e.tagName + '|' + (e.getAttribute('data-act') || '') + '|' + (e.getAttribute('data-a') || '') === sig; }
    function act(q) {
        var e, b, x, y; dirty = true;
        if (q[0] === 'scroll') { e = find(q[1]); if (e) { e.scrollTop = q[2]; tops[q[1]] = e.scrollTop; if (o.scrolled) { o.scrolled(e); } } return; }
        if (q[0] === 'move' || q[0] === 'up') {
            if (!hold) { return; } x = hold.x + q[1]; y = hold.y + q[2]; b = document.elementFromPoint(x, y); b = b && o.root().contains(b) ? b : hold.e; if (!document.contains(hold.e)) { hold.e = b; }
            if (q[0] === 'move') { mouse('mousemove', b, x, y); return; } e = hold; hold = null; b = Math.abs(q[1]) + Math.abs(q[2]) < 12 ? e.e : b; mouse('mouseup', b, x, y); if (q[3]) { mouse('click', b, x, y); } return;
        }
        e = find(q[1]); if (!same(e, q[4])) { return; } b = e.getBoundingClientRect(); x = b.left + b.width * q[2]; y = b.top + b.height * q[3];
        if (q[0] === 'tap') { mouse('mousedown', e, x, y); mouse('mouseup', e, x, y); mouse('click', e, x, y); } else if (q[0] === 'down') { hold = { e: e, x: x, y: y }; mouse('mousedown', e, x, y); } else if (q[0] === 'wheel') { wheel(e, x, y, q[5]); }
    }
    function touch() {
        if (!on) { return; }
        post('/wait', {}, 16000, function (r) { if (r) { each(r.events || [], function (q) { try { act(q); } catch (e) { /* the next one */ } }); } if (on) { setTimeout(touch, r ? 0 : 1000); } });
    }
    setTimeout(hello, 3000);
}
