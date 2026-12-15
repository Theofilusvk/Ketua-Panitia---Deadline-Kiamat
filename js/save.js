(function () {
  'use strict';

  const KP = window.KP = window.KP || {};

  /* ---------- Persistensi ringan: koleksi ending, rekor terbaik, settings ---------- */
  const KEY = 'kp-deadline-kiamat-v1';

  const Save = {
    data: {
      endings: [],
      best: null,
      settings: { sens: 1.0, lowFx: false, muted: false, tutorialSeen: false, name: 'Ketua', volume: 0.7, renderDist: 1, keys: null }
    },

    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (Array.isArray(d.endings)) this.data.endings = d.endings.filter(id => 'ABCD'.indexOf(id) >= 0);
        if (d.best && typeof d.best === 'object') this.data.best = d.best;
        if (d.settings && typeof d.settings === 'object') Object.assign(this.data.settings, d.settings);
      } catch (err) { /* save korup — pakai default */ }
    },

    persist() {
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (err) { /* storage penuh/private mode */ }
    },

    setSetting(k, v) {
      this.data.settings[k] = v;
      this.persist();
    },

    unlockEnding(id) {
      if (this.data.endings.indexOf(id) < 0) {
        this.data.endings.push(id);
        this.persist();
        return true;
      }
      return false;
    },

    recordRun(run) {
      const rank = { A: 4, B: 3, C: 2, D: 1 };
      const b = this.data.best;
      const better = !b ||
        rank[run.ending] > rank[b.ending] ||
        (rank[run.ending] === rank[b.ending] && run.hype > b.hype);
      if (better) {
        this.data.best = run;
        this.persist();
        return true;
      }
      return false;
    }
  };

  Save.load();
  KP.Save = Save;
})();