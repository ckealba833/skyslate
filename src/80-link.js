/* ---------- the screen, for the real tablet ---------- */
var FAR = {
    root: function () { return $('FullScreen'); },
    depth: function (e) {
        if (e.id === 'FullScreen' || e.id === 'sky' || e.id === 'sky-app') { return 1; }
        if (e.id === 'AppContent' || e.id === 'StatusBar') { return $('sky').classList.contains('pmdg') ? 2 : 0; }
        return e.id === 'pmdg_loading_screen' || (e.classList.contains('app') && !e.classList.contains('show')) || e.style.display === 'none' ? 0 : 2;
    },
    pen: function () { return false; },
    /* the terrain picture only exists in the sim, so the real tablet gets the dark map under the same route */
    watch: function (on) { SKY.far = on; Object.keys(MAPS).forEach(function (k) { if (MAPS[k].on) { MAPS[k].draw(); } }); }
};
