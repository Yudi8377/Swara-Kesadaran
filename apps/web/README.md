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

Fitur utama: Memory Garden, niat harian, afirmasi original universal, Ritual Reset, jurnal lokal, Literasi Lintas Tradisi, Sound & Breath Studio dengan audio original Web Audio, preset pentatonik Nusantara original, dan preset frekuensi, companion SwarA, dan Privasi & data.

- Mode lokal menyimpan data non-sesi di `localStorage`.
- Mode akun opsional menggunakan Supabase Auth REST dan `sessionStorage` untuk token sesi tab; jangan menyimpan token di `localStorage` atau repository.
- Chat mentah tidak disimpan secara persisten. Backend AI hanya menggunakan ringkasan memori dengan consent; mode multi-agent opsional menjalankan safety classifier sebelum guide agent.
- Voice companion menggunakan Web Speech API dengan prioritas suara Indonesia perangkat; jika TTS/voice tidak tersedia, jawaban tetap dapat dibaca sebagai teks.
- Draft paraphrase di panel kurasi bersifat read-only dengan status `needs_cultural_review` atau `needs_source_review` (Primbon Jawa), dan tidak menampilkan affirmasi.
- Audio original bukan terapi medis/hipnoterapi dan tidak menjamin hasil.
- `manifest.webmanifest`, `icon.svg`, dan `sw.js` mendukung PWA/offline shell; API dan data pengguna tidak dicache.
- `privacy.html` dan `terms.html` adalah draf operasional yang memerlukan review hukum sebelum komersial.

Uji browser dengan Playwright dapat dilakukan setelah server berjalan; lihat `docs/runtime-testing.md` di root paket.
