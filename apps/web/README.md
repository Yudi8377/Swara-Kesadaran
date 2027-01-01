# Web prototype

Buka `index.html` melalui server lokal:

```bash
cd apps/web
python3 -m http.server 3000 --bind 0.0.0.0
```

Prototipe saat ini berjalan offline dengan `localStorage`. `api-client.js` adalah referensi untuk integrasi backend di masa depan dan belum dimuat oleh halaman utama. Jangan menyimpan access token di browser atau repository.
