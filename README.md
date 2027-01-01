# Swara Kesadaran

Paket hasil kerja untuk diunggah secara manual ke repository GitHub `Swara-Kesadaran`.

## Isi paket

```text
apps/web/index.html                         # Prototipe web mandiri
apps/web/assets/Afirmasi_2027_Kartu_HP.png # Aset kartu affirmasi untuk HP
apps/web/assets/Afirmasi_2027_Kartu.pdf    # Aset kartu affirmasi untuk cetak
supabase/migrations/001_initial_schema.sql # SQL awal untuk ditinjau
docs/architecture.md                       # Rancangan integrasi backend
docs/privacy.md                            # Kebijakan data dan memori
docs/safety.md                             # Batas keamanan aplikasi
docs/content-licensing.md                  # Aturan penggunaan konten eksternal
.gitignore
```

## Menjalankan prototipe web

Dari folder `apps/web`:

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

Buka `http://localhost:3000`. Prototipe tidak memerlukan dependensi eksternal.

## Status pengerjaan

- Prototipe web sudah tersedia dan dapat dicoba secara lokal.
- SwarA companion saat ini adalah demo offline rule-based, belum terhubung ke model AI.
- Audio adalah ambient original melalui Web Audio API, bukan klaim hipnoterapi atau penyembuhan.
- Data prototipe disimpan di `localStorage` browser.
- SQL Supabase sudah dicoba diterapkan. Migration melaporkan error karena trigger sudah ada, tetapi verifikasi menunjukkan tabel, policy, trigger, dan RLS sudah terbuat. Migration history masih kosong; tinjau sebelum menjalankan ulang.
- Backend produksi dan integrasi model AI belum diimplementasikan.

## Unggah manual ke GitHub

1. Ekstrak paket ZIP.
2. Buka repository `Swara-Kesadaran` di GitHub.
3. Unggah isi folder paket dengan mempertahankan struktur folder.
4. Untuk Supabase, tinjau `supabase/migrations/001_initial_schema.sql` sebelum menjalankannya di SQL Editor atau migration pipeline.
5. Jangan mengunggah `.env`, token, password, service-role key, atau data pengguna.

## Catatan

Tambahkan lisensi repository sesuai keinginan Anda. Konten YouTube dan musik eksternal belum disertakan; lisensi dan izin harus diverifikasi sebelum redistribusi atau penggunaan komersial.
