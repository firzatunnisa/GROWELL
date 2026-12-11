# =====================================================================
# 16. Export Model untuk Sistem Web
# Jalankan sel ini di SESI YANG SAMA setelah Bab 14 selesai
# (jangan run ulang tuning), supaya model yang disimpan = model yang
# threshold dan metriknya sudah dihitung.
# =====================================================================
import json, joblib, datetime
import sklearn, xgboost

EXPORT_DIR = 'model_export'
os.makedirs(EXPORT_DIR, exist_ok=True)

model_final = rscv.best_estimator_          # Pipeline: imputer median + XGBoost (B+, tanpa SMOTE)
X_tr_final = df_train[FITUR_B_ENG].values
X_ho_final = df_test[FITUR_B_ENG].values

# --- Threshold dari prediksi out-of-fold data train (sama seperti Bab 14) ---
oof_final = cross_val_predict(model_final, X_tr_final, y_train, cv=sgkf_inner,
                              groups=groups_train, method='predict_proba')[:, 1]
THR_TINGGI = float(threshold_untuk_recall(y_train, oof_final, 0.7))   # target recall 70%
THR_SEDANG = float(threshold_untuk_recall(y_train, oof_final, 0.8))   # target recall 80%
print(f'Threshold tinggi (recall 70%): {THR_TINGGI:.4f}   (Bab 14: 0.6043)')
print(f'Threshold sedang (recall 80%): {THR_SEDANG:.4f}   (Bab 14: 0.3398)')
if abs(THR_TINGGI - 0.6043) > 0.005 or abs(THR_SEDANG - 0.3398) > 0.005:
    print('PERINGATAN: threshold berbeda dari Bab 14. Notebook kemungkinan sudah di-run ulang; '
          'perbarui angka di laporan sesuai output ini.')

# --- Metrik hold-out pada threshold yang dipakai sistem ---
p_ho_final = model_final.predict_proba(X_ho_final)[:, 1]

def ringkas_tingkat(y, p):
    hasil = {}
    for nama, mask in [('tinggi', p >= THR_TINGGI),
                       ('sedang', (p >= THR_SEDANG) & (p < THR_TINGGI)),
                       ('rendah', p < THR_SEDANG)]:
        hasil[nama] = {'jumlah_anak': int(mask.sum()), 'jumlah_stunting': int(y[mask].sum())}
    return hasil

def metrik_pada(y, p, thr):
    pred = (p >= thr).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred).ravel()
    return {'threshold': round(thr, 4), 'recall': round(tp / (tp + fn), 3),
            'precision': round(tp / max(tp + fp, 1), 3),
            'spesifisitas': round(tn / (tn + fp), 3),
            'tp': int(tp), 'fp': int(fp), 'fn': int(fn), 'ditandai': int(tp + fp)}

config = {
    'nama_model': 'XGBoost Skenario B+ (tanpa SMOTE), tuned RandomizedSearchCV',
    'fitur': list(FITUR_B_ENG),
    'threshold': {'tinggi': THR_TINGGI, 'sedang': THR_SEDANG},
    'median_imputer': dict(zip(FITUR_B_ENG,
                               [float(v) for v in model_final.named_steps['imputer'].statistics_])),
    'data_train': {'jumlah_anak': int(len(y_train)), 'jumlah_stunting': int(y_train.sum())},
    'tingkat_oof_train': ringkas_tingkat(y_train, oof_final),
    'holdout': {
        'jumlah_anak': int(len(y_test)), 'jumlah_stunting': int(y_test.sum()),
        'roc_auc': round(float(roc_auc_score(y_test, p_ho_final)), 3),
        'pr_auc': round(float(average_precision_score(y_test, p_ho_final)), 3),
        'pada_threshold_sedang': metrik_pada(y_test, p_ho_final, THR_SEDANG),
        'pada_threshold_tinggi': metrik_pada(y_test, p_ho_final, THR_TINGGI),
        'tingkat': ringkas_tingkat(y_test, p_ho_final),
    },
    'versi': {'scikit-learn': sklearn.__version__, 'xgboost': xgboost.__version__,
              'pandas': pd.__version__, 'numpy': np.__version__},
    'dibuat': datetime.datetime.now().isoformat(timespec='seconds'),
}

joblib.dump(model_final, os.path.join(EXPORT_DIR, 'model_stunting.pkl'))
with open(os.path.join(EXPORT_DIR, 'model_config.json'), 'w') as f:
    json.dump(config, f, indent=2, ensure_ascii=False)

print(f"\nTersimpan di folder '{EXPORT_DIR}/': model_stunting.pkl dan model_config.json")
print('Salin kedua file itu ke folder backend/ di repo.')
print(json.dumps(config['holdout'], indent=2))
print('Versi library (samakan di backend/requirements.txt):', config['versi'])
