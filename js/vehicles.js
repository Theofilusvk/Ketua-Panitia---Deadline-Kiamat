(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, lerp, V3, shortestAngleDiff, anim, stopAnim } = KP.Utils;

  const Vehicles = {};
  const list = [];

  function roundedBox(w, h, d, r) {
    const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal;
    const v = V3(0, 0, 0), c = V3(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }

  function makeWheel(r, w) {
    const { M, MAT } = KP.Textures;
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), MAT.dark);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 12), MAT.metal);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 8, 6), M(0xffd23f));
    g.add(tire, rim, hub);
    return g;
  }

  function init() {
    const { scene } = KP.World;
    const { M, MAT, textTexture } = KP.Textures;

    function createVehicle(cfg) {
      const root = new THREE.Group();
      const body = new THREE.Group();
      root.add(body);
      const wheels = [];
      const steerPivots = [];
      const headLights = [];

      const addWheel = (x, y, z, r, w, front) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        const wh = makeWheel(r, w);
        pivot.add(wh);
        root.add(pivot);
        wheels.push({ mesh: wh, r });
        if (front) steerPivots.push(pivot);
      };

      const addLamp = (x, y, z, col = 0xfff4c2) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
        m.position.set(x, y, z);
        body.add(m);
        headLights.push(m);
      };

      if (cfg.kind === 'buggy') {
        // Motor Bak Tiga Roda Panitia (Viar / Tossa Operasional)
        const paint = M(0xd97706, { shininess: 40 });
        const chassis = new THREE.Mesh(roundedBox(1.15, 0.28, 2.55, 0.08), M(0x1f2430));
        chassis.position.set(0, 0.42, 0);
        chassis.castShadow = true;
        const bedFloor = new THREE.Mesh(roundedBox(1.48, 0.14, 1.45, 0.04), paint);
        bedFloor.position.set(0, 0.62, -0.58);
        bedFloor.castShadow = true;
        const bedL = new THREE.Mesh(roundedBox(0.1, 0.42, 1.45, 0.03), paint);
        bedL.position.set(-0.69, 0.86, -0.58);
        const bedR = bedL.clone();
        bedR.position.x = 0.69;
        const bedBack = new THREE.Mesh(roundedBox(1.48, 0.42, 0.1, 0.03), paint);
        bedBack.position.set(0, 0.86, -1.26);
        const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.58), MAT.box);
        cargo.position.set(0.24, 0.9, -0.78);
        const seat = new THREE.Mesh(roundedBox(0.75, 0.18, 0.62, 0.06), M(0x28304a));
        seat.position.set(-0.18, 0.78, 0.42);
        const frontShield = new THREE.Mesh(roundedBox(0.7, 0.72, 0.25, 0.08), paint);
        frontShield.position.set(0, 0.76, 1.08);
        const windshield = new THREE.Mesh(roundedBox(0.76, 0.48, 0.06, 0.02), MAT.glass);
        windshield.position.set(0, 1.32, 1.08);
        windshield.rotation.x = -0.18;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.88, 8), MAT.metal);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 1.18, 0.92);
        const badge = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.34),
          new THREE.MeshBasicMaterial({ map: textTexture([['PANITIA FEST', 58, '#ffd23f']], { w: 256, h: 90, bg: '#8a0f3c' }) })
        );
        badge.position.set(0, 0.86, -1.32);
        badge.rotation.y = Math.PI;
        body.add(chassis, bedFloor, bedL, bedR, bedBack, cargo, seat, frontShield, windshield, bar, badge);
        addLamp(0, 0.92, 1.24);
        addWheel(0, 0.32, 1.02, 0.32, 0.22, true);
        addWheel(-0.76, 0.32, -0.78, 0.32, 0.24, false);
        addWheel(0.76, 0.32, -0.78, 0.32, 0.24, false);
      } else if (cfg.kind === 'scooter') {
        // Vespa Operasional Panitia
        const paint = M(0x0d9488, { shininess: 55 });
        const rear = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), paint);
        rear.scale.set(0.85, 0.85, 1.55);
        rear.position.set(0, 0.55, -0.45);
        rear.castShadow = true;
        const deck = new THREE.Mesh(roundedBox(0.46, 0.14, 0.95, 0.05), MAT.dark);
        deck.position.set(0, 0.3, 0.08);
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.92, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9), paint);
        shield.position.set(0, 0.72, 0.52);
        shield.rotation.x = -0.22;
        const saddle = new THREE.Mesh(roundedBox(0.36, 0.16, 0.68, 0.07), M(0x6b3a1e));
        saddle.position.set(0, 0.86, -0.28);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 8), MAT.metal);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 1.24, 0.52);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 8), paint);
        stem.position.set(0, 1.0, 0.54);
        const plate = new THREE.Mesh(
          new THREE.PlaneGeometry(0.32, 0.14),
          new THREE.MeshBasicMaterial({ map: textTexture([['PANITIA', 52, '#ffd23f']], { w: 192, h: 80, bg: '#18181f' }) })
        );
        plate.position.set(0, 0.52, -1.12);
        plate.rotation.y = Math.PI;
        body.add(rear, deck, shield, saddle, bar, stem, plate);
        addLamp(0, 1.18, 0.65);
        addWheel(0, 0.28, 0.65, 0.28, 0.16, true);
        addWheel(0, 0.28, -0.68, 0.28, 0.18, false);
      } else {
        // Mobil Pikap Sewaan (open-window cab so driver sits visibly inside)
        const paint = M(0xe4572e, { shininess: 35 });
        const bed = new THREE.Mesh(roundedBox(1.85, 0.72, 2.1, 0.1), paint);
        bed.position.set(0, 0.78, -0.75);
        bed.castShadow = true;
        const cabFloor = new THREE.Mesh(roundedBox(1.8, 0.45, 1.35, 0.1), paint);
        cabFloor.position.set(0, 0.68, 0.52);
        cabFloor.castShadow = true;
        const cabSeat = new THREE.Mesh(roundedBox(1.45, 0.2, 0.75, 0.06), M(0x28304a));
        cabSeat.position.set(0, 0.92, 0.42);
        const cabBack = new THREE.Mesh(roundedBox(1.45, 0.65, 0.16, 0.05), M(0x28304a));
        cabBack.position.set(0, 1.25, 0.02);
        const cabRoof = new THREE.Mesh(roundedBox(1.72, 0.12, 1.18, 0.05), paint);
        cabRoof.position.set(0, 2.02, 0.46);
        cabRoof.castShadow = true;
        for (const [px, pz] of [[-0.74, 0.96], [0.74, 0.96], [-0.74, -0.02], [0.74, -0.02]]) {
          const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8), paint);
          pil.position.set(px, 1.46, pz);
          body.add(pil);
        }
        const hood = new THREE.Mesh(roundedBox(1.75, 0.68, 1.0, 0.16), paint);
        hood.position.set(0, 0.82, 1.48);
        const glass = new THREE.Mesh(roundedBox(1.52, 0.64, 0.08, 0.02), MAT.glass);
        glass.position.set(0, 1.44, 1.04);
        glass.rotation.x = -0.22;
        const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), MAT.box);
        cargo.position.set(0, 1.38, -0.82);
        const bumper = new THREE.Mesh(roundedBox(1.9, 0.18, 0.22, 0.06), MAT.metal);
        bumper.position.set(0, 0.44, 1.98);
        body.add(bed, cabFloor, cabSeat, cabBack, cabRoof, hood, glass, cargo, bumper);
        addLamp(-0.62, 0.74, 1.96);
        addLamp(0.62, 0.74, 1.96);
        addWheel(-0.92, 0.38, 1.28, 0.38, 0.28, true);
        addWheel(0.92, 0.38, 1.28, 0.38, 0.28, true);
        addWheel(-0.92, 0.38, -0.95, 0.38, 0.28, false);
        addWheel(0.92, 0.38, -0.95, 0.38, 0.28, false);
      }

      root.position.set(cfg.home[0], 0, cfg.home[1]);
      root.rotation.y = cfg.yaw || 0;
      scene.add(root);

      const v = {
        id: cfg.id,
        name: cfg.name,
        kind: cfg.kind,
        root,
        body,
        wheels,
        steerPivots,
        headLights,
        home: cfg.home.slice(),
        homeYaw: cfg.yaw || 0,
        pos: root.position,
        yaw: cfg.yaw || 0,
        speed: 0,
        steerAngle: 0,
        maxSpeed: cfg.maxSpeed,
        turnRate: cfg.turnRate,
        ramDmg: cfg.ramDmg,
        radius: cfg.radius,
        seatOffset: cfg.seatOffset,
        wheelSpin: 0
      };
      list.push(v);
      return v;
    }

    createVehicle({
      id: 'buggy',
      name: 'Motor Bak Panitia (Tossa)',
      kind: 'buggy',
      home: [28, 16],
      yaw: 0,
      maxSpeed: 15,
      turnRate: 2.3,
      ramDmg: 38,
      radius: 1.15,
      seatOffset: V3(-0.18, 0.26, 0.42)
    });

    createVehicle({
      id: 'scooter',
      name: 'Vespa Operasional Panitia',
      kind: 'scooter',
      home: [-9, 20],
      yaw: -Math.PI / 2,
      maxSpeed: 17.5,
      turnRate: 2.8,
      ramDmg: 28,
      radius: 0.75,
      seatOffset: V3(0, 0.35, -0.22)
    });

    createVehicle({
      id: 'pickup',
      name: 'Mobil Pikap Sewaan',
      kind: 'pickup',
      home: [40, 16],
      yaw: 0,
      maxSpeed: 13.5,
      turnRate: 1.9,
      ramDmg: 52,
      radius: 1.35,
      seatOffset: V3(-0.36, 0.38, 0.45)
    });
  }

  function vehicleBlocked(x, z, radius, ignoreV) {
    // Do not drive inside the main campus building (-20.8..20.8, -15.8..15.8)
    if (x > -20.8 - radius && x < 20.8 + radius && z > -15.8 - radius && z < 15.8 + radius) return true;
    // Stay inside outdoor campus bounds
    if (x < -69 + radius || x > 69 - radius || z < -53 + radius || z > 73 - radius) return true;
    for (const other of list) {
      if (other === ignoreV) continue;
      const minD = radius + other.radius;
      if (Math.hypot(x - other.pos.x, z - other.pos.z) < minD) return true;
    }
    return KP.World.blocked(x, z, 0.1, radius);
  }

  function enter(v) {
    const G = KP.Story.G;
    const { player } = KP.NPCs;
    if (player.carrying > 0) {
      KP.UI.toast('📦 Taruh dulu kardus yang kamu bawa sebelum naik kendaraan!');
      return;
    }
    G.vehicle = v;
    KP.Audio.mount();
    stopAnim(v.body.position);
    anim({ targets: v.body.position, y: [0, -0.09, 0], duration: 280, easing: 'easeOutElastic(1, .6)' });
    player.dist = 7.2;
    player.ch.mode = 'sit';

    // Frame camera behind the vehicle smoothly
    if (G.camMode === 'lock') {
      const targetYaw = v.yaw + Math.PI;
      const d = shortestAngleDiff(player.yaw, targetYaw);
      stopAnim(player);
      anim({ targets: player, yaw: player.yaw + d, pitch: 0.34, duration: 380, easing: 'easeOutCubic' });
    }
    KP.UI.toast(`🚗 Mengendarai ${v.name}! WASD: Gas/Belok · Shift: Turbo · Space: Klakson · E: Turun`);
  }

  function forceExit() {
    const G = KP.Story.G;
    const v = G.vehicle;
    if (!v) return;
    G.vehicle = null;
    v.speed = 0;
    KP.NPCs.player.ch.mode = 'idle';
    KP.NPCs.player.dist = 5.0;
  }

  function exit() {
    const G = KP.Story.G;
    const v = G.vehicle;
    if (!v) return;
    const { player } = KP.NPCs;
    const rightX = Math.cos(v.yaw), rightZ = -Math.sin(v.yaw);
    const candidates = [
      [v.pos.x - rightX * (v.radius + 0.8), v.pos.z - rightZ * (v.radius + 0.8)],
      [v.pos.x + rightX * (v.radius + 0.8), v.pos.z + rightZ * (v.radius + 0.8)],
      [v.pos.x - Math.sin(v.yaw) * (v.radius + 1.0), v.pos.z - Math.cos(v.yaw) * (v.radius + 1.0)],
      [v.pos.x + Math.sin(v.yaw) * (v.radius + 1.0), v.pos.z + Math.cos(v.yaw) * (v.radius + 1.0)]
    ];
    let spot = null;
    for (const [cx, cz] of candidates) {
      if (cx > -69 && cx < 69 && cz > -53 && cz < 73 && !KP.World.blocked(cx, cz, 0.1, 0.42)) {
        spot = [cx, cz];
        break;
      }
    }
    if (!spot) {
      KP.UI.toast('⚠ Area sekitar kendaraan terlalu sempit untuk turun!');
      return;
    }
    G.vehicle = null;
    v.speed *= 0.25;
    player.pos.set(spot[0], 0, spot[1]);
    player.ch.mode = 'idle';
    player.ch.playEmote('jumpPop');
    player.dist = 5.0;
    KP.Audio.dismount();
    KP.UI.toast(`🚶 Turun dari ${v.name}`);
  }

  function honk() {
    const G = KP.Story.G;
    if (!G.vehicle) return;
    KP.Audio.horn();
    anim({ targets: G.vehicle.body.scale, y: [1, 1.07, 1], duration: 260, easing: 'easeOutElastic(1, .7)' });
  }

  function update(dt) {
    const G = KP.Story.G;
    const v = G.vehicle;
    if (!v) return;
    const { player } = KP.NPCs;
    const k = G.keys;
    const dlg = KP.UI.getDlg();

    let throttle = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    let steer = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0);
    if (dlg || G.cine || G.paused || G.mode !== 'play') { throttle = 0; steer = 0; }

    const turbo = !!(k.ShiftLeft || k.ShiftRight) && throttle > 0 && (G.coffeeBuff > 0 || G.stamina > 2);
    if (turbo && G.coffeeBuff <= 0) G.stamina = Math.max(0, G.stamina - dt * 16);
    else if (!turbo) G.stamina = Math.min(100, G.stamina + dt * 14);

    const top = v.maxSpeed * (turbo ? 1.32 : 1);
    const accel = throttle > 0 ? 18 : (throttle < 0 ? 14 : 0);
    if (throttle !== 0) {
      v.speed = clamp(v.speed + throttle * accel * dt, -v.maxSpeed * 0.48, top);
    } else {
      v.speed *= Math.pow(0.18, dt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    v.steerAngle = lerp(v.steerAngle, steer * 0.45, Math.min(1, dt * 10));
    if (Math.abs(v.speed) > 0.25 && steer !== 0) {
      const dir = v.speed >= 0 ? 1 : -1;
      v.yaw += steer * v.turnRate * dir * Math.min(1, Math.abs(v.speed) / 4.5) * dt;
    }

    const vx = Math.sin(v.yaw) * v.speed * dt;
    const vz = Math.cos(v.yaw) * v.speed * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(vx, vz) / 0.2));
    for (let i = 0; i < steps; i++) {
      const nx = v.pos.x + vx / steps, nz = v.pos.z + vz / steps;
      if (!vehicleBlocked(nx, nz, v.radius, v)) {
        v.pos.x = nx; v.pos.z = nz;
      } else if (!vehicleBlocked(nx, v.pos.z, v.radius, v)) {
        v.pos.x = nx; v.speed *= 0.55;
      } else if (!vehicleBlocked(v.pos.x, nz, v.radius, v)) {
        v.pos.z = nz; v.speed *= 0.55;
      } else {
        v.speed = -v.speed * 0.25;
        break;
      }
    }

    v.root.rotation.y = v.yaw;
    v.wheelSpin += (v.speed / 0.32) * dt;
    v.wheels.forEach(w => (w.mesh.rotation.x = v.wheelSpin));
    v.steerPivots.forEach(p => (p.rotation.y = v.steerAngle));
    v.body.rotation.z = lerp(v.body.rotation.z, -v.steerAngle * Math.min(1, Math.abs(v.speed) / 10) * 0.12, Math.min(1, dt * 8));

    // Sync driver seat
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    const sx = v.seatOffset.x, syOff = v.seatOffset.y, sz = v.seatOffset.z;
    player.pos.set(v.pos.x + cy * sx + sy * sz, syOff, v.pos.z - sy * sx + cy * sz);
    player.heading = v.yaw;
    player.ch.group.position.copy(player.pos);
    player.ch.group.rotation.y = v.yaw;
    player.ch.mode = 'sit';
    player.ch.animate(dt, G.t);

    if (G.camMode === 'lock' && !G.drag && Math.abs(v.speed) > 0.6) {
      const targetYaw = v.yaw + Math.PI;
      const diff = shortestAngleDiff(player.yaw, targetYaw);
      player.yaw += diff * Math.min(1, dt * 3.2);
    }

    // Ramming hostile enemies outdoors
    if (Math.abs(v.speed) > 5.5 && KP.Combat) {
      KP.Combat.checkVehicleRam(v);
    }
  }

  function updateIdle(dt, t) {
    const G = KP.Story.G;
    const bright = G.horror || G.weather === 'storm' || G.finale;
    for (const v of list) {
      if (v !== G.vehicle && Math.abs(v.speed) > 0.05) {
        v.speed *= Math.pow(0.1, dt);
        v.wheelSpin += (v.speed / 0.32) * dt;
        v.wheels.forEach(w => (w.mesh.rotation.x = v.wheelSpin));
      }
      v.headLights.forEach(m => m.material.color.setHex(bright || v === G.vehicle ? 0xfff8cc : 0xc7c3a8));
    }
    void t;
  }

  function reset() {
    KP.Story.G.vehicle = null;
    for (const v of list) {
      v.pos.set(v.home[0], 0, v.home[1]);
      v.yaw = v.homeYaw;
      v.speed = 0;
      v.steerAngle = 0;
      v.root.rotation.y = v.homeYaw;
      v.body.position.y = 0;
      v.body.rotation.set(0, 0, 0);
      v.body.scale.set(1, 1, 1);
      v.steerPivots.forEach(p => (p.rotation.y = 0));
    }
  }

  Object.assign(Vehicles, { init, list, enter, exit, forceExit, honk, update, updateIdle, reset });
  KP.Vehicles = Vehicles;
})();
