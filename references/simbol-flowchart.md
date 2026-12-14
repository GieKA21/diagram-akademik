# Memilih simbol flowchart

Rujukan notasi pengolahan informasi: [ISO 5807:1985](https://www.iso.org/standard/11955.html) dan [ANSI X3.5-1970, FIPS PUB 24](https://nvlpubs.nist.gov/nistpubs/Legacy/FIPS/fipspub24.pdf). Galeri [Mermaid](https://mermaid.js.org/syntax/flowchart.html#expanded-node-shapes-in-mermaid-flowcharts-v11-3-0) dan [diagrams.net](https://www.drawio.com/blog/flowcharts) membantu membandingkan bentuk yang lazim. Nama JSON di bawah bukan nama resmi standar. Galeri mencakup bentuk klasik dan perluasan praktis (misalnya silinder basis data, delay, konektor antarhalaman, dan swimlane); bukan sertifikasi kesesuaian seluruh standar.

| `kind` | Gunakan jika | Contoh singkat |
|---|---|---|
| `terminator` | Awal/akhir alur atau penghentian | Mulai, selesai |
| `process` | Tindakan umum tanpa simbol lebih spesifik | Hitung skor |
| `decision` | Hasil kondisi memilih jalur; beri label panahnya | Lengkap? Ya/Tidak |
| `data` | Masukan/keluaran data, bukan operasi atau media tertentu | Dataset observasi |
| `predefined-process` | Proses didefinisikan di tempat lain | Uji validitas (lihat Gambar 3.5) |
| `manual-input` | Manusia mengetik atau memasukkan data ke sistem | Ketik skor |
| `manual-operation` | Pekerjaan manusia, tidak hanya entri data | Tanda tangani formulir |
| `document` | Satu dokumen sebagai masukan/keluaran | Surat persetujuan |
| `multi-document` | Kumpulan dokumen | Berkas lampiran |
| `stored-data` | Data tersimpan, teknologi penyimpanan tidak disebut | Arsip jawaban |
| `database` | Penyimpanan basis data/direct access yang diketahui | Basis data survei |
| `internal-storage` | Penyimpanan internal dalam proses/perangkat | Buffer memori |
| `preparation` | Inisialisasi atau penyiapan sumber daya | Kalibrasi alat |
| `delay` | Penundaan sebelum alur berlanjut | Tunggu inkubasi |
| `display` | Informasi disajikan pada layar | Tampilkan hasil |
| `on-page` | Konektor di halaman yang sama; label pasangan identik | A ↔ A |
| `off-page` | Lanjut gambar/halaman lain; sebut tujuan yang nyata | Ke Gambar 3.5 |
| `merge` | Beberapa jalur atau sumber berkumpul | Gabungkan rekap |
| `extract` | Pisahkan/ambil bagian dari satu masukan | Pisahkan data uji |
| `sort` | Urutkan item berdasarkan kriteria | Urutkan tanggal |
| `collate` | Padukan atau susun berkas dari beberapa urutan/paket yang cocok | Susun paket per responden |
| `loop-start`, `loop-end` | Batas pasangan iterasi; ID/kriteria konsisten | Awal dan akhir iterasi A |
| `annotation` | Catatan nonproses; sambungkan dengan relasi `annotation`, bukan urutan kerja | Catatan pembulatan |
| `sequential-storage` | Media akses berurutan yang benar-benar dipakai | Pita arsip |
| `card` | Masukan/keluaran kartu fisik yang relevan | Kartu berlubang |
| `paper-tape` | Masukan/keluaran pita kertas | Pita pembaca lama |
| `parallel-mode` | Batasi kelompok jalur paralel, bukan keputusan eksklusif | Pengukuran serentak |

**Swimlane:** tambahkan `lanes: [{ "id": "p", "label": "Peneliti" }, …]`, lalu `"lane": "p"` di simpul. Pakai hanya bila peran atau unit bertanggung jawab jelas. Pilih orientasi TB. Panah biasa adalah `flow`. Setiap jalur alur penelitian harus berakhir atau punya konektor/iterasi bertujuan jelas; jangan buat cabang yang menggantung. Bukan semua panah silang berarti dua proses berjalan paralel.
