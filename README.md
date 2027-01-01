# Swara Kesadaran

Paket kerja untuk integrasi manual ke repository GitHub `Swara-Kesadaran`. Nama companion: **SwarA**. Tagline: *Suara, afirmasi, dan refleksi untuk kesadaran harian.*

**Scope fase ini: Web App/PWA.** APK/Android/Play Store ditunda untuk rilis awal dan bukan bagian dari deliverable web saat ini; lihat `docs/release-scope.md`.

## Isi paket utama

```text
index.html                                  # Salinan build untuk entry point repository
manifest.webmanifest / icon.svg / sw.js     # Salinan PWA agar referensi root valid
privacy.html / terms.html                   # Salinan dokumen agar tautan root valid
apps/web/index.html                         # PWA mandiri, CSS/JS inline untuk preview
apps/web/template.html                      # Template sumber frontend
apps/web/app.js / styles.css                # Sumber frontend yang dapat diedit
apps/web/manifest.webmanifest / sw.js       # PWA dan offline shell
apps/web/privacy.html / terms.html          # Draf dokumen operasional
apps/web/assets/                            # Kartu afirmasi HP/cetak
apps/api/server.js                          # Backend Express + Supabase + companion AI
apps/api/test/app.test.js                   # Tes runtime API dengan mock
apps/web/test_remote_ui.py                  # Integrasi browser Auth/API mock
apps/web/test_accessibility.py              # Audit aksesibilitas terarah
apps/web/test_offline.py                    # Uji PWA offline shell
apps/api/.env.example                       # Konfigurasi tanpa kredensial
deploy/                                     # Bundle text-only untuk Vercel
content/universal.json                      # Empat refleksi universal original disetujui
content/drafts.json                         # Enam draft paraphrase read-only, termasuk Primbon Jawa
content/literasi.schema.json                # Skema konten/atribusi/audio/review
content/license_vault.json                  # Inventaris lisensi/review read-only
supabase/migrations/001_initial_schema.sql  # Baseline SQL untuk ditinjau
docs/                                       # Arsitektur, privasi, safety, lisensi, sumber, rilis
scripts/build_deploy.py                     # Pembangun bundle deploy
```

## Menjalankan aplikasi lokal

Frontend mandiri dapat dibuka melalui server statis:

```bash
cd apps/web
python3 -m http.server 3000 --bind 0.0.0.0
```

Atau jalankan frontend dan API pada origin yang sama:

```bash
cd apps/api
cp .env.example .env
# Isi konfigurasi Supabase secara lokal; jangan gunakan service-role key.
npm install
npm test
SERVE_WEB=true npm start
```

Buka `http://localhost:4000`. Mode lokal tetap tersedia tanpa akun. Mode akun opsional menggunakan Supabase Auth REST dan `sessionStorage` untuk sesi; token tidak disimpan di `localStorage`.

## Fitur yang tersedia

- Beranda, Memory Garden, niat harian, Ritual Reset Rumah & Usaha, dan latihan napas.
- Afirmasi original universal dengan tiga mode atribusi dan aksi nyata.
- Literasi lintas tradisi: empat refleksi universal original disetujui; enam paraphrase tetap read-only—lima dengan `needs_cultural_review` dan satu Primbon Jawa dengan `needs_source_review`—tanpa affirmasi publik.
- Jurnal refleksi lokal, ekspor, dan penghapusan data.
- Sound & Breath Studio: ambient original buatan Web Audio, preset pentatonik Nusantara original (inspirasi, bukan rekaman adat), preset frekuensi, volume rendah, dan durasi otomatis. Ini bukan hipnoterapi/terapi medis dan tidak menjanjikan perubahan gelombang otak atau penyembuhan.
- SwarA companion: fallback offline rule-based; backend AI opsional melalui provider kompatibel Chat Completions. Mode multi-agent opsional menjalankan safety classifier lalu guide agent. Voice companion memakai Web Speech API dengan prioritas suara Indonesia perangkat. Memori hanya digunakan dengan consent dan hanya ringkasan `companion_memory`, bukan jurnal mentah.
- Backend: autentikasi bearer, RLS, validasi, security headers, CORS allowlist opsional, rate limit, export/delete data.

## Pengujian yang sudah dilakukan

- `npm test` di `apps/api` dan bundle `deploy/`: **13/13 lulus** dengan Supabase/AI mock, termasuk multi-agent safety→guide, eskalasi krisis lokal, validasi body, validasi `sleep_hours`, aktivasi goal, dan penghapusan goal/affirmasi yang ter-scope user.
- Browser Playwright/Chromium: navigasi, modal, jurnal, companion, Web Audio, reset, literasi, dan privasi lulus tanpa error console.
- Integrasi browser dengan Auth/API mock lulus untuk consent, chat multi-agent, jurnal, tujuan, afirmasi, audio, dan penghapusan data; pengosongan niat dan pembatalan affirmasi ikut diverifikasi.
- Audit aksesibilitas terarah lulus untuk nama field, dialog, focus trap, pengembalian fokus, navigasi mobile, dan overflow; PWA offline shell lulus tanpa cache API.
- Static checks: HTML ID/referensi, JavaScript syntax, JSON, SVG, dan bundle deploy.
- Supabase read-only inspection: 6 tabel, 24 policies, 3 triggers, RLS aktif; tidak ada perubahan skema pada pemeriksaan ini.

Tes mock dan browser tidak menggantikan uji autentikasi Supabase end-to-end, provider AI sungguhan, keamanan produksi, review budaya, lisensi, atau review hukum.

## Bundle Vercel

Bangun ulang setelah mengedit sumber:

```bash
python3 apps/web/build.py
python3 scripts/build_deploy.py
cd deploy && npm install && npm test
```

`deploy/` hanya berisi file teks dan tidak memuat `.env`, service-role key, atau aset biner. Konfigurasikan environment variable melalui dashboard Vercel. Deployment produksi belum dilakukan dan memerlukan persetujuan rilis serta gate di `docs/production-readiness.md`.

## Unggah manual ke GitHub

1. Ekstrak paket ZIP atau salin folder proyek ke repository `Swara-Kesadaran`.
2. Pertahankan struktur folder dan jangan mengunggah `.env`, token, password, service-role key, atau data pengguna.
3. Tinjau `supabase/migrations/001_initial_schema.sql` sebelum menjalankannya; migration history saat ini kosong karena skema dibuat manual.
4. Gunakan `deploy/` sebagai referensi struktur deployment atau integrasikan sumber ke pipeline Git yang disetujui.

## Catatan komersial

Tambahkan lisensi repository sesuai keinginan Anda. Video/musik eksternal belum disertakan. Lisensi, atribusi, izin kreator, review budaya, privasi, dan review hukum harus diverifikasi sebelum redistribusi atau penggunaan komersial. Halaman privasi/terms dalam paket berstatus draf operasional.
