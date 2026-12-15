(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { $, clamp, lerp, rand, V3, shortestAngleDiff, anim, stopAnim } = KP.Utils;

  const Input = {};
  const camSmooth = { d: 5.0 };

  /* ---------- Keymap bisa diatur dari Settings (main page) ---------- */
  const DEFAULT_KEYS = {
    forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    run: ['ShiftLeft', 'ShiftRight'], interact: ['KeyE'],
    attack: ['Space', 'KeyJ'], focus: ['KeyF'], camCycle: ['KeyC'],
    fps: ['KeyV'], pause: ['KeyP'], mute: ['KeyM'],
    rotL: ['KeyQ'], rotR: ['KeyR']
  };
  const ACTIONS = [
    { id: 'forward', label: 'Maju' }, { id: 'back', label: 'Mundur' },
    { id: 'left', label: 'Kiri' }, { id: 'right', label: 'Kanan' },
    { id: 'run', label: 'Lari' }, { id: 'interact', label: 'Interaksi' },
    { id: 'attack', label: 'Serang' }, { id: 'focus', label: 'Target' }
  ];
  let keymap = JSON.parse(JSON.stringify(DEFAULT_KEYS));
  const held = a => keymap[a].some(c => KP.Story.G.keys[c]);
  const isAct = (a, code) => keymap[a].indexOf(code) >= 0;
  function keyName(code) {
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Arrow') === 0) return ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[code] || code;
    if (code === 'Space') return 'Spasi';
    if (code.indexOf('Shift') === 0) return 'Shift';
    return code;
  }
  function setKey(act, code) { keymap[act] = [code]; }
  function applyKeys(m) {
    if (!m) return;
    for (const k in DEFAULT_KEYS) {
      if (Array.isArray(m[k]) && m[k].length) keymap[k] = [m[k][0]];
    }
  }
  const _head = V3(0, 0, 0), _dir = V3(0, 0, 0), _want = V3(0, 0, 0), _delta = V3(0, 0, 0);

  function lockPointer() {
    try {
      const r = KP.World.renderer.domElement.requestPointerLock();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }

  function releasePointer() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function setCamMode(mode) {
    const G = KP.Story.G;
    const { player } = KP.NPCs;
    G.camMode = mode;
    if (mode === 'fps') {
      player.fps = true;
      $('cross').classList.remove('hidden');
      if (!G.paused && !KP.UI.getDlg() && G.mode === 'play') lockPointer();
      KP.UI.toast('👁 Mode FPS aktif (klik layar untuk kunci kursor)');
    } else if (mode === 'orbit') {
      player.fps = false;
      $('cross').classList.add('hidden');
      player.pitch = clamp(player.pitch, -0.35, 1.05);
      if (!G.paused && !KP.UI.getDlg() && G.mode === 'play') lockPointer();
      KP.UI.toast('🔄 Mode Free Orbit aktif (klik layar untuk putar bebas)');
    } else {
      player.fps = false;
      $('cross').classList.add('hidden');
      releasePointer();
      player.pitch = 0.3;
      player.dist = clamp(player.dist, 4.2, 6.2);
      KP.UI.toast('🔒 Mode Lock View aktif — kamera otomatis mengikuti arahmu');
    }
    KP.UI.syncCamModeUI();
  }

  function cycleCamMode() {
    const G = KP.Story.G;
    if (G.camMode === 'lock') setCamMode('orbit');
    else setCamMode('lock');
  }

  function focusObjective() {
    const G = KP.Story.G;
    const { player } = KP.NPCs;
    if (G.mode !== 'play' || KP.UI.getDlg() || G.cine || G.studio) return;
    const tp = KP.UI.targetPos();
    if (!tp) {
      KP.UI.toast('🎯 Tidak ada target misi aktif saat ini.');
      return;
    }
    const nav = KP.UI.navPoint(tp.pos);
    const wp = nav.pos;
    const dx = wp.x - player.pos.x;
    const dz = wp.z - player.pos.z;
    if (nav.hint) KP.UI.toast('🧭 ' + tp.label + ' — ' + nav.hint);
    if (Math.hypot(dx, dz) < 0.4) return;

    // Camera looks along (-sin(yaw), -cos(yaw)); align toward (dx, dz)
    const desiredYaw = Math.atan2(-dx, -dz);
    const delta = shortestAngleDiff(player.yaw, desiredYaw);
    const targetYaw = player.yaw + delta;
    stopAnim(player);
    KP.Audio.whoosh();
    anim({
      targets: player,
      yaw: targetYaw,
      pitch: player.fps ? 0.05 : 0.3,
      duration: 460,
      easing: 'easeOutCubic'
    });
  }

  function segmentHit(a, d, box) {
    let t0 = 0, t1 = 1;
    const m = 0.18;
    const lo = [box.x1 - m, box.y0 - m * 0.5, box.z1 - m];
    const hi = [box.x2 + m, box.y1 + m * 0.5, box.z2 + m];
    const o = [a.x, a.y, a.z], v = [d.x, d.y, d.z];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(v[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) return 1; continue; }
      let u = (lo[i] - o[i]) / v[i], w = (hi[i] - o[i]) / v[i];
      if (u > w) { const s = u; u = w; w = s; }
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, w);
      if (t0 > t1) return 1;
    }
    return t0 > 0 ? t0 : 1;
  }

  function updatePlayer(dt) {
    const G = KP.Story.G, { player } = KP.NPCs, { tryMove } = KP.World;
    const { emit, getWaterLevel } = KP.Effects, Sound = KP.Audio;
    const k = G.keys, ch = player.ch;
    const dlg = KP.UI.getDlg();

    if (G.coffeeBuff > 0 && !G.paused && !dlg && !G.studio) {
      G.coffeeBuff = Math.max(0, G.coffeeBuff - dt);
    }

    if (!dlg && !G.cine && !G.paused && !G.studio && G.mode === 'play') {
      if (held('rotL')) player.yaw += dt * 2.2;
      if (held('rotR')) player.yaw -= dt * 2.2;
    }

    if (G.vehicle) {
      KP.Vehicles.update(dt);
      return;
    }

    let f = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0);
    let s = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (dlg || G.cine || G.paused || G.studio || G.mode !== 'play') { f = 0; s = 0; }

    const wantRun = held('run') && (f !== 0 || s !== 0);
    const canRun = G.coffeeBuff > 0 || G.stamina > 2;
    const run = wantRun && canRun;

    if (run && G.coffeeBuff <= 0) {
      G.stamina = Math.max(0, G.stamina - dt * 22);
    } else if (!wantRun && G.mode === 'play' && !G.paused) {
      G.stamina = Math.min(100, G.stamina + dt * (f || s ? 10 : 18));
    }

    if (f || s) {
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      let dx = -sy * f + cy * s, dz = -cy * f - sy * s;
      const l = Math.hypot(dx, dz);
      dx /= l; dz /= l;

      const inBuilding = Math.abs(player.pos.x) < 20.2 && Math.abs(player.pos.z) < 15.2;
      const wet = inBuilding && getWaterLevel() > player.pos.y + 0.12;
      let speed = run ? 8.4 : 4.5;
      if (G.coffeeBuff > 0) speed *= 1.18;
      if (wet) speed *= 0.68;
      if (player.carrying) speed *= 1 - player.carrying * 0.05;

      const moved = tryMove(player.pos, dx * speed * dt, dz * speed * dt);
      const target = Math.atan2(dx, dz);
      const diff = shortestAngleDiff(player.heading, target);
      player.heading += diff * Math.min(1, dt * 14);
      ch.mode = moved ? (run ? 'run' : 'walk') : 'idle';

      // Lock View smart auto-follow:
      // 1) Gentle steering follow when turning with A/D while moving forward
      // 2) Stair alignment when climbing/descending between floors
      if (moved && G.camMode === 'lock' && !G.drag) {
        const onStairs =
          (player.pos.x < -14.5 && player.pos.z > -4.2 && player.pos.z < 8.0 && player.pos.y > 0.15 && player.pos.y < 4.85) ||
          (player.pos.x > 16.5 && player.pos.z > -6.2 && player.pos.z < 6.0 && player.pos.y > 5.15 && player.pos.y < 9.85);
        if (onStairs) {
          const stairYaw = Math.atan2(-dx, -dz);
          const sd = shortestAngleDiff(player.yaw, stairYaw);
          player.yaw += sd * Math.min(1, dt * 3.0);
        } else if (f > 0 && s !== 0) {
          const moveYaw = Math.atan2(-dx, -dz);
          const md = shortestAngleDiff(player.yaw, moveYaw);
          player.yaw += md * Math.min(1, dt * 1.45);
        }
      }

      if (moved) {
        player.stepT -= dt;
        if (player.stepT <= 0) {
          player.stepT = run ? 0.27 : 0.42;
          Sound.step(wet);
          if (wet) {
            for (let i = 0; i < 4; i++) {
              emit('foam', V3(player.pos.x + rand(-0.3, 0.3), getWaterLevel() + 0.08, player.pos.z + rand(-0.3, 0.3)), V3(rand(-1, 1), rand(0.4, 1.2), rand(-1, 1)), 0.45, 0.2, 0.5, 0.8);
            }
          }
        }
      }
    } else {
      ch.mode = 'idle';
    }

    if (player.fps) player.heading = player.yaw + Math.PI;
    ch.group.position.copy(player.pos);
    ch.group.rotation.y = player.heading;
    ch.animate(dt, G.t);
    KP.NPCs.carryMeshes.forEach((m, i) => (m.visible = i < player.carrying));
    if (player.carrying) { ch.armL.rotation.x = -1.35; ch.armR.rotation.x = -1.35; }
  }

  function updateCamera(dt) {
    const G = KP.Story.G, { camera, camBlockers, FH: _fh } = KP.World;
    void _fh;
    const { player } = KP.NPCs, { meteor, METEOR_HIT } = KP.Effects;
    const t = G.t;

    if (G.studio) {
      const S = KP.Modeler.Studio;
      const cx = S.POS.x + Math.sin(S.yaw) * Math.cos(S.pitch) * S.dist;
      const cy = S.POS.y + 1.18 + Math.sin(S.pitch) * S.dist;
      const cz = S.POS.z + Math.cos(S.yaw) * Math.cos(S.pitch) * S.dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(S.POS.x, S.POS.y + 1.1, S.POS.z);
      return;
    }

    if (G.mode === 'intro') {
      const a = t * 0.09 + 0.6;
      camera.position.set(Math.sin(a) * 48, 19 + Math.sin(t * 0.2) * 3, Math.cos(a) * 48);
      camera.lookAt(0, 6.5, 0);
    } else if (G.mode === 'ending') {
      if (G.ending === 'A') {
        camera.position.set(Math.sin(t * 0.25) * 6, KP.Utils.FH + 3.4, 3 + Math.cos(t * 0.25) * 2);
        camera.lookAt(0, KP.Utils.FH + 1.9, -11);
      } else if (G.ending === 'B') {
        camera.position.set(player.pos.x + Math.sin(t * 0.12) * 0.6, player.pos.y + 1.9, player.pos.z + 2.6);
        camera.lookAt(player.pos.x, player.pos.y + 1.6, player.pos.z);
        player.ch.group.rotation.y = 0;
        player.ch.mode = 'possessed';
      } else if (G.ending === 'C') {
        const a = t * 0.15;
        camera.position.set(Math.sin(a) * 40, 23, Math.cos(a) * 40);
        camera.lookAt(0, 8, 0);
      } else {
        camera.position.set(10 + Math.sin(t * 0.1) * 3, 7, 36);
        camera.lookAt(0, 5, 0);
      }
    } else if (G.cine) {
      const c = G.cine;
      if (c.type === 'meteor') {
        if (c.t < 4.8) {
          camera.position.set(38 - c.t * 1.4, 27, -40 + c.t * 1.2);
          camera.lookAt(c.t < 3.2 ? V3(0, 0, 0).lerpVectors(meteor.position, METEOR_HIT, clamp((c.t - 1) / 2.2, 0, 1)) : METEOR_HIT);
        } else {
          camera.position.set(3.5 + (c.t - 4.8) * 0.5, 13.6, -2.5);
          camera.lookAt(13, 11, -11.5);
        }
      } else if (c.type === 'morning') {
        // Crane shot hari H: dari langit perlahan turun ke depan gedung
        const k = clamp(c.t / c.dur, 0, 1);
        const a = 0.9 - k * 0.55;
        const r = 52 - k * 26;
        camera.position.set(Math.sin(a) * r, 24 - k * 12, Math.cos(a) * r + 10);
        camera.lookAt(0, 7 - k * 3, 6);
      } else {
        camera.position.set(-11 + c.t * 0.5, 3.9, 2 + c.t * 0.35);
        camera.lookAt(0, 0.7, 13.5);
      }
    } else {
      const p = player.pitch, y = player.yaw;
      _dir.set(-Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p));
      _head.set(player.pos.x, player.pos.y + 1.9, player.pos.z);
      if (player.fps) {
        camera.position.set(_head.x, player.pos.y + 1.78 + (player.ch.mode !== 'idle' ? Math.sin(player.ch.phase * 2) * 0.035 : 0), _head.z);
      } else {
        const dist = player.dist;
        _want.copy(_head).addScaledVector(_dir, -dist);
        _want.x += Math.cos(y) * 0.55;
        _want.z += -Math.sin(y) * 0.55;
        _want.y += 0.18;
        _delta.subVectors(_want, _head);
        let hit = 1;
        for (const b of camBlockers) if (b.on) hit = Math.min(hit, segmentHit(_head, _delta, b));
        const len = _delta.length(), target = Math.max(0.15, len * hit - 0.05);
        camSmooth.d = target < camSmooth.d ? target : lerp(camSmooth.d, target, Math.min(1, dt * 5));
        camera.position.copy(_head).addScaledVector(_delta, Math.min(1, camSmooth.d / len));
      }
      camera.lookAt(camera.position.x + _dir.x, camera.position.y + _dir.y, camera.position.z + _dir.z);
    }

    const baseVis =
      !G.studio &&
      !(G.mode === 'play' && !G.cine && (player.fps || camSmooth.d < 0.9)) &&
      !(G.mode === 'ending' && G.ending === 'D') &&
      G.mode !== 'intro';
    player.ch.group.visible = baseVis && (G.invuln <= 0 || Math.floor(t * 16) % 2 === 0);

    const fxK = G.lowFx ? 0.3 : 1;
    if (G.shake > 0.001) {
      const s = G.shake * 0.3 * fxK;
      camera.position.x += rand(-s, s);
      camera.position.y += rand(-s, s) * 0.7;
      camera.position.z += rand(-s, s);
      camera.rotation.z += rand(-s, s) * 0.06 * fxK;
      G.shake *= Math.pow(0.35, dt);
    } else if (G.mode === 'play' && G.sanity < 30 && !G.cine && !G.studio) {
      camera.rotation.z += Math.sin(t * 1.7) * 0.025 * (1 - G.sanity / 30) * fxK;
    }
  }

  function init() {
    const G = KP.Story.G;
    const { renderer } = KP.World;

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement && (G.mode !== 'play' || KP.UI.getDlg() || G.paused || G.camMode === 'lock' || G.studio)) {
        if (KP.UI.getDlg()) G.relock = true;
        document.exitPointerLock();
      }
    });

    window.addEventListener('keydown', e => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.mode === 'play') e.preventDefault();
      if (isAct('mute', e.code) && !e.repeat) {
        KP.UI.toggleMute();
        return;
      }
      // Tutorial overlay: Escape = lewati, Enter/Space = lanjut, Backspace = kembali
      const tutEl = $('tutorial');
      if (tutEl && !tutEl.classList.contains('hidden')) {
        if (e.repeat) return;
        if (e.code === 'Escape') { KP.UI.tutSkip(); return; }
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { e.preventDefault(); KP.UI.tutAdvance(); return; }
        if (e.code === 'Backspace') { KP.UI.tutBack(); return; }
        return;
      }
      if (G.studio) {
        if (e.code === 'Escape' && !e.repeat) KP.UI.closeStudio();
        return;
      }
      if (G.mode !== 'play') return;

      const dlg = KP.UI.getDlg();
      if (dlg) {
        if (e.repeat) return;
        const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
        if (n !== undefined) { e.preventDefault(); if (dlg.age > 0.25) KP.UI.chooseOption(n); }
        else if (['KeyE', 'Space', 'Enter'].includes(e.code)) {
          e.preventDefault();
          if (!dlg.typed) KP.UI.finishTyping();
          else if (dlg.choices.length === 1 && dlg.age > 0.25) KP.UI.chooseOption(0);
        }
        return;
      }

      if ((isAct('pause', e.code) || (e.code === 'Escape' && !document.pointerLockElement)) && !e.repeat) {
        KP.Audio.click();
        KP.UI.togglePause();
        return;
      }
      if (G.paused) return;

      G.keys[e.code] = true;
      if (e.repeat) return;
      if (isAct('interact', e.code)) KP.Main.interact();
      if (isAct('attack', e.code)) KP.Combat.playerAttack();
      if (isAct('focus', e.code)) { KP.Audio.click(); KP.Input.focusObjective(); }
      if (isAct('camCycle', e.code)) { KP.Audio.click(); cycleCamMode(); }
      if (isAct('fps', e.code)) {
        KP.Audio.click();
        setCamMode(G.camMode === 'fps' ? 'lock' : 'fps');
      }
    });

    window.addEventListener('keyup', e => { G.keys[e.code] = false; });
    window.addEventListener('blur', () => { G.keys = {}; G.drag = false; });

    let downPos = null;
    renderer.domElement.addEventListener('mousedown', e => {
      if (G.studio) {
        G.studioDrag = true;
        G.lastMouse = { x: e.clientX, y: e.clientY };
        return;
      }
      if (G.mode === 'play' && !KP.UI.getDlg() && !G.paused) {
        if (document.pointerLockElement && e.button === 0 && !G.vehicle) {
          KP.Combat.playerAttack();
          return;
        }
        G.drag = true;
        downPos = { x: e.clientX, y: e.clientY };
        if (G.camMode !== 'lock' && !document.pointerLockElement) lockPointer();
      }
    });

    window.addEventListener('mouseup', e => {
      if (G.mode === 'play' && G.camMode === 'lock' && G.drag && downPos && !KP.UI.getDlg() && !G.paused && !G.studio) {
        if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 6 && e.button === 0) {
          KP.Combat.playerAttack();
        }
      }
      downPos = null;
      G.drag = false;
      G.studioDrag = false;
    });

    window.addEventListener('mousemove', e => {
      if (G.studio) {
        if (!G.studioDrag) return;
        const dx = e.movementX || (e.clientX - (G.lastMouse ? G.lastMouse.x : e.clientX));
        const dy = e.movementY || (e.clientY - (G.lastMouse ? G.lastMouse.y : e.clientY));
        G.lastMouse = { x: e.clientX, y: e.clientY };
        KP.Modeler.Studio.yaw -= clamp(dx, -90, 90) * 0.008;
        KP.Modeler.Studio.pitch = clamp(KP.Modeler.Studio.pitch + clamp(dy, -90, 90) * 0.006, -0.25, 0.75);
        return;
      }

      if (G.mode !== 'play' || KP.UI.getDlg() || G.cine || G.paused) return;
      if (!document.pointerLockElement && !G.drag) return;
      const sens = G.sensitivity || 1.0;
      const { player } = KP.NPCs;
      player.yaw -= clamp(e.movementX, -120, 120) * 0.0027 * sens;
      player.pitch = clamp(
        player.pitch + clamp(e.movementY, -120, 120) * 0.0023 * sens,
        player.fps ? -1.25 : -0.45,
        player.fps ? 1.25 : 1.1
      );
    });

    window.addEventListener('wheel', e => {
      if (G.studio) {
        KP.Modeler.Studio.dist = clamp(KP.Modeler.Studio.dist + e.deltaY * 0.003, 1.9, 6.0);
        return;
      }
      if (G.mode === 'play' && !KP.UI.getDlg() && !G.paused) {
        KP.NPCs.player.dist = clamp(KP.NPCs.player.dist + e.deltaY * 0.004, 2.2, 8);
      }
    }, { passive: true });

    window.addEventListener('contextmenu', e => e.preventDefault());
    $('dialog').addEventListener('click', () => KP.UI.finishTyping());

    /* ----- Touch: joystick virtual + drag look + tombol aksi (item 7) ----- */
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
    if (isTouch) {
      const tu = $('touchUI');
      if (tu) tu.classList.remove('hidden');
      const stickBase = $('stickBase'), stickKnob = $('stickKnob');
      let stickId = null, stickOX = 0, stickOY = 0;
      let lookId = null, lookLX = 0, lookLY = 0;

      const setStickKeys = (dx, dy) => {
        const dz = 14;
        G.keys[keymap.forward[0]] = dy < -dz;
        G.keys[keymap.back[0]] = dy > dz;
        G.keys[keymap.left[0]] = dx < -dz;
        G.keys[keymap.right[0]] = dx > dz;
      };
      const clearStick = () => {
        G.keys[keymap.forward[0]] = G.keys[keymap.back[0]] = G.keys[keymap.left[0]] = G.keys[keymap.right[0]] = false;
        if (stickBase) { stickBase.classList.remove('show'); stickKnob.style.transform = ''; }
      };

      renderer.domElement.addEventListener('touchstart', e => {
        if (G.studio) {
          const t = e.changedTouches[0];
          if (t) { lookId = t.identifier; lookLX = t.clientX; lookLY = t.clientY; }
          e.preventDefault();
          return;
        }
        for (const t of e.changedTouches) {
          if (t.clientX < window.innerWidth * 0.45 && stickId === null) {
            stickId = t.identifier; stickOX = t.clientX; stickOY = t.clientY;
            if (stickBase) {
              stickBase.style.left = t.clientX + 'px';
              stickBase.style.top = t.clientY + 'px';
              stickBase.classList.add('show');
            }
          } else if (lookId === null) {
            lookId = t.identifier; lookLX = t.clientX; lookLY = t.clientY;
          }
        }
        e.preventDefault();
      }, { passive: false });

      renderer.domElement.addEventListener('touchmove', e => {
        if (G.studio) {
          for (const t of e.changedTouches) {
            if (t.identifier === lookId) {
              KP.Modeler.Studio.yaw -= clamp(t.clientX - lookLX, -90, 90) * 0.008;
              KP.Modeler.Studio.pitch = clamp(KP.Modeler.Studio.pitch + clamp(t.clientY - lookLY, -90, 90) * 0.006, -0.25, 0.75);
              lookLX = t.clientX; lookLY = t.clientY;
            }
          }
          e.preventDefault();
          return;
        }
        for (const t of e.changedTouches) {
          if (t.identifier === stickId) {
            const dx = t.clientX - stickOX, dy = t.clientY - stickOY;
            const len = Math.hypot(dx, dy) || 1;
            const cl = Math.min(len, 52);
            if (stickKnob) stickKnob.style.transform = `translate(${dx / len * cl}px, ${dy / len * cl}px)`;
            setStickKeys(dx, dy);
          } else if (t.identifier === lookId) {
            if (G.mode === 'play' && !KP.UI.getDlg() && !G.cine && !G.paused) {
              const sens = G.sensitivity || 1.0;
              const { player } = KP.NPCs;
              player.yaw -= clamp(t.clientX - lookLX, -120, 120) * 0.004 * sens;
              player.pitch = clamp(
                player.pitch + clamp(t.clientY - lookLY, -120, 120) * 0.0032 * sens,
                player.fps ? -1.25 : -0.45,
                player.fps ? 1.25 : 1.1
              );
            }
            lookLX = t.clientX; lookLY = t.clientY;
          }
        }
        e.preventDefault();
      }, { passive: false });

      const endTouch = e => {
        for (const t of e.changedTouches) {
          if (t.identifier === stickId) { stickId = null; clearStick(); }
          else if (t.identifier === lookId) { lookId = null; }
        }
      };
      renderer.domElement.addEventListener('touchend', endTouch);
      renderer.domElement.addEventListener('touchcancel', endTouch);

      const bindTouchBtn = (id, fn) => {
        const el = $(id);
        if (el) el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
      };
      bindTouchBtn('tbtnE', () => { if (KP.UI.getDlg()) KP.UI.finishTyping(); else KP.Main.interact(); });
      bindTouchBtn('tbtnAtk', () => KP.Combat.playerAttack());
      bindTouchBtn('tbtnCam', () => cycleCamMode());
      bindTouchBtn('tbtnPause', () => KP.UI.togglePause());

      window.addEventListener('blur', clearStick);
    }
  }

  Object.assign(Input, {
    init, lockPointer, releasePointer, setCamMode, cycleCamMode, focusObjective, updatePlayer, updateCamera, camSmooth,
    held, isAct, setKey, applyKeys, keyName, getKeymap: () => keymap, defaultKeys: DEFAULT_KEYS, ACTIONS
  });

  KP.Input = Input;
})();
