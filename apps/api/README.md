# Swara Kesadaran API

Skeleton backend Node.js 18+/Express dengan Supabase. Backend ini belum terhubung ke model AI.

## Setup

```bash
cd apps/api
cp .env.example .env
# Isi SUPABASE_URL dan SUPABASE_ANON_KEY pada .env
npm install
npm start
```

Server listen pada `0.0.0.0:4000`. Health check: `GET /api/health`.

## Autentikasi

Gunakan Supabase access token user dalam header:

```text
Authorization: Bearer <user-access-token>
```

Backend memverifikasi token melalui Supabase Auth, lalu membuat client Supabase dengan token user tersebut sehingga RLS tetap berlaku. Jangan gunakan service-role key di aplikasi web atau repository.

## Endpoint awal

- `GET /api/me`
- `PATCH /api/me/consent` — mengatur `ai_memory_consent`
- `GET|POST /api/goals`
- `PATCH|DELETE /api/goals/:id`
- `GET|POST /api/journal`
- `GET|POST /api/sessions`
- `GET|POST /api/companion/memory` — wajib `ai_memory_consent = true`

Endpoint chat/model AI akan ditambahkan setelah integrasi model dan kebijakan privasi disetujui.
