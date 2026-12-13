export type TutorialLocale = 'id' | 'en';

type ScreenshotPair = {
  name: 'start' | 'build' | 'care' | 'guests' | 'camera' | 'save';
  desktop: string;
  mobile: string;
};

type TutorialSection = {
  id: string;
  title: string;
  summary: string;
  steps: readonly [label: string, instruction: string][];
  note?: string;
  searchTerms?: string;
  screenshots?: ScreenshotPair;
};

type TutorialCopy = {
  title: string;
  description: string;
  intro: string;
  play: string;
  contents: string;
  desktop: string;
  mobile: string;
  enlarge: string;
  imageNote: string;
  progression: readonly [habitat: string, unlock: string][];
  sections: readonly TutorialSection[];
  ready: string;
};

export const tutorialCopy: Record<TutorialLocale, TutorialCopy> = {
  id: {
    title: 'Cara bermain MyZooTwin',
    description: 'Ikuti tutorial MyZooTwin untuk membangun aviari, merawat makaw, membuka warung dan menjalankan Safari Train. Kenali empat mode dan Safari Malam.',
    intro: 'Mulai Karier bersama dua makaw. Ikuti panduan dari membangun aviari sampai membuka Safari Malam di level 30. Lihat bagian mode untuk langsung mencoba kebun lain.',
    play: 'Buka permainan',
    contents: 'Isi tutorial',
    desktop: 'Desktop',
    mobile: 'HP',
    enlarge: 'Perbesar gambar',
    imageNote: 'Ketuk gambar untuk melihat ukuran penuh. Panel navigasi ada di kanan peta pada layar lebar dan di bawah peta pada HP.',
    progression: [
      ['Macaw Aviary', 'Tersedia saat permainan dimulai. Selesaikan Q01 sampai Q04 untuk membuka habitat berikutnya.'],
      ['Elephant Grove', 'Klaim hadiah Q04 dari misi Makaw, lalu klaim hibah Kawasan Gajah di Bangun.'],
      ['Lion Savanna', 'Klaim hadiah EH04 di Kawasan Gajah, lalu klaim hibah Savana Singa.'],
      ['Giraffe Plains', 'Klaim hadiah LQ04 di Savana Singa, lalu klaim hibah Padang Jerapah.'],
      ['Zebra Grasslands', 'Klaim hadiah GQ04 di Padang Jerapah, lalu klaim hibah Zebra.'],
    ],
    sections: [
      {
        id: 'mulai',
        searchTerms: 'awal pemula mulai main',
        title: 'Mulai permainan',
        summary: 'MyZooTwin berjalan di browser yang mendukung WebGL. Kamu bisa langsung bermain tanpa unduhan atau akun.',
        steps: [
          ['Pilih Mulai misi.', 'Tombolnya ada di kiri atas peta. Jika sudah punya simpanan di browser ini, tombol menampilkan Lanjut bermain.'],
          ['Kenali menu.', 'Buka menu menampilkan tab Misi, Rawat, Tamu, dan Bangun. Panel navigasi menampilkan saldo, jumlah satwa, tamu, dan pilihan kandang.'],
          ['Atur bahasa bila perlu.', 'Buka Opsi di kanan atas dan pilih bahasa. Untuk membaca tutorial sambil bermain, kamu bisa membuka game di tab lain.'],
        ],
        screenshots: {
          name: 'start',
          desktop: 'Peta zoo yang baru dibuka di desktop dengan tombol Mulai misi di kiri atas dan menu di bawah.',
          mobile: 'Tampilan awal zoo di HP dengan tombol Mulai misi serta bilah kamera di dalam peta.',
        },
      },
      {
        id: 'misi-pertama',
        searchTerms: 'bangun kandang aviary quest pertama',
        title: 'Bangun aviari dan selesaikan Q01',
        summary: 'Misi pertama menuntunmu membangun kandang makaw, menyambungkan gerbang, lalu mengambil hadiah.',
        steps: [
          ['Tinjau lokasi.', 'Tekan Tinjau di tepi peta. Hijau menandai aviari dan emas menandai jalan baru. Harga sudah mencakup keduanya. Periksa sisa koinmu.'],
          ['Bangun atau pindah.', 'Gunakan Ubah untuk mencari lokasi lain atau Batal untuk keluar tanpa biaya. Pilih Bangun untuk memasang aviari dan jalan sekaligus. Gunakan Pilih sendiri untuk menata satu per satu.'],
          ['Klaim Q01.', 'Ambil 20 ZC setelah jalan tersambung. Tekan Sambut 2 makaw, lalu amati kedatangan mereka atau pilih Tanpa zoom.'],
        ],
        note: 'Contoh gambar memperlihatkan penempatan manual. Di HP, mulai usapan di luar peta untuk menggulir halaman.',
        screenshots: {
          name: 'build',
          desktop: 'Pratinjau aviari valid pada peta desktop dengan tombol Konfirmasi dan Batal di kartu Misi.',
          mobile: 'Kartu Misi di bawah peta HP yang menampilkan Penempatan valid dan tombol Konfirmasi 300 ZC.',
        },
      },
      {
        id: 'rawat',
        searchTerms: 'makanan makan minum feeding isi ulang feeder',
        title: 'Sambut dan rawat satwa',
        summary: 'Pilih Makaw di panel navigasi, lalu buka Rawat. Setiap habitat punya kebutuhan dan fasilitasnya sendiri.',
        steps: [
          ['Sambut dua makaw.', 'Jika aviari masih kosong, gunakan Sambut dua makaw di Rawat. Hewan akan muncul di habitat yang sudah dibangun.'],
          ['Siapkan pakan dan air.', 'Tekan Paket untuk membeli wadah dan stok yang masih kurang, atau Pilih satuan. Beli tenggeran secara terpisah. Isi ulang dari kartu perawatan saat stok menipis.'],
          ['Beri waktu satwa menggunakan fasilitas.', 'Tekan Lanjut bermain jika game dijeda. Satwa perlu berjalan atau terbang ke fasilitas, lalu makan, minum, atau beristirahat sebelum kondisinya membaik. Kecepatan 1× cocok untuk belajar. Pilihan 10× di Opsi mempercepat perawatan sekaligus membuat stok lebih cepat menipis.'],
          ['Baca kebutuhan dan cek Misi.', 'Lapar dan haus yang lebih rendah berarti kebutuhan lebih terpenuhi. Energi dan kesejahteraan yang lebih tinggi lebih baik. Untuk Q02, kedua makaw harus sudah makan dan minum, lalu mempertahankan kesejahteraan minimal 60 selama lima detik simulasi.'],
        ],
        screenshots: {
          name: 'care',
          desktop: 'Dua makaw di aviari dan kartu Tempat pakan buah pada tab Rawat di desktop.',
          mobile: 'Tab Rawat di HP yang memperlihatkan stok dan tombol pengisian tempat pakan buah.',
        },
      },
      {
        id: 'pengunjung',
        searchTerms: 'pendapatan uang ekonomi tiket tamu',
        title: 'Buka gerbang dan kelola Zoo Coins',
        summary: 'Pengunjung memerlukan jalur yang tersambung dari gerbang ke area pandang di luar pagar.',
        steps: [
          ['Periksa jalur di Bangun.', 'Sambungkan petak dari pintu masuk ke sisi luar habitat. Periksa status jangkauan pada misi jika jalurnya belum dikenali.'],
          ['Buka gerbang dari tab Tamu.', 'Pilih Zoo untuk melihat seluruh area. Buka menu, masuk ke Tamu, lalu tekan Buka gerbang. Pilih tarif tiket virtual yang tersedia dan biarkan simulasi berjalan.'],
          ['Amati kedatangan.', 'Gunakan Lihat gerbang untuk memeriksa pintu masuk. Beri waktu tamu berjalan, berhenti di jalur pandang, dan tercatat di tujuan misi.'],
          ['Periksa saldo sebelum membeli.', 'Zoo Coins (ZC) dipakai untuk habitat, jalur, fasilitas, dan sebagian isi ulang. Biaya muncul sebelum konfirmasi. Hadiah misi dan hibah tersedia satu kali sesuai syaratnya.'],
        ],
        screenshots: {
          name: 'guests',
          desktop: 'Tab Tamu di desktop dengan status gerbang dan kontrol pengunjung di samping peta penuh.',
          mobile: 'Kartu Pengunjung suaka di HP dengan status gerbang, tiket, dan tombol kendali.',
        },
      },
      {
        id: 'warung',
        searchTerms: 'makanan kios toko gerai staf penjaga restok bisnis laba upah',
        title: 'Buka warung pertamamu',
        summary: 'Mulai dari Warung Buah Tropis setelah mencapai level 3 dan mengklaim Q03.',
        steps: [
          ['Siapkan lahan.', 'Pilih Bangun lalu Tata taman. Beli bidang di samping lahanmu. Buat jalur yang tersambung ke gerbang dan sisakan tempat untuk melayani pembeli di tepinya.'],
          ['Cari titik ramai.', 'Pilih Warung Buah Tropis dan lihat saran lokasi. Periksa arah bukaan, harga dan saldo sebelum membangun. Beri tempat duduk di dekat jalan pulang.'],
          ['Atur menu.', 'Pilih es kelapa untuk tamu yang haus atau jagung bakar untuk yang lapar. Cek harga, stok dan pengisian otomatis. Bandingkan jumlah orang yang lewat dengan jumlah pembeli setelah mereka mengamati satwa.'],
          ['Cek laba.', 'Kurangi biaya bahan dan operasional dari omzet. Setelah melayani tiga pembeli berbeda, klaim kanopi dan meja piknik. Saat merekrut staf, cek wilayah kerja dan sisakan dana untuk upah.'],
        ],
      },
      {
        id: 'habitat',
        searchTerms: 'kandang baru unlock habitat gajah singa jerapah zebra',
        title: 'Buka lima habitat pertama',
        summary: 'Mulai dari Makaw. Setelah hadiah misi akhir satu habitat diklaim, habitat berikutnya tersedia lewat tab Bangun.',
        steps: [
          ['Ikuti misi sampai hadiah akhir.', 'Untuk Makaw, urutannya Q01 untuk kandang dan jalur, Q02 untuk perawatan, Q03 untuk pengunjung, lalu Q04 untuk kesejahteraan. Baca daftar syarat di kartu misi.'],
          ['Bangun area yang baru terbuka.', 'Pilih spesies di panel navigasi, buka Bangun, dan klaim hibah yang tersedia. Rencanakan kandang, cek ruangnya, lalu konfirmasi.'],
          ['Ulangi pola dasar.', 'Sambungkan jalur pandang, sambut penghuni, dan siapkan pakan, air, serta tempat istirahat atau pengayaan yang sesuai. Lihat misi habitat untuk fasilitas yang diminta.'],
        ],
        note: 'Jika kandang bertanda Belum dibangun, klik spesiesnya untuk menemukan syarat dan alat bangun.',
      },
      {
        id: 'kereta',
        searchTerms: 'kereta api rel stasiun transportasi jembatan terowongan bianglala roller coaster',
        title: 'Safari Train dan taman hiburan',
        summary: 'Jauhkan wahana yang ramai dari zona tenang. Pastikan tamu bisa pergi dan pulang dengan berjalan kaki.',
        steps: [
          ['Pasang rel.', 'Di level 9, buka Tata taman dan pilih Safari Train. Kosongkan lintasan di B1 dan pilih lingkar pendek atau panjang. Bangun akses ke peron Gerbang dan Savana, lalu pilih Bangun kereta.'],
          ['Ikut perjalanan.', 'Tekan Berangkat. Pilih Kamera penumpang untuk mencatat satwa yang terlihat di sepanjang rel. Stasiun Rimba terbuka di level 19. Jembatan dan terowongan tersedia di level 23.'],
          ['Tambahkan wahana.', 'Mulai dari taman bermain. Sisakan jalan sendiri di pintu masuk tiap wahana dan jalan pulang di seberang bila diperlukan. Periksa area oranye sebelum membeli. Pantau kursi dan lakukan servis saat diperlukan.'],
        ],
      },
      {
        id: 'zona',
        searchTerms: 'keluarga anak lahir adopsi kamera jurnal kontrak album foto komodo penguin orangutan akuarium',
        title: 'Dari hutan hujan ke Dunia Kutub',
        summary: 'Sembilan zona dengan 28 jenis satwa terbuka bertahap mulai level 11. Cek hadiah setiap level di Karier.',
        steps: [
          ['Sisakan ruang.', 'Siapkan lahan 8 × 8 petak untuk setiap habitat zona dan jalur pandang di depannya. Buka Rawat untuk memeriksa stok, istirahat dan perilaku. Perhatikan filter akuarium di Dunia Laut.'],
          ['Bangun keluarga.', 'Periksa pasangan dewasa, kesehatan dan hubungan keluarga. Sediakan Taman asuh untuk satu jenis satwa dan pastikan masih ada tempat untuk anaknya.'],
          ['Isi jurnal.', 'Lihat penghuni dari dekat, tunggu perilaku yang ingin dicatat lalu pilih Foto. Periksa album dan kontrak di kebunmu. Jika album penuh, kamu bisa menghapus satu foto untuk memberi ruang.'],
        ],
      },
      {
        id: 'safari',
        searchTerms: 'pemandu safari malam lampu gelap',
        title: 'Safari Malam',
        summary: 'Di level 30, ikuti pemandu dari pukul 19.30 hingga sebelum 05.00 menurut jam kebun.',
        steps: [
          ['Cari penghuni yang aktif.', 'Pilih Safari Malam lalu Lihat dari jalur. Dekati pos dengan kamera dan jaga jarak dari satwa. Pemandu melewati penghuni yang sedang beristirahat.'],
          ['Catat tiga jenis berbeda.', 'Saat satwa terlihat dan aktif, pilih Catat pos. Tunggu sedikitnya delapan detik simulasi sebelum catatan berikutnya. Bila target berubah, arahkan kembali kamera.'],
          ['Jaga ketenangan.', 'Ikuti tur tanpa kilat. Pakan dan air tetap bisa diisi. Tiga pengamatan tersimpan di jurnal dan tur berikutnya tersedia pada malam berikutnya.'],
        ],
      },
      {
        id: 'kamera',
        searchTerms: 'rotate rotasi vertikal horizontal gesture gestur pinch pan kontrol',
        title: 'Jelajahi peta dan zoom kandang',
        summary: 'Kamera bisa berputar ke samping dan miring naik-turun. Gunakan tampilan Zoo untuk melihat seluruh area atau pilih kandang dari panel navigasi.',
        steps: [
          ['Putar dengan mouse di desktop.', 'Tahan tombol kiri lalu geser mendatar untuk berputar atau naik-turun untuk memiringkan kamera. Saat peta diperbesar, tahan Shift sebelum drag untuk menggeser peta. Roda mouse mengatur zoom.'],
          ['Gunakan satu atau dua jari di HP.', 'Geser satu jari ke samping atau naik-turun untuk memutar. Geser dengan dua jari untuk memindahkan peta. Rentangkan jari untuk memperbesar dan rapatkan untuk memperkecil.'],
          ['Lihat kandang lebih dekat.', 'Pilih Makaw, Gajah, Singa, Jerapah, atau Zebra yang sudah dibangun. Gunakan + dan − untuk zoom, Utuh untuk kembali ke sudut awal, dan panah kembali untuk melihat Zoo penuh.'],
          ['Lapangkan area peta.', 'Lipat panel navigasi dan menu secara terpisah. Bilah kamera tetap ada di peta. Pilihan tombol buka-tutup diingat di browser ini saat reload.'],
        ],
        note: 'Di kandang pada desktop, gunakan mode Putar untuk drag dua arah jika mode Geser sedang terpilih. Saat peta difokuskan, tombol panah menggeser, Q dan E memutar, dan Home mengembalikan tampilan awal.',
        screenshots: {
          name: 'camera',
          desktop: 'Padang Jerapah dari sudut yang dimiringkan dengan panel navigasi tertutup dan bilah kamera tetap ada.',
          mobile: 'Zoom kandang jerapah di HP dengan kedua menu tertutup dan tombol Tampilkan panel tetap terlihat.',
        },
      },
      {
        id: 'mode',
        searchTerms: 'sandbox jelajah mode tantangan simpanan level xp',
        title: 'Karier, Sandbox, Tantangan atau Jelajah',
        summary: 'Setiap mode punya simpanan sendiri di browser ini. Kamu bisa mencoba mode lain tanpa mengulang Karier.',
        steps: [
          ['Karier.', 'Buka Misi, lalu Karier. Periksa target berikutnya, XP, dan hadiah setiap level. Seusai misi jerapah, misi zebra dan ulasan pengunjung ikut menambah XP. Poin kunjungan yang menunggu masuk bertahap selama game berjalan.'],
          ['Sandbox.', 'Gunakan Tata taman untuk membangun koleksi secara gratis di 16 bidang. Tetap siapkan koin untuk stok, upah dan perawatan. Lima habitat pertama mengikuti misi.'],
          ['Tantangan.', 'Mulai dengan 1.500 ZC. Klaim Q03 dalam lima menit simulasi. Jeda menghentikan hitung mundur dan kecepatan 10× mempercepatnya.'],
          ['Jelajah.', 'Pilih Zona satwa untuk berkeliling sembilan zona dan memotret 28 jenis satwa. Tim kebun mengurus kebutuhan mereka.'],
        ],
      },
      {
        id: 'simpan',
        searchTerms: 'save autosave pause resume progres lanjut',
        title: 'Jeda, simpan, dan lanjutkan',
        summary: 'Progres tersimpan otomatis di profil browser yang sedang kamu pakai saat penyimpanan tersedia.',
        steps: [
          ['Jeda dengan tombol di peta.', 'Tekan Jeda sebelum meninggalkan halaman. Satwa dan tamu akan berhenti sampai simulasi dilanjutkan.'],
          ['Buka Detail simpanan.', 'Tunggu status Tersimpan di perangkat. Jika status masih Menunggu simpan otomatis atau Menyimpan, tunggu sampai selesai sebelum menutup tab.'],
          ['Buka game dari profil browser yang sama.', 'Saat kembali, peta memuat simpanan dalam keadaan dijeda. Tekan Lanjut bermain ketika siap. Menghapus data situs akan menghapus progres lokal.'],
        ],
        screenshots: {
          name: 'save',
          desktop: 'Detail simpanan desktop yang menampilkan status Tersimpan di perangkat saat zoo dijeda.',
          mobile: 'Detail simpanan di HP di atas peta, dengan tombol Lanjut bermain pada zoo yang dijeda.',
        },
      },
      {
        id: 'bantuan',
        searchTerms: 'masalah error troubleshooting gagal macet',
        title: 'Jika kamu buntu',
        summary: 'Mulai dari petunjuk yang tampil di kartu misi atau di dekat tombol yang sedang kamu pakai.',
        steps: [
          ['Menu atau daftar kandang hilang.', 'Gunakan Buka menu untuk tab Misi, Rawat, Tamu, dan Bangun. Gunakan Tampilkan panel untuk melihat pilihan kandang dan saldo.'],
          ['Koin awal tinggal sedikit.', 'Pilih Tinjau bantuan awal di Misi jika tersedia. Baca fasilitas, akses, dan biaya yang ditampilkan sebelum menyetujui bantuan.'],
          ['Tombol Konfirmasi belum bisa ditekan.', 'Baca alasan di kartu pratinjau. Pilih petak kosong yang sesuai, beri ruang dari sungai dan bangunan, atau cek saldo. Gunakan Batal untuk membatalkan rencana tanpa biaya.'],
          ['Satwa atau tamu belum bergerak.', 'Pastikan status game berjalan. Cek stok pakan dan air, jalur yang terhubung, dan status buka gerbang sesuai tujuan misi.'],
          ['Peta berat atau gagal terbuka.', 'Pilih Coba lagi jika pratinjau menawarkan tombol itu. Jika peta terbuka tetapi terasa berat, buka Opsi, pilih Pengaturan, lalu ubah Kualitas grafis ke Hemat daya dan tekan Terapkan.'],
          ['Simpanan belum tersedia atau berubah di tab lain.', 'Buka Detail simpanan untuk melihat penyebabnya. Gunakan satu tab game dan ikuti pilihan Muat ulang simpanan jika browser mendeteksi perubahan. Jika penyimpanan diblokir, simpanan lokal dan pilihan panel hanya tersedia selama sesi yang sedang dibuka.'],
        ],
      },
    ],
    ready: 'Siap membangun aviari pertamamu?',
  },
  en: {
    title: 'How to play MyZooTwin',
    description: 'Learn how to build an aviary, care for macaws, open a food stall and run the Safari Train. Explore four game modes and unlock Night Safari.',
    intro: 'Start a Career with two macaws and follow the guide through to Night Safari at level 30. For a different starting point, see the section on game modes.',
    play: 'Open the game',
    contents: 'In this guide',
    desktop: 'Desktop',
    mobile: 'Phone',
    enlarge: 'Enlarge screenshot',
    imageNote: 'Select an image to view it at full size. The screenshots use Indonesian. You can switch the game to English under Options. Look for the navigation panel to the right of the map on wide screens or below the map on phones.',
    progression: [
      ['Macaw Aviary', 'Available from the start. Complete Q01 through Q04 to unlock the next habitat.'],
      ['Elephant Grove', 'Claim the Macaw Q04 reward, then claim the Elephant Grove grant in Build.'],
      ['Lion Savanna', 'Claim EH04 in Elephant Grove, then claim the Savanna grant.'],
      ['Giraffe Plains', 'Claim LQ04 in Lion Savanna, then claim the Giraffe Plains grant.'],
      ['Zebra Grasslands', 'Claim GQ04 in Giraffe Plains, then claim the Zebra grant.'],
    ],
    sections: [
      {
        id: 'mulai',
        searchTerms: 'begin beginner start playing',
        title: 'Start the game',
        summary: 'MyZooTwin runs in a WebGL-capable browser. You can play without an account or a download.',
        steps: [
          ['Choose Start mission.', 'Find it at the top left of the map. If this browser already has a save, the button says Resume.'],
          ['Find your menus.', 'Open menu shows Missions, Care, Guests, and Build. The navigation panel shows coins, animals, guests, and habitat destinations.'],
          ['Pick a language if needed.', 'Open Options at the top right and choose your language. Keep this tutorial in a separate tab if you want to follow it while playing.'],
        ],
        screenshots: {
          name: 'start',
          desktop: 'A fresh zoo on desktop with the Start mission button at the top left and menus under the map.',
          mobile: 'The opening zoo view on a phone with the Start mission button and the in-map camera toolbar.',
        },
      },
      {
        id: 'misi-pertama',
        searchTerms: 'first quest build enclosure',
        title: 'Build the aviary and complete Q01',
        summary: 'The first mission guides you through building a macaw habitat, connecting it to the entrance, and claiming the reward.',
        steps: [
          ['Preview your site.', 'Choose Preview on the map. Green marks your aviary, gold marks the new path. The price covers both. Check how many coins you’ll have left.'],
          ['Build or move.', 'Use Change for another site or Cancel to leave without spending. Choose Build to place the aviary and path together. Place manually lets you plan one tile at a time.'],
          ['Claim Q01.', 'Claim 20 ZC once the path reaches the aviary. Choose Welcome 2 macaws, then watch them settle in or skip the zoom.'],
        ],
        note: 'The screenshots show manual placement. To scroll on a phone, start your swipe outside the map.',
        screenshots: {
          name: 'build',
          desktop: 'A valid aviary preview on the desktop map with Confirm and Cancel in the Missions card.',
          mobile: 'The Missions card below the phone’s map, showing valid placement and Confirm for 300 ZC.',
        },
      },
      {
        id: 'rawat',
        searchTerms: 'feeding refill feed drink',
        title: 'Welcome and care for animals',
        summary: 'Choose Macaws in the navigation panel, then open Care. Each habitat has its own facilities and needs.',
        steps: [
          ['Welcome two macaws.', 'If the aviary is empty, use Welcome two macaws in Care. The birds appear in the completed habitat.'],
          ['Provide food and water.', 'Choose Kit to buy the missing supplies and containers, or choose Buy separately. Add a perch separately and use the care card to refill supplies when needed.'],
          ['Give animals time to use the facilities.', 'Choose Resume if the game is paused. Animals walk or fly to a facility and finish eating, drinking, or resting before their needs improve. Start at 1× speed. The 10× option in Options makes care and supply use move faster.'],
          ['Read the gauges and mission card.', 'Lower hunger and thirst are better. Higher energy and welfare are better. For Q02, both macaws must eat and drink, then stay at or above 60 welfare for five seconds of simulation time.'],
        ],
        screenshots: {
          name: 'care',
          desktop: 'Two macaws in their aviary with the fruit feeder card open in the desktop Care tab.',
          mobile: 'The phone Care tab showing the fruit feeder and its refill control.',
        },
      },
      {
        id: 'pengunjung',
        searchTerms: 'visitors income money economy tickets',
        title: 'Open the entrance and manage Zoo Coins',
        summary: 'Guests need a connected path from the entrance to a spot outside the habitat fence where they can watch.',
        steps: [
          ['Check the path in Build.', 'Connect tiles from the entrance to the outside edge of the habitat. Check the mission’s access status if the route is still incomplete.'],
          ['Open the entrance in Guests.', 'Choose Zoo to see the whole park. Open the menu, select Guests, and choose Open entrance. Set an available virtual ticket price and let the simulation run.'],
          ['Watch a guest arrive.', 'Choose View entrance to inspect the entry. Give guests time to walk, stop by a habitat, and count toward the objective.'],
          ['Check the balance before buying.', 'Zoo Coins (ZC) pay for habitats, paths, facilities, and some refills. The price appears before confirmation. Mission rewards and grants can each be claimed once.'],
        ],
        screenshots: {
          name: 'guests',
          desktop: 'The desktop Guests tab with entrance status and visitor controls beside the full zoo.',
          mobile: 'The phone Guests card with entrance status, tickets, and visitor controls.',
        },
      },
      {
        id: 'warung',
        searchTerms: 'shop kiosk food drink money staff keeper restocking business profit wage revenue',
        title: 'Open your first food stall',
        summary: 'Start with the Tropical Fruit Cart once you reach level 3 and claim Q03.',
        steps: [
          ['Prepare the site.', 'Choose Build and then Plan park. Buy a plot beside land you own. Connect a path to the gate and leave room for a counter at its edge.'],
          ['Look for foot traffic.', 'Choose the Tropical Fruit Cart and check the suggested location. Review the opening direction, price and remaining balance before building. Add a seat on the way back to the gate.'],
          ['Choose a menu.', 'Try iced coconut for thirsty guests or grilled corn for hungry visitors. Check the price, stock and auto restock. Compare passers-by with buyers as guests come back from viewing animals.'],
          ['Check your profit.', 'Subtract supplies used and operating costs from sales. Serve three different buyers to claim a canopy and picnic table. When hiring staff, check their work area and budget for wages.'],
        ],
      },
      {
        id: 'habitat',
        searchTerms: 'unlock enclosure elephant lion giraffe zebra',
        title: 'Unlock the first five habitats',
        summary: 'Start with Macaws. Claim the last mission reward in each habitat to access the next habitat in Build.',
        steps: [
          ['Finish the current mission chain.', 'The macaw chain starts with Q01 for habitat access, then Q02 for care, Q03 for guests, and Q04 for welfare. Follow the requirements on each mission card.'],
          ['Build the newly available habitat.', 'Choose the species from the navigation panel, open Build, and claim its grant when available. Plan the footprint, check that there is room, and confirm.'],
          ['Repeat the care loop.', 'Add a viewing path, welcome animals, and provide the food, water, rest, or enrichment facilities listed in that habitat’s missions.'],
        ],
        note: 'A destination marked Not built yet leads to its requirements and building tools.',
      },
      {
        id: 'kereta',
        searchTerms: 'train station transport tracks bridge tunnel ferris wheel roller coaster',
        title: 'Safari Train and amusement park',
        summary: 'Keep noisy rides away from quiet zones. Make sure visitors can walk both ways.',
        steps: [
          ['Lay track.', 'At level 9, open Plan park and choose Safari Train. Clear the track on B1 and pick the short or long circuit. Build access to the Gate and Savanna platforms and choose Build railway.'],
          ['Take a trip.', 'Select Start service. Open Passenger view to spot animals along the track. Forest station unlocks at level 19. Bridges and tunnels become available at level 23.'],
          ['Add rides.', 'Try a playground first. Give each ride a separate entrance and connect the far exit to the path where required. Check the orange buffer before buying. Monitor seats and service rides when needed.'],
        ],
      },
      {
        id: 'zona',
        searchTerms: 'families breeding babies camera journal contract album photo komodo penguin orangutan aquarium',
        title: 'From rainforest to Polar World',
        summary: 'Nine zones with 28 species open in stages starting at level 11. Check level rewards in Career.',
        steps: [
          ['Leave enough space.', 'Allow 8 × 8 tiles per zone habitat and a viewing path in front. Check supplies, rest and behaviour in Care. Remember to check aquarium filters in Ocean World.'],
          ['Raise a family.', 'Check the health and family history of both adults. Set aside a nursery for one species and make sure it has space for a new arrival.'],
          ['Build a journal.', 'Find an animal, wait for an activity you want to capture and choose Photo. Browse your album and contracts in the park. If the album is full, delete an old photo to make room for another.'],
        ],
      },
      {
        id: 'safari',
        searchTerms: 'guide safari night light dark',
        title: 'Night Safari',
        summary: 'At level 30, follow your guide between 19:30 and 05:00 on the park clock.',
        steps: [
          ['Find an active resident.', 'Choose Night Safari and then Focus from trail. Use the camera to approach the stop while keeping your distance. The guide skips resting animals.'],
          ['Log three different species.', 'Choose Log stop when your subject is visible and active. Wait at least eight seconds of simulation time between entries. If the guide changes stops, focus again.'],
          ['Keep it quiet.', 'Leave the flash off. You can still refill food and water. The journal keeps your three sightings and another tour opens the next night.'],
        ],
      },
      {
        id: 'kamera',
        searchTerms: 'controls gestures rotation vertical horizontal pan mouse',
        title: 'Explore the map and zoom into habitats',
        summary: 'The camera turns sideways and tilts up or down. Choose Zoo for the whole park or a habitat to see it up close.',
        steps: [
          ['Drag with the left mouse button on desktop.', 'Drag sideways to turn or vertically to tilt. When zoomed in, hold Shift before dragging to move the map. Use the mouse wheel to zoom.'],
          ['Use one or two fingers on a phone.', 'Drag one finger sideways or up and down to rotate. Drag two fingers to move the map. Spread or pinch your fingers to zoom.'],
          ['Focus on a habitat.', 'Choose a completed habitat from the navigation panel. Use + and − to zoom, Fit to return to the initial view, and the back arrow to return to the whole zoo.'],
          ['Give the map more space.', 'Collapse the navigation panel and the menu independently. The camera toolbar stays on the map. Your toggle choices are remembered in this browser when you reload.'],
        ],
        note: 'On desktop, choose Rotate in the habitat’s mouse controls if Pan is selected. With the map focused, use the arrows to pan, Q and E to rotate, and Home to reset the view.',
        screenshots: {
          name: 'camera',
          desktop: 'Giraffe Plains at a tilted angle on desktop with the navigation panel collapsed and the toolbar visible.',
          mobile: 'A close view of the giraffe habitat on a phone with both menus collapsed.',
        },
      },
      {
        id: 'mode',
        searchTerms: 'modes switch save sandbox explore challenge level xp',
        title: 'Career, Sandbox, Challenge or Explorer',
        summary: 'Each mode has its own save in this browser. Switch modes and come back to your Career park whenever you like.',
        steps: [
          ['Career.', 'Open Missions and choose Career. Look up your next goal, XP and the rewards at each level. Once you finish the giraffe missions, earn XP from zebra missions and guest reviews. Queued visit points arrive gradually while the game runs.'],
          ['Sandbox.', 'Open Plan park to build collections for free across 16 plots. Set coins aside for supplies, wages and upkeep. The five original habitats still follow their missions.'],
          ['Challenge.', 'Begin with 1,500 ZC. Claim Q03 within five simulation minutes. Pausing stops the countdown and playing at 10× speeds it up.'],
          ['Explorer.', 'Select Wildlife zones to tour nine zones and photograph 28 species. The park team looks after them.'],
        ],
      },
      {
        id: 'simpan',
        searchTerms: 'autosave reload progress',
        title: 'Pause, save, and resume',
        summary: 'Progress saves automatically in the current browser profile when storage is available.',
        steps: [
          ['Pause from the map.', 'Choose Pause before leaving the page. Animals and visitors pause until you resume the simulation.'],
          ['Open Save details.', 'Wait for Saved on this device. If the status shows Changes pending or Saving, wait for it to finish before closing the tab.'],
          ['Return with the same browser profile.', 'The zoo loads paused. Choose Resume when you are ready. Clearing site data removes local progress.'],
        ],
        screenshots: {
          name: 'save',
          desktop: 'Desktop Save details showing that the paused zoo is saved on this device.',
          mobile: 'Save details above the paused zoo on a phone, with the Resume button in the map.',
        },
      },
      {
        id: 'bantuan',
        searchTerms: 'problems error troubleshooting failure',
        title: 'If you get stuck',
        summary: 'Start with the message on the mission card or next to the control you are using.',
        steps: [
          ['A menu or habitat list disappeared.', 'Use Open menu to reach Missions, Care, Guests, and Build. Use Show panel to see destinations and the balance.'],
          ['Starting coins are running low.', 'Choose Review starter support in Missions if available. Review the facilities, access, and costs before confirming.'],
          ['Confirm is disabled.', 'Read the reason in the preview card. Try a suitable empty tile away from scenery and the creek, or check your balance. Cancel leaves the plan unbuilt.'],
          ['Animals or guests are not moving.', 'Make sure the game is running. Check supplies, connected viewing paths, and the entrance state for your current objective.'],
          ['The map is slow or fails to open.', 'Use Try again if the preview offers it. If the map opens but feels slow, open Options and Settings, select Low power under Graphics quality, then Apply.'],
          ['Saving is blocked or another tab changed the zoo.', 'Open Save details for the cause. Use one game tab and follow the reload-save prompt if it appears. When storage is blocked, your progress and panel choices last only for the current visit.'],
        ],
      },
    ],
    ready: 'Ready to build your first aviary?',
  },
};
