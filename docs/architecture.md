# Arsitektur Swara Kesadaran

## Struktur repository

```text
apps/
  web/                 # PWA mandiri, sumber template/CSS/JS, aset original
  api/                 # Express + Supabase + companion AI + tes runtime
deploy/                # Bundle text-only untuk Vercel static + serverless function
content/               # Draft literasi, schema, dan Content License Vault
supabase/migrations/   # Baseline SQL untuk review; tidak otomatis diterapkan
docs/                  # Arsitektur, privasi, safety, lisensi, dan gate rilis
scripts/               # Pembangun bundle deploy
```

## Frontend

- `apps/web/index.html` adalah build mandiri dengan CSS/JS inline agar preview tetap bekerja tanpa network.
- `template.html`, `app.js`, dan `styles.css` adalah sumber yang diedit; `build.py` membangun ulang HTML.
- Data inti bersifat local-first. Mode akun opsional menggunakan Supabase Auth REST dan `sessionStorage` untuk sesi tab.
- Manifest dan service worker hanya menyimpan shell statis; API dan data pengguna tidak dicache.

## Backend

`apps/api/server.js` mengekspor `createApp()` dan hanya memanggil `listen()` saat dijalankan langsung. Endpoint mencakup profil/consent, goals, journal, sessions, affirmations (termasuk penghapusan per key), companion memory/chat, export, dan deletion. Autentikasi bearer diverifikasi melalui Supabase Auth; client Supabase memakai token pengguna sehingga RLS tetap berlaku.

Keamanan dasar mencakup validasi input, body limit, security headers, CORS allowlist opsional, rate limit sederhana, penolakan service-role-looking key, dan error tanpa detail internal. Rate limit in-memory perlu diganti/dilengkapi dengan solusi terdistribusi untuk skala produksi.

## Integrasi AI dan agen

Backend mendukung provider kompatibel Chat Completions melalui environment variable. Fallback demo tersedia ketika AI tidak dikonfigurasi. Memori hanya dikirim dengan consent dan hanya dari ringkasan `companion_memory`; jurnal mentah tidak dikirim. Mode `agentMode: "multi"` menjalankan safety classifier sebelum guide agent; mode `single` tetap tersedia. Frontend menyediakan voice companion melalui Web Speech API dengan prioritas suara Indonesia perangkat. Rencana pengembangan lebih lanjut untuk visi penuh mencakup journal summary dan content/license check sebagai agen terpisah, masing-masing dengan akses data sesuai consent; provider AI sungguhan dan uji voice end-to-end masih menjadi gate rilis.

## Deployment

`scripts/build_deploy.py` menghasilkan `deploy/` dengan frontend statis, fungsi catch-all `api/[...path].js`, dependensi root, dan konfigurasi header. Bundle tidak memuat biner, `.env`, atau service-role key. Deployment produksi memerlukan konfigurasi environment di Vercel dan persetujuan rilis.

Fase rilis saat ini adalah Web App/PWA; APK/Android/Play Store ditunda sesuai `docs/release-scope.md` dan tidak menjadi gate untuk bundle web.
