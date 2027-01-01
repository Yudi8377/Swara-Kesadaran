# Runtime testing

## Status di sandbox Agent Mode

Pemeriksaan statis berhasil untuk JavaScript web, JavaScript API, `package.json`, SQL, dan ZIP. Uji runtime API belum selesai karena dependensi npm (`express`, `cors`, `dotenv`, dan `@supabase/supabase-js`) tidak tersedia dan instalasi dependensi di sandbox gagal. Tidak ada token atau key yang diminta atau digunakan.

## Uji di lingkungan lokal

```bash
cd apps/api
cp .env.example .env
# Isi SUPABASE_URL dan SUPABASE_ANON_KEY secara lokal
npm install
npm start
```

Kemudian uji:

```bash
curl http://localhost:4000/api/health
curl -i http://localhost:4000/api/goals
```

Health check seharusnya mengembalikan status `ok`. Request protected tanpa token seharusnya mengembalikan `401` setelah konfigurasi Supabase diisi. Jangan membagikan access token, service-role key, atau isi `.env`.

## Integrasi frontend

`apps/web/api-client.js` adalah referensi client untuk integrasi backend di masa depan. Modul ini belum dimuat oleh prototipe offline. Gunakan access token dari Supabase Auth dan jangan menyimpannya di `localStorage`.
