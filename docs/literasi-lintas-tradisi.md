# Literasi Lintas Tradisi

## Tujuan

Menambahkan lapisan literasi dan afirmasi yang terinspirasi dari berbagai tradisi tanpa menghilangkan konteks, doktrin, atau hak cipta masing-masing sumber.

## Prinsip kurasi

1. Setiap entri tradisi spesifik memiliki sumber, referensi, konteks, dan status review.
2. Persamaan tema boleh dianalisis, tetapi perbedaan doktrin tidak boleh dihapus atau disamakan.
3. Ringkasan/paraphrase mencantumkan sumber yang dapat diverifikasi.
4. Kutipan langsung hanya digunakan bila hak, konteks, lisensi, atribusi, dan izin telah jelas.
5. Refleksi universal ditandai sebagai tulisan original Swara Kesadaran, bukan kutipan kitab.
6. Hanya refleksi universal original yang disetujui untuk affirmasi publik. Draft paraphrase tidak memiliki field affirmasi dan tetap read-only.
7. Atribusi dapat selalu ditampilkan, opsional, atau menggunakan mode universal sesuai pilihan pengguna.
8. Audio menggunakan synthesizer original di browser atau materi berlisensi. Frekuensi hanya diposisikan untuk relaksasi/fokus, bukan penyembuhan, hipnoterapi, atau regenerasi sel.
9. `content/license_vault.json` mencatat status original/draft/pending/excluded dan harus ditinjau sebelum distribusi komersial.

## Alur kerja

1. Pilih tradisi dan sumber primer/sekunder yang kredibel.
2. Verifikasi kutipan dan konteks dengan reviewer yang memahami tradisi tersebut.
3. Tulis ringkasan atau paraphrase dengan rujukan; jangan tambahkan affirmasi ke draft.
4. Setelah review, buat affirmasi original baru yang secara eksplisit disetujui untuk penggunaan publik, tanpa mengubah makna sumber.
5. Tentukan atribusi dan mode tampilan.
6. Catat lisensi, izin, reviewer, tanggal, dan status di License Vault.
7. Lakukan review budaya, bahasa, dan keamanan sebelum publikasi.

## Status saat ini

`content/drafts.json` memuat enam draft paraphrase: lima untuk Islam, Buddha, Hindu, Kristen, dan Taoisme/Tiongkok dengan `needs_cultural_review`, serta satu draft Primbon Jawa dengan `needs_source_review` berdasarkan rujukan Javanologi UNS. Semua ditampilkan hanya sebagai antrian kurasi read-only tanpa affirmasi. Empat refleksi universal original disetujui untuk affirmasi publik. Verifikasi naskah primer, konteks lokal, hak/izin, dan reviewer masih diperlukan untuk Primbon Jawa; Primbon Bali dan daerah lain tetap pending.

## Rujukan Primbon yang diperiksa

- Javanologi UNS, *Tradisi Jawa: Primbon* — https://javanologi.uns.ac.id/2022/10/17/javanologi-explore-tradisi-jawa-primbon/ . Digunakan hanya sebagai rujukan paraphrase draft `primbon-jawa-weton`; bukan kutipan langsung dan bukan persetujuan redistribusi.
- Katalog naskah Universitas Indonesia, *Primbon jawi* — https://lib.ui.ac.id/detail?id=20185753&lokasi=lokal . Metadata koleksi diperiksa; file digital memerlukan login dan tidak ada isi manuskrip yang disalin ke aplikasi.

Rincian pemeriksaan keenam draft, batas sumber, dan gate reviewer tersedia di `docs/source-review.md`. Status tetap read-only sampai review budaya, verifikasi primer, hak/izin, dan persetujuan rilis selesai.
