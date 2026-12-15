(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, rand, V3, floorOf, anim } = KP.Utils;

  const Combat = {};
  const enemies = [];
  const shockwaves = [];

  let shockGeo = null;
  let attackCd = 0;
  let fireBurnCd = 0;
  let downDialogOpen = false;

  function makeHpSprite() {
    const [c, g] = KP.Textures.makeCanvas(128, 28);
    const tex = KP.Textures.canvasTex(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sp.scale.set(1.35, 0.3, 1);
    sp.renderOrder = 11;
    return { sp, c, g, tex };
  }

  function redrawHpBar(e) {
    const { g, tex } = e.hpBar;
    const ratio = clamp(e.hp / e.maxHp, 0, 1);
    g.clearRect(0, 0, 128, 28);
    g.fillStyle = 'rgba(10,12,24,0.85)';
    g.fillRect(2, 2, 124, 24);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 124, 24);
    g.fillStyle = ratio > 0.5 ? '#5df28a' : (ratio > 0.25 ? '#ffd23f' : '#ff4444');
    g.fillRect(6, 6, Math.round(116 * ratio), 16);
    tex.needsUpdate = true;
  }

  function makeDroneMesh() {
    const { M, MAT } = KP.Textures;
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), M(0x282d3f, { shininess: 60 }));
    core.position.y = 1.45;
    core.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    eye.position.set(0, 1.45, 0.36);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.045, 8, 24), MAT.red);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    const rotors = [];
    for (const [rx, rz] of [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.55], [0.55, -0.55]]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 14), new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
      r.rotation.x = Math.PI / 2;
      r.position.set(rx, 1.65, rz);
      g.add(r);
      rotors.push(r);
    }
    g.add(core, eye, ring);
    KP.World.scene.add(g);
    return { g, rotors };
  }

  function makeOrbMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), new THREE.MeshPhongMaterial({ color: 0x3a1008, emissive: 0xff5500, emissiveIntensity: 0.9 }));
    core.position.y = 1.25;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffb703 }));
    halo.position.y = 1.25;
    g.add(core, halo);
    KP.World.scene.add(g);
    return { g, halo };
  }

  function spawnEnemy(cfg) {
    const { Character } = KP.Modeler;
    let ch = null, drone = null, orb = null, root = null;

    if (cfg.kind === 'calo' || cfg.kind === 'shadow') {
      ch = new Character({
        style: cfg.kind === 'shadow' ? 'short' : 'cap',
        capColor: 0x1a1a22,
        shirt: cfg.kind === 'shadow' ? 0x111118 : 0x38202c,
        pants: 0x161822,
        glasses: cfg.kind !== 'shadow',
        expr: cfg.kind === 'shadow' ? 'horror' : 'angry',
        prop: cfg.kind === 'calo' ? 'wrench' : undefined
      });
      if (cfg.kind === 'shadow') ch.setGhost(true);
      root = ch.group;
    } else if (cfg.kind === 'drone') {
      drone = makeDroneMesh();
      root = drone.g;
    } else {
      orb = makeOrbMesh();
      root = orb.g;
    }

    const hpBar = makeHpSprite();
    KP.World.scene.add(hpBar.sp);

    const e = {
      id: cfg.id,
      kind: cfg.kind,
      name: cfg.name,
      ch, drone, orb, root,
      pos: root.position,
      home: cfg.home.slice(),
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      speed: cfg.speed,
      dmg: cfg.dmg,
      aggroRange: cfg.aggroRange || 16,
      attackRange: cfg.attackRange || 1.75,
      attackCd: 0,
      windup: 0,
      kb: V3(0, 0, 0),
      hitCd: 0,
      phaseMin: cfg.phaseMin || 1,
      onlyHorror: !!cfg.onlyHorror,
      campus: !!cfg.campus,
      hpBar,
      alive: true,
      respawnT: 0
    };
    e.pos.set(...cfg.home);
    root.visible = false;
    hpBar.sp.visible = false;
    redrawHpBar(e);
    enemies.push(e);
    return e;
  }

  function init() {
    shockGeo = new THREE.TorusGeometry(0.95, 0.08, 8, 28);
    spawnEnemy({ id: 'calo1', kind: 'calo', name: 'Oknum Calo Tiket', home: [12, 0, 32], maxHp: 80, speed: 3.4, dmg: 14, campus: true });
    spawnEnemy({ id: 'calo2', kind: 'calo', name: 'Pengacau Taman', home: [-28, 0, 34], maxHp: 80, speed: 3.4, dmg: 14, campus: true });
    spawnEnemy({ id: 'calo3', kind: 'calo', name: 'Preman Gerbang', home: [6, 0, 56], maxHp: 90, speed: 3.6, dmg: 15, campus: true });

    spawnEnemy({ id: 'drone1', kind: 'drone', name: 'Drone Sponsor Liar', home: [-36, 0, -10], maxHp: 60, speed: 4.3, dmg: 12, aggroRange: 19, campus: true });
    spawnEnemy({ id: 'drone2', kind: 'drone', name: 'Drone Paparazzi', home: [38, 0, -8], maxHp: 60, speed: 4.3, dmg: 12, aggroRange: 19, campus: true });

    spawnEnemy({ id: 'meteorOrb', kind: 'orb', name: 'Bara Api Meteor', home: [12, 10, -8], maxHp: 90, speed: 2.8, dmg: 16, phaseMin: 2, aggroRange: 11 });

    spawnEnemy({ id: 'shadow1', kind: 'shadow', name: 'Bayangan Lobby', home: [2, 0, -4], maxHp: 100, speed: 3.1, dmg: 17, phaseMin: 3, onlyHorror: true, aggroRange: 14 });
    spawnEnemy({ id: 'shadow2', kind: 'shadow', name: 'Bayangan Auditorium', home: [-4, 5, 4], maxHp: 100, speed: 3.1, dmg: 17, phaseMin: 3, onlyHorror: true, aggroRange: 14 });
    spawnEnemy({ id: 'shadow3', kind: 'shadow', name: 'Bayangan Balkon', home: [-6, 10, 6], maxHp: 100, speed: 3.1, dmg: 17, phaseMin: 3, onlyHorror: true, aggroRange: 14 });
  }

  function isEnemyActive(e) {
    const G = KP.Story.G;
    if (!e.alive) return false;
    if (G.prologue) return false; // H-1: gedung sepi, musuh ikut libur
    if (e.onlyHorror && !G.horror) return false;
    if (e.kind === 'orb' && (!KP.Effects.meteorRock.visible || KP.Effects.getFireLevel() <= 0.15)) return false;
    return G.phase >= e.phaseMin;
  }

  function spawnShockwave(pos, color = 0x38e8ff, maxScale = 4.6) {
    const ring = new THREE.Mesh(
      shockGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.35, pos.z);
    ring.scale.setScalar(0.3);
    KP.World.scene.add(ring);

    const state = { s: 0.3, op: 0.9 };
    const sw = { mesh: ring, state };
    shockwaves.push(sw);

    anim({
      targets: state,
      s: maxScale,
      op: 0,
      duration: 420,
      easing: 'easeOutCubic',
      update: () => {
        ring.scale.setScalar(state.s);
        ring.material.opacity = state.op;
      },
      complete: () => {
        KP.World.scene.remove(ring);
        ring.material.dispose();
        const idx = shockwaves.indexOf(sw);
        if (idx >= 0) shockwaves.splice(idx, 1);
      }
    });
  }

  function damageEnemy(e, amount, srcPos, knock = 6.5) {
    if (!e.alive) return;
    const G = KP.Story.G;
    e.hp = Math.max(0, e.hp - amount);
    redrawHpBar(e);
    KP.Audio.enemyHit();

    const dx = e.pos.x - srcPos.x;
    const dz = e.pos.z - srcPos.z;
    const dist = Math.hypot(dx, dz) || 1;
    e.kb.set((dx / dist) * knock, 0, (dz / dist) * knock);
    if (e.ch) e.ch.playEmote('hurt');

    if (e.hp <= 0) {
      e.alive = false;
      if (e.campus) G.outdoorWins = (G.outdoorWins || 0) + 1; // hitung untuk misi gerbang (item 3)
      e.respawnT = e.onlyHorror ? 9999 : 28;
      e.root.visible = false;
      e.hpBar.sp.visible = false;
      G.hype = clamp(G.hype + 6, 0, 100);
      G.sanity = clamp(G.sanity + 5, 0, 100);
      KP.Audio.good();
      KP.UI.showStatDeltas([[6, 'Hype'], [5, 'Sanity']]);
      KP.UI.toast(`💥 ${e.name} berhasil diatasi! ▲ +6 Hype`);
      spawnShockwave(e.pos, 0xffd23f, 2.5);
    }
  }

  /* Item 9: garis pandang sederhana — ray-march collider dinding agar
     serangan toa tidak tembus tembok. */
  function hasLOS(fromX, fromZ, fromY, toX, toZ) {
    const dx = toX - fromX, dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.45));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (KP.World.blocked(fromX + dx * t, fromZ + dz * t, fromY + 1.75, 0.05)) return false;
    }
    return true;
  }

  function playerAttack() {
    const G = KP.Story.G;
    if (G.mode !== 'play' || G.paused || G.cine || G.studio || KP.UI.getDlg()) return;
    if (G.vehicle) {
      KP.Vehicles.honk();
      return;
    }
    if (attackCd > 0) return;
    attackCd = 0.45;

    const { player } = KP.NPCs;
    const dmg = G.coffeeBuff > 0 ? 45 : 30;
    const range = 4.6;
    player.ch.playEmote('attack');
    KP.Audio.blast();

    const forwardPos = V3(
      player.pos.x + Math.sin(player.heading) * 1.1,
      player.pos.y,
      player.pos.z + Math.cos(player.heading) * 1.1
    );
    spawnShockwave(forwardPos, G.coffeeBuff > 0 ? 0xffd23f : 0x38e8ff, 4.4);

    let hits = 0;
    for (const e of enemies) {
      if (!isEnemyActive(e)) continue;
      if (Math.abs(e.pos.y - player.pos.y) > 2.2) continue;
      const d = Math.hypot(e.pos.x - forwardPos.x, e.pos.z - forwardPos.z);
      if (d <= range && hasLOS(player.pos.x, player.pos.z, player.pos.y, e.pos.x, e.pos.z)) {
        damageEnemy(e, dmg, player.pos, 7.5);
        hits++;
      }
    }
    if (hits > 0) G.shake = Math.max(G.shake, 0.22);
  }

  function checkVehicleRam(v) {
    for (const e of enemies) {
      if (!isEnemyActive(e) || e.hitCd > 0 || Math.abs(e.pos.y) > 1.0) continue;
      const d = Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z);
      if (d < v.radius + 0.95) {
        e.hitCd = 0.65;
        damageEnemy(e, v.ramDmg, v.pos, 11);
        KP.Story.G.shake = Math.max(KP.Story.G.shake, 0.35);
      }
    }
  }

  function damagePlayer(amount, sourcePos, sourceLabel) {
    const G = KP.Story.G;
    if (G.mode !== 'play' || G.paused || G.cine || G.studio || KP.UI.getDlg() || downDialogOpen) return;
    if (G.invuln > 0) return;

    // Anti 1-shot cap: max 25 damage per hit + 0.95s invulnerability frames
    const dmg = Math.min(amount, 25);
    G.hp = Math.max(0, G.hp - dmg);
    G.invuln = 0.95;
    G.flash = Math.max(G.flash, 0.55);
    G.shake = Math.max(G.shake, 0.55);

    KP.Audio.hit();
    KP.UI.showStatDeltas([[-dmg, 'HP']]);

    const { player } = KP.NPCs;
    if (!G.vehicle) {
      player.ch.playEmote('hurt');
      if (sourcePos) {
        const dx = player.pos.x - sourcePos.x;
        const dz = player.pos.z - sourcePos.z;
        const l = Math.hypot(dx, dz) || 1;
        KP.World.tryMove(player.pos, (dx / l) * 0.9, (dz / l) * 0.9);
      }
    } else {
      KP.UI.toast(`💥 ${sourceLabel} menyerempet kendaraan! ▼ -${dmg} HP`);
    }

    if (G.hp <= 0) {
      triggerDownedRecovery();
    }
  }

  function triggerDownedRecovery() {
    const G = KP.Story.G;
    if (downDialogOpen) return;
    downDialogOpen = true;
    if (G.vehicle) KP.Vehicles.forceExit();
    // Item 5: pemulihan P3K dibatasi — bangkit ke-1 penuh, ke-2 lebih mahal,
    // setelah itu hanya UGD atau memaksakan diri dengan HP kecil.
    const used = G.revives || 0;
    const left = Math.max(0, 2 - used);
    const healAmt = used === 0 ? 75 : 50;
    const hypeCost = used === 0 ? 8 : 14;
    const choices = [];
    if (left > 0) {
      choices.push({
        tag: 'pro',
        text: `Dirawat di Pos P3K terdekat (Pulihkan ${healAmt} HP, -${hypeCost} Hype) & lanjutkan acara! — sisa bangkit: ${left}`,
        action: () => {
          downDialogOpen = false;
          G.revives = used + 1;
          G.hp = healAmt;
          G.invuln = 2.0;
          G.hype = clamp(G.hype - hypeCost, 0, 100);
          KP.NPCs.player.pos.set(-11, 0, 10.5);
          KP.Audio.heal();
          KP.UI.showStatDeltas([[healAmt, 'HP'], [-hypeCost, 'Hype']]);
          KP.UI.toast(`🩹 Pulih di Pos P3K Lobby! Sisa bangkit: ${left - 1}`);
        }
      });
    }
    choices.push({
      tag: 'nekat',
      text: left > 0 ? 'Menyerah dan langsung dibawa ke UGD (Ending B).' : 'Paksa terus berjalan dengan 20 HP & -15 Hype (tanpa tandu).',
      action: () => {
        downDialogOpen = false;
        if (left > 0) {
          KP.Main.endGame('B');
        } else {
          G.hp = 20;
          G.invuln = 2.0;
          G.hype = clamp(G.hype - 15, 0, 100);
          KP.Audio.bad();
          KP.UI.showStatDeltas([[20, 'HP'], [-15, 'Hype']]);
          KP.UI.toast('🥴 Kamu dipaksakan berdiri oleh panitia. Jangan tumbang lagi!');
        }
      }
    });
    if (left <= 0) {
      choices.push({
        tag: 'pro',
        text: 'Menyerah sepenuhnya — dibawa ke UGD (Ending B).',
        action: () => { downDialogOpen = false; KP.Main.endGame('B'); }
      });
    }
    KP.UI.openDialog({
      who: 'konsumsi',
      speaker: { name: 'Tim Medis Kampus', role: 'Darah Habis (Sisa Bangkit: ' + left + ')' },
      text: left > 0
        ? 'Kamu tumbang kelelahan! Tim P3K siap dengan tandu dan minyak kayu putih — tapi stoknya tinggal untuk ' + left + ' kali bangkit lagi. Pilih tindakan:'
        : 'Stok tandu habis. Tidak ada lagi yang bisa dirawat — hanya UGD, atau memaksakan diri dengan luka. Pilih tindakan:',
      choices
    });
  }

  function healPlayer(amount, label) {
    const G = KP.Story.G;
    const before = G.hp;
    G.hp = Math.min(G.maxHp, G.hp + amount);
    const gained = Math.round(G.hp - before);
    KP.Audio.heal();
    KP.NPCs.player.ch.playEmote('coffee');
    if (gained > 0) {
      KP.UI.showStatDeltas([[gained, 'HP']]);
      KP.UI.toast(`🩹 ${label}: ▲ +${gained} HP`);
    } else {
      KP.UI.toast(`🩹 ${label}: HP sudah penuh!`);
    }
  }

  function moveEnemy(e, dx, dz, eOut) {
    const baseY = e.home[1];
    for (const [mx, mz] of [[dx, 0], [0, dz]]) {
      if (!mx && !mz) continue;
      const nx = clamp(e.pos.x + mx, -68, 68);
      const nz = clamp(e.pos.z + mz, -52, 72);
      if (eOut && Math.abs(nx) < 20.6 && Math.abs(nz) < 15.6) continue;
      if (e.kind !== 'drone') {
        const g = KP.World.groundHeight(nx, nz, baseY + 0.5);
        if (g === null || Math.abs(g - baseY) > 0.65) continue;
      }
      if (!KP.World.blocked(nx, nz, baseY, 0.36)) {
        e.pos.x = nx;
        e.pos.z = nz;
      }
    }
  }

  function update(dt, t) {
    const G = KP.Story.G;
    if (attackCd > 0) attackCd = Math.max(0, attackCd - dt);
    if (fireBurnCd > 0) fireBurnCd = Math.max(0, fireBurnCd - dt);

    const { player } = KP.NPCs;
    if (G.invuln > 0) {
      G.invuln = Math.max(0, G.invuln - dt);
    }

    // Medkit cooldowns & idle bobbing
    for (const mk of KP.World.medkits) {
      if (mk.cooldown > 0) mk.cooldown = Math.max(0, mk.cooldown - dt);
      mk.box.rotation.y = t * 1.4;
      mk.ring.material.color.setHex(mk.cooldown > 0 ? 0x555c78 : 0x5df28a);
    }

    // Active meteor fire hazard on L3
    if (G.mode === 'play' && !G.paused && !G.cine && KP.Effects.meteorRock.visible && KP.Effects.getFireLevel() > 0.2) {
      const mh = KP.Effects.METEOR_HIT;
      if (Math.abs(player.pos.y - 10) < 1.5 && Math.hypot(player.pos.x - mh.x, player.pos.z - mh.z) < 2.3 && fireBurnCd <= 0) {
        fireBurnCd = 0.6;
        damagePlayer(12, mh, 'Api Meteor');
      }
    }

    if (G.mode !== 'play' || G.paused || G.studio) {
      for (const e of enemies) {
        e.root.visible = false;
        e.hpBar.sp.visible = false;
      }
      return;
    }

    const pf = floorOf(player.pos.y + 0.2);
    const outdoors = Math.abs(player.pos.x) > 20.3 || Math.abs(player.pos.z) > 15.3;

    for (const e of enemies) {
      if (!e.alive) {
        e.root.visible = false;
        e.hpBar.sp.visible = false;
        if (e.respawnT < 900) {
          e.respawnT -= dt;
          if (e.respawnT <= 0) {
            e.alive = true;
            e.hp = e.maxHp;
            e.windup = 0;
            e.pos.set(...e.home);
            e.kb.set(0, 0, 0);
            redrawHpBar(e);
          }
        }
        continue;
      }

      const active = isEnemyActive(e);
      if (!active) {
        e.root.visible = false;
        e.hpBar.sp.visible = false;
        continue;
      }

      const ef = floorOf(e.pos.y + 0.2);
      const eOut = Math.abs(e.pos.x) > 20.3 || Math.abs(e.pos.z) > 15.3;
      const vis = eOut ? (outdoors || pf === 1) : (pf === ef || Math.abs(player.pos.y - e.pos.y) < 3.5);
      e.root.visible = vis;

      if (e.hitCd > 0) e.hitCd = Math.max(0, e.hitCd - dt);
      if (e.attackCd > 0) e.attackCd = Math.max(0, e.attackCd - dt);

      // Apply sliding knockback
      if (e.kb.lengthSq() > 0.02) {
        moveEnemy(e, e.kb.x * dt, e.kb.z * dt, eOut);
        e.kb.multiplyScalar(Math.pow(0.02, dt));
      }

      const dx = player.pos.x - e.pos.x;
      const dz = player.pos.z - e.pos.z;
      const dist = Math.hypot(dx, dz);
      const samePlane = Math.abs(player.pos.y - e.pos.y) < 2.0;

      if (samePlane && dist < e.aggroRange && !KP.UI.getDlg() && !G.cine) {
        const ang = Math.atan2(dx, dz);
        e.root.rotation.y = ang;
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            e.attackCd = 1.15;
            if (dist <= e.attackRange + 0.65) {
              if (e.ch) e.ch.playEmote('attack');
              damagePlayer(e.dmg, e.pos, e.name);
              if (e.kind === 'shadow') G.sanity = Math.max(0, G.sanity - 4);
            }
          }
        } else if (dist > e.attackRange * 0.85) {
          const step = e.speed * dt;
          moveEnemy(e, (dx / dist) * step, (dz / dist) * step, eOut);
          if (e.ch) e.ch.mode = e.kind === 'shadow' ? 'possessed' : 'run';
        } else {
          if (e.ch) e.ch.mode = e.kind === 'shadow' ? 'possessed' : 'idle';
          if (e.attackCd <= 0) {
            e.windup = 0.35;
            if (e.ch) e.ch.playEmote('greet');
          }
        }
      } else {
        e.windup = 0;
        const hx = e.home[0] - e.pos.x, hz = e.home[2] - e.pos.z;
        const hd = Math.hypot(hx, hz);
        if (hd > 0.6) {
          e.root.rotation.y = Math.atan2(hx, hz);
          const st = e.speed * 0.55 * dt;
          moveEnemy(e, (hx / hd) * st, (hz / hd) * st, eOut);
          if (e.ch) e.ch.mode = e.kind === 'shadow' ? 'possessed' : 'walk';
        } else if (e.ch) {
          e.ch.mode = e.kind === 'shadow' ? 'possessed' : 'idle';
        }
      }

      if (e.ch && vis && dist < 45) e.ch.animate(dt, t);
      if (e.drone) {
        // Item 9: drone melayang lebih tinggi — tak lagi mudah ditabrak kendaraan darat
        e.drone.g.position.y = e.home[1] + 1.35 + Math.sin(t * 3.5 + e.home[0]) * 0.16;
        e.drone.rotors.forEach(r => (r.rotation.z += dt * 18));
      }
      if (e.orb) {
        e.orb.halo.rotation.y = t * 3.2;
        e.orb.halo.rotation.x = Math.sin(t * 2.1) * 0.6;
      }

      e.hpBar.sp.visible = vis && (e.hp < e.maxHp || dist < 14);
      if (e.hpBar.sp.visible) {
        e.hpBar.sp.position.set(e.pos.x, e.pos.y + 2.45, e.pos.z);
      }
    }
  }

  function reset() {
    attackCd = 0;
    fireBurnCd = 0;
    downDialogOpen = false;
    KP.Story.G.hp = 100;
    KP.Story.G.maxHp = 100;
    KP.Story.G.invuln = 0;
    for (const mk of KP.World.medkits) mk.cooldown = 0;
    for (const e of enemies) {
      e.alive = true;
      e.hp = e.maxHp;
      e.pos.set(...e.home);
      e.kb.set(0, 0, 0);
      e.hitCd = 0;
      e.attackCd = 0;
      e.windup = 0;
      e.respawnT = 0;
      e.root.visible = false;
      e.hpBar.sp.visible = false;
      if (e.ch) {
        e.ch.mode = e.kind === 'shadow' ? 'possessed' : 'idle';
        e.ch.resetEmoteState();
      }
      redrawHpBar(e);
    }
  }

  Object.assign(Combat, {
    init, enemies, playerAttack, checkVehicleRam, damagePlayer, healPlayer, update, reset
  });

  KP.Combat = Combat;
})();
