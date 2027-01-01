# Runtime testing

## Hasil pada sandbox Agent Mode

- Dependensi npm berhasil diinstal di `apps/api` dan bundle `deploy/`.
- `npm test` pada source dan bundle deploy: **14/14 tes API lulus** dengan Supabase/AI mock. Tes mencakup health/config, penolakan service-role-looking key, token wajib, fallback demo, consent memori, 300 riwayat affirmasi dengan limit 500, sesi `netral`, multi-agent safety→guide, eskalasi krisis lokal, validasi JSON dan `sleep_hours`, aktivasi goal, larangan mengirim jurnal mentah ke AI, dan penghapusan goal/affirmasi yang ter-scope user.
- Playwright/Chromium smoke test lulus pada server lokal terbaru, tanpa console/page error. Cakupan: navigasi, modal `hidden`, jurnal, companion, 300 affirmasi/25 per kategori, 12 preset audio, Web Audio, ritual/reset, kejutan SwarA, literasi, whitelist penyimpanan, goal nonaktif/terhapus, dan mode privasi lokal.
- `test_narration.py` lulus dengan speech engine mock: sapaan personal, pemecahan klausa, urutan napas → aksi → afirmasi, `id-ID`, rate/pitch/volume **0,72/0,78/0,55**, rekomendasi suara lokal, jeda 2,5 detik di antara frasa/langkah, musik konteks yang berhenti saat narasi dihentikan, dan pembatalan callback lama. Smoke audio juga memeriksa layer `music` dan `binaural` aktif lalu dibersihkan saat dihentikan.
- `test_audio.py` lulus dengan `OfflineAudioContext`: melodi original non-senyap, perbedaan kanal stereo binaural terverifikasi, dan pemetaan musik kategori benar. Render ini tidak menghasilkan suara melalui speaker.
- Integrasi frontend–backend mock lulus untuk Auth REST, consent, chat multi-agent, jurnal, tujuan, afirmasi, audio, dan penghapusan data. Tes juga menangkap dan mencegah regresi URL `/api/api/...`; token mock hanya ada di `sessionStorage`.
- Audit aksesibilitas terarah lulus: nama field pada semua view mobile, landmark, dialog, focus trap, pengembalian fokus, state navigasi, dan overflow. Ini bukan sertifikasi WCAG penuh.
- PWA offline test lulus: manifest/icon valid, shell dapat dimuat saat browser offline, cache tidak berisi request API, dan request API tidak dilayani dari cache.
- Entry point root ikut diuji dengan server statis sementara: manifest, icon, service worker, privacy, dan terms tersedia; PWA offline root juga lulus.
- Static checks lulus untuk HTML ID/referensi di root, `apps/web`, dan `deploy`, JavaScript syntax, JSON, SVG, manifest, dan sintaks fungsi Vercel.
- Supabase diperiksa hanya dengan query read-only: 6 tabel, 24 policies, 3 triggers, RLS aktif. Migration history kosong; tidak ada migration baru yang diterapkan.

Tes ini **belum** merupakan uji autentikasi Supabase end-to-end, panggilan provider AI sungguhan, uji keamanan produksi, review budaya, lisensi, atau review hukum.

## Ulangi tes API

```bash
cd apps/api
npm install
npm test
```

Tes menggunakan mock dan tidak membuat pengguna, mengubah database, atau memanggil provider sungguhan.

## Ulangi tes browser

Jalankan server lokal terlebih dahulu:

```bash
cd apps/api
SERVE_WEB=true PORT=4000 npm start
```

Lalu, dengan Playwright Python dan Chromium terpasang:

```bash
BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_ui.py
BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_remote_ui.py
BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_accessibility.py
BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_offline.py
BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_narration.py
```

`test_ui.py` menggunakan browser context baru dan tidak melakukan login atau penghapusan data. `test_remote_ui.py` memock Auth/API sehingga tidak membuat akun atau mengubah database; tes juga memverifikasi penghapusan niat dan affirmasi melalui endpoint yang sesuai. `test_accessibility.py` adalah regression test terarah, bukan audit WCAG lengkap. `test_offline.py` memakai service worker dan memutus jaringan browser hanya di context uji.

## Konfigurasi lokal

```bash
cd apps/api
cp .env.example .env
# Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY secara lokal.
npm install
SERVE_WEB=true npm start
```

Health check: `curl http://localhost:4000/api/health`.
Request protected tanpa token seharusnya mengembalikan `401` setelah Supabase dikonfigurasi. Jangan membagikan access token, service-role key, AI key, atau isi `.env`.

## Integrasi frontend/backend

Frontend mencoba `GET /api/config`. Jika backend mengembalikan mode `supabase`, panel akun dapat menggunakan Supabase Auth REST. Sesi disimpan hanya di `sessionStorage` tab; data inti tetap local-first. Backend memakai bearer token pengguna dan RLS. Jika frontend dan API dipisahkan, atur `CORS_ORIGIN` dengan origin yang tepat.

## Deployment

Bundle `deploy/` telah lulus instalasi dependensi, tes API, dan smoke test browser secara lokal. Deployment Vercel produksi belum dilakukan; lihat `docs/production-readiness.md`.
