(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { rand, pick, V3, FH } = KP.Utils;

  const NPCs = {};

  function init() {
    const { Character } = KP.Modeler;
    const { scene, seats, SY, F3 } = KP.World;
    const { MAT } = KP.Textures;
    const { nameTag } = KP.Textures;
    const { makeMarker } = KP.Effects;

    const npcs = [];
    function makeNPC(o) {
      const ch = new Character(o);
      const n = {
        ch,
        id: o.id || null,
        name: o.name || pick(['Rani', 'Budi', 'Citra', 'Eko', 'Fajar', 'Gita', 'Hana', 'Iwan', 'Joko', 'Kirana', 'Lala', 'Mamat', 'Nisa', 'Opik', 'Putri', 'Rizky', 'Sari', 'Tono', 'Wulan', 'Yoga']),
        role: o.role || 'Mahasiswa',
        kind: o.kind || 'stand',
        home: o.pos.slice(),
        face: o.face || 0,
        path: o.path || null,
        wp: 1,
        wait: 0,
        speed: rand(1.2, 2),
        startExpr: o.expr || 'happy',
        hidden: false,
        static: false,
        tag: null,
        marker: null
      };
      if (n.id) {
        n.tag = nameTag(n.name, n.role);
        scene.add(n.tag);
        n.marker = makeMarker();
      }
      npcs.push(n);
      return n;
    }

    const key = {};
    key.konsumsi = makeNPC({ id: 'konsumsi', name: 'Sinta', role: 'Kadiv Konsumsi', pos: [11, 0, 2.5], face: -Math.PI / 2, style: 'hijab', hijab: 0xf28f3b, shirt: 0x2d3a66, lanyard: 0xff8800, prop: 'apron', tired: true, expr: 'panic' });
    key.satpam = makeNPC({ id: 'satpam', name: 'Pak Darto', role: 'Satpam Gedung', pos: [-3.8, 0, 11.5], face: Math.PI * 0.65, style: 'cap', capColor: 0x111a33, shirt: 0x1d2a52, pants: 0x101828, mustache: true, mature: true, grayHair: true, glasses: false, blush: false, idleStyle: 'guard', expr: 'neutral' });
    key.mc = makeNPC({ id: 'mc', name: 'Kevin', role: 'MC (Demam Panggung)', pos: [3, SY, -10.4], face: 0, style: 'short', shirt: 0xb5179e, pants: 0x111111, lanyard: 0x38e8ff, prop: 'mic', expr: 'panic' });
    key.rektor = makeNPC({ id: 'rektor', name: 'Prof. Bambang', role: 'Rektor / Tamu VIP', pos: [2.2, FH, -5.6], face: 0.2, style: 'bald', skin: 0xd49a6a, shirt: 0x20232b, pants: 0x15161c, mustache: true, glasses: true, mature: true, grayHair: true, blush: false, prop: 'blazer', idleStyle: 'rektor', expr: 'neutral', scale: 1.08 });
    key.acara = makeNPC({ id: 'acara', name: 'Dimas', role: 'Kadiv Acara', pos: [-13, F3, -7], face: 0.35, style: 'short', shirt: 0xd62828, glasses: true, tired: true, lanyard: 0xffd23f, prop: 'clipboard', idleStyle: 'watch', expr: 'panic' });
    key.perkap = makeNPC({ id: 'perkap', name: 'Bagas', role: 'Kadiv Perkap', pos: [12.5, F3, -1.5], face: -0.8, style: 'cap', capColor: 0xf5c518, shirt: 0x386641, lanyard: 0xff3b3b, prop: 'wrench', idleStyle: 'inspect', expr: 'neutral', scale: 1.05 });
    key.operator = makeNPC({ id: 'operator', name: 'Mbak Ayu', role: 'Operator Sound & Lighting', pos: [1.4, F3, 10.2], face: Math.PI, style: 'bun', shirt: 0x222222, headset: true, tired: true, lanyard: 0x5df28a, idleStyle: 'dj', expr: 'smug' });
    key.dodi = makeNPC({ id: 'dodi', name: 'Dodi', role: 'Staf Dekorasi', pos: [-13.5, F3, 5.8], face: 2.1, style: 'short', shirt: 0xcfd8dc, tired: true, lanyard: 0xffd23f, expr: 'happy' });
    key.dokum = makeNPC({ id: 'dokum', name: 'Fira', role: 'Dokumentasi', pos: [-10.5, FH, 7], face: 2.4, style: 'long', shirt: 0x111111, lanyard: 0x38e8ff, prop: 'camera', idleStyle: 'camera' });
    key.regis = makeNPC({ id: 'regis', name: 'Melati', role: 'Meja Registrasi', pos: [6, 0, 9.8], face: 0, style: 'long', shirt: 0x2d5fd0, lanyard: 0xffd23f });

    [0, 1, 3, 4, 7, 8, 11, 12, 15, 17, 19, 22, 24, 26, 29, 31, 33, 36, 38, 41, 44, 47, 50, 52, 55, 58].forEach(i => {
      const s = seats[i];
      makeNPC({ kind: 'seated', pos: [s.x, FH, s.z], face: Math.PI, role: 'Penonton', noShadow: true });
    });

    const PATHS = [
      [0, [[-12, 9], [-3, 9], [-3, 5], [-12, 5]]],
      [0, [[3, 6.5], [7, 6.5], [7, -3], [3, -3]]],
      [0, [[-10, -7.5], [6, -7.5]]],
      [0, [[11.5, 8], [11.5, -4.5]]],
      [FH, [[0, 11.5], [0, -6]]],
      [FH, [[12, 11], [12, -9]]],
      [FH, [[-12.5, 11], [-12.5, -6]]],
      [FH, [[-9, 12], [7, 12]]],
      [10, [[-9, 6], [9, 6]]],
      [10, [[13, 2.8], [12, -5], [12, 2]]],
      [10, [[-12, 2], [-18, 0], [-18, -2], [-12, -2]]]
    ];
    PATHS.forEach(([y, path], i) => {
      makeNPC({ kind: 'walker', pos: [path[0][0], y, path[0][1]], path, role: 'Panitia', shirt: 0x6a2c91, lanyard: pick([0xffd23f, 0x38e8ff, 0xff4f81]), expr: i % 3 === 0 ? 'panic' : 'happy' });
    });

    [[-7, 0, -9, 3.14], [0.8, 0, -9, 3.14], [8, 0, -9, 3.14], [6.5, 0, 12.4, 3.14], [8, 0, 12.6, 2.9], [-9, 0, 2, 1.2]].forEach(p => {
      makeNPC({ pos: [p[0], p[1], p[2]], face: p[3], role: 'Peserta' });
    });

    function resetNPC(n) {
      const c = n.ch;
      c.setGhost(false);
      c.setExpr(n.startExpr);
      c.group.position.set(...n.home);
      c.group.rotation.set(0, n.face, 0);
      c.mode = n.kind === 'seated' ? 'sit' : (n.kind === 'walker' ? 'walk' : 'idle');
      c.cheer = false;
      c.talking = false;
      if (n.id === 'mc') c.mode = 'nervous';
      n.wp = 1;
      n.wait = 0;
      n.hidden = false;
    }

    function placeNPC(n, x, y, z, face) {
      n.ch.group.position.set(x, y, z);
      if (face !== undefined) n.ch.group.rotation.y = face;
    }

    npcs.forEach(resetNPC);

    const player = {
      ch: new Character({ style: 'short', hair: 0x1b1411, skin: 0xe8b184, shirt: 0xffb703, pants: 0x1d3557, lanyard: 0xff0054, prop: 'ketua', tired: true, blush: false, expr: 'happy' }),
      pos: V3(0, 0, 12),
      heading: Math.PI,
      fps: false,
      yaw: 0,
      pitch: 0.3,
      dist: 5.0,
      speed: 0,
      stepT: 0,
      carrying: 0
    };

    const carryGroup = new THREE.Group();
    carryGroup.position.set(0, 1.05, 0.55);
    player.ch.group.add(carryGroup);
    const carryMeshes = [0, 1, 2].map(i => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.45), MAT.box);
      m.position.y = i * 0.37;
      m.visible = false;
      carryGroup.add(m);
      return m;
    });

    Object.assign(NPCs, { npcs, key, player, carryMeshes, resetNPC, placeNPC });
  }

  NPCs.init = init;
  KP.NPCs = NPCs;
})();
