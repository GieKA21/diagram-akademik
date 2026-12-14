# Diagram Akademik

Buat diagram dari isi skripsi, tesis, disertasi, atau artikel: alur metode Bab III, kerangka pikir Bab II, jadwal penelitian, maupun rancangan sistem. Agen membaca naskah dan menyusun spesifikasi JSON berdasarkan bukti. CLI memvalidasi dan merender spesifikasi itu secara lokal; CLI **tidak** menebak isi atau mengirim dokumen ke layanan AI.

![Contoh diagram alur penelitian](examples/rendered/alur-penelitian.png)

## Instalasi

| Kanal | Cara memasang |
|---|---|
| **CLI** (Node.js 18+) | `npm i -g github:GieKA21/diagram-akademik`. Uji: `diagram-akademik --help`. |
| **Agent Skill** (Claude Code, Codex, Cursor, dan host lain) | `npx skills add GieKA21/diagram-akademik`. Minta agen menggunakan skill `diagram-akademik`. Untuk render lokal, pasang CLI juga. |
| **Plugin Claude Code** | Jalankan `/plugin marketplace add GieKA21/diagram-akademik`, lalu `/plugin install diagram-akademik@diagram-akademik`. Jalankan `/diagram-akademik:diagram-akademik` atau sebut skill dalam permintaan. Untuk render lokal, pasang CLI juga. |
| **Claude.ai/Desktop** | Dari clone repo, jalankan `npm ci && npm run skill:zip`; unggah `dist/diagram-akademik-skill.zip` lewat Customize → Skills → Upload a skill. Untuk Project Knowledge yang tidak mendukung upload ZIP, ekstrak dan unggah `SKILL.md`, `references/`, skema, dan contoh JSON yang relevan. Tanpa akses CLI, skill tetap dapat memandu penyusunan JSON; ekspor dilakukan di mesin lokal. |

SVG/HTML tidak memerlukan browser. Untuk PNG/PDF, pasang Chrome/Chromium dan gunakan instalasi npm yang menyertakan dependensi opsional (bawaan). Jika browser tidak terdeteksi, isi `CHROME_PATH` dengan path lengkap binarinya. PNG mempunyai metadata resolusi dan bawaan ~2.000 px / 363 ppi pada lebar 14 cm. Untuk Cambria, gunakan mesin dengan font Cambria terpasang; fallback tidak didistribusikan bersama paket.

## Dari naskah ke gambar

1. Lampirkan naskah dan konvensi pembimbing. Contoh permintaan: **“Gunakan diagram-akademik. Dari Bab III buat alur pengumpulan dan analisis data. Catat subbab sumber tiap langkah. Pilih simbol sesuai perannya. Jika cabang belum dijelaskan, jangan mengarang.”**
2. Agen mengekstrak/membaca naskah, lalu membuat JSON sesuai [skema](schema/diagram.schema.json) dengan `evidence` untuk jejak sumber. Coba dengan [naskah fiktif](examples/naskah-contoh.md) dan [spesifikasi contohnya](examples/alur-penelitian.json). Untuk menjalankan perintah sendiri:

   ```sh
   diagram-akademik extract naskah.docx
   diagram-akademik check gambar.json
   diagram-akademik render gambar.json -o gambar.svg
   diagram-akademik render gambar.json -o gambar.png
   diagram-akademik render gambar.json -o gambar.html
   diagram-akademik render gambar.json -o gambar.pdf
   diagram-akademik caption gambar.json --format html
   ```

3. Tempel SVG/PNG ke Word pada lebar 14 cm. Tempel keterangan terpisah (contoh: **Gambar 3.1** Alur penelitian …). HTML/PDF memasukkan keterangan jika ada; gunakan `--tanpa-keterangan` untuk menghilangkannya. Untuk detail, lihat [format PKTI UIN Alauddin Makassar 2023](references/cetak-pkti.md).

Ekstraksi menerima DOCX, PDF berteks, Markdown dan TXT. PDF hasil pemindaian perlu OCR terlebih dahulu; urutan baca kandidat bisa keliru pada PDF multikolom. Pemeriksaan lokal menolak spesifikasi tak valid, label yang tidak dapat dipenggal, dan ukuran di luar batas. Untuk diagram bersimpul, pemeriksaan juga menolak jalur yang melintasi simpul dan tumpang tindih label relasi dengan simpul atau label lain. PNG/PDF memeriksa pula batas teks aktual. Tetap cek persilangan antarpanah dan pemaknaan diagram secara visual.

## Diagram yang tersedia

[Panduan pemilihan dan rujukan](references/jenis-diagram.md) mencakup 22 tipe: flowchart, alur penelitian, kerangka pikir, kerangka konseptual, fishbone, DFD (Yourdon dan Gane–Sarson), UML use case/activity/sequence/class, ERD (Chen dan crow’s foot), hierarki, Gantt, SEM, waterfall, SDLC, prototyping, ADDIE, 4-D, Borg & Gall, eksperimen, dan PTK.

Untuk flowchart, lihat [28 jenis simbol dan swimlane](references/simbol-flowchart.md) — misalnya manual input untuk entri manusia, document untuk berkas, stored data untuk arsip, database untuk basis data yang diketahui, dan predefined process untuk langkah yang dirinci di gambar lain. **Gunakan simbol karena maknanya, bukan karena jumlahnya.** PNG/SVG contoh tersedia di [`examples/rendered/`](examples/rendered/).

## Pengembangan

`npm ci` lalu `npm test`. Untuk merender contoh dengan Chromium: `npm run examples`. Untuk ZIP skill: `npm run skill:zip`.

Berizin [MIT](LICENSE). Lihat [NOTICE](NOTICE) untuk kredit pendekatan dari diagram-design dan Archify serta referensi yang digunakan.
