# Production readiness — Swara Kesadaran

## Status saat ini

Proyek telah memiliki paket terintegrasi dan lulus tes lokal, tetapi **belum layak dinyatakan siap live komersial**. Deployment produksi belum dilakukan. Scope yang dipilih adalah visi penuh dengan target project Vercel baru; konten yang bersifat rahasia tidak boleh dipublikasikan tanpa persetujuan rilis yang eksplisit.

**Scope fase web adalah Web App/PWA. Play Store ditunda untuk rilis awal.** Wrapper WebView Android untuk GitHub Releases disiapkan sebagai artefak native terpisah setelah keputusan pengguna; build/upload-nya tidak otomatis menyetujui publikasi. Detail keputusan tersedia di `docs/release-scope.md`; penundaan Play Store tidak menghapus gate produksi web.

## Gate teknis

- [x] Instal dependensi npm dan jalankan backend secara lokal.
- [x] Lulus 13/13 tes API pada source dan bundle deploy dengan Supabase/AI mock.
- [x] Lulus browser smoke test desktop dan mobile pada sumber dan bundle deploy.
- [x] Lulus integrasi frontend–backend dengan Auth/API mock, termasuk pencegahan regresi URL API ganda.
- [x] Lulus audit aksesibilitas terarah dan PWA offline shell; audit bukan sertifikasi WCAG penuh.
- [x] Verifikasi read-only schema/RLS Supabase; tidak ada migration baru yang diterapkan.
- [ ] Uji autentikasi Supabase end-to-end dengan akun uji yang disetujui.
- [ ] Konfigurasikan provider AI melalui environment variable yang aman dan uji mode `ai` sungguhan.
- [ ] Uji fallback mode `demo` pada deployment target.
- [ ] Rapikan/documentasikan migration baseline Supabase tanpa menjalankan perubahan yang belum disetujui.
- [ ] Uji keamanan produksi, rate limiting terdistribusi, privasi, audit WCAG menyeluruh dengan alat/reviewer aksesibilitas, dan kompatibilitas browser/HP.
- [x] Implementasikan mode multi-agent safety→guide dengan tes mock dan voice companion berbasis Web Speech API.
- [x] Lulus regression eskalasi krisis lokal pada mode single/misconfigured dan regression escaping attribute konten.
- [x] Perbaiki sinkronisasi penghapusan niat, goal nonaktif, aktivasi ulang goal, dan pembatalan affirmasi beserta regression test ter-scope user.
- [x] Tambahkan validasi pembaruan `sleep_hours` pada jurnal serta uji regressi API.
- [ ] Uji provider AI dan voice companion end-to-end pada perangkat target; lengkapi agen journal summary/content-license jika diperlukan untuk visi penuh.

## Gate konten dan budaya

- [ ] Review budaya oleh reviewer yang berkualifikasi untuk seluruh draft di `content/drafts.json`; dokumentasi pemeriksaan dokumen tersedia di `docs/source-review.md`.
- [ ] Verifikasi sumber primer, konteks, hak/izin, dan review budaya untuk draft Primbon Jawa; Primbon Bali/daerah lain tetap pending. Tidak ada konten primbon yang diaktifkan untuk affirmasi publik.
- [ ] Verifikasi lisensi untuk kutipan langsung dan audio/media pihak ketiga.
- [ ] Review orisinalitas dan lisensi repository untuk audio original, kartu afirmasi, dan refleksi.
- [ ] Review budaya/orisinalitas untuk preset pentatonik Nusantara original; preset tersebut adalah inspirasi Web Audio, bukan rekaman atau musik adat.

## Gate komersial

- [x] Siapkan draf Privacy Policy dan Terms of Service serta disclaimer layanan.
- [ ] Review hukum, kepatuhan privasi, lisensi usaha, dan kontak dukungan resmi.
- [ ] Siapkan kebijakan retensi provider AI/Supabase dan proses penghapusan akun.
- [ ] Siapkan dukungan pengguna dan penanganan kondisi darurat.
- [ ] Lakukan uji produksi dan persetujuan rilis oleh pemilik produk.

## Deployment dan kredensial

Project Vercel **`swara-kesadaran` telah dibuat kosong**; status terakhir yang diperiksa adalah `live: false` dan `latestDeployments: []`. Tidak ada file, environment variable, domain, atau deployment yang diupload. Bundle text-only tersedia di `deploy/`. Deployment berikutnya memerlukan persetujuan publikasi serta konfigurasi environment yang aman. Jangan menyimpan kunci AI atau service-role key di repository atau chat. Gunakan publishable key untuk konfigurasi browser; jika legacy service-role key pernah terekspos, rotasi melalui dashboard Supabase.
