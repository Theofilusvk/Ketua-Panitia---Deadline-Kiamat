(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, lerp, rand, V3, FH, floorOf } = KP.Utils;

  const World = {};

  function init() {
    const T = KP.Textures;
    const { MAT, M, posterTex, makeCanvas, canvasTex, textTexture } = T;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.id = 'game';
    document.body.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fd3ff);
    scene.fog = new THREE.Fog(0x8fd3ff, 45, 130);
    const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 300);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7766, 0.72);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.55);
    sun.position.set(22, 46, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 110 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    scene.add(sun.target);

    const stageLights = [[-8, 8.8, -10, 0xff2f92], [-3, 8.8, -12, 0x2fd8ff], [3, 8.8, -12, 0xffd02f], [8, 8.8, -10, 0x8a4dff]].map(d => {
      const l = new THREE.PointLight(d[3], 0.85, 15, 1.6);
      l.position.set(d[0], d[1], d[2]);
      scene.add(l);
      return l;
    });
    const emergencyLights = [[0, 3.9, 0], [12, 8.6, 3], [-13, 13.6, -1]].map(p => {
      const l = new THREE.PointLight(0xff1515, 0, 22, 1.4);
      l.position.set(...p);
      scene.add(l);
      return l;
    });
    const fireLight = new THREE.PointLight(0xff7a18, 0, 18, 1.5);
    fireLight.position.set(13, 11.5, -11.5);
    scene.add(fireLight);
    const torch = new THREE.SpotLight(0xdbe9ff, 0, 30, 0.55, 0.55, 1.1);
    scene.add(torch);
    scene.add(torch.target);

    /* ---------- Static Geometry Batching ---------- */
    const batches = new Map();
    const colliders = [];
    const camBlockers = [];
    const GEO = {
      box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
      cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed(),
      cone: new THREE.CylinderGeometry(0.34, 0.5, 1, 12).toNonIndexed(),
      ball: new THREE.SphereGeometry(0.5, 10, 8).toNonIndexed()
    };
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

    function addGeo(type, mat, x, y, z, sx, sy, sz, o = {}) {
      const g = GEO[type].clone();
      _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
      _m.compose(V3(x, y, z), _q.setFromEuler(_e), V3(sx, sy, sz));
      g.applyMatrix4(_m);
      const s = mat.userData.uvScale;
      if (s) {
        const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
          if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s);
          else if (ax >= az) uv.setXY(i, p.getZ(i) * s, p.getY(i) * s);
          else uv.setXY(i, p.getX(i) * s, p.getY(i) * s);
        }
      }
      const cast = o.cast !== false;
      const floor = o.floor !== undefined ? o.floor : floorOf(y);
      const key = mat.uuid + '|' + floor + '|' + (cast ? 1 : 0);
      if (!batches.has(key)) batches.set(key, { mat, floor, cast, list: [] });
      batches.get(key).list.push(g);
    }

    const B = (mat, x, y, z, w, h, d, o) => addGeo('box', mat, x, y, z, w, h, d, o);
    const C = (mat, x, y, z, d, h, o) => addGeo('cyl', mat, x, y, z, d, h, d, o);

    function collide(x1, x2, z1, z2, y0, y1, cam) {
      const c = { x1, x2, z1, z2, y0, y1, on: true };
      colliders.push(c);
      if (cam) camBlockers.push(c);
      return c;
    }

    function solid(mat, x, y, z, w, h, d, o = {}) {
      B(mat, x, y, z, w, h, d, o);
      collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y - h / 2, y + h / 2, o.cam);
    }

    const staticMeshes = [];
    function buildBatches() {
      for (const b of batches.values()) {
        let n = 0;
        b.list.forEach(g => (n += g.attributes.position.count));
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        let o = 0;
        for (const g of b.list) {
          pos.set(g.attributes.position.array, o * 3);
          nor.set(g.attributes.normal.array, o * 3);
          uv.set(g.attributes.uv.array, o * 2);
          o += g.attributes.position.count;
          g.dispose();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, b.mat);
        mesh.receiveShadow = true;
        mesh.userData = { floor: b.floor, cast: b.cast };
        mesh.matrixAutoUpdate = false;
        scene.add(mesh);
        staticMeshes.push(mesh);
      }
      batches.clear();
    }

    function sign(tex, x, y, z, w, h, ry = 0, basic = true) {
      const mat = basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshPhongMaterial({ map: tex });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      scene.add(m);
      return m;
    }

    /* ---------- Heightmap & Collision ---------- */
    const surfaces = [];
    function flat(x1, x2, z1, z2, y) { surfaces.push({ x1, x2, z1, z2, y }); }
    function ramp(x1, x2, za, zb, yA, yB) {
      surfaces.push({ x1, x2, z1: Math.min(za, zb), z2: Math.max(za, zb), za, zb, yA, yB, ramp: true });
    }
    function groundHeight(x, z, curY) {
      let best = null;
      for (const s of surfaces) {
        if (x < s.x1 || x > s.x2 || z < s.z1 || z > s.z2) continue;
        const y = s.ramp ? lerp(s.yA, s.yB, (z - s.za) / (s.zb - s.za)) : s.y;
        if (y <= curY + 0.6 && (best === null || y > best)) best = y;
      }
      return best;
    }
    function blocked(x, z, y, r) {
      for (const c of colliders) {
        if (!c.on || y + 0.15 >= c.y1 || y + 1.7 <= c.y0) continue;
        const cx = clamp(x, c.x1, c.x2), cz = clamp(z, c.z1, c.z2);
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return true;
      }
      return false;
    }
    function tryMove(p, dx, dz) {
      let moved = false;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
      for (let i = 0; i < steps; i++) {
        for (const [mx, mz] of [[dx / steps, 0], [0, dz / steps]]) {
          if (!mx && !mz) continue;
          const nx = p.x + mx, nz = p.z + mz;
          const g = groundHeight(nx, nz, p.y);
          if (g === null || p.y - g > 0.65 || blocked(nx, nz, g, 0.36)) continue;
          p.x = nx; p.z = nz; p.y = g; moved = true;
        }
      }
      return moved;
    }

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

    // Layer 3 (top = -0.012): Tenda Katering & Gerobak Warung ("TENDA KATERING DARURAT") at x: -50..-24, z: 8..22
    B(grassPatchMat, -37, -0.052, 15, 24, 0.08, 14, outO);
    const ftX = -38, ftZ = 15;
    // Tenda Sarnafil & Meja Katering Panitia
    for (const [tx, tz] of [[-2.6, -1.1], [2.6, -1.1], [-2.6, 1.1], [2.6, 1.1]]) {
      C(MAT.metal, ftX + tx, 1.5, ftZ + tz, 0.1, 3.0, { floor: 0 });
    }
    const canopyMesh = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.15, 4), M(0x1d4ed8));
    canopyMesh.rotation.y = Math.PI / 4;
    canopyMesh.position.set(ftX, 3.45, ftZ);
    canopyMesh.castShadow = true;
    scene.add(canopyMesh);
    solid(M(0xd97706), ftX - 0.6, 0.55, ftZ, 4.2, 1.1, 2.0, { floor: 0 });
    B(MAT.box, ftX - 1.5, 1.4, ftZ - 0.3, 0.85, 0.6, 0.75, { floor: 0 });
    B(MAT.box, ftX - 0.4, 1.4, ftZ + 0.2, 0.85, 0.6, 0.75, { floor: 0 });
    // Gerobak Warung Kopi & Mi di samping tenda
    solid(M(0x7c4a21), ftX + 2.8, 1.05, ftZ, 1.6, 1.7, 2.0, { floor: 0 });
    sign(textTexture([['TENDA KATERING', 56, '#ffd23f'], ['Cadangan Nasi Kotak & Mi', 30]], { w: 512, h: 150, bg: '#8a0f3c' }), ftX, 2.45, ftZ + 1.25, 4.6, 1.1);
    // Meja makan taman
    for (const tz of [10.5, 19.5]) table(-28, 0, tz, 3.0, 1.1, MAT.wood);

    // Campus Main Gate ("GERBANG KAMPUS UBN") at (0, 0, 68)
    solid(M(0x28326b), -7.2, 3.0, 68, 1.8, 6.0, 1.8, { floor: 0 });
    solid(M(0x28326b), 7.2, 3.0, 68, 1.8, 6.0, 1.8, { floor: 0 });
    B(M(0x1c2452), 0, 5.6, 68, 16.5, 1.5, 1.6, { floor: 0 });
    sign(textTexture([['GERBANG KAMPUS UBN', 54, '#ffd23f'], ['AREA FESTIVAL MAHASISWA', 32]], { w: 768, h: 150, bg: '#1c2452' }), 0, 5.6, 67.15, 13, 1.3, Math.PI);
    sign(textTexture([['GERBANG KAMPUS UBN', 54, '#ffd23f'], ['SELAMAT DATANG', 32]], { w: 768, h: 150, bg: '#1c2452' }), 0, 5.6, 68.85, 13, 1.3, 0);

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
    const streetLamps = [];
    for (const [lx, lz] of [[-12, 24], [12, 24], [-12, 34], [12, 34], [-9, 46], [9, 46], [-9, 60], [9, 60], [-32, 24], [32, 24]]) {
      C(MAT.dark, lx, 2.2, lz, 0.16, 4.4, { floor: 0 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      bulb.position.set(lx, 4.5, lz);
      scene.add(bulb);
      streetLamps.push(bulb);
      collide(lx - 0.2, lx + 0.2, lz - 0.2, lz + 0.2, 0, 3.0);
    }

    // Pos P3K (Medkit Stations)
    const medkits = [];
    function medkit(x, y, z) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.9, 14), MAT.white);
      ped.position.y = 0.45;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.45), MAT.white);
      box.position.y = 1.15;
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.48), MAT.red);
      crossH.position.y = 1.15;
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.48), MAT.red);
      crossV.position.y = 1.15;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: 0x5df28a }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      g.add(ped, box, crossH, crossV, ring);
      scene.add(g);
      collide(x - 0.35, x + 0.35, z - 0.35, z + 0.35, y, y + 1.5);
      medkits.push({ pos: V3(x, y, z), cooldown: 0, mesh: g, box, ring });
    }
    medkit(-11, 0, 12);
    medkit(-13, FH, 4);
    medkit(-26, 0, 22);

    sign(textTexture([['UNIVERSITAS BAKTI NUSANTARA', 46, '#ffd23f'], ['GEDUNG SERBAGUNA', 34]], { w: 1024, h: 160, bg: '#1c2452' }), 0, 14.1, 15.62, 15, 2.35);
    sign(textTexture([['★ CAMPUS GRAND FEST ★', 68, '#fff'], ['08.00 – 17.00 WIB · AULA UBN', 38, '#ffd23f']], { w: 1024, h: 220, bg: '#9f1239', bg2: '#312e81', deco: true }), 0, 7.6, 15.63, 14, 3);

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

    /* ---------- Props & Furniture ---------- */
    function plant(x, y, z, s = 1) {
      C(M(0xb5643c), x, y + 0.3 * s, z, 0.6 * s, 0.6 * s);
      addGeo('ball', MAT.green, x, y + 0.95 * s, z, 0.9 * s, 0.8 * s, 0.9 * s);
      addGeo('ball', M(0x3fbf6a), x + 0.18 * s, y + 1.35 * s, z - 0.1 * s, 0.6 * s, 0.65 * s, 0.6 * s);
      addGeo('ball', M(0x237a41), x - 0.2 * s, y + 1.2 * s, z + 0.15 * s, 0.55 * s, 0.55 * s, 0.55 * s);
      collide(x - 0.3 * s, x + 0.3 * s, z - 0.3 * s, z + 0.3 * s, y, y + 1.2);
    }
    function table(x, y, z, w, d, cloth) {
      B(MAT.white, x, y + 0.92, z, w + 0.1, 0.07, d + 0.1);
      B(cloth, x, y + 0.47, z, w, 0.84, d);
      collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + 1);
    }
    function laptop(x, y, z, ry = 0) {
      B(MAT.dark, x, y + 0.02, z, 0.5, 0.03, 0.34, { ry });
      B(MAT.dark, x - Math.sin(ry) * 0.18, y + 0.2, z - Math.cos(ry) * 0.18, 0.5, 0.33, 0.03, { ry, rx: 0 });
      B(MAT.sky, x - Math.sin(ry) * 0.16, y + 0.2, z - Math.cos(ry) * 0.16, 0.44, 0.27, 0.012, { ry, cast: false });
    }
    function chair(x, y, z, mat) {
      B(mat, x, y + 0.5, z, 0.66, 0.1, 0.62);
      B(mat, x, y + 0.95, z + 0.3, 0.66, 0.8, 0.08);
      for (const dx of [-0.27, 0.27]) for (const dz of [-0.24, 0.24]) B(MAT.dark, x + dx, y + 0.23, z + dz, 0.06, 0.46, 0.06, { cast: false });
    }
    const dispensers = [];
    function dispenser(x, y, z) {
      B(MAT.white, x, y + 0.65, z, 0.6, 1.3, 0.55);
      C(M(0x55c4ff, { transparent: true, opacity: 0.75 }), x, y + 1.65, z, 0.48, 0.7);
      B(MAT.red, x - 0.12, y + 1.05, z + 0.3, 0.09, 0.09, 0.08);
      B(MAT.blue, x + 0.12, y + 1.05, z + 0.3, 0.09, 0.09, 0.08);
      collide(x - 0.3, x + 0.3, z - 0.3, z + 0.3, y, y + 1.9);
      dispensers.push({ pos: V3(x, y, z), ready: 0 });
    }
    function cardStack(x, y, z, rows, solidIt = true) {
      for (let r = 0; r < rows; r++) for (let i = 0; i < rows - r; i++) {
        B(MAT.box, x + (i - (rows - r - 1) / 2) * 0.78, y + 0.35 + r * 0.7, z + rand(-0.05, 0.05), 0.74, 0.68, 0.74, { ry: rand(-0.12, 0.12) });
      }
      if (solidIt) collide(x - rows * 0.39, x + rows * 0.39, z - 0.42, z + 0.42, y, y + rows * 0.7);
    }
    function poster(i, x, y, z, ry) { sign(posterTex[i % posterTex.length], x, y, z, 1.5, 2, ry); }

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

    [['DANUS RISOL & KOPI', 'Modal Nekat Laba Tipis', 0x8a5a2b, '#6b3f17'], ['MERCH & PHOTOBOOTH', 'Stiker, Pin, Totebag', 0xc2255c, '#8f1d4f'], ['EXPO UKM KAMPUS', 'Daftar Maba Bonus Gorengan', 0x0f766e, '#134e4a']].forEach((s, i) => {
      const x = -8 + i * 8, z = -12.4, m = M(s[2]);
      table(x, 0, z + 1.4, 3.8, 0.8, m);
      for (const dx of [-2, 2]) C(MAT.metal, x + dx, 1.6, z - 0.2, 0.12, 3.2);
      B(m, x, 3.35, z + 0.4, 4.6, 0.18, 2.2);
      for (let k = 0; k < 6; k++) B(k % 2 ? MAT.white : m, x - 1.9 + k * 0.76, 3.12, z + 1.52, 0.76, 0.32, 0.06);
      sign(textTexture([[s[0], 56], [s[1], 32, '#ffd23f']], { w: 512, h: 256, bg: s[3], deco: true }), x, 2.1, z - 0.2, 3.8, 1.8);
      for (let k = 0; k < 4; k++) C(MAT.white, x - 1.2 + k * 0.8, 1.1, z + 1.4, 0.2, 0.28);
    });

    cardStack(13.5, 0, -1.5, 3); cardStack(16.5, 0, 1.5, 4); cardStack(14, 0, 5.5, 2); cardStack(18.4, 0, -3.4, 2);
    sign(textTexture([['AREA KONSUMSI', 60, '#2b1600'], ['400 Porsi · Dilarang Nyomot', 30, '#8a1c1c']], { w: 512, h: 180, bg: '#ffd23f' }), 19.97, 3.6, 1, 4, 1.4, -Math.PI / 2);
    table(11, 0, -7, 3, 1, MAT.green);
    for (let i = 0; i < 7; i++) C(M(0xd9922e), 10 + i * 0.33, 1.02, -7 + rand(-0.25, 0.25), 0.28, 0.1);
    for (const p of [[-12, 13.8], [-4.2, 13.8], [4.2, 13.8], [12, 13.8], [-12, -13.8], [19, 13.8], [19, -8], [-12, -1]]) plant(p[0], 0, p[1], 1.1);
    dispenser(-9, 0, 14.4); dispenser(19.2, 0, 8);
    // Pos Jaga Satpam & Pintu Toilet Lama (1998)
    table(-6.6, 0, 13.6, 2.0, 0.9, MAT.blue);
    sign(textTexture([['POS SATPAM', 64, '#ffd23f'], ['Jaga Malam & Kunci', 30]], { w: 512, h: 150, bg: '#1d2a52' }), -6.6, 0.52, 13.12, 1.7, 0.56, Math.PI);
    B(M(0x475569), -19.95, 1.5, -10.5, 0.1, 3.0, 1.8);
    sign(textTexture([['TOILET LAMA', 54, '#ffd23f'], ['Ditutup Sejak 1998', 32]], { w: 512, h: 150, bg: '#334155' }), -19.86, 2.3, -10.5, 1.7, 0.55, Math.PI / 2);
    poster(0, -19.96, 2.4, 10, Math.PI / 2); poster(1, -19.96, 2.4, 13, Math.PI / 2);
    poster(2, -13, 2.5, -14.96, 0); poster(3, 5.9, 2.5, 14.96, Math.PI); poster(5, -6, 2.5, 14.96, Math.PI); poster(4, 19.96, 2.4, -11, -Math.PI / 2); poster(2, 19.96, 2.4, 11, -Math.PI / 2);
    for (const z of [1, -2]) { solid(MAT.purple, -6.4, 0.32, z, 2.6, 0.5, 0.9); B(MAT.purple, -6.4, 0.85, z + 0.4, 2.6, 0.7, 0.2); }
    sign(textTexture([['SELAMAT DATANG', 70, '#ffd23f'], ['PESERTA CAMPUS GRAND FEST', 38]], { w: 768, h: 180, bg: '#5f3dc4', bg2: '#c2255c' }), 0, 3.9, 14.97, 5.6, 1.3, Math.PI);
    const EXIT_POS = V3(15.5, 0, -14.2);
    B(MAT.green, 15.5, 1.6, -14.96, 2.2, 3.2, 0.12); B(MAT.metal, 15.5, 1.5, -14.86, 1.7, 0.14, 0.12);
    sign(textTexture([['PINTU DARURAT', 58]], { w: 512, h: 130, bg: '#0d8a3f' }), 15.5, 3.7, -14.9, 2.8, 0.72);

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

    const seats = [];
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
    [0, 1, 2, 3].forEach((p, i) => poster(p, -9 + i * 6, FH + 2.4, 14.96, Math.PI));
    poster(4, -19.96, FH + 2.4, -9, Math.PI / 2); poster(5, -19.96, FH + 2.4, 11.5, Math.PI / 2); poster(1, 19.96, FH + 2.4, -10, -Math.PI / 2);
    sign(textTexture([['AULA UTAMA', 64, '#ffd23f']], { w: 512, h: 110 }), -12, FH + 3.6, -14.96, 4.4, 0.95);
    sign(textTexture([['HARAP TENANG', 60]], { w: 512, h: 110, bg: '#0f6c62' }), 12, FH + 3.6, -14.96, 4, 0.86);
    B(M(0x475569), 19.95, FH + 1.5, -13.2, 0.1, 3.0, 1.6);
    sign(textTexture([['TOILET LANTAI 2', 52, '#ffd23f']], { w: 512, h: 110, bg: '#1e293b' }), 19.86, FH + 2.3, -13.2, 1.5, 0.45, -Math.PI / 2);
    cardStack(-12, FH, 12.5, 2);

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
    sign(textTexture([['LIVE · KONTROL', 68]], { w: 360, h: 140, bg: '#b51224' }), 4.4, F3 + 3.9, 8.32, 1.7, 0.7, Math.PI);

    solid(MAT.wall3, -18, F3 + 2.4, -4, 4, 4.8, 0.3, w3);
    solid(MAT.wall3, -11, F3 + 2.4, -4, 2, 4.8, 0.3, w3);
    B(MAT.wall3, -14, F3 + 4.1, -4, 4, 1.4, 0.3, w3);
    sign(textTexture([['SEKRETARIAT PANITIA', 46, '#ffd23f'], ['Posko Rundown & Konsumsi', 30]], { w: 512, h: 150, bg: '#8a1c4a' }), -14, F3 + 3.9, -3.82, 2.9, 0.84);
    table(-15, F3, -9.5, 4.2, 1.6, MAT.brown);
    for (let i = 0; i < 3; i++) { laptop(-16.3 + i * 1.3, F3 + 0.96, -9.6, 0); chair(-16.3 + i * 1.3, F3, -8, MAT.dark); }
    for (let i = 0; i < 14; i++) B(MAT.white, rand(-18, -12), F3 + 0.015 + i * 0.001, rand(-12.5, -6), 0.3, 0.008, 0.42, { ry: rand(0, 3), cast: false });
    B(MAT.white, -19.9, F3 + 2.3, -9.5, 0.1, 2, 4.6, { floor: 3 });
    sign(textTexture([['RUNDOWN v27 (BISMILLAH)', 38, '#c2255c'], ['08.00 Pembukaan Tepat', 34, '#1c2452'], ['12.00 ISHOMA (Jangan Molor)', 34, '#1c2452'], ['17.00 Tutup + Rapat Evaluasi', 34, '#1c2452']], { w: 640, h: 300, bg: '#fff', border: '#555' }), -19.83, F3 + 2.3, -9.5, 4.3, 1.9, Math.PI / 2);
    solid(MAT.metal, -19.4, F3 + 1, -13.5, 0.9, 2, 2);

    for (const z of [1.5, -0.5]) { solid(MAT.dark, 14.8, F3 + 0.55, z, 1.2, 1.1, 1.4); B(MAT.metal, 14.8, F3 + 1.13, z, 1.25, 0.08, 1.45); }
    for (let i = 0; i < 4; i++) C(MAT.metal, 19.2, F3 + 1.4, -9 - i * 0.35, 0.12, 2.8, { rz: 0.18 });
    solid(MAT.red, 10.8, F3 + 0.7, 3.2, 0.3, 0.9, 0.3);
    cardStack(18.2, F3, -13.4, 3); cardStack(-18, F3, 13, 3);
    for (const p of [[-19, 5], [-9, 5], [9, 13.8], [19, 13.8], [-12, -13.8], [19, 8]]) plant(p[0], F3, p[1]);
    dispenser(-12, F3, 14.4); dispenser(11, F3, 14.4);
    sign(textTexture([['BALKON LANTAI 3', 56, '#38e8ff'], ['Khusus Pengurus & Operator', 30]], { w: 512, h: 150 }), 0, F3 + 3.9, 8.32, 2.5, 0.7, Math.PI);
    poster(2, -19.96, F3 + 2.4, 2, Math.PI / 2); poster(5, 19.96, F3 + 2.4, 10, -Math.PI / 2); poster(0, -13, F3 + 2.4, 14.96, Math.PI); poster(3, 13.5, F3 + 2.4, 14.96, Math.PI);
    sign(textTexture([['⬇ KE LANTAI 2', 60]], { w: 512, h: 130, bg: '#7a2048' }), 19.96, F3 + 3.4, -9, 3, 0.76, -Math.PI / 2);

    buildBatches();

    Object.assign(World, {
      renderer, scene, camera,
      getPixelRatio: () => pixelRatio,
      setPixelRatio(v) { pixelRatio = v; renderer.setPixelRatio(v); renderer.setSize(window.innerWidth, window.innerHeight); },
      hemi, sun, stageLights, emergencyLights, fireLight, torch,
      roofMat, roofPatch, doors, ctrlDoor, doorCollider,
      ledCanvas, ledCtx, ledTex, bulbs, beams, eqBars,
      seats, dispensers, medkits, streetLamps, staticMeshes, camBlockers, colliders,
      collide, blocked, groundHeight, tryMove,
      EXIT_POS, PODIUM_POS, DROP_POS, DOOR_POS, SY, F3
    });
  }

  World.init = init;
  KP.World = World;
})();
