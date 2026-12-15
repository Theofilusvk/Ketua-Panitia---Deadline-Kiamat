(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, lerp, rand, V3, FH, floorOf } = KP.Utils;

  const World = {};

  /* ---------- Core dunia: renderer, scene, kamera, lampu, batching, ----------
     collision/heightmap, dan pabrik prop bersama. Layout peta di-slice ke
     js/maps/*.js (building, outdoor, floor1..3) yang terdaftar di
     KP.WorldMaps dan dipanggil berurutan dari init() di bawah. */
  function init() {
    const T = KP.Textures;
    const { MAT, M, posterTex, makeCanvas, canvasTex, textTexture } = T;

    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // Pixel-art look: render di resolusi internal separuh, di-upscale dengan
    // image-rendering: pixelated (CSS) + tekstur NearestFilter.
    let resScale = 0.5;
    const applySize = () => renderer.setSize(
      Math.max(2, Math.round(window.innerWidth * resScale)),
      Math.max(2, Math.round(window.innerHeight * resScale)),
      false
    );
    applySize();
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
      applySize();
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
      tri: new THREE.CylinderGeometry(0.3, 0.42, 1, 3).toNonIndexed(),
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
    function ramp(x1, x2, za, zb, yA, yB) { surfaces.push({ x1, x2, z1: Math.min(za, zb), z2: Math.max(za, zb), za, zb, yA, yB, ramp: true }); }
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

    /* ---------- Pabrik prop bersama (dipakai slice maps) ---------- */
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

    /* ---------- Prop ala Kay Lousberg: barrel, chest, obor dinding, umbul-umbul ---------- */
    const torchFlames = [];
    function barrel(x, y, z, s = 1) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.38 * s, 0.85 * s, 12), M(0x8a5a2b));
      body.position.y = 0.42 * s;
      body.castShadow = true;
      const b1 = new THREE.Mesh(new THREE.TorusGeometry(0.36 * s, 0.035 * s, 6, 14), M(0x4a4a52));
      b1.rotation.x = Math.PI / 2; b1.position.y = 0.28 * s;
      const b2 = b1.clone(); b2.position.y = 0.6 * s;
      g.add(body, b1, b2);
      scene.add(g);
      collide(x - 0.36 * s, x + 0.36 * s, z - 0.36 * s, z + 0.36 * s, y, y + 0.85 * s);
      return g;
    }
    function chest(x, y, z, ry = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), M(0x7a4a26));
      base.position.y = 0.25; base.castShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.2, 0.64), M(0x8a5a2b));
      lid.position.y = 0.58; lid.castShadow = true;
      const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.62), M(0x4a4a52));
      band1.position.set(-0.28, 0.36, 0);
      const band2 = band1.clone(); band2.position.x = 0.28;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.06), M(0xf5c518));
      lock.position.set(0, 0.44, 0.31);
      g.add(base, lid, band1, band2, lock);
      scene.add(g);
      collide(x - 0.47, x + 0.47, z - 0.35, z + 0.35, y, y + 0.7);
      return g;
    }
    function torchWall(x, y, z, ry = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), M(0x3a3a42));
      br.position.set(0, -0.1, 0.12);
      br.rotation.x = 0.5;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.07, 0.16, 8), M(0x4a4a52));
      cup.position.set(0, 0.16, 0.24);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      flame.scale.set(0.7, 0.9, 1);
      flame.position.set(0, 0.5, 0.24);
      g.add(br, cup, flame);
      scene.add(g);
      torchFlames.push(flame);
      return g;
    }
    function pennants(x1, y, z1, x2, z2, n, cols) {
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1);
      B(MAT.dark, mx, y + 0.18, mz, len, 0.03, 0.03, { ry: Math.atan2(-(z2 - z1), x2 - x1), cast: false });
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        addGeo('tri', M(cols[i % cols.length]), lerp(x1, x2, t), y - 0.08, lerp(z1, z2, t), 0.34, 0.36, 0.34, { rx: Math.PI, cast: false });
      }
    }

    /* ---------- Rakit konteks & panggil slice peta ---------- */
    const seats = [];
    const streetLamps = [];

    const ctx = {
      KP, FH, floorOf, rand, clamp, lerp, V3,
      T, MAT, M, posterTex, makeCanvas, canvasTex, textTexture,
      scene,
      addGeo, B, C, solid, collide, sign,
      flat, ramp, camBlockers,
      plant, table, laptop, chair, dispenser, cardStack, poster, medkit,
      barrel, chest, torchWall, pennants, torchFlames,
      seats, dispensers, medkits, streetLamps,
      out: {}
    };

    KP.WorldMaps.building.build(ctx);
    KP.WorldMaps.outdoor.build(ctx);
    KP.WorldMaps.floor1.build(ctx);
    KP.WorldMaps.floor2.build(ctx);
    KP.WorldMaps.floor3.build(ctx);

    buildBatches();

    const out = ctx.out;
    Object.assign(World, {
      renderer, scene, camera, rd: 1,
      getPixelRatio: () => resScale,
      setPixelRatio(v) { resScale = v; applySize(); },
      lowerQuality(f) { resScale = Math.max(0.3, resScale * f); applySize(); },
      setRenderDistance(rd) { World.rd = rd; camera.far = 300 * rd; },
      hemi, sun, stageLights, emergencyLights, fireLight, torch, torchFlames,
      staticMeshes, camBlockers, colliders,
      collide, blocked, groundHeight, tryMove,
      roofMat: out.roofMat, roofPatch: out.roofPatch, doors: out.doors,
      streetLamps,
      ctrlDoor: out.ctrlDoor, doorCollider: out.doorCollider,
      seats, dispensers, medkits,
      ledCanvas: out.ledCanvas, ledCtx: out.ledCtx, ledTex: out.ledTex,
      bulbs: out.bulbs, beams: out.beams, eqBars: out.eqBars,
      EXIT_POS: out.EXIT_POS, PODIUM_POS: out.PODIUM_POS,
      DROP_POS: out.DROP_POS, DOOR_POS: out.DOOR_POS,
      SNACK_POS: out.SNACK_POS, PHOTO_POS: out.PHOTO_POS, GATE_POS: out.GATE_POS,
      SY: out.SY, F3: out.F3
    });
  }

  World.init = init;
  KP.World = World;
})();