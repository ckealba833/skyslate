/* ---------- a QR code for a short address, as an svg path ----------
 * Byte mode, error correction L, version 4 or 5, which holds up to 106 letters. One block, so no interleaving is needed. */
function skyQR(text) {
    var V = text.length <= 78 ? [33, 80, 20, 26] : text.length <= 106 ? [37, 108, 26, 30] : null, i, j, k, x, y, d = '', B = [], G = [1], E = [], L = [], n, M, F; if (!V) { return null; } n = V[0]; for (i = 0; i < text.length; i++) { if (text.charCodeAt(i) > 126) { return null; } }
    var bits = function (v, l) { for (var q = l - 1; q >= 0; q--) { d += v >> q & 1; } }; bits(4, 4); bits(text.length, 8); for (i = 0; i < text.length; i++) { bits(text.charCodeAt(i), 8); } bits(0, 4); while (d.length % 8) { d += '0'; } for (i = 0; i < d.length; i += 8) { B.push(parseInt(d.substr(i, 8), 2)); } for (i = 0; B.length < V[1]; i++) { B.push(i % 2 ? 17 : 236); }
    /* the check bytes: division in GF(256) */
    for (i = 0, x = 1; i < 255; i++) { E[i] = x; L[x] = i; x <<= 1; if (x > 255) { x ^= 285; } } var mul = function (a, b) { return a && b ? E[(L[a] + L[b]) % 255] : 0; };
    for (i = 0; i < V[2]; i++) { var N = G.concat(0); for (j = 0; j < G.length; j++) { N[j + 1] ^= mul(G[j], E[i]); } G = N; } var R = B.slice(); for (i = 0; i < V[2]; i++) { R.push(0); } for (i = 0; i < V[1]; i++) { k = R[i]; if (k) { for (j = 0; j < G.length; j++) { R[i + j] ^= mul(G[j], k); } } } B = B.concat(R.slice(V[1]));
    /* M: dark or light. F: this place has a fixed meaning */
    M = []; F = []; for (y = 0; y < n; y++) { M.push([]); F.push([]); } var put = function (r, c, v) { if (r >= 0 && c >= 0 && r < n && c < n) { M[r][c] = v ? 1 : 0; F[r][c] = 1; } };
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) { for (y = -1; y < 8; y++) { for (x = -1; x < 8; x++) { put(p[0] + y, p[1] + x, y >= 0 && y < 7 && x >= 0 && x < 7 && (y === 0 || y === 6 || x === 0 || x === 6 || (y > 1 && y < 5 && x > 1 && x < 5))); } } });
    for (i = 8; i < n - 8; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); } for (y = -2; y < 3; y++) { for (x = -2; x < 3; x++) { put(V[3] + y, V[3] + x, Math.max(Math.abs(x), Math.abs(y)) !== 1); } } put(n - 8, 8, 1);
    /* level L with mask 0 */
    var f = 0x77C4; for (i = 0; i < 15; i++) { k = f >> i & 1; if (i < 6) { put(i, 8, k); } else if (i < 8) { put(i + 1, 8, k); } else { put(n - 15 + i, 8, k); } if (i < 8) { put(8, n - 1 - i, k); } else if (i === 8) { put(8, 7, k); } else { put(8, 14 - i, k); } }
    var bit = 0, up = true; for (x = n - 1; x > 0; x -= 2) { if (x === 6) { x = 5; } for (j = 0; j < n; j++) { y = up ? n - 1 - j : j; for (k = 0; k < 2; k++) { if (!F[y][x - k]) { M[y][x - k] = (B[bit >> 3] >> (7 - (bit & 7)) & 1) ^ ((y + x - k) % 2 === 0 ? 1 : 0); bit++; } } } up = !up; }
    d = ''; for (y = 0; y < n; y++) { for (x = 0; x < n; x++) { if (M[y][x]) { for (k = x; k < n && M[y][k]; k++) { /* one line for neighbours */ } d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + (k - x) + 'v1h-' + (k - x) + 'z'; x = k; } } }
    return { n: n + 8, d: d, svg: function (z) { return '<svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" width="' + z + '" height="' + z + '" style="display:block"><path fill="#fff" d="M0 0h' + (n + 8) + 'v' + (n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>'; } };
}
