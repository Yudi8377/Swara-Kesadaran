# Scope rilis — Swara Kesadaran

Tanggal keputusan: **2027-01-01**.

## Fase saat ini

- Fokus rilis web adalah **Web App/PWA** dan integrasi manual ke repository yang disetujui.
- Keputusan native terpisah pada 2027-01-01 menyetujui **preparasi wrapper WebView Android untuk GitHub Releases** sebagai artefak lokal; ini tidak otomatis menyetujui publikasi atau upload.
- Target deployment yang telah dipilih sebelumnya tetap project Vercel baru, tetapi **tidak ada deployment publik tanpa persetujuan rilis eksplisit**.
- Visi fitur penuh tetap menjadi acuan: literasi lintas tradisi, Nusantara/Primbon dengan review yang sesuai, afirmasi original (300 teks/25 per kategori), jurnal, companion, 12 ambient original dengan melodi generative dan binaural pelan, serta bimbingan suara perangkat dengan jeda 2,5 detik dan musik konteks kategori.
- Narration affirmasi saat ini memakai Web Speech API perangkat dengan sapaan personal, pemecahan klausa, urutan napas → aksi kecil → afirmasi, jeda 2,5 detik di antara frasa/langkah, serta rate/pitch/volume **0,72/0,78/0,55** untuk suara lebih lembut, bukan rekaman atau konfigurasi AI/TTS baru. Kualitas suara natural/berbisik bergantung pada perangkat; provider AI/TTS end-to-end tetap memerlukan konfigurasi dan pengujian yang disetujui.
- Konten proyek yang bersifat rahasia tidak boleh dipublikasikan hanya karena pekerjaan lokal berlanjut.

## APK dan Play Store

**APK/Play Store tetap ditunda untuk rilis awal** (`apk_playstore_release=deferred`). Keputusan native terpisah hanya menyetujui preparasi wrapper WebView untuk GitHub Releases:

1. Wrapper native boleh dibangun dan diuji sebagai artefak terpisah, bukan dicampur sebagai deliverable web.
2. APK debug bukan release produksi. GitHub Release memerlukan APK yang di-sign, diverifikasi, serta persetujuan publikasi eksplisit.
3. Jangan menandatangani, mengunggah, atau mendaftar APK ke Play Store.
4. APK bukan gate untuk paket Web App/PWA atau bundle manual saat ini.

Penundaan Play Store ini tidak menghapus gate keamanan, privasi, budaya, lisensi, hukum, atau persetujuan publikasi untuk web maupun wrapper native.

## Pembagian pekerjaan

| Pekerjaan | Status fase ini |
| --- | --- |
| Web/PWA lokal, tes, dokumentasi, dan paket manual | Lanjut |
| Wrapper WebView Android untuk GitHub Releases | Disiapkan lokal; signing/upload menunggu persetujuan dan akses |
| Deployment Vercel publik | Menunggu persetujuan rilis eksplisit |
| APK/build/signing/upload Play Store | Ditunda |
| Review budaya, hukum, lisensi, dan keamanan produksi | Masih diperlukan sebelum komersial |
| Supabase/Auth/AI provider/TTS end-to-end | Masih memerlukan konfigurasi dan pengujian yang disetujui |
