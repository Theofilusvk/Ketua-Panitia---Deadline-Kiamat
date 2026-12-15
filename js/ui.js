(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { $, clamp, floorOf, fmtTime, V3, anim, stopAnim } = KP.Utils;

  const UI = {};

  let dlg = null;
  let hudAcc = 0;
  let lastPromptText = '';

  const NAV = {
    s1b: V3(-17.2, 0, 9),
    s1t: V3(-17.2, 5, -5.2),
    s2b: V3(18.2, 5, 7.2),
    s2t: V3(18.2, 10, -7.2)
  };

  function navPoint(goal) {
    const p = KP.NPCs.player.pos, gf = floorOf(goal.y + 0.3);
    const on1 = p.x < -14.5 && p.z > -4.3 && p.z < 8.1 && p.y > 0.15 && p.y < 4.85;
    const on2 = p.x > 16.5 && p.z > -6.3 && p.z < 6.1 && p.y > 5.15 && p.y < 9.85;
    if (on1) return { pos: gf > 1 ? NAV.s1t : NAV.s1b, hint: gf > 1 ? 'Naik tangga' : 'Turun tangga' };
    if (on2) return { pos: gf > 2 ? NAV.s2t : NAV.s2b, hint: gf > 2 ? 'Naik tangga' : 'Turun tangga' };
    const pf = floorOf(p.y + 0.3);
    if (gf === pf) return { pos: goal, hint: null };
    if (gf > pf) return { pos: pf === 1 ? NAV.s1b : NAV.s2b, hint: pf === 1 ? 'Naik tangga lebar (kiri)' : 'Naik tangga sempit (kanan)' };
    return { pos: pf === 3 ? NAV.s2t : NAV.s1t, hint: pf === 3 ? 'Turun tangga sempit' : 'Turun tangga lebar' };
  }

  function targetPos() {
    const G = KP.Story.G, QUESTS = KP.Story.QUESTS, { key, player } = KP.NPCs;
    const { DROP_POS } = KP.World, { floatBoxes } = KP.Effects;
    const q = G.step && QUESTS[G.step];
    if (!q) return null;
    if (G.step === 'evakuasi') {
      if (G.delivered + player.carrying >= G.need || (player.carrying > 0 && !floatBoxes.some(b => b.goal && !b.taken))) {
        return { pos: DROP_POS, label: 'Titik evakuasi' };
      }
      let best = null, bd = 1e9;
      for (const b of floatBoxes) {
        if (b.goal && !b.taken) {
          const d = b.m.position.distanceTo(player.pos);
          if (d < bd) { bd = d; best = b; }
        }
      }
      return best ? { pos: best.m.position, label: 'Kardus hanyut' } : { pos: DROP_POS, label: 'Titik evakuasi' };
    }
    if (q.npc) return { pos: key[q.npc].ch.group.position, label: key[q.npc].name };
    return { pos: q.pos(), label: q.label };
  }

  function toast(text) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast';
    d.textContent = text;
    d.style.opacity = 0;
    box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    anim({
      targets: d,
      opacity: [0, 1],
      translateY: [-14, 0],
      scale: [0.92, 1],
      duration: 380,
      easing: 'easeOutBack'
    });
    setTimeout(() => {
      if (!d.parentNode) return;
      anim({
        targets: d,
        opacity: 0,
        translateY: -10,
        duration: 300,
        easing: 'easeInQuad',
        complete: () => d.remove()
      });
    }, 3900);
  }

  function showStatDeltas(items) {
    const box = $('statDeltas');
    if (!box) return;
    items.forEach(([val, name], idx) => {
      if (!val) return;
      const el = document.createElement('div');
      el.className = 'stat-delta ' + (val > 0 ? 'pos' : 'neg');
      el.textContent = (val > 0 ? '▲ +' : '▼ ') + val + ' ' + name;
      el.style.opacity = 0;
      box.appendChild(el);
      anim({
        targets: el,
        opacity: [0, 1, 1, 0],
        translateY: [8, -4, -18],
        delay: idx * 90,
        duration: 1850,
        easing: 'easeOutCubic',
        complete: () => el.remove()
      });
    });
  }

  function banner(title, sub, dur = 3.5) {
    const G = KP.Story.G;
    $('bTitle').textContent = title;
    $('bSub').textContent = sub;
    const el = $('banner');
    el.classList.add('show');
    G.bannerT = dur;
    stopAnim($('bTitle'));
    anim({
      targets: $('bTitle'),
      scale: [0.82, 1],
      opacity: [0, 1],
      duration: 520,
      easing: 'easeOutBack'
    });
    anim({
      targets: $('bSub'),
      translateY: [12, 0],
      opacity: [0, 1],
      delay: 120,
      duration: 420,
      easing: 'easeOutQuad'
    });
  }

  function drawPortrait(npc, expr) {
    const G = KP.Story.G;
    const { faceTex } = KP.Textures;
    const cv = $('portrait'), g = cv.getContext('2d'), c = npc.ch, o = c.o;
    const hex = v => '#' + ('000000' + v.toString(16)).slice(-6);
    const col = i => hex(c.parts[i].mat.color.getHex());
    const dark = G.horror;
    const gr = g.createLinearGradient(0, 0, 0, 340);
    gr.addColorStop(0, dark ? '#2a0611' : '#4cc3ff');
    gr.addColorStop(1, dark ? '#05010a' : '#6b4bd6');
    g.fillStyle = gr;
    g.fillRect(0, 0, 300, 340);

    const rr = (x, y, w, h, r, f) => {
      g.fillStyle = f; g.beginPath(); g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
    };
    const ghost = c.ghost;
    const shirt = ghost ? '#07060b' : (c.shirtHex !== undefined ? hex(c.shirtHex) : col(0));
    const headPart = c.parts[6] || c.parts[5] || c.parts[2];
    const skin = ghost ? '#120c14' : (c.skinHex !== undefined ? hex(c.skinHex) : hex(headPart.mat.color.getHex()));
    const style = o.style, hair = ghost ? '#000' : hex(o.hair ?? 0x24170f), hj = hex(o.hijab ?? 0x8e5bb5);

    rr(40, 255, 220, 120, 40, shirt);
    if (style === 'long') rr(46, 50, 208, 240, 60, hair);
    if (style === 'hijab') { rr(38, 28, 224, 260, 100, hj); rr(30, 240, 240, 90, 45, hj); }
    rr(66, 66, 168, 196, style === 'hijab' ? 76 : 50, skin);
    g.drawImage(faceTex(expr, expr === 'horror' ? {} : c.faceOpts).canvas, 62, 70, 176, 176);
    if (style === 'hijab') rr(62, 52, 176, 44, 22, hj);
    else if (style !== 'bald') { rr(56, 40, 188, 62, 30, hair); rr(60, 70, 24, 60, 10, hair); rr(216, 70, 24, 60, 10, hair); }
    if (style === 'bun') { g.fillStyle = hair; g.beginPath(); g.arc(150, 34, 34, 0, 7); g.fill(); }
    if (style === 'cap') { const cc = hex(o.capColor ?? 0x1d3557); rr(58, 24, 184, 66, 34, cc); rr(40, 78, 220, 18, 9, cc); }
    if (o.headset) { g.strokeStyle = '#15151c'; g.lineWidth = 14; g.beginPath(); g.arc(150, 135, 104, Math.PI * 1.03, Math.PI * 1.97); g.stroke(); rr(38, 115, 32, 66, 12, '#d63434'); rr(230, 115, 32, 66, 12, '#d63434'); }
  }

  const TAGS = { pro: 'PROFESIONAL', ngeles: 'NGELES', nekat: 'NEKAT' };

  function openDialog(spec) {
    const G = KP.Story.G, { key, player } = KP.NPCs, Sound = KP.Audio;
    const npc = key[spec.who];
    dlg = { spec, npc, shown: 0, full: spec.text, typed: false, choices: spec.choices, onDone: spec.onDone, age: 0, expr: spec.expr || npc.ch.expr };
    G.keys = {};
    if (G.vehicle) G.vehicle.speed = 0;
    npc.ch.talking = !spec.speaker;
    if (!spec.speaker) {
      const p = npc.ch.group.position;
      if (npc.id !== 'dodi') npc.ch.group.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
      player.heading = Math.atan2(p.x - player.pos.x, p.z - player.pos.z);
      npc.ch.playEmote('greet');
    }
    $('dname').textContent = spec.speaker ? spec.speaker.name : npc.name;
    $('drole').textContent = spec.speaker ? spec.speaker.role : npc.role;
    $('portrait').style.visibility = spec.speaker ? 'hidden' : 'visible';
    if (!spec.speaker) drawPortrait(npc, dlg.expr);
    $('dtext').textContent = '';
    $('dchoices').innerHTML = '';
    const box = $('dialog');
    box.classList.remove('hidden');
    $('prompt').classList.add('hidden');
    anim({ targets: box, opacity: [0, 1], translateY: [26, 0], duration: 300, easing: 'easeOutCubic' });
    if (document.pointerLockElement) { G.relock = true; document.exitPointerLock(); }
    Sound.open();
    Sound.duck(true);
  }

  function renderChoices() {
    const box = $('dchoices');
    box.innerHTML = '';
    dlg.choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'choice';
      const main = document.createElement('span');
      main.className = 'choice-main';
      if (c.tag) {
        const t = document.createElement('b');
        t.className = c.tag;
        t.textContent = TAGS[c.tag];
        main.appendChild(t);
      }
      main.appendChild(document.createTextNode((i + 1) + '. ' + c.text));
      b.appendChild(main);
      if (c.hint) {
        const h = document.createElement('span');
        h.className = 'hint';
        h.textContent = c.hint;
        b.appendChild(h);
      }
      b.onclick = e => { e.stopPropagation(); chooseOption(i); };
      b.style.opacity = 0;
      box.appendChild(b);
    });
    anim({
      targets: box.querySelectorAll('.choice'),
      opacity: [0, 1],
      translateX: [-12, 0],
      delay: window.anime ? window.anime.stagger(55) : 0,
      duration: 260,
      easing: 'easeOutQuad'
    });
  }

  function finishTyping() {
    if (!dlg || dlg.typed) return;
    dlg.typed = true;
    $('dtext').textContent = dlg.full;
    renderChoices();
    if (dlg.npc) dlg.npc.ch.talking = false;
  }

  function updateDialog(dt) {
    if (!dlg) return;
    dlg.age += dt;
    if (dlg.typed) return;
    const before = Math.floor(dlg.shown);
    dlg.shown += dt * 70;
    const n = Math.floor(dlg.shown);
    if (n >= dlg.full.length) finishTyping();
    else if (n !== before) {
      $('dtext').textContent = dlg.full.slice(0, n);
      if (Math.floor(n / 4) !== Math.floor(before / 4)) KP.Audio.blip();
    }
  }

  function chooseOption(i) {
    if (!dlg) return;
    if (!dlg.typed) { finishTyping(); return; }
    const c = dlg.choices[i];
    if (!c) return;
    const G = KP.Story.G, Sound = KP.Audio;
    Sound.click();
    if (c.action) { const fn = c.action; closeDialog(); fn(); return; }
    if (c.s !== undefined) {
      G.sanity = clamp(G.sanity + c.s, 0, 100);
      G.hype = clamp(G.hype + c.h, 0, 100);
      G.stage = clamp(G.stage + c.p, 0, 100);
      const deltas = [[c.s, 'Sanity'], [c.h, 'Hype'], [c.p, 'Panggung']];
      showStatDeltas(deltas);
      const parts = [];
      deltas.forEach(([v, n]) => { if (v) parts.push((v > 0 ? '▲ +' : '▼ ') + v + ' ' + n); });
      if (parts.length) toast(parts.join('   '));
      (c.h + c.s >= 0) ? Sound.good() : Sound.bad();
      if (c.tag === 'nekat') {
        G.shake = 0.15;
        KP.NPCs.player.ch.playEmote('jumpPop');
      } else if (c.tag === 'pro') {
        KP.NPCs.player.ch.playEmote('greet');
      }
      G.log.push(c.log);
      G.tags[c.tag]++;
    }
    if (c.run) c.run();
    if (c.reply) {
      dlg.full = c.reply;
      dlg.shown = 0;
      dlg.typed = false;
      dlg.expr = c.s < -7 ? 'dizzy' : (c.tag === 'ngeles' ? 'smug' : 'happy');
      if (dlg.spec.speaker === undefined) {
        if (!dlg.npc.ch.ghost) dlg.npc.ch.setExpr(dlg.expr);
        dlg.npc.ch.talking = true;
        drawPortrait(dlg.npc, dlg.npc.ch.ghost ? 'horror' : dlg.expr);
      }
      dlg.choices = [{ text: 'Lanjut ▶', action: dlg.onDone || (() => {}) }];
      $('dtext').textContent = '';
      $('dchoices').innerHTML = '';
    } else {
      closeDialog();
    }
  }

  function closeDialog() {
    if (!dlg) return;
    const G = KP.Story.G;
    dlg.npc.ch.talking = false;
    dlg = null;
    $('dialog').classList.add('hidden');
    KP.Audio.duck(false);
    if (G.relock && G.camMode !== 'lock') {
      G.relock = false;
      KP.Input.lockPointer();
    } else {
      G.relock = false;
    }
  }

  /* ---------- Minimap: latar statis di-cache per lantai (item 10) ---------- */
  const mapCache = {};
  function mapBg(kind) {
    if (mapCache[kind]) return mapCache[kind];
    const cv = document.createElement('canvas');
    cv.width = 400; cv.height = 312;
    const g = cv.getContext('2d');
    const horror = kind.charAt(kind.length - 1) === 'H';
    if (kind.charAt(0) === 'o') {
      const S = 2.35, X = x => 200 + x * S, Z = z => 132 + z * S;
      const R = (x1, z1, x2, z2, col) => { g.fillStyle = col; g.fillRect(X(x1), Z(z1), (x2 - x1) * S, (z2 - z1) * S); };
      R(-70, -54, 70, 74, horror ? '#151822' : '#2d5736');
      R(-58, 24, 58, 34, '#363b4a');
      R(-43, -34, 43, -25, '#363b4a');
      R(-44, -34, -34, 34, '#363b4a');
      R(34, -34, 44, 34, '#363b4a');
      R(-6, 34, 6, 72, '#363b4a');
      R(25, 8, 49, 22, '#242836');
      R(-49, 8, -25, 22, '#376a3f');
      // Plaza & fountain
      g.fillStyle = '#7e8394';
      g.beginPath(); g.arc(X(0), Z(48), 11 * S, 0, 7); g.fill();
      g.fillStyle = '#38e8ff';
      g.beginPath(); g.arc(X(0), Z(48), 3.6 * S, 0, 7); g.fill();
      // Main Campus Building
      R(-20, -15, 20, 15, '#465285');
      g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.strokeRect(X(-20), Z(-15), 40 * S, 30 * S);
      g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('GEDUNG', X(0), Z(0));
    } else {
      const fl = parseInt(kind.charAt(1), 10);
      const S = 9.5, X = x => 200 + x * S, Z = z => 156 + z * S;
      const R = (x1, z1, x2, z2, col, label) => {
        g.fillStyle = col; g.fillRect(X(x1), Z(z1), (x2 - x1) * S, (z2 - z1) * S);
        if (label) {
          g.fillStyle = '#fff'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, X((x1 + x2) / 2), Z((z1 + z2) / 2));
        }
      };
      R(-20, -15, 20, 15, horror ? '#241024' : '#2b355f');
      if (fl === 1) {
        R(-20, -4, -14.5, 8, '#a8743f', '▲');
        R(10, -4, 19, 7, '#6b5330', 'Konsumsi');
        R(-11, -13, 11, -10, '#365d78', 'Booth');
        R(4.6, 10.3, 9.4, 11.7, '#365d78', 'Reg');
        R(-3, 14.4, 3, 15, '#5df28a');
        R(14, -15, 17, -13.8, '#18a04f', 'EXIT');
      } else if (fl === 2) {
        R(-20, -4, -14.5, 8, '#a8743f', '▼');
        R(16.5, -6, 20, 6, '#8791a0', '▲');
        R(-9, -15, 9, -9, '#8a2f55', 'PANGGUNG');
        R(-7.8, -2, -1.7, 8.8, '#443c70');
        R(1.7, -2, 7.8, 8.8, '#443c70');
        R(3.9, -5.5, 8.5, -4.5, '#a03030');
        R(11, 1.6, 14, 4.4, '#3a416b');
      } else {
        R(-10, -15, 10, 4, '#0b0e1e', '(void)');
        R(16.5, -6, 20, 6, '#8791a0', '▼');
        R(-7, 8.5, 7, 15, '#2f6f72', 'KONTROL');
        R(-20, -15, -10, -4, '#6a3052', 'KADIV');
      }
      g.strokeStyle = '#cfd6ff'; g.lineWidth = 3; g.strokeRect(X(-20), Z(-15), 40 * S, 30 * S);
    }
    mapCache[kind] = cv;
    return cv;
  }

  function drawMinimap() {
    const G = KP.Story.G, { npcs, player } = KP.NPCs, { meteorRock, getWaterLevel } = KP.Effects;
    const mm = $('minimap').getContext('2d');
    const outdoors = Math.abs(player.pos.x) > 20.5 || Math.abs(player.pos.z) > 15.5;
    const f = floorOf(player.pos.y + 0.3);

    mm.clearRect(0, 0, 400, 312);
    const kind = outdoors ? (G.horror ? 'oH' : 'o') : 'f' + f + (G.horror ? 'H' : '');
    mm.drawImage(mapBg(kind), 0, 0);

    let X, Z;
    if (outdoors) {
      const S = 2.35; X = x => 200 + x * S; Z = z => 132 + z * S;

      // Vehicles
      if (KP.Vehicles) {
        for (const v of KP.Vehicles.list) {
          mm.fillStyle = '#38e8ff';
          mm.fillRect(X(v.pos.x) - 4, Z(v.pos.z) - 4, 8, 8);
        }
      }
      // Outdoor Medkit
      for (const mk of KP.World.medkits) {
        if (mk.pos.y > 1) continue;
        mm.fillStyle = '#5df28a';
        mm.font = 'bold 14px sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
        mm.fillText('+', X(mk.pos.x), Z(mk.pos.z));
      }
      // Outdoor Enemies
      if (KP.Combat) {
        for (const e of KP.Combat.enemies) {
          if (!e.alive || !e.root.visible) continue;
          mm.fillStyle = '#ff4444';
          mm.beginPath(); mm.arc(X(e.pos.x), Z(e.pos.z), 4, 0, 7); mm.fill();
        }
      }
      // Konten opsional kampus yang belum dikerjakan (item 3)
      if (G.side) {
        mm.fillStyle = '#ffd23f'; mm.font = 'bold 15px sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
        const spots = [];
        if (!G.side.snack && KP.World.SNACK_POS) spots.push(KP.World.SNACK_POS);
        if (!G.side.photo && KP.World.PHOTO_POS) spots.push(KP.World.PHOTO_POS);
        if (!G.side.gate && KP.World.GATE_POS) spots.push(KP.World.GATE_POS);
        for (const p of spots) mm.fillText('?', X(p.x), Z(p.z));
      }

    } else {
      const S = 9.5; X = x => 200 + x * S; Z = z => 156 + z * S;
      if (f === 1 && getWaterLevel() > 0.1) { mm.fillStyle = 'rgba(50,160,220,.3)'; mm.fillRect(X(-20), Z(-15), 40 * S, 30 * S); }
      if (f === 2 && G.step === 'evakuasi') { mm.fillStyle = '#d4a017'; mm.fillRect(X(11), Z(1.6), 3 * S, 2.8 * S); }
      if (f === 3) {
        if (meteorRock.visible) {
          mm.fillStyle = '#ff6a00'; mm.fillRect(X(11.7), Z(-12.8), 2.6 * S, 2.6 * S);
          mm.fillStyle = '#fff'; mm.font = 'bold 14px sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
          mm.fillText('🔥', X(13), Z(-11.5));
        }
        if (!G.doorOpen && G.horror) { mm.fillStyle = '#ff3333'; mm.fillRect(X(-1.2), Z(8.2), 2.4 * S, 0.6 * S); }
      }

      for (const mk of KP.World.medkits) {
        if (floorOf(mk.pos.y + 0.1) !== f) continue;
        mm.fillStyle = '#5df28a';
        mm.font = 'bold 18px sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
        mm.fillText('+', X(mk.pos.x), Z(mk.pos.z));
      }

      for (const n of npcs) {
        const p = n.ch.group.position;
        if (n.hidden || floorOf(p.y + 0.1) !== f || n.kind === 'seated') continue;
        mm.fillStyle = n.ch.ghost ? '#ff3355' : (n.id ? '#38e8ff' : '#9aa3c7');
        mm.beginPath(); mm.arc(X(p.x), Z(p.z), n.id ? 4.5 : 3, 0, 7); mm.fill();
      }

      if (KP.Combat) {
        for (const e of KP.Combat.enemies) {
          if (!e.alive || !e.root.visible || floorOf(e.pos.y + 0.1) !== f) continue;
          mm.fillStyle = '#ff4444';
          mm.beginPath(); mm.arc(X(e.pos.x), Z(e.pos.z), 5, 0, 7); mm.fill();
        }
      }
    }

    // Marker target quest + garis putus-putus + waypoint tangga (item 2)
    const tp = targetPos();
    if (tp) {
      const nav = navPoint(tp.pos);
      const mx = X(nav.pos.x), mz = Z(nav.pos.z);
      mm.setLineDash([5, 5]);
      mm.strokeStyle = 'rgba(255, 210, 63, 0.8)';
      mm.lineWidth = 2;
      mm.beginPath(); mm.moveTo(X(player.pos.x), Z(player.pos.z)); mm.lineTo(mx, mz); mm.stroke();
      mm.setLineDash([]);
      const pulse = 1 + Math.sin((G.t || 0) * 5) * 0.2;
      mm.fillStyle = '#ffd23f';
      mm.beginPath(); mm.arc(mx, mz, 6 * pulse, 0, 7); mm.fill();
      mm.strokeStyle = '#201000'; mm.lineWidth = 2; mm.stroke();
      mm.font = 'bold 12px sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
      mm.fillStyle = '#fff';
      mm.fillText('★ ' + tp.label, mx, mz - 15);
    }

    // Player cone + triangle
    mm.save();
    mm.translate(X(player.pos.x), Z(player.pos.z));
    mm.rotate(-player.yaw);
    if (!outdoors) {
      mm.fillStyle = 'rgba(255, 79, 129, 0.2)';
      mm.beginPath(); mm.moveTo(0, 0); mm.arc(0, 0, 36, -Math.PI * 0.72, -Math.PI * 0.28); mm.closePath(); mm.fill();
    }
    mm.fillStyle = '#ff4f81'; mm.strokeStyle = '#fff'; mm.lineWidth = 2;
    mm.beginPath(); mm.moveTo(0, -10); mm.lineTo(7, 7); mm.lineTo(0, 2); mm.lineTo(-7, 7); mm.closePath(); mm.fill(); mm.stroke();
    mm.restore();
  }

  function syncCamModeUI() {
    const G = KP.Story.G;
    const btn = $('btnCamMode');
    if (btn) {
      const labels = { lock: '🔒', orbit: '🔄', fps: '👁' };
      const titles = {
        lock: 'Lock View (Auto-Follow) [C]',
        orbit: 'Free Orbit (Pointer Lock) [C]',
        fps: 'First-Person (FPS) [V]'
      };
      btn.textContent = labels[G.camMode] || labels.lock;
      btn.title = titles[G.camMode] || titles.lock;
      btn.classList.toggle('active', G.camMode === 'lock');
    }
    document.querySelectorAll('.cam-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.cam === G.camMode);
    });
  }

  function syncMuteUI() {
    const muted = KP.Audio.isMuted();
    if ($('btnMute')) $('btnMute').textContent = muted ? '🔇' : '🔊';
    if ($('btnPauseMute')) $('btnPauseMute').textContent = muted ? '🔇 Suara: Mati' : '🔊 Suara: Nyala';
  }

  function toggleMute() {
    const muted = KP.Audio.toggle();
    syncMuteUI();
    if (KP.Save) KP.Save.setSetting('muted', muted);
    toast(muted ? '🔇 Suara dimatikan' : '🔊 Suara dinyalakan');
    return muted;
  }

  function syncLowFxUI() {
    const b = $('btnLowFx');
    if (b) b.textContent = KP.Story.G.lowFx
      ? '🌙 Mode Tenang: AKTIF (guncangan & kilat dikurangi)'
      : '✨ Efek Penuh: ON (klik untuk Mode Tenang)';
  }

  /* Koleksi ending & rekor terbaik (item 6) */
  function renderRecords() {
    const S = KP.Save;
    if (!S) return;
    const d = S.data;
    const icons = ['A', 'B', 'C', 'D'].map(id =>
      d.endings.indexOf(id) >= 0 ? `<span class="rec rec-on">● ${id}</span>` : `<span class="rec rec-off">○ ${id}</span>`
    ).join(' ');
    const el1 = $('records');
    if (el1) {
      el1.innerHTML = d.endings.length
        ? `<b>🏆 Koleksi ending:</b> ${icons}` +
          (d.best ? `<br><b>📈 Rekor terbaik:</b> Ending ${d.best.ending} · Hype ${Math.round(d.best.hype)} · Sanity ${Math.round(d.best.sanity)} · selesai ${d.best.clock}` : '')
        : '<b>🎬 Belum ada catatan</b> — selesaikan acaramu dan kumpulkan keempat ending!';
      el1.classList.remove('hidden');
    }
    const el2 = $('eRecords');
    if (el2) {
      el2.innerHTML = `<b>Koleksi ending:</b> ${icons}` +
        (d.best ? ` · <b>Rekor:</b> Ending ${d.best.ending} (Hype ${Math.round(d.best.hype)})` : '');
    }
  }

  /* ---------- Tutorial sebelum masuk level (3 halaman simple) ---------- */
  const TUT_PAGES = [
    {
      tag: 'TUTORIAL 1/3 · KONTROL',
      title: '🕹️ Kontrol Gerakan',
      body: '<div class="tut-keys">' +
        '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Gerak / stir kendaraan</span>' +
        '<span><kbd>Shift</kbd> Lari / turbo</span>' +
        '<span><kbd>E</kbd> Interaksi · naik/turun kendaraan</span>' +
        '<span><kbd>Space</kbd>/<kbd>J</kbd> Serang toa / klakson</span>' +
        '<span><kbd>F</kbd> Hadapkan kamera ke target misi</span>' +
        '<span><kbd>C</kbd> Kamera Lock ↔ Orbit · <kbd>V</kbd> FPS</span>' +
        '<span><kbd>Q</kbd>/<kbd>R</kbd> Putar kamera manual</span>' +
        '<span><kbd>P</kbd> Jeda · <kbd>M</kbd> Suara</span>' +
        '<span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Pilih opsi dialog</span>' +
        '<span>📱 Sentuh: joystick kiri · geser kanan · tombol aksi</span>' +
        '</div>'
    },
    {
      tag: 'TUTORIAL 2/3 · ISI LAYAR',
      title: '🎯 Isi Layar (Simple!)',
      body: '<ul class="tut-list">' +
        '<li>📋 <b>Objectives</b> (kiri atas) — daftar quest: ▶ misi aktif, ✔ selesai.</li>' +
        '<li>🧭 <b>Hint arah</b> muncul di bawah quest saat harus pindah lantai.</li>' +
        '<li>📊 <b>Stat</b> (kiri bawah) — ❤️ HP · 🧠 Sanity · 🔥 Hype · 🎪 Panggung · ⚡ Stamina. Menentukan ending-mu!</li>' +
        '<li>🔔 <b>Notifikasi</b> (kanan atas) — catatan event &amp; reward.</li>' +
        '<li>🗺️ <b>Minimap</b> (kanan bawah) — ★ = target quest, ? = side quest kampus.</li>' +
        '<li>🕐 <b>Jam</b> (tengah atas) — acara berjalan 08.00–17.00. Selesaikan sebelum kiamat!</li>' +
        '</ul>'
    },
    {
      tag: 'TUTORIAL 3/3 · PENTING',
      title: '🎪 Hal yang Perlu Tahu',
      body: '<ul class="tut-list">' +
        '<li>☕ <b>Dispenser</b> &amp; 🩹 <b>Pos P3K</b> — pulihkan HP/Sanity saat capek (ring hijau = siap).</li>' +
        '<li>🚗 <b>Kendaraan</b> di area parkir — tekan E untuk naik; bisa menabrak musuh!</li>' +
        '<li>🌮 <b>Side quest kampus</b> (tanda ?) — bonus Hype/Sanity, tidak memblokir misi utama.</li>' +
        '<li>📦 <b>Evakuasi kardus</b> saat banjir — angkat &amp; taruh di titik kuning.</li>' +
        '<li>👻 Di fase gelap… ada yang berbisik. Jangan terlalu dekat dengan yang penunggu.</li>' +
        '<li>🏆 <b>4 ending</b> menunggu — rekor &amp; koleksi tersimpan otomatis.</li>' +
        '</ul>'
    }
  ];

  let tutPage = 0, tutFrom = 'start', tutAuto = false;

  function renderTut() {
    const p = TUT_PAGES[tutPage];
    $('tutTag').textContent = p.tag;
    $('tutTitle').textContent = p.title;
    $('tutBody').innerHTML = p.body;
    $('tutPrev').classList.toggle('hidden', tutPage === 0);
    $('tutNext').textContent = tutPage === TUT_PAGES.length - 1 ? '🎪 MULAI ACARA' : 'Lanjut ▶';
  }

  function openTutorial(from, autoStart) {
    tutFrom = from || 'start';
    tutAuto = !!autoStart;
    tutPage = 0;
    renderTut();
    $('tutorial').classList.remove('hidden');
    if (tutFrom === 'pause') togglePause(false);
    anim({ targets: document.querySelector('.tut-card'), scale: [0.94, 1], opacity: [0, 1], duration: 260, easing: 'easeOutBack' });
  }

  function finishTutorial() {
    $('tutorial').classList.add('hidden');
    if (KP.Save) KP.Save.setSetting('tutorialSeen', true);
    if (tutAuto && tutFrom === 'start') KP.Main.enterPrologue();
  }

  function tutAdvance() {
    KP.Audio.click();
    if (tutPage < TUT_PAGES.length - 1) { tutPage++; renderTut(); }
    else finishTutorial();
  }

  function tutBack() {
    if (tutPage > 0) { tutPage--; renderTut(); KP.Audio.click(); }
  }

  function tutSkip() {
    KP.Audio.click();
    finishTutorial();
  }

  /* ---------- Settings (main page): nama, suara, render distance, tombol ---------- */
  let rebinding = null;

  function buildKeyGrid() {
    const grid = $('keyGrid');
    if (!grid) return;
    grid.innerHTML = '';
    KP.Input.ACTIONS.forEach(a => {
      const b = document.createElement('button');
      b.className = 'key-btn' + (rebinding === a.id ? ' rebinding' : '');
      b.innerHTML = `<span>${a.label}</span><b>${rebinding === a.id ? '…tekan' : KP.Input.keyName(KP.Input.getKeymap()[a.id][0])}</b>`;
      b.onclick = () => { KP.Audio.click(); rebinding = rebinding === a.id ? null : a.id; buildKeyGrid(); };
      grid.appendChild(b);
    });
  }

  function onRebindKey(e) {
    if (!rebinding || !$('settingsUI') || $('settingsUI').classList.contains('hidden')) return;
    e.preventDefault();
    const label = (KP.Input.ACTIONS.find(a => a.id === rebinding) || { label: rebinding }).label;
    KP.Input.setKey(rebinding, e.code);
    if (KP.Save) KP.Save.setSetting('keys', KP.Input.getKeymap());
    toast('🎮 ' + label + ' → ' + KP.Input.keyName(e.code));
    rebinding = null;
    buildKeyGrid();
  }

  function openSettings() {
    $('settingsUI').classList.remove('hidden');
    buildKeyGrid();
    anim({ targets: document.querySelector('.set-drawer'), translateX: [-40, 0], opacity: [0, 1], duration: 320, easing: 'easeOutCubic' });
  }

  function closeSettings() {
    $('settingsUI').classList.add('hidden');
    rebinding = null;
  }

  function togglePause(force) {
    const G = KP.Story.G;
    if (G.mode !== 'play' || dlg || G.studio) return;
    const next = typeof force === 'boolean' ? force : !G.paused;
    G.paused = next;
    G.keys = {};
    G.drag = false;
    $('pauseMenu').classList.toggle('hidden', !next);
    if (next) {
      if (document.pointerLockElement) document.exitPointerLock();
      syncCamModeUI();
      syncMuteUI();
      anim({ targets: document.querySelector('.pause-card'), scale: [0.92, 1], opacity: [0, 1], duration: 240, easing: 'easeOutBack' });
    }
  }

  /* ---------- Modeler Studio UI ---------- */
  function buildStudioUI() {
    const { PRESETS, Studio } = KP.Modeler;
    const styles = [
      ['organic', '✨ Organic Smooth'],
      ['lowpoly', '💎 Low-Poly'],
      ['blocky', '🧱 Blocky']
    ];
    const sBox = $('studioStyles');
    if (sBox) {
      sBox.innerHTML = '';
      styles.forEach(([id, label]) => {
        const b = document.createElement('button');
        b.className = 'chip' + (id === Studio.modelStyle ? ' active' : '');
        b.textContent = label;
        b.dataset.style = id;
        b.onclick = () => {
          KP.Audio.init(); KP.Audio.click();
          Studio.setModelStyle(id);
          refreshStudioChips();
        };
        sBox.appendChild(b);
      });
    }

    const pBox = $('studioPresets');
    pBox.innerHTML = '';
    PRESETS.forEach(p => {
      const b = document.createElement('button');
      b.className = 'chip' + (p.id === Studio.presetId ? ' active' : '');
      b.textContent = p.label;
      b.dataset.preset = p.id;
      b.onclick = () => {
        KP.Audio.init(); KP.Audio.click();
        Studio.setPreset(p.id);
        refreshStudioChips();
      };
      pBox.appendChild(b);
    });

    const exprs = [
      ['happy', '😄 Happy'], ['panic', '😱 Panic'], ['shock', '😲 Shock'],
      ['angry', '😠 Angry'], ['smug', '😏 Smug'], ['dizzy', '😵 Dizzy'], ['horror', '👁 Horror']
    ];
    const eBox = $('studioExprs');
    eBox.innerHTML = '';
    exprs.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = label;
      b.dataset.expr = id;
      b.onclick = () => {
        KP.Audio.init(); KP.Audio.click();
        Studio.setExpr(id);
        refreshStudioChips();
      };
      eBox.appendChild(b);
    });

    const anims = [
      ['idle', '🧍 Idle'], ['walk', '🚶 Walk'], ['run', '🏃 Run'],
      ['panic', '🙌 Panic'], ['cheer', '🎉 Cheer'], ['possessed', '👻 Possessed'],
      ['greet', '✨ Greet (Anime)'], ['attack', '📣 Sonic Blast'], ['jumpPop', '🦘 Jump Pop'], ['coffee', '☕ Coffee Boost'], ['spin', '🌀 Spin 360°']
    ];
    const aBox = $('studioAnims');
    aBox.innerHTML = '';
    anims.forEach(([id, label]) => {
      const b = document.createElement('button');
      const isEmote = ['greet', 'attack', 'jumpPop', 'coffee', 'spin'].includes(id);
      b.className = 'chip' + (isEmote ? ' anime-chip' : '');
      b.textContent = label;
      b.dataset.anim = id;
      b.onclick = () => {
        KP.Audio.init(); KP.Audio.click();
        Studio.triggerAnim(id);
        refreshStudioChips();
      };
      aBox.appendChild(b);
    });

    const toggles = [
      ['glasses', '👓 Kacamata'], ['headset', '🎧 Headset'], ['lanyard', '🪪 Lanyard'],
      ['prop', '🎒 Prop Jabatan'], ['ghost', '👻 Mode Hantu'], ['autoRotate', '🔄 Auto Putar']
    ];
    const tBox = $('studioToggles');
    tBox.innerHTML = '';
    toggles.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = label;
      b.dataset.toggle = id;
      b.onclick = () => {
        KP.Audio.init(); KP.Audio.click();
        Studio.toggleOption(id);
        refreshStudioChips();
      };
      tBox.appendChild(b);
    });
    refreshStudioChips();
  }

  function refreshStudioChips() {
    const { Studio } = KP.Modeler;
    document.querySelectorAll('#studioStyles .chip').forEach(b => b.classList.toggle('active', b.dataset.style === Studio.modelStyle));
    document.querySelectorAll('#studioPresets .chip').forEach(b => b.classList.toggle('active', b.dataset.preset === Studio.presetId));
    document.querySelectorAll('#studioExprs .chip').forEach(b => b.classList.toggle('active', b.dataset.expr === Studio.expr));
    document.querySelectorAll('#studioAnims .chip').forEach(b => {
      if (!b.classList.contains('anime-chip')) b.classList.toggle('active', b.dataset.anim === Studio.animMode);
    });
    document.querySelectorAll('#studioToggles .chip').forEach(b => {
      const k = b.dataset.toggle;
      const on = k === 'autoRotate' ? Studio.autoRotate : !!Studio.toggles[k];
      b.classList.toggle('active', on);
    });
  }

  function openStudio(fromMode) {
    const G = KP.Story.G;
    G.studioReturnMode = fromMode || G.mode;
    if (G.paused) togglePause(false);
    G.studio = true;
    $('start').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('cross').classList.add('hidden');
    $('modelerUI').classList.remove('hidden');
    KP.Modeler.Studio.open('ketua');
    buildStudioUI();
    anim({ targets: document.querySelector('.studio-drawer'), translateX: [-40, 0], opacity: [0, 1], duration: 360, easing: 'easeOutCubic' });
  }

  function closeStudio() {
    const G = KP.Story.G;
    G.studio = false;
    KP.Modeler.Studio.close();
    $('modelerUI').classList.add('hidden');
    if (G.studioReturnMode === 'play') {
      $('hud').classList.remove('hidden');
      $('cross').classList.toggle('hidden', !KP.NPCs.player.fps);
    } else {
      $('start').classList.remove('hidden');
      renderRecords();
    }
  }

  function updateHUD(dt) {
    const G = KP.Story.G, { PHASES, QUESTS, QUEST_ORDER } = KP.Story;
    const { player } = KP.NPCs, { floatBoxes } = KP.Effects;

    $('flash').style.opacity = (G.flash * (G.lowFx ? 0.35 : 1)).toFixed(2);
    const cf = $('cineFade');
    if (cf) {
      if (G.cine && G.cine.type === 'morning') {
        const k = G.cine.t / G.cine.dur;
        cf.style.opacity = ((k < 0.12 ? k / 0.12 : k > 0.88 ? (1 - k) / 0.12 : 1) * 0.92).toFixed(2);
      } else cf.style.opacity = '0';
    }
    G.flash = Math.max(0, G.flash - dt * 1.8);
    if (G.bannerT > 0) {
      G.bannerT -= dt;
      if (G.bannerT <= 0) $('banner').classList.remove('show');
    }
    let vg = 0;
    if (G.mode === 'play') {
      if (G.sanity < 40) vg = Math.max(vg, (1 - G.sanity / 40) * (0.65 + Math.sin(G.t * 5) * 0.25));
      if (G.hp < 35) vg = Math.max(vg, (1 - G.hp / 35) * (0.75 + Math.sin(G.t * 7) * 0.25));
      if (G.horror) vg = Math.max(vg, 0.25);
    }
    $('vignette').style.opacity = vg.toFixed(2);
    if (G.mode !== 'play' || G.studio) return;

    const q = G.step && QUESTS[G.step];
    const targetMarker = UI.targetMarker;
    const dropRing = UI.dropRing;

    // Marker target quest 3D + marker kardus target evakuasi (wayfinding, item 2)
    const tp = targetPos();
    if (tp && G.step !== 'evakuasi') {
      targetMarker.visible = true;
      targetMarker.position.set(tp.pos.x, tp.pos.y + 2.6, tp.pos.z);
    } else {
      targetMarker.visible = false;
    }
    floatBoxes.forEach(b => { b.mk.visible = b.goal && !b.taken && b.m.visible; });
    dropRing.visible = G.step === 'evakuasi';
    dropRing.scale.setScalar(1 + Math.sin(G.t * 5) * 0.08);

    const current = (!dlg && !G.cine && !G.paused) ? KP.Main.findInteraction() : null;
    UI.currentInteract = current;
    const showPrompt = current && !G.vehicle;
    const pr = $('prompt');
    pr.classList.toggle('hidden', !showPrompt);
    if (showPrompt) {
      const txt = '[E] ' + current.label;
      if (lastPromptText !== txt) {
        lastPromptText = txt;
        pr.textContent = txt;
        anim({ targets: pr, scale: [0.9, 1], duration: 220, easing: 'easeOutBack' });
      }
    } else {
      lastPromptText = '';
    }

    KP.Effects.updateWayfinding(player.pos, null, showPrompt ? current : null, !dlg && !G.cine && !G.paused, G.t);

    const vehHud = $('vehicleHud');
    if (vehHud) {
      vehHud.classList.toggle('hidden', !G.vehicle);
      if (G.vehicle) {
        $('vehName').textContent = '🚗 ' + G.vehicle.name;
        $('vehSpeed').textContent = Math.round(Math.abs(G.vehicle.speed) * 3.6) + ' km/j';
      }
    }

    hudAcc += dt;
    if (hudAcc < 0.08) return;
    hudAcc = 0;

    $('time').textContent = fmtTime(G.clock);
    $('phaseName').textContent = PHASES[G.phase].name;
    $('dayfill').style.width = ((G.clock - 480) / 540 * 100) + '%';

    for (const [f, val, nm] of [
      ['fHp', G.hp, 'Darah / HP'],
      ['fSan', G.sanity, 'Kewarasan / Sanity'],
      ['fHype', G.hype, 'Kelancaran / Hype'],
      ['fStage', G.stage, 'Kondisi Panggung'],
      ['fStam', G.stamina, 'Stamina Lari']
    ]) {
      $(f).style.width = clamp(val, 0, 100) + '%';
      $(f).parentNode.parentNode.title = nm + ': ' + Math.round(val);
    }
    $('stats').classList.toggle('low-sanity', G.sanity < 30);
    $('stats').classList.toggle('low-hp', G.hp < 35);
    const buffOn = G.coffeeBuff > 0;
    $('buffBadge').classList.toggle('hidden', !buffOn);
    if (buffOn) $('vBuff').textContent = Math.ceil(G.coffeeBuff);

    if (G.prologue) {
      const { MEET } = KP.Story;
      $('qPhase').textContent = 'H-1 · SEHARI SEBELUM ACARA';
      $('qTitle').textContent = 'Kenalan & Jelajahi Area';
      $('qDesc').textContent = 'Bangunan masih sepi. Dekati panitia kunci & tekan E untuk kenalan.';
      $('qNav').classList.add('hidden');
      const doneAll = G.met.size >= MEET.length;
      $('qList').innerHTML =
        MEET.map(m => `<li class="${G.met.has(m[0]) ? 'done' : ''}">${G.met.has(m[0]) ? '✔' : '○'} 🤝 ${m[1]}</li>`).join('') +
        `<li class="${doneAll ? 'done' : 'now'}">${doneAll ? '✔' : '▶'} 📅 Siap Hari H (${G.met.size}/${MEET.length})</li>`;
    } else {
      $('qPhase').textContent = PHASES[G.phase].name;
      $('qTitle').textContent = q ? q.title : 'Tarik napas sebentar…';
      let desc = q ? q.desc : 'Sesuatu akan segera terjadi. Seduh kopi dulu kalau sempat.';
      if (G.step === 'evakuasi') desc += ` (Aman: ${G.delivered}/${G.need} · Dibawa: ${player.carrying})`;
      $('qDesc').textContent = desc;

      // Petunjuk arah lintas lantai ke tangga yang benar (item 2)
      const qNavEl = $('qNav');
      const navHint = tp ? navPoint(tp.pos).hint : null;
      qNavEl.textContent = navHint ? '🧭 ' + navHint : '';
      qNavEl.classList.toggle('hidden', !navHint);

      const ids = QUEST_ORDER.filter(i => QUESTS[i].phase === G.phase);
      const cur = ids.indexOf(G.step);
      const html = ids.map((i, k) => {
        const done = G.done.has(i);
        return `<li class="${done ? 'done' : (k === cur ? 'now' : '')}">${done ? '✔' : (k === cur ? '▶' : '○')} ${QUESTS[i].title}</li>`;
      }).join('');
      if ($('qList').dataset.h !== html) { $('qList').dataset.h = html; $('qList').innerHTML = html; }
    }

    const vipOn = G.phase === 3 && !!G.step && !G.vipLeft;
    $('vip').classList.toggle('hidden', !vipOn);
    if (vipOn) {
      $('fVip').style.width = clamp(G.vip / 180 * 100, 0, 100) + '%';
      $('vip').title = 'Kesabaran Rektor: ' + Math.ceil(G.vip) + ' dtk';
      $('vip').classList.toggle('urgent', G.vip < 45);
    }

    const outdoors = Math.abs(player.pos.x) > 20.5 || Math.abs(player.pos.z) > 15.5;
    const flIdx = outdoors ? 3 : floorOf(player.pos.y + 0.3) - 1;
    [...$('floors').children].forEach((el, i) => el.classList.toggle('on', i === flIdx));
    drawMinimap();
  }

  function init() {
    const { scene, DROP_POS, FH: _f } = KP.World;
    void _f;
    const { MAT } = KP.Textures;
    const { makeMarker } = KP.Effects;

    // Terapkan settings tersimpan dari localStorage (item 6/7)
    if (KP.Save) {
      const set = KP.Save.data.settings;
      const Gs = KP.Story.G;
      if (typeof set.sens === 'number') {
        Gs.sensitivity = set.sens;
        $('sensRange').value = set.sens;
        $('sensVal').textContent = set.sens.toFixed(1) + '×';
      }
      Gs.lowFx = !!set.lowFx;
      if (set.muted) KP.Audio.toggle();
      Gs.playerName = set.name || 'Ketua';
      $('setName').value = Gs.playerName;
      const volV = typeof set.volume === 'number' ? set.volume : 0.7;
      KP.Audio.setVolume(volV);
      $('volRange').value = volV;
      $('volVal').textContent = Math.round(volV * 100) + '%';
      const rdV = typeof set.renderDist === 'number' ? set.renderDist : 1;
      KP.World.setRenderDistance(rdV);
      $('rdRange').value = rdV;
      $('rdVal').textContent = Math.round(rdV * 100) + '%';
      if (set.keys) KP.Input.applyKeys(set.keys);
    }
    syncMuteUI();
    syncLowFxUI();

    const targetMarker = makeMarker();
    const dropRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.09, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    dropRing.rotation.x = Math.PI / 2;
    dropRing.position.set(DROP_POS.x, KP.Utils.FH + 0.08, DROP_POS.z);
    dropRing.visible = false;
    scene.add(dropRing);

    const droppedBoxes = [0, 1, 2].map(i => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), MAT.box);
      m.position.set(DROP_POS.x + (i - 1) * 0.8, KP.Utils.FH + 0.29, DROP_POS.z);
      m.visible = false;
      m.castShadow = true;
      scene.add(m);
      return m;
    });

    // Wire HUD & Modal Buttons
    $('btnCamMode').addEventListener('click', () => {
      KP.Audio.init(); KP.Audio.click();
      KP.Input.cycleCamMode();
    });

    $('btnFocus').addEventListener('click', () => {
      KP.Audio.init(); KP.Audio.click();
      KP.Input.focusObjective();
    });
    $('btnPause').addEventListener('click', () => {
      KP.Audio.init(); KP.Audio.click();
      togglePause();
    });
    $('btnMute').addEventListener('click', () => { KP.Audio.init(); toggleMute(); });

    $('btnResume').addEventListener('click', () => { KP.Audio.click(); togglePause(false); });
    $('btnTut').addEventListener('click', () => { KP.Audio.init(); KP.Audio.click(); openTutorial('start'); });
    $('btnPauseTut').addEventListener('click', () => { KP.Audio.click(); openTutorial('pause'); });
    $('btnSettings').addEventListener('click', () => { KP.Audio.init(); KP.Audio.click(); openSettings(); });
    $('btnSetClose').addEventListener('click', () => { KP.Audio.click(); closeSettings(); });
    $('setName').addEventListener('input', e => {
      const v = e.target.value.trim() || 'Ketua';
      KP.Story.G.playerName = v;
      if (KP.Save) KP.Save.setSetting('name', v);
    });
    $('volRange').addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      KP.Audio.setVolume(v);
      $('volVal').textContent = Math.round(v * 100) + '%';
      if (KP.Save) KP.Save.setSetting('volume', v);
    });
    $('rdRange').addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      KP.World.setRenderDistance(v);
      $('rdVal').textContent = Math.round(v * 100) + '%';
      if (KP.Save) KP.Save.setSetting('renderDist', v);
    });
    window.addEventListener('keydown', onRebindKey, true);
    $('tutPrev').addEventListener('click', tutBack);
    $('tutNext').addEventListener('click', tutAdvance);
    $('tutSkip').addEventListener('click', tutSkip);
    $('btnPauseMute').addEventListener('click', () => { KP.Audio.init(); toggleMute(); });
    $('btnPauseStudio').addEventListener('click', () => { KP.Audio.click(); openStudio('play'); });
    $('btnLowFx').addEventListener('click', () => {
      KP.Audio.click();
      const G = KP.Story.G;
      G.lowFx = !G.lowFx;
      syncLowFxUI();
      if (KP.Save) KP.Save.setSetting('lowFx', G.lowFx);
    });
    $('btnFull').addEventListener('click', () => {
      KP.Audio.click();
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen();
      } catch (err) { /* browser menolak fullscreen */ }
    });
    $('btnPauseRestart').addEventListener('click', () => {
      KP.Audio.click();
      togglePause(false);
      KP.Main.resetGame();
      KP.Main.beginPlay();
    });

    document.querySelectorAll('.cam-btn').forEach(b => {
      b.addEventListener('click', () => {
        KP.Audio.click();
        KP.Input.setCamMode(b.dataset.cam);
      });
    });

    $('sensRange').addEventListener('input', e => {
      const v = parseFloat(e.target.value) || 1.0;
      KP.Story.G.sensitivity = v;
      $('sensVal').textContent = v.toFixed(1) + '×';
      if (KP.Save) KP.Save.setSetting('sens', v);
    });

    $('btnOpenStudio').addEventListener('click', () => {
      KP.Audio.init(); KP.Audio.click();
      openStudio('intro');
    });
    $('btnCloseStudio').addEventListener('click', () => {
      KP.Audio.click();
      closeStudio();
    });

    Object.assign(UI, {
      targetMarker, dropRing, droppedBoxes,
      currentInteract: null,
      getDlg: () => dlg,
      navPoint, targetPos,
      toast, banner, showStatDeltas,
      openDialog, finishTyping, updateDialog, chooseOption, closeDialog,
      drawMinimap, updateHUD,
      syncCamModeUI, syncMuteUI, togglePause, toggleMute, syncLowFxUI, renderRecords,
      openTutorial, tutAdvance, tutBack, tutSkip,
      openSettings, closeSettings,
      openStudio, closeStudio
    });
  }

  UI.init = init;
  KP.UI = UI;
})();
