# Portofolio

Portofolio untuk calon klien: pengalaman, keahlian, proyek, dan cara kerja, ditemani objek 3D yang bereaksi terhadap pengunjung. Ada juga halaman blog (`/blogs/`) dan halaman dukungan (`/support/`).

## Menjalankan

```bash
npm install
npm run dev
```

Perintah lain: `npm run build`, `npm run preview`, `npm run lint`.

## Mengganti isi

| Yang diganti | File |
|---|---|
| Nama, pengalaman, pendidikan, keahlian, proyek, cara kerja, dan kontak | `src/data/portfolio.ts` |
| Tautan di menu | `LINKS` di `src/components/layout/header/site-menu.tsx`. Tiga tautan yang selalu tampil di header ada di `SHORTCUTS` di `places.ts`, folder yang sama; di layar sempit ketiganya pindah ke menu. |
| Logo helm | `src/components/layout/header/helmet-mark.tsx`, warnanya di `header.css`. Versi kecil untuk tab browser ada di `public/favicon.svg` |
| Ikon dan alamat di footer | `links` dan `email` di `profile`. Gambar ikonnya ada di `src/components/ui/social-icons.ts`; tautan tanpa ikon tampil sebagai teks |
| Ikon WhatsApp di footer | Isi `whatsapp` di `profile`, misalnya `'6281234567890'`. Selama kosong, ikonnya tidak tampil |
| Tautan "Blogs" dan "Support" di footer | `PAGES` di `src/components/layout/footer/footer.tsx` |
| Artikel blog | Lewat formulir di [Pages CMS](https://app.pagescms.org), lihat "Menulis artikel" di bawah |
| Formulir artikel, termasuk pilihan topik dan batas ukuran gambar | `.pages.yml`. Topik baru cukup ditambahkan di `values` pada `topic` |
| Judul dan kalimat pembuka halaman blog, alamat situs | `src/data/site.ts` |
| QRIS, nomor e-wallet dan rekening, pilihan nominal | `src/data/support.ts`, lihat "Dukungan" di bawah |
| CV | Ubah sumbernya di `cv/cv.html`, cetak ke PDF, lalu simpan di `public/cv/`. Tautannya diatur lewat `cvUrl` di `profile`; kalau dikosongkan, tidak tampil |
| Alat yang tampil sebagai label di tiap pekerjaan | `stack` di tiap `experiences`. Pekerjaan yang `period`-nya berakhir dengan "present" mendapat tanda khusus di garis karier |
| Keahlian | `skills` di `src/data/portfolio.ts`. `layer` menentukan lapisannya (`skillLayers`): frontend, backend, atau database. Susunan 3D-nya dirancang untuk 8, 3, dan 3 keahlian |
| Formulir kontak: kunci pengirim | `contactFormKey` di `src/data/portfolio.ts`, lihat "Formulir kontak" di bawah |
| Formulir kontak: subjek email dan pilihan "Project type" | `inquiry` di `src/data/portfolio.ts` |
| Tahap kerja di bawah formulir | `processSteps` di `src/data/portfolio.ts`. Isinya masih contoh |
| Tombol "Visit site" dan "Code" di proyek | `demoUrl` dan `repoUrl` di tiap proyek. Tombol tanpa tautan tidak tampil |
| Gambar proyek | Simpan di `public/projects/`, lalu isi `screens` di tiap proyek di `src/data/portfolio.ts`: satu `{ label, src, alt }` per layar, dan `phoneSrc` untuk tampilan HP. Gambar boleh panjang ke bawah (lebar 1280, tinggi sampai 4500; HP lebar 585, tinggi sampai 5250) dan sebaiknya di bawah 350 KB. Bagian bawahnya terlihat saat gambar disorot mouse, atau diketuk di layar sentuh |
| Judul tab dan deskripsi untuk mesin pencari | `index.html` |
| Warna halaman | `src/styles/index.css` (`:root` untuk gelap, `data-theme='light'` untuk terang) |
| Warna objek 3D | `src/config/studio.ts` |
| Latar halaman: bulan, kabut, dan rasi commit (`'moon'`) atau titik-titik bintang (`'stars'`) | `NIGHT_BACKGROUND` di `src/config/theme.ts` |
| Bunyi kartu keahlian: keras, panjang, dan bahannya | `STROKES` dan `MATERIALS` di `src/utils/key-sound.ts` |
| Lebar kolom halaman | `src/styles/index.css` (`--page-edge`) dan `src/config/page-frame.ts` |
| Posisi objek 3D di tiap bagian | `src/scene/layout/` (satu berkas per bagian) |

## Formulir kontak

Pesan dari formulir "Discuss a project" dikirim lewat [Web3Forms](https://web3forms.com) ke Gmail Anda. Cukup sekali diatur:

1. Buka https://web3forms.com, masukkan alamat Gmail tujuan, lalu buat Access Key. Kuncinya dikirim ke Gmail itu.
2. Tempel di `contactFormKey` di `src/data/portfolio.ts`. Kunci ini memang boleh terlihat publik: ia hanya bisa mengirim ke alamat Anda.
3. Jalankan `npm run dev`, isi formulirnya sendiri, lalu kirim. Emailnya masuk ke Gmail; kalau tidak ada, periksa folder Spam.
4. Tekan Reply di email itu: balasannya langsung ke alamat pengirim.

Yang perlu diketahui:

- **Selama kuncinya kosong**, tombolnya bertuliskan "Open email draft" dan membuka aplikasi email pengunjung dengan pesan yang sudah terisi. Pesannya baru terkirim kalau pengunjung menekan kirim di sana.
- **Kalau pengiriman gagal** (tidak ada koneksi, layanan sibuk, atau tidak ada jawaban dalam 15 detik), semua yang diketik tetap ada, dan pengunjung bisa mencoba lagi atau membukanya sebagai draf email. "Message sent" hanya tampil kalau Web3Forms menyatakan pesannya diterima.
- **Data pengirim** disimpan juga oleh Web3Forms, bawaannya selama 3 tahun. Lamanya bisa diubah di pengaturan Web3Forms. Situs ini sendiri tidak menyimpan apa pun di browser.
- Untuk memakai layanan lain, ganti `sendMail` di `src/services/mail.ts`. Catatan dukungan di blog memakai pengirim dan kunci yang sama.

Garis tembaga di samping formulir terisi seiring isian wajib yang sudah benar. Setelah pesan terkirim, garisnya berjalan sampai ke tahap Discussion.

## Menulis artikel

Artikel ditulis di [Pages CMS](https://app.pagescms.org), formulir gratis di browser yang menyimpan langsung ke repositori GitHub situs ini. Situsnya sendiri tidak pernah menghubungi Pages CMS.

### Persiapan, cukup sekali

1. Buat repositori di GitHub dan masukkan proyek ini ke sana. Pilih **Private**: foto asli yang diunggah tersimpan di repositori lengkap dengan data di dalamnya, termasuk lokasi pengambilannya. Folder `.claude/` tidak ikut, karena sudah ada di `.gitignore`.
2. Hubungkan repositori itu ke hosting, lihat "Saat deploy" di bawah. Setelah itu, setiap perubahan di GitHub membuat situsnya dibangun ulang sendiri.
3. Kalau sebuah artikel gagal terbit, tandanya terlihat di samping komitnya di GitHub, dan masalahnya tertulis di log build Cloudflare.
4. Buka https://app.pagescms.org, masuk dengan GitHub, lalu pasang GitHub App-nya. Pilih **Only select repositories**, dan centang repositori ini saja.
5. Buka repositorinya di Pages CMS. Formulirnya sudah siap, karena diatur oleh `.pages.yml`.

### Menulis dan menerbitkan

1. Buka **Artikel blog**, lalu **Tulis artikel**. Isi formulirnya. Yang wajib: judul, ringkasan, tanggal, topik, dan isi.
2. Simpan. Artikel baru selalu berupa draf, jadi belum tampil di situs dan boleh dilanjutkan kapan saja.
3. Kalau sudah siap, matikan **Masih draf**, periksa tanggalnya, lalu simpan. Artikelnya tampil setelah hosting selesai membangun ulang situsnya, biasanya dalam beberapa menit.

Yang perlu diketahui:

- **Alamat** dibuat dari judul saat artikel pertama kali disimpan: "Memilih hosting" menjadi `/blogs/memilih-hosting/`. Mengubah judulnya nanti tidak mengubah alamatnya. Judul yang sama mendapat akhiran `-1`.
- **Tanggal** hanya untuk ditampilkan dan mengurutkan. Artikel yang bukan draf langsung tampil, walaupun tanggalnya masih nanti.
- **Gambar** boleh langsung dari HP: JPG, PNG, atau WebP sampai 15 MB. Ukuran kecilnya dibuat otomatis, dan lokasi serta data lain di dalam foto tidak ikut terbit. Gambar utama dipotong menjadi 16:9, jadi foto mendatar paling cocok. Gambar bergerak (GIF) tidak bisa dipakai.
- **Gambar di dalam isi**: ketik `/` lalu pilih **Image**. Klik gambarnya untuk mengisi alt text, yaitu satu kalimat tentang isinya untuk pengunjung yang tidak bisa melihatnya. Untuk keterangan yang tampil di bawah gambar, tulis satu paragraf *miring* tepat di bawahnya.
- **Gambar yang ikut tertempel** dari situs lain atau Google Docs tidak tersimpan di repositori, dan membuat artikelnya gagal terbit. Hapus gambar itu, lalu unggah sendiri.
- **Judul bagian** memakai Heading 2. Kalau ada tiga atau lebih, daftar isinya tampil di samping artikel di layar lebar.
- **Di dalam tabel**, jangan pakai tanda `|`, karena terbaca sebagai batas kolom.
- **Kalau ada yang salah** di artikel yang terbit, misalnya gambarnya sudah dihapus, build-nya berhenti dan situs yang lama tetap tampil. Nama artikel dan masalahnya tertulis di log build. Draf tidak pernah menghentikan build, dan alt text yang kosong hanya diberi peringatan.

### Lewat file

Artikel adalah file Markdown di `content/blogs/`, jadi bisa juga ditulis di editor kode. Nama filenya menjadi alamatnya: huruf kecil, angka, dan tanda hubung saja, dan jangan diganti lagi setelah tautannya dibagikan.

```markdown
---
title: "Judul artikel: pakai tanda kutip kalau ada titik dua"
summary: Satu atau dua kalimat.
date: 2027-01-31
topic: Planning
cover: /images/foto.jpg
coverAlt: Isi gambarnya
draft: true
---

Paragraf pembuka.

## Judul bagian

![Isi gambar](/images/contoh.jpg)

*Keterangan di bawah gambar*
```

- `cover`, `coverAlt`, dan `draft` boleh dihapus. Tanpa `draft`, artikelnya terbit.
- `/images/foto.jpg` dibaca dari `content/images/foto.jpg`. Jangan menyimpan foto di `public/`, karena isinya terbit apa adanya.
- HTML di dalam Markdown sengaja tampil sebagai teks biasa.
- Draf tampil di `npm run dev` dengan tanda "Draft". Draf yang bermasalah tidak tampil, dan alasannya tertulis di terminal.

Tiga artikel contoh yang ada masih berupa draf; selama belum ada yang terbit, `/blogs/` menampilkan "No articles yet". Lama membaca, urutan (terbaru di atas), dan artikel berikutnya dibuat sendiri. Pilihan topik baru tampil mulai 8 artikel.

Halaman blog dibuat oleh `plugins/blogs.ts` saat build: setiap alamat mendapat file HTML sendiri, lengkap dengan judul dan deskripsinya, tanpa memuat objek 3D. Tampilannya ada di `src/pages/`. `markdown-it` (Markdown), `js-yaml` (keterangan di awal file), dan `sharp` (gambar) hanya dipakai saat build dan tidak ikut ke browser.

## Dukungan

Kartu dukungan tampil di akhir setiap artikel dan di `/support/`. Pengunjung memilih nominal, mengirim uangnya sendiri lewat QRIS, e-wallet, atau bank, lalu boleh mengirim catatan ke Gmail Anda (subjek "Support from ..."). Semuanya diatur di `src/data/support.ts`:

- **Nomor dan rekening**: `supportAccounts`. Tulis tanpa spasi. Setelah mengubahnya, buka `/support/`, tekan Copy, dan cocokkan hasilnya dengan nomor di aplikasi Anda.
- **Nominal**: `amounts`, `minAmount`, dan `maxAmount`. Panjang pesan: `messageLimit`.
- **QRIS**: simpan gambar QR-nya saja (persegi, dengan tepi putih, lebar 500 piksel atau lebih) di `public/support/qris.png`, dan lembar lengkapnya di `public/support/qris-poster.jpg`. Yang pertama tampil di halaman, yang kedua untuk tombol unduh. Sesuaikan juga `qrisId` dan `qrisName`; namanya harus sama persis dengan yang muncul di aplikasi pembayar. Kalau `qrisImage` dikosongkan, pilihan QRIS tidak tampil.

> **Peringatan:** pakai hanya QRIS tetap untuk MENERIMA uang, misalnya dari DANA Bisnis. Jangan pernah memakai QR dari menu "Bayar" atau "Pay": siapa pun yang memindainya bisa menarik uang dari saldo Anda. Setelah mengganti gambar, pindai dengan HP lain, periksa namanya, dan coba kirim jumlah kecil.

Situs ini tidak bisa memeriksa apakah uangnya benar-benar masuk. Catatan yang sampai di Gmail hanya pemberitahuan dari pengunjung, jadi cocokkan dengan mutasi di aplikasi Anda. Nominal, nama, dan pesannya tidak disimpan di browser.

Kalau nanti memakai payment gateway, yang diganti hanya langkah kedua dan ketiga: `pay-details.tsx` dan `support-note.tsx` di `src/components/support/`.

## Saat deploy

Situsnya berjalan di [Cloudflare Workers](https://dash.cloudflare.com), terhubung ke repositori GitHub ini. Setiap push ke `main` membangun dan menerbitkannya lagi.

- **Pengaturan di Cloudflare** (Settings, lalu Build): perintah build `npm run build`, perintah deploy `npx wrangler deploy`. Versi Node diambil dari `.nvmrc`.
- **`wrangler.jsonc`**: nama Worker, folder hasil (`dist`), dan halaman untuk alamat yang tidak ada (`404.html`). Namanya harus sama dengan nama Worker di Cloudflare.
- **Batas gratis**: 3.000 menit build per bulan, dan kunjungan tanpa batas. Setiap simpan dan setiap unggah gambar di Pages CMS adalah satu build.
- **Kalau alamat situsnya berubah**, misalnya memakai domain sendiri: ganti `url` di `src/data/site.ts` dan domain di pengaturan Web3Forms. Alamat kanonis dan gambar pratinjau memakai `url` itu.
- **Gambar pratinjau** saat tautannya dibagikan: `public/share.jpg` (1200x630). Artikel yang punya gambar utama memakai gambarnya sendiri.

Setelah deploy, periksa halaman utama, `/blogs/`, satu artikel, `/support/`, dan satu alamat yang tidak ada. Pastikan tidak ada draf yang ikut tampil, lalu kirim satu pesan kontak dan satu catatan dukungan sendiri, dan lihat apakah keduanya sampai di Gmail.

## Cara kerja Skills

- Bagian ini setinggi beberapa layar dengan panggung yang menempel. Selama digulir, stack 3D terbuka berurutan: utuh, Frontend, Backend, lalu Database. Panjang tiap babak diatur di awal `skills-motion.ts` (`OVERVIEW` dan `LAYER`).
- Di samping stack (di HP: di bawahnya) ada satu keterangan besar: nama lapisan beserta isinya, atau nama dan satu kalimat tentang skill yang disorot mouse, diketuk, atau difokus dengan keyboard.
- Di layar sentuh, skill yang diketuk tetap tampil sampai ada ketukan lain atau lapisannya berganti.
- Saat lapisan berganti, pilihan dilepas dan lapisan baru diperkenalkan dulu. Mouse yang diam tidak memilih ubin yang kebetulan lewat di bawahnya; pilihan baru dimulai setelah mouse digerakkan.
- Keyboard: Tab melewati ke-14 skill. Halaman bergulir sendiri ke lapisan skill itu, dan bingkai fokusnya tampil di sekeliling keterangan.
- Dengan reduced motion, lapisan dan teksnya berganti seketika tanpa animasi.

## Bunyi kartu keahlian

Kartu keahlian berbunyi pelan saat disentuh mouse, ditekan, dan dilepas; di HP saat diketuk. Bunyinya dihitung dari kode (`src/utils/key-sound.ts`), tanpa berkas suara: kaca untuk frontend, aluminium untuk backend, batu untuk database. Kartu yang lewat di bawah mouse yang diam tidak berbunyi (`src/scene/panels/card-touch.ts`). Browser baru mengizinkan suara setelah klik, ketukan, atau tombol keyboard pertama, jadi sebelum itu kartunya diam.

## Kursor

Cincin tipis mengikuti kursor asli dengan sedikit jeda, di semua halaman. Kodenya di `src/components/cursor/`.

- **Bentuknya** ditentukan di `cursor-target.ts`: menjadi bingkai tombol dan tautan yang ditunjuk, meredup di atas tulisan, dan menghilang di isian formulir, di kode QRIS, serta di tautan yang sudah punya penanda tembaga sendiri (`MARKED`). Tautan baru dengan penanda sendiri perlu ditambahkan ke daftar itu.
- **Geraknya** di `track-cursor.ts`: ukuran (`SIZE`), jeda (`FLOAT`), dan regangannya (`STRETCH`). Warna dan kejelasannya di `cursor.css`.
- **Di atas kartu tech stack** cincinnya melebar dan memakai warna lapisannya. Adegan 3D menulis kartu yang disorot ke `src/stores/cursor-cue.ts`.
- **Tidak tampil** di layar sentuh, dengan reduced motion, dan selama halaman dijelajahi dengan tombol Tab.

## Satu layar, satu bagian

Setiap bagian mengisi paling sedikit satu layar di bawah header, jadi saat pengunjung berhenti di awal atau akhir sebuah bagian, bagian lain tidak ikut terlihat. Ukurannya diatur di awal `src/styles/index.css`:

- `section-view`: utility untuk semua bagian setelah pembuka (Skills mengatur tingginya sendiri selama objek 3D tampil). Judul selalu tepat di tepi atas bagiannya, jadi jangan menambah padding atas di satu bagian saja.
- `--section-end`: ruang kosong di bawah isi terakhir setiap bagian.
- `--heading-space`: dari judul ke isi pertamanya. Di HP lebih besar selama objek 3D tampil, karena Arka tampil di samping judul.
- `--row-space`: antar kartu pekerjaan di Experience. Kalau terlalu kecil, panel 3D sebuah pekerjaan tidak sempat tampil bersama kartunya.

Perpindahan antarbagian ada di `src/pages/home/hooks/use-section-views.ts`. Isi yang lama memudar dulu (`LEAVE`), adegan 3D berganti (`SWITCH`), lalu isi yang baru muncul (`ENTER`). Kalau pengunjung berhenti menggulir dengan mouse atau trackpad di antara dua bagian, halaman meluncur ke salah satunya. Ini tidak terjadi di layar sentuh, saat memakai keyboard, atau dengan reduced motion; dengan reduced motion isinya juga berganti seketika tanpa memudar.

Benda 3D di pembuka, Skills, dan Projects ikut bergeser bersama teksnya. Jaraknya ditulis `skills-motion.ts` dan `project-motion.ts` ke `src/stores/scene-scroll.ts` dan dibaca adegan 3D di tiap frame.

Di Projects, Arka melayang sambil memegang tepi kanan jendela proyek, dan tali tembaganya terpasang di tepi yang sama. Di HP ia melongok dari atas jendela. `project-motion.ts` mengukur tepi itu beserta tombol di dekatnya, jadi kalau ukuran jendela berubah, pegangannya ikut pindah. Mengganti proyek memberi Arka dorongan kecil.

Footer (`src/components/layout/footer/footer.tsx`) ikut tampil di akhir Contact. Garis komit dari tahap Launch turun ke titik di tepi atasnya, lalu menyebar ke seluruh lebar layar saat halaman habis (`footer-motion.ts`). Tinggi footer yang terlihat juga ditulis ke `scene-scroll.ts`, supaya Arka berdiri di atasnya.

## Struktur

```text
src/
  main.tsx       awal halaman utama
  pages/         satu folder per halaman
    home/        halaman utama: hero, experience, skills, projects, contact, dan hooks untuk gulirannya
    blog/        daftar artikel dan halaman artikel
    support/     halaman dukungan
    not-found/   halaman 404
  components/    bagian yang dipakai lebih dari satu halaman
    ui/          tombol, isian formulir, judul bagian, ikon
    layout/      header dan footer
    background/  langit malam, atau titik-titik bintang
    cursor/      cincin yang mengikuti kursor
    support/     kartu dukungan
  scene/         objek 3D, dimuat terpisah dari halaman
  data/          isi yang Anda ganti: portofolio, blog, dukungan
  config/        tema, warna, dan ukuran yang dipakai bersama
  stores/        nilai yang dibagikan halaman dan adegan 3D
  hooks/         hook yang dipakai lebih dari satu bagian
  services/      pengiriman email
  utils/         fungsi kecil
  types/         tipe yang dipakai halaman dan plugins/
  styles/        gaya untuk seluruh halaman
plugins/         membuat halaman blog saat build
content/         artikel dan foto aslinya
```

- **Impor:** `@/` berarti `src/`, diatur di `vite.config.ts` dan `tsconfig.app.json`. Dipakai antar folder; di dalam satu folder pakai `./`. Yang di luar `pages/` tidak mengambil apa pun dari `pages/`. File yang diimpor `plugins/` (`src/data/site.ts`, `src/types/`, dan `src/utils/article-url.ts`) tidak boleh memakai `@/`, karena dimuat sebelum Vite mengenalnya.
- **Halaman utama** disusun di `src/pages/home/home-page.tsx`. Di folder tiap bagian, file `…-motion.ts` mengatur geraknya menurut guliran. Aturan skill mana yang tampil ada di `skills/use-active-skill.ts`.
- **Halaman lain** memakai kerangka `src/pages/site-page.tsx`. Dirender menjadi HTML saat build (`render.tsx`), lalu dihidupkan di browser (`main.tsx` di folder yang sama).
- **Header** di `src/components/layout/header/`: tulisan di logo mengikuti letak pengunjung, misalnya `firman/projects` (`places.ts` dan `site-logo.tsx`). Tingginya harus tetap 64px, karena perpindahan antarbagian dan adegan 3D bergantung padanya.
- **Artikel:** `content/blogs/` berisi artikel dalam Markdown, `content/images/` foto asli yang diunggah lewat Pages CMS dan tidak ikut terbit, dan `.pages.yml` formulirnya.
- **Plugin:** `plugins/blogs.ts` membuat halamannya. Di `plugins/articles/`, `articles.ts` membaca dan memeriksa artikelnya, `markdown.ts` mengubah isinya menjadi HTML, dan `images.ts` membuat ukuran kecil gambarnya.
- `src/scene/`: adegan 3D, dimuat terpisah dari halaman. Pintu masuknya `index.tsx`; `scene-boundary.tsx` menjaga halaman tetap jalan kalau adegannya gagal
- `src/scene/figure/`: Arka sebagai astronot sekaligus developer. Semua bentuknya dibuat dari kode, tanpa berkas model atau gambar:
  - `model/`: bentuk dan bahannya. `suit.ts`: baju dan sepatunya. `helmet.ts`: helm, lampu, dan kerahnya. `gear.ts`: ransel, selang, tali badan, unit dada, sabuk, dan kantungnya. `body.ts`: sarung tangan dan penyusunan semuanya. `parts.ts`: bentuk dasar yang dipakai bersama. `material.ts`: warna baju untuk kedua tema (`SUIT_COLORS`), pantulan kaca helm, dan layar di dada. `eyes.ts`: bentuk mata di balik kaca. Biasanya dua kapsul, `</>` di Skills (kecuali di HP, karena terlalu kecil), dan tanda centang setelah pesan terkirim. `touch.ts`: bentuk sederhana yang menerima klik, sesuai siluetnya.
  - `motion/`: geraknya. `stances.ts`: sikap di tiap section, termasuk melayang di Projects. `motion.ts`: perpindahan antarsikap dan reaksinya. `tether.ts`: tali tembaga ke jendela proyek. `reach.ts`: mengukur lebar Arka dari semua sikapnya; `src/scene/layout/` memakainya supaya panel tidak pernah tertutup badannya.
  - `fragments/`: serpihan saat Arka terurai dan tersusun lagi.
- `src/scene/layout/`: letak Arka dan semua panel, satu berkas per bagian. `create-composition.ts` memilih susunannya, `arrange.ts` berisi ukuran dan alat yang dipakai bersama
- `src/scene/panels/`: panel kaca: gerak (`simulation.ts`), tampilan, tulisan, interaksi, dan bunyi sentuhannya (`card-touch.ts`)
- `src/scene/skill-stack/`: susunan tiga lapisan keahlian di Skills
- `src/scene/craft/`: objek di bagian kontak yang mengikuti isi formulir
- `src/scene/stage/`: menyatukan semuanya: lampu, bayangan, urutan kerja tiap frame, dan penyesuaian resolusi. `grip-overlay.ts`: jari Arka yang tampak di depan jendela proyek
- `src/scene/shared/`: bagian kecil yang dipakai beberapa folder

Objek 3D tidak dimuat kalau browser tidak mendukung WebGL2 atau mode hemat data aktif. Semua isi tetap bisa dibaca tanpa 3D; di Skills, daftar tombol keahlian tampil sebagai gantinya.

Konsep interaksinya terinspirasi dari [3d-portfolio karya Naresh Khatri](https://github.com/Naresh-Khatri/3d-portfolio). Tidak ada kode atau aset dari repo itu yang dipakai.
