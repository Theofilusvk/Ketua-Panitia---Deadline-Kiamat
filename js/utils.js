(function () {
  'use strict';

  const KP = window.KP = window.KP || {};

  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const FH = 5;
  const floorOf = y => (y < 2.6 ? 1 : (y < 7.6 ? 2 : 3));
  const fmtTime = m => {
    const mm = Math.floor(m);
    return String(Math.floor(mm / 60)).padStart(2, '0') + '.' + String(mm % 60).padStart(2, '0');
  };
  const shortestAngleDiff = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

  function stopAnim(target) {
    if (window.anime && typeof window.anime.remove === 'function') {
      window.anime.remove(target);
    }
  }

  function anim(params) {
    if (window.anime) {
      return window.anime(params);
    }
    // Lightweight fallback if Anime.js CDN fails
    const targets = Array.isArray(params.targets) ? params.targets : [params.targets];
    const dur = Math.max(16, params.duration || 350);
    const delay = params.delay || 0;
    const keys = Object.keys(params).filter(k => !['targets', 'duration', 'delay', 'easing', 'complete', 'update', 'begin', 'loop', 'direction', 'autoplay'].includes(k));
    const starts = targets.map(t => {
      const o = {};
      if (!t) return o;
      keys.forEach(k => {
        const val = params[k];
        const end = Array.isArray(val) ? val[val.length - 1] : val;
        const start = Array.isArray(val) ? val[0] : (t.style && k in t.style ? parseFloat(t.style[k]) || 0 : (typeof t[k] === 'number' ? t[k] : 0));
        o[k] = { start, end };
      });
      return o;
    });
    const t0 = performance.now() + delay;
    function step(now) {
      if (now < t0) { requestAnimationFrame(step); return; }
      const p = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      targets.forEach((t, idx) => {
        if (!t) return;
        keys.forEach(k => {
          const { start, end } = starts[idx][k];
          if (typeof end === 'number') {
            const v = lerp(start, end, e);
            if (typeof t[k] === 'number') t[k] = v;
            else if (t.style) {
              if (k === 'opacity') t.style.opacity = v;
              else if (k === 'translateY') t.style.transform = `translateY(${v}px)`;
              else if (k === 'translateX') t.style.transform = `translateX(${v}px)`;
              else if (k === 'scale') t.style.transform = `scale(${v})`;
            }
          }
        });
      });
      if (params.update) params.update();
      if (p < 1) requestAnimationFrame(step);
      else if (params.complete) params.complete();
    }
    requestAnimationFrame(step);
    return { pause: () => {} };
  }

  KP.Utils = {
    $, clamp, lerp, rand, pick, V3, FH, floorOf, fmtTime, shortestAngleDiff, anim, stopAnim
  };
})();
