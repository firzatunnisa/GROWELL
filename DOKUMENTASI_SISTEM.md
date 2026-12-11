# Dokumentasi Perancangan Sistem & Pengujian Fungsional
## Skrining Risiko Stunting Balita - Puskesmas Ketaping (Kelompok 13)

Dokumen ini memuat spesifikasi teknis, aturan validasi, penetapan ambang batas (threshold), template kalimat penjelasan, dan hasil pengujian fungsional aplikasi berbasis web skrining stunting balita.

---

### 1. Aturan Validasi Input & Deteksi Data Tidak Lazim

Aplikasi menerapkan pemisahan antara **validasi fatal (kesalahan format)** yang memblokir proses dan **peringatan kelaziman data** yang tetap memproses skrining namun memberi peringatan kepada kader:

| Parameter | Tipe Validasi | Rentang Lazim | Tindakan Jika di Luar Batas |
|---|---|---|---|
| **Jenis Kelamin (`jk`)** | Wajib / Fatal | `L` atau `P` | Error HTTP 400 (*Pilih jenis kelamin balita*) |
| **Tanggal Lahir & Ukur** | Wajib / Fatal | Tanggal valid (ISO) | Error HTTP 400 jika `tgl_ukur < tgl_lahir` |
| **Berat Badan (`berat`)** | Wajib / Fatal | `> 0 kg` | Error HTTP 400 jika `berat <= 0` |
| **Berat Badan (Kelaziman)** | Peringatan | `1,5 – 35,0 kg` | Tampilkan peringatan oranye: *"Data tidak lazim, periksa ulang penimbangan. Hasil mungkin kurang akurat."* |
| **Berat Badan Sangat Rendah untuk Usia** | Peringatan | Minimal `2,0 kg` (usia 0–3 bln), `4,0 kg` (3–9 bln), `4,5 kg` (9–12 bln), `5,0 kg` (12–24 bln), `7,0 kg` (24–36 bln), `8,0 kg` (≥ 36 bln) | Peringatan *"Berat badan sangat rendah untuk usianya. Pastikan tidak ada salah catat atau salah timbang."* Ambang diturunkan dari berat minimum per kelompok usia pada data latih sehingga tidak menandai satu pun dari 12.194 pengukuran nyata. |
| **Usia Balita (Kelaziman)** | Peringatan | `0 – 60 bulan` | Peringatan jika usia balita di luar batas 5 tahun |
| **Berat Lahir (`bb_lahir`)** | Opsional / Peringatan | `1,0 – 6,0 kg` | Jika diisi di luar rentang: peringatan data tidak lazim. Jika kosong: diisi median data latih (`3,1 kg`) & tampilkan lencana *"Akurasi berkurang (data lahir tidak lengkap)"*. |
| **Panjang Lahir (`tb_lahir`)** | Opsional / Peringatan | `35,0 – 60,0 cm` | Jika diisi di luar rentang: peringatan data tidak lazim. Jika kosong: diisi median data latih (`49,0 cm`) & tampilkan lencana *"Akurasi berkurang"*. |

---

### 2. Batas Kategori Risiko & Rasionalisasi Bab 14 Notebook

Penetapan tingkat risiko diselaraskan dengan hasil analisis kurva Precision-Recall dan out-of-fold data latih pada Bab 14 notebook:

| Skor Risiko Model | Kategori Tampilan | Ikon & Warna | Dasar Ambang Batas (Threshold) | Tindak Lanjut untuk Kader Posyandu |
|---|---|---|---|---|
| **< 0,34** | **Risiko Rendah** | ℹ️ Hijau Lembut | Di bawah threshold target recall 80% (Bab 14: `0,3398`) | Belum terdeteksi berisiko oleh model. Model bisa melewatkan sebagian kasus, jadi tetap ukur tinggi badan rutin dan lanjutkan penimbangan bulanan. |
| **0,34 – 0,60** | **Perlu Dicek** | ⚠️ Kuning Oranye | Threshold target recall 80% (Bab 14: `0,3398`) | Ukur tinggi/panjang badan pada kunjungan posyandu berikutnya dan pantau kenaikan berat badan balita secara lebih intensif. |
| **≥ 0,60** | **Risiko Tinggi** | 🚨 Merah Terang | Threshold target recall 70% (Bab 14: `0,6043`) | Segera ukur tinggi/panjang badan balita dan rujuk ke tenaga kesehatan / Puskesmas untuk pemeriksaan status gizi dan penanganan lebih lanjut. |

> **Catatan Sensitivitas:** Pada data uji independen (*hold-out* 363 anak), threshold `0,34` menandai 60 anak (sekitar 1 dari 6 balita) dan berhasil menjaring 10 dari 16 kasus stunting aktual. Model masih melewatkan 6 kasus stunting karena tinggi badan tidak diukur saat penapisan awal.

---

### 3. Template Kalimat Ringkas Penjelasan Otomatis

Aplikasi secara otomatis merangkai satu kalimat naratif berbasis dua faktor pengaruh teratas (dari nilai SHAP) yang mudah dipahami kader:

- **Format Umum:**
  `"[Deskripsi Faktor 1], serta [Deskripsi Faktor 2]."`
- **Aturan Pemetaan Faktor:**
  - `Berat` (menaikkan risiko): *"Berat badan anak ({berat} kg) tergolong lebih rendah untuk usia {usia} bulan"*
  - `Berat` (menurunkan risiko): *"Berat badan anak ({berat} kg) tergolong cukup untuk usia {usia} bulan"*
  - `Delta_BB_per_Usia` (menaikkan): *"Kenaikan berat badan per bulan sejak lahir tergolong lambat ({laju} kg/bulan)"*
  - `Delta_BB_per_Usia` (menurunkan): *"Kenaikan berat badan per bulan sejak lahir tergolong baik ({laju} kg/bulan)"*
  - `Delta_BB` (menaikkan): *"Total kenaikan berat badan sejak lahir kecil ({delta} kg)"*
  - `Delta_BB` (menurunkan): *"Total kenaikan berat badan sejak lahir cukup besar ({delta} kg)"*
  - `BB_per_Usia`: *"Rasio berat badan terhadap usia tergolong rendah/cukup baik"*
  - `Rasio_BB`: *"Kelipatan berat badan dibanding saat lahir tercatat {rasio}×"* (disebut apa adanya tanpa penilaian "baik/sedikit", karena untuk input di luar rentang data latih arah SHAP dapat berlawanan dengan kondisi nyata balita)
  - `BB_per_TB_Lahir`: *"Berat badan saat ini relatif kurang proporsional / proporsional dibanding panjang lahirnya"*

---

### 4. Tabel Pengujian Fungsional Sistem (9 Skenario Uji)

Tabel berikut mencatat hasil pengujian fungsional aktual aplikasi menggunakan server backend Flask dan antarmuka React:

