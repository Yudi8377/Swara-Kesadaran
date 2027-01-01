# Privasi dan memori

## Mode lokal

- Data niat, jurnal, progres afirmasi, pengaturan audio, dan preferensi disimpan di `localStorage` browser.
- Token sesi akun, jika digunakan, disimpan hanya di `sessionStorage` tab; tidak dimasukkan ke penyimpanan data lokal.
- Chat mentah disimpan hanya sementara dalam memori halaman dan tidak disimpan secara persisten di aplikasi. Saat dikirim, chat diproses backend/provider; retensi provider harus ditinjau secara terpisah.
- Pengguna dapat mengekspor dan menghapus data lokal.

## Mode akun/backend opsional

- Frontend dapat menggunakan Supabase Auth REST ketika backend mengembalikan konfigurasi publik. Backend memverifikasi bearer token dan memakai client Supabase pengguna sehingga RLS berlaku.
- Gunakan consent eksplisit sebelum menyimpan atau menggunakan memori AI.
- Data minimization: backend hanya mengambil ringkasan dari `companion_memory` untuk konteks AI; catatan jurnal mentah tidak dikirim ke provider.
- Sediakan ekspor dan penghapusan data melalui endpoint `/api/me/export` dan `/api/me/data`. Penghapusan data aplikasi tidak otomatis menghapus akun autentikasi. Koreksi data dapat diajukan melalui dukungan; belum ada UI koreksi penuh.
- Jangan melatih model dengan data pengguna tanpa persetujuan terpisah.
- Jangan menyimpan service-role key, token, password, atau AI key di repository, aplikasi web, chat, atau URL.

## Provider pihak ketiga

Supabase dan provider AI dapat memproses data sesuai kebijakan masing-masing. Review kebijakan provider, retensi, lokasi data, dan persetujuan pengguna masih menjadi gate sebelum peluncuran komersial. Tidak ada jaminan absolut kerahasiaan; gunakan perangkat dan kanal yang aman.

## Audit lokal 2027-01-01

- Browser test memverifikasi token akun hanya berada di `sessionStorage`, tidak di data `localStorage` aplikasi.
- Tes API mock memverifikasi jurnal mentah tidak dikirim ke provider AI; hanya ringkasan memori dengan consent yang digunakan.
- Tes PWA memverifikasi shell offline tanpa request API di cache.
- Masih terbuka: kebijakan retensi spesifik Supabase/provider AI, review hukum, kontak dukungan resmi, kebijakan anak, dan proses penghapusan akun autentikasi. Draf dokumen bukan nasihat hukum.
