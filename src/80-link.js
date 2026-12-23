/* ---------- the screen, for the real tablet ---------- */
var FAR = {
    root: function () { return $('FullScreen'); },
    depth: function (e) {
        if (e.id === 'FullScreen' || e.id === 'sky' || e.id === 'sky-app') { return 1; }
        if (e.id === 'AppContent' || e.id === 'StatusBar') { return $('sky').classList.contains('pmdg') ? 2 : 0; }
        return e.id === 'pmdg_loading_screen' || (e.classList.contains('app') && !e.classList.contains('show')) || e.style.display === 'none' ? 0 : 2;
    },
    pen: function () { return false; },
    /* the map or chart under a finger, unless a pen is in hand */
    slide: function (e) { var m = near(e, 'data-act', $('FullScreen')) ? null : e; while (m && !(m.classList && m.classList.contains('map'))) { m = m.parentNode; } return m && m.id === 'ch-v' && SKY.apps.charts.pen ? null : m; },
    redraw: function (m) { Object.keys(MAPS).forEach(function (k) { var x = MAPS[k]; if (x.el === m && x.tm) { clearTimeout(x.tm); x.tm = null; x.draw(); } }); },
    /* the radar picture only exists in the sim, so the real tablet gets the map without it */
    watch: function (on) { SKY.far = on; Object.keys(MAPS).forEach(function (k) { if (MAPS[k].on) { MAPS[k].draw(); } }); }
};
