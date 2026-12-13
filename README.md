# GROWELL - Sistem Skrining Risiko Stunting Balita
### Puskesmas Ketaping · Kelompok 13 Praktikum Machine Learning

**GROWELL** adalah sistem web penapisan dini risiko stunting pada balita berbasis **Machine Learning (XGBoost Skenario B+)** dengan penjelasan **SHAP** yang dirancang khusus untuk kenyamanan dan kemudahan kader Posyandu.

Penapisan dilakukan cukup dengan data penimbangan rutin posyandu dan riwayat kelahiran dari Buku KIA, tanpa memerlukan alat ukur panjang/tinggi badan pada tahap awal.

**Kelompok 13, Sistem Informasi Universitas Andalas:**
- Loudysa Azisvi Angelina (2411523024)
- Firzatunnisa (2411523011)
- Fazira Naysa (2411527001)

---

## Alur Multi-Step Aplikasi GROWELL

1. **Beranda / Welcome Screen:** Halaman pengenalan sistem dengan tombol utama *"Mulai Skrining Sekarang"*.
2. **Langkah 1 (Input Data Balita):** Formulir penimbangan dan data Buku KIA lengkap dengan kalkulator usia otomatis (*contoh: 12 bulan 6 hari*).
3. **Langkah 2 (Hasil Skrining & Faktor Risiko):** Skor risiko model, skala risiko visual, lencana Buku KIA, dan penjelasan *"Kenapa hasilnya begini?"* (3 faktor utama).
4. **Langkah 3 (Panduan Tindak Lanjut & Rujukan):** Checklist operasional kader posyandu, instruksi rujukan ke Puskesmas Ketaping, serta tombol cetak/simpan PDF rujukan.

---

## Ambang Batas (Threshold) & Kategori Risiko (Bab 14)

| Skor Risiko Model | Kategori Tampilan | Dasar Threshold Bab 14 | Tindak Lanjut untuk Kader Posyandu |
|---|---|---|---|
| **< 0,34** | **Risiko Rendah** | Di bawah threshold recall 80% (`0,3398`) | Belum terdeteksi berisiko oleh model. Model bisa melewatkan sebagian kasus, jadi tetap ukur tinggi badan rutin dan lanjutkan penimbangan bulanan. |
| **0,34 – 0,60** | **Perlu Dicek** | Threshold target recall 80% (`0,3398`) | Ukur tinggi/panjang badan pada kunjungan posyandu berikutnya dan pantau kenaikan berat badan balita secara lebih intensif. |
| **≥ 0,60** | **Risiko Tinggi** | Threshold target recall 70% (`0,6043`) | Segera ukur tinggi/panjang badan balita dan rujuk ke tenaga kesehatan / Puskesmas untuk pemeriksaan status gizi dan penanganan lebih lanjut. |

---

## Cara Menjalankan Aplikasi

Jalankan script `run.bat` di folder utama:
```powershell
.\run.bat
```
Buka browser di **`http://localhost:5173`**.

