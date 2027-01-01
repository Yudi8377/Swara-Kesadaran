# Konten Literasi Lintas Tradisi

`literasi.schema.json` adalah skema untuk entri literasi, affirmasi, atribusi, audio, dan status review. `license_vault.json` dan `license_vault.schema.json` menyimpan inventaris read-only untuk lisensi, atribusi, review, dan penggunaan komersial.

Belum ada entri tradisi spesifik yang diaktifkan untuk affirmasi publik. `drafts.json` berisi enam draft paraphrase: lima untuk Islam, Buddha, Hindu, Kristen, dan Taoisme/Tiongkok dengan `needs_cultural_review`, serta satu draft Primbon Jawa dengan `needs_source_review`. Draft ditampilkan hanya sebagai antrian kurasi read-only di aplikasi dan **tidak memiliki field `affirmation`**. Schema mewajibkan field affirmasi hanya untuk `universal_original_reflection`.

Jenis konten yang didukung:

- `paraphrase_with_source`: ringkasan/paraphrase dengan rujukan; bukan affirmasi publik sebelum review dan persetujuan terpisah.
- `direct_quote_with_permission`: kutipan langsung hanya setelah hak, konteks, lisensi, atribusi, dan izin diverifikasi.
- `universal_original_reflection`: refleksi original tanpa mengutip kitab secara langsung; hanya jenis ini yang disetujui untuk affirmasi publik.

Setiap entri baru harus melalui verifikasi sumber, konteks budaya, hak kutipan, lisensi, dan review sebelum publikasi. Draft Primbon Jawa telah ditambahkan sebagai read-only dengan rujukan Javanologi UNS; verifikasi naskah primer, konteks lokal, hak/izin, dan reviewer masih diperlukan. Primbon Bali dan daerah lain belum memiliki entri. Media eksternal tidak disertakan sampai lisensi dan izin kreator diverifikasi.
