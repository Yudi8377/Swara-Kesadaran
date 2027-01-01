# Swara Kesadaran web

`index.html` adalah build mandiri yang dapat dibuka melalui server lokal tanpa dependensi eksternal:

```bash
cd apps/web
python3 -m http.server 3000 --bind 0.0.0.0
```

Untuk mengedit, ubah `template.html`, `app.js`, dan `styles.css`, lalu jalankan:

```bash
python3 build.py
```

Fitur utama: Memory Garden, niat harian, 300 afirmasi original (25 per 12 kategori) dengan bimbingan suara ber-jeda 2,5 detik dan musik konteks kategori, Ritual Reset, jurnal lokal, Literasi Lintas Tradisi, Sound & Breath Studio dengan 12 ambient original, melodi generative Web Audio, binaural stereo pelan, dan preset frekuensi, kejutan SwarA, companion SwarA, dan Privasi & data.

- Mode lokal menyimpan data non-sesi di `localStorage`.
- Mode akun opsional menggunakan Supabase Auth REST dan `sessionStorage` untuk token sesi tab; jangan menyimpan token di `localStorage` atau repository.
- Chat mentah tidak disimpan secara persisten. Backend AI hanya menggunakan ringkasan memori dengan consent; mode multi-agent opsional menjalankan safety classifier sebelum guide agent.
- Voice companion dan bimbingan affirmasi menggunakan Web Speech API dengan prioritas suara Indonesia perangkat. Bimbingan affirmasi memecah frasa/klausa dengan jeda 2,5 detik di antara frasa/langkah, memakai rate/pitch/volume **0,72/0,78/0,55** untuk suara lebih lembut, dan musik original sesuai kategori yang diturunkan; rekomendasi default memakai suara lokal terbaik dan kualitas natural/berbisik bergantung pada perangkat. Jika TTS/voice tidak tersedia, jawaban dan langkah tetap dapat dibaca sebagai teks. Ini bukan konfigurasi AI/TTS baru atau rekaman.
- Draft paraphrase di panel kurasi bersifat read-only dengan status `needs_cultural_review` atau `needs_source_review` (Primbon Jawa), dan tidak menampilkan affirmasi.
- Audio original bukan terapi medis/hipnoterapi dan tidak menjamin hasil.
- `manifest.webmanifest`, `icon.svg`, dan `sw.js` mendukung PWA/offline shell; API dan data pengguna tidak dicache.
- `privacy.html` dan `terms.html` adalah draf operasional yang memerlukan review hukum sebelum komersial.

Uji browser dengan Playwright dapat dilakukan setelah server berjalan; lihat `docs/runtime-testing.md` di root paket.
