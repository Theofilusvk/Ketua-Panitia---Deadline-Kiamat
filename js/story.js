(function () {
  'use strict';

  const KP = window.KP = window.KP || {};

  const START_STATS = { hp: 100, maxHp: 100, sanity: 90, hype: 40, stage: 100, stamina: 100 };
  const G = {
    camMode: 'lock',
    paused: false,
    studio: false,
    sensitivity: 1.0,
    coffeeBuff: 0,
    vehicle: null,
    invuln: 0,
    playerName: 'Ketua',
    prologue: false
  };

  /* Daftar panitia yang perlu dikennali saat H-1 (prologue) */
  const MEET = [
    ['konsumsi', 'Sinta (Konsumsi)'],
    ['satpam', 'Pak Darto (Satpam)'],
    ['mc', 'Kevin (MC)'],
    ['acara', 'Dimas (Acara)'],
    ['perkap', 'Bagas (Perkap)'],
    ['operator', 'Mbak Ayu (Operator)'],
    ['dodi', 'Dodi (Dekorasi)'],
    ['dokum', 'Fira (Dokumentasi)'],
    ['regis', 'Melati (Registrasi)']
  ];

  const PHASES = [
    null,
    { name: 'FASE 1 · PEMANASAN MENTAL', start: 480, cap: 625 },
    { name: 'FASE 2 · METEOR & BANJIR BANDANG', start: 630, cap: 775 },
    { name: 'FASE 3 · MATI LAMPU & TEROR', start: 780, cap: 925 },
    { name: 'FASE 4 · THE SHOW MUST GO ON', start: 930, cap: 1015 }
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
      text: 'KETUA!! Vendor katering bilang “OTW” dari jam lima pagi. Barusan aku cek lokasinya… dia masih di KASUR! 400 peserta lapar, dan satu dosen sudah menatap kardus kosong dengan penuh kebencian.',
      choices: [
        C_('pro', 'Telepon vendornya, kirim ancaman kontrak, siapkan vendor cadangan.', -5, 7, 0, 'Vendor langsung loncat dari kasur. Nasi kotak datang 20 menit lagi. Suaramu tadi terdengar seperti debt collector.', 'Konsumsi: vendor ditekan secara profesional'),
        C_('ngeles', 'Umumkan ke peserta: ini sesi “Intermittent Fasting Bersama”.', 3, 1, 0, 'Sebagian peserta percaya dan mulai membahas autofagi. Sinta menatapmu dengan kagum sekaligus takut.', 'Konsumsi: puasa massal berkedok wellness'),
        C_('nekat', 'Masak 400 porsi mi instan pakai dispenser lobby. SEKARANG.', -10, 11, 0, 'Dispenser itu bekerja melampaui takdirnya. Peserta bersorak. Wangi bumbu ayam bawang memenuhi tiga lantai.', 'Konsumsi: 400 porsi mi dispenser')
      ]
    },
    acara: {
      who: 'acara', expr: 'panic',
      text: 'Rundown sudah versi 27 dan semuanya bohong! Pembukaan harusnya jam 08.00, tapi gong-nya ketinggalan di kosan Rio, dan Rio ketinggalan di mimpi. Aku harus bagaimana?!',
      choices: [
        C_('pro', 'Pakai hitung mundur di layar LED. Mulai sekarang, tanpa gong.', -5, 8, 0, 'Dimas menarik napas, lalu berteriak ke HT: “Cue satu, GO!” Pembukaan dimulai dengan rapi. Mencurigakan sekali rapinya.', 'Pembukaan: countdown LED'),
        C_('ngeles', 'Bilang ini “soft opening”. Yang hard menyusul. Entah kapan.', 3, 2, 0, 'Dimas mencatat “soft opening” dengan huruf kapital. Tak ada yang paham, jadi tak ada yang protes.', 'Pembukaan: soft opening selamanya'),
        C_('nekat', 'Ganti gong dengan tutup panci dan toa masjid pinjaman.', -9, 12, -4, 'BWOOOONG-KLONTANG! Penonton berdiri. Satu lampu panggung copot karena resonansi, tapi vibes-nya juara.', 'Pembukaan: gong tutup panci')
      ]
    },
    mc: {
      who: 'mc', expr: 'panic',
      text: 'K-Ketua… lututku sudah resign. Tadi mau bilang “Selamat pagi hadirin”, yang keluar “Selamat hadir pagian”. Mereka semua MELIHAT ke arahku. Kenapa penonton punya mata?!',
      choices: [
        C_('pro', 'Latihan napas 4-7-8, lalu aku dampingi di baris pertama.', -4, 7, 0, 'Kevin bernapas. Suaranya kembali. Ia membuka acara dengan karisma setara presenter ajang pencarian bakat.', 'MC: ditenangkan dengan sabar'),
        C_('ngeles', 'Anggap saja penontonnya tumpukan kardus konsumsi.', 3, 2, 0, '“Selamat pagi, para kardus yang berbahagia!” Kevin sudah tenang. Penonton belum.', 'MC: menyapa kardus berbahagia'),
        C_('nekat', 'Dorong dia ke tengah panggung sambil teriak “IMPROV!”', -9, 11, 0, 'Kevin panik, lalu beatbox 3 menit tanpa napas. Penonton menggila. Karier baru telah lahir.', 'MC: dipaksa beatbox')
      ]
    },
    perkap: {
      who: 'perkap', expr: 'shock',
      text: 'Ketua, ada kabar baik dan buruk. Baiknya: atap kita sekarang punya ventilasi. Buruknya: METEOR! Beneran meteor! Pojok ruangan kebakar, dan di form peminjaman alat tidak ada kolom “benda langit”!',
      choices: [
        C_('pro', 'Ambil APAR, ikuti SOP, evakuasi sudut itu. Padamkan sampai tuntas.', -7, 6, 0, 'PSSSHHH! Api padam total. Bagas menempelkan label “BARANG BUKTI – JANGAN DIDUDUKI” di meteornya.', 'Meteor: dipadamkan sesuai SOP', () => { G.fireTarget = 0; }),
        C_('ngeles', 'Pasang banner “SPECIAL EFFECT by Sponsor” di dekat apinya.', 2, 3, -14, 'Sponsor mendadak bangga. Api dikecilkan seadanya pakai taplak. Bau gosongnya dijual sebagai “pengalaman 4D”.', 'Meteor: diklaim sebagai efek sponsor', () => { G.fireTarget = 0.25; }),
        C_('nekat', 'Biarkan menyala! Jadikan api unggun penutupan, lempar jagung.', -12, 12, -22, 'Jagung bakarnya enak sekali. Plafonnya tidak setuju. Penonton mengira anggaran acara tembus miliaran.', 'Meteor: jadi api unggun jagung bakar', () => { G.fireTarget = 0.6; })
      ]
    },
    operator: {
      who: 'operator', expr: 'smug',
      text: 'Penonton di Lantai 2 dengar dentuman tadi dan mulai gelisah. Aku bisa tutupi pakai audio-lighting biar dikira bagian show. Mau kuputar apa? Cepat, sebelum ada yang telepon ibunya.',
      choices: [
        C_('pro', 'Orkestra epik + lampu merah sinkron. Mainkan seperti film bioskop.', -4, 8, 0, 'DUN DUN DUNNN! Penonton berdiri dan tepuk tangan. “Gila, produksinya niat banget!”', 'Musik: orkestra epik'),
        C_('ngeles', 'Putar lagu santai, MC bilang itu cuma ledakan balon.', 3, 2, 0, 'Lo-fi mengalun di tengah bau gosong. Anehnya menenangkan. Anehnya juga tidak ada balon.', 'Musik: lo-fi dan teori balon'),
        C_('nekat', 'DANGDUT KOPLO. VOLUME 200%. BIAR METEORNYA JOGET.', -8, 12, -9, 'Satu speaker meledak dengan terhormat. Rektor tertangkap kamera menggoyangkan jempol.', 'Musik: koplo volume 200%')
      ]
    },
    logistik: {
      who: 'konsumsi', expr: 'shock',
      text: 'PIPA UTAMA JEBOL! Ditambah hujan badai, lobby jadi kolam renang! Kardus konsumsi berlayar sendiri-sendiri. Kalau nasi kotak tenggelam, besok nama kita masuk skripsi orang sebagai studi kasus!',
      choices: [
        C_('pro', 'Aku angkut sendiri 3 kardus utama ke Lantai 2. Catat inventarisnya!', -5, 8, 0, 'Sinta menyalakan stopwatch. Ambil kardus yang bertanda (!) lalu bawa ke titik evakuasi di Lantai 2.', 'Banjir: evakuasi heroik', () => { G.need = 3; }),
        C_('ngeles', 'Bentuk “rantai manusia”. Aku mandornya, cukup bawa 2 kardus.', 3, 1, 0, 'Rantai manusianya berisi tiga orang dan satu galon. Tetap saja, bebanmu berkurang. Ambil 2 kardus ke Lantai 2.', 'Banjir: jadi mandor rantai manusia', () => { G.need = 2; }),
        C_('nekat', 'Satu kardus jadi rakit, konten live “Arung Jeram Kampus”!', -10, 12, -6, 'Live-mu ditonton 40 ribu orang. Selamatkan minimal 1 kardus legendaris itu ke Lantai 2.', 'Banjir: arung jeram live', () => { G.need = 1; })
      ]
    },
    satpam: {
      who: 'satpam', expr: 'neutral',
      text: 'Kunci ruang kontrol? Ada, Mas. Tapi gedung ini kalau mati lampu suka… ramai. Tadi ada yang pinjam toilet, padahal toiletnya sudah dibongkar tahun 1998. Mau kuncinya buat apa?',
      choices: [
        C_('pro', 'Tunjukkan surat izin acara dan tanda tangani form peminjaman.', -4, 6, 0, 'Pak Darto membaca surat dengan senter selama sangat lama. “Lengkap. Ini kuncinya. Jangan nengok ke belakang.”', 'Kunci: lewat prosedur resmi'),
        C_('ngeles', 'Tawarkan kopi sponsor dan janji namanya masuk ucapan terima kasih.', 2, 2, 0, '“Dari dulu saya cuma pengen disebut MC.” Matanya berkaca-kaca. Kunci pun berpindah tangan.', 'Kunci: barter kopi'),
        C_('nekat', 'Tantang adu pantun di tengah banjir dan gelap.', -8, 10, 0, '“Ikan hiu makan tomat…” Pertarungan sengit. Penonton turun menonton. Kunci kamu menangkan dengan skor 3-2.', 'Kunci: menang adu pantun')
      ]
    },
    dodi: {
      who: 'dodi', expr: 'horror',
      text: 'hhHhHh… SIAPA… yang menempel dekorasi… pakai DOUBLE TAPE… di dindingkuuu…? Dua puluh tahun catnya kujaga… Ketuaaa… kau yang tanda tangan proposalnya…',
      choices: [
        C_('pro', 'Minta maaf dengan sopan, baca doa, janji cat ulang temboknya.', -6, 6, 0, 'Dodi bersin panjang. “Lho, kok aku di sini?” Penunggunya pergi setelah menerima RAB pengecatan.', 'Kesurupan: diselesaikan baik-baik', () => KP.Main.freeDodi()),
        C_('ngeles', 'Tawarkan e-sertifikat panitia + 2 SKP kalau mau keluar.', 3, 2, 0, '“…ada tanda tangan basahnya?” Setelah negosiasi alot, ia keluar dengan syarat namanya dieja benar.', 'Kesurupan: disogok e-sertifikat', () => KP.Main.freeDodi()),
        C_('nekat', 'Ajak si penunggu bikin konten joget bareng.', -14, 15, 0, 'Videonya FYP dalam 4 menit. Penunggunya puas dan pamit. Kamu yakin tadi ada bayangan ketiga yang ikut joget.', 'Kesurupan: kolab joget dengan penunggu', () => KP.Main.freeDodi())
      ]
    },
    operator2: {
      who: 'operator', expr: 'panic',
      text: 'Akhirnya dibuka!! Aku dikunci dari dalam oleh… tidak mau bahas. Panel utama basah, genset tinggal napas terakhir. Penutupan harus ada lampu. Rencananya?',
      choices: [
        C_('pro', 'Jalankan genset sesuai prosedur, prioritaskan panggung.', -5, 7, 10, 'Genset menyala dengan batuk heroik. Panggung kembali terang. Mbak Ayu hampir menangis.', 'Listrik: genset prosedural'),
        C_('ngeles', 'Jadikan “Konser Intim Cahaya HP”. Nyalakan seperlunya.', 3, 2, 0, 'Ratusan senter HP melambai. Hemat listrik dan terlihat disengaja.', 'Listrik: konser cahaya HP'),
        C_('nekat', 'Sambung langsung kabel basah ke stop kontak. Pakai sandal jepit.', -14, 12, -16, 'BZZZT! Rambutmu berdiri, panggung menyala dua kali lebih terang. Fisika memilih memaafkanmu hari ini.', 'Listrik: jumper kabel basah')
      ]
    },
    rektor: {
      who: 'rektor', expr: 'angry',
      text: 'Ketua Panitia. Saya sudah kena serpihan meteor, kaus kaki saya basah, dan sekarang gelap. Barusan ada “mahasiswa” tanpa wajah minta tanda tangan KRS. Beri saya satu alasan untuk tidak pulang.',
      choices: [
        C_('pro', 'Jujur: jelaskan kendala dan rencana pemulihan.', -5, 5, 0, '“Hm. Jarang ada panitia jujur.” Prof. Bambang duduk kembali.', 'Rektor: diberi laporan jujur', () => { G.vip += 90; }),
        C_('ngeles', '“Ini teater imersif, Prof. Bapak pemeran utamanya.”', 2, 3, 0, 'Ia merapikan kerah. “Pantas akting saya natural.” Kesabarannya terisi ulang.', 'Rektor: diangkat jadi pemeran utama', () => { G.vip += 75; }),
        C_('nekat', 'Sodorkan dua nasi kotak dan sembunyikan sepatunya.', -9, 9, 0, 'Beliau tidak bisa pulang tanpa sepatu, dan ayam bakarnya ternyata enak. Strategi brilian sekaligus melanggar etika.', 'Rektor: sepatunya disandera', () => { G.vip += 130; })
      ]
    },
    truck: {
      who: 'konsumsi',
      speaker: { name: 'Juru Masak Katering Cadangan', role: 'Food Truck Taman Kampus' },
      text: 'Masbro — ini katering CADANGAN. Nasinya aman di dalam, bumbunya kacau, dan 400 porsi nunggu tapi kompor cuma satu plus angin taman kencang sekali. Tolong dong, Ketua! Waktu luangmu yang paling berharga.',
      choices: [
        C_('pro', 'Susun line servis: bumbu kupegang, nasi kotak adaptasi SOP.', -3, 8, 0, 'Dua puluh menit kemudian 400 porsi tersegel rapi. Juru masak memanggilmu "bos" untuk pertama kalinya.', 'Side quest kampus: line servis katering cadangan'),
        C_('ngeles', 'Titip 50 porsi ke penjaga taman, sisanya jadi "menu misteri".', 3, 4, 0, 'Menu misteri laris manis. Tidak ada yang bertanya isinya — semua bertanya kapan lagi ada.', 'Side quest kampus: menu misterius taman'),
        C_('nekat', 'Bakar semua bumbu sekaligus — FIRE SHOW TERAK!', -6, 11, 0, 'Api unggun bumbu! Asapnya terlihat dari gerbang. Petugas keamanan kampus cuma menonton terkagum-kagum.', 'Side quest kampus: fire show bumbu')
      ]
    },
    gate: {
      who: 'satpam',
      speaker: { name: 'Buku Tamu Gerbang', role: 'Laporan Keamanan Area Fest' },
      text: 'Di bawah gerbang ada buku tamu yang setengah terisi. Catatan terakhir bertinta: "Gerbang ricik kalau preman sekitar kampus belum diusir — dua saja, lalu tanda tangan di sini." — Pak Darto.',
      choices: [
        C_('pro', 'Tanda tangan resmi dengan stempel panitia.', -2, 8, 4, 'Stempel "PANITIA — SAH" membubuhkan harga diri gerbang. Pengganggu resmi dianggap dibubarkan.', 'Side quest kampus: gerbang tertangani prosedural'),
        C_('ngeles', 'Tulis: "AMAN — oleh angin."', 3, 4, 0, 'Angin setuju. Pak Darto yang membaca diam-diam mengangguk penuh hormat.', 'Side quest kampus: gerbang aman versi angin'),
        C_('nekat', 'Tanda tangan sambil berteriak "GERBANG INI MILIK KITA!"', -5, 11, 3, 'Merpati gerbang terbang semua. Mahasiswa foto-foto. Gerbang jadi ikon festival tahunan.', 'Side quest kampus: gerbang jadi ikon')
      ]
    },
    speech1: {
      who: 'mc', expr: 'happy', speaker: { name: 'Podium Penutupan', role: 'Semua mata tertuju padamu' },
      text: 'Lampu sorot mengarah kepadamu. Panggung miring, lantai masih basah, plafon berasap, dan dari balkon ada sosok yang bertepuk tangan terlalu pelan. Mikrofon menyala. Kalimat pembukamu?',
      choices: [
        C_('pro', 'Paparkan capaian acara dengan tenang dan terstruktur.', -4, 8, 0, 'Pidatomu setenang laporan pertanggungjawaban yang sudah di-ACC. Hadirin menyimak.', 'Pidato: laporan terstruktur'),
        C_('ngeles', '“Meteor, banjir, dan gelap tadi… SEMUANYA sesuai konsep.”', 2, 3, 0, 'Hening dua detik. Lalu: “OOOHHH!” Mereka mengangguk-angguk sok paham.', 'Pidato: semuanya sesuai konsep'),
        C_('nekat', 'Undang “penunggu gedung” naik panggung untuk foto bersama.', -11, 13, 0, 'Fotonya menampilkan 14 orang. Yang naik panggung cuma 11. Internet akan menyukainya.', 'Pidato: foto bareng penunggu')
      ]
    },
    speech2: {
      who: 'rektor', expr: 'neutral', speaker: { name: 'Podium Penutupan', role: 'Kalimat terakhir' },
      text: 'Jam hampir 17.00. Prof. Bambang menunggu, kamera siaran langsung menyala, dan kakimu mulai terasa seperti agar-agar. Bagaimana kamu menutup Campus Grand Fest?',
      choices: [
        C_('pro', 'Panggil seluruh panitia ke panggung dan ucapkan terima kasih.', 6, 8, 0, 'Panitia berpelukan sambil menangis. Beban di pundakmu turun separuh. “Dengan ini… acara DITUTUP.”', 'Penutup: berbagi panggung dengan panitia'),
        C_('ngeles', 'Klaim ini pelopor “Sustainable Disaster Event”, tutup cepat.', 2, 3, 0, 'Istilah itu langsung masuk proposal tiga kampus lain. Kamu menutup acara sebelum ada yang bertanya.', 'Penutup: sustainable disaster event'),
        C_('nekat', 'STAGE DIVE ke arah penonton sambil teriak “DITUTUP!!!”', -14, 15, -18, 'Penonton menangkapmu. Sebagian besar. Panggungnya retak dengan sangat dramatis.', 'Penutup: stage dive')
      ]
    }
  };

  const QUESTS = {
    konsumsi: { phase: 1, title: 'Cek Konsumsi', desc: 'Temui Kadiv Konsumsi di area kardus, Lantai 1.', npc: 'konsumsi' },
    acara: { phase: 1, title: 'Mulai Pembukaan!', desc: 'Lari ke Lantai 3 dan suruh Kadiv Acara memulai pembukaan.', npc: 'acara' },
    mc: { phase: 1, title: 'Tenangkan MC', desc: 'MC demam panggung! Turun ke panggung Lantai 2.', npc: 'mc' },
    perkap: { phase: 2, title: 'METEOR! 🔥', desc: 'Atap Lantai 3 jebol. Temui Kadiv Perkap di dekat api.', npc: 'perkap', urgent: true },
    operator: { phase: 2, title: 'Samarkan Sebagai Efek', desc: 'Minta Operator di ruang kontrol memutar musik.', npc: 'operator', urgent: true },
    logistik: { phase: 2, title: 'BANJIR BANDANG! 🌊', desc: 'Temui Sinta di dekat tangga lebar Lantai 1.', npc: 'konsumsi', urgent: true },
    evakuasi: { phase: 2, title: 'Evakuasi Logistik', desc: 'Ambil kardus hanyut di Lantai 1, bawa ke titik evakuasi Lantai 2.', urgent: true },
    pintu: { phase: 3, title: 'Mati Total', desc: 'Cek ruang kontrol di Lantai 3. Nyalakan nyali (dan senter).', pos: () => KP.World.DOOR_POS, label: 'Pintu kontrol', urgent: true },
    satpam: { phase: 3, title: 'Cari Kunci Cadangan', desc: 'Pintu terkunci. Pak Darto di Lantai 1 menyimpan kuncinya.', npc: 'satpam', urgent: true },
    dodi: { phase: 3, title: 'Panitia Kesurupan', desc: 'Dodi menghadang di sayap kiri Lantai 3. Tenangkan dia.', npc: 'dodi', urgent: true },
    buka: { phase: 3, title: 'Buka Ruang Kontrol', desc: 'Pakai kunci pada pintu ruang kontrol Lantai 3.', pos: () => KP.World.DOOR_POS, label: 'Pintu kontrol', urgent: true },
    operator2: { phase: 3, title: 'Pulihkan Listrik', desc: 'Bicara dengan Operator di dalam ruang kontrol.', npc: 'operator', urgent: true },
    pidato: { phase: 4, title: 'Pidato Penutupan', desc: 'Naik ke panggung Lantai 2 dan berdiri di podium.', pos: () => KP.World.PODIUM_POS, label: 'Podium' }
  };

  const QUEST_ORDER = ['konsumsi', 'acara', 'mc', 'perkap', 'operator', 'logistik', 'evakuasi', 'pintu', 'satpam', 'dodi', 'buka', 'operator2', 'pidato'];

  const ENDINGS = {
    A: { icon: '🏆', title: 'ENDING A — LEGENDA KAMPUS', color: '#ffd23f', text: 'Rektor berdiri dan bertepuk tangan paling keras. “Meteornya, banjirnya, hantunya… stage effect paling jenius dalam 30 tahun karier saya!” Namamu diabadikan sebagai nama toilet Lantai 2. Panitia tahun depan menatap fotomu dan gemetar: standarnya terlalu tinggi.' },
    B: { icon: '🚑', title: 'ENDING B — TUMBAL PROYEK', color: '#ff6b6b', text: 'Acaranya beres. Kamu tidak. Begitu kata “DITUTUP” keluar, pandanganmu gelap dan kamu bangun di UGD dengan infus rasa kopi sachet. Di grup panitia ada foto “kamu” sedang memimpin evaluasi malam ini, tersenyum terlalu lebar, dengan mata yang menyala merah.' },
    C: { icon: '📺', title: 'ENDING C — VIRAL BERITA NASIONAL', color: '#38e8ff', text: '“FESTIVAL KAMPUS PALING KACAU ABAD INI” tayang di semua stasiun TV. Tagarmu trending tiga hari. Rektor memanggilmu ke ruangannya, membuka mulut untuk marah, melihat angka pendaftar mahasiswa baru naik 400%, lalu menutupnya lagi. Ia masih bingung sampai sekarang.' },
    D: { icon: '✈️', title: 'ENDING D — KABUR KE LUAR NEGERI', color: '#b99bff', text: 'Kamu menendang pintu darurat dan tidak menoleh lagi. Tiga hari kemudian kamu sudah memerah susu domba di negeri yang tidak mengenal kata “proposal”. HT-mu sesekali masih berbunyi: “Ketua… posisi di mana?” Kamu melemparnya ke danau.' }
  };

  const AMBIENT = {
    1: ['Kak, toilet di mana ya?', 'Wih, panggungnya niat banget!', 'HT-ku isinya cuma orang makan.', 'Ketua! Semangat! (jangan tanya aku bantu apa)', 'Doorprize-nya motor, kan? KAN?', 'Lanyard-ku ketuker sama dosen.'],
    2: ['ITU BINTANG JATUH ATAU TUGAS AKHIR?!', 'Efeknya realistis banget, anjay!', 'Sepatuku jadi akuarium.', 'Ketua, galonnya berenang!', 'Asuransi acara kita… ada, kan?', 'Aku cuma daftar buat SKP, bukan buat bertahan hidup!'],
    3: ['Tadi absen 40 orang, kok sekarang 41…', 'Dengar gamelan nggak? Kita kan nggak nyewa.', 'Jangan matiin senternya, plis.', 'Yang di sebelahku dingin banget…', '…Ketua… belum… dievaluasi…', 'Aku mau pulang tapi pintunya makin jauh.'],
    4: ['Sedikit lagi! Kita bisa!', 'Ini acara terbaik/terburuk seumur hidupku.', 'Cepat ke podium, Ketua!', 'Aku sudah live ke 10 ribu orang!', 'Habis ini evaluasi sampai subuh, ya?']
  };

  KP.Story = { START_STATS, G, PHASES, STORY, QUESTS, QUEST_ORDER, ENDINGS, AMBIENT, MEET };
})();
