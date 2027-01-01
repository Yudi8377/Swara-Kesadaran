# Swara Kesadaran

Paket kerja untuk integrasi manual ke repository GitHub `Swara-Kesadaran`. Nama companion: **SwarA**. Tagline: *Suara, afirmasi, dan refleksi untuk kesadaran harian.*

**Scope fase web: Web App/PWA.** Play Store ditunda; wrapper WebView Android untuk GitHub Releases disiapkan sebagai artefak native terpisah dan bukan bagian dari deliverable web. Lihat `docs/release-scope.md`.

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
apps/web/test_ui.py                         # Smoke browser + katalog/kejutan
apps/web/test_remote_ui.py                  # Integrasi browser Auth/API mock
apps/web/test_accessibility.py              # Audit aksesibilitas terarah
apps/web/test_offline.py                    # Uji PWA offline shell
apps/web/test_narration.py                  # Uji jeda, intonasi, musik konteks, dan pembatalan suara mock
apps/web/test_audio.py                      # Render offline musik original + binaural stereo
apps/api/.env.example                       # Konfigurasi tanpa kredensial
deploy/                                     # Bundle text-only untuk Vercel
content/universal.json                      # Empat refleksi universal original disetujui
content/drafts.json                         # Enam draft paraphrase read-only, termasuk Primbon Jawa
content/literasi.schema.json                # Skema konten/atribusi/audio/review
content/affirmations.json                   # 300 afirmasi original: 25 untuk 12 kategori
content/audio_catalog.json                  # 12 ambient original Web Audio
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
- Afirmasi original universal dengan tiga mode atribusi, aksi nyata, dan **25 afirmasi untuk setiap 12 kategori** (300 teks unik; ID lama tetap dipertahankan).
- Bimbingan affirmasi SwarA dimulai dengan sapaan personal, lalu napas dan aksi kecil, serta mengulangi afirmasi di akhir dengan **jeda 2,5 detik di antara frasa/klausa dan langkah**. Rate, pitch, dan volume narasi diturunkan menjadi **0,72 / 0,78 / 0,55** untuk suara yang lebih pelan; musik original sesuai kategori juga dibuat lebih rendah. Rekomendasi default memakai suara lokal Indonesia terbaik yang terdeteksi. Kualitas natural/berbisik bergantung pada suara perangkat. Ini bukan rekaman atau konfigurasi AI/TTS baru; teks tetap tersedia jika suara tidak tersedia.
- Literasi lintas tradisi: empat refleksi universal original disetujui; enam paraphrase tetap read-only—lima dengan `needs_cultural_review` dan satu Primbon Jawa dengan `needs_source_review`—tanpa affirmasi publik.
- Jurnal refleksi lokal, ekspor, dan penghapusan data.
- Sound & Breath Studio: **12 ambient original buatan Web Audio**, masing-masing tersedia untuk relaksasi, fokus, dan istirahat; melodi generative original dengan binaural stereo pelan di bawah musik, mode binaural saja, preset pentatonik Nusantara original (inspirasi, bukan rekaman adat), preset frekuensi, volume rendah, dan durasi otomatis. Katalog dapat difilter dan dipilih dari setiap kartu sesi. Ini bukan hipnoterapi/terapi medis dan tidak menjanjikan perubahan gelombang otak atau penyembuhan.
- Kejutan SwarA di beranda: afirmasi dan ambient acak yang dapat diganti, dibimbing suaranya, atau dibuka di studio tanpa pemutaran otomatis.
- SwarA companion: fallback offline rule-based; backend AI opsional melalui provider kompatibel Chat Completions. Mode multi-agent opsional menjalankan safety classifier lalu guide agent. Voice companion memakai Web Speech API dengan prioritas suara Indonesia perangkat. Memori hanya digunakan dengan consent dan hanya ringkasan `companion_memory`, bukan jurnal mentah.
- Backend: autentikasi bearer, RLS, validasi, security headers, CORS allowlist opsional, rate limit, export/delete data.

## Pengujian yang sudah dilakukan

- `npm test` di `apps/api` dan bundle `deploy/`: **14/14 lulus** dengan Supabase/AI mock, termasuk 300 riwayat affirmasi (limit 500), sesi `netral`, multi-agent safety→guide, eskalasi krisis lokal, validasi body, validasi `sleep_hours`, aktivasi goal, dan penghapusan goal/affirmasi yang ter-scope user.
- Browser Playwright/Chromium: navigasi, modal, jurnal, companion, Web Audio, 300 affirmasi/25 per kategori, 12 preset audio, filter, reset, kejutan, literasi, dan privasi lulus tanpa error console.
- `test_narration.py`: rate/volume/pitch, bahasa `id-ID`, urutan langkah, jeda 2,5 detik, musik konteks, dan pembatalan callback suara lulus dengan speech engine mock.
- `test_audio.py`: render offline membuktikan melodi original non-senyap dan binaural stereo memiliki perbedaan kanal; pemetaan musik kategori juga lulus.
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
