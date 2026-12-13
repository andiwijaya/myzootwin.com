// The gallery is compiled into static pages. Use the same image in both languages.
const views = [
    {
        key: 'island', label: ['Panorama', 'Overview'],
        alt: ['Seluruh pulau dengan zona satwa di tepi, taman bermain di tengah dan rel melingkar di depan.', 'The whole island with habitats around the edges, a central fairground and a railway loop in front.'],
        caption: ['Semua objek sudah dibangun di 16 bidang. Pilih gambar kecil untuk melihat tiap area.', 'Every item is in place across 16 plots. Choose a thumbnail to explore each area.']
    },
    {
        key: 'fairground', label: ['Wahana', 'Fairground'],
        alt: ['Bianglala, komidi putar, dua lintasan rel kecil dan wahana air di antara jalur pengunjung.', 'A Ferris wheel, carousel, two small rail tracks and water rides between visitor paths.'],
        caption: ['Dari ayunan hingga roller coaster, ada 15 wahana. Sisakan ruang untuk antrean dan jalan pulang.', 'Plan for 15 rides, from swings to a roller coaster. Leave room for queues and a path back.']
    },
    {
        key: 'rail', label: ['Kereta', 'Railway'],
        alt: ['Rel mengelilingi taman bunga, melewati tiga peron, jembatan panjang dan terowongan batu.', 'A loop around the flower garden links three platforms, a long bridge and a rock tunnel.'],
        caption: ['Hubungkan tiga stasiun Safari Train. Mulai level 23, rute bisa melewati jembatan dan terowongan.', 'Connect three Safari Train stations. Build across bridges and through tunnels from level 23.']
    },
    {
        key: 'welcome', label: ['Warung', 'Fruit stand'],
        alt: ['Tamu dan petugas di dekat warung buah beratap merah putih, kios es krim dan peron stasiun.', 'Visitors and staff near the striped fruit cart, pink ice cream stand and station platform.'],
        caption: ['Klaim Q03 dan capai level 3 untuk membuka Warung Buah Tropis. Cek stok sebelum tamu datang.', 'Claim Q03 and reach level 3 for the Tropical Fruit Cart. Stock up before visitors arrive.']
    },
    {
        key: 'guided', label: ['Safari Malam', 'Night Safari'],
        alt: ['Embun si tapir Asia menjelajah di tepi kolam saat kamera mengikuti pemandu Safari Malam.', 'Embun the Malayan tapir explores the edge of a pool on a guided Night Safari.'],
        caption: ['Di level 30, ikuti pemandu mulai pukul 19.30 dan catat tiga pengamatan tanpa kilat.', 'At level 30, follow your guide from 7.30 pm and log three sightings without flash.']
    },
    {
        key: 'market', label: ['Pusat jajan', 'Market'],
        alt: ['Deretan gerai dari gerobak balon sampai kedai kopi dan bilik foto di antara rel dan wahana.', 'A row of colourful stalls, from a balloon cart to a coffee house and photo booth, between the tracks and rides.'],
        caption: ['Kelola sembilan gerai. Atur harga makanan, tawarkan suvenir dan pantau hasil penjualan.', 'Run nine shops. Set food prices, offer souvenirs and track sales.']
    },
    {
        key: 'midway', label: ['Bianglala', 'Ferris wheel'],
        alt: ['Bianglala, kereta gantung, perosotan dan komidi putar dipandang dari dekat di sisi sungai.', 'Close view of the Ferris wheel, cable car, slide and carousel near the stream.'],
        caption: ['Tempatkan pintu masuk dekat jalan dan lakukan servis agar wahana siap menerima tamu.', 'Place entrances by a path and service your rides so they stay open for guests.']
    },
    {
        key: 'homeland', label: ['Habitat awal', 'First homes'],
        alt: ['Aviari di dekat gerbang, gajah di sisi jalan dan habitat singa, jerapah serta zebra di sebelahnya.', 'The aviary near the entrance, elephants by the path, and neighbouring lion, giraffe and zebra habitats.'],
        caption: ['Rawat dua makaw dan ikuti misi untuk menyambut gajah, singa, jerapah dan zebra.', 'Care for two macaws and complete missions to welcome elephants, lions, giraffes and zebras.']
    },
    {
        key: 'aviary', label: ['Makaw', 'Macaws'],
        alt: ['Dua makaw biru kuning di aviari kayu di antara gerbang, aliran air dan jalan menuju habitat gajah.', 'Two blue-and-yellow macaws in a wooden aviary between the gate, stream and path to the elephants.'],
        caption: ['Tempatkan pakan, air dan tenggeran agar kedua makaw bisa menjangkaunya.', 'Place food, water and perches within reach of both birds.']
    },
    {
        key: 'square', label: ['Fasilitas', 'Facilities'],
        alt: ['Jembatan di atas sungai kecil, pancuran, plaza, meja piknik dan menara di taman.', 'Bridges span a stream beside fountains, a plaza, picnic tables and a lookout tower.'],
        caption: ['Sambungkan jalur, sediakan tempat istirahat dan tugaskan petugas untuk menjaga kebun.', 'Link the paths, add places to rest and assign staff to look after the park.']
    },
    {
        key: 'steam', label: ['Taman', 'Gardens'],
        alt: ['Lokomotif merah di ujung jembatan, air mancur teratai, lengkung bunga dan deretan tanaman hias.', 'A red locomotive by the bridge, a lotus fountain, a floral arch and planted displays.'],
        caption: ['Buat taman di tepi rel. Pilih di antara 26 dekorasi, termasuk air terjun dan bunga rafflesia.', 'Plant a garden by the tracks. Choose from 26 decorations, including waterfalls and rafflesia flowers.']
    },
    {
        key: 'kalimantan', label: ['Hutan hujan', 'Rainforest'],
        alt: ['Kandang komodo dan rusa di balik empat habitat hijau untuk tapir, beruang madu, orangutan dan bekantan.', 'Komodo dragon and deer habitats beyond green enclosures for tapirs, sun bears, orangutans and proboscis monkeys.'],
        caption: ['Telusuri Hutan Hujan Indonesia, lalu ikuti jalan batu ke komodo dan rusa Timor.', 'Explore the Indonesian Rainforest, then follow the stone path to Komodo dragons and Timor deer.']
    },
    {
        key: 'outback', label: ['Australia', 'Outback'],
        alt: ['Kanguru, koala dan emu di tanah merah, dengan harimau dan gajah Sumatra di seberang jalan.', 'Kangaroo, koala and emu habitats on red earth, with a Sumatran tiger and elephant across the path.'],
        caption: ['Bandingkan habitat Pedalaman Australia dengan Satwa Sumatra. Amati cara tiap satwa bergerak.', 'Watch how the animals move in the Australian Outback and Sumatra Wildlife zones.']
    },
    {
        key: 'papua', label: ['Papua', 'Papua'],
        alt: ['Pohon tinggi di area burung Papua menghadap padang rumput kambing, domba dan kelinci.', 'Tall trees in the Papua bird habitats face the grassy goat, sheep and rabbit enclosures.'],
        caption: ['Cari kasuari, cenderawasih dan kakatua. Seberangi jalan untuk mengunjungi Kebun Interaksi.', 'Find cassowaries, birds-of-paradise and cockatoos. Cross the path to the Petting Zoo.']
    },
    {
        key: 'africa', label: ['Afrika', 'Africa'],
        alt: ['Jalan bercabang memisahkan habitat badak, kuda nil, cheetah dan meerkat di padang rumput.', 'Paths divide four grassy habitats for rhinos, hippos, cheetahs and meerkats.'],
        caption: ['Jelajahi Safari Afrika. Perbesar gambar untuk mencari meerkat di dekat cheetah.', 'Explore African Safari. Enlarge the view to spot the meerkats next to the cheetahs.']
    },
    {
        key: 'arctic', label: ['Kutub', 'Polar world'],
        alt: ['Penguin, anjing laut dan beruang kutub di tiga habitat bersalju dengan kolam dan bebatuan es.', 'Penguin, seal and polar bear habitats with snowy ground, pools and ice formations.'],
        caption: ['Amati penguin, anjing laut dan beruang kutub di Dunia Kutub. Abadikan perilakunya di album.', 'Watch penguins, seals and polar bears in Polar World and capture their activities for your album.']
    },
    {
        key: 'reef', label: ['Dunia Laut', 'Ocean'],
        alt: ['Penyu, pari dan ikan badut di tiga kolam biru dengan karang berwarna di sekelilingnya.', 'A turtle, a ray and clownfish in three blue pools edged with colourful coral.'],
        caption: ['Temukan tiga penghuni Dunia Laut. Lengkapi catatan untuk 28 jenis satwa di sembilan zona.', 'Meet the three Ocean World species. Complete field notes for 28 species across nine zones.']
    },
    {
        key: 'moon', label: ['Taman malam', 'After dark'],
        alt: ['Kereta merah di tepi taman malam dengan lampu, air terjun dan teratai yang berpendar.', 'A red train beside the night garden with lights, a waterfall and glowing lotus flowers.'],
        caption: ['Lihat taman setelah gelap. Lampu dan bunga di tepi rel membantu menandai jalur malam.', 'See the garden after dark. Lights and flowers mark the route beside the tracks.']
    },
] as const;

export function parkTour(locale: 'id' | 'en', image: (file: string) => string) {
    const i = locale === 'id' ? 0 : 1;
    return views.map(({key, label, alt, caption}) => {
        const asset = (width: number) => image(key + '-' + width + '.webp');
        return {
            key, label: label[i], alt: alt[i], caption: caption[i],
            thumb: asset(144), small: asset(640), full: asset(1536),
            srcset: [640, 1024, 1536].map(width => asset(width) + ' ' + width + 'w').join(', ')
        };
    });
}
