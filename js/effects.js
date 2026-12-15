(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, lerp, rand, V3, anim, stopAnim } = KP.Utils;

  const Effects = {};

  function init() {
    const W = KP.World;
    const T = KP.Textures;
    const { scene, collide, roofMat, fireLight, ledCtx, ledTex, doors, ctrlDoor } = W;
    const { MAT, fireTex, smokeTex, foamTex, drawFace } = T;

    /* ---------- Particles ---------- */
    const particles = [];
    for (let i = 0; i < 190; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false }));
      s.visible = false;
      scene.add(s);
      particles.push({ s, life: 0, max: 1, v: V3(0, 0, 0), s0: 1, s1: 1, a: 1 });
    }
    let pIdx = 0;

    function emit(type, pos, vel, life, s0, s1, alpha = 1) {
      const p = particles[pIdx++ % particles.length];
      p.s.material.map = type === 'fire' ? fireTex : (type === 'foam' ? foamTex : smokeTex);
      p.s.material.blending = type === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending;
      p.s.position.copy(pos);
      p.v.copy(vel);
      p.life = p.max = life;
      p.s0 = s0;
      p.s1 = s1;
      p.a = alpha;
      p.s.visible = true;
    }

    function updateParticles(dt) {
      for (const p of particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; continue; }
        const k = 1 - p.life / p.max;
        p.s.position.addScaledVector(p.v, dt);
        const sc = lerp(p.s0, p.s1, k);
        p.s.scale.set(sc, sc, 1);
        p.s.material.opacity = p.a * Math.min(1, (1 - k) * 1.6);
      }
    }

    /* ---------- Meteor & Debris ---------- */
    const meteor = new THREE.Group();
    {
      const rg = new THREE.DodecahedronGeometry(1.35, 0);
      const rock = new THREE.Mesh(rg, new THREE.MeshPhongMaterial({ color: 0x4a2a1e, emissive: 0xc73c00, emissiveIntensity: 0.75, flatShading: true }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      glow.scale.set(7, 7, 1);
      meteor.add(rock, glow);
      meteor.visible = false;
      scene.add(meteor);
    }

    const METEOR_HIT = V3(13, 10.7, -11.5);
    const meteorRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), new THREE.MeshPhongMaterial({ color: 0x2b1a16, emissive: 0xa52c00, emissiveIntensity: 0.5, flatShading: true }));
    meteorRock.position.copy(METEOR_HIT);
    meteorRock.visible = false;
    scene.add(meteorRock);

    const debris = [];
    {
      const mats = [roofMat, MAT.dark, T.M(0x9a9a9a), MAT.brown];
      for (let i = 0; i < 46; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(rand(0.15, 0.7), rand(0.08, 0.3), rand(0.15, 0.8)), mats[i % 4]);
        m.visible = false;
        m.castShadow = true;
        scene.add(m);
        debris.push({ m, v: V3(0, 0, 0), spin: 0 });
      }
    }

    const fireCollider = collide(11.7, 14.3, -12.8, -10.2, 10, 12, false);
    fireCollider.on = false;
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(3.2, 28), new THREE.MeshBasicMaterial({ color: 0x0a0605, transparent: true, opacity: 0.72, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(13, 10.02, -11.5);
    scorch.visible = false;
    scene.add(scorch);

    let fireLevel = 0, fireAcc = 0;

    function spawnDebris() {
      for (const d of debris) {
        d.m.visible = true;
        d.m.position.set(METEOR_HIT.x + rand(-2, 2), rand(11, 14.5), METEOR_HIT.z + rand(-2, 2));
        d.v.set(rand(-4.5, 3.5), rand(-1, 5), rand(-2.5, 4.5));
        d.spin = rand(-7, 7);
      }
    }

    function updateDebris(dt) {
      for (const d of debris) {
        if (!d.m.visible || d.spin === 0) continue;
        d.v.y -= 14 * dt;
        d.m.position.addScaledVector(d.v, dt);
        d.m.position.x = clamp(d.m.position.x, 10.3, 16.2);
        d.m.position.z = clamp(d.m.position.z, -14.6, -4);
        d.m.rotation.x += d.spin * dt;
        d.m.rotation.z += d.spin * 0.7 * dt;
        if (d.m.position.y <= 10.1) {
          d.m.position.y = 10.1;
          d.spin = 0;
          d.m.rotation.x = 0;
          d.m.rotation.z = 0;
          d.m.rotation.y = rand(0, 3);
        }
      }
    }

    function updateFire(dt, t) {
      if (fireLevel <= 0.001) { fireLight.intensity = 0; return; }
      fireLight.intensity = fireLevel * (2.0 + Math.sin(t * 17) * 0.35 + Math.sin(t * 41) * 0.2);
      fireAcc += dt * fireLevel * 55;
      while (fireAcc > 1) {
        fireAcc--;
        const a = rand(0, 6.28), r = rand(0, 1.9) * Math.max(fireLevel, 0.4);
        const pos = V3(METEOR_HIT.x + Math.cos(a) * r, 10.15 + rand(0, 0.5), METEOR_HIT.z + Math.sin(a) * r);
        if (Math.random() < 0.72) emit('fire', pos, V3(rand(-0.3, 0.3), rand(1.2, 2.8), rand(-0.3, 0.3)), rand(0.4, 0.95), rand(0.7, 1.5), 0.15);
        else { pos.y += 1.2; emit('smoke', pos, V3(rand(-0.4, 0.4), rand(1.1, 2), rand(-0.4, 0.4)), rand(1.8, 3.2), 0.8, 3.2, 0.8); }
      }
    }

    /* ---------- Flood Water ---------- */
    const waterGeo = new THREE.PlaneGeometry(39.9, 29.9, 26, 20);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      waterGeo,
      new THREE.MeshPhongMaterial({ color: 0x2f86a6, emissive: 0x06232c, transparent: true, opacity: 0.62, shininess: 120, specular: 0xcceeff, depthWrite: false, side: THREE.DoubleSide })
    );
    water.visible = false;
    scene.add(water);

    let waterLevel = 0, waterTarget = 0, waterAcc = 0;
    function updateWater(dt, t) {
      waterLevel += clamp(waterTarget - waterLevel, -0.05 * dt, 0.055 * dt);
      water.visible = waterLevel > 0.02;
      if (!water.visible) return;
      water.position.y = waterLevel;
      waterAcc += dt;
      if (waterAcc < 0.06) return; // item 10: normal vertex dihitung lebih jarang (16 fps)
      waterAcc = 0;
      const p = waterGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        p.setY(i, Math.sin(x * 0.8 + t * 2.2) * 0.045 + Math.cos(z * 1.1 + t * 1.7) * 0.04 + Math.sin((x + z) * 2.3 + t * 3.4) * 0.015);
      }
      p.needsUpdate = true;
      waterGeo.computeVertexNormals();
    }

    function makeMarker() {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.markerTex.yellow, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      s.scale.set(0.6, 0.75, 1);
      s.renderOrder = 10;
      s.visible = false;
      scene.add(s);
      return s;
    }

    const floatBoxes = [[10.5, 5.5], [3, -4.5], [-7, 6.5], [12, -10], [-4, -6], [5, 2.5], [-11, -9], [2, 8], [15, 9]].map((p, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), MAT.box);
      m.castShadow = true;
      m.visible = false;
      scene.add(m);
      const mk = makeMarker();
      return { m, mk, home: p, phase: i * 1.7, goal: i < 3, taken: false };
    });

    function updateFloatBoxes(t) {
      for (const b of floatBoxes) {
        if (!b.m.visible) continue;
        const amp = b.goal ? 0.35 : 1.4;
        b.m.position.set(
          b.home[0] + Math.sin(t * 0.21 + b.phase) * amp,
          Math.max(waterLevel + 0.08, 0.28) + Math.sin(t * 2 + b.phase) * 0.06,
          b.home[1] + Math.cos(t * 0.17 + b.phase) * amp
        );
        b.m.rotation.set(Math.sin(t * 1.3 + b.phase) * 0.14, t * 0.12 + b.phase, Math.cos(t * 1.1 + b.phase) * 0.12);
        b.mk.position.copy(b.m.position);
        b.mk.position.y += 1.1;
      }
    }

    /* ---------- Rain & Confetti ---------- */
    const RAIN_N = 1300;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(RAIN_N * 6), rainData = [];
    for (let i = 0; i < RAIN_N; i++) {
      const k = i < 560 ? 0 : i < 720 ? 1 : i < 860 ? 2 : 3;
      const d = { k, y: Math.random(), x: 0, z: 0 };
      if (k === 0) { d.x = rand(-10, 10); d.z = rand(15.4, 26); }
      if (k === 1) { d.x = rand(-2.8, 2.8); d.z = rand(12.8, 15.4); }
      if (k === 2) { d.x = rand(10.2, 15.8); d.z = rand(-13.8, -9.2); }
      if (k === 3) {
        const side = Math.random() < 0.5 ? -1 : 1;
        if (Math.random() < 0.5) { d.x = side * rand(21, 34); d.z = rand(-28, 28); }
        else { d.x = rand(-30, 30); d.z = side * rand(17, 30); }
      }
      rainData.push(d);
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.55 }));
    rain.frustumCulled = false;
    rain.visible = false;
    scene.add(rain);
    const RAIN_RANGE = [[0, 12], [0, 3.4], [10, 19], [0, 24]];
    function updateRain(dt) {
      if (!rain.visible) return;
      for (let i = 0; i < RAIN_N; i++) {
        const d = rainData[i], r = RAIN_RANGE[d.k];
        d.y -= dt * 17 / (r[1] - r[0]);
        if (d.y < 0) d.y += 1;
        const y = lerp(r[0], r[1], d.y), o = i * 6;
        rainPos[o] = d.x; rainPos[o + 1] = y; rainPos[o + 2] = d.z;
        rainPos[o + 3] = d.x + 0.05; rainPos[o + 4] = y + 0.5; rainPos[o + 5] = d.z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    const CONF_N = 320;
    const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF_N);
    const confData = [];
    for (let i = 0; i < CONF_N; i++) {
      confData.push({ x: rand(-9, 9), y: rand(0, 5), z: rand(-13, 2), p: rand(0, 6) });
      confetti.setColorAt(i, new THREE.Color().setHSL(Math.random(), 1, 0.6));
    }
    confetti.visible = false;
    confetti.frustumCulled = false;
    scene.add(confetti);
    let confTime = 0;
    const dummy = new THREE.Object3D();
    function updateConfetti(dt, t) {
      if (confTime > 0) confTime -= dt;
      confetti.visible = confTime > 0;
      if (!confetti.visible) return;
      confData.forEach((c, i) => {
        c.y -= dt * 0.9;
        if (c.y < 0) c.y += 4.6;
        dummy.position.set(c.x + Math.sin(t + c.p) * 0.3, KP.Utils.FH + 0.1 + c.y, c.z);
        dummy.rotation.set(t * 3 + c.p, t * 2 + c.p * 2, c.p);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    }

    /* ---------- LED Screen ---------- */
    function drawLED(t) {
      const G = KP.Story.G;
      const g = ledCtx, W_ = 1024, H_ = 384;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (G.horror) {
        g.fillStyle = '#0a0004';
        g.fillRect(0, 0, W_, H_);
        for (let i = 0; i < 40; i++) {
          g.fillStyle = `rgba(${rand(80, 200) | 0},0,${rand(0, 40) | 0},${rand(0.1, 0.5)})`;
          g.fillRect(0, rand(0, H_), W_, rand(1, 9));
        }
        g.save();
        g.translate(512 + rand(-8, 8), 135);
        g.scale(0.8, 0.8);
        g.translate(-128, -128);
        drawFace(g, 'horror', {});
        g.restore();
        g.font = 'bold 58px serif';
        g.fillStyle = Math.random() < 0.15 ? '#fff' : '#d10f2a';
        g.fillText(Math.floor(t / 3) % 2 ? 'JANGAN TUTUP ACARANYA' : 'SIAPA YANG BELUM ABSEN?', 512 + rand(-5, 5), 325);
      } else {
        const h = (t * 30) % 360, gr = g.createLinearGradient(0, 0, W_, H_);
        gr.addColorStop(0, `hsl(${h},75%,32%)`);
        gr.addColorStop(1, `hsl(${(h + 90) % 360},80%,22%)`);
        g.fillStyle = gr;
        g.fillRect(0, 0, W_, H_);
        for (let i = 0; i < 24; i++) {
          const x = (i * 97 + t * 60) % W_, y = 192 + Math.sin(t * 2 + i) * 170;
          g.fillStyle = `hsla(${(h + i * 15) % 360},100%,70%,.35)`;
          g.beginPath(); g.arc(x, y, 8 + (i % 5) * 5, 0, 7); g.fill();
        }
        for (let i = 0; i < 40; i++) {
          const bh = 20 + Math.abs(Math.sin(t * 5 + i * 0.7)) * 80;
          g.fillStyle = 'rgba(255,255,255,.18)';
          g.fillRect(i * 26, H_ - bh, 18, bh);
        }
        const msg = G.led || ['CAMPUS GRAND FEST', 'Satu Malam… eh, Satu Hari Penuh Drama'];
        g.font = 'bold 82px "Trebuchet MS",sans-serif';
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(msg[0], 517, 160 + Math.sin(t * 3) * 8 + 5, 960);
        g.fillStyle = '#fff'; g.fillText(msg[0], 512, 160 + Math.sin(t * 3) * 8, 960);
        g.font = 'bold 40px "Trebuchet MS",sans-serif'; g.fillStyle = '#ffe36e'; g.fillText(msg[1], 512, 262, 940);
      }
      if (G.stage < 70) {
        g.fillStyle = '#000';
        for (let i = 0; i < Math.ceil((70 - G.stage) / 9); i++) g.fillRect((i * 283) % 900, (i * 151) % 300, 90 + (i * 37) % 90, 34 + (i * 13) % 40);
      }
      ledTex.needsUpdate = true;
    }

    /* ---------- World-Space Interaction Ring (no directional arrow trail) ---------- */
    const interactRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    interactRing.rotation.x = -Math.PI / 2;
    interactRing.visible = false;
    scene.add(interactRing);

    const ringAnimState = { scale: 1 };
    let lastInteractTarget = null;

    function updateWayfinding(playerPos, waypointPos, interactItem, visible, t) {
      void playerPos; void waypointPos;
      if (!visible || !interactItem) {
        interactRing.visible = false;
        lastInteractTarget = null;
      } else {
        interactRing.visible = true;
        if (lastInteractTarget !== interactItem.label) {
          lastInteractTarget = interactItem.label;
          stopAnim(ringAnimState);
          ringAnimState.scale = 0.55;
          anim({ targets: ringAnimState, scale: 1.05, duration: 360, easing: 'easeOutElastic(1, .65)' });
        }
        const pulse = ringAnimState.scale + Math.sin(t * 5) * 0.08;
        interactRing.scale.setScalar(pulse);
        interactRing.position.set(interactItem.pos.x, interactItem.pos.y + 0.06, interactItem.pos.z);
        interactRing.material.color.setHex(interactItem.pri === 0 ? 0xffd23f : 0x38e8ff);
      }
    }

    /* ---------- Anime.js Door Tweens ---------- */
    const doorTween = { lobby: 0, ctrl: -1.75 };
    let lastLobbyOpen = false, lastCtrlOpen = true;

    function syncDoors(lobbyOpen, ctrlOpen) {
      if (lobbyOpen !== lastLobbyOpen) {
        lastLobbyOpen = lobbyOpen;
        anim({ targets: doorTween, lobby: lobbyOpen ? 1 : 0, duration: 700, easing: 'easeOutCubic' });
      }
      if (ctrlOpen !== lastCtrlOpen) {
        lastCtrlOpen = ctrlOpen;
        anim({ targets: doorTween, ctrl: ctrlOpen ? -1.75 : 0, duration: 680, easing: ctrlOpen ? 'easeOutBounce' : 'easeOutQuad' });
      }
      doors.forEach((dr, i) => {
        dr.rotation.y = doorTween.lobby * (i === 0 ? 1.9 : -1.9);
      });
      ctrlDoor.rotation.y = doorTween.ctrl;
    }

    function resetDoorsImmediate() {
      stopAnim(doorTween);
      lastLobbyOpen = false;
      lastCtrlOpen = true;
      doorTween.lobby = 0;
      doorTween.ctrl = -1.75;
      doors.forEach(d => (d.rotation.y = 0));
      ctrlDoor.rotation.y = -1.75;
    }

    Object.assign(Effects, {
      particles, emit, updateParticles,
      meteor, METEOR_HIT, meteorRock, debris, fireCollider, scorch,
      spawnDebris, updateDebris, updateFire,
      getFireLevel: () => fireLevel,
      setFireLevel: v => { fireLevel = v; },
      water, updateWater,
      getWaterLevel: () => waterLevel,
      setWaterLevel: v => { waterLevel = v; },
      getWaterTarget: () => waterTarget,
      setWaterTarget: v => { waterTarget = v; },
      floatBoxes, updateFloatBoxes,
      rain, updateRain,
      confetti, updateConfetti,
      getConfTime: () => confTime,
      setConfTime: v => { confTime = v; },
      drawLED,
      makeMarker,
      updateWayfinding,
      syncDoors,
      resetDoorsImmediate
    });
  }

  Effects.init = init;
  KP.Effects = Effects;
})();
