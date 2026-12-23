/* ---------- your real tablet ----------
 * Used by every tablet. While an iPad, tablet or phone is looking, this sends what is on the cockpit tablet's screen to the SkySlate
 * app on this PC, a changed part at a time, and does here what is touched there. Nothing runs unless the pilot turned it on in the
 * app, which then adds SKYSLATE_LINK to this package. When nobody looks, it only says every 10 seconds that the aircraft is here.
 *
 * o.root()     the element that is the whole screen
 * o.depth(el)  0: hidden, send it empty. 1: send its children one by one. 2: send all of it at once
 * o.pen()      a pen is in hand, so a drag writes and does not scroll
 * o.scrolled(el), o.watch(on)   optional
 * o.slide(el)  the map or chart that this element belongs to when a finger can move it, else null. The real tablet then moves its own
 *              picture under the finger at once, and the cockpit's picture replaces it when it arrives
 * o.redraw(el) draw a moved map now instead of a little later
 * A canvas with skyDraw() is sent as a list of lines and words, and drawn again on the real tablet */
function skyLink(o) {
    var port = 0, bad = 0, boot = Date.now().toString(36) + Math.random().toString(36).substr(2, 6), on = false, sent = {}, meta = '', tops = {}, dirty = true, busy = false, full = true, eye = null, pics = 0, late = 0, turn = 1, soon = null, last = 0, whole = 0, urls = {}, round = 0;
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
    /* is the app there, and is anyone looking. The answer also has the address for the real tablet, which the cockpit shows as a QR code */
    var info = { urls: [], up: null, seen: false }, helloT = null;
    function hello() {
        clearTimeout(helloT); post('/cockpit', {}, 5000, function (r) {
            clearTimeout(helloT);
            info.up = !!r; info.seen = !!(r && r.watching); info.old = !!(r && !r.urls); if (r && r.urls) { info.urls = r.urls; } if (!r) { info.urls = []; }
            if (!r) { bad++; port++; look(false); helloT = setTimeout(hello, bad < 4 ? 4000 : 15000); return; }
            bad = 0; look(!!r.watching); helloT = setTimeout(hello, r.watching ? 4000 : asked && Date.now() - asked < 5000 ? 1500 : 10000);
        });
    }
    function restart() { sent = {}; whole = 0; meta = ''; tops = {}; full = true; dirty = true; each(o.root().querySelectorAll('canvas,img'), function (c) { c.skyPic = null; }); }
    function look(v) {
        if (v === on) { return; } on = v; restart(); if (o.watch) { try { o.watch(on); } catch (e) { /* none */ } }
        if (eye) { eye.disconnect(); eye = null; } guard(on);
        if (!on) { if (hold) { act(['up', hold.lx, hold.ly, false]); } return; }
        if (window.MutationObserver) { eye = new MutationObserver(function (l) { each(l, function (m) { mark(m.target); }); dirty = true; hurry(15); }); eye.observe(o.root(), { attributes: true, childList: true, characterData: true, subtree: true }); }
        round++; show(round); touch(round); // a new round ends the loops of the one before
    }
    /* what changed since the last look: the element and everything it is in. Only these are read again, so the sim has little to do */
    function mark(e) { while (e && e !== document && e.skyT !== turn) { e.skyT = turn; e = e.parentNode; } }
    /* what is on the screen */
    function html(e) {
        each(e.getElementsByTagName('input'), function (i) { if (i.getAttribute('value') !== i.value) { i.setAttribute('value', i.value); } });
        return e.outerHTML;
    }
    /* A chart lives in the sim's own memory. Navigraph's picture can be read and sent. LIDO's cannot be copied, so its address goes to the
       SkySlate app on this PC, which gets it for the real tablet. Everything else is copied from the screen */
    function pictures(e, out) {
        each(e.getElementsByTagName('canvas'), function (c) {
            if (c.skyPic || !c.width) { return; } var d = ''; try { d = c.skyDraw ? 'draw:' + c.skyDraw() : c.toDataURL('image/jpeg', 0.82); } catch (x) { /* the sim may not allow it */ }
            c.skyPic = boot + (++pics); c.setAttribute('data-pic', c.skyPic); out[c.skyPic] = d.length > 100 ? d : '';
        });
        each(e.querySelectorAll('#ch-c img,#xView img'), function (g) {
            var k; if (g.skyPic || !(g.skyBlob || g.skyUrl)) { if (!g.skyPic) { copy(g, out); } return; } k = g.skyPic = boot + (++pics); g.setAttribute('data-pic', k);
            if (g.skyBlob) { var r = new FileReader(); r.onload = function () { later(g, k, '' + r.result); }; r.readAsDataURL(g.skyBlob); return; }
            setTimeout(function () { if (g.skyPic === k) { post('/fetch', { url: g.skyUrl, pic: k }, 25000, function (a) { if (!a || !a.ok) { later(g, k, paint(g) || 'none'); } }); } }, 500);
        });
    }
    function paint(g) { var c, k, d = ''; try { c = document.createElement('canvas'); k = Math.min(1, 1900 / Math.max(g.naturalWidth, g.naturalHeight)); c.width = Math.round(g.naturalWidth * k); c.height = Math.round(g.naturalHeight * k); c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 0; } catch (x) { d = ''; } return d.length > 100 ? d : ''; }
    /* taken again after a while, in case the sim was still drawing it */
    function copy(g, out) {
        if (!g.complete || !g.naturalWidth) { return; } var k = g.skyPic = boot + (++pics), d = paint(g); g.setAttribute('data-pic', k); out[k] = d || 'none';
        if (d) { setTimeout(function () { var n = on && g.skyPic === k && document.contains(g) ? paint(g) : ''; if (n && n.length !== d.length) { later(g, k, n); } }, 1800); }
    }
    /* a picture that is ready after its place on the screen was sent */
    function later(g, k, d) { if (on && g.skyPic === k) { urls[k] = d; dirty = true; hurry(0); } }
    /* A big part of the screen is sent in pieces, so that a clock or a bar that moves does not send everything around it again. Drawings (svg) stay whole */
    function parts(e) {
        if (e.skyBig === undefined) { e.skyBig = 0; } if (e.skyBig < 9000 || e.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !e.children.length || e.children.length > 80) { return false; }
        for (var i = 0; i < e.childNodes.length; i++) { var n = e.childNodes[i]; if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { return false; } if (/^(canvas|img|br)$/i.test(n.nodeName)) { return false; } } return true;
    }
    function walk(e, path, now, out, all) {
        var d = o.depth(e), h, n; if (!all && e.skyT !== turn - 1 && e.skyAt === path && e.skyD0 === d && sent[path] !== undefined) { keep.push(path); return; } e.skyAt = path; e.skyD0 = d;
        if (d === 2 && parts(e)) { d = 1; }
        if (d === 2) { pictures(e, out.pics); h = html(e); e.skyBig = h.length; if (parts(e)) { d = 1; h = e.cloneNode(false).outerHTML; } } else { h = e.cloneNode(false).outerHTML; } n = d === 1 ? e.children.length : 0;
        now[path] = 1; if (sent[path] !== h + d + (n || '')) { sent[path] = h + d + (n || ''); out.parts.push([path, d, h, n]); }
        if (d === 1) { each(e.children, function (c, i) { walk(c, path + '.' + i, now, out, all); }); }
    }
    var keep = [];
    function find(path) { var e = o.root(), p = path.split('.'), i; for (i = 1; e && i < p.length; i++) { e = e.children[+p[i]]; } return e; }
    function where(e) { var r = o.root(), p = []; while (e && e !== r) { p.unshift([].indexOf.call(e.parentNode.children, e)); e = e.parentNode; } return e ? ['0'].concat(p).join('.') : ''; }
    /* at most about ten times a second, and at once after a touch */
    function hurry(ms) { if (!on) { return; } ms = Math.max(ms, ms ? 85 - (Date.now() - last) : 0); if (soon && soon.at <= Date.now() + ms) { return; } if (soon) { clearTimeout(soon.t); } soon = { at: Date.now() + ms, t: setTimeout(function () { soon = null; push(); }, ms) }; }
    function show(n) { if (!on || n !== round) { return; } if (Date.now() - late > 950) { dirty = true; push(); } setTimeout(function () { show(n); }, 1000); }
    function push() {
        if (!on || busy || !dirty) { return; }
        dirty = false; last = late = Date.now(); turn++; keep = []; var r = o.root(), out = { parts: [], pics: urls }, now = {}, sc = [], m, k, all = !eye || late - whole > 6000; urls = {}; if (!r) { return; } if (all) { whole = late; }
        try { walk(r, '0', now, out, all); } catch (e) { return; }
        for (k in sent) { if (!now[k] && !keep.some(function (p) { return k === p || k.indexOf(p + '.') === 0; })) { delete sent[k]; } }
        each(r.querySelectorAll('.scroll,.x-scroll,.x-list'), function (e) { var p; if (!e.clientHeight) { return; } p = where(e); if ((tops[p] || 0) !== e.scrollTop) { tops[p] = e.scrollTop; sc.push([p, e.scrollTop]); } });
        if (all) { css = []; each(document.querySelectorAll('link[rel=stylesheet]'), function (l) { css.push(l.getAttribute('href')); }); each(document.querySelectorAll('style'), function (s) { css.push('*' + s.textContent); }); }
        m = JSON.stringify({ v: 2, w: r.clientWidth, h: r.clientHeight, pen: !!o.pen(), css: css }); if (m === meta && !out.parts.length && !sc.length && !Object.keys(out.pics).length) { return; }
        busy = true; post('/push', { full: full, meta: m === meta ? null : JSON.parse(m), parts: out.parts, pics: out.pics, scroll: sc }, 8000, function (a) {
            busy = false; full = false; meta = m; if (!a || a.again) { restart(); hurry(a ? 0 : 1000); } else if (!a.watching) { look(false); } else if (dirty) { hurry(15); }
        });
    }
    var css = [];
    /* what is touched there */
    var hold = null, mine = false;
    function mouse(t, e, x, y) {
        var v; try { v = new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: t === 'mouseup' || t === 'click' ? 0 : 1 }); } catch (q) { v = document.createEvent('MouseEvents'); v.initMouseEvent(t, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null); }
        mine = true; try { e.dispatchEvent(v); } finally { mine = false; }
    }
    /* The PC's mouse rests somewhere on the cockpit's tablet and keeps reporting it. While a finger is down that would pull every line and map
       to it, so it is not heard then. Pressing its button ends a finger that was forgotten */
    var GUARD = ['mousemove', 'mouseover', 'mouseout', 'mouseenter', 'mouseleave', 'mouseup', 'mousedown', 'click'], ears = false;
    function hush(e) { if (mine || !hold) { return; } if (e.type === 'mousedown' && Date.now() - hold.t > 1500) { act(['up', hold.lx, hold.ly, false]); return; } e.stopImmediatePropagation(); e.preventDefault(); }
    function guard(v) { if (v === ears) { return; } ears = v; each(GUARD, function (t) { window[v ? 'addEventListener' : 'removeEventListener'](t, hush, true); }); each(['input', 'change', 'scroll'], function (t) { document[v ? 'addEventListener' : 'removeEventListener'](t, typed, true); }); }
    function typed(e) { if (e.type !== 'scroll') { mark(e.target); } dirty = true; hurry(15); }
    function wheel(e, x, y, d) { var v; try { v = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: d }); } catch (q) { v = document.createEvent('Event'); v.initEvent('wheel', true, true); v.deltaY = d; v.clientX = x; v.clientY = y; } e.dispatchEvent(v); }
    /* What was touched must still be there. The page may have moved a little while the finger came down, so when the place holds something else,
       the same button is looked for. Only when it is really gone, nothing is pressed */
    var KEYS = ['data-act', 'data-tile', 'data-at', 'data-nav', 'data-drag', 'data-slide', 'data-box', 'id'];
    function name(e) { var r = o.root(), i; for (; e && e !== r && e.getAttribute; e = e.parentNode) { for (i = 0; i < KEYS.length; i++) { if (e.getAttribute(KEYS[i])) { return KEYS[i] + '=' + e.getAttribute(KEYS[i]) + '|' + (e.getAttribute('data-a') || ''); } } } return ''; }
    function aim(q) {
        var e, n = q[4], b, x, y, k, best = null; b = o.root().getBoundingClientRect(); x = b.left + q[5]; y = b.top + q[6]; e = document.elementFromPoint(x, y); if (e && o.root().contains(e) && name(e) === n) { return { e: e, x: x, y: y }; }
        e = find(q[1]); if (e && name(e) === n) { b = e.getBoundingClientRect(); if (b.width) { return { e: e, x: b.left + b.width * q[2], y: b.top + b.height * q[3] }; } } if (!n) { return null; }
        k = n.split('='); each(o.root().querySelectorAll('[' + k[0] + ']'), function (c) { if (name(c) !== n) { return; } var r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x) + Math.abs(r.top + r.height / 2 - y); if (r.width && (!best || d < best.d)) { best = { e: c, x: r.left + r.width / 2, y: r.top + r.height / 2, d: d }; } }); return best;
    }
    /* how far the picture under the finger has moved, so the real tablet knows what it still has to add */
    function told(x, y) { if (!hold || !hold.s) { return; } if (o.redraw) { try { o.redraw(hold.s); } catch (e) { /* none */ } } hold.s.setAttribute('data-far', hold.id + ',' + x + ',' + y); mark(hold.s); }
    function act(q) {
        var e, b, x, y; dirty = true;
        if (q[0] === 'scroll') { e = find(q[1]); if (e) { e.scrollTop = q[2]; tops[q[1]] = e.scrollTop; if (o.scrolled) { o.scrolled(e); } } return; }
        if (q[0] === 'move' || q[0] === 'up') {
            if (!hold) { return; } hold.t = Date.now(); hold.lx = q[1]; hold.ly = q[2]; x = hold.x + q[1]; y = hold.y + q[2]; b = document.elementFromPoint(x, y); b = b && o.root().contains(b) ? b : hold.e; if (!document.contains(hold.e)) { hold.e = b; }
            if (q[0] === 'move') { mouse('mousemove', b, x, y); told(q[1], q[2]); return; } e = hold; b = Math.abs(q[1]) + Math.abs(q[2]) < 12 ? e.e : b; if (Math.abs(q[1]) + Math.abs(q[2]) >= 12) { mouse('mousemove', b, x, y); } mouse('mouseup', b, x, y); told(q[1], q[2]); if (q[3]) { mouse('click', b, x, y); } hold = null; return;
        }
        if (hold) { act(['up', hold.lx, hold.ly, false]); } b = aim(q); if (!b) { return; } e = b.e; x = b.x; y = b.y;
        if (q[0] === 'tap') { hold = { t: Date.now(), lx: 0, ly: 0 }; mouse('mousedown', e, x, y); mouse('mouseup', e, x, y); mouse('click', e, x, y); hold = null; } else if (q[0] === 'down') { hold = { e: e, x: x, y: y, lx: 0, ly: 0, t: Date.now(), id: q[7], s: o.slide ? o.slide(e) : null }; each(o.root().querySelectorAll('[data-far]'), function (c) { c.removeAttribute('data-far'); }); mouse('mousedown', e, x, y); } else if (q[0] === 'wheel') { wheel(e, x, y, q[7]); }
    }
    /* moves that came together count as one, except when a line is drawn */
    function take(l) { l = l || []; each(l, function (q, i) { var n = l[i + 1]; if (q[0] === 'move' && n && (n[0] === 'move' || n[0] === 'up') && hold && hold.s) { return; } try { act(q); } catch (e) { /* the next one */ } }); if (l.length) { hurry(0); } }
    function touch(n) {
        if (!on || n !== round) { return; }
        post('/wait', {}, 16000, function (r) { if (r) { take(r.events); } setTimeout(function () { touch(n); }, r ? 0 : 1000); });
    }
    setTimeout(hello, 3000); var asked = 0;
    /* for the page with the QR code: off, wait, gone, ready or on */
    return { state: function () { var n = Date.now(), L = window.SKYSLATE_LINK; if (!L || !L.key) { return 'off'; } if (n - asked > 5000 && !info.seen) { clearTimeout(helloT); hello(); } asked = n; return info.up === null ? 'wait' : !info.up ? 'gone' : info.old ? 'old' : info.seen ? 'on' : info.urls.length ? 'ready' : 'wait'; }, urls: function () { return info.urls; } };
}
/* the words for that page, the same in every aircraft: headline and text */
var SKYFAR = {
    off: ['Switch it on once on your PC', 'Open SkySlate on your PC, choose Settings, and switch on Your real tablet. Then restart your flight. After that, the code is always here.'],
    wait: ['Getting the address', 'One moment.'],
    gone: ['SkySlate is not running on your PC', 'Open the SkySlate app on your PC. The code appears here by itself.'],
    old: ['Update the SkySlate app on your PC', 'It is older than this tablet. Open it on your PC and update it, then come back here.'],
    ready: ['Scan this code with your tablet', 'Use the camera of your Android tablet, iPad or phone, on the same Wi-Fi as your PC. Then tap the page once, so it fills the screen.'],
    on: ['Your tablet is connected', 'Everything you do on one shows on the other. To add another tablet or phone, scan the code with it.']
};
