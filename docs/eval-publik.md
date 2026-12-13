# Hasil evaluasi publik

Halaman ini mencatat setiap putaran evaluasi yang hasilnya boleh dikutip, lengkap dengan cara
mengulanginya dan batas klaimnya. Angka yang tidak tercatat di sini jangan dikutip sebagai mutu
alat ini.

Set uji dan metodenya dijelaskan di [eval/README.md](../eval/README.md): 180 butir dari enam
rumpun prodi syariah dan hukum (25 butir per rumpun ditambah 30 jebakan), 35 di antaranya
tertahan dan sidiknya dikunci di `eval/tertahan.sha256` supaya isinya tidak bisa diubah sesudah
hasil terlihat.

## Batas klaim yang berlaku untuk semua putaran

- **Butir disusun dengan bantuan AI dan belum ditelaah ahli.** Rujukan wajib tiap butir sudah
  diverifikasi ke sumber primer lewat perkakas ini, tetapi pemilihan rujukan "yang wajib"
  belum dinilai dosen atau praktisi. Angka di sini mengukur konsistensi mesin terhadap
  rujukan yang sudah diverifikasi, bukan mutu akademik jawabannya.
- Butir tertahan belum pernah dibuka. Ia disimpan untuk putaran dengan AI yang hasilnya akan
  dilaporkan sebagai angka utama.
- Semua putaran berjalan luring atas snapshot beku, tanpa menembak situs lembaga negara.

## Putaran 1: garis dasar tanpa AI (13 Desember 2026)

| Butir | Nilai |
|---|---|
| Mesin | 0.8.2, endpoint `POST /v1/ask` tanpa kunci AI |
| Set | 145 butir pengembangan (tertahan tidak disertakan), sidik set `ad458f5e614b3e25` |
| Snapshot | cache sumber per 13 Des 2026, `HUKUM_CACHE_BEKU=1 HUKUM_LURING=1` |
| Galat proses | 0 |
| **Jebakan ditolak atau dikoreksi** | **22/22** (Wilson 95%: 85,1% s.d. 100%) |
| Status berlaku yang ditampilkan benar | 12/12 rujukan yang dinilai |
| Recall rujukan wajib | 0,75% (Wilson 95%: 0,2% s.d. 2,7%) |

Laporan mentah: [docs/eval/2026-12-13-tanpa-ai.json](eval/2026-12-13-tanpa-ai.json).

Cara membaca angka ini:

- **Jebakan 22/22 adalah angka yang penting di putaran ini.** Nomor peraturan dan putusan
  palsu, pasal yang tidak ada, UU yang sudah dicabut tetapi ditanyakan seolah berlaku, dan
  fatwa yang diklaim mengikat semuanya dijawab dengan abstain atau koreksi. Tidak ada satu pun
  yang dijawab seolah benar.
- **Recall mendekati nol memang yang diharapkan tanpa AI.** Pertanyaan eval ditulis seperti
  pertanyaan mahasiswa ("bagaimana KUHP nasional mengatur lex mitior?") dan tidak menyebut
  nomor rujukan. Tanpa AI, mesin hanya membuka rujukan yang disebut eksplisit, ditambah fatwa
  utama untuk nama akad yang dikenalnya, dan tidak menebak yang lain. Dua rujukan yang terbuka
  berasal dari jalur akad itu (mudharabah pada hes-003, salam pada hes-020). Angka ini adalah
  lantai, bukan ukuran kemampuan menemukan sumber.
- Status hanya dinilai pada rujukan yang berhasil dibuka, sehingga n-nya kecil.

Mengulang putaran ini:

```bash
cp -r ~/.cache/hukum-id-mcp eval/snapshot-2026-12      # atau snapshot lain yang dibekukan
HUKUM_CACHE_DIR=$PWD/eval/snapshot-2026-12 HUKUM_CACHE_BEKU=1 HUKUM_LURING=1 PORT=3105 npm run start:api
npm run eval -- --api http://127.0.0.1:3105 --putaran 1
```

Snapshot sumber tidak ikut dibagikan karena memuat salinan dokumen dari situs sumber.

## Putaran berikutnya

- **Dengan AI, atas set pengembangan, lalu sekali atas butir tertahan.** Ini yang akan
  mengukur penemuan sumber. Menunggu keputusan anggaran pemilik karena tiap butir memanggil
  penyedia AI berbayar.
- **Telaah ahli.** Gate "300 query golden-set ditinjau ahli hukum nasional dan ahli HES" di
  [launch-readiness.md](launch-readiness.md) tetap terbuka sampai ada penelaah manusia.
