# Ketua Panitia: Deadline Kiamat 🎪

Game web 3D (Three.js + Anime.js + Vite) untuk UAS Grafika Komputer.
Kamu adalah **Ketua Panitia Campus Grand Fest** — harus memastikan acara dari
pukul 08.00 sampai 17.00 berjalan mulus, walaupun vendor telat, MC gemetaran,
meteor jatuh, banjir masuk lobby, gedungnya berpenghuni, dan listrik padam.

## ✨ Fitur

- **3 lantai gedung kampus** yang bisa dijelajahi + area kampus outdoor (plaza, taman, parkir, gerbang)
- **Sistem quest & fase cerita** (4 fase: Pemanasan → Meteor & Banjir → Mati Lampu → Finale) dengan 4 ending
- **Side quest kampus** (opsional): bantu katering cadangan di food truck, foto di air mancur, dan bereskan gerbang dengan mengusir pengganggu
- **Dialog pilihan** bergaya RPG (PROFESIONAL / NGELES / NEKAT) yang mempengaruhi stat Sanity, Hype, dan Kondisi Panggung
- **Combat ringan**: musuh (calo, drone sponsor, bara meteor, bayangan) + serangan "Sonic Blast" toa (anti tembus tembok)
- **Kendaraan** (mobil golf panitia, vespa listrik, pickup logistik) dengan fisika stir & turbo
- **Event sinematik**: meteor jatuh, banjir lobby + evakuasi kardus, mati lampu + hunt hantu
- **Wayfinding**: marker target quest di minimap + garis putus-putus, marker 3D di atas NPC quest, petunjuk tangga lintas lantai, tombol 🎯 [F]
- **Persistensi localStorage**: koleksi ending terbuka, rekor terbaik, sensitivitas, mute, & Mode Tenang
- **Settings di main page**: nama ketua panitia, volume suara, render distance, & **remap tombol** (klik lalu tekan tombol baru)
- **Prologue H-1**: bangunan masih sepi — tutorial, kenalan 9 panitia kunci, jelajahi area; lalu **cutscene pagi Hari H** (alarm + telepon panitia) sebelum konten utama
- **Gaya pixel**: render resolusi 0.5× + `image-rendering: pixelated` + tekstur NearestFilter; desain asset & karakter mengikuti KayKit (Furniture Bits / Adventurers / Dungeon): obor dinding, barrel, peti, umbul-umbul
- **Bar stat pixel** ala referensi: ikon + bar ber-framework tanpa teks label
- **Aksesibilitas**: Mode Tenang (kurangi guncangan/kilat), fullscreen, kontrol sentuh (joystick + tombol aksi) untuk mobile
- **Modeler Studio 3D**: bikin karakter kampus sendiri (3 gaya model: Organic / Low-Poly / Blocky, preset NPC, ekspresi, emote Anime.js)
- **Minimap** per lantai, HUD stat, buff kafein, pos P3K, dispenser kopi
- **Audio 100% prosedural** via WebAudio API (musik per fase, SFX, hujan, gemuruh) — tanpa file audio
- **Asset 100% prosedural**: tekstur canvas, geometri batched — tanpa file model/texture eksternal

## 🎮 Kontrol

| Tombol | Fungsi |
|---|---|
| `W A S D` | Gerak / Stir kendaraan |
| `Shift` | Lari / Turbo |
| `E` | Interaksi / Naik-turun kendaraan |
| `Space` / `J` | Serang toa / Klakson |
| `F` | Hadapkan kamera ke target misi |
| `C` | Ganti Lock View ↔ Free Orbit |
| `V` | First-Person (FPS) |
| `Q` / `R` | Putar kamera manual |
| `P` / `Esc` | Jeda & pengaturan |
| `M` | Suara on/off |
| `1` `2` `3` | Pilih opsi dialog |

Di perangkat sentuh otomatis muncul **joystick virtual** (belah kiri layar),
**drag untuk memutar kamera** (belah kanan), dan tombol aksi 📣 E 🎥 ⏸.

## 🚀 Menjalankan

Butuh Node.js ≥ 20.

```bash
npm install     # install dependencies (three, animejs, vite)
npm run dev     # dev server → http://localhost:5173
npm run build   # build production ke dist/
npm run preview # preview hasil build
```

## 📁 Struktur

```
index.html            # shell UI (HUD, dialog, menu jeda, studio, ending, touch UI)
css/style.css         # seluruh styling HUD & layar
vite.config.js        # base './' agar bisa di-host di GitHub Pages
js/
  boot.js             # entry point: urutan import modul + start
  vendor.js           # expose THREE & anime ke window
  utils.js            # helper ($, clamp, lerp, anim fallback, dll.)
  save.js             # persistensi localStorage: ending, rekor, settings
  audio.js            # synth WebAudio: musik per fase + SFX prosedural
  textures.js         # tekstur canvas prosedural (tile, karpet, kayu, poster, wajah)
  world.js            # CORE dunia: renderer/light/batching/collision + orkestrasi slice peta
  maps/
    building.js       # slice: rangka gedung, atap, pintu kaca, tangga, pagar
    outdoor.js        # slice: kampus outdoor (jalan, plaza, taman, gerbang, pohon)
    floor1.js         # slice: Lantai 1 — lobby & registrasi
    floor2.js         # slice: Lantai 2 — auditorium, panggung, LED, penonton
    floor3.js         # slice: Lantai 3 — ruang kontrol, balkon, ruang kadiv
  characterModeler.js # rig karakter prosedural + Studio 3D interaktif
  effects.js          # partikel, meteor, banjir, hujan, confetti, layar LED
  story.js            # data quest, dialog, fase, ending (+ side quest kampus)
  npcs.js             # spawn NPC kunci + kerumunan
  vehicles.js         # 3 kendaraan + fisika mengemudi
  combat.js           # musuh, damage, recovery tumbang, LOS serangan
  ui.js               # HUD, dialog, minimap (cache + marker quest), toast, banner
  cameraInput.js      # input keyboard/mouse/touch + 3 mode kamera
  main.js             # game loop, state machine, orkestrasi semua modul
```

Setiap slice peta mendaftar ke `KP.WorldMaps.<nama>` sebagai `build(ctx)`;
`world.js` merakit `ctx` (helper geometri, collider, pabrik prop, material)
lalu memanggilnya berurutan sebelum `buildBatches()`. Hasil bernama
(`SY`, `F3`, `DOOR_POS`, dst.) dikembalikan lewat `ctx.out` dan diekspor
ke `KP.World`.

## 🧱 Arsitektur

Semua modul adalah IIFE yang mendaftar ke `window.KP` (diboot berurutan oleh
`boot.js`). `main.js` memiliki game loop `requestAnimationFrame` dan
mengorkestrasi update per-frame. Render memakai `MeshPhongMaterial` +
static geometry batching (semua mesh statis dengan material & lantai yang sama
digabung jadi satu `BufferGeometry`) untuk performa.