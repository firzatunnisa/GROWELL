"""Validasi input dan feature engineering untuk sistem skrining stunting.

Rumus di sini konsisten dengan notebook (Bab 2 dan Bab 4),
termasuk batas clip, agar input aplikasi diproses selaras dengan data latih.
"""
from datetime import date
import re
import numpy as np
import pandas as pd

# Rentang wajar / plausibilitas balita (berdasarkan Bab 2 notebook)
RENTANG_WAJAR = {
    'Usia_Bulan': (0.0, 60.0),    # 0 - 5 tahun (balita)
    'Berat': (1.5, 35.0),         # kg
    'BB_Lahir': (1.0, 6.0),       # kg
    'TB_Lahir': (35.0, 60.0),     # cm
}

# Ambang "berat sangat rendah untuk usianya" sebagai penjaga salah catat / salah timbang.
# Nilai diturunkan dari berat badan minimum per kelompok usia pada data latih
# (12.169 pengukuran Puskesmas Ketaping), lalu dibulatkan ke bawah sehingga aturan ini
# tidak menandai satu pun pengukuran nyata dan hanya memicu peringatan pada nilai janggal.
# Diperiksa dari usia terbesar ke terkecil.
BATAS_BERAT_SANGAT_RENDAH = [
    (36.0, 8.0),   # minimum data 9,0 kg
    (24.0, 7.0),   # minimum data 7,9 kg
    (12.0, 5.0),   # minimum data 6,7 kg
    (9.0, 4.5),    # minimum data 5,1 kg
    (3.0, 4.0),    # minimum data 4,6 kg
    (0.0, 2.0),    # minimum data 2,1 kg
]

LABEL_FITUR = {
    'JK': 'Jenis kelamin',
    'Usia_Bulan': 'Usia saat ukur',
    'BB_Lahir': 'Berat lahir',
    'TB_Lahir': 'Panjang lahir',
    'Berat': 'Berat badan saat ini',
    'BB_per_Usia': 'Berat badan dibanding usia',
    'Delta_BB': 'Total kenaikan berat sejak lahir',
    'Rasio_BB': 'Kelipatan kenaikan dari berat lahir',
    'BB_per_TB_Lahir': 'Berat saat ini dibanding panjang lahir',
    'Delta_BB_per_Usia': 'Kenaikan berat per bulan sejak lahir',
}

SATUAN_FITUR = {
    'JK': '',
    'Usia_Bulan': '',
    'BB_Lahir': 'kg',
    'TB_Lahir': 'cm',
    'Berat': 'kg',
    'BB_per_Usia': 'kg/bulan usia',
    'Delta_BB': 'kg',
    'Rasio_BB': '× berat lahir',
    'BB_per_TB_Lahir': 'kg/cm lahir',
    'Delta_BB_per_Usia': 'kg/bulan',
}


class InputError(ValueError):
    """Kesalahan input fatal dari pengguna (dikembalikan sebagai HTTP 400)."""


def hitung_usia(tgl_lahir: str, tgl_ukur: str) -> tuple[float, str]:
    """Usia dalam float (untuk model AI) dan format ramah Posyandu 'X bulan Y hari'."""
    try:
        lahir = date.fromisoformat(tgl_lahir)
        ukur = date.fromisoformat(tgl_ukur)
    except (TypeError, ValueError):
        raise InputError('Format tanggal harus YYYY-MM-DD.')

    if ukur < lahir:
        raise InputError('Tanggal pengukuran tidak boleh sebelum tanggal lahir.')

    tahun = ukur.year - lahir.year
    bulan = ukur.month - lahir.month
    hari = ukur.day - lahir.day
    if hari < 0:
        bulan -= 1
        bulan_sebelum = ukur.replace(day=1).toordinal() - 1
        hari += date.fromordinal(bulan_sebelum).day
    if bulan < 0:
        tahun -= 1
        bulan += 12

    total_bulan = tahun * 12 + bulan
    usia_bulan_float = max(0.0, total_bulan + hari / 30.0)

    # Format ramah kader: "X bulan Y hari"
    if hari > 0:
        teks_usia = f"{total_bulan} bulan {hari} hari"
    else:
        teks_usia = f"{total_bulan} bulan"

    return usia_bulan_float, teks_usia


