# Privasi dan memori

## Prototipe saat ini

- Data demo disimpan di `localStorage` browser.
- Tidak ada pengiriman data ke server oleh prototipe.
- Toggle memori SwarA mengontrol apakah companion boleh menggunakan ringkasan refleksi lokal untuk menjawab.
- Pengguna dapat mengekspor dan menghapus data demo.

## Backend masa depan

- Gunakan consent eksplisit sebelum menyimpan memori AI.
- Terapkan data minimization: simpan ringkasan yang diperlukan, bukan chat mentah secara default.
- Gunakan autentikasi dan RLS agar pengguna hanya mengakses data sendiri.
- Sediakan ekspor, koreksi, dan penghapusan data.
- Jangan melatih model dengan data pengguna tanpa persetujuan terpisah.
- Jangan menyimpan service-role key, token, atau password di repository atau aplikasi web.
