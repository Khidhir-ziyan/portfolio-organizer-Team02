# API Contract — Portfolio Organizer

Dijaga oleh kelompok **PDC-11**. Ringkasan kontrak API backend (kelas PDC) yang dipanggil BFF
(kelas OS). Detail teknis lengkap (tipe field, validasi) ada di Swagger UI backend: jalankan
backend lalu buka `http://127.0.0.1:8000/docs`.

Lihat `SPEC.md` §6 untuk pola umum job panjang & format error yang berlaku di SEMUA endpoint.

## Daftar operasi utama (isi oleh PDC-11 setelah modul lain selesai, minimal 8 operasi)

| Operasi | Method & Path | Modul pemilik | Status |
|---|---|---|---|
| Buat activity | `POST /activities` | PDC-1 | TODO: contoh JSON |
| List activity | `GET /activities` | PDC-1 | TODO: contoh JSON |
| Import media (async) | `POST /media/import` | PDC-2 | DRAFT: lihat contoh di bawah — belum final, PDC-2/PDC-7/PDC-11 tolong review & sesuaikan |
| Cek status job | `GET /jobs/{id}` | PDC-7 | TODO: contoh JSON |
| Search | `GET /search?q=` | PDC-4 | TODO: contoh JSON |
| Buat & isi portfolio | `POST /portfolios`, `POST /portfolios/{id}/items` | PDC-5 | TODO: contoh JSON |
| Export PDF (async) | `POST /export/pdf` | PDC-6 | TODO: contoh JSON |
| Export package (async) | `POST /transfer/export` | PDC-8 | TODO: contoh JSON |
| Import package (async) | `POST /transfer/import` | PDC-9 | TODO: contoh JSON |

**TODO (PDC-11):** lengkapi tiap baris dengan 1 contoh request JSON + response JSON, setelah
modul terkait (PDC-1, 2, 4, 5, 6, 8, 9) selesai mengimplementasikan endpoint-nya.

### DRAFT — `POST /media/import` (dari diskusi OS-2/PDC-2 di issue #2, belum final)

Mengikuti pola job panjang di `SPEC.md` §6. Path selalu relatif terhadap `data/`
(lihat `SPEC.md` §5 — tidak pernah absolute path), path yang dikirim OS dinormalisasi
jadi relatif oleh BFF/Backend sebelum disimpan.

Request:
```json
POST /media/import
{
  "activity_id": "uuid-activity-tujuan",
  "files": [
    { "path": "media/originals/incoming/foto_12.jpg" },
    { "path": "media/originals/incoming/video_03.mp4" }
  ]
}
```

Response langsung (202 Accepted):
```json
{ "job_id": "uuid-job" }
```

`GET /jobs/{job_id}` saat `completed` (1 job untuk seluruh batch, bukan per-chunk —
chunking di SPEC §7.3 itu teknik antrian internal, bukan job terpisah):
```json
{
  "job_id": "uuid-job",
  "type": "media_import",
  "status": "completed",
  "progress": { "total": 200, "done": 200 },
  "items": [
    { "file": "foto_12.jpg", "status": "completed", "media_id": "uuid-media", "duplicate_of": null },
    { "file": "video_03.mp4", "status": "completed", "media_id": "uuid-media-2", "duplicate_of": "uuid-media-existing" },
    { "file": "foto_rusak.jpg", "status": "failed", "error": { "code": "MEDIA_CORRUPT", "message": "File tidak bisa dibaca sebagai gambar/video", "details": { "file": "foto_rusak.jpg" } } }
  ]
}
```

`duplicate_of` null kalau file baru (sha256 belum ada), atau berisi `media_id` existing
kalau terdeteksi dedup. Cancel lewat `POST /jobs/{job_id}/cancel` → status jadi `cancelled`,
file sementara yang sudah tersalin wajib dibersihkan (SPEC §6).

**Ini draft, bukan kontrak final** — PDC-2 dan PDC-7 silakan sesuaikan field sesuai
implementasi nyata, lalu PDC-11 pindahkan ke baris tabel di atas kalau sudah fix.
