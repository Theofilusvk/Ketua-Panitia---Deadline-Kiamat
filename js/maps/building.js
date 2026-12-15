(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { lerp, FH, floorOf } = KP.Utils;

  const Building = {};

  /* ---------- Slicing peta #1: rangka gedung ----------
     Pelat lantai, dinding, jendela, lampu plafon, atap + roofPatch,
     papan fasad, pintu kaca depan, tangga besar/kecil, pagar pengaman,
     dan papan penunjuk arah tangga. */
  function build(ctx) {
    const {
      MAT, M, scene, camBlockers,
      B, C, solid, collide, sign, flat, ramp, textTexture
    } = ctx;

    /* ---------- Building Architecture ---------- */
    function slab(x1, x2, z1, z2, y, mat) {
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1;
      B(mat, cx, y - 0.04, cz, w, 0.08, d, { cast: false, floor: floorOf(y) });
      if (y > 0) {
        B(MAT.ceil, cx, y - 0.17, cz, w, 0.18, d, { cast: false, floor: floorOf(y) });
        camBlockers.push({ x1, x2, z1, z2, y0: y - 0.28, y1: y, on: true });
      }
      flat(x1, x2, z1, z2, y);
    }

    slab(-20, 20, -15, 15, 0, MAT.floor1);
    slab(-14.5, 20, -15, 15, FH, MAT.floor2);
    slab(-20, -14.5, -15, -4, FH, MAT.floor2);
    slab(-20, -14.5, 8, 15, FH, MAT.floor2);
    slab(-20, 16.5, 4, 15, 10, MAT.floor3);
    slab(16.5, 20, 6, 15, 10, MAT.floor3);
    slab(-20, -10, -15, 4, 10, MAT.floor3);
    slab(10, 16.5, -15, 4, 10, MAT.floor3);
    slab(16.5, 20, -15, -6, 10, MAT.floor3);

    for (let f = 0; f < 3; f++) {
      const y = f * FH + 2.5, mat = MAT['wall' + (f + 1)], o = { cam: true, cast: false, floor: f + 1 };
      solid(mat, -20.25, y, 0, 0.5, FH, 31, o);
      solid(mat, 20.25, y, 0, 0.5, FH, 31, o);
      solid(mat, 0, y, -15.25, 40, FH, 0.5, o);
      if (f === 0) {
        solid(mat, -11.5, y, 15.25, 17, FH, 0.5, o);
        solid(mat, 11.5, y, 15.25, 17, FH, 0.5, o);
        B(mat, 0, 4.25, 15.25, 6, 1.5, 0.5, o);
      } else solid(mat, 0, y, 15.25, 40, FH, 0.5, o);

      const wy = f * FH + 2.7;
      const win = (x, z, w, d, fl) => {
        B(MAT.sky, x, wy, z, w, 1.7, d, { cast: false, floor: fl });
        const horiz = w > d;
        B(MAT.white, x, wy - 0.9, z, horiz ? w + 0.2 : w + 0.08, 0.1, horiz ? d + 0.08 : d + 0.2, { cast: false, floor: fl });
        B(MAT.white, x, wy + 0.9, z, horiz ? w + 0.2 : w + 0.08, 0.1, horiz ? d + 0.08 : d + 0.2, { cast: false, floor: fl });
        B(MAT.white, x, wy, z, horiz ? 0.1 : w + 0.05, 1.75, horiz ? d + 0.05 : 0.1, { cast: false, floor: fl });
      };
      for (const z of [-11, -5.5, 0, 5.5, 11]) {
        for (const x of [-19.97, 19.97]) win(x, z, 0.04, 2.4, f + 1);
        for (const x of [-20.52, 20.52]) win(x, z, 0.04, 2.4, f + 1);
      }
      for (const x of [-16, -10, 10, 16]) { win(x, 15.52, 2.8, 0.04, f + 1); win(x, -15.52, 2.8, 0.04, f + 1); }
      B(MAT.white, 0, f * FH + FH, 15.55, 41.1, 0.25, 0.12, { cast: false, floor: f + 1 });
      B(MAT.white, 0, f * FH + FH, -15.55, 41.1, 0.25, 0.12, { cast: false, floor: f + 1 });
    }

    for (const y of [4.7, 9.7, 14.7]) {
      for (const x of [-12, -4, 4, 12]) for (const z of [-9, -1, 7]) {
        if (y < 5 && x === -12 && z < 8 && z > -4) continue;
        if (y > 5 && y < 10 && Math.abs(x) < 11 && z < 4) continue;
        if (y > 14 && x === 12 && z < -5) continue;
        B(MAT.lamp, x, y - 0.02, z, 2.4, 0.06, 0.5, { cast: false, floor: floorOf(y - 2) });
      }
    }

    const roofMat = M(0x8c3f35);
    function roofPiece(x1, x2, z1, z2) {
      B(roofMat, (x1 + x2) / 2, 15.15, (z1 + z2) / 2, x2 - x1, 0.3, z2 - z1, { cast: false, floor: 3 });
      camBlockers.push({ x1, x2, z1, z2, y0: 14.8, y1: 15.3, on: true });
    }
    roofPiece(-20.5, 10, -15.5, 15.5); roofPiece(16, 20.5, -15.5, 15.5);
    roofPiece(10, 16, -15.5, -14); roofPiece(10, 16, -9, 15.5);
    const roofPatch = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 5), roofMat);
    roofPatch.position.set(13, 15.15, -11.5);
    scene.add(roofPatch);
    for (const x of [-20.4, 20.4]) B(MAT.white, x, 15.6, 0, 0.3, 0.7, 31, { cast: false, floor: 3 });
    for (const x of [-14, -4, 4]) B(MAT.metal, x, 15.8, 4, 2.4, 1, 1.8, { cast: false, floor: 3 });

    // Papan fasad depan gedung
    sign(textTexture([['UNIVERSITAS NUSANTARA JAYA', 50, '#ffd23f'], ['GEDUNG SERBAGUNA', 34]], { w: 1024, h: 160, bg: '#1c2452' }), 0, 14.1, 15.62, 15, 2.35);
    sign(textTexture([['★ CAMPUS GRAND FEST ★', 70, '#fff'], ['08.00 – 17.00 WIB', 42, '#ffd23f']], { w: 1024, h: 220, bg: '#c2255c', bg2: '#5f3dc4', deco: true }), 0, 7.6, 15.63, 14, 3);

    // Front glass doors open automatically so indoor <-> outdoor transition is seamless
    const doors = [-1, 1].map(s => {
      const pivot = new THREE.Group();
      pivot.position.set(3 * s, 0, 15.1);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.96, 3.5, 0.08), MAT.glass); glass.position.set(-1.5 * s, 1.75, 0);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.2), MAT.metal); handle.position.set(-2.75 * s, 1.5, 0);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 0.12), MAT.metal); frame.position.set(-1.5 * s, 3.5, 0);
      const frame2 = frame.clone(); frame2.position.y = 0.12;
      pivot.add(glass, handle, frame, frame2);
      scene.add(pivot);
      return pivot;
    });

    /* ---------- Physical Stairs ---------- */
    function stairs(x1, x2, za, zb, y0, mat, trim) {
      const n = 24, run = (zb - za) / n, rise = FH / n, w = x2 - x1, cx = (x1 + x2) / 2;
      for (let i = 0; i < n; i++) {
        const top = y0 + rise * (i + 0.65), z = za + run * (i + 0.5);
        B(mat, cx, top - 0.2, z, w, 0.4, Math.abs(run) + 0.02, { floor: floorOf(y0) });
        B(trim, cx, top + 0.012, z - run * 0.42, w, 0.03, 0.09, { cast: false, floor: floorOf(y0) });
      }
      ramp(x1, x2, za, zb, y0, y0 + FH);
    }
    function handrail(x, za, zb, y0) {
      const len = Math.hypot(zb - za, FH), ang = Math.atan2(FH, Math.abs(zb - za)), dir = zb < za ? 1 : -1;
      B(MAT.metal, x, y0 + FH / 2 + 1.05, (za + zb) / 2, 0.12, 0.1, len, { rx: dir * ang, floor: floorOf(y0) });
      B(MAT.dark, x, y0 + FH / 2 - 0.05, (za + zb) / 2, 0.2, 0.45, len, { rx: dir * ang, floor: floorOf(y0) });
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        C(MAT.metal, x, y0 + FH * t + 0.55, lerp(za, zb, t), 0.08, 1.05, { floor: floorOf(y0) });
      }
    }
    function guardRail(x1, z1, x2, z2, y) {
      const horiz = Math.abs(x2 - x1) > Math.abs(z2 - z1);
      const len = horiz ? x2 - x1 : z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      B(MAT.metal, cx, y + 1.1, cz, horiz ? len : 0.14, 0.1, horiz ? 0.14 : len, { floor: floorOf(y) });
      B(MAT.glass, cx, y + 0.55, cz, horiz ? len : 0.05, 0.9, horiz ? 0.05 : len, { cast: false, floor: floorOf(y) });
      const n = Math.ceil(Math.abs(len) / 2);
      for (let i = 0; i <= n; i++) C(MAT.metal, horiz ? x1 + len * i / n : cx, y + 0.55, horiz ? cz : z1 + len * i / n, 0.09, 1.1, { floor: floorOf(y) });
      collide(cx - (horiz ? len / 2 : 0.1), cx + (horiz ? len / 2 : 0.1), cz - (horiz ? 0.1 : len / 2), cz + (horiz ? 0.1 : len / 2), y, y + 1.2);
    }

    stairs(-20, -14.5, 8, -4, 0, MAT.wood, MAT.yellow);
    handrail(-14.55, 8, -4, 0); handrail(-19.85, 8, -4, 0);
    collide(-14.65, -14.4, -4, 8, 0, 6.2);
    collide(-20, -14.5, -4.15, -3.85, 0, 4.4);
    B(MAT.dark, -17.25, 2.1, -4.05, 5.5, 4.2, 0.2, { floor: 1 });
    guardRail(-20, 8.05, -14.5, 8.05, FH);
    guardRail(-14.5, -4, -14.5, 8, FH);

    stairs(16.5, 20, 6, -6, FH, MAT.metal, MAT.red);
    handrail(16.55, 6, -6, FH); handrail(19.85, 6, -6, FH);
    collide(16.4, 16.65, -6, 6, FH, 11.2);
    collide(16.5, 20, -6.15, -5.85, FH, 9.4);
    B(MAT.dark, 18.25, 7.1, -6.05, 3.5, 4.2, 0.2, { floor: 2 });
    guardRail(16.5, 6.05, 20, 6.05, 10);
    guardRail(16.5, -6, 16.5, 6, 10);

    guardRail(-10, 4, 10, 4, 10);
    guardRail(-10, -15, -10, 4, 10);
    guardRail(10, -15, 10, 4, 10);

    sign(textTexture([['⬆ TANGGA LANTAI 2', 54, '#ffd23f'], ['Auditorium & Panggung', 34]], { w: 512, h: 160 }), -17.2, 3.9, 8.1, 3.6, 1.1);
    sign(textTexture([['⬆ TANGGA LANTAI 3', 54, '#38e8ff'], ['Ruang Kontrol & Kadiv', 34]], { w: 512, h: 160 }), 18.2, 8.9, 6.1, 3.1, 1.0);
    sign(textTexture([['⬇ KE LANTAI 1', 60, '#fff']], { w: 512, h: 130, bg: '#7a2048' }), -17.2, 7.9, -14.98, 3.4, 0.86);

    ctx.out.roofMat = roofMat;
    ctx.out.roofPatch = roofPatch;
    ctx.out.doors = doors;
  }

  Building.build = build;
  KP.WorldMaps = KP.WorldMaps || {};
  KP.WorldMaps.building = Building;
})();