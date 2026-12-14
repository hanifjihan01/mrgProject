# MRG · Pengajuan pembelian barang

Aplikasi React, Express, Sequelize dan PostgreSQL. Gunakan Node.js 22 atau 24.

## Instalasi baru

1. Buat database PostgreSQL kosong bernama `mrg`.
2. Di folder `backend`, jalankan `npm ci`. Salin `.env.local.example` ke `.env.local`. Isi DB_PASSWORD dan sesuaikan DB_USER. Isi SESS_SECRET dengan nilai acak unik, misalnya keluaran perintah `node -p "require('crypto').randomBytes(32).toString('hex')"`. Jangan membagikan file tersebut.
3. Jalankan `npm run db:init` sekali. Perintah ini mengimpor `database.sql` dari root proyek. Jika tabel sudah ada, transaksi dibatalkan. Jangan mengimpor ulang dari DBeaver.
4. Jalankan `npm start` di folder `backend` untuk API pada port 5000.
5. Di terminal lain, masuk ke `frontend`, jalankan `npm install` lalu `npm start`. Buka http://localhost:3000.

Untuk database PostgreSQL versi sebelumnya, cukup jalankan `npm run db:migrate` di backend lalu mulai ulang server. Perintah ini mempertahankan tabel dan memberi status menunggu Manager pada pengajuan yang belum memiliki status.

## Alur demo

| Peran | Email | Kata sandi demo |
| --- | --- | --- |
| Officer | officer11@gmail.com | 654321 |
| Manager | manager@gmail.com | 654321 |
| Finance | jihan03@gmail.com | 654321 |

1. Masuk sebagai Officer dan buat pengajuan. Officer hanya melihat pengajuannya sendiri. Edit dan hapus tersedia sebelum keputusan Manager. Akun Officer di atas belum memiliki pengajuan dalam data awal.
2. Keluar dan masuk sebagai Manager. Setujui untuk meneruskan ke Finance. Riwayat disetujui tetap menampilkan keputusan Manager meski Finance kemudian menolak.
3. Finance perlu mengunggah bukti transfer JPG, PNG atau PDF hingga 5 MB saat menyetujui. Bukti tersimpan dalam PostgreSQL dan dapat diunduh dari pengajuan selesai. Gunakan dokumen contoh tanpa data sensitif.
4. Penolakan di kedua tahap wajib disertai alasan. Officer dapat melihat status dan alasan di daftar. Klik tombol muat ulang untuk melihat perubahan dari sesi lain.

## Pengujian

Di frontend jalankan `npm test -- --watchAll=false --runInBand`. Untuk tes integrasi gunakan database kosong khusus bernama `mrg_workflow_test` pada DB_HOST=127.0.0.1. Atur DB_NAME, DB_PORT, DB_USER dan DB_PASSWORD melalui environment terminal sebelum menjalankan `npm test` di backend. Tes mengisi database uji dan menjalankan server sementara di port 5059.

## Hosting satu domain

Gunakan layanan Node.js dengan PostgreSQL persisten. Instal dependensi kedua folder, jalankan `npm run build` di frontend, lalu `npm start` di backend. Express menyajikan hasil build dan API pada port PORT atau APP_PORT. Atur FRONTEND_ORIGIN ke origin HTTPS aplikasi, variabel DB_* sesuai layanan, dan SESS_SECRET unik melalui konfigurasi hosting. Inisialisasi database kosong sekali sebelum menjalankan server. Gunakan data demo terisolasi dan ubah kredensial demo sebelum penggunaan nyata. Jangan menerbitkan file environment, dump sesi lama, atau berkas transfer asli.

## Registrasi

Klik Register di halaman masuk. Masukkan nama, email, peran dan kata sandi 8–128 karakter. Email unik tanpa membedakan huruf besar dan kecil. Untuk database lama jalankan npm run db:migrate sebelum restart backend.

Demo lokal mengizinkan pendaftaran semua peran dari loopback. Saat hosting, wajib set NODE_ENV=production pada backend, termasuk saat memakai reverse proxy. Atur REGISTRATION_CODE sebagai rahasia backend untuk mengizinkan pendaftaran Manager dan Finance. Jika kode belum diatur, hanya Officer yang bisa mendaftar di produksi. Kolom kode muncul saat server meminta undangan.

## Penerima dan riwayat pengajuan

Officer memilih satu Manager dan satu Finance. Penerima dapat diganti melalui Edit selama pengajuan menunggu Manager. Finance baru mendapat akses setelah Manager menyetujui. Buka Riwayat pengajuan di kolom status untuk melihat nama, keputusan dan waktu setiap tahap.

Jalankan npm run db:migrate dari backend untuk database lama. Pengajuan tanpa penerima hanya terlihat oleh Officer pemilik. Gunakan Edit untuk memilih penerima sebelum persetujuan Manager atau Pilih Finance untuk pengajuan lama yang sudah disetujui Manager tetapi belum memiliki Finance. Sistem menyimpan nama melalui relasi akun saat keputusan baru diambil. Keputusan lama tanpa identitas ditampilkan sebagai nama tidak tercatat. Pemohon tidak dapat menyetujui pengajuan lamanya sendiri.

## Satu sesi aktif per akun

Untuk instalasi lama, jalankan npm run db:migrate dari backend lalu mulai ulang server. Sesi sebelum pembaruan perlu masuk ulang. Login berhasil dari browser lain menggantikan sesi sebelumnya. Tab dalam profil browser yang sama memakai cookie yang sama. Halaman aktif memeriksa sesi setiap 5 detik dan saat kembali ke tab. Permintaan API yang dilindungi selalu memeriksa sesi di server.
