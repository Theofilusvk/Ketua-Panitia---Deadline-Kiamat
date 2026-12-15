(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { V3 } = KP.Utils;

  const Outdoor = {};

  /* ---------- Slicing peta #2: kampus outdoor ----------
     Tanah & jalan berlapis, plaza + air mancur, bangku, parkir panitia,
     taman + food truck katering cadangan, gerbang kampus, pagar hedge,
     pohon, lampu jalan, Pos P3K outdoor, dan titik konten opsional. */
  function build(ctx) {
    const {
      MAT, M, scene, addGeo, B, C, solid, collide, sign, flat, table, medkit, textTexture,
      barrel, chest, torchWall, pennants
    } = ctx;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), M(0x528f4e));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.14;
    ground.receiveShadow = true;
    scene.add(ground);

    // Outdoor walkable campus (-70..70, -54..74) with layered Y elevations to prevent Z-fighting
    flat(-70, 70, -54, 74, 0);
    const outO = { cast: false, floor: 0 };
    const roadMat = M(0x323642);
    const curbMat = M(0xb4b8c4);
    const grassPatchMat = M(0x4a8646);

    // Layer 1 (top = -0.026): West & East ring roads
    B(roadMat, -39, -0.076, -0.5, 10, 0.1, 68, outO);
    B(roadMat, 39, -0.076, -0.5, 10, 0.1, 68, outO);
    // Layer 2 (top = -0.018): Main east-west boulevard (z: 24..34), north road, gate avenue
    B(roadMat, 0, -0.068, 29, 116, 0.1, 10, outO);
    B(roadMat, 0, -0.068, -29.5, 86, 0.1, 9, outO);
    B(roadMat, 0, -0.068, 53, 12, 0.1, 38, outO);

    // Layer 5 (top = +0.004): Dashed road markings & zebra crossing
    for (let x = -50; x <= 50; x += 6) {
      if (Math.abs(x) < 5) continue;
      B(MAT.white, x, -0.002, 29, 3, 0.012, 0.25, outO);
    }
    for (let z = 37; z <= 67; z += 5.5) B(MAT.white, 0, -0.002, z, 0.25, 0.012, 2.8, outO);
    for (let x = -3; x <= 3; x += 1.2) B(MAT.white, x, -0.002, 25.2, 0.65, 0.012, 2.2, outO);

    // Layer 4 (top = -0.006): Front courtyard (z: 15..24) & Campus Plaza Circle at (0, 0, 48)
    B(M(0x7c7b84), 0, -0.046, 19.5, 14, 0.08, 9, outO);
    const plazaMat = M(0x9a9aa6);
    C(plazaMat, 0, -0.046, 48, 22, 0.08, outO);
    C(curbMat, 0, 0.32, 48, 7.6, 0.65, { floor: 0 });
    C(M(0x2fd8ff, { transparent: true, opacity: 0.78 }), 0, 0.56, 48, 6.8, 0.12, outO);
    const fountainPts = [
      new THREE.Vector2(0.05, 0), new THREE.Vector2(1.2, 0), new THREE.Vector2(0.55, 0.9),
      new THREE.Vector2(1.9, 1.35), new THREE.Vector2(1.8, 1.55), new THREE.Vector2(0.4, 1.45),
      new THREE.Vector2(0.32, 2.45), new THREE.Vector2(1.05, 2.65), new THREE.Vector2(0.18, 3.2),
      new THREE.Vector2(0.01, 3.3)
    ];
    const fountainMesh = new THREE.Mesh(new THREE.LatheGeometry(fountainPts, 24), M(0xd8dde8));
    fountainMesh.position.set(0, 0.1, 48);
    fountainMesh.castShadow = true;
    scene.add(fountainMesh);
    collide(-3.9, 3.9, 44.1, 51.9, 0, 3.5);
    // Plaza benches
    for (const [bx, bz, w, d] of [[-7.5, 48, 0.75, 2.6], [7.5, 48, 0.75, 2.6], [0, 40.5, 2.6, 0.75], [0, 55.5, 2.6, 0.75]]) {
      solid(MAT.wood, bx, 0.35, bz, w, 0.45, d, { floor: 0 });
    }

    // Layer 3 (top = -0.012): Parking Lot ("PARKIR PANITIA") at x: 24..52, z: 8..22
    B(M(0x292d38), 37, -0.052, 15, 24, 0.08, 14, outO);
    for (let px = 27; px <= 47; px += 5) B(MAT.yellow, px, -0.002, 15, 0.18, 0.012, 9, outO);
    solid(curbMat, 37, 0.2, 8.2, 24, 0.4, 0.4, { floor: 0 });
    sign(textTexture([['PARKIR PANITIA', 58, '#ffd23f'], ['Kendaraan Siap Pakai', 32, '#fff']], { w: 512, h: 160, bg: '#1c2452' }), 37, 2.6, 8.05, 4.4, 1.4);
    C(MAT.metal, 35, 1.3, 8.1, 0.16, 2.6, { floor: 0 });
    C(MAT.metal, 39, 1.3, 8.1, 0.16, 2.6, { floor: 0 });

    // Layer 3 (top = -0.012): Outdoor Taman & Food Truck Zone ("KATERING CADANGAN") at x: -50..-24, z: 8..22
    B(grassPatchMat, -37, -0.052, 15, 24, 0.08, 14, outO);
    // Sculpted Food Truck
    const ftX = -38, ftZ = 15;
    solid(M(0xf59f00), ftX, 1.35, ftZ, 5.4, 2.2, 2.4, { floor: 0 });
    const ftCab = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 1.8, 12), M(0xffd23f));
    ftCab.rotation.z = Math.PI / 2;
    ftCab.position.set(ftX + 3.1, 1.05, ftZ);
    scene.add(ftCab);
    collide(ftX + 2.2, ftX + 4.0, ftZ - 1.1, ftZ + 1.1, 0, 2.2);
    for (const wx of [-1.7, 2.3]) for (const wz of [-1.15, 1.15]) {
      const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14), MAT.dark);
      wMesh.rotation.x = Math.PI / 2;
      wMesh.position.set(ftX + wx, 0.46, ftZ + wz);
      scene.add(wMesh);
    }
    sign(textTexture([['KATERING CADANGAN', 52, '#ffd23f'], ['Cadangan Mi & Nasi Kotak', 30]], { w: 512, h: 150, bg: '#8a0f3c' }), ftX, 2.0, ftZ + 1.22, 4.6, 1.2);
    // Picnic tables in Taman
    for (const tz of [10.5, 19.5]) table(-28, 0, tz, 3.0, 1.1, MAT.wood);

    // Campus Main Gate ("GERBANG KAMPUS UNJ") at (0, 0, 68)
    solid(M(0x28326b), -7.2, 3.0, 68, 1.8, 6.0, 1.8, { floor: 0 });
    solid(M(0x28326b), 7.2, 3.0, 68, 1.8, 6.0, 1.8, { floor: 0 });
    B(M(0x1c2452), 0, 5.6, 68, 16.5, 1.5, 1.6, { floor: 0 });
    sign(textTexture([['GERBANG KAMPUS UNJ', 54, '#ffd23f'], ['AREA FESTIVAL TERBUKA', 32]], { w: 768, h: 150, bg: '#1c2452' }), 0, 5.6, 67.15, 13, 1.3, Math.PI);
    sign(textTexture([['GERBANG KAMPUS UNJ', 54, '#ffd23f'], ['SELAMAT DATANG', 32]], { w: 768, h: 150, bg: '#1c2452' }), 0, 5.6, 68.85, 13, 1.3, 0);

    // Campus Perimeter Hedges & Colliders
    const hedgeMat = M(0x2a6e39);
    solid(hedgeMat, 0, 0.8, -54.5, 141, 1.6, 1.0, { floor: 0 });
    solid(hedgeMat, -70.5, 0.8, 10, 1.0, 1.6, 130, { floor: 0 });
    solid(hedgeMat, 70.5, 0.8, 10, 1.0, 1.6, 130, { floor: 0 });
    solid(hedgeMat, -39.5, 0.8, 74.5, 63, 1.6, 1.0, { floor: 0 });
    solid(hedgeMat, 39.5, 0.8, 74.5, 63, 1.6, 1.0, { floor: 0 });

    // Sculpted Outdoor Trees with Trunk Colliders
    const leafMats = [M(0x2f8f45), M(0x3ba654), M(0x227337)];
    const treeSpots = [
      [-26, -18], [-30, 0], [-25, 38], [-55, -18], [-55, 0], [-55, 38], [-55, 58],
      [27, -18], [31, 0], [25, 38], [56, -18], [56, 0], [56, 38], [56, 58],
      [-18, 44], [18, 44], [-18, 60], [18, 60], [-14, -44], [14, -44], [-34, -44], [34, -44]
    ];
    treeSpots.forEach(([tx, tz], i) => {
      C(MAT.brown, tx, 1.35, tz, 0.6, 2.7, { floor: 0 });
      addGeo('ball', leafMats[i % 3], tx, 3.7, tz, 3.6, 3.4, 3.6, { floor: 0 });
      addGeo('ball', leafMats[(i + 1) % 3], tx + 0.6, 4.4, tz - 0.4, 2.2, 2.2, 2.2, { floor: 0 });
      collide(tx - 0.45, tx + 0.45, tz - 0.45, tz + 0.45, 0, 3.0);
    });

    // Streetlamps
    for (const [lx, lz] of [[-12, 24], [12, 24], [-12, 34], [12, 34], [-9, 46], [9, 46], [-9, 60], [9, 60], [-32, 24], [32, 24]]) {
      C(MAT.dark, lx, 2.2, lz, 0.16, 4.4, { floor: 0 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      bulb.position.set(lx, 4.5, lz);
      scene.add(bulb);
      ctx.streetLamps.push(bulb);
      collide(lx - 0.2, lx + 0.2, lz - 0.2, lz + 0.2, 0, 3.0);
    }

    // Pos P3K outdoor (2 sisanya ditaruh slice lantai)
    medkit(-26, 0, 22);

    // Aksen ala Kay Lousberg: umbul-umbul gerbang, obor pilar, barrel & peti
    pennants(-7.0, 4.7, 67.6, 7.0, 67.6, 9, [0xffd23f, 0xff4f81, 0x38e8ff, 0x5df28a]);
    torchWall(-7.2, 3.6, 67.0, Math.PI); torchWall(7.2, 3.6, 67.0, Math.PI);
    barrel(30, 0, 20, 1.1); barrel(31, 0, 20.7, 1); chest(-33.5, 0, 17.5, 0.8);

    // Titik interaksi konten opsional kampus (dipakai main.js & minimap)
    ctx.out.SNACK_POS = V3(-38, 0, 17.6);  // depan Food Truck Katering Cadangan
    ctx.out.PHOTO_POS = V3(0, 0, 53.0);    // depan air mancur plaza
    ctx.out.GATE_POS = V3(0, 0, 66.5);     // di bawah Gerbang Kampus
  }

  Outdoor.build = build;
  KP.WorldMaps = KP.WorldMaps || {};
  KP.WorldMaps.outdoor = Outdoor;
})();