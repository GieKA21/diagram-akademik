# Jenis, pilihan, dan rujukan

Sumber diagram adalah isi naskah, bukan tabel template. Contoh di bawah merangkum struktur visual; jangan memasukkan tahap, hubungan atau kode yang tidak dilakukan peneliti.

| Tipe | Pertanyaan dan notasi | Contoh |
|---|---|---|
| `flowchart`, `alur-penelitian` | Apa urutan dan kondisi kerja? Pilih simbol spesifik berdasarkan [referensi](simbol-flowchart.md). | [Alur](../examples/alur-penelitian.json), [swimlane](../examples/swimlane.json) |
| `kerangka-pikir` | Bagaimana masalah, teori, dan analisis mengarah pada luaran? Tidak wajib memakai variabel kuantitatif. | [Contoh](../examples/kerangka-pikir.json) |
| `kerangka-konseptual` | Apa hubungan konstruk X/Y? Mediasi: X→M→Y. Bawaan dari kiri ke kanan, sama seperti SEM. Relasi `moderation` dari Z menunjuk titik tengah jalur `pathFrom` → `to`; moderator yang tidak punya relasi lain diletakkan di atas. Gunakan H1 dst. hanya bila disebut. | [Contoh](../examples/kerangka-konseptual.json) |
| `fishbone` | Apa dugaan penyebab efek? Hubungkan penyebab → kategori → efek. Kategori sesuai konteks; diagram bukan bukti kausal. | [Contoh](../examples/fishbone.json), [ASQ Ishikawa](https://asq.org/quality-resources/fishbone) |
| `dfd` | Data apa berpindah antara proses, entitas eksternal, dan penyimpanan? Nama panah berupa data, bukan tindakan. `level: 0` berarti satu proses konteks tanpa penyimpanan; level 1 menguraikan proses, dengan masukan/keluaran eksternal tetap seimbang. `notation`: `yourdon` atau `gane-sarson`. Periksa istilah penomoran kampus. | [0](../examples/dfd-level-0.json), [1](../examples/dfd-level-1.json), [IBM DFD](https://www.ibm.com/think/topics/data-flow-diagram), [perbandingan notasi](https://infocenter-archive.sybase.com/help/topic/com.sybase.infocenter.dc38088.1520/doc/html/rad1232025964992.html) |
| `uml-use-case` | Apa tujuan aktor? `include` menuju perilaku wajib yang disertakan, `extend` dari ekstensi ke use case dasar. | [Contoh](../examples/uml-use-case.json) |
| `uml-activity` | Apa aksi, percabangan ber-guard, penggabungan, fork/join, dan batas aktivitas? | [Contoh](../examples/uml-activity.json) |
| `uml-sequence` | Siapa bertukar pesan dan urutannya? Urutan `edges` dari atas ke bawah; `async` dan `return` opsional. Versi dasar: lifeline dan pesan, bukan activation bar/combined fragment. | [Contoh](../examples/uml-sequence.json) |
| `uml-class` | Apa kelas, atribut, operasi, dan relasi? Generalisasi/realization diarahkan ke tipe induk; agregasi/komposisi mulai di pemilik. | [Contoh](../examples/uml-class.json) |
| `erd` | Apa entitas, atribut, dan kardinalitas? Chen: atribut oval, relasi belah ketupat. Crow’s foot: daftar atribut pada entitas, dua kardinalitas `0..1`, `1`, `0..*`, atau `1..*` per relasi. | [Chen](../examples/erd-chen.json), [Crow’s foot](../examples/erd-crow-foot.json), [Chen 1976](https://doi.org/10.1145/320434.320440), [notasi Mermaid](https://mermaid.js.org/syntax/entityRelationshipDiagram.html) |
| `hierarki` | Siapa melapor ke unit mana? Jangan pakai garis organisasi sebagai alur proses. | [Contoh](../examples/hierarki.json) |
| `gantt` | Kapan aktivitas dilakukan? Isi `periods`, lalu `start` dan `end` berupa indeks periode inklusif mulai 1. | [Contoh](../examples/gantt.json) |
| `sem` | Mana konstruk laten (oval), indikator teramati (persegi), galat, jalur terarah, dan korelasi (dua kepala panah)? Tulis koefisien hanya bila naskah punya hasil estimasi. | [Contoh](../examples/sem.json), [lavaan SEM](https://lavaan.ugent.be/tutorial/sem.html) |
| `waterfall`, `sdlc`, `prototyping` | Apa model pengembangan yang benar-benar dipakai? Waterfall menekankan tahap berurutan; SDLC adalah keluarga daur hidup, bukan sinonim waterfall; prototyping memperlihatkan evaluasi dan iterasi. | [Waterfall](../examples/waterfall.json), [SDLC](../examples/sdlc.json), [prototipe](../examples/prototyping.json) |
| `addie`, `4d`, `borg-gall` | Tahap pengembangan apa yang dilakukan? ADDIE: Analysis, Design, Development, Implementation, Evaluation. 4-D: Define, Design, Develop, Disseminate. Borg & Gall: lihat edisi dan adaptasi yang dikutip; tandai pengurangan tahap jika naskah menjelaskannya. | [ADDIE](../examples/addie.json), [4-D](../examples/4d.json), [Borg & Gall](../examples/borg-gall.json) |
| `eksperimen` | Bagaimana unit dialokasikan, perlakuan dibandingkan, dan pengukuran dijadwalkan? R hanya untuk randomisasi eksplisit; X adalah perlakuan dan O observasi. | [Contoh](../examples/eksperimen.json) |
| `ptk` | Bagaimana perencanaan, tindakan, pengamatan dan refleksi menghasilkan revisi/siklus berikutnya? Pakai kriteria lanjut/selesai dari naskah. | [Contoh](../examples/ptk.json), [Kemmis, McTaggart & Nixon](https://doi.org/10.1007/978-981-4560-67-2) |

## Bacaan pendamping

- [OMG UML 2.5.1](https://www.omg.org/spec/UML/2.5.1/) untuk semantik dan batas notasi UML.
- Sugiyono, *Metode Penelitian Kuantitatif, Kualitatif, dan R&D*: gunakan edisi dan halaman yang benar-benar dikutip naskah untuk definisi kerangka berpikir; hubungan antarkonsep harus ditopang landasan teori.
- [Branch, *Instructional Design: The ADDIE Approach*](https://doi.org/10.1007/978-0-387-09506-6), [Thiagarajan, Semmel & Semmel (1974)](https://eric.ed.gov/?id=ED090725), dan [tinjauan model R&D termasuk Borg–Gall](https://jurnal.polsri.ac.id/index.php/holistic/article/view/1849).
- [CONSORT](https://www.consort-spirit.org/) untuk pelaporan alokasi dan alur peserta pada uji acak; jangan terapkan label uji acak pada kuasi-eksperimen.
