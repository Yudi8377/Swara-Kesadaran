# Swara Kesadaran API

Backend Node.js/Express + Supabase untuk aplikasi Swara Kesadaran. Backend memverifikasi access token pengguna, memakai client Supabase dengan token tersebut sehingga RLS tetap berlaku, dan tidak menggunakan service-role key.

## Setup lokal

```bash
cd apps/api
cp .env.example .env
# Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY secara lokal.
npm install
npm test
SERVE_WEB=true npm start
```

Server listen pada `0.0.0.0:4000`. Dengan `SERVE_WEB=true`, frontend dari `apps/web` disajikan pada origin yang sama. Health check: `GET /api/health`; konfigurasi publik browser: `GET /api/config`.

## Autentikasi

Gunakan access token user Supabase dalam header:

```text
Authorization: Bearer <user-access-token>
```

Frontend opsional menggunakan Supabase Auth REST dan menyimpan sesi hanya di `sessionStorage` tab. Jangan menyimpan token di `localStorage`, repository, chat, atau URL. Backend menolak key yang terlihat seperti service-role dan tidak pernah mengembalikan AI key melalui `/api/config`.

## Endpoint

- `GET /api/health`, `GET /api/config` — publik; tidak berisi kredensial rahasia.
- `GET /api/me`
- `PATCH /api/me/consent` — mengatur `ai_memory_consent`.
- `GET|POST /api/goals`; `PATCH|DELETE /api/goals/:id`.
- `GET|POST /api/journal`; `PATCH|DELETE /api/journal/:id`.
- `GET|POST /api/sessions`; `PATCH|DELETE /api/sessions/:id`. Kind yang kompatibel: `relaksasi`, `fokus`, `istirahat`, dan `netral`.
- `GET|POST /api/affirmations`; `DELETE /api/affirmations/:key`. Riwayat completion diambil dengan limit 500 agar lebih dari 200 item tetap tersedia.
- `GET|POST /api/companion/memory`; `DELETE /api/companion/memory/:id` — wajib `ai_memory_consent = true`.
- `POST /api/companion/chat` — companion dengan fallback demo.
- `GET /api/me/export` — ekspor data pengguna.
- `DELETE /api/me/data` — hapus data aplikasi pengguna; akun autentikasi tetap dipertahankan.

## Konfigurasi AI

Isi `AI_API_URL`, `AI_API_KEY`, dan `AI_MODEL` pada environment yang aman. Endpoint mendukung provider kompatibel Chat Completions. Jika ketiganya kosong, companion memakai mode `demo`; konfigurasi parsial ditandai `misconfigured`. `AI_ALLOWED_HOSTS` opsional membatasi hostname provider. URL AI harus HTTPS (kecuali localhost untuk pengujian) dan tidak boleh memuat kredensial.

Memori hanya dikirim ketika request memiliki `includeMemory: true` dan pengguna telah memberi consent. Backend hanya mengambil ringkasan dari tabel `companion_memory`; catatan jurnal mentah tidak dikirim. Chat mentah tidak disimpan oleh endpoint. Request dapat memilih `agentMode: "multi"` untuk menjalankan safety classifier sebelum guide agent; mode default `single` tetap tersedia. Indikator krisis lokal langsung eskalasi ke respons bantuan darurat pada kedua mode tanpa menunggu provider. Untuk produksi, tambahkan monitoring, quota provider, dan review kebijakan privasi provider.

## Keamanan dan pengujian

- Validasi input, body limit 32 kB, security headers, CORS allowlist opsional, dan rate limit sederhana.
- Error database/provider tidak mengembalikan detail internal atau kredensial.
- `npm test` menjalankan **14 tes runtime** dengan Supabase/AI mock, termasuk multi-agent, eskalasi krisis lokal, validasi `sleep_hours`, aktivasi goal, dan penghapusan goal/affirmasi yang ter-scope user; tes tidak membuat pengguna, mengubah database, atau memanggil provider sungguhan.
- Uji browser dapat dijalankan dengan Playwright setelah server lokal berjalan; lihat `docs/runtime-testing.md`.

## Deployment Vercel

Paket siap-deploy ada di `deploy/`. Ia berisi frontend statis, fungsi catch-all `api/[...path].js`, dan dependensi root. Tidak ada file biner atau `.env` di bundle. Konfigurasikan environment variable di dashboard Vercel, bukan di repository:

```text
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
AI_API_URL / AI_API_KEY / AI_MODEL / AI_ALLOWED_HOSTS (opsional)
CORS_ORIGIN (jika frontend dan API dipisahkan)
```

Deployment produksi hanya dilakukan setelah review rilis dan persetujuan pemilik produk. Jangan deploy service-role key atau isi workspace yang bersifat rahasia.