def format_usia_dari_float(usia_bulan_float: float) -> str:
    """Konversi nilai float bulan ke teks 'X bulan Y hari'."""
    total_bulan = int(usia_bulan_float)
    sisa_hari = int(round((usia_bulan_float - total_bulan) * 30.0))
    if sisa_hari >= 30:
        total_bulan += 1
        sisa_hari = 0
    if sisa_hari > 0:
        return f"{total_bulan} bulan {sisa_hari} hari"
    return f"{total_bulan} bulan"


def _angka(data: dict, kunci: str, wajib: bool = False):
    v = data.get(kunci)
    if v is None or str(v).strip() == '':
        if wajib:
            raise InputError(f"Kolom '{kunci}' wajib diisi.")
        return np.nan
    try:
        return float(str(v).replace(',', '.'))
    except ValueError:
        raise InputError(f"Kolom '{kunci}' harus berupa angka.")


def baca_input(data: dict) -> tuple[dict, list[str]]:
    """Ambil dan validasi input mentah dari JSON request.
    
    Mengembalikan (nilai_dict, daftar_peringatan_tidak_lazim).
    Data di luar rentang wajar TIDAK memblokir hasil, melainkan memicu peringatan.
    """
    jk = str(data.get('jk', '')).strip().upper()
    if jk not in ('L', 'P'):
        raise InputError("Jenis kelamin harus dipilih ('L' atau 'P').")

    if data.get('tgl_lahir') and data.get('tgl_ukur'):
        usia, teks_usia = hitung_usia(data['tgl_lahir'], data['tgl_ukur'])
    else:
        usia = _angka(data, 'usia_bulan', wajib=True)
        teks_usia = format_usia_dari_float(usia)

    berat = _angka(data, 'berat', wajib=True)
    if berat <= 0:
        raise InputError("Berat badan harus lebih besar dari 0 kg.")

    bb_lahir = _angka(data, 'bb_lahir', wajib=False)
    tb_lahir = _angka(data, 'tb_lahir', wajib=False)

    nilai = {
        'JK': 1.0 if jk == 'L' else 0.0,
        'Usia_Bulan': float(usia),
        'Usia_Teks': teks_usia,
        'BB_Lahir': bb_lahir,
        'TB_Lahir': tb_lahir,
        'Berat': float(berat),
    }

    # Pemeriksaan data tidak lazim (peringatan agar kader memeriksa ulang penimbangan)
    peringatan = []
    
    if usia < 0.0 or usia > 60.0:
        peringatan.append(f"Usia balita ({teks_usia}) berada di luar rentang umum balita 0–60 bulan.")
    if berat < 1.5 or berat > 35.0:
        peringatan.append(f"Berat badan ({berat:.1f} kg) berada di luar rentang lazim balita 1,5–35 kg.")
    else:
        for usia_min, batas in BATAS_BERAT_SANGAT_RENDAH:
            if usia >= usia_min:
                if berat < batas:
                    peringatan.append(
                        f"Berat badan ({berat:.1f} kg) sangat rendah untuk usia {teks_usia}. "
                        f"Pastikan tidak ada salah catat atau salah timbang."
                    )
                break
    
    if not np.isnan(bb_lahir) and (bb_lahir < 1.0 or bb_lahir > 6.0):
        peringatan.append(f"Berat lahir ({bb_lahir:.2f} kg) berada di luar rentang lazim 1–6 kg.")
    if not np.isnan(tb_lahir) and (tb_lahir < 35.0 or tb_lahir > 60.0):
        peringatan.append(f"Panjang lahir ({tb_lahir:.1f} cm) berada di luar rentang lazim 35–60 cm.")

    return nilai, peringatan


def buat_fitur(nilai: dict, urutan_fitur: list) -> pd.DataFrame:
    """Feature engineering Skenario B+ (Bab 4 notebook)."""
    d = dict(nilai)
    usia_clip = max(d['Usia_Bulan'], 1.0)
    d['BB_per_Usia'] = d['Berat'] / usia_clip
    d['Delta_BB'] = d['Berat'] - d['BB_Lahir'] if not np.isnan(d['BB_Lahir']) else np.nan
    d['Rasio_BB'] = d['Berat'] / max(d['BB_Lahir'], 0.5) if not np.isnan(d['BB_Lahir']) else np.nan
    d['BB_per_TB_Lahir'] = d['Berat'] / max(d['TB_Lahir'], 30.0) if not np.isnan(d['TB_Lahir']) else np.nan
    d['Delta_BB_per_Usia'] = d['Delta_BB'] / usia_clip if not np.isnan(d['Delta_BB']) else np.nan
    return pd.DataFrame([[d[f] for f in urutan_fitur]], columns=urutan_fitur)
