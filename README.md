# Swara Kesadaran

Paket hasil kerja untuk diunggah secara manual ke repository GitHub `Swara-Kesadaran`.

## Isi paket

```text
apps/web/index.html                         # Prototipe web mandiri
apps/web/api-client.js                      # Referensi API client untuk integrasi masa depan
apps/web/README.md                          # Panduan prototipe web
apps/api/server.js                          # Skeleton backend Express + Supabase
apps/api/package.json                       # Dependensi backend
apps/api/.env.example                       # Template konfigurasi tanpa kredensial
apps/api/README.md                          # Panduan backend
apps/web/assets/Afirmasi_2027_Kartu_HP.png # Aset kartu affirmasi untuk HP
apps/web/assets/Afirmasi_2027_Kartu.pdf    # Aset kartu affirmasi untuk cetak
supabase/migrations/001_initial_schema.sql # SQL awal untuk ditinjau
docs/architecture.md                       # Rancangan integrasi backend
docs/privacy.md                            # Kebijakan data dan memori
docs/safety.md                             # Batas keamanan aplikasi
docs/content-licensing.md                  # Aturan penggunaan konten eksternal
docs/runtime-testing.md                    # Status dan panduan uji runtime
docs/production-readiness.md               # Gate live dan komersial
docs/literasi-lintas-tradisi.md            # Prinsip kurasi literasi lintas tradisi
content/literasi.schema.json               # Skema konten literasi/affirmasi/audio
content/drafts.json                        # Draft paraphrase dengan rujukan; belum dipublikasikan
content/README.md                          # Panduan kurasi konten
.gitignore
```

## Menjalankan prototipe web

Dari folder `apps/web`:

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

Buka `http://localhost:3000`. Prototipe tidak memerlukan dependensi eksternal.

## Status pengerjaan

- Prototipe web sudah tersedia dan dapat dicoba secara lokal, termasuk **Kebun Ingatan** dan **Ritual Reset Rumah & Usaha**.
- SwarA companion saat ini adalah demo offline rule-based, belum terhubung ke model AI.
- Audio adalah ambient original melalui Web Audio API, bukan klaim hipnoterapi atau penyembuhan.
- Data prototipe disimpan di `localStorage` browser.
- SQL Supabase sudah dicoba diterapkan. Migration melaporkan error karena trigger sudah ada, tetapi verifikasi menunjukkan tabel, policy, trigger, dan RLS sudah terbuat. Migration history masih kosong; tinjau sebelum menjalankan ulang.
- Skeleton backend Express/Supabase dan endpoint companion AI dengan fallback demo sudah disertakan; integrasi model AI produksi masih memerlukan konfigurasi dan uji runtime.
- Pemeriksaan sintaks dan ZIP berhasil; uji runtime API masih menunggu dependensi/npm di lingkungan lokal. Lihat `docs/runtime-testing.md`.
- SQL telah dilengkapi guard untuk trigger dan policy agar lebih aman saat dijalankan ulang; tetap tinjau objek yang sudah ada.
- Modul **Literasi Lintas Tradisi** sudah tersedia dengan refleksi universal original dan tiga mode tampilan. Lima draft paraphrase dengan rujukan sudah disiapkan di `content/drafts.json` dan ditampilkan sebagai antrian kurasi read-only di modul Literasi; draft belum diaktifkan sebelum review budaya.

## Menjalankan skeleton backend

```bash
cd apps/api
cp .env.example .env
# Isi SUPABASE_URL dan SUPABASE_ANON_KEY pada .env
npm install
npm start
```

Backend memerlukan user access token dalam header `Authorization: Bearer ...`. Lihat `apps/api/README.md` untuk endpoint dan batas keamanannya.

## Unggah manual ke GitHub

1. Ekstrak paket ZIP.
2. Buka repository `Swara-Kesadaran` di GitHub.
3. Unggah isi folder paket dengan mempertahankan struktur folder.
4. Untuk Supabase, tinjau `supabase/migrations/001_initial_schema.sql` sebelum menjalankannya di SQL Editor atau migration pipeline.
5. Jangan mengunggah `.env`, token, password, service-role key, atau data pengguna.

## Catatan

Tambahkan lisensi repository sesuai keinginan Anda. Konten YouTube dan musik eksternal belum disertakan; lisensi dan izin harus diverifikasi sebelum redistribusi atau penggunaan komersial.
