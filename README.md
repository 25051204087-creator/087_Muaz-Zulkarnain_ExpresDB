# Exchange Crypto — Node.js + MongoDB + Postman

Project ini menerapkan pola dari proyek **Usaha Studio Music** yang menggunakan Express.js dan MongoDB Native Driver (`mongodb`). Struktur utamanya tetap sederhana: `db.js` untuk koneksi, `server.js` untuk endpoint API, dan route terpisah untuk aggregation.

Database yang digunakan adalah **`Crypto`** (huruf C besar), dengan 16 collection yang telah disiapkan sebelumnya. Project ini tidak membuat ulang, menghapus, atau mengisi ulang data collection yang sudah ada.

## Struktur folder

```text
Exchange_Crypto_Usaha_Music_MongoDB/
├── db.js
├── server.js
├── collections.js
├── routes/
│   └── aggregations.js
├── scripts/
│   └── check-db.js
├── postman/
│   ├── Exchange_Crypto_MongoDB_Postman_Collection.json
│   └── Exchange_Crypto_MongoDB_Local.postman_environment.json
├── .env.example
├── package.json
└── README.md
```

## 1. Persiapan

1. Pastikan MongoDB Server berjalan.
2. Buka MongoDB Compass dan pastikan database `Crypto` berisi collection yang digunakan proyek.
3. Ekstrak ZIP dan buka folder project di VS Code.
4. Salin `.env.example` menjadi `.env`.

Konfigurasi lokal default:

```env
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB_NAME=Crypto
PORT=3000
```

Apabila koneksi Compass yang berhasil menggunakan username, password, port, atau opsi autentikasi khusus, isi `MONGODB_URI` dengan connection string yang sama. Jangan membagikan file `.env` karena dapat berisi kredensial.

## 2. Install dependency

Buka Terminal VS Code pada folder project, kemudian jalankan:

```bash
npm install
```

## 3. Memeriksa database

Jalankan pemeriksaan sintaks kode dan keberadaan collection:

```bash
npm run check
npm run check:db
```

Perintah `npm run check` memeriksa sintaks file JavaScript, sedangkan `npm run check:db` memeriksa keberadaan 16 collection. Script ini hanya membaca nama collection, tidak membuat, mengubah, ataupun menghapus data.

## 4. Menjalankan server

```bash
npm run dev
```

atau:

```bash
npm start
```

Saat berhasil, terminal menampilkan alamat `http://localhost:3000` dan database `Crypto`.

## 5. Endpoint dasar

| Fungsi | Method | Endpoint |
|---|---|---|
| Informasi API | GET | `/` |
| Tes koneksi MongoDB | GET | `/api/health` |
| Daftar 16 collection | GET | `/api/resources` |
| Ringkasan jumlah dokumen | GET | `/api/dashboard` |

## 6. Operasi CRUD

Semua 16 collection memiliki pola endpoint yang sama.

| Operasi | Method | Contoh endpoint |
|---|---|---|
| Read seluruh dokumen | GET | `/api/pengguna` |
| Read satu dokumen | GET | `/api/pengguna/USR001` |
| Create | POST | `/api/pengguna` |
| Update | PATCH | `/api/pengguna/USR001` |
| Delete | DELETE | `/api/pengguna/USR001` |

Ganti `pengguna` dengan nama collection lain yang tersedia pada `collections.js`. Untuk operasi Create, sertakan field ID bisnis, misalnya `id_pengguna` untuk collection `pengguna`, `id_aset` untuk collection `aset`, atau `id_pesanan` untuk collection `pesanan`.

Contoh request body untuk POST ke `/api/jaringan_blockchain`:

```json
{
  "id_jaringan": "NET-TEST-001",
  "nama_jaringan": "Jaringan Uji Postman",
  "chain_id": "POSTMAN-TEST-001",
  "simbol_gas": "TST",
  "status_jaringan": "AKTIF"
}
```

Update menggunakan JSON berisi field yang ingin diubah saja. Field ID tidak dapat diubah.

### Filter, sorting, dan pagination

Query parameter dapat digunakan pada endpoint READ seluruh dokumen. Contoh:

```text
GET /api/pengguna?peran=NASABAH&status_akun=AKTIF
GET /api/pesanan?sortBy=jumlah_aset&dir=desc
GET /api/aset?limit=10&skip=0&sortBy=nama_aset&dir=asc
```

Nilai query dipakai sebagai pencocokan langsung terhadap field dokumen.

## 7. Operasi array `$push`

Contoh operasi mirip dengan endpoint `$push` pada proyek Usaha Studio Music:

```text
PATCH /api/pengguna/USR001/push-aset-favorit
```

Body:

```json
{
  "simbol": "DOGE"
}
```

Endpoint tersebut menambahkan simbol aset ke array `aset_favorit` milik pengguna. Pastikan field pengguna yang diuji memang sesuai dengan data latihan yang telah dibuat.

## 8. Aggregation

File aggregation berada di `routes/aggregations.js`.

| Fungsi | Method | Endpoint |
|---|---|---|
| Jumlah pengguna per peran | GET | `/api/aggregations/pengguna-peran` |
| Jumlah pesanan per status | GET | `/api/aggregations/pesanan-status` |
| Ringkasan transaksi perdagangan | GET | `/api/aggregations/transaksi-ringkasan` |
| Ringkasan saldo per aset | GET | `/api/aggregations/saldo-aset` |

Aggregation menggunakan stage seperti `$group`, `$project`, dan `$sort`. Nama field mengikuti pola snake_case yang digunakan pada collection MongoDB.

## 9. Pengujian dengan Postman

1. Buka Postman.
2. Import collection `postman/Exchange_Crypto_MongoDB_Postman_Collection.json`.
3. Import environment `postman/Exchange_Crypto_MongoDB_Local.postman_environment.json`.
4. Pilih environment `Exchange Crypto - MongoDB Local`.
5. Jalankan folder `01 - Pemeriksaan Server`.
6. Jalankan folder `02 - READ Seluruh Entitas (16 Collection)`.
7. Jalankan folder `03 - Filter, Sorting, dan Aggregation`.
8. Jalankan folder `04 - Uji CRUD (Jaringan Blockchain)` secara berurutan dari POST sampai GET verifikasi penghapusan.

Folder CRUD membuat dan menghapus satu dokumen khusus pengujian pada collection `jaringan_blockchain`. ID uji dibuat otomatis oleh script Postman agar tidak memakai data jaringan yang sudah ada. Jalankan request secara berurutan.

## 10. Catatan keamanan dan integritas data

- Project tidak menjalankan `deleteMany()`, `drop()` atau reset database.
- Operasi DELETE hanya menghapus satu dokumen berdasarkan ID yang diminta.
- Pengujian CRUD Postman menggunakan ID otomatis dengan awalan `NET-POSTMAN-`.
- Field `password_hash`, `nomor_dokumen_terenkripsi`, dan `nomor_rekening_terenkripsi` tidak ditampilkan pada endpoint READ.
- Pastikan server lokal dan database `Crypto` aktif sebelum menjalankan Postman.
