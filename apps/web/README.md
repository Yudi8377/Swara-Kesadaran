# Web prototype

Buka `index.html` melalui server lokal:

```bash
cd apps/web
python3 -m http.server 3000 --bind 0.0.0.0
```

Prototipe saat ini berjalan offline dengan `localStorage`. Fitur **Kebun Ingatan** menampilkan bunga dari catatan refleksi dan bintang dari afirmasi yang dilakukan. Tersedia juga **Ritual Reset Rumah & Usaha** dan modul **Literasi Lintas Tradisi** dengan mode atribusi lengkap, opsional, dan universal. Konten tradisi spesifik masih menunggu verifikasi sumber dan review. Modul ini juga menampilkan antrian **Draft kurasi** read-only dengan label “belum dipublikasikan” dan tautan rujukan. `api-client.js` adalah referensi untuk integrasi backend di masa depan dan belum dimuat oleh halaman utama. Jangan menyimpan access token di browser atau repository.
