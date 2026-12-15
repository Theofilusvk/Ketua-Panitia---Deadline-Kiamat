(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { rand, V3 } = KP.Utils;

  const Floor1 = {};

  /* ---------- Slicing peta #3: Lantai 1 (Lobby) ----------
     Karpet merah, pilar, registrasi, booth tenant, area konsumsi,
     tanaman, dispenser, poster (disebar — anti Z-fighting), EXIT darurat. */
  function build(ctx) {
    const {
      MAT, M, B, C, solid, sign,
      plant, table, laptop, chair, dispenser, cardStack, poster, medkit, textTexture,
      barrel, chest, torchWall
    } = ctx;

    /* Floor 1 */
    B(M(0xb02a3c), 0, 0.006, 8.5, 3.4, 0.012, 12.5, { cast: false });
    for (const x of [-9, 9]) for (const z of [-5, 7]) {
      solid(MAT.white, x, 2.4, z, 0.8, 4.8, 0.8, { cam: false });
      B(MAT.red, x, 0.5, z, 0.9, 1, 0.9);
    }
    table(7, 0, 11, 4.4, 1.1, MAT.blue); laptop(6, 0.96, 11, 0); laptop(8, 0.96, 11, 0);
    B(MAT.white, 7, 0.98, 11, 0.5, 0.05, 0.7); B(MAT.yellow, 5.2, 1.06, 11, 0.25, 0.2, 0.25);
    sign(textTexture([['REGISTRASI', 76, '#fff'], ['Antre ya, Kak!', 36, '#ffd23f']], { w: 512, h: 180, bg: '#2d5fd0' }), 7, 0.55, 11.57, 3.4, 0.78);
    chair(6, 0, 9.9, MAT.dark); chair(8, 0, 9.9, MAT.dark);

    [['KOPI BEGADANG', 'Beli 1 Sadar 2', 0x8a5a2b, '#6b3f17'], ['PULSA KILAT', 'Sinyal sampai Kuburan', 0xe23d6d, '#a81e4c'], ['BIMBEL SKRIPSI', 'Bab 1 Gratis', 0x1f9e8f, '#0f6c62']].forEach((s, i) => {
      const x = -8 + i * 8, z = -12.4, m = M(s[2]);
      table(x, 0, z + 1.4, 3.8, 0.8, m);
      for (const dx of [-2, 2]) C(MAT.metal, x + dx, 1.6, z - 0.2, 0.12, 3.2);
      B(m, x, 3.35, z + 0.4, 4.6, 0.18, 2.2);
      for (let k = 0; k < 6; k++) B(k % 2 ? MAT.white : m, x - 1.9 + k * 0.76, 3.12, z + 1.52, 0.76, 0.32, 0.06);
      sign(textTexture([[s[0], 64], [s[1], 34, '#ffd23f']], { w: 512, h: 256, bg: s[3], deco: true }), x, 2.1, z - 0.2, 3.8, 1.8);
      for (let k = 0; k < 4; k++) C(MAT.white, x - 1.2 + k * 0.8, 1.1, z + 1.4, 0.2, 0.28);
    });

    cardStack(13.5, 0, -1.5, 3); cardStack(16.5, 0, 1.5, 4); cardStack(14, 0, 5.5, 2); cardStack(18.4, 0, -3.4, 2);
    sign(textTexture([['AREA KONSUMSI', 60, '#2b1600'], ['Dilarang Nyomot Risol', 34, '#8a1c1c']], { w: 512, h: 180, bg: '#ffd23f' }), 19.97, 3.6, 1, 4, 1.4, -Math.PI / 2);
    table(11, 0, -7, 3, 1, MAT.green);
    for (let i = 0; i < 7; i++) C(M(0xd9922e), 10 + i * 0.33, 1.02, -7 + rand(-0.25, 0.25), 0.28, 0.1);
    for (const p of [[-12, 13.8], [-4.2, 13.8], [4.2, 13.8], [12, 13.8], [-12, -13.8], [19, 13.8], [19, -8], [-12, -1]]) plant(p[0], 0, p[1], 1.1);
    dispenser(-9, 0, 14.4); dispenser(19.2, 0, 8);
    torchWall(-6.2, 2.7, 14.95, Math.PI); torchWall(6.2, 2.7, 14.95, Math.PI);
    barrel(17.6, 0, -5.6, 1.1); barrel(18.3, 0, -6.5, 0.95); chest(15.6, 0, 3.6, 0.5);

    // Poster dinding: disebar menghindari tumpukan Z-fighting (dulu 5 menumpuk di z=10),
    // posisi z menghindari jendela (±11, ±5.5, 0) & anak tangga lebar (z -4..8).
    [[9, Math.PI / 2], [13.3, Math.PI / 2], [-8.2, Math.PI / 2], [-13.5, Math.PI / 2]]
      .forEach((p, i) => poster(i, -19.96, 2.4, p[0], p[1]));
    poster(4, 19.96, 2.4, -2.5, -Math.PI / 2);
    poster(0, -13, 2.5, -14.96, 0); poster(2, 5.9, 2.5, 14.96, Math.PI); poster(5, -6, 2.5, 14.96, Math.PI);
    poster(3, 19.96, 2.4, -11, -Math.PI / 2); poster(4, 19.96, 2.4, 11, -Math.PI / 2);

    for (const z of [1, -2]) { solid(MAT.purple, -6.4, 0.32, z, 2.6, 0.5, 0.9); B(MAT.purple, -6.4, 0.85, z + 0.4, 2.6, 0.7, 0.2); }
    sign(textTexture([['SELAMAT DATANG', 70, '#ffd23f'], ['PESERTA CAMPUS GRAND FEST', 38]], { w: 768, h: 180, bg: '#5f3dc4', bg2: '#c2255c' }), 0, 3.9, 14.97, 5.6, 1.3, Math.PI);

    medkit(-11, 0, 12);

    const EXIT_POS = V3(15.5, 0, -14.2);
    B(MAT.green, 15.5, 1.6, -14.96, 2.2, 3.2, 0.12); B(MAT.metal, 15.5, 1.5, -14.86, 1.7, 0.14, 0.12);
    sign(textTexture([['🚪 EXIT DARURAT', 58]], { w: 512, h: 130, bg: '#0d8a3f' }), 15.5, 3.7, -14.9, 2.8, 0.72);

    ctx.out.EXIT_POS = EXIT_POS;
  }

  Floor1.build = build;
  KP.WorldMaps = KP.WorldMaps || {};
  KP.WorldMaps.floor1 = Floor1;
})();