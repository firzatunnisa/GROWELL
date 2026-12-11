import json
import os

import joblib
import numpy as np
import shap
import sklearn
import xgboost
from flask import Flask, jsonify, request
from flask_cors import CORS

from preprocessing import (
    LABEL_FITUR,
    SATUAN_FITUR,
    InputError,
    baca_input,
    buat_fitur,
)

app = Flask(__name__)
CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, 'model_stunting.pkl')
CONFIG_PATH = os.path.join(BASE_DIR, 'model_config.json')

model = None
config = None
explainer = None

# Sesuai arahan revisi:
# < 0.34 : Risiko Rendah (di bawah threshold recall 80%)
# 0.34 - 0.60 : Perlu Dicek (threshold recall 80%)
# >= 0.60 : Risiko Tinggi (threshold recall 70%)
KATEGORI = {
    'tinggi': {
        'label': 'Risiko Tinggi',
        'rekomendasi': 'Segera ukur tinggi/panjang badan balita dan rujuk ke tenaga kesehatan / Puskesmas untuk pemeriksaan status gizi dan penanganan lebih lanjut.',
        'icon': '',
    },
    'sedang': {
        'label': 'Perlu Dicek',
        'rekomendasi': 'Ukur tinggi/panjang badan pada kunjungan posyandu berikutnya dan pantau kenaikan berat badan balita secara lebih intensif.',
        'icon': '',
    },
    'rendah': {
        'label': 'Risiko Rendah',
        'rekomendasi': 'Belum terdeteksi berisiko oleh model. Model bisa melewatkan sebagian kasus, jadi tetap ukur tinggi badan rutin dan lanjutkan penimbangan bulanan.',
        'icon': '',
    },
}

CATATAN = (
    'Hasil ini adalah skrining awal berbasis berat badan dan data kelahiran, bukan diagnosis definitif. '
    'Status stunting ditetapkan dari pengukuran baku tinggi atau panjang badan menurut usia (TB/U).'
)


def load_model():
    global model, config, explainer
    if not (os.path.exists(MODEL_PATH) and os.path.exists(CONFIG_PATH)):
        print('[ERROR] model_stunting.pkl / model_config.json belum ada di folder backend.')
        return
    model = joblib.load(MODEL_PATH)
    with open(CONFIG_PATH, encoding='utf-8') as f:
        config = json.load(f)
    explainer = shap.TreeExplainer(model.named_steps['clf'])

    versi = config.get('versi', {})
    for nama, terpasang in [('scikit-learn', sklearn.__version__), ('xgboost', xgboost.__version__)]:
        if versi.get(nama) and versi[nama] != terpasang:
            print(f'[WARN] {nama} saat export {versi[nama]}, terpasang {terpasang}.')
    print(f"[OK] Model dimuat. Threshold tinggi={config['threshold']['tinggi']:.2f}, "
          f"sedang={config['threshold']['sedang']:.2f}")


load_model()


def tentukan_kategori(skor):
    thr = config['threshold']
    if skor >= thr['tinggi']:
        return 'tinggi'
    if skor >= thr['sedang']:
        return 'sedang'
    return 'rendah'


def buat_kalimat_ringkas(top_factors: list, nilai: dict) -> str:
    """Membuat 1 kalimat ringkasan otomatis dari dua faktor utama untuk kader."""
    if len(top_factors) < 2:
        return 'Pantau terus pertumbuhan balita dan lakukan pengukuran tinggi badan secara berkala.'

    f1, f2 = top_factors[0], top_factors[1]
    usia_teks = nilai.get('Usia_Teks') or f"{int(round(nilai.get('Usia_Bulan', 0)))} bulan"

    def deskripsi(f):
        nama = f['fitur']
        up = (f['arah'] == 'menaikkan risiko')
        v = f['nilai']

        if nama == 'Berat':
            val_txt = f" ({v:.1f} kg)" if v is not None else ""
            return f"berat badan anak{val_txt} tergolong {'lebih rendah' if up else 'cukup'} untuk usianya ({usia_teks})"
        elif nama == 'Delta_BB_per_Usia':
            val_txt = f" ({v:.2f} kg/bulan)" if v is not None else ""
            return f"kenaikan berat badan per bulan sejak lahir tergolong {'lambat' if up else 'baik'}{val_txt}"
        elif nama == 'BB_per_Usia':
            return f"rasio berat badan terhadap usia tergolong {'rendah' if up else 'baik'}"
        elif nama == 'Delta_BB':
            val_txt = f" ({v:.1f} kg)" if v is not None else ""
            return f"total kenaikan berat badan sejak lahir {'kecil' if up else 'cukup besar'}{val_txt}"
        elif nama == 'Rasio_BB':
            # Disebut apa adanya tanpa penilaian "baik/sedikit": untuk input di luar rentang
            # data latih, arah SHAP bisa berlawanan dengan kondisi nyata balita (kendala K9).
            return (f"kelipatan berat badan dibanding saat lahir tercatat {v:.1f}×"
                    if v is not None else "kelipatan berat badan dibanding saat lahir")
        elif nama == 'BB_per_TB_Lahir':
            return f"berat badan saat ini relatif {'kurang proporsional' if up else 'proporsional'} dibanding panjang lahirnya"
        elif nama == 'BB_Lahir':
            val_txt = f" ({v:.2f} kg)" if v is not None else ""
            return f"riwayat berat badan saat lahir {'rendah' if up else 'cukup'}{val_txt}"
        elif nama == 'TB_Lahir':
            val_txt = f" ({v:.1f} cm)" if v is not None else ""
            return f"riwayat panjang badan saat lahir {'pendek' if up else 'cukup'}{val_txt}"
        elif nama == 'Usia_Bulan':
            return f"faktor usia balita ({usia_teks})"
        elif nama == 'JK':
            return "faktor profil risiko jenis kelamin"
        return f['label'].lower()

    d1 = deskripsi(f1)
    d2 = deskripsi(f2)
    return f"{d1[0].upper()}{d1[1:]}, serta {d2}."


