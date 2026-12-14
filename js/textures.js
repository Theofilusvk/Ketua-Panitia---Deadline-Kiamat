(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { rand } = KP.Utils;

  const Textures = {};

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  }

  function canvasTex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function speckle(g, w, h, n, alpha) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }

  function tileTexture(a, b, grout) {
    const [c, g] = makeCanvas(256, 256);
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * 128, y * 128, 128, 128);
      }
    }
    speckle(g, 256, 256, 900, 0.07);
    g.strokeStyle = grout;
    g.lineWidth = 4;
    for (let i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 256);
      g.moveTo(0, i * 128); g.lineTo(256, i * 128); g.stroke();
    }
    return canvasTex(c, true);
  }

  function carpetTexture(base) {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, 5000, 0.1);
    g.strokeStyle = 'rgba(255,220,120,.25)';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        const x = i * 64 + 32, y = j * 64 + 32;
        g.moveTo(x, y - 12); g.lineTo(x + 12, y); g.lineTo(x, y + 12); g.lineTo(x - 12, y);
        g.closePath(); g.stroke();
      }
    }
    return canvasTex(c, true);
  }

  function wallTexture(base, band) {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    speckle(g, 256, 256, 2500, 0.05);
    g.fillStyle = band;
    g.fillRect(0, 196, 256, 60);
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.fillRect(0, 192, 256, 5);
    g.strokeStyle = 'rgba(0,0,0,.14)';
    g.lineWidth = 2;
    for (let x = 0; x < 256; x += 64) {
      g.beginPath(); g.moveTo(x, 196); g.lineTo(x, 256); g.stroke();
    }
    return canvasTex(c, true);
  }

  function woodTexture() {
    const [c, g] = makeCanvas(256, 256);
    for (let y = 0; y < 256; y += 32) {
      g.fillStyle = `hsl(${rand(22, 30)},45%,${rand(30, 40)}%)`;
      g.fillRect(0, y, 256, 32);
      g.strokeStyle = 'rgba(40,15,0,.35)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        const yy = y + rand(3, 29);
        g.moveTo(0, yy);
        g.bezierCurveTo(80, yy + rand(-5, 5), 170, yy + rand(-5, 5), 256, yy);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(0, y, 256, 2);
      g.fillRect(rand(20, 230), y, 2, 32);
    }
    return canvasTex(c, true);
  }

  function cardboardTexture() {
    const [c, g] = makeCanvas(128, 128);
    g.fillStyle = '#b98a53'; g.fillRect(0, 0, 128, 128);
    speckle(g, 128, 128, 900, 0.1);
    g.fillStyle = '#d9b77e'; g.fillRect(52, 0, 24, 128);
    g.strokeStyle = '#7a5528'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
    g.fillStyle = '#7a1f1f'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center';
    g.fillText('KONSUMSI', 64, 60);
    g.font = 'bold 13px sans-serif';
    g.fillText('NASI KOTAK ×40', 64, 86);
    return canvasTex(c);
  }

  function textTexture(lines, o = {}) {
    const w = o.w || 512, h = o.h || 256;
    const [c, g] = makeCanvas(w, h);
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, o.bg || '#24205c');
    grad.addColorStop(1, o.bg2 || o.bg || '#24205c');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    if (o.deco) {
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `hsla(${rand(0, 360)},90%,65%,.28)`;
        g.beginPath();
        g.arc(rand(0, w), rand(0, h), rand(4, 28), 0, 7);
        g.fill();
      }
    }
    g.strokeStyle = o.border || '#fff';
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const total = lines.reduce((s, l) => s + l[1] * 1.25, 0);
    let y = (h - total) / 2;
    for (const [text, size, color] of lines) {
      g.font = `bold ${size}px "Trebuchet MS", sans-serif`;
      y += size * 0.625;
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillText(text, w / 2 + 3, y + 3, w - 34);
      g.fillStyle = color || '#fff';
      g.fillText(text, w / 2, y, w - 34);
      y += size * 0.625;
    }
    return canvasTex(c);
  }

  function radialTex(stops) {
    const [c, g] = makeCanvas(64, 64);
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    stops.forEach(s => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return canvasTex(c);
  }

  function drawFace(g, expr, o = {}) {
    const ink = '#241712';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const line = (pts, w, col = ink) => {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      g.moveTo(pts[0], pts[1]);
      if (pts.length === 4) g.lineTo(pts[2], pts[3]);
      else g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      g.stroke();
    };
    const oval = (x, y, rx, ry, col) => {
      g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    };
    if (expr === 'horror') {
      for (const x of [78, 178]) {
        oval(x, 108, 42, 34, 'rgba(0,0,0,.92)');
        const gr = g.createRadialGradient(x, 108, 1, x, 108, 26);
        gr.addColorStop(0, '#fff');
        gr.addColorStop(0.3, '#ff2020');
        gr.addColorStop(1, 'rgba(255,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, 108, 26, 0, 7); g.fill();
        line([x, 138, x + (x < 128 ? -10 : 10), 180, x + (x < 128 ? -4 : 4), 214], 5, 'rgba(120,0,0,.9)');
      }
      g.fillStyle = '#120000';
      g.beginPath(); g.moveTo(58, 170); g.quadraticCurveTo(128, 262, 200, 168); g.quadraticCurveTo(128, 196, 58, 170); g.fill();
      g.fillStyle = '#e8e0c8';
      for (let i = 0; i < 7; i++) {
        const x = 76 + i * 17;
        g.beginPath(); g.moveTo(x - 7, 181); g.lineTo(x, 199); g.lineTo(x + 7, 182); g.fill();
      }
      line([40, 62, 110, 84], 9, '#000');
      line([216, 62, 146, 84], 9, '#000');
      return;
    }

    const lx = 80, rx = 176, ey = 112;
    const isMature = !!o.mature;
    const isTired = !!o.tired;
    const browCol = o.grayHair ? '#6f737d' : (o.brow || ink);

    if (o.blush && !isMature) {
      oval(52, 160, 20, 10, 'rgba(235,95,105,.28)');
      oval(204, 160, 20, 10, 'rgba(235,95,105,.28)');
    }
    if (isMature) {
      // Subtle forehead & nasolabial lines for older characters
      line([88, 44, 128, 40, 168, 44], 3, 'rgba(70,35,20,.28)');
      line([92, 54, 128, 51, 164, 54], 2.5, 'rgba(70,35,20,.22)');
      line([72, 152, 62, 174, 68, 194], 3, 'rgba(70,35,20,.25)');
      line([184, 152, 194, 174, 188, 194], 3, 'rgba(70,35,20,.25)');
    }
    if (isTired) {
      // Under-eye dark circles for sleep-deprived committee
      for (const x of [lx, rx]) {
        line([x - 20, ey + 28, x, ey + 34, x + 20, ey + 27], 5, 'rgba(65,42,75,.32)');
      }
    }

    if (expr === 'blink' || expr === 'smug') {
      for (const x of [lx, rx]) {
        if (expr === 'blink') line([x - 20, ey, x, ey + 12, x + 20, ey], 7);
        else {
          oval(x, ey + 4, 20, 13, '#fff');
          oval(x + 5, ey + 7, 9, 9, ink);
          oval(x + 8, ey + 4, 3, 3, '#fff');
          line([x - 24, ey - 4, x + 24, ey - 4], 7);
        }
      }
    } else if (expr === 'dizzy') {
      for (const x of [lx, rx]) {
        g.strokeStyle = ink; g.lineWidth = 5; g.beginPath();
        for (let a = 0; a < 14; a += 0.3) {
          const r = a * 1.7;
          g.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r);
        }
        g.stroke();
      }
    } else {
      const big = expr === 'panic' || expr === 'shock';
      const ew = big ? 27 : (isMature ? 19 : 22);
      const eh = big ? 31 : (isMature ? 20 : 25);
      for (const x of [lx, rx]) {
        oval(x, ey, ew, eh, '#fff');
        g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.ellipse(x, ey, ew, eh, 0, 0, Math.PI * 2); g.stroke();
        const pr = big ? (expr === 'panic' ? 7 : 10) : (isMature ? 11 : 13);
        oval(x, ey + 2, pr, pr + 1, ink);
        oval(x + pr * 0.35, ey - pr * 0.25, pr * 0.34, pr * 0.34, '#fff');
        oval(x - pr * 0.25, ey + pr * 0.3, pr * 0.15, pr * 0.15, 'rgba(255,255,255,.7)');
      }
      if (o.lash) {
        for (const [x, d] of [[lx, -1], [rx, 1]]) {
          line([x + d * 18, ey - 18, x + d * 32, ey - 31], 4.5);
          line([x + d * 8, ey - 24, x + d * 15, ey - 38], 4.5);
        }
      }
    }

    const by = expr === 'shock' ? 55 : (isMature ? 75 : 70);
    const br = { happy: [8, 0], talk: [6, 0], neutral: [0, 0], blink: [0, 0], panic: [-4, -18], shock: [0, -2], angry: [0, 20], smug: [14, -6], dizzy: [-2, -8] }[expr] || [0, 0];
    const browW = isMature ? 11 : 9;
    line([lx - 26, by + br[1] * -0.2, lx, by - br[0] - 6, lx + 24, by + br[1]], browW, browCol);
    line([rx + 26, by + br[1] * -0.2, rx, by - br[0] - 6, rx - 24, by + br[1]], browW, browCol);

    line([128, 126, 139, 147, 126, 152], 4.5, 'rgba(90,40,20,.5)');

    if (expr === 'happy' || expr === 'blink') {
      if (isMature) {
        line([98, 188, 128, 202, 158, 188], 7);
      } else {
        g.fillStyle = '#6b1620'; g.beginPath(); g.moveTo(88, 176); g.quadraticCurveTo(128, 236, 168, 176); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.fillRect(100, 178, 56, 9);
        oval(128, 200, 17, 7, '#e86a7a');
      }
    } else if (expr === 'talk') {
      oval(128, 192, 24, 19, '#6b1620'); oval(128, 201, 14, 7, '#e86a7a');
    } else if (expr === 'shock') {
      oval(128, 198, 20, 27, '#4a0d16');
    } else if (expr === 'panic') {
      g.fillStyle = '#4a0d16'; g.beginPath(); g.moveTo(86, 200);
      for (let i = 0; i <= 6; i++) g.lineTo(86 + i * 14, 184 + (i % 2) * 9);
      g.lineTo(170, 205); g.quadraticCurveTo(128, 228, 86, 200); g.fill();
      for (const [x, y] of [[34, 82], [224, 98]]) {
        g.fillStyle = '#6fd2ff'; g.beginPath(); g.moveTo(x, y - 20);
        g.quadraticCurveTo(x + 17, y + 10, x, y + 13); g.quadraticCurveTo(x - 17, y + 10, x, y - 20); g.fill();
      }
    } else if (expr === 'angry') line([96, 200, 128, 172, 160, 200], 8);
    else if (expr === 'smug') line([96, 188, 140, 212, 168, 176], 7);
    else if (expr === 'dizzy') {
      g.strokeStyle = ink; g.lineWidth = 6; g.beginPath();
      for (let x = 92; x <= 164; x += 4) g.lineTo(x, 190 + Math.sin(x / 8) * 8);
      g.stroke();
    } else line([102, 188, 128, 200, 154, 188], 7);

    if (o.glasses) {
      g.strokeStyle = '#1b1d26'; g.lineWidth = 6;
      for (const x of [lx, rx]) g.strokeRect(x - 36, ey - 30, 72, 58);
      line([116, ey - 8, 140, ey - 8], 6, '#1b1d26');
      line([28, ey - 12, 44, ey - 10], 5, '#1b1d26');
      line([212, ey - 10, 228, ey - 12], 5, '#1b1d26');
    }
    if (o.mustache) {
      g.fillStyle = o.grayHair ? '#5c606b' : '#2b2019';
      g.beginPath(); g.moveTo(128, 158);
      g.quadraticCurveTo(165, 150, 182, 178); g.quadraticCurveTo(150, 170, 128, 172);
      g.quadraticCurveTo(106, 170, 74, 178); g.quadraticCurveTo(91, 150, 128, 158); g.fill();
    }
  }

  function markerCanvas(color) {
    const [c, g] = makeCanvas(128, 160);
    g.fillStyle = color; g.strokeStyle = '#201000'; g.lineWidth = 9;
    g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(44, 120); g.lineTo(64, 152); g.lineTo(84, 120); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = color === '#ff3b3b' ? '#fff' : '#201000';
    g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', 64, 68);
    return c;
  }

  function spriteFrom(canvas, sx, sy) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(canvas), transparent: true, depthWrite: false, fog: false }));
    s.scale.set(sx, sy, 1);
    return s;
  }

  function nameTag(name, role) {
    const [c, g] = makeCanvas(384, 100);
    g.fillStyle = 'rgba(10,12,30,.78)'; g.fillRect(4, 4, 376, 92);
    g.textAlign = 'center';
    g.fillStyle = '#ffd23f'; g.font = 'bold 40px sans-serif'; g.fillText(name, 192, 46, 360);
    g.fillStyle = '#9feaff'; g.font = '28px sans-serif'; g.fillText(role, 192, 82, 360);
    return spriteFrom(c, 1.4, 0.365);
  }

  const matCache = {};
  const faceCache = {};

  function M(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (!matCache[key]) matCache[key] = new THREE.MeshPhongMaterial(Object.assign({ color, shininess: 12, specular: 0x111111 }, o));
    return matCache[key];
  }

  function init() {
    const TEX = {
      tile1: tileTexture('#d9d2c3', '#c8bfae', '#8d8472'),
      tile3: tileTexture('#8fa3b5', '#7d92a6', '#516273'),
      carpet: carpetTexture('#8e2436'),
      wall1: wallTexture('#efe3c8', '#b4553c'),
      wall2: wallTexture('#d9d4ee', '#4b3f8f'),
      wall3: wallTexture('#d2e7e4', '#2f6f72'),
      wood: woodTexture(),
      box: cardboardTexture()
    };

    function TM(name, uvScale, extra = {}) {
      const m = new THREE.MeshPhongMaterial(Object.assign({ map: TEX[name], shininess: 14, specular: 0x151515 }, extra));
      m.userData.uvScale = uvScale;
      return m;
    }

    const MAT = {
      floor1: TM('tile1', 1 / 2.4), floor2: TM('carpet', 1 / 3), floor3: TM('tile3', 1 / 2.4),
      wall1: TM('wall1', 1 / 5), wall2: TM('wall2', 1 / 5), wall3: TM('wall3', 1 / 5),
      wood: TM('wood', 1 / 2),
      ceil: M(0xe9ecf2, { emissive: 0x25272c }),
      lamp: new THREE.MeshBasicMaterial({ color: 0xfff7d9 }),
      sky: new THREE.MeshBasicMaterial({ color: 0xaee3ff }),
      box: new THREE.MeshPhongMaterial({ map: TEX.box }),
      glass: new THREE.MeshPhongMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.22, shininess: 90, specular: 0xffffff, depthWrite: false, side: THREE.DoubleSide }),
      metal: M(0x9aa3ad, { shininess: 70, specular: 0x777777 }),
      dark: M(0x22252e), white: M(0xf4f4f4), red: M(0xd63434), blue: M(0x2d5fd0),
      yellow: M(0xf5c518), green: M(0x2e9d57), pink: M(0xe9528b), purple: M(0x6d46c4), brown: M(0x7a4a26)
    };

    const POSTERS = [
      [['CAMPUS GRAND FEST', 60, '#ffd23f'], ['AULA UBN · 08–17 WIB', 44], ['Wajib Isi Daftar Hadir', 32, '#a5f3fc']],
      [['OPEN PO DANUS', 64, '#ffd23f'], ['RISOL MAYO & ES TEH', 44], ['Modal Nekat Panitia', 32]],
      [['DILARANG KERAS', 62, '#ffd23f'], ['TEMPEL DOUBLE TAPE', 44], ['(Cat Baru Gedung)', 34]],
      [['RAPAT EVALUASI', 56, '#a5f3fc'], ['MALAM INI 22.00', 54], ['Wajib Hadir + Bawa Nota', 30, '#ffd23f']],
      [['INFO KEHILANGAN', 58], ['Gong Pembukaan Acara', 42, '#ffd23f'], ['Hubungi Sie Acara', 34]],
      [['AWAS REVISI', 74, '#ffd23f'], ['RUNDOWN v27', 66], ['Dana Turun Menyusul', 32]]
    ];
    const posterTex = POSTERS.map((p, i) =>
      textTexture(p, { w: 384, h: 512, bg: ['#1f2d5a', '#7c2d12', '#134e4a', '#312e81', '#581c87', '#7f1d1d'][i], bg2: '#141824', deco: true })
    );

    const markerTex = {
      yellow: canvasTex(markerCanvas('#ffd23f')),
      red: canvasTex(markerCanvas('#ff3b3b'))
    };

    const fireTex = radialTex([[0, 'rgba(255,255,220,1)'], [0.35, 'rgba(255,170,30,.9)'], [0.7, 'rgba(230,50,0,.45)'], [1, 'rgba(200,0,0,0)']]);
    const smokeTex = radialTex([[0, 'rgba(70,65,65,.75)'], [0.6, 'rgba(50,48,50,.4)'], [1, 'rgba(40,40,45,0)']]);
    const foamTex = radialTex([[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(230,245,255,.55)'], [1, 'rgba(220,240,255,0)']]);

    Object.assign(Textures, {
      TEX, MAT, M, TM, posterTex, markerTex, fireTex, smokeTex, foamTex
    });
  }

  function faceTex(expr, opts) {
    const key = expr + JSON.stringify(opts);
    if (!faceCache[key]) {
      const [c, g] = makeCanvas(256, 256);
      drawFace(g, expr, opts);
      faceCache[key] = { canvas: c, tex: canvasTex(c) };
    }
    return faceCache[key];
  }

  Object.assign(Textures, {
    init, makeCanvas, canvasTex, textTexture, radialTex, drawFace, faceTex, spriteFrom, nameTag, M
  });

  KP.Textures = Textures;
})();
