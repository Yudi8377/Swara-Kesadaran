# Production readiness — Swara Kesadaran

## Status saat ini

Proyek masih dalam tahap pengembangan penuh. Belum layak dinyatakan siap live komersial.

## Gate teknis

- [ ] Jalankan backend dengan dependensi npm dan uji seluruh endpoint.
- [ ] Konfigurasikan provider AI melalui environment variable yang aman dan uji mode `ai`.
- [ ] Uji fallback mode `demo` tanpa kredensial AI.
- [ ] Verifikasi dan rapikan migration history Supabase.
- [ ] Integrasikan frontend dengan backend dan autentikasi Supabase Auth.
- [ ] Uji keamanan, rate limiting, privasi, aksesibilitas, dan kompatibilitas browser/HP.

## Gate konten dan budaya

- [ ] Review budaya untuk seluruh draft di `content/drafts.json`.
- [ ] Verifikasi sumber dan konteks primbon Nusantara dengan reviewer lokal.
- [ ] Verifikasi lisensi untuk kutipan langsung dan audio pihak ketiga.
- [ ] Produksi audio original atau peroleh lisensi yang sesuai.

## Gate komersial

- [ ] Siapkan Privacy Policy, Terms of Service, dan disclaimer layanan.
- [ ] Tinjau kewajiban hukum, perlindungan data, dan lisensi usaha.
- [ ] Siapkan dukungan pengguna dan penanganan kondisi darurat.
- [ ] Lakukan uji produksi dan persetujuan rilis oleh pemilik produk.

## Deployment

Belum ada project Vercel untuk Swara Kesadaran. Project baru hanya boleh dibuat/dideploy setelah gate teknis yang relevan lulus dan pemilik produk menyetujui target production. Jangan menyimpan kunci AI atau service-role key di repository atau chat.
