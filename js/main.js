(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { $, clamp, lerp, rand, pick, V3, floorOf, fmtTime, FH, anim } = KP.Utils;

  const Main = {};

  function later(sec, fn) { KP.Story.G.timers.push({ t: sec, fn }); }

  /* Jeda napas: pemulihan Sanity saat fase besar berhasil dilewati (item 4 —
     menyeimbangkan jalur Profesional yang biaya Sanity-nya paling tinggi). */
  function breathe(amount, label) {
    const G = KP.Story.G;
    G.sanity = clamp(G.sanity + amount, 0, 100);
    KP.UI.showStatDeltas([[amount, 'Sanity']]);
    KP.UI.toast('😮‍💨 ' + label + ' ▲ +' + amount + ' Sanity');
  }

  function setStep(id) {
    const G = KP.Story.G, { QUESTS } = KP.Story;
    G.step = id;
    if (id && QUESTS[id]) {
      G.phase = QUESTS[id].phase;
      KP.UI.toast('📋 Quest baru: ' + QUESTS[id].title);
    }
  }

  function bumpClock(min) {
    const G = KP.Story.G, { PHASES } = KP.Story;
    G.clock = Math.min(G.clock + min, PHASES[G.phase].cap);
  }

  function setPhaseClock(p) {
    const G = KP.Story.G, { PHASES } = KP.Story;
    G.phase = p;
    G.clock = Math.max(G.clock, PHASES[p].start);
  }

  function questDialog(id) {
    KP.UI.openDialog(Object.assign({}, KP.Story.STORY[id], { onDone: () => completeStep(id) }));
  }

  function freeDodi() {
    const c = KP.NPCs.key.dodi.ch;
    c.setGhost(false);
    c.setExpr('dizzy');
    c.mode = 'idle';
    KP.NPCs.key.dodi.freed = true;
    KP.Audio.good();
    c.playEmote('jumpPop');
  }

  function startMeteor() {
    const G = KP.Story.G;
    setPhaseClock(2);
    breathe(8, 'Pembukaan sukses — jeda napas sejenak.');
    G.led = null;
    G.audienceCheer = false;
    G.step = null;
    G.cine = { type: 'meteor', t: 0, dur: 8, hit: false };
    KP.Effects.meteor.visible = true;
    KP.Audio.meteor();
    KP.UI.banner('⚠ BENDA LANGIT TERDETEKSI', 'Itu bukan bagian dari rundown!', 3);
    KP.Effects.drawLED(G.t);
  }

  function meteorImpact() {
    const G = KP.Story.G, { key, player } = KP.NPCs, E = KP.Effects, W = KP.World;
    E.meteor.visible = false;
    W.roofPatch.visible = false;
    E.meteorRock.visible = true;
    E.scorch.visible = true;
    E.setFireLevel(1);
    G.fireTarget = 1;
    E.fireCollider.on = true;
    E.spawnDebris();
    KP.Audio.boom();
    G.shake = 1.6;
    G.flash = 1;
    G.sanity = clamp(G.sanity - 4, 1, 100);
    G.stage = clamp(G.stage - 10, 0, 100);
    G.weather = 'cloud';
    G.audiencePanic = true;
    player.ch.playEmote('shock');
    for (let i = 0; i < 36; i++) {
      E.emit('smoke', V3(13 + rand(-3, 3), rand(10.5, 16), -11.5 + rand(-3, 3)), V3(rand(-3, 3), rand(0, 4), rand(-3, 3)), rand(1.5, 3.5), 1.5, 6, 0.9);
    }
    KP.NPCs.placeNPC(key.perkap, 11.3, 10, -6.8, -0.4);
    key.perkap.ch.mode = 'panic'; key.perkap.ch.setExpr('shock');
    key.acara.ch.setExpr('shock');
    key.mc.ch.mode = 'panic'; key.mc.ch.setExpr('shock');
    key.rektor.ch.setExpr('shock');
    KP.UI.banner('☄ METEOR JATUH!', 'Atap Lantai 3 jebol dan terbakar', 3.5);
  }

  function startFlood() {
    const G = KP.Story.G, { key } = KP.NPCs, E = KP.Effects;
    if (G.mode !== 'play') return;
    G.weather = 'storm';
    G.cine = { type: 'flood', t: 0, dur: 7 };
    E.setWaterTarget(0.72);
    E.rain.visible = true;
    G.doorsOpen = true;
    G.audiencePanic = false;
    G.flash = 0.8;
    KP.Audio.thunder();
    G.sanity = clamp(G.sanity - 4, 1, 100);
    G.led = ['MOHON TENANG', 'Air ini bagian dari… wahana air'];
    G.audienceCheer = false;
    KP.UI.banner('🌊 BANJIR BANDANG!', 'Pipa utama jebol — Lantai 1 terendam', 4);
    KP.NPCs.placeNPC(key.konsumsi, -12.4, 0, 10.4, 1.2);
    key.konsumsi.ch.mode = 'panic'; key.konsumsi.ch.setExpr('shock');
    E.floatBoxes.forEach(b => { b.m.visible = true; b.taken = false; });
    key.regis.ch.mode = 'panic'; key.regis.ch.setExpr('panic');
    setStep('logistik');
    KP.Effects.drawLED(G.t);
  }

  function startHorror() {
    const G = KP.Story.G, { key, npcs, player, placeNPC } = KP.NPCs, W = KP.World;
    if (G.mode !== 'play') return;
    breathe(10, 'Logistik selamat — tarik napas sebelum gelap.');
    setPhaseClock(3);
    G.horror = true;
    G.flicker = 2.2;
    G.audiencePanic = false;
    G.led = null;
    KP.Effects.setConfTime(0);
    KP.Audio.powerdown();
    KP.Audio.music('horror');
    later(1.6, () => KP.Audio.scare());
    G.sanity = clamp(G.sanity - 6, 1, 100);
    G.vip = 180;
    G.rektorUsed = false;
    G.fireTarget = Math.min(G.fireTarget, 0.2);
    W.doorCollider.on = true;
    G.doorOpen = false;
    // Anti soft-lock: pemain yang (masih) berada DI DALAM Ruang Kontrol ikut
    // didorong keluar sebelum pintu mengunci — bukan hanya yang di ambang pintu.
    if (player.pos.y > 9 && player.pos.z > 8.4 && Math.abs(player.pos.x) < 7.3) player.pos.z = 7.4;

    placeNPC(key.dodi, -13.6, 10, 3.2, 1.7); key.dodi.ch.setGhost(true); key.dodi.ch.mode = 'possessed';
    placeNPC(key.operator, 1.4, 10, 10.2, Math.PI); key.operator.ch.setExpr('panic'); key.operator.ch.mode = 'nervous';
    placeNPC(key.perkap, 13, 10, 1.5, -1.5); key.perkap.ch.mode = 'nervous'; key.perkap.ch.setExpr('panic');
    placeNPC(key.konsumsi, 4, FH, 12.3, 3.1); key.konsumsi.ch.mode = 'nervous'; key.konsumsi.ch.setExpr('panic');
    key.satpam.ch.setExpr('neutral');
    key.mc.ch.mode = 'nervous'; key.mc.ch.setExpr('panic');
    key.rektor.ch.setExpr('angry');
    key.acara.ch.setExpr('panic');

    let w = 0, s = 0;
    for (const n of npcs) {
      if (n.kind === 'walker' && (w++) % 3 === 1) n.ch.setGhost(true);
      else if (n.kind === 'seated') { if ((s++) % 7 === 3) n.ch.setGhost(true); else n.ch.setExpr(s % 2 ? 'shock' : 'panic'); }
      else if (!n.id) n.ch.setExpr('panic');
    }
    player.ch.setExpr('shock');
    player.ch.playEmote('shock');
    KP.UI.banner('LISTRIK PADAM', 'Senter HP menyala otomatis… ada yang berbisik', 4.5);
    setStep('pintu');
    KP.Effects.drawLED(G.t);
  }

  function startFinale() {
    const G = KP.Story.G, { key, npcs, player, placeNPC } = KP.NPCs;
    setPhaseClock(4);
    breathe(15, 'Listrik pulang! Semangat panitia pulih.');
    // Kondisi Panggung ikut menentukan semangat penonton di penutupan (item 4)
    const stageMod = Math.round((G.stage - 50) * 0.12);
    if (stageMod) {
      G.hype = clamp(G.hype + stageMod, 0, 100);
      KP.UI.showStatDeltas([[stageMod, 'Hype']]);
    }
    G.horror = false;
    G.finale = true;
    KP.Effects.setWaterTarget(0.28);
    G.weather = 'dusk';
    KP.Effects.rain.visible = false;
    KP.Audio.music('finale');
    KP.Audio.fanfare();
    KP.Effects.setConfTime(6);
    G.audienceCheer = true;
    G.led = ['PENUTUPAN', 'The show must go on!'];
    for (const n of npcs) {
      n.ch.setGhost(false);
      n.ch.setExpr(n.kind === 'seated' || n.kind === 'walker' ? pick(['happy', 'happy', 'shock', 'dizzy']) : n.ch.expr);
    }
    const shade = npcs.find(n => n.kind === 'walker' && n.home[1] === 10);
    if (shade) {
      shade.ch.setGhost(true);
      shade.static = true;
      placeNPC(shade, -7.5, 10, 4.7, Math.PI * 0.9);
      shade.ch.mode = 'possessed';
    }
    key.dodi.ch.setExpr('happy');
    key.mc.ch.mode = 'cheer'; key.mc.ch.setExpr('happy');
    key.operator.ch.setExpr('happy'); key.operator.ch.mode = 'idle';
    key.rektor.hidden = !!G.vipLeft;
    key.rektor.ch.setExpr('neutral');
    player.ch.setExpr('happy');
    player.ch.playEmote('cheer');
    KP.UI.banner('LISTRIK PULIH!', 'Kembali ke panggung Lantai 2 untuk penutupan', 4);
    setStep('pidato');
    KP.Effects.drawLED(G.t);
  }

  function decideEnding() {
    const G = KP.Story.G;
    if (G.sanity < 35 && G.hype >= 55) return 'B';
    if (G.sanity >= 35 && G.hype >= 70 && G.stage >= 35 && G.tags.nekat < 4) return 'A';
    return 'C';
  }

  /* ---------- Prologue H-1 & cutscene pagi Hari H ---------- */
  const HARI_POS = V3(0, 0, 18.5);
  const MEET_IDS = KP.Story.MEET.map(m => m[0]);

  function meetNPC(n) {
    const G = KP.Story.G;
    if (MEET_IDS.indexOf(n.id) < 0 || G.met.has(n.id)) { smallTalk(n); return; }
    G.met.add(n.id);
    n.ch.playEmote('greet');
    n.ch.setExpr('happy');
    KP.Audio.good();
    G.log.push('Kenalan: ' + n.name);
    KP.UI.toast(`🤝 Kenalan dengan ${n.name} (${n.role}) ✓ (${G.met.size}/${MEET_IDS.length})`);
    if (G.met.size >= MEET_IDS.length) {
      KP.UI.banner('📅 SIAP UNTUK HARI H!', 'Tekan 📅 di depan gedung untuk memulai hari H.', 4);
      KP.Audio.fanfare();
    }
  }

  function enterPrologue() {
    const G = KP.Story.G;
    resetGame();
    G.prologue = true;
    G.met = new Set();
    G.mode = 'play';
    $('start').classList.add('hidden');
    $('ending').classList.add('hidden');
    $('tutorial').classList.add('hidden');
    $('hud').classList.remove('hidden');
    KP.Input.setCamMode(G.camMode || 'lock');
    KP.UI.syncMuteUI();
    KP.UI.syncLowFxUI();
    setStep(null);
    KP.Audio.init();
    KP.Audio.music('happy');
    KP.Audio.rain(0);
    KP.Audio.water(0);
    KP.UI.banner('H-1 · SEHARI SEBELUM ACARA', 'Bangunan masih sepi. Kenalan & jelajahi area dulu.', 4.5);
    KP.UI.toast('🤝 Dekati panitia kunci lalu tekan E untuk kenalan.');
    if (document.activeElement) document.activeElement.blur();
  }

  function hariHGate() {
    const G = KP.Story.G;
    if (G.met.size >= MEET_IDS.length) { morningCutscene(); return; }
    KP.UI.openDialog({
      who: 'konsumsi',
      speaker: { name: 'Pintu Hari H', role: 'Jeda rencana' },
      text: `Baru ${G.met.size}/${MEET_IDS.length} panitia yang kamu kenali. Mau lanjut ke Hari H meski ada yang belum sapajalan?`,
      choices: [
        { tag: 'pro', text: 'Lanjut ke Hari H.', action: () => morningCutscene() },
        { tag: 'ngeles', text: 'Masih — aku mau kenalan dulu.', action: () => {} }
      ]
    });
  }

  function morningCutscene() {
    const G = KP.Story.G;
    if (KP.UI.getDlg()) KP.UI.closeDialog();
    G.cine = { type: 'morning', t: 0, dur: 9 };
    G.shake = 0;
    KP.Audio.alarm();
    later(0.6, () => KP.UI.banner('⏰ 06.30 — HARI H', 'Ponselmu bergetar tanpa henti…', 2.6));
    const calls = [
      ['📞 Sinta (Konsumsi)', '"Ketua! Vendor masih di kasur — nasi kotak mana!"'],
      ['📞 Dimas (Acara)', '"Gong ketinggalan di kosan Rio. Rio ketinggalan di mimpi."'],
      ['📞 Kevin (MC)', '"K-ketua… lututku resign. Tolong dampingi aku."'],
      ['📞 Pak Darto (Satpam)', '"Gedung ramai hari ini, Ketua. Jangan lupa kunci kontrol."'],
      ['📞 Mbak Ayu (Operator)', '"Panel utama basah. Genset tinggal napas terakhir."']
    ];
    calls.forEach((c, i) => later(1.6 + i * 1.35, () => {
      KP.Audio.phone();
      KP.UI.toast(c[0] + ': ' + c[1]);
    }));
    later(8.4, () => {
      G.cine = null;
      G.prologue = false;
      beginPlay();
      KP.UI.toast('🌅 Selamat pagi, ' + (G.playerName || 'Ketua') + '! Acara dimulai 08.00.');
    });
  }

  function endGame(id) {
    const G = KP.Story.G, { ENDINGS } = KP.Story;
    if (KP.UI.getDlg()) KP.UI.closeDialog();
    G.mode = 'ending';
    G.paused = false;
    G.ending = id;
    G.cine = null;
    G.timers = [];
    KP.Input.releasePointer();
    const E = ENDINGS[id];
    $('hud').classList.add('hidden');
    $('pauseMenu').classList.add('hidden');
    $('cross').classList.add('hidden');
    $('banner').classList.remove('show');
    $('eTag').textContent = 'CAMPUS GRAND FEST · TAMAT';
    $('eIcon').textContent = E.icon;
    $('eTitle').textContent = E.title;
    $('eTitle').style.color = E.color;
    let extra = '';
    if (G.vipLeft && id !== 'D') extra = ' (Catatan: Rektor sempat kabur saat gelap, dan hanya menonton akhir acara lewat siaran ulang.)';
    else if (id === 'C' && G.stage < 35) extra = ' (Catatan: Panggung yang nyaris rubuh membuat penonton lebih mengingat lampu yang mati daripada lagunya.)';
    else if (id === 'C' && G.tags.nekat >= 4) extra = ' (Catatan: Kaum netter ternyata lebih mengagumi video "nekat"-mu daripada rundown aslinya.)';
    $('eText').textContent = E.text + extra;
    $('eStats').innerHTML =
      [['Sanity', G.sanity], ['Hype', G.hype], ['Panggung', G.stage]]
        .map(s => `<div class="panel"><b>${Math.round(s[1])}</b>${s[0]}</div>`).join('') +
      `<div class="panel"><b>${fmtTime(G.clock)}</b>Jam berakhir</div>`;
    $('eLog').innerHTML = G.log.length ? '<b>Jejak keputusanmu:</b><br>' + G.log.join(' • ') : 'Kamu pergi sebelum sempat memutuskan apa pun.';
    // Koleksi ending & rekor terbaik tersimpan di localStorage (item 6)
    const newEnding = KP.Save.unlockEnding(id);
    const newRecord = KP.Save.recordRun({ ending: id, hype: Math.round(G.hype), sanity: Math.round(G.sanity), stage: Math.round(G.stage), clock: fmtTime(G.clock) });
    KP.UI.renderRecords();
    if (newEnding) $('eRecords').insertAdjacentHTML('beforeend', ' <b class="rec-new">🎉 Ending baru terbuka!</b>');
    if (newRecord) $('eRecords').insertAdjacentHTML('beforeend', ' <b class="rec-new">📈 Rekor baru!</b>');
    $('ending').classList.remove('hidden');
    $('ending').scrollTop = 0;
    anim({ targets: $('ending').querySelectorAll('#eTag, #eIcon, #eTitle, #eText, #eStats, #eLog, #btnAgain'), opacity: [0, 1], translateY: [18, 0], delay: window.anime ? window.anime.stagger(70) : 0, duration: 480, easing: 'easeOutCubic' });

    KP.Effects.rain.visible = id === 'C' || id === 'D';
    if (id === 'A') { KP.Effects.setConfTime(9999); KP.Audio.music('finale'); KP.Audio.fanfare(); }
    else if (id === 'B') { G.horror = true; G.flicker = 0; KP.Effects.setConfTime(0); KP.Audio.music('horror'); KP.Audio.scare(); KP.NPCs.player.ch.setGhost(true); }
    else if (id === 'C') { KP.Effects.setConfTime(G.stage >= 45 && G.hype >= 55 ? 9999 : 12); KP.Audio.music('happy'); }
    else { KP.Audio.music('off'); KP.Audio.bad(); }
  }

  function completeStep(id) {
    const G = KP.Story.G, { STORY } = KP.Story, { key } = KP.NPCs;
    if (id !== 'rektor') bumpClock(25); // Rektor = interaksi opsional, tidak memakan waktu quest (item 11)
    const npc = key[STORY[id] ? STORY[id].who : 'mc'];
    if (npc && !npc.ch.ghost && G.phase === 1) npc.ch.setExpr('happy');
    switch (id) {
      case 'konsumsi': setStep('acara'); break;
      case 'acara':
        setStep('mc');
        G.led = ['SELAMAT PAGI!!!', 'Acara RESMI dibuka'];
        KP.Effects.setConfTime(12);
        KP.Audio.fanfare();
        break;
      case 'mc':
        key.mc.ch.mode = 'cheer';
        key.mc.ch.playEmote('cheer');
        setStep(null);
        G.audienceCheer = true;
        KP.Effects.setConfTime(8);
        KP.UI.toast('🎉 Pembukaan sukses! Semuanya terasa… terlalu lancar.');
        later(5, startMeteor);
        break;
      case 'perkap': setStep('operator'); key.perkap.ch.mode = 'idle'; break;
      case 'operator':
        setStep(null);
        G.led = ['SPECIAL EFFECT!', 'Tepuk tangan untuk meteornya!'];
        G.audiencePanic = false;
        G.audienceCheer = true;
        KP.Effects.setConfTime(8);
        KP.UI.toast('👏 Penonton percaya! Tapi… kok langit mendung sekali?');
        later(8, startFlood);
        break;
      case 'logistik':
        setStep('evakuasi');
        KP.Effects.floatBoxes.forEach((b, i) => { b.goal = i < G.need; });
        break;
      case 'satpam':
        G.hasKey = true;
        KP.UI.toast('🔑 Kunci ruang kontrol didapat! Tapi ada yang menunggumu di Lantai 3…');
        setStep('dodi');
        break;
      case 'dodi': setStep('buka'); break;
      case 'operator2': startFinale(); break;
      case 'speech1':
        KP.UI.openDialog(Object.assign(
          {},
          STORY.speech2,
          G.vipLeft ? { text: 'Jam hampir 17.00. Kursi Rektor kosong, tapi beliau menonton siaran langsung dari mobilnya. Kakimu mulai terasa seperti agar-agar. Bagaimana kamu menutup Campus Grand Fest?' } : {},
          { onDone: () => completeStep('speech2') }
        ));
        break;
      case 'speech2':
        setStep(null);
        G.clock = 1020;
        KP.Audio.fanfare();
        KP.Effects.setConfTime(20);
        later(1.2, () => endGame(decideEnding()));
        break;
      case 'rektor':
        G.rektorUsed = true;
        G.vip = Math.min(G.vip, 240);
        key.rektor.ch.setExpr('neutral');
        break;
    }
  }

  function crisisCheck() {
    const G = KP.Story.G;
    if (G.sanity > 0 || KP.UI.getDlg() || G.cine || G.mode !== 'play') return;
    const second = G.crisisUsed;
    G.crisisUsed = true;
    const choices = [{ tag: 'nekat', text: 'KABUR lewat pintu darurat Lantai 1. Ke luar negeri. Selamanya.', action: () => endGame('D') }];
    if (!second) {
      choices.push({
        tag: 'pro',
        text: 'Tampar pipi sendiri dan bertahan (kesempatan terakhir).',
        action: () => { G.sanity = 22; KP.UI.toast('🧠 Sanity dipulihkan sedikit. Cari dispenser!'); }
      });
    }
    KP.UI.openDialog({
      who: 'konsumsi',
      speaker: { name: 'Suara Hatimu', role: 'Kewarasan habis' },
      text: second
        ? 'Sudah cukup. Kakimu bergerak sendiri menuju lampu hijau bertuliskan EXIT. Tidak ada yang bisa menghentikanmu sekarang.'
        : 'Telingamu berdenging. Semua orang memanggil “KETUAAA” bersamaan. Pintu darurat di Lantai 1 terlihat sangat… sangat indah.',
      choices
    });
  }

  /* ---------- Interactions ---------- */
  function useDoor() {
    const G = KP.Story.G, W = KP.World, Sound = KP.Audio;
    if (G.step === 'pintu') {
      Sound.bad();
      KP.UI.toast('🔒 Terkunci! Dari dalam terdengar: “Minta kunci ke Pak Darto… Lantai 1…”');
      setStep('satpam');
      bumpClock(20);
    } else if (G.step === 'buka') {
      G.doorOpen = true;
      W.doorCollider.on = false;
      Sound.pickup();
      Sound.scare();
      KP.UI.toast('🔓 Pintu terbuka dengan derit panjang…');
      setStep('operator2');
      bumpClock(15);
    } else {
      KP.UI.toast(G.step === 'dodi' ? '🔑 Kunci ada, tapi Dodi menjerit tiap kamu mendekati lubang kunci. Tenangkan dia dulu.' : '🔒 Masih terkunci.');
    }
  }

  function smallTalk(n) {
    const G = KP.Story.G, { key, player } = KP.NPCs, { AMBIENT } = KP.Story;
    const lines = {
      konsumsi: 'Kalau ada yang nanya risol, bilang habis.',
      satpam: 'Saya jaga gedung ini 20 tahun. Yang saya jaga belum tentu manusia.',
      mc: 'Cek… satu… dua… aku masih hidup.',
      rektor: 'Saya tunggu penutupannya, Ketua.',
      acara: 'Rundown versi 28 sedang loading…',
      perkap: 'Siapa yang pinjam lakban dan tidak balikin?!',
      operator: 'Jangan sentuh fader-ku.',
      dodi: key.dodi.freed ? 'Leherku pegel banget. Aku tadi ngapain?' : 'Dekorasinya udah miring belum, Ketua?',
      dokum: 'Senyum, Ketua! …yah, muka stresnya lebih estetik.',
      regis: 'Tanda tangan dulu ya, Kak. Walaupun Kakak ketuanya.'
    };
    const text = (G.horror && n.ch.ghost)
      ? '…kenapa kamu bisa melihatku…?'
      : (G.phase === 3 || !n.id ? pick(AMBIENT[G.phase]) : (lines[n.id] || pick(AMBIENT[G.phase])));
    KP.UI.toast(`💬 ${n.name}: “${text}”`);
    KP.Audio.blip();
    if (G.horror && n.ch.ghost) {
      KP.Audio.scare();
      G.sanity = clamp(G.sanity - 2, 0, 100);
      player.ch.playEmote('shock');
    } else {
      n.ch.playEmote('greet');
    }
    const p = n.ch.group.position;
    if (n.kind !== 'seated') n.ch.group.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
    n.wait = 2.5;
  }

  function interactables() {
    const G = KP.Story.G, { QUESTS, STORY } = KP.Story, { npcs, player } = KP.NPCs;
    const { DOOR_POS, PODIUM_POS, DROP_POS, EXIT_POS, dispensers, medkits } = KP.World;
    const { floatBoxes } = KP.Effects, { droppedBoxes } = KP.UI;
    const list = [], q = G.step && QUESTS[G.step];

    if (G.vehicle) {
      list.push({
        pos: G.vehicle.pos,
        r: 99,
        pri: 0,
        label: `Turun dari ${G.vehicle.name}`,
        use: () => KP.Vehicles.exit()
      });
      return list;
    }

    if (KP.Vehicles) {
      for (const v of KP.Vehicles.list) {
        list.push({
          pos: v.pos,
          r: 2.7,
          pri: 2,
          label: `Naik ${v.name} 🚗`,
          use: () => KP.Vehicles.enter(v)
        });
      }
    }

    for (const mk of medkits) {
      const ready = mk.cooldown <= 0;
      list.push({
        pos: mk.pos,
        r: 2.0,
        pri: 3,
        label: ready ? 'Pakai Kotak P3K (+40 HP) 🩹' : `Pos P3K isi ulang (${Math.ceil(mk.cooldown)}d)`,
        use: () => {
          if (mk.cooldown > 0) { KP.UI.toast('🩹 Kotak P3K sedang diisi ulang!'); return; }
          mk.cooldown = 18;
          KP.Combat.healPlayer(40, 'Pos P3K');
        }
      });
    }

    for (const n of npcs) {
      if (n.hidden) continue;
      const pos = n.ch.group.position;
      if (n.id) {
        const isQ = q && q.npc === n.id;
        const isVip = n.id === 'rektor' && G.step && G.phase === 3 && !G.rektorUsed;
        list.push({
          pos, r: isQ ? 2.9 : 2.5, pri: isQ ? 0 : (isVip ? 1 : 2),
          label: `Bicara dengan ${n.name} (${n.role})`,
          use: () => {
            if (G.prologue) { meetNPC(n); return; }
            if (isQ) questDialog(G.step);
            else if (isVip) questDialog('rektor');
            else smallTalk(n);
          }
        });
      } else if (n.kind !== 'seated') {
        list.push({ pos, r: 1.7, pri: 5, label: `Sapa ${n.name}`, use: () => smallTalk(n) });
      }
    }

    if (G.step === 'pintu' || G.step === 'satpam' || G.step === 'dodi' || G.step === 'buka') {
      list.push({ pos: DOOR_POS, r: 2.2, pri: G.step === 'buka' || G.step === 'pintu' ? 0 : 3, label: G.step === 'buka' ? 'Buka pintu dengan kunci 🔑' : 'Periksa pintu ruang kontrol', use: useDoor });
    }
    if (G.step === 'pidato') list.push({ pos: PODIUM_POS, r: 2.4, pri: 0, label: 'Mulai pidato penutupan 🎤', use: () => questDialog('speech1') });

    if (G.step === 'evakuasi') {
      for (const b of floatBoxes) {
        if (b.goal && !b.taken) {
          list.push({
            pos: b.m.position, r: 2.1, pri: 0, label: 'Angkat kardus konsumsi 📦',
            use: () => {
              b.taken = true; b.m.visible = false; b.mk.visible = false;
              player.carrying++;
              player.ch.playEmote('pickup');
              KP.Audio.pickup();
              KP.UI.toast(`📦 Kardus diangkat (${G.delivered + player.carrying}/${G.need})`);
            }
          });
        }
      }
      if (player.carrying > 0) {
        list.push({
          pos: DROP_POS, r: 2.6, pri: 0, label: `Taruh ${player.carrying} kardus di sini`,
          use: () => {
            for (let i = 0; i < player.carrying; i++) droppedBoxes[G.delivered + i].visible = true;
            G.delivered += player.carrying;
            player.carrying = 0;
            player.ch.playEmote('cheer');
            KP.Audio.good();
            if (G.delivered >= G.need) {
              G.hype = clamp(G.hype + 3, 0, 100);
              setStep(null);
              bumpClock(30);
              KP.UI.toast('✅ Logistik aman! Nasi kotak selamat dari tragedi.');
              later(5, startHorror);
            } else {
              KP.UI.toast(`📦 ${G.delivered}/${G.need} aman. Ambil sisanya!`);
            }
          }
        });
      }
    }

    for (const d of dispensers) {
      const ready = d.ready !== G.phase;
      list.push({
        pos: d.pos, r: 1.8, pri: 4,
        label: ready ? 'Seduh kopi sachet (+15 HP, +10 Sanity, +15d Boost) ☕' : 'Dispenser kosong sampai fase berikutnya',
        use: () => {
          if (!ready) { KP.UI.toast('Galonnya perlu waktu. Coba lagi di fase berikutnya.'); return; }
          d.ready = G.phase;
          G.sanity = clamp(G.sanity + 10, 0, 100);
          G.hp = Math.min(G.maxHp, G.hp + 15);
          G.stamina = 100;
          G.coffeeBuff = 15;
          player.ch.playEmote('coffee');
          KP.Audio.coffee();
          KP.UI.showStatDeltas([[15, 'HP'], [10, 'Sanity'], [15, 'd Kafein']]);
          KP.UI.toast('☕ Kopi sachet! ▲ +15 HP · +10 Sanity · Stamina Kebal 15 detik!');
        }
      });
    }

    list.push({
      pos: EXIT_POS, r: 2.2, pri: 4, label: 'Pintu darurat 🚪',
      use: () => KP.UI.openDialog({
        who: 'konsumsi',
        speaker: { name: 'Pintu Darurat', role: 'Godaan terbesar' },
        text: 'Di balik pintu ini ada udara segar, bandara, dan hidup tanpa grup panitia. Kalau kamu keluar sekarang, tidak ada jalan kembali.',
        choices: [
          { tag: 'pro', text: 'Tidak. Aku ketuanya. Kembali bertugas.', action: () => {} },
          { tag: 'nekat', text: 'Kabur ke luar negeri. Selamat tinggal, kepanitiaan.', action: () => endGame('D') }
        ]
      })
    });

    /* ----- Konten opsional kampus (item 3): food truck, air mancur, gerbang ----- */
    if (G.prologue) {
      list.push({
        pos: HARI_POS, r: 3.0, pri: 0,
        label: G.met.size >= MEET_IDS.length ? '📅 Mulai Hari H!' : `📅 Hari H (kenalan ${G.met.size}/${MEET_IDS.length})`,
        use: hariHGate
      });
    }
    const side = G.side;
    if (side) {
      if (!side.snack && KP.World.SNACK_POS) {
        list.push({
          pos: KP.World.SNACK_POS, r: 2.6, pri: 3, label: '🌮 Bantu katering cadangan di food truck',
          use: () => KP.UI.openDialog(Object.assign({}, STORY.truck, {
            onDone: () => { side.snack = true; KP.UI.toast('✅ Misi kampus selesai! Jurumasak katering cadangan berterima kasih.'); }
          }))
        });
      }
      if (!side.photo && KP.World.PHOTO_POS) {
        list.push({
          pos: KP.World.PHOTO_POS, r: 2.6, pri: 3, label: '📸 Foto kenangan di air mancur',
          use: () => {
            side.photo = true;
            G.sanity = clamp(G.sanity + 8, 0, 100);
            player.ch.playEmote('cheer');
            KP.Audio.good();
            KP.UI.showStatDeltas([[8, 'Sanity']]);
            KP.UI.toast('📸 Foto kenangan tersimpan! ▲ +8 Sanity — air mancur menenangkan.');
            G.log.push('Foto kenangan di taman kampus');
          }
        });
      }
      if (!side.gate && KP.World.GATE_POS) {
        if (G.outdoorWins >= 2) {
          list.push({
            pos: KP.World.GATE_POS, r: 3.0, pri: 3, label: '🚩 Tanda tangan buku tamu gerbang',
            use: () => KP.UI.openDialog(Object.assign({}, STORY.gate, {
              onDone: () => { side.gate = true; KP.UI.toast('✅ Gerbang resmi aman di buku tamu!'); }
            }))
          });
        } else {
          list.push({
            pos: KP.World.GATE_POS, r: 3.0, pri: 4, label: `🚩 Gerbang ricik — usir ${2 - G.outdoorWins} pengganggu lagi!`,
            use: () => { KP.UI.toast(`🚩 Masih ada ${2 - G.outdoorWins} pengganggu di area kampus. Kalahkan dulu!`); KP.Audio.bad(); }
          });
        }
      }
    }
    return list;
  }

  function findInteraction() {
    const { player } = KP.NPCs;
    let best = null, score = 1e9;
    for (const it of interactables()) {
      const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
      if (d > it.r || Math.abs(it.pos.y - player.pos.y) > 1.25) continue;
      const s = it.pri * 10 + d;
      if (s < score) { score = s; best = it; }
    }
    return best;
  }

  function interact() {
    const G = KP.Story.G;
    if (G.mode !== 'play' || G.cine || KP.UI.getDlg() || G.paused || G.studio) return;
    const it = findInteraction();
    if (it) it.use();
  }

  /* ---------- Per-Frame Updates ---------- */
  function updateNPCs(dt) {
    const G = KP.Story.G, { npcs, player } = KP.NPCs;
    const pf = floorOf(player.pos.y), between = player.pos.y > 0.8 && player.pos.y < 4.4;
    for (const n of npcs) {
      const c = n.ch, p = c.group.position, f = floorOf(p.y + 0.1);
      let vis = !n.hidden && !G.studio;
      if (G.mode === 'play' && !G.cine) vis = vis && (between ? true : (pf === 1 ? f === 1 : f !== 1));
      if (G.prologue) vis = vis && !!n.id; // H-1: hanya panitia (belum ada penonton)
      c.group.visible = vis;
      if (n.tag) {
        const d = p.distanceTo(player.pos), near = vis && G.mode === 'play' && !KP.UI.getDlg() && Math.abs(p.y - player.pos.y) < 3;
        n.tag.visible = near && d < 11 && d > 3.2;
        n.tag.position.set(p.x, p.y + 2.55 * c.group.scale.y, p.z);
        n.marker.visible = false;
      }
      if (n.kind === 'walker' && !n.static) {
        const alarm = G.audiencePanic || (G.phase === 2 && KP.Effects.getWaterTarget() > 0);
        if (n.wait > 0) { n.wait -= dt; c.mode = c.ghost ? 'possessed' : (alarm ? 'panic' : 'idle'); }
        else {
          const t = n.path[n.wp % n.path.length], dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz);
          const sp = c.ghost ? 0.55 : n.speed * (alarm ? 2 : 1);
          if (d < 0.15) { n.wp = (n.wp + 1) % n.path.length; if (Math.random() < 0.3) n.wait = rand(0.5, 2.5); }
          else {
            const st = Math.min(d, sp * dt);
            p.x += dx / d * st; p.z += dz / d * st;
            c.group.rotation.y = Math.atan2(dx, dz);
            c.mode = c.ghost ? 'possessed' : (alarm ? 'run' : 'walk');
            if (alarm && !c.ghost && c.expr !== 'panic') c.setExpr('panic');
          }
        }
      } else if (n.kind === 'seated') {
        c.mode = G.audiencePanic ? 'sitpanic' : 'sit';
        c.cheer = G.audienceCheer && Math.sin(n.home[0] * 3 + n.home[2]) > -0.3;
        if (!c.ghost && !G.horror) {
          const e = G.audiencePanic ? 'shock' : (c.cheer ? 'happy' : n.startExpr);
          if (!G.finale && c.expr !== e) c.setExpr(e);
        }
      }
      if (n.id === 'rektor' && G.vipLeaving && !n.hidden) {
        p.z += dt * 2.4;
        c.group.rotation.y = 0;
        c.mode = 'run';
        if (p.z > 11.5) n.hidden = true;
      }
      if (vis && p.distanceToSquared(player.pos) < 2025) c.animate(dt, G.t);
    }
  }

  let dark = 0, ledAcc = 0, shadowFloorKey = '';
  const _dir = V3(0, 0, 0);
  let ENV_COLORS = null;

  function ensureEnvColors() {
    if (ENV_COLORS) return ENV_COLORS;
    const c = h => new THREE.Color(h);
    ENV_COLORS = {
      SKY: { sunny: c(0x8fd3ff), cloud: c(0x8793a8), storm: c(0x3a465c), dusk: c(0xe08a5c) },
      HORROR_A: c(0x12020a),
      HORROR_B: c(0x050a1e),
      SKY_DARK: c(0x0a0d22),
      LAMP_ON: c(0xfff7d9),
      LAMP_DARK: c(0x17141a),
      WHITE: c(0xffffff),
      FINALE_HEMI: c(0xffd9b0),
      HORROR_HEMI: c(0x6670a8),
      tmpC: new THREE.Color(),
      tmpFog: new THREE.Color()
    };
    return ENV_COLORS;
  }

  function updateEnvironment(dt) {
    const G = KP.Story.G, W = KP.World, T = KP.Textures, E = KP.Effects, { player } = KP.NPCs;
    const C = ensureEnvColors();
    const t = G.t;

    let target = G.horror ? 1 : 0;
    if (G.flicker > 0) { G.flicker -= dt; target = Math.sin(t * 38) + Math.sin(t * 17) > 0.2 ? 1 : 0.1; dark = target; }
    else dark = lerp(dark, target, Math.min(1, dt * 3));

    const d = dark, storm = G.weather === 'storm', fin = G.finale && !G.horror;
    const base = storm ? 0.82 : (fin ? 0.8 : 1);
    W.hemi.intensity = lerp(0.72 * base, 0.085, d);
    W.sun.intensity = lerp(storm ? 0.3 : (fin ? 0.4 : 0.55), 0.03, d);
    W.hemi.color.copy(fin ? C.FINALE_HEMI : C.WHITE).lerp(C.HORROR_HEMI, d);

    // Keep shadow frustum centered around player on a 2m grid to avoid shadow swimming
    const sx = Math.round(player.pos.x * 0.5) * 2;
    const sz = Math.round(player.pos.z * 0.5) * 2;
    W.sun.position.set(sx + 22, 46, sz + 28);
    W.sun.target.position.set(sx, 0, sz);

    const sky = C.SKY[G.weather];
    C.tmpFog.copy(C.HORROR_A).lerp(C.HORROR_B, (Math.sin(t * 0.35) + 1) / 2);
    W.scene.background.copy(sky).lerp(C.tmpFog, d);
    W.scene.fog.color.copy(W.scene.background);
    W.scene.fog.near = lerp(65, 2, d);
    W.scene.fog.far = lerp(storm ? 105 : 190, 30, d) * (W.rd || 1);

    T.MAT.sky.color.copy(sky).lerp(C.SKY_DARK, d);
    T.MAT.lamp.color.copy(C.LAMP_ON).lerp(C.LAMP_DARK, d);
    T.MAT.ceil.emissive.setHex(0x25272c).multiplyScalar(1 - d);

    const s = G.stage / 100;
    W.stageLights.forEach((l, i) => {
      const party = 0.55 + 0.5 * Math.max(0, Math.sin(t * 3 + i * 1.7));
      l.intensity = lerp(party * (0.35 + 0.65 * s), i % 3 === 0 ? 0.25 : 0, d);
      l.position.x = [-8, -3, 3, 8][i] + Math.sin(t * 0.8 + i * 2) * 1.6;
    });
    W.beams.forEach((b, i) => { b.visible = d < 0.5 && (G.stage > 40 || i % 2 === 0 || Math.sin(t * 20 + i) > 0); b.rotation.z = Math.sin(t * 1.1 + i * 1.4) * 0.35; });
    W.bulbs.forEach((b, i) => { const on = d < 0.5 && !(G.stage < 60 && i % 4 === 1 && Math.sin(t * 23 + i) < 0.4); b.material.color.setHSL((i / 10 + t * 0.12) % 1, 1, on ? 0.6 : 0.04); });
    W.eqBars.forEach((m, i) => { const v = d > 0.5 ? 0.04 : 0.15 + Math.abs(Math.sin(t * (3 + i % 4) + i)) * 0.9; m.scale.y = v; m.position.y = 10 + 1.9 + v / 2; });
    for (let i = 0; i < W.torchFlames.length; i++) {
      const fl = W.torchFlames[i];
      const s = 0.85 + Math.sin(t * 13 + i * 2.1) * 0.13 + Math.sin(t * 29 + i) * 0.06;
      fl.scale.set(0.7 * s, 0.9 * s, 1);
    }

    const blink = Math.pow(Math.max(0, Math.sin(t * 3.4)), 2);
    W.emergencyLights.forEach(l => (l.intensity = d * (0.15 + blink * 1.5)));
    W.torch.intensity = G.horror ? d * 2.3 : 0;
    if (G.horror) {
      W.camera.getWorldDirection(_dir);
      W.torch.position.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
      if (player.fps) W.torch.position.copy(W.camera.position);
      W.torch.target.position.copy(W.torch.position).addScaledVector(_dir, 10);
    }

    const nearFrontDoor = Math.abs(player.pos.x) < 4.5 && player.pos.z > 10.5 && player.pos.z < 19.5 && player.pos.y < 2;
    E.syncDoors(G.doorsOpen || nearFrontDoor, G.doorOpen);
    W.streetLamps.forEach(b => b.material.color.setHex(d > 0.35 || storm || fin ? 0xffe89e : 0xd0d4e2));
    E.setFireLevel(lerp(E.getFireLevel(), E.meteorRock.visible ? G.fireTarget : 0, Math.min(1, dt * 0.9)));
    E.fireCollider.on = E.meteorRock.visible;
    E.meteorRock.material.emissiveIntensity = 0.15 + E.getFireLevel() * 0.55;

    E.updateFire(dt, t);
    E.updateDebris(dt);
    E.updateParticles(dt);
    E.updateWater(dt, t);
    E.updateFloatBoxes(t);
    E.updateRain(dt);
    E.updateConfetti(dt, t);

    if (storm && Math.random() < dt * 0.12) { G.flash = Math.max(G.flash, rand(0.3, 0.7)); KP.Audio.thunder(); }
    if (storm && G.doorsOpen && Math.random() < dt * 30) {
      E.emit('foam', V3(rand(-2.8, 2.8), E.getWaterLevel() + 0.05, rand(13.6, 15.6)), V3(rand(-0.4, 0.4), rand(0.3, 1), rand(-1.4, -0.2)), 0.6, 0.15, 0.6, 0.7);
    }
    ledAcc += dt;
    if (ledAcc > 0.11 && (player.pos.y > 3.5 || G.mode !== 'play')) { ledAcc = 0; E.drawLED(t); }

    const f = floorOf(player.pos.y);
    const inBuilding = Math.abs(player.pos.x) < 20.2 && Math.abs(player.pos.z) < 15.2;
    if (G.mode === 'play') {
      KP.Audio.rain(storm ? (inBuilding && f === 1 ? 0.28 : 0.18) : (G.weather === 'cloud' ? 0.03 : 0));
      KP.Audio.water(inBuilding && E.getWaterLevel() > 0.1 ? (f === 1 ? 0.35 : 0.05) : 0);
    }
    // Update castShadow hanya saat lantai/mode berubah (item 10 — hemat tiap frame)
    const shadowKey = f + '|' + G.mode;
    if (shadowKey !== shadowFloorKey) {
      shadowFloorKey = shadowKey;
      for (const m of W.staticMeshes) {
        m.castShadow = m.userData.cast && (G.mode !== 'play' || m.userData.floor === f || m.userData.floor === 0);
      }
    }
  }

  function updateGame(dt) {
    const G = KP.Story.G, { PHASES, QUESTS } = KP.Story, { key, player } = KP.NPCs;
    if (G.mode !== 'play' || G.paused || G.studio) return;
    const dlg = KP.UI.getDlg();

    for (let i = G.timers.length - 1; i >= 0; i--) {
      const tm = G.timers[i];
      if (!dlg) { tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); tm.fn(); } }
    }

    if (G.cine) {
      const c = G.cine;
      c.t += dt;
      if (c.type === 'meteor' && !c.hit) {
        const k = clamp(c.t / 3.2, 0, 1);
        KP.Effects.meteor.position.lerpVectors(V3(48, 66, -46), KP.Effects.METEOR_HIT, k * k * 0.6 + k * 0.4);
        KP.Effects.meteor.rotation.x += dt * 5;
        KP.Effects.meteor.rotation.y += dt * 3;
        G.shake = Math.max(G.shake, k * 0.25);
        for (let i = 0; i < 3; i++) {
          const jitter = V3(rand(-0.7, 0.7), rand(-0.7, 0.7), rand(-0.7, 0.7)).add(KP.Effects.meteor.position);
          KP.Effects.emit(i < 2 ? 'fire' : 'smoke', jitter, V3(rand(2, 6), rand(4, 9), rand(-6, -2)), rand(0.5, 1.1), 3, i < 2 ? 0.5 : 5, 0.9);
        }
        if (k >= 1) { c.hit = true; meteorImpact(); }
      }
      if (c.t >= c.dur) { const was = c.type; G.cine = null; if (was === 'meteor') setStep('perkap'); }
    }

    if (!dlg && !G.cine && !G.prologue) {
      if (G.clock < PHASES[G.phase].cap) G.clock = Math.min(PHASES[G.phase].cap, G.clock + dt * 0.45);
      if (G.horror && G.step) {
        // Panggung yang rusak membuat pikiran lebih cepat penat (item 4)
        G.sanity = Math.max(0, G.sanity - dt * (0.055 + (1 - G.stage / 100) * 0.05));
        const c = key.dodi.ch;
        if (c.ghost && c.group.position.distanceTo(player.pos) < 5) {
          G.sanity = Math.max(0, G.sanity - dt * 0.35);
          G.whisper -= dt;
          if (G.whisper <= 0) { G.whisper = 5; KP.Audio.scare(); G.shake = 0.12; }
        }
        if (G.phase === 3 && !G.vipLeft) {
          G.vip -= dt;
          if (G.vip <= 0) {
            G.vipLeft = true;
            G.vipLeaving = true;
            G.rektorUsed = true;
            G.hype = clamp(G.hype - 15, 0, 100);
            KP.Audio.bad();
            KP.UI.toast('🏃 Prof. Bambang KABUR! ▼ -15 Hype');
            G.log.push('Rektor kabur dalam gelap');
          }
        }
      }
    }
    if (QUESTS[G.lastStep] && G.lastStep !== G.step) G.done.add(G.lastStep);
    G.lastStep = G.step;
    crisisCheck();
  }

  function resetGame() {
    const G = KP.Story.G, { START_STATS } = KP.Story, W = KP.World, E = KP.Effects, { npcs, key, player, resetNPC } = KP.NPCs;
    Object.assign(G, START_STATS, {
      mode: 'intro', phase: 1, clock: 480, step: null, lastStep: null, done: new Set(), timers: [], cine: null, keys: {}, drag: false, relock: false,
      paused: false, coffeeBuff: 0, vehicle: null, invuln: 0,
      horror: false, finale: false, flicker: 0, weather: 'sunny', led: null, shake: 0, flash: 0, bannerT: 0, audiencePanic: false, audienceCheer: false,
      doorOpen: true, doorsOpen: false, hasKey: false, need: 3, delivered: 0, vip: 180, vipLeft: false, vipLeaving: false, rektorUsed: false, fireTarget: 0, whisper: 0,
      crisisUsed: false, ending: null, log: [], tags: { pro: 0, ngeles: 0, nekat: 0 },
      revives: 0, outdoorWins: 0, side: { snack: false, photo: false, gate: false },
      prologue: false, met: new Set()
    });
    G.t = G.t || 0;
    if (KP.UI.getDlg()) KP.UI.closeDialog();
    dark = 0;
    E.setFireLevel(0);
    E.setWaterLevel(0);
    E.setWaterTarget(0);
    E.setConfTime(0);
    W.doorCollider.on = false;
    E.fireCollider.on = false;
    E.resetDoorsImmediate();
    W.roofPatch.visible = true;
    E.meteor.visible = false; E.meteorRock.visible = false; E.scorch.visible = false; E.water.visible = false; E.rain.visible = false;
    E.debris.forEach(d => (d.m.visible = false));
    E.particles.forEach(p => { p.life = 0; p.s.visible = false; });
    E.floatBoxes.forEach((b, i) => { b.m.visible = false; b.mk.visible = false; b.taken = false; b.goal = i < 3; });
    KP.UI.droppedBoxes.forEach(m => (m.visible = false));
    KP.UI.dropRing.visible = false;
    KP.UI.targetMarker.visible = false;
    npcs.forEach(n => { n.static = false; resetNPC(n); });
    key.dodi.freed = false;
    W.dispensers.forEach(d => (d.ready = 0));

    player.pos.set(0, 0, 12);
    player.heading = Math.PI;
    player.yaw = 0;
    player.pitch = G.camMode === 'lock' ? 0.3 : 0.22;
    player.dist = 5.0;
    player.carrying = 0;
    player.ch.setGhost(false);
    player.ch.setExpr('happy');
    player.ch.mode = 'idle';
    player.ch.resetEmoteState();
    KP.Input.camSmooth.d = 2.5;

    $('toasts').innerHTML = '';
    $('banner').classList.remove('show');
    $('prompt').classList.add('hidden');
    $('pauseMenu').classList.add('hidden');
    if ($('vehicleHud')) $('vehicleHud').classList.add('hidden');
    if (KP.Vehicles) KP.Vehicles.reset();
    if (KP.Combat) KP.Combat.reset();
  }

  function beginPlay() {
    const G = KP.Story.G, Sound = KP.Audio;
    Sound.init(); Sound.click(); Sound.music('happy'); Sound.rain(0); Sound.water(0);
    G.mode = 'play';
    G.audienceCheer = false;
    $('start').classList.add('hidden');
    $('ending').classList.add('hidden');
    $('tutorial').classList.add('hidden');
    $('hud').classList.remove('hidden');
    KP.Input.setCamMode(G.camMode || 'lock');
    KP.UI.syncMuteUI();
    if (document.activeElement) document.activeElement.blur();
    setStep('konsumsi');
    KP.UI.banner('08.00 — CAMPUS GRAND FEST', (G.playerName || 'Ketua') + ', kamu Ketua Panitianya. Semoga beruntung.', 3.5);
    // Tutorial bertahap Fase 1 (item 8)
    later(5, () => KP.UI.toast('☕ Dispenser (galon biru) memulihkan HP/Sanity + buff serangan toa 15 detik!'));
    later(11, () => KP.UI.toast('🩹 Pos P3K (ring hijau) memulihkan HP. Serang toa: klik kiri / Space / J!'));
    later(17, () => KP.UI.toast('🌳 Ada konten opsional di luar: food truck, air mancur, dan gerbang kampus!'));
    later(23, () => KP.UI.toast('🏆 Sanity, Hype & Panggung menentukan 1 dari 4 ending. Tersesat? Tekan F!'));
  }

  let fpsAcc = 0, fpsN = 0, quality = 2;
  function adaptQuality(raw) {
    if (document.hidden || raw > 0.5) return;
    fpsAcc += raw; fpsN++;
    if (fpsAcc < 4) return;
    const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    const W = KP.World;
    if (fps < 42 && quality === 2) { quality = 1; W.lowerQuality(0.8); }
    else if (fps < 34 && quality === 1) { quality = 0; W.sun.castShadow = false; W.lowerQuality(0.8); }
  }

  function tick(dt) {
    const G = KP.Story.G;
    if (!G.paused) G.t += dt;
    if (G.studio) {
      const W = KP.World;
      W.scene.background.setHex(0x11152c);
      W.scene.fog.color.setHex(0x11152c);
      W.scene.fog.near = 200;
      W.scene.fog.far = 400;
      for (const n of KP.NPCs.npcs) { n.ch.group.visible = false; if (n.tag) n.tag.visible = false; }
      KP.Combat.update(dt, G.t);
      KP.Modeler.Studio.update(dt, G.t);
      KP.Input.updateCamera(dt);
      return;
    }
    if (!G.paused) {
      updateGame(dt);
      KP.UI.updateDialog(dt);
      KP.Input.updatePlayer(dt);
      KP.Vehicles.updateIdle(dt, G.t);
      KP.Combat.update(dt, G.t);
      updateNPCs(dt);
      updateEnvironment(dt);
    }
    KP.Input.updateCamera(dt);
    KP.UI.updateHUD(dt);
  }

  function start() {
    KP.Textures.init();
    KP.World.init();
    KP.Effects.init();
    KP.Modeler.Studio.ensureBuilt();
    KP.NPCs.init();
    KP.Vehicles.init();
    KP.Combat.init();
    KP.UI.init();
    KP.Input.init();

    $('btnStart').addEventListener('click', () => {
      // Tutorial dulu sebelum level pertama kali (kontrol + konten simple)
      if (KP.Save && !KP.Save.data.settings.tutorialSeen) KP.UI.openTutorial('start', true);
      else enterPrologue();
    });
    $('btnAgain').addEventListener('click', () => { resetGame(); beginPlay(); });

    resetGame();
    KP.UI.renderRecords();
    const ld = $('loading');
    ld.classList.add('bye');
    setTimeout(() => ld.classList.add('hidden'), 520);
    $('start').classList.remove('hidden');
    anim({
      targets: $('start').querySelectorAll('h1, h2, p, .controls, .start-actions'),
      opacity: [0, 1],
      translateY: [20, 0],
      delay: window.anime ? window.anime.stagger(75) : 0,
      duration: 500,
      easing: 'easeOutCubic'
    });

    let last = performance.now();
    function loop(now) {
      requestAnimationFrame(loop);
      const raw = (now - last) / 1000;
      last = now;
      tick(clamp(raw, 0, 0.05));
      KP.World.renderer.render(KP.World.scene, KP.World.camera);
      if (KP.Story.G.mode === 'play' && !KP.Story.G.paused && !KP.Story.G.studio) adaptQuality(raw);
    }
    requestAnimationFrame(loop);

    window.__game = {
      KP,
      G: KP.Story.G,
      player: KP.NPCs.player,
      key: KP.NPCs.key,
      npcs: KP.NPCs.npcs,
      QUESTS: KP.Story.QUESTS,
      STORY: KP.Story.STORY,
      tick, interact,
      chooseOption: KP.UI.chooseOption,
      finishTyping: KP.UI.finishTyping,
      tryMove: KP.World.tryMove,
      groundHeight: KP.World.groundHeight,
      targetPos: KP.UI.targetPos,
      renderer: KP.World.renderer,
      scene: KP.World.scene,
      camera: KP.World.camera,
      get dlg() { return KP.UI.getDlg(); },
      get water() { return KP.Effects.getWaterLevel(); },
      render() { KP.World.renderer.render(KP.World.scene, KP.World.camera); }
    };
  }

  Object.assign(Main, {
    start, resetGame, beginPlay, enterPrologue, freeDodi, findInteraction, interact, tick, endGame
  });

  KP.Main = Main;
})();