def jelaskan(X_imputed, X_mentah, nilai):
    """Kontribusi faktor penentu model untuk kader posyandu."""
    sv = explainer(X_imputed)
    nilai_shap = sv.values[0]
    fitur = config['fitur']
    hasil = []
    
    for i, nama in enumerate(fitur):
        mentah = X_mentah[0, i]
        satuan = SATUAN_FITUR.get(nama, '')
        nilai_val = None if np.isnan(mentah) else round(float(mentah), 2)
        
        # Nilai tampilan ramah kader
        if nilai_val is None:
            tampilan_nilai = 'Tidak diisi (pakai median)'
        elif nama == 'JK':
            tampilan_nilai = 'Laki-laki' if nilai_val == 1.0 else 'Perempuan'
        elif nama == 'Usia_Bulan':
            tampilan_nilai = nilai.get('Usia_Teks') or f"{nilai_val:.1f} bulan"
        elif satuan:
            tampilan_nilai = f"{nilai_val} {satuan}"
        else:
            tampilan_nilai = str(nilai_val)

        hasil.append({
            'fitur': nama,
            'label': LABEL_FITUR.get(nama, nama),
            'satuan': satuan,
            'nilai': nilai_val,
            'tampilan_nilai': tampilan_nilai,
            'diisi_median': bool(np.isnan(mentah)),
            'shap_magnitude': abs(float(nilai_shap[i])),
            'arah': 'menaikkan risiko' if nilai_shap[i] > 0 else 'menurunkan risiko',
        })
        
    hasil.sort(key=lambda h: h['shap_magnitude'], reverse=True)
    return hasil


@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'online',
        'service': 'API Skrining Risiko Stunting Balita (XGBoost), Puskesmas Ketaping Kelompok 13',
        'model_loaded': model is not None,
    })


@app.route('/model-info', methods=['GET'])
def model_info():
    if config is None:
        return jsonify({'success': False, 'error': 'Model belum dimuat.'}), 500
    return jsonify({
        'success': True,
        'nama_model': config['nama_model'],
        'fitur': [{'fitur': f, 'label': LABEL_FITUR.get(f, f)} for f in config['fitur']],
        'threshold': config['threshold'],
        'total_anak': config.get('total_anak', 1812),
        'data_train': config['data_train'],
        'holdout': config['holdout'],
        'tingkat_oof_train': config.get('tingkat_oof_train'),
        'catatan': CATATAN,
    })


@app.route('/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({
            'success': False,
            'error': 'Model belum dimuat. Pastikan model_stunting.pkl dan model_config.json ada di backend.'
        }), 500
    try:
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            raise InputError('Body request harus berupa format JSON valid.')

        nilai, peringatan_data = baca_input(data)
        data_lahir_lengkap = not (np.isnan(nilai['BB_Lahir']) or np.isnan(nilai['TB_Lahir']))

        df_fitur = buat_fitur(nilai, config['fitur'])
        X = df_fitur.values.astype(float)

        skor = float(model.predict_proba(X)[0, 1])
        kategori = tentukan_kategori(skor)

        X_imp = model.named_steps['imputer'].transform(X)
        faktor_list = jelaskan(X_imp, X, nilai)

        # Maksimal 3 faktor teratas untuk kader, tanpa angka mentah shap
        faktor_utama = faktor_list[:3]
        ringkasan_narasi = buat_kalimat_ringkas(faktor_utama, nilai)

        return jsonify({
            'success': True,
            'prediksi': {
                'skor_risiko': round(skor, 4),
                'persen': round(skor * 100, 1),
                'kategori': kategori,
                'label': KATEGORI[kategori]['label'],
                'rekomendasi': KATEGORI[kategori]['rekomendasi'],
                'icon': KATEGORI[kategori]['icon'],
            },
            'ringkasan_narasi': ringkasan_narasi,
            'faktor_utama': faktor_utama,
            'peringatan_data': peringatan_data,
            'data_lahir_lengkap': data_lahir_lengkap,
            'threshold': config['threshold'],
            'usia_bulan': round(nilai['Usia_Bulan'], 2),
            'usia_teks': nilai.get('Usia_Teks'),
            'catatan': CATATAN,
        })
    except InputError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': f'Terjadi kesalahan saat memproses prediksi: {e}'}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f'Server Flask berjalan di http://127.0.0.1:{port}')
    app.run(host='127.0.0.1', port=port, debug=True)
