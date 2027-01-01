# Rancangan arsitektur

## Struktur target repository

```text
apps/
  web/                 # PWA dan antarmuka pengguna
  api/                 # Skeleton backend Express/Supabase
packages/
  shared/              # Tipe data dan aturan bersama
supabase/
  migrations/          # Migrasi database
docs/
  architecture.md
  privacy.md
  safety.md
  content-licensing.md
```

## Backend

Skeleton Express/Supabase sudah tersedia di `apps/api`. Backend sebaiknya memiliki endpoint terpisah untuk:

- autentikasi dan profil pengguna;
- preferensi dan consent memori AI;
- tujuan dan jurnal/refleksi;
- sesi audio;
- ringkasan memori companion;
- ekspor dan penghapusan data.

Kunci API dan service-role key tidak boleh disimpan di aplikasi web. Gunakan backend atau Edge Function dengan autentikasi dan otorisasi yang sesuai.

## Integrasi AI

Companion dapat dikembangkan menjadi beberapa agent: guide, journal summary, safety check, dan content/license check. Setiap agent harus membatasi akses data sesuai consent pengguna. Companion bukan diagnosis atau pengganti tenaga profesional.
