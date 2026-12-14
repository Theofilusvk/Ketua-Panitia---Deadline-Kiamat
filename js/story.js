(function () {
  'use strict';

  const KP = window.KP = window.KP || {};

  const START_STATS = { hp: 100, maxHp: 100, sanity: 90, hype: 40, stage: 100, stamina: 100 };
  const G = {
    camMode: 'lock',
    paused: false,
    studio: false,
    sensitivity: 1.0,
    showHints: false,
    coffeeBuff: 0,
    vehicle: null,
    invuln: 0
  };

  const PHASES = [
    null,
    { name: 'SESI 1 · PERSIAPAN & PEMBUKAAN', start: 480, cap: 625 },
    { name: 'SESI 2 · KRISIS LAPANGAN', start: 630, cap: 775 },
    { name: 'SESI 3 · LISTRIK PADAM', start: 780, cap: 925 },
    { name: 'SESI 4 · ACARA PUNCAK', start: 930, cap: 1015 }
  ];

  const fmtHint = (s, h, p) => {
    const out = [];
    if (s) out.push(`🧠${s > 0 ? '+' + s : s}`);
    if (h) out.push(`🔥${h > 0 ? '+' + h : h}`);
    if (p) out.push(`🎪${p > 0 ? '+' + p : p}`);
    return out.join(' ');
  };

  const C_ = (tag, text, s, h, p, reply, log, run) => ({
    tag, text, s, h, p, hint: fmtHint(s, h, p), reply, log, run
  });

  const STORY = {
    konsumsi: {
      who: 'konsumsi', expr: 'panic',
      text: 'KETUA!! Vendor katering bilang “OTW” dari jam lima subuh, barusan aku cek live-loc… masih di KASUR! 400 peserta udah antre di luar, dan ada satu dosen yang dari tadi melototin kardus kosong. Ini kalau telat, namaku masuk skripsi orang jadi studi kasus!',
      choices: [
        C_('pro', 'Telepon vendornya sekarang, ingatkan denda kontrak, sambil siapkan cadangan.', -5, 7, 0, 'KETUA!! Dia langsung lompat dari kasur! Katanya 20 menit sampai, tapi perincian 400 porsi tetap aku pantau per menit ya!', 'Konsumsi: vendor ditekan sesuai kontrak'),
        C_('nekat', 'Buka stok mi instan dan rebus pakai semua dispenser lobby. SEKARANG.', -10, 11, 0, 'KETUA!! Dispensernya bunyi kayak mesin fotokopi, tapi aromanya satu gedung kecium! Anak-anak di depan langsung heboh!', 'Konsumsi: 400 porsi mi dispenser darurat'),
        C_('ngeles', 'Bilang ke MC ini sesi “Sarapan Sehat Intermittent Fasting” dulu.', 3, 1, 0, 'KETUA!! Kok ya ada yang percaya terus bahas pola makan?! Aku catat di berita acara sebagai penyesuaian jadwal ya!', 'Konsumsi: puasa pagi berkedok sesi sehat')
      ]
    },
    acara: {
      who: 'acara', expr: 'panic',
      text: 'Ketua, gawat—rundown udah revisi versi dua puluh tujuh dan jam delapan kurang lima! Pembukaan harusnya pukul 08.00 tepat, tapi gong-nya ketinggalan di kosan Rio, dan Rio masih tidur! Kalau molor lima menit aja, dosen di depan pasti melirik jam!',
      choices: [
        C_('ngeles', 'Tulis di layar: “Soft Opening & Registrasi Ulang”. Yang resmi menyusul.', 3, 2, 0, 'Oke… versi dua puluh tujuh kuubah jadi “Soft Opening” pukul 08.05! Semoga yang duduk di depan nggak sadar ini cuma mengulur waktu!', 'Pembukaan: soft opening pengulur waktu'),
        C_('pro', 'Hapus slot gong, pakai hitung mundur layar LED. Jalan jam 08.00 tepat.', -5, 8, 0, 'Siap! Hitung mundur tiga-dua-satu di LED, langsung masuk MC di menit nol! Aku pegang HT sekarang, jangan sampai meleset satu detik!', 'Pembukaan: hitung mundur LED tepat waktu'),
        C_('nekat', 'Pinjam tutup panci di belakang sama toa masjid, pukul pas 08.00!', -9, 12, -4, 'BWOONG—KLONTANG! Tepat pukul 08.00 lewat tiga detik! Satu lampu sorot copot kena getarannya, tapi aula langsung melek semua!', 'Pembukaan: gong tutup panci')
      ]
    },
    mc: {
      who: 'mc', expr: 'panic',
      text: 'K-Ketua… cek… satu… dua… lututku gemetar parah. Tadi latihan mau bilang “Selamat pagi hadirin”, yang keluar malah “Selamat hadir pagian”. Mereka semua lihat ke panggung… cek… satu… dua… kenapa penonton harus punya mata sih?!',
      choices: [
        C_('pro', 'Tarik napas 4-7-8 dulu. Aku berdiri di baris depan biar kamu fokus ke aku.', -4, 7, 0, 'Cek… satu… dua… oke, suaraku balik. Hadirin sekalian, selamat datang di Campus Grand Fest! …aman kan, Ketua?', 'MC: ditenangkan dan didampingi dari baris depan'),
        C_('nekat', 'Aku dorong ke tengah panggung, nyalakan mic—IMPROVISASI SEKARANG!', -9, 11, 0, 'A—APA?! Cek… satu… *beatbox panik tiga menit* …YO! Hadirin tepuk tangan dong!! Loh, kok mereka malah suka?!', 'MC: didorong improvisasi beatbox'),
        C_('ngeles', 'Anggap aja semua yang di kursi itu tumpukan kardus konsumsi.', 3, 2, 0, 'Cek… satu… dua… “Selamat pagi, para kardus yang berbahagia!” …tunggu, kok pada hening?', 'MC: menyapa hadirin sebagai kardus')
      ]
    },
    perkap: {
      who: 'perkap', expr: 'shock',
      text: 'Laporan situasi, Ketua! Kabar baiknya: atap Lantai 3 sekarang punya sirkulasi udara baru. Kabar buruknya: METEOR! Ada benda langit jatuh menembus plafon, sudut ruangan terbakar, dan di SOP peminjaman alat Sarpras tidak ada prosedur K3 buat batu luar angkasa!',
      choices: [
        C_('pro', 'Ambil APAR di koridor, pasang pembatas, padamkan sesuai SOP K3.', -7, 6, 0, 'Siap, sesuai SOP! Api padam nol persen, area aman. Batunya kusegel pakai lakban sebagai aset temuan—nota ganti rugi plafon kusimpan dulu.', 'Meteor: dipadamkan sesuai SOP K3', () => { G.fireTarget = 0; }),
        C_('ngeles', 'Kecilkan apinya pakai kain basah, lalu pasang banner “Efek Khusus Sponsor”.', 2, 3, -14, 'Baik, Ketua! Jaminan keamanannya agak tipis, tapi banner sponsor sudah terpasang. Bau gosongnya kulaporkan sebagai aroma panggung 4D.', 'Meteor: diklaim sebagai efek sponsor', () => { G.fireTarget = 0.25; }),
        C_('nekat', 'Biarkan menyala kecil buat properti penutupan! Lempar jagung ke sana!', -12, 12, -22, 'Siap laksanakan! Meski melanggar K3 berat, jagung bakarnya matang merata. Plafonnya menghitam, tapi anak-anak ngira anggaran kita miliaran.', 'Meteor: disulap jadi api unggun jagung', () => { G.fireTarget = 0.6; })
      ]
    },
    operator: {
      who: 'operator', expr: 'smug',
      text: 'Anak-anak di Lantai 2 dengar dentuman tadi, udah mulai lirik-lirik pintu keluar. Aku bisa tutupi lewat mixer sama lampu sebelum ada yang lapor grup orang tua. …Mau kuputar apa, Ketua?',
      choices: [
        C_('nekat', 'DANGDUT KOPLO FULL VOLUME! BIAR SEKALIAN JOGET SEMUA!', -8, 12, -9, 'Satu speaker udah bau gosong tuh. Tapi lihat ke bawah—Pak Rektor sampai goyang jempol. Yang penting fader-ku masih utuh.', 'Musik: dangdut koplo volume maksimal'),
        C_('pro', 'Putar instrumen orkestra epik, sinkronkan lampu merah biar kelihatan bagian acara.', -4, 8, 0, 'Beres. Lighting merah masuk, orkestra naik. Penonton malah tepuk tangan karena dikira pembuka segmen baru.', 'Musik: orkestra epik sinkron lampu'),
        C_('ngeles', 'Putar lagu santai aja, nanti MC bilang itu tadi cuma balon dekor meletus.', 3, 2, 0, 'Lo-fi jalan. Aneh juga sih, ada bau asap tapi musiknya kayak kafe skripsi. Untung mereka nurut.', 'Musik: lo-fi dan alasan balon meletus')
      ]
    },
    logistik: {
      who: 'konsumsi', expr: 'shock',
      text: 'KETUA!! PIPA INDUK JEBOL! Ditambah hujan badai, lobby Lantai 1 jadi kolam renang! Kardus nasi kotak udah pada berlayar sendiri! Kalau sampai tenggelam semua, uang kas kita minus tujuh turunan!',
      choices: [
        C_('ngeles', 'Bentuk rantai manusia! Aku bantu pantau, cukup selamatkan 2 kardus inti.', 3, 1, 0, 'KETUA!! Rantai manusianya isinya tiga panitia sama satu galon kosong, tapi oke—ambil 2 kardus bertanda (!) ke titik aman Lantai 2!', 'Banjir: rantai manusia darurat', () => { G.need = 2; }),
        C_('pro', 'Aku angkut sendiri 3 kardus utama ke Lantai 2 sekarang. Catat jumlahnya!', -5, 8, 0, 'KETUA!! Aku nyalakan stopwatch! Ambil 3 kardus yang masih selamat (!) terus naik ke titik evakuasi Lantai 2!', 'Banjir: evakuasi 3 kardus utama', () => { G.need = 3; }),
        C_('nekat', 'Naiki satu kardus jadi rakit, sekalian live IG “Arung Jeram Kampus”!', -10, 12, -6, 'KETUA!! Live-nya langsung tembus 40 ribu penonton! Cepat selamatkan minimal 1 kardus keramat itu ke Lantai 2!', 'Banjir: konten live arung jeram', () => { G.need = 1; })
      ]
    },
    satpam: {
      who: 'satpam', expr: 'neutral',
      text: '*Hela napas panjang…* Kunci ruang kontrol ada di pos, Mas. Tapi gedung ini kalau listrik padam suka… ramai. Tadi ada yang permisi ke toilet di pojok sana, padahal toiletnya sudah dibongkar tahun 1998. Mas butuh kuncinya buat apa?',
      choices: [
        C_('pro', 'Ini surat izin acara dan form Sarpras-nya, Pak. Saya tanda tangan peminjaman.', -4, 6, 0, '*Hela napas panjang…* Suratnya lengkap, Mas. Ini kuncinya. Naik pelan-pelan saja di Lantai 3, jangan nengok kalau ada yang manggil dari belakang.', 'Kunci: prosedur surat izin resmi'),
        C_('ngeles', 'Saya bawakan kopi panitia, Pak. Nanti nama Pak Darto saya minta MC sebut.', 2, 2, 0, '*Hela napas panjang…* Dua puluh tahun jaga baru kali ini disebut di panggung, Mas. Pegang kuncinya baik-baik, jangan sampai jatuh di atas.', 'Kunci: negosiasi kopi dan ucapan terima kasih'),
        C_('nekat', 'Ayo adu pantun dua ronde di tengah banjir, Pak! Kalau menang saya bawa kuncinya.', -8, 10, 0, '*Hela napas panjang…* Mas ini berani juga di gelap-gelap begini. Ya sudah, tiga-dua untuk Mas. Ambil kuncinya, jaga diri di atas.', 'Kunci: menang adu pantun lawan Pak Darto')
      ]
    },
    dodi: {
      who: 'dodi', expr: 'horror',
      text: 'hhHhHh… SIAPA… yang nempel dekorasi… pakai DOUBLE TAPE… di dindingkuuu…? Dua puluh tahun… catnya kujagaaa… Ketuaaa… kau yang tanda tangan proposalnyaaa…',
      choices: [
        C_('nekat', 'Ajak si penunggu bikin video joget singkat biar tenang!', -14, 15, 0, '“…hHhh… ya sudah, rekam yang rapi…” — Eh, Ketua?! Leherku kok pegal banget, tadi aku ngapain ya?!', 'Kesurupan: diajak kolab joget sampai keluar', () => KP.Main.freeDodi()),
        C_('pro', 'Maafkan kami, kami berjanji cat ulang dindingnya setelah acara selesai.', -6, 6, 0, '“…pastikan pakai cat dasar dua lapis…” — Aduh, Ketua?! Kok aku berdiri di sini sambil pegang lakban?!', 'Kesurupan: minta maaf dan janji cat ulang', () => KP.Main.freeDodi()),
        C_('ngeles', 'Kalau mau keluar, kami kasih e-sertifikat panitia kehormatan + 2 poin SKP.', 3, 2, 0, '“…e-sertifikatnya… jangan typo namaku…” — Eh?! Aku barusan ketiduran berdiri atau gimana, Ketua?!', 'Kesurupan: negosiasi e-sertifikat dan SKP', () => KP.Main.freeDodi())
      ]
    },
    operator2: {
      who: 'operator', expr: 'panic',
      text: 'Akhirnya kebuka juga! Tadi pintunya ngunci sendiri dari dalam, nggak mau bahas ah… panel utamanya basah kena rembesan, genset tinggal napas terakhir. Penutupan harus nyala. …Mau kuputar atau kuapakan panelnya, Ketua?',
      choices: [
        C_('pro', 'Jalankan genset sesuai beban minimum, prioritaskan lampu dan suara panggung.', -5, 7, 10, 'Oke… beban non-prioritas kumatiin, genset naik pelan. Panggung nyala lagi. Untung fader-nya nggak korslet.', 'Listrik: pemulihan genset bertahap'),
        C_('nekat', 'Jumper langsung kabel basah ke jalur panggung! Pakai sandal jepit!', -14, 12, -16, 'BZZZT! Gila ya kamu—listriknya malah nyala dua kali lipat! Rambutmu berdiri tuh, tapi panggung terang benderang.', 'Listrik: jumper kabel basah darurat'),
        C_('ngeles', 'Biarkan redup, jadikan “Konser Intim Senter HP” biar hemat genset.', 3, 2, 0, 'Semua penonton nyalain flash HP. Hemat daya, dan di kamera kelihatan kayak acara akustik mahal.', 'Listrik: konsep konser senter HP')
      ]
    },
    rektor: {
      who: 'rektor', expr: 'angry',
      text: 'Hm. Ketua Panitia. Saya sudah kena serpihan plafon, kaus kaki saya terendam, dan gedungnya gelap. Barusan ada mahasiswa tanpa wajah menanyakan tanda tangan KRS. Beri saya satu alasan yang masuk akal untuk tidak pulang sekarang.',
      choices: [
        C_('pro', 'Saya jujur, Prof: atap jebol dan pipa bocor, tapi genset sedang kami pulihkan.', -5, 5, 0, 'Hm. Jarang ada ketua panitia yang mau mengaku tanpa memutar fakta. Baik, saya tunggu sampai penutupan.', 'Rektor: menerima laporan jujur', () => { G.vip += 90; }),
        C_('nekat', 'Saya bawakan dua nasi kotak hangat, tapi maaf sepatu Bapak saya amankan dulu.', -9, 9, 0, 'Hm… mengambil sepatu rektor itu pelanggaran etika berat. …Tapi ayam bakarnya memang masih hangat. Saya duduk dulu.', 'Rektor: ditahan pakai nasi kotak dan sepatu', () => { G.vip += 130; }),
        C_('ngeles', 'Ini konsep teater imersif tentang ketahanan mahasiswa, Prof. Bapak tamu utamanya.', 2, 3, 0, 'Hm. Kalau begitu kaus kaki basah ini bagian dari peran juga? Baiklah, lanjutkan pertunjukan kalian.', 'Rektor: yakin ini teater imersif', () => { G.vip += 75; })
      ]
    },
    speech1: {
      who: 'mc', expr: 'happy', speaker: { name: 'Podium Penutupan', role: 'Semua mata tertuju padamu' },
      text: 'Oke… oke… lampu sorot mengarah ke podium. Lantai masih lembap, plafon masih bau asap, dan di balkon atas ada sosok yang bertepuk tangan terlalu pelan. Mikrofon aktif. Kalimat pembukamu?',
      choices: [
        C_('pro', 'Sampaikan capaian acara dengan tenang dan apresiasi semua yang bertahan.', -4, 8, 0, 'Suaramu datar tapi mantap, persis seperti saat memimpin rapat evaluasi tengah malam. Seluruh aula menyimak.', 'Pidato: penyampaian tenang dan rapi'),
        C_('ngeles', '“Meteor, banjir, dan mati lampu tadi… adalah simbol perjuangan mahasiswa!”', 2, 3, 0, 'Aula hening dua detik. Lalu beberapa dosen mengangguk-angguk serius seolah memang membaca proposalnya.', 'Pidato: semua bencana diklaim sebagai simbol'),
        C_('nekat', '“Sekalian saya undang penunggu gedung ini ikut foto penutupan di panggung!”', -11, 13, 0, 'Kamera Fira menjepret. Di layar preview ada 14 kepala, padahal yang naik podium cuma 11 orang.', 'Pidato: ajak penunggu gedung foto bersama')
      ]
    },
    speech2: {
      who: 'rektor', expr: 'neutral', speaker: { name: 'Podium Penutupan', role: 'Kalimat terakhir' },
      text: 'Jam hampir 17.00. Prof. Bambang memperhatikan dari kursi depan, kamera dokumentasi masih merekam, dan kakimu nyaris tak terasa. Bagaimana kamu menutup Campus Grand Fest?',
      choices: [
        C_('ngeles', 'Resmikan ini sebagai “Festival Tanggap Bencana Pertama” lalu tutup cepat.', 2, 3, 0, 'Istilah itu langsung dicatat anak-anak UKM lain. Sebelum ada yang sempat tanya soal LPJ, palu penutupan sudah diketok.', 'Penutup: festival tanggap bencana'),
        C_('pro', 'Panggil seluruh panitia naik ke panggung dan berterima kasih satu per satu.', 6, 8, 0, 'Sinta, Dimas, Kevin, Bagas, Mbak Ayu, dan yang lain naik sambil mata berkaca-kaca. “Dengan ini… acara resmi DITUTUP.”', 'Penutup: berbagi panggung dengan panitia'),
        C_('nekat', 'Lompat STAGE DIVE ke arah penonton sambil teriak “ACARA DITUTUP!!!”', -14, 15, -18, 'Sebagian besar penonton sigap menangkapmu. Papan panggung di tepi retak, tapi sorak sorainya mengguncang gedung.', 'Penutup: stage dive penutupan')
      ]
    }
  };

  const QUESTS = {
    konsumsi: { phase: 1, title: 'Cek Konsumsi', desc: 'Temui Sinta (Kadiv Konsumsi) di area kardus Lantai 1.', npc: 'konsumsi' },
    acara: { phase: 1, title: 'Mulai Pembukaan', desc: 'Naik ke Lantai 3 dan temui Dimas di Sekretariat Panitia.', npc: 'acara' },
    mc: { phase: 1, title: 'Tenangkan MC', desc: 'Kevin gemetar di panggung Lantai 2. Samperi dia sebelum telat.', npc: 'mc' },
    perkap: { phase: 2, title: 'Meteor di Lantai 3!', desc: 'Atap jebol! Temui Bagas (Kadiv Perkap) di dekat titik api.', npc: 'perkap', urgent: true },
    operator: { phase: 2, title: 'Alihkan Perhatian', desc: 'Minta Mbak Ayu di Ruang Kontrol Lantai 3 memutar musik pengalih.', npc: 'operator', urgent: true },
    logistik: { phase: 2, title: 'Banjir Lobby Lantai 1', desc: 'Temui Sinta di dekat tangga lebar Lantai 1.', npc: 'konsumsi', urgent: true },
    evakuasi: { phase: 2, title: 'Selamatkan Nasi Kotak', desc: 'Angkut kardus hanyut dari Lantai 1 ke titik evakuasi Lantai 2.', urgent: true },
    pintu: { phase: 3, title: 'Listrik Padam Total', desc: 'Cek pintu Ruang Kontrol di Lantai 3.', pos: () => KP.World.DOOR_POS, label: 'Pintu kontrol', urgent: true },
    satpam: { phase: 3, title: 'Minta Kunci Cadangan', desc: 'Pintu terkunci dari dalam. Temui Pak Darto di Lantai 1.', npc: 'satpam', urgent: true },
    dodi: { phase: 3, title: 'Panitia Kesurupan', desc: 'Dodi menghalangi lorong sayap kiri Lantai 3. Tenangkan dia.', npc: 'dodi', urgent: true },
    buka: { phase: 3, title: 'Buka Ruang Kontrol', desc: 'Gunakan kunci Pak Darto di pintu Ruang Kontrol Lantai 3.', pos: () => KP.World.DOOR_POS, label: 'Pintu kontrol', urgent: true },
    operator2: { phase: 3, title: 'Nyalakan Genset', desc: 'Bicara dengan Mbak Ayu di dalam Ruang Kontrol.', npc: 'operator', urgent: true },
    pidato: { phase: 4, title: 'Pidato Penutupan', desc: 'Naik ke panggung Aula Utama Lantai 2 dan berdiri di podium.', pos: () => KP.World.PODIUM_POS, label: 'Podium' }
  };

  const QUEST_ORDER = ['konsumsi', 'acara', 'mc', 'perkap', 'operator', 'logistik', 'evakuasi', 'pintu', 'satpam', 'dodi', 'buka', 'operator2', 'pidato'];

  const ENDINGS = {
    A: { icon: '🏆', title: 'ENDING A — LEGENDA KAMPUS', color: '#ffd23f', text: 'Prof. Bambang berdiri dari kursinya, hampir tertawa, lalu bertepuk tangan paling keras. “Meteor, banjir, listrik padam… manajemen krisis terbaik yang pernah saya lihat di kampus ini.” Namamu diabadikan di plakat toilet Lantai 2, dan panitia angkatan berikutnya menatap fotomu sambil menghela napas.' },
    B: { icon: '🚑', title: 'ENDING B — TUMBAL PROYEK', color: '#ff6b6b', text: 'Acaranya selesai. Kamu tumbang begitu saja. Kata “DITUTUP” baru keluar, pandanganmu gelap dan kamu sadar di UGD dengan infus serta bau minyak kayu putih. Di grup panitia malam itu beredar foto “kamu” memimpin rapat evaluasi—tersenyum terlalu lebar di ruang gelap.' },
    C: { icon: '📺', title: 'ENDING C — VIRAL BERITA NASIONAL', color: '#38e8ff', text: '“FESTIVAL KAMPUS PALING KACAU TAHUN INI” masuk siaran berita malam. Prof. Bambang memanggilmu ke ruang rektorat, sempat terdiam lama melihat angka pendaftar mahasiswa baru melonjak drastis, lalu menutup map LPJ tanpa berkomentar lagi.' },
    D: { icon: '✈️', title: 'ENDING D — KABUR LEWAT PINTU DARURAT', color: '#b99bff', text: 'Kamu mendorong pintu darurat Lantai 1 dan berjalan cepat tanpa menoleh ke belakang. Tiga hari kemudian ponselmu sudah ganti nomor baru di kota yang jauh dari kata “rundown”. HT panitia yang lupa kamu matikan sesekali masih berbunyi lirih sebelum kamu buang ke laci.' }
  };

  const AMBIENT = {
    1: ['Kak, toilet Lantai 1 sebelah mana ya?', 'Wih, panggungnya niat juga ya tahun ini.', 'Grup HT isinya cuma orang nanya konsumsi.', 'Semangat, Ketua! Aku bantu doa dari belakang ya.', 'Doorprize utamanya beneran kompor listrik, Kak?', 'Lanyard panitia sama peserta warnanya mirip banget.'],
    2: ['ITU ATAP BENERAN JEBOL ATAU DEKORASI?!', 'Efek asapnya realistis banget, ini pakai mesin apa?', 'Sepatu putihku sudah resmi jadi akuarium.', 'Ketua, galon kosongnya ikut berenang ke depan!', 'Aku daftar panitia cuma cari 2 SKP, bukan survival!', 'Tolong bilang ke Sie Konsumsi risolnya masih aman!'],
    3: ['Tadi absen di meja Melati 40 orang, kok sekarang 41…', 'Kalian dengar suara gamelan pelan dari lorong nggak?', 'Jangan jauh-jauh dari yang pegang senter, plis.', 'Yang berdiri di ujung tangga tadi dingin banget hawanya…', '…Ketua… LPJ tahun sembilan delapan… belum selesai…', 'Pintunya kok rasanya makin jauh tiap aku jalan…'],
    4: ['Dikit lagi jam lima! Tahan, Ketua!', 'Ini acara paling kacau sekaligus paling berkesan.', 'Ayo ke podium, Prof. Bambang udah nunggu!', 'Fira udah foto ratusan kali dari tadi, santai banget.', 'Habis penutupan langsung rapat evaluasi sampai subuh, ya?']
  };

  KP.Story = { START_STATS, G, PHASES, STORY, QUESTS, QUEST_ORDER, ENDINGS, AMBIENT };
})();
