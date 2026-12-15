(function () {
  'use strict';

  const KP = window.KP = window.KP || {};
  const { rand, pick } = KP.Utils;

  const Sound = (() => {
    let ac = null, master, musicBus, noiseBuf, muted = false, vol = 0.7, mode = 'off', timer = null, nextT = 0, step = 0;
    let rainGain, waterGain, droneGain;
    const droneNodes = [];

    function init() {
      if (ac) {
        if (ac.state === 'suspended') ac.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.connect(ac.destination);
      master = ac.createGain();
      master.gain.value = muted ? 0 : vol;
      master.connect(comp);

      musicBus = ac.createGain();
      musicBus.gain.value = 0.5;
      musicBus.connect(master);

      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

      rainGain = loopNoise('highpass', 1400, 0.4);
      waterGain = loopNoise('lowpass', 420, 1.5);
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = 0.37;
      lg.gain.value = 180;
      lfo.connect(lg);
      lg.connect(waterGain.filter.frequency);
      lfo.start();

      droneGain = ac.createGain();
      droneGain.gain.value = 0;
      droneGain.connect(master);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      lp.Q.value = 7;
      lp.connect(droneGain);
      for (const f of [55, 55.7, 82.4, 58.3]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        const g = ac.createGain();
        g.gain.value = 0.16;
        o.connect(g);
        g.connect(lp);
        o.start();
        droneNodes.push(o);
      }
      const l2 = ac.createOscillator(), g2 = ac.createGain();
      l2.frequency.value = 0.09;
      g2.gain.value = 140;
      l2.connect(g2);
      g2.connect(lp.frequency);
      l2.start();

      timer = setInterval(schedule, 60);
      nextT = ac.currentTime + 0.1;
    }

    function loopNoise(type, freq, q) {
      const s = ac.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ac.createGain();
      g.gain.value = 0;
      s.connect(f);
      f.connect(g);
      g.connect(master);
      s.start();
      g.filter = f;
      return g;
    }

    function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slide = 0, bus) {
      if (!ac) return;
      const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(bus || master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    function noise(dur, type, freq, vol, when = 0, slide = 0, attack = 0.008, bus) {
      if (!ac) return;
      const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf;
      s.loop = true;
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(bus || master);
      s.start(t, Math.random());
      s.stop(t + dur + 0.05);
    }

    const hz = n => 440 * Math.pow(2, (n - 69) / 12);

    function schedule() {
      if (!ac) return;
      if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime;
      while (nextT < ac.currentTime + 0.25) {
        const w = nextT - ac.currentTime;
        if (mode === 'happy' || mode === 'finale') {
          const chords = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]];
          const ch = chords[Math.floor(step / 16) % 4], s = step % 16;
          const mel = [0, 1, 2, 1, 2, 0, 1, 2, 0, 2, 1, 0, 2, 1, 2, 0];
          if (s % 2 === 0) tone(hz(ch[mel[s]] + 12), 0.2, 'square', 0.045, w, 0, musicBus);
          if (s % 4 === 0) tone(hz(ch[0] - 24), 0.28, 'triangle', 0.2, w, 0, musicBus);
          if (s % 4 === 2) tone(hz(ch[2] - 24), 0.18, 'triangle', 0.13, w, 0, musicBus);
          if (s % 8 === 0) tone(130, 0.14, 'sine', 0.3, w, 40, musicBus);
          if (s % 8 === 4) noise(0.13, 'bandpass', 1800, 0.14, w, 0, 0.004, musicBus);
          if (s % 2 === 1) noise(0.04, 'highpass', 7000, 0.05, w, 0, 0.002, musicBus);
          nextT += mode === 'finale' ? 0.125 : 0.14;
        } else if (mode === 'horror') {
          const scale = [293.7, 311.1, 349.2, 440, 466.2];
          if (step % 3 === 0 && Math.random() < 0.72) {
            const f = pick(scale) * (Math.random() < 0.25 ? 0.5 : 1);
            tone(f, 2.4, 'sine', 0.09, w, 0, musicBus);
            tone(f * 2.76, 1.1, 'sine', 0.028, w, 0, musicBus);
            tone(f * 5.4, 0.4, 'sine', 0.012, w, 0, musicBus);
          }
          if (step % 24 === 0) tone(73, 3, 'sine', 0.35, w, 60, musicBus);
          if (Math.random() < 0.05) {
            for (let i = 0; i < 5; i++) noise(0.2, 'bandpass', rand(1500, 3800), 0.09, w + i * 0.17, rand(700, 2600), 0.07, musicBus);
          }
          nextT += 0.3;
        } else {
          nextT += 0.2;
        }
        step++;
      }
    }

    function ramp(g, v, t = 1.5) {
      if (ac && g) g.gain.setTargetAtTime(v, ac.currentTime, t / 3);
    }

    return {
      init,
      isMuted() { return muted; },
      music(m) {
        if (m !== mode) {
          mode = m;
          step = 0;
          ramp(droneGain, m === 'horror' ? 0.4 : 0, 2);
        }
      },
      rain(v) { ramp(rainGain, v); },
      water(v) { ramp(waterGain, v); },
      duck(on) { ramp(musicBus, on ? 0.22 : 0.5, 0.4); },
      toggle() {
        muted = !muted;
        if (ac) master.gain.value = muted ? 0 : vol;
        return muted;
      },
      setVolume(v) {
        vol = v;
        if (ac) master.gain.value = muted ? 0 : vol;
      },
      step(wet) {
        if (wet) noise(0.22, 'bandpass', 900, 0.22, 0, 300);
        else {
          noise(0.07, 'lowpass', rand(420, 620), 0.28);
          tone(rand(75, 95), 0.07, 'sine', 0.14, 0, 45);
        }
      },
      click() { tone(720, 0.06, 'square', 0.07); tone(1080, 0.08, 'square', 0.05, 0.04); },
      blip() { tone(rand(380, 620), 0.035, 'triangle', 0.05); },
      open() { tone(440, 0.1, 'triangle', 0.15); tone(660, 0.14, 'triangle', 0.15, 0.08); },
      good() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, i * 0.08)); },
      bad() { tone(220, 0.3, 'sawtooth', 0.12, 0, 110); },
      pickup() { tone(300, 0.16, 'square', 0.1, 0, 900); },
      coffee() { [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.14, 'sine', 0.12, i * 0.05)); },
      whoosh() { noise(0.22, 'bandpass', 480, 0.12, 0, 1600, 0.04); },
      blast() { tone(620, 0.22, 'sawtooth', 0.14, 0, 140); tone(920, 0.14, 'triangle', 0.14, 0.02, 240); noise(0.18, 'bandpass', 1400, 0.25, 0, 380); },
      hit() { tone(140, 0.22, 'sawtooth', 0.24, 0, 55); noise(0.16, 'lowpass', 700, 0.35); },
      enemyHit() { tone(360, 0.09, 'square', 0.12, 0, 140); noise(0.08, 'bandpass', 1600, 0.22); },
      heal() { [523, 659, 784, 1047, 1318].forEach((f, i) => tone(f, 0.16, 'sine', 0.14, i * 0.05)); },
      horn() { tone(392, 0.16, 'sawtooth', 0.11, 0); tone(494, 0.16, 'sawtooth', 0.11, 0); tone(392, 0.24, 'sawtooth', 0.11, 0.19); tone(494, 0.24, 'sawtooth', 0.11, 0.19); },
      mount() { tone(240, 0.14, 'triangle', 0.15, 0, 460); tone(360, 0.12, 'sine', 0.12, 0.06, 540); },
      dismount() { tone(440, 0.14, 'triangle', 0.14, 0, 220); },
      meteor() { noise(4, 'lowpass', 90, 0.9, 0, 500, 3); tone(900, 3.6, 'sawtooth', 0.07, 0, 90); tone(40, 4, 'sine', 0.35, 0, 28); },
      boom() { noise(2.6, 'lowpass', 1600, 1.2, 0, 60, 0.005); tone(110, 1.8, 'sine', 0.8, 0, 22); noise(0.5, 'highpass', 2500, 0.35); },
      thunder() { noise(0.25, 'highpass', 1200, 0.4); noise(2.5, 'lowpass', 500, 0.7, 0.1, 50, 0.05); },
      powerdown() { tone(500, 1.6, 'sawtooth', 0.2, 0, 25); noise(0.15, 'highpass', 3000, 0.4); },
      scare() { for (const f of [620, 655, 935]) tone(f, 0.9, 'sawtooth', 0.09, 0, f * 0.7); noise(0.7, 'bandpass', 1200, 0.3, 0, 200); },
      phone() { tone(1180, 0.09, 'square', 0.07); tone(1180, 0.09, 'square', 0.07, 0.15); tone(880, 0.12, 'square', 0.05, 0.3); },
      alarm() { tone(660, 0.16, 'square', 0.09, 0, 880); tone(660, 0.16, 'square', 0.09, 0.24, 880); tone(990, 0.32, 'square', 0.08, 0.48, 1320); },
      fanfare() { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 7 ? 0.8 : 0.16, 'square', 0.09, i * 0.15)); noise(2, 'bandpass', 2200, 0.2, 0.8, 1500, 0.5); }
    };
  })();

  KP.Audio = Sound;
})();
