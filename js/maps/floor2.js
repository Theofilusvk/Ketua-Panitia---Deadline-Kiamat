(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { V3, FH } = KP.Utils;

  const Floor2 = {};

  /* ---------- Slicing peta #4: Lantai 2 (Auditorium) ----------
     Panggung + ramp, layar LED, tirai & speaker, truss lampu bola,
     beam sorot, podium, kursi penonton, meja VIP/juri. */
  function build(ctx) {
    const {
      MAT, M, scene, addGeo, B, C, solid, collide, sign, flat, ramp,
      plant, table, chair, poster, dispenser, medkit, cardStack, textTexture, makeCanvas, canvasTex, seats,
      barrel, torchWall, pennants
    } = ctx;

    /* Floor 2 */
    const SY = FH + 0.8;
    B(MAT.wood, 0, FH + 0.4, -12, 18, 0.8, 6);
    B(MAT.red, 0, FH + 0.4, -8.98, 18, 0.7, 0.06);
    flat(-9, 9, -15, -9, SY);
    for (const x of [-8, 8]) {
      ramp(x - 1, x + 1, -7.4, -9, FH, SY);
      for (let i = 0; i < 4; i++) B(MAT.wood, x, FH + 0.1 * (i + 1), -7.6 - i * 0.4, 2, 0.2 * (i + 1), 0.4);
    }

    const [ledCanvas, ledCtx] = makeCanvas(1024, 384);
    const ledTex = canvasTex(ledCanvas);
    B(MAT.dark, 0, FH + 2.8, -14.9, 12.6, 3.9, 0.15);
    sign(ledTex, 0, FH + 2.8, -14.8, 12, 3.5);

    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) C(i % 2 ? M(0x7a0f2a) : M(0x9c1736), s * (6.8 + i * 0.38), FH + 2.7, -14.65 + (i % 2) * 0.1, 0.46, 3.9);
      C(MAT.metal, s * 8.7, FH + 2.8, -9.5, 0.2, 4);
      B(MAT.dark, s * 8.2, SY + 0.7, -10.2, 0.9, 1.4, 0.8);
      C(MAT.metal, s * 8.2, SY + 0.5, -9.78, 0.55, 0.06, { rx: Math.PI / 2 });
      C(MAT.metal, s * 8.2, SY + 1.05, -9.78, 0.3, 0.06, { rx: Math.PI / 2 });
      collide(s * 8.2 - 0.45, s * 8.2 + 0.45, -10.6, -9.8, SY, SY + 1.5);
    }

    const bulbs = [];
    B(MAT.metal, 0, FH + 4.5, -9.5, 17.6, 0.18, 0.18);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(i / 10, 1, 0.6) }));
      m.position.set(-7.6 + i * 1.69, FH + 4.28, -9.5);
      scene.add(m);
      bulbs.push(m);
    }

    const beams = [-6, -2, 2, 6].map((x, i) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(1.3, 3.5, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: [0xff2f92, 0x2fd8ff, 0xffd02f, 0x8a4dff][i], transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
      );
      m.position.set(x, FH + 2.55, -10.2);
      scene.add(m);
      return m;
    });

    const PODIUM_POS = V3(-3, SY, -10.2);
    solid(MAT.brown, -3, SY + 0.6, -10.2, 1, 1.2, 0.6); B(MAT.yellow, -3, SY + 0.7, -9.88, 0.6, 0.5, 0.04);
    C(MAT.dark, -3, SY + 1.4, -10.1, 0.04, 0.45, { rx: 0.4 }); addGeo('ball', MAT.dark, -3, SY + 1.65, -10.0, 0.15, 0.15, 0.15);
    for (const x of [-5.5, 5.5]) plant(x, SY, -13.8, 0.8);

    for (let r = 0; r < 6; r++) {
      const z = -1.6 + r * 2;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const x = side * (2 + i * 1.35);
          chair(x, FH, z, r % 2 ? MAT.blue : MAT.purple);
          seats.push({ x, z });
        }
        const a = side * 1.65, b = side * 7.75;
        collide(Math.min(a, b), Math.max(a, b), z - 0.3, z + 0.38, FH, FH + 1.1);
      }
    }
    B(M(0xd4a017), 0, FH + 0.008, 3, 2.2, 0.012, 18, { cast: false });
    table(6.2, FH, -5, 4.6, 1, MAT.red);
    sign(textTexture([['★ TAMU VIP & JURI ★', 54, '#ffd23f']], { w: 512, h: 110, bg: '#6e0f22' }), 6.2, FH + 0.55, -4.47, 3.8, 0.75);
    for (let i = 0; i < 3; i++) {
      chair(4.7 + i * 1.5, FH, -6.1, MAT.red);
      B(MAT.white, 4.7 + i * 1.5, FH + 1.08, -5, 0.4, 0.22, 0.06);
      C(M(0x7fd8ff), 5.2 + i * 1.5, FH + 1.1, -4.85, 0.13, 0.28);
    }

    const DROP_POS = V3(12.5, FH, 3);
    sign(textTexture([['📦 TITIK EVAKUASI LOGISTIK', 44, '#2b1600']], { w: 640, h: 110, bg: '#ffd23f' }), 19.96, FH + 3.9, 10.5, 3.8, 0.65, -Math.PI / 2);
    for (const p of [[-13.5, 13.8], [13.5, 13.8], [-13.5, -13.8], [13.5, -13.8], [19, 9], [10.5, -9]]) plant(p[0], FH, p[1], 1.15);
    dispenser(8, FH, 14.4); dispenser(-13, FH, -9);
    torchWall(-19.8, FH + 2.7, 2.7, Math.PI / 2); torchWall(19.8, FH + 2.7, 2.7, -Math.PI / 2);
    pennants(-8.4, FH + 4.45, -9.35, 8.4, -9.35, 12, [0xff2f92, 0x2fd8ff, 0xffd02f, 0x8a4dff]);
    barrel(9.2, FH, -6.5, 1);
    medkit(-13, FH, 4);
    [0, 1, 2, 3].forEach((p, i) => poster(p, -9 + i * 6, FH + 2.4, 14.96, Math.PI));
    poster(4, -19.96, FH + 2.4, -9, Math.PI / 2); poster(5, -19.96, FH + 2.4, 11.5, Math.PI / 2); poster(1, 19.96, FH + 2.4, -10, -Math.PI / 2);
    sign(textTexture([['MAIN AUDITORIUM', 64, '#ffd23f']], { w: 512, h: 110 }), -12, FH + 3.6, -14.96, 4.4, 0.95);
    sign(textTexture([['HARAP TENANG', 60]], { w: 512, h: 110, bg: '#0f6c62' }), 12, FH + 3.6, -14.96, 4, 0.86);
    cardStack(-12, FH, 12.5, 2);

    ctx.out.SY = SY;
    ctx.out.ledCanvas = ledCanvas;
    ctx.out.ledCtx = ledCtx;
    ctx.out.ledTex = ledTex;
    ctx.out.bulbs = bulbs;
    ctx.out.beams = beams;
    ctx.out.PODIUM_POS = PODIUM_POS;
    ctx.out.DROP_POS = DROP_POS;
  }

  Floor2.build = build;
  KP.WorldMaps = KP.WorldMaps || {};
  KP.WorldMaps.floor2 = Floor2;
})();