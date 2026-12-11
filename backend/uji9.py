import sys, warnings; sys.path.insert(0, '.'); warnings.filterwarnings('ignore')
import app as A
KASUS = [
 (1,'Risiko tinggi',       {'jk':'L','usia_bulan':24,'berat':8.2,'bb_lahir':2.8,'tb_lahir':47.0}),
 (2,'Pertumbuhan normal',  {'jk':'P','usia_bulan':18,'berat':10.8,'bb_lahir':3.2,'tb_lahir':49.0}),
 (3,'Data tidak lazim',    {'jk':'L','usia_bulan':53,'berat':3.0,'bb_lahir':3.0,'tb_lahir':48.0}),
 (4,'Data lahir kosong',   {'jk':'P','usia_bulan':30,'berat':9.5}),
 (5,'Ambang batas',        {'jk':'P','usia_bulan':28,'berat':9.8,'bb_lahir':2.9,'tb_lahir':48.0}),
 (6,'Salah alarm',         {'jk':'P','usia_bulan':28,'berat':9.5,'bb_lahir':2.9,'tb_lahir':48.0}),
 (7,'Kasus terlewat',      {'jk':'L','usia_bulan':40,'berat':14.5,'bb_lahir':3.3,'tb_lahir':50.0}),
 (8,'Data hold-out',       {'jk':'P','tgl_lahir':'2022-06-09','tgl_ukur':'2026-11-16','berat':11.4,'bb_lahir':3.2,'tb_lahir':50.0}),
 (9,'Input tidak wajar',   {'jk':'L','usia_bulan':11,'berat':3.0,'bb_lahir':2.5,'tb_lahir':40.0}),
]
c = A.app.test_client()
for no, nama, payload in KASUS:
    r = c.post('/predict', json=payload).get_json()
    if not r.get('success'):
        print(no, nama, 'GAGAL:', r.get('error')); continue
    p = r['prediksi']
    war = ' + PERINGATAN' if r['peringatan_data'] else ''
    lenc = ' + lencana' if not r['data_lahir_lengkap'] else ''
    print(f"{no}. {nama:<22} {p['label']:<14} {p['persen']:>5.1f}%{war}{lenc}")
    if no in (3, 9):
        print(f"     ringkasan: {r['ringkasan_narasi']}")