| No | Deskripsi Kasus Uji | Input Balita (JK, Usia, Berat, BB Lahir, TB Lahir) | Kondisi (Diasumsikan / Status Asli) | Hasil Skor & Kategori Aplikasi | Status Uji | Analisis / Temuan Pengujian |
|:--:|---|---|---|---|:--:|---|
| **1** | **Balita Risiko Tinggi**<br>(Pertumbuhan terhambat) | Laki-laki, 24 bulan, BB: 8,2 kg, BB Lahir: 2,8 kg, TB Lahir: 47 cm | Stunting (`TB/U < -2 SD`) | **Risiko Tinggi**<br>(Skor: **90,2%**) | **Sesuai** | Model mendeteksi laju kenaikan berat yang lambat (0,22 kg/bulan) dan berat badan rendah untuk usia 24 bulan. Rujukan terpicu. |
| **2** | **Balita Normal**<br>(Pertumbuhan ideal) | Perempuan, 18 bulan, BB: 10,8 kg, BB Lahir: 3,2 kg, TB Lahir: 49 cm | Normal (`TB/U ≥ -2 SD`) | **Risiko Rendah**<br>(Skor: **3,8%**) | **Sesuai** | Kenaikan berat 0,42 kg/bulan dan rasio BB/usia sangat optimal. Model tidak memberikan alarm palsu. |
| **3** | **Data Tidak Lazim**<br>(Anak 53 bulan BB 3 kg) | Laki-laki, 53 bulan, BB: 3,0 kg, BB Lahir: 3,0 kg, TB Lahir: 48 cm | Data salah timbang / tidak wajar | **Risiko Tinggi**<br>(Skor: **85,7%**) + *Peringatan Oranye* | **Sesuai** | Sistem tidak *crash*. Peringatan *"Data tidak lazim, periksa ulang penimbangan"* muncul di layar kader, hasil tetap dihitung. |
| **4** | **Data Kelahiran Kosong**<br>(Tanpa Buku KIA) | Perempuan, 30 bulan, BB: 9,5 kg, BB Lahir: *(kosong)*, TB Lahir: *(kosong)* | Stunting (`TB/U < -2 SD`) | **Risiko Rendah**<br>(Skor: **25,1%**) + *Lencana Akurasi Berkurang* | **Sesuai** | Nilai lahir diisi median (`3,1 kg` & `49 cm`). Muncul badge peringatan jelas bahwa akurasi berkurang karena ketiadaan Buku KIA. |
| **5** | **Balita Ambang Batas**<br>(Kategori Perlu Dicek) | Perempuan, 28 bulan, BB: 9,8 kg, BB Lahir: 2,9 kg, TB Lahir: 48 cm | Pendek (*Borderline*) | **Perlu Dicek**<br>(Skor: **44,2%**) | **Sesuai** | Skor berada di zona tengah (0,34–0,60). Menginstruksikan kader untuk mengukur TB pada kunjungan posyandu berikutnya. |
| **6** | **Kasus Salah Alarm**<br>(*False Positive*) | Perempuan, 28 bulan, BB: 9,5 kg, BB Lahir: 2,9 kg, TB Lahir: 48 cm | Normal (Anak kurus/mungil tapi tinggi badan normal) | **Perlu Dicek**<br>(Skor: **50,2%**) | **Tercatat Objektif** | **Salah Alarm:** Anak bertubuh kurus ditandai perlu dicek. Ini karakteristik wajar dari penapisan sensitif (lebih baik memeriksa anak sehat daripada melewatkan stunting). |
| **7** | **Kasus Terlewat**<br>(*False Negative*) | Laki-laki, 40 bulan, BB: 14,5 kg, BB Lahir: 3,3 kg, TB Lahir: 50 cm | Stunting (Anak pendek bertubuh gemuk) | **Risiko Rendah**<br>(Skor: **4,3%**) | **Tercatat Objektif** | **Kasus Terlewat:** Karena berat badannya tampak gemuk/cukup, model penimbangan tidak mendeteksi risiko. Membuktikan pentingnya catatan sensitivitas & pengukuran TB berkala. |
| **8** | **Data Hold-out**<br>(Anak nyata dari data uji) | Perempuan, 53 bulan 7 hari (lahir 09/06/2022, diukur 16/11/2026), BB: 11,4 kg, BB Lahir: 3,2 kg, TB Lahir: 50 cm | Stunting (status asli pada data) | **Risiko Tinggi**<br>(Skor: **92,6%**) | **Sesuai** | Skor aplikasi sama persis dengan skor notebook untuk anak yang sama (`0,926`). Membuktikan perhitungan fitur turunan di backend identik dengan notebook. |
| **9** | **Input Tidak Wajar**<br>(Bayi 11 bulan BB 3 kg) | Laki-laki, 11 bulan, BB: 3,0 kg, BB Lahir: 2,5 kg, TB Lahir: 40 cm | Data salah timbang / tidak wajar | **Risiko Tinggi**<br>(Skor: **76,8%**) + *Peringatan Oranye* | **Sesuai** | Berat 3,0 kg berada di bawah batas minimum kelompok usia 9–<12 bulan (4,5 kg) sehingga peringatan muncul. Kalimat faktor `Rasio_BB` disebut apa adanya ("tercatat 1,2×") tanpa penilaian. |

> **Catatan:** Kasus 1–7 dan 9 adalah profil rancangan tim, sehingga kolom *Kondisi* berisi kondisi yang diasumsikan, bukan hasil pengukuran anak nyata. Hanya Kasus 8 yang berasal dari data hold-out. Skor di atas adalah hasil terbaru dari `backend/uji9.py` dengan model final (threshold `0,6043` dan `0,3398`).
