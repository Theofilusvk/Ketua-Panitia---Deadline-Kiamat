(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { clamp, lerp, rand, pick, V3, anim, stopAnim } = KP.Utils;

  const Modeler = {
    defaultStyle: 'organic'
  };
  const characters = [];

  function roundedBox(w, h, d, r) {
    const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal;
    const v = V3(0, 0, 0), c = V3(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }

  function makeOrganicTorso(seg) {
    // LatheGeometry centered vertically around 0 (-0.38..+0.38)
    const pts = [
      new THREE.Vector2(0.01, -0.37),
      new THREE.Vector2(0.24, -0.36),
      new THREE.Vector2(0.27, -0.22),
      new THREE.Vector2(0.22, -0.02),
      new THREE.Vector2(0.27, 0.18),
      new THREE.Vector2(0.28, 0.30),
      new THREE.Vector2(0.15, 0.37),
      new THREE.Vector2(0.01, 0.37)
    ];
    const g = new THREE.LatheGeometry(pts, seg);
    g.scale(1.16, 1.0, 0.72);
    g.computeVertexNormals();
    return g;
  }

  function makeMegaphoneGeo() {
    const pts = [
      new THREE.Vector2(0.04, 0),
      new THREE.Vector2(0.06, 0.08),
      new THREE.Vector2(0.14, 0.24),
      new THREE.Vector2(0.17, 0.32),
      new THREE.Vector2(0.14, 0.32),
      new THREE.Vector2(0.05, 0.08)
    ];
    const g = new THREE.LatheGeometry(pts, 14);
    g.rotateX(Math.PI / 2);
    return g;
  }

  let GEOS = null;
  let SHADOW_MAT = null;
  let EYE_MAT = null;

  const SKINS = [0xf6c9a0, 0xe8b184, 0xd49a6a, 0xb87b4f, 0xffd9b8];
  const HAIRS = [0x1b1411, 0x2f1d12, 0x0d0d12, 0x4a2a14, 0x6b3a8f, 0x8a5a22];
  const SHIRTS = [0xe4572e, 0x17bebb, 0xffc914, 0x76b041, 0x7b5ea7, 0xe84a8a, 0x3d7dd8, 0xf28f3b, 0x58b09c];
  const PANTS = [0x27304f, 0x333333, 0x4a5568, 0x5a4636, 0x1f3a5f];

  function ensureGeos() {
    if (GEOS) return;

    const headOrg = new THREE.SphereGeometry(0.315, 20, 16);
    headOrg.scale(0.98, 1.03, 0.94);

    // Spherical decal patch facing +Z (phi = PI/2), slightly larger than headOrg so it never clips
    const faceOrg = new THREE.SphereGeometry(0.326, 20, 16, Math.PI / 2 - 0.56, 1.12, Math.PI / 2 - 0.52, 1.04);
    faceOrg.scale(0.98, 1.03, 0.94);

    const headLow = new THREE.IcosahedronGeometry(0.32, 1);
    headLow.scale(0.98, 1.03, 0.94);

    const shoeOrg = new THREE.SphereGeometry(0.15, 12, 10);
    shoeOrg.scale(0.96, 0.62, 1.55);

    const hairCapOrg = new THREE.SphereGeometry(0.335, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hairCapOrg.scale(1.01, 1.04, 0.97);

    // Back hair centered on -Z (phi = 1.5 * PI)
    const hairBackOrg = new THREE.SphereGeometry(0.338, 16, 12, Math.PI * 0.96, Math.PI * 1.08, 0.28, Math.PI * 0.68);
    hairBackOrg.scale(1.0, 1.04, 0.98);
    // Long hair centered on -Z in CylinderGeometry (theta = PI)
    const hairLongOrg = new THREE.CylinderGeometry(0.26, 0.34, 0.78, 14, 1, false, Math.PI * 0.55, Math.PI * 0.9);
    // Forehead bangs centered on +Z (phi = PI/2)
    const bangsOrg = new THREE.SphereGeometry(0.342, 14, 8, Math.PI / 2 - 0.85, 1.7, 0.42, 0.44);
    bangsOrg.scale(0.99, 1.03, 0.96);

    const common = {
      neck: new THREE.CylinderGeometry(0.105, 0.13, 0.16, 12),
      ear: new THREE.SphereGeometry(0.075, 10, 8),
      collar: new THREE.TorusGeometry(0.155, 0.035, 8, 16),
      beltBlocky: roundedBox(0.62, 0.08, 0.36, 0.02),
      beltOrg: new THREE.TorusGeometry(0.245, 0.036, 8, 18),
      buckle: new THREE.SphereGeometry(0.055, 8, 8),
      hipsOrg: new THREE.SphereGeometry(0.28, 14, 10),
      joint: new THREE.SphereGeometry(0.095, 10, 8),
      legJoint: new THREE.SphereGeometry(0.115, 10, 8),
      hand: new THREE.SphereGeometry(0.095, 10, 8),
      bun: new THREE.SphereGeometry(0.17, 12, 10),
      hijab: new THREE.SphereGeometry(0.42, 18, 14, Math.PI * 0.5 + 0.82, Math.PI * 2 - 1.64),
      hijabTop: new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, 0, 0.85),
      drape: new THREE.CylinderGeometry(0.26, 0.45, 0.4, 16),
      cap: new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      brim: new THREE.CylinderGeometry(0.28, 0.32, 0.04, 14, 1, false, -0.7, 1.4),
      lanyard: new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6),
      card: roundedBox(0.2, 0.24, 0.03, 0.012),
      headset: new THREE.TorusGeometry(0.36, 0.035, 8, 18, Math.PI),
      muff: new THREE.CylinderGeometry(0.085, 0.085, 0.09, 12),
      eye: new THREE.SphereGeometry(0.048, 8, 6),
      // Props
      pack: roundedBox(0.42, 0.48, 0.2, 0.08),
      walkie: roundedBox(0.08, 0.17, 0.05, 0.02),
      antenna: new THREE.CylinderGeometry(0.01, 0.015, 0.16, 6),
      megaphone: makeMegaphoneGeo(),
      micShaft: new THREE.CylinderGeometry(0.022, 0.018, 0.24, 8),
      micHead: new THREE.SphereGeometry(0.062, 10, 8),
      board: roundedBox(0.27, 0.34, 0.03, 0.01),
      paper: new THREE.BoxGeometry(0.22, 0.28, 0.01),
      apron: new THREE.CylinderGeometry(0.29, 0.34, 0.52, 14, 1, true, -0.68, 1.36),
      wrench: new THREE.CylinderGeometry(0.028, 0.034, 0.36, 8),
      camBody: roundedBox(0.24, 0.15, 0.13, 0.04),
      camLens: new THREE.CylinderGeometry(0.052, 0.062, 0.12, 12),
      tie: new THREE.ConeGeometry(0.06, 0.36, 6),
      ribbon: new THREE.CylinderGeometry(0.02, 0.045, 0.26, 8),
      headband: new THREE.TorusGeometry(0.325, 0.032, 8, 20)
    };
    common.hipsOrg.scale(1.12, 0.55, 0.78);
    common.muff.rotateZ(Math.PI / 2);

    GEOS = {
      common,
      organic: {
        head: headOrg,
        face: faceOrg,
        torso: makeOrganicTorso(18),
        upperArm: new THREE.CylinderGeometry(0.092, 0.08, 0.31, 12),
        forearm: new THREE.CylinderGeometry(0.078, 0.066, 0.29, 12),
        thigh: new THREE.CylinderGeometry(0.125, 0.105, 0.33, 12),
        shin: new THREE.CylinderGeometry(0.102, 0.082, 0.33, 12),
        shoe: shoeOrg,
        hairTop: hairCapOrg,
        hairBack: hairBackOrg,
        hairLong: hairLongOrg,
        fringe: bangsOrg,
        flatShading: false
      },
      lowpoly: {
        head: headLow,
        face: faceOrg,
        torso: makeOrganicTorso(7),
        upperArm: new THREE.CylinderGeometry(0.092, 0.078, 0.31, 6),
        forearm: new THREE.CylinderGeometry(0.076, 0.064, 0.29, 6),
        thigh: new THREE.CylinderGeometry(0.128, 0.104, 0.33, 6),
        shin: new THREE.CylinderGeometry(0.102, 0.082, 0.33, 6),
        shoe: new THREE.CylinderGeometry(0.11, 0.14, 0.34, 6),
        hairTop: new THREE.SphereGeometry(0.335, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairBack: new THREE.CylinderGeometry(0.28, 0.25, 0.36, 7, 1, false, Math.PI * 0.65, Math.PI * 0.7),
        hairLong: new THREE.CylinderGeometry(0.24, 0.32, 0.78, 7, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        fringe: bangsOrg,
        flatShading: true
      },
      blocky: {
        head: roundedBox(0.6, 0.56, 0.54, 0.14),
        face: new THREE.PlaneGeometry(0.5, 0.5),
        torso: roundedBox(0.66, 0.7, 0.36, 0.08),
        upperArm: roundedBox(0.19, 0.32, 0.2, 0.06),
        forearm: roundedBox(0.17, 0.3, 0.18, 0.05),
        thigh: roundedBox(0.26, 0.34, 0.28, 0.05),
        shin: roundedBox(0.23, 0.34, 0.25, 0.05),
        shoe: roundedBox(0.28, 0.14, 0.4, 0.04),
        hairTop: roundedBox(0.66, 0.24, 0.62, 0.1),
        hairBack: roundedBox(0.64, 0.48, 0.18, 0.07),
        hairLong: roundedBox(0.66, 0.8, 0.18, 0.07),
        fringe: roundedBox(0.62, 0.12, 0.1, 0.04),
        flatShading: false
      }
    };

    SHADOW_MAT = new THREE.MeshPhongMaterial({ color: 0x07060b, emissive: 0x0a0010, shininess: 2 });
    EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xff1a1a, fog: false });
  }

  class Character {
    constructor(o = {}) {
      ensureGeos();
      const { M, MAT, faceTex, textTexture } = KP.Textures;
      this.o = Object.assign({}, o);
      const modelStyle = o.modelStyle || Modeler.defaultStyle || 'organic';
      this.modelStyle = modelStyle;
      const gSet = GEOS[modelStyle] || GEOS.organic;
      const cm = GEOS.common;
      const flat = !!gSet.flatShading;

      const skinHex = o.skin ?? pick(SKINS);
      const shirtHex = o.shirt ?? pick(SHIRTS);
      this.skinHex = skinHex;
      this.shirtHex = shirtHex;

      const skin = M(skinHex, { flatShading: flat });
      const shirt = M(shirtHex, { flatShading: flat });
      const pants = M(o.pants ?? pick(PANTS), { flatShading: flat });
      const hair = M(o.hair ?? pick(HAIRS), { flatShading: flat });
      const shoe = M(0x1c1c22, { flatShading: flat });

      this.group = new THREE.Group();
      this.body = new THREE.Group();
      this.group.add(this.body);
      this.parts = [];

      const canCast = !o.noShadow;
      const add = (geo, mat, parent, x, y, z, cast = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = canCast && cast;
        parent.add(m);
        this.parts.push({ m, mat });
        return m;
      };

      // Torso + collar + belt + hips
      add(gSet.torso, shirt, this.body, 0, 1.18, 0, true);
      const colMesh = add(cm.collar, M(0xffffff), this.body, 0, 1.52, 0.01, false);
      colMesh.rotation.x = Math.PI / 2;

      if (modelStyle === 'blocky') {
        add(cm.beltBlocky, M(0x181820), this.body, 0, 0.85, 0, false);
      } else {
        const bm = add(cm.beltOrg, M(0x181820), this.body, 0, 0.85, 0, false);
        bm.rotation.x = Math.PI / 2;
        bm.scale.set(1.06, 0.82, 1);
      }
      add(cm.buckle, MAT.yellow, this.body, 0, 0.85, 0.21, false);
      add(cm.hipsOrg, pants, this.body, 0, 0.77, 0, false);

      // Neck & Head
      add(cm.neck, skin, this.body, 0, 1.56, 0, false);
      this.head = new THREE.Group();
      this.head.position.set(0, 1.85, 0);
      this.body.add(this.head);

      this.headMesh = add(gSet.head, skin, this.head, 0, 0, 0);
      add(cm.ear, skin, this.head, -0.31, -0.02, 0, false);
      add(cm.ear, skin, this.head, 0.31, -0.02, 0, false);

      const style = o.style ?? pick(['short', 'short', 'long', 'bun', 'hijab', 'cap']);
      this.o.style = style;
      this.faceOpts = {
        glasses: o.glasses ?? Math.random() < 0.22,
        lash: o.lash ?? (style === 'long' || style === 'bun' || style === 'hijab'),
        mustache: !!o.mustache,
        blush: o.blush ?? Math.random() < 0.25,
        tired: !!o.tired,
        mature: !!o.mature,
        grayHair: !!o.grayHair
      };

      this.faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      this.face = new THREE.Mesh(gSet.face, this.faceMat);
      if (modelStyle === 'blocky') this.face.position.set(0, -0.005, 0.275);
      else this.face.position.set(0, 0, 0);
      this.head.add(this.face);

      // Hair / Headgear
      if (style === 'hijab') {
        const hm = M(o.hijab ?? pick([0x8e5bb5, 0x2a9d8f, 0xd1495b, 0x33415c, 0xe9c46a]), { side: THREE.DoubleSide, flatShading: flat });
        add(cm.hijab, hm, this.head, 0, 0.01, -0.02, false);
        add(cm.hijabTop, hm, this.head, 0, 0.02, -0.02, false);
        add(cm.drape, hm, this.body, 0, 1.38, 0, false);
      } else if (style !== 'bald') {
        add(gSet.hairTop, hair, this.head, 0, modelStyle === 'blocky' ? 0.24 : 0.02, -0.01, false);
        add(style === 'long' ? gSet.hairLong : gSet.hairBack, hair, this.head, 0, style === 'long' ? -0.22 : 0.01, modelStyle === 'blocky' ? -0.24 : -0.01, false);
        if (modelStyle === 'blocky') add(gSet.fringe, hair, this.head, 0, 0.22, 0.27, false);
        else add(gSet.fringe, hair, this.head, 0, 0.01, 0, false);

        if (style === 'bun') add(cm.bun, hair, this.head, 0, 0.38, -0.16, false);
        if (style === 'cap') {
          const capM = M(o.capColor ?? pick([0xd62828, 0x1d3557, 0x111111]), { flatShading: flat });
          add(cm.cap, capM, this.head, 0, 0.05, 0, false);
          add(cm.brim, capM, this.head, 0, 0.18, 0.18, false);
        }
      }

      if (o.headset) {
        add(cm.headset, MAT.dark, this.head, 0, 0.04, 0, false);
        add(cm.muff, MAT.red, this.head, -0.35, 0, 0, false);
        add(cm.muff, MAT.red, this.head, 0.35, 0, 0, false);
      }
      if (o.lanyard) {
        const lm = M(o.lanyard);
        const a = add(cm.lanyard, lm, this.body, -0.11, 1.32, 0.21, false); a.rotation.z = 0.45;
        const b = add(cm.lanyard, lm, this.body, 0.11, 1.32, 0.21, false); b.rotation.z = -0.45;
        add(cm.card, MAT.white, this.body, 0, 1.05, 0.22, false);
      }

      // Articulated Arms & Legs
      const limb = (x, y, parent = this.body) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); return g; };
      this.armL = limb(-0.37, 1.44);
      this.armR = limb(0.37, 1.44);
      this.forearmL = limb(0, -0.29, this.armL);
      this.forearmR = limb(0, -0.29, this.armR);

      for (const [up, fore] of [[this.armL, this.forearmL], [this.armR, this.forearmR]]) {
        add(cm.joint, shirt, up, 0, 0, 0, false);
        add(gSet.upperArm, shirt, up, 0, -0.14, 0, false);
        add(cm.joint, skin, fore, 0, 0, 0, false).scale.setScalar(0.82);
        add(gSet.forearm, skin, fore, 0, -0.14, 0, false);
        add(cm.hand, skin, fore, 0, -0.29, 0, false);
      }

      this.legL = limb(-0.15, 0.76);
      this.legR = limb(0.15, 0.76);
      this.shinL = limb(0, -0.32, this.legL);
      this.shinR = limb(0, -0.32, this.legR);

      for (const [th, sh] of [[this.legL, this.shinL], [this.legR, this.shinR]]) {
        add(cm.legJoint, pants, th, 0, 0, 0, false);
        add(gSet.thigh, pants, th, 0, -0.16, 0, false);
        add(cm.legJoint, pants, sh, 0, 0, 0, false).scale.setScalar(0.86);
        add(gSet.shin, pants, sh, 0, -0.16, 0, false);
        const sMesh = add(gSet.shoe, shoe, sh, 0, -0.35, 0.06, false);
        if (modelStyle === 'lowpoly') sMesh.rotation.x = Math.PI / 2;
      }

      // Role Props
      if (o.prop === 'ketua') {
        const hb = add(cm.headband, MAT.red, this.head, 0, 0.14, 0, false);
        hb.rotation.x = Math.PI / 2 - 0.15;
        const r1 = add(cm.ribbon, MAT.red, this.head, -0.12, 0.1, -0.33, false); r1.rotation.z = 0.35;
        const r2 = add(cm.ribbon, MAT.yellow, this.head, 0.12, 0.08, -0.33, false); r2.rotation.z = -0.35;
        add(cm.pack, M(0x1f365c), this.body, 0, 1.18, -0.27, true);
        add(cm.walkie, MAT.dark, this.body, -0.28, 1.38, 0.2, false);
        add(cm.antenna, MAT.metal, this.body, -0.3, 1.54, 0.2, false);
        // Megaphone / Toa held in right hand for Sonic Blast!
        const mega = add(cm.megaphone, MAT.white, this.forearmR, 0, -0.3, 0.06, false);
        void mega;
        const backMat = new THREE.MeshBasicMaterial({
          map: textTexture([['KETUA', 74, '#ffd23f'], ['PANITIA', 74, '#fff']], { w: 256, h: 220, bg: '#8a0f3c' })
        });
        const back = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.32), backMat);
        back.position.set(0, 1.2, -0.38);
        back.rotation.y = Math.PI;
        this.body.add(back);
      } else if (o.prop === 'mic') {
        add(cm.micShaft, MAT.dark, this.forearmR, 0, -0.28, 0.1, false).rotation.x = Math.PI / 2;
        add(cm.micHead, M(0xd63434), this.forearmR, 0, -0.28, 0.23, false);
      } else if (o.prop === 'clipboard') {
        const brd = add(cm.board, M(0x8a5a2b), this.forearmL, 0, -0.26, 0.16, false); brd.rotation.x = -0.7;
        const ppr = add(cm.paper, MAT.white, this.forearmL, 0, -0.25, 0.18, false); ppr.rotation.x = -0.7;
      } else if (o.prop === 'apron') {
        const ap = add(cm.apron, M(0xf78c25, { side: THREE.DoubleSide }), this.body, 0, 1.04, 0, false);
        ap.scale.set(1.12, 1.0, 0.74);
      } else if (o.prop === 'wrench') {
        add(cm.wrench, MAT.metal, this.forearmR, 0, -0.28, 0.14, false).rotation.x = Math.PI / 2;
      } else if (o.prop === 'camera') {
        add(cm.camBody, MAT.dark, this.body, 0, 1.25, 0.24, false);
        add(cm.camLens, MAT.metal, this.body, 0, 1.25, 0.34, false).rotation.x = Math.PI / 2;
      } else if (o.prop === 'blazer') {
        const tMesh = add(cm.tie, M(0xb51224), this.body, 0, 1.24, 0.22, false);
        tMesh.rotation.x = Math.PI;
      }

      this.eyes = new THREE.Group();
      for (const x of [-0.13, 0.13]) {
        const e = new THREE.Mesh(cm.eye, EYE_MAT);
        e.position.set(x, 0.03, 0.31);
        this.eyes.add(e);
      }
      this.eyes.visible = false;
      this.head.add(this.eyes);

      this.phase = rand(0, 10);
      this.blinkT = rand(1, 5);
      this.mode = 'idle';
      this.talking = false;
      this.ghost = false;
      this.cheer = false;
      this.expr = '';

      this.emoteState = {
        scaleX: 1, scaleY: 1, scaleZ: 1, hopY: 0, spinY: 0, armBoost: 0, armLBoost: 0, foreLBoost: 0, foreRBoost: 0, headTilt: 0, headNod: 0, leanX: 0
      };

      this.setExpr(o.expr || 'happy');
      if (o.scale) this.group.scale.setScalar(o.scale);
      KP.World.scene.add(this.group);
      characters.push(this);
      void faceTex;
    }

    setExpr(e) {
      this.expr = e;
      this.applyFace(e);
    }

    applyFace(e) {
      const t = KP.Textures.faceTex(e, e === 'horror' ? {} : this.faceOpts).tex;
      if (this.faceMat.map !== t) {
        const had = !!this.faceMat.map;
        this.faceMat.map = t;
        if (!had) this.faceMat.needsUpdate = true;
      }
    }

    setGhost(on) {
      this.ghost = on;
      for (const p of this.parts) p.m.material = on ? SHADOW_MAT : p.mat;
      this.eyes.visible = on;
      if (on) this.setExpr('horror');
      else this.setExpr(this.o.expr || 'happy');
    }

    resetEmoteState() {
      stopAnim(this.emoteState);
      Object.assign(this.emoteState, {
        scaleX: 1, scaleY: 1, scaleZ: 1, hopY: 0, spinY: 0, armBoost: 0, armLBoost: 0, foreLBoost: 0, foreRBoost: 0, headTilt: 0, headNod: 0, leanX: 0
      });
    }

    playEmote(type) {
      const st = this.emoteState;
      this.resetEmoteState();

      if (type === 'attack') {
        if (window.anime) {
          window.anime.timeline({ targets: st })
            .add({ leanX: 0.28, scaleX: 0.92, scaleY: 1.08, armBoost: -1.65, hopY: 0.12, duration: 110, easing: 'easeOutQuad' })
            .add({ leanX: 0, scaleX: 1.06, scaleY: 0.95, armBoost: 0, hopY: 0, duration: 280, easing: 'easeOutElastic(1, .7)' })
            .add({ scaleX: 1, scaleY: 1, duration: 140, easing: 'easeOutQuad' });
        } else {
          anim({ targets: st, armBoost: [0, -1.6, 0], leanX: [0, 0.25, 0], duration: 380 });
        }
      } else if (type === 'hurt') {
        anim({
          targets: st,
          leanX: [0, -0.35, 0.1, 0],
          scaleX: [1, 1.22, 0.94, 1],
          scaleY: [1, 0.78, 1.06, 1],
          hopY: [0, 0.16, 0],
          duration: 420,
          easing: 'easeOutElastic(1, .65)'
        });
      } else if (type === 'jumpPop' || type === 'pickup') {
        if (window.anime) {
          window.anime.timeline({ targets: st })
            .add({ scaleX: 1.18, scaleY: 0.78, scaleZ: 1.18, hopY: -0.06, duration: 95, easing: 'easeOutQuad' })
            .add({ scaleX: 0.9, scaleY: 1.16, scaleZ: 0.9, hopY: type === 'jumpPop' ? 0.52 : 0.28, armBoost: -1.4, duration: 220, easing: 'easeOutCubic' })
            .add({ scaleX: 1, scaleY: 1, scaleZ: 1, hopY: 0, armBoost: 0, duration: 420, easing: 'spring(1, 80, 10, 0)' });
        } else {
          anim({ targets: st, hopY: [0, 0.35, 0], scaleY: [1, 1.15, 1], duration: 450 });
        }
      } else if (type === 'greet') {
        anim({
          targets: st,
          hopY: [0, 0.1, 0],
          headTilt: [0, -0.22, 0.14, 0],
          armBoost: [0, -1.8, -1.4, -1.8, 0],
          scaleY: [1, 1.07, 1],
          duration: 780,
          easing: 'easeInOutSine'
        });
      } else if (type === 'coffee') {
        anim({
          targets: st,
          hopY: [0, 0.24, 0, 0.16, 0],
          scaleX: [1, 0.94, 1.08, 1],
          scaleY: [1, 1.12, 0.95, 1],
          armBoost: [0, -2.1, -1.2, 0],
          duration: 720,
          easing: 'easeOutElastic(1, .6)'
        });
      } else if (type === 'shock') {
        anim({
          targets: st,
          scaleX: [1, 1.24, 0.94, 1],
          scaleY: [1, 0.76, 1.12, 1],
          hopY: [0, 0.32, 0],
          leanX: [0, -0.22, 0],
          duration: 620,
          easing: 'easeOutElastic(1, .7)'
        });
      } else if (type === 'cheer') {
        anim({
          targets: st,
          hopY: [0, 0.38, 0, 0.28, 0],
          scaleY: [1, 1.12, 0.92, 1.08, 1],
          armBoost: [0, -2.6, -2.2, -2.6, 0],
          duration: 900,
          easing: 'easeInOutQuad'
        });
      } else if (type === 'spin') {
        anim({
          targets: st,
          spinY: [0, Math.PI * 2],
          hopY: [0, 0.36, 0],
          scaleX: [1, 0.92, 1],
          scaleY: [1, 1.1, 1],
          duration: 720,
          easing: 'easeOutCubic'
        });
      } else if (type === 'checkwatch') {
        anim({
          targets: st,
          armLBoost: [0, -1.15, -1.15, 0],
          foreLBoost: [0, -1.3, -1.3, 0],
          headNod: [0, 0.32, 0.32, 0],
          headTilt: [0, 0.18, 0],
          duration: 900,
          easing: 'easeInOutSine'
        });
      } else if (type === 'snap') {
        anim({
          targets: st,
          armBoost: [0, -1.45, -1.45, 0],
          armLBoost: [0, -1.45, -1.45, 0],
          foreRBoost: [0, -1.1, -1.1, 0],
          foreLBoost: [0, -1.1, -1.1, 0],
          hopY: [0, 0.08, 0],
          duration: 780,
          easing: 'easeOutCubic'
        });
      } else if (type === 'hm') {
        anim({
          targets: st,
          armBoost: [0, -1.25, -1.25, 0],
          foreRBoost: [0, -1.35, -1.35, 0],
          headNod: [0, 0.22, -0.08, 0.18, 0],
          headTilt: [0, -0.14, 0],
          duration: 950,
          easing: 'easeInOutSine'
        });
      } else if (type === 'salute') {
        anim({
          targets: st,
          armBoost: [0, -2.05, -2.05, 0],
          foreRBoost: [0, -1.45, -1.45, 0],
          scaleY: [1, 1.05, 1],
          duration: 820,
          easing: 'easeOutCubic'
        });
      } else if (type === 'neckrub') {
        anim({
          targets: st,
          armBoost: [0, -2.2, -2.2, 0],
          foreRBoost: [0, -1.55, -1.55, 0],
          headTilt: [0, 0.28, -0.24, 0.2, 0],
          duration: 1050,
          easing: 'easeInOutSine'
        });
      } else if (type === 'sigh') {
        anim({
          targets: st,
          headNod: [0, 0.28, 0.24, 0],
          scaleY: [1, 0.96, 1.02, 1],
          leanX: [0, 0.08, 0],
          duration: 950,
          easing: 'easeInOutSine'
        });
      }
    }

    animate(dt, t) {
      this.phase += dt * (this.mode === 'run' ? 11.5 : this.mode === 'walk' ? 7.2 : 2.1);
      const p = this.phase;
      const aL = this.armL.rotation, aR = this.armR.rotation, lL = this.legL.rotation, lR = this.legR.rotation;
      const fL = this.forearmL.rotation, fR = this.forearmR.rotation, sL = this.shinL.rotation, sR = this.shinR.rotation;

      let ax = 0, bx = 0, az = -0.1, bz = 0.1, lx = 0, ly = 0;
      let fax = -0.18, fbx = -0.18, slx = 0, srx = 0;
      let hy = 0, hz = 0, bob = 0;

      switch (this.mode) {
        case 'walk':
        case 'run': {
          const run = this.mode === 'run';
          const k = run ? 1.02 : 0.62, s = Math.sin(p);
          lx = s * k; ly = -s * k;
          slx = Math.max(0, -Math.cos(p)) * (run ? 1.05 : 0.55);
          srx = Math.max(0, Math.cos(p)) * (run ? 1.05 : 0.55);
          ax = -s * k * 0.85; bx = s * k * 0.85;
          fax = run ? -0.95 : -0.35 - Math.max(0, s) * 0.25;
          fbx = run ? -0.95 : -0.35 - Math.max(0, -s) * 0.25;
          bob = Math.abs(Math.cos(p)) * (run ? 0.075 : 0.045);
          break;
        }
        case 'panic':
          ax = -2.65 + Math.sin(t * 13 + p) * 0.4; bx = -2.65 + Math.cos(t * 14 + p) * 0.4;
          fax = -0.4; fbx = -0.4;
          az = -0.35; bz = 0.35;
          hy = Math.sin(t * 6 + p) * 0.45;
          bob = Math.abs(Math.sin(t * 8)) * 0.05;
          break;
        case 'sit':
        case 'sitpanic':
          lx = -1.48; ly = -1.48; slx = 1.42; srx = 1.42;
          ax = -0.5; bx = -0.5; fax = -0.4; fbx = -0.4;
          hy = Math.sin(p * 0.35) * 0.35;
          if (this.mode === 'sitpanic') {
            ax = -2.55 + Math.sin(t * 10 + p) * 0.4;
            bx = -2.55 + Math.cos(t * 9 + p) * 0.4;
            hy *= 2;
          } else if (this.cheer) {
            ax = -2.85 + Math.sin(t * 7 + p) * 0.3; bx = ax;
          }
          break;
        case 'cheer':
          ax = -2.85; bx = -2.85; fax = -0.25; fbx = -0.25;
          az = -0.3 - Math.sin(t * 8 + p) * 0.25; bz = -az;
          bob = Math.abs(Math.sin(t * 7 + p)) * 0.18;
          break;
        case 'possessed':
          ax = -1.45 + Math.sin(t * 2.3) * 0.15; bx = -1.2 + Math.sin(t * 3.1) * 0.2;
          fax = -0.3; fbx = -0.35;
          hz = Math.sin(t * 1.7) * 0.55;
          bob = 0.12 + Math.sin(t * 2) * 0.1;
          break;
        case 'nervous':
          ax = -0.9; bx = -0.9; fax = -0.65; fbx = -0.65;
          az = 0.35 + Math.sin(t * 28) * 0.05; bz = -0.35 - Math.sin(t * 28) * 0.05;
          hy = Math.sin(t * 3) * 0.25;
          break;
        default: {
          const istyle = this.o.idleStyle;
          if (istyle === 'guard') {
            ax = 0.26; bx = 0.26; fax = -0.35; fbx = -0.35;
            hy = Math.sin(p * 0.22) * 0.35;
            bob = Math.sin(p * 0.8) * 0.01;
          } else if (istyle === 'rektor') {
            ax = -0.45; bx = -0.45; fax = -1.15; fbx = -1.15;
            az = 0.22; bz = -0.22;
            hy = Math.sin(p * 0.2) * 0.16;
            bob = Math.sin(p * 0.7) * 0.008;
          } else if (istyle === 'dj') {
            ax = -1.55; fax = -1.35; az = -0.22;
            bx = Math.sin(t * 2.4) * 0.18 - 0.35; fbx = -0.5;
            hy = Math.sin(t * 2.4) * 0.14;
            bob = Math.abs(Math.sin(t * 2.4)) * 0.025;
          } else if (istyle === 'camera') {
            ax = -0.75; bx = -0.75; fax = -0.85; fbx = -0.85;
            az = 0.18; bz = -0.18;
            hy = Math.sin(p * 0.45) * 0.32;
            bob = Math.sin(p) * 0.014;
          } else if (istyle === 'watch') {
            ax = -0.72; fax = -1.15;
            bx = Math.sin(p) * 0.08; fbx = -0.25;
            hy = Math.sin(t * 1.9) * 0.28;
            bob = Math.abs(Math.sin(t * 3.1)) * 0.018;
          } else if (istyle === 'inspect') {
            ax = -0.35; fax = -0.95; az = 0.15;
            bx = Math.sin(p * 0.7) * 0.1 - 0.15; fbx = -0.45;
            hy = Math.sin(p * 0.3) * 0.25;
            bob = Math.sin(p) * 0.014;
          } else {
            ax = Math.sin(p * 0.8) * 0.07; bx = -ax;
            fax = -0.22; fbx = -0.22;
            hy = Math.sin(p * 0.28) * 0.22;
            bob = Math.sin(p) * 0.015;
          }
          break;
        }
      }

      const k = Math.min(1, dt * 14);
      const em = this.emoteState;
      aL.x = lerp(aL.x, ax + em.armLBoost, k);
      aR.x = lerp(aR.x, bx + em.armBoost, k);
      aL.z = lerp(aL.z, az, k);
      aR.z = lerp(aR.z, bz, k);
      fL.x = lerp(fL.x, fax + em.foreLBoost, k);
      fR.x = lerp(fR.x, fbx + em.foreRBoost, k);
      lL.x = lerp(lL.x, lx, k);
      lR.x = lerp(lR.x, ly, k);
      sL.x = lerp(sL.x, slx, k);
      sR.x = lerp(sR.x, srx, k);

      if (this.talking) {
        hy = 0;
        aR.x = -0.8 + Math.sin(t * 6) * 0.35;
        fR.x = -0.6;
      }

      this.head.rotation.x = lerp(this.head.rotation.x, em.headNod, k);
      this.head.rotation.y = lerp(this.head.rotation.y, hy, k);
      this.head.rotation.z = lerp(this.head.rotation.z, hz + em.headTilt, k);
      this.body.position.y = bob + em.hopY + (this.mode === 'sit' || this.mode === 'sitpanic' ? -0.2 : 0);
      this.body.scale.set(em.scaleX, em.scaleY, em.scaleZ);
      this.body.rotation.y = em.spinY;
      this.body.rotation.x = em.leanX;

      if (!this.ghost) {
        this.blinkT -= dt;
        if (this.talking) this.applyFace(Math.floor(t * 8) % 2 ? 'talk' : this.expr);
        else if (this.blinkT < 0 && (this.expr === 'happy' || this.expr === 'neutral')) {
          this.applyFace('blink');
          if (this.blinkT < -0.13) this.blinkT = rand(2, 6);
        } else {
          this.applyFace(this.expr);
          if (this.blinkT < -1) this.blinkT = rand(2, 6);
        }
      }
    }
  }

  /* ---------- Interactive 3D Modeler Studio ---------- */
  const PRESETS = [
    { id: 'ketua', label: 'Ketua Panitia', o: { style: 'short', hair: 0x1b1411, skin: 0xe8b184, shirt: 0xffb703, pants: 0x1d3557, lanyard: 0xff0054, prop: 'ketua', tired: true, blush: false, expr: 'happy' } },
    { id: 'konsumsi', label: 'Sinta (Konsumsi)', o: { style: 'hijab', hijab: 0xf28f3b, shirt: 0x2d3a66, lanyard: 0xff8800, prop: 'apron', tired: true, expr: 'panic' } },
    { id: 'mc', label: 'Kevin (MC)', o: { style: 'short', shirt: 0xb5179e, pants: 0x111111, lanyard: 0x38e8ff, prop: 'mic', expr: 'panic' } },
    { id: 'rektor', label: 'Prof. Bambang', o: { style: 'bald', skin: 0xd49a6a, shirt: 0x20232b, pants: 0x15161c, mustache: true, glasses: true, mature: true, grayHair: true, blush: false, prop: 'blazer', idleStyle: 'rektor', expr: 'neutral' } },
    { id: 'acara', label: 'Dimas (Acara)', o: { style: 'short', shirt: 0xd62828, glasses: true, tired: true, lanyard: 0xffd23f, prop: 'clipboard', idleStyle: 'watch', expr: 'panic' } },
    { id: 'perkap', label: 'Bagas (Perkap)', o: { style: 'cap', capColor: 0xf5c518, shirt: 0x386641, lanyard: 0xff3b3b, prop: 'wrench', idleStyle: 'inspect', expr: 'neutral' } },
    { id: 'operator', label: 'Mbak Ayu (Sound)', o: { style: 'bun', shirt: 0x222222, headset: true, tired: true, lanyard: 0x5df28a, idleStyle: 'dj', expr: 'smug' } },
    { id: 'satpam', label: 'Pak Darto (Satpam)', o: { style: 'cap', capColor: 0x111a33, shirt: 0x1d2a52, pants: 0x101828, mustache: true, mature: true, grayHair: true, glasses: false, blush: false, idleStyle: 'guard', expr: 'neutral' } },
    { id: 'dokum', label: 'Fira (Dokum)', o: { style: 'long', shirt: 0x111111, lanyard: 0x38e8ff, prop: 'camera', idleStyle: 'camera', expr: 'happy' } },
    { id: 'random', label: 'Acak Karakter', o: null }
  ];

  const Studio = {
    POS: new THREE.Vector3(0, 52, 0),
    active: false,
    built: false,
    stage: null,
    char: null,
    presetId: 'ketua',
    modelStyle: 'organic',
    expr: 'happy',
    animMode: 'idle',
    autoRotate: true,
    yaw: 0.35,
    pitch: 0.14,
    dist: 3.3,
    toggles: { glasses: false, headset: false, lanyard: true, prop: true, ghost: false },

    ensureBuilt() {
      if (this.built) return;
      this.built = true;
      const { scene } = KP.World;
      const { M } = KP.Textures;

      this.stage = new THREE.Group();
      this.stage.position.copy(this.POS);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.24, 36), M(0x1f2648, { shininess: 40 }));
      disc.position.y = -0.12;
      disc.receiveShadow = true;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.05, 12, 48), new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.01;

      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      ring2.rotation.x = Math.PI / 2;
      ring2.position.y = -0.08;

      const backDisc = new THREE.Mesh(
        new THREE.CircleGeometry(2.8, 36),
        new THREE.MeshBasicMaterial({ color: 0x121633, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      backDisc.position.set(0, 1.65, -2.2);

      const keyL = new THREE.PointLight(0xfff1d6, 1.35, 14);
      keyL.position.set(2.5, 3.6, 3.2);
      const fillL = new THREE.PointLight(0x38e8ff, 0.9, 12);
      fillL.position.set(-3.2, 2.2, 1.5);
      const rimL = new THREE.PointLight(0xff4f81, 0.85, 12);
      rimL.position.set(0, 3.0, -3.0);

      this.stage.add(disc, rim, ring2, backDisc, keyL, fillL, rimL);
      this.stage.visible = false;
      scene.add(this.stage);
    },

    buildChar(opts) {
      if (this.char) {
        const idx = characters.indexOf(this.char);
        if (idx >= 0) characters.splice(idx, 1);
        if (this.char.faceMat) this.char.faceMat.dispose();
        KP.World.scene.remove(this.char.group);
      }
      const finalOpts = Object.assign({}, opts, { modelStyle: this.modelStyle });
      if (!this.toggles.prop) delete finalOpts.prop;
      if (!this.toggles.lanyard) delete finalOpts.lanyard;
      else if (!finalOpts.lanyard) finalOpts.lanyard = 0x38e8ff;
      finalOpts.glasses = this.toggles.glasses;
      finalOpts.headset = this.toggles.headset;
      finalOpts.expr = this.expr;

      this.char = new Character(finalOpts);
      this.char.group.position.copy(this.POS);
      this.char.mode = this.animMode;
      this.char.setGhost(this.toggles.ghost);
      this.char.playEmote('jumpPop');
    },

    getPresetOpts(id) {
      const p = PRESETS.find(x => x.id === id);
      if (!p || !p.o) {
        return {
          style: pick(['short', 'long', 'bun', 'hijab', 'cap']),
          lanyard: pick([0xffd23f, 0x38e8ff, 0xff4f81]),
          prop: pick(['ketua', 'mic', 'clipboard', 'apron', 'wrench', 'camera', 'blazer']),
          blush: Math.random() < 0.5
        };
      }
      return Object.assign({}, p.o);
    },

    open(presetId = 'ketua') {
      this.ensureBuilt();
      this.active = true;
      this.stage.visible = true;
      this.yaw = 0.35;
      this.pitch = 0.12;
      this.dist = 3.3;
      this.setPreset(presetId);
    },

    close() {
      this.active = false;
      if (this.stage) this.stage.visible = false;
      if (this.char) this.char.group.visible = false;
    },

    setPreset(id) {
      this.presetId = id;
      const base = this.getPresetOpts(id);
      this._currentBase = base;
      this.toggles.glasses = !!base.glasses;
      this.toggles.headset = !!base.headset;
      this.toggles.lanyard = !!base.lanyard;
      this.toggles.prop = !!base.prop;
      this.expr = base.expr || 'happy';
      this.buildChar(base);
    },

    setModelStyle(style) {
      this.modelStyle = style;
      this.buildChar(this._currentBase || this.getPresetOpts(this.presetId));
    },

    setExpr(e) {
      this.expr = e;
      if (!this.char) return;
      if (e === 'horror') this.char.setExpr('horror');
      else {
        if (this.toggles.ghost) {
          this.toggles.ghost = false;
          this.char.setGhost(false);
        }
        this.char.setExpr(e);
      }
      this.char.playEmote('greet');
    },

    triggerAnim(name) {
      if (!this.char) return;
      const loops = ['idle', 'walk', 'run', 'panic', 'cheer', 'possessed'];
      if (loops.includes(name)) {
        this.animMode = name;
        this.char.mode = name;
        this.char.playEmote(name === 'panic' ? 'shock' : 'jumpPop');
      } else {
        this.char.playEmote(name);
      }
    },

    toggleOption(key) {
      if (key === 'autoRotate') {
        this.autoRotate = !this.autoRotate;
        return;
      }
      this.toggles[key] = !this.toggles[key];
      if (key === 'ghost' && this.char) {
        this.char.setGhost(this.toggles.ghost);
        if (this.toggles.ghost) this.char.playEmote('shock');
        else this.char.playEmote('jumpPop');
        return;
      }
      this.buildChar(this._currentBase || this.getPresetOpts(this.presetId));
    },

    update(dt, t) {
      if (!this.active || !this.char) return;
      this.char.group.visible = true;
      if (this.autoRotate) this.yaw += dt * 0.45;
      this.char.animate(dt, t);
    }
  };

  Object.assign(Modeler, {
    Character,
    characters,
    PRESETS,
    Studio,
    SKINS,
    HAIRS,
    SHIRTS,
    PANTS
  });

  KP.Modeler = Modeler;
})();
