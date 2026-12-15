(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { rand, V3 } = KP.Utils;

  const Floor3 = {};

  /* ---------- Slicing peta #5: Lantai 3 (Ruang Kontrol & Kadiv) ----------
     Dinding kaca ruang kontrol + pintu berkunci, meja mixing, equalizer,
     speaker, ruang kadiv + whiteboard rundown, balkon, poster & tanaman. */
  function build(ctx) {
    const {
      MAT, M, scene, addGeo, B, C, solid, collide, sign, camBlockers,
      plant, table, laptop, chair, dispenser, cardStack, poster, textTexture,
      barrel, chest, torchWall
    } = ctx;

    /* Floor 3 */
    const F3 = 10;
    const w3 = { cam: true, cast: false, floor: 3 };
    for (const x of [-7, 7]) solid(MAT.wall3, x, F3 + 2.4, 11.75, 0.3, 4.8, 6.5, w3);
    for (const s of [-1, 1]) {
      B(MAT.wall3, s * 4.1, F3 + 0.55, 8.5, 5.8, 1.1, 0.3, w3);
      B(MAT.wall3, s * 4.1, F3 + 3.9, 8.5, 5.8, 1.8, 0.3, w3);
      B(MAT.glass, s * 4.1, F3 + 2.05, 8.5, 5.8, 1.9, 0.08, { cast: false, floor: 3 });
      for (let i = 0; i <= 3; i++) B(MAT.metal, s * (1.25 + i * 1.9), F3 + 2.05, 8.5, 0.12, 1.9, 0.34, { floor: 3 });
      collide(s > 0 ? 1.2 : -7, s > 0 ? 7 : -1.2, 8.35, 8.65, F3, F3 + 4.8, true);
    }
    B(MAT.wall3, 0, F3 + 3.9, 8.5, 2.4, 1.8, 0.3, w3);
    camBlockers.push({ x1: -1.2, x2: 1.2, z1: 8.35, z2: 8.65, y0: F3 + 3, y1: F3 + 4.8, on: true });
    const doorCollider = collide(-1.2, 1.2, 8.35, 8.65, F3, F3 + 3, true);
    doorCollider.on = false;

    const ctrlDoor = new THREE.Group();
    ctrlDoor.position.set(-1.2, F3, 8.5);
    {
      const d = new THREE.Mesh(new THREE.BoxGeometry(2.36, 3, 0.14), M(0x6b4025)); d.position.set(1.2, 1.5, 0);
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), MAT.yellow); k.position.set(2.05, 1.35, -0.14);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.55), new THREE.MeshBasicMaterial({ map: textTexture([['RUANG KONTROL', 54, '#ffd23f'], ['Selain Operator DILARANG', 30]], { w: 512, h: 160, bg: '#1a1a2a' }) }));
      s.position.set(1.2, 2.2, -0.08); s.rotation.y = Math.PI;
      ctrlDoor.add(d, k, s); ctrlDoor.rotation.y = -1.75; scene.add(ctrlDoor);
    }
    const DOOR_POS = V3(0, F3, 7.7);

    table(0, F3, 11.7, 6.4, 1.3, MAT.dark);
    B(MAT.dark, 0, F3 + 1.06, 11.7, 4.2, 0.16, 1.1, { rx: 0.18 });
    for (let i = 0; i < 18; i++) {
      const x = -1.9 + i * 0.22;
      B(MAT.metal, x, F3 + 1.16, 11.65, 0.03, 0.02, 0.55, { rx: 0.18, cast: false });
      B([MAT.red, MAT.yellow, MAT.white][i % 3], x, F3 + 1.19, 11.65 + rand(-0.22, 0.22), 0.1, 0.07, 0.07, { cast: false });
      addGeo('ball', i % 2 ? MAT.green : MAT.red, x, F3 + 1.24, 12.12, 0.08, 0.08, 0.08, { cast: false });
    }
    for (const x of [-2.7, 2.7]) laptop(x, F3 + 0.96, 11.6, 0);

    const eqBars = [];
    B(MAT.dark, 0, F3 + 2.6, 14.9, 5.4, 1.9, 0.12, { floor: 3 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.33 - i * 0.02, 1, 0.55) }));
      m.position.set(-2.4 + i * 0.32, F3 + 2.6, 14.8);
      scene.add(m);
      eqBars.push(m);
    }

    for (const x of [-5.9, 5.9]) {
      solid(MAT.dark, x, F3 + 1.2, 14.2, 1.3, 2.4, 0.9);
      for (let i = 0; i < 7; i++) B(i % 2 ? MAT.green : MAT.sky, x, F3 + 0.4 + i * 0.28, 13.73, 1.0, 0.07, 0.03, { cast: false });
    }
    for (let i = 0; i < 8; i++) B(MAT.dark, rand(-5, 5), F3 + 0.025, rand(9.4, 13.5), rand(1, 2.4), 0.04, 0.06, { ry: rand(0, 3), cast: false });
    sign(textTexture([['ON AIR', 90]], { w: 320, h: 140, bg: '#b51224' }), 4.4, F3 + 3.9, 8.32, 1.6, 0.7, Math.PI);

    solid(MAT.wall3, -18, F3 + 2.4, -4, 4, 4.8, 0.3, w3);
    solid(MAT.wall3, -11, F3 + 2.4, -4, 2, 4.8, 0.3, w3);
    B(MAT.wall3, -14, F3 + 4.1, -4, 4, 1.4, 0.3, w3);
    sign(textTexture([['RUANG KADIV', 60, '#ffd23f'], ['Zona Rawan Panik', 34]], { w: 512, h: 150, bg: '#8a1c4a' }), -14, F3 + 3.9, -3.82, 2.8, 0.82);
    table(-15, F3, -9.5, 4.2, 1.6, MAT.brown);
    for (let i = 0; i < 3; i++) { laptop(-16.3 + i * 1.3, F3 + 0.96, -9.6, 0); chair(-16.3 + i * 1.3, F3, -8, MAT.dark); }
    for (let i = 0; i < 14; i++) B(MAT.white, rand(-18, -12), F3 + 0.015 + i * 0.001, rand(-12.5, -6), 0.3, 0.008, 0.42, { ry: rand(0, 3), cast: false });
    B(MAT.white, -19.9, F3 + 2.3, -9.5, 0.1, 2, 4.6, { floor: 3 });
    sign(textTexture([['RUNDOWN v27_FINAL_FIX', 40, '#c2255c'], ['08.00 Buka (semoga)', 34, '#1c2452'], ['12.00 ISHOMA / ISHOKAMI', 34, '#1c2452'], ['17.00 Selesai?? 🙏', 34, '#1c2452']], { w: 640, h: 300, bg: '#fff', border: '#555' }), -19.83, F3 + 2.3, -9.5, 4.3, 1.9, Math.PI / 2);
    solid(MAT.metal, -19.4, F3 + 1, -13.5, 0.9, 2, 2);

    for (const z of [1.5, -0.5]) { solid(MAT.dark, 14.8, F3 + 0.55, z, 1.2, 1.1, 1.4); B(MAT.metal, 14.8, F3 + 1.13, z, 1.25, 0.08, 1.45); }
    for (let i = 0; i < 4; i++) C(MAT.metal, 19.2, F3 + 1.4, -9 - i * 0.35, 0.12, 2.8, { rz: 0.18 });
    solid(MAT.red, 10.8, F3 + 0.7, 3.2, 0.3, 0.9, 0.3);
    cardStack(18.2, F3, -13.4, 3); cardStack(-18, F3, 13, 3);
    for (const p of [[-19, 5], [-9, 5], [9, 13.8], [19, 13.8], [-12, -13.8], [19, 8]]) plant(p[0], F3, p[1]);
    dispenser(-12, F3, 14.4); dispenser(11, F3, 14.4);
    torchWall(-6.85, F3 + 2.7, 11, Math.PI / 2); torchWall(6.85, F3 + 2.7, 11, -Math.PI / 2);
    chest(4.6, F3, 9.8, -0.5); barrel(-16.5, F3, 13.2, 1);
    sign(textTexture([['BALKON', 70, '#38e8ff'], ['Awas: pemandangan bikin stres', 32]], { w: 512, h: 150 }), 0, F3 + 3.9, 8.32, 2.4, 0.7, Math.PI);
    poster(2, -19.96, F3 + 2.4, 2, Math.PI / 2); poster(5, 19.96, F3 + 2.4, 10, -Math.PI / 2); poster(0, -13, F3 + 2.4, 14.96, Math.PI); poster(3, 13.5, F3 + 2.4, 14.96, Math.PI);
    sign(textTexture([['⬇ KE LANTAI 2', 60]], { w: 512, h: 130, bg: '#7a2048' }), 19.96, F3 + 3.4, -9, 3, 0.76, -Math.PI / 2);

    ctx.out.F3 = F3;
    ctx.out.DOOR_POS = DOOR_POS;
    ctx.out.ctrlDoor = ctrlDoor;
    ctx.out.doorCollider = doorCollider;
    ctx.out.eqBars = eqBars;
  }

  Floor3.build = build;
  KP.WorldMaps = KP.WorldMaps || {};
  KP.WorldMaps.floor3 = Floor3;
})();