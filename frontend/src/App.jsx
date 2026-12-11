import { useEffect, useState } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const hariIni = () => new Date().toISOString().slice(0, 10);

const FORM_AWAL = {
  nama: '',
  posyandu: '',
  jk: '',
  tgl_lahir: '',
  tgl_ukur: hariIni(),
  bb_lahir: '',
  tb_lahir: '',
  berat: '',
};

const fmt = (v, d = 1) => {
  if (v === null || v === undefined || isNaN(v)) return '-';
  return Number(v).toLocaleString('id-ID', { maximumFractionDigits: d });
};

// Menghitung usia ramah Posyandu: "X bulan Y hari"
const hitungTeksUsia = (tglLahir, tglUkur, usiaBulanFloat) => {
  if (tglLahir && tglUkur) {
    const lahir = new Date(tglLahir);
    const ukur = new Date(tglUkur);
    if (!isNaN(lahir) && !isNaN(ukur) && ukur >= lahir) {
      let tahun = ukur.getFullYear() - lahir.getFullYear();
      let bulan = ukur.getMonth() - lahir.getMonth();
      let hari = ukur.getDate() - lahir.getDate();

      if (hari < 0) {
        bulan -= 1;
        const bulanSebelum = new Date(ukur.getFullYear(), ukur.getMonth(), 0);
        hari += bulanSebelum.getDate();
      }
      if (bulan < 0) {
        tahun -= 1;
        bulan += 12;
      }
      const totalBulan = tahun * 12 + bulan;
      if (hari > 0) {
        return `${totalBulan} bulan ${hari} hari`;
      }
      return `${totalBulan} bulan`;
    }
  }

  if (usiaBulanFloat !== undefined && usiaBulanFloat !== null && !isNaN(usiaBulanFloat)) {
    const totalBulan = Math.floor(usiaBulanFloat);
    let sisaHari = Math.round((usiaBulanFloat - totalBulan) * 30);
    if (sisaHari >= 30) {
      return `${totalBulan + 1} bulan`;
    }
    if (sisaHari > 0) {
      return `${totalBulan} bulan ${sisaHari} hari`;
    }
    return `${totalBulan} bulan`;
  }

  return null;
};

function App() {
  // Steps: 'welcome' | 'input' | 'result' | 'recommendation'
  const [currentStep, setCurrentStep] = useState('welcome');
  const [form, setForm] = useState(FORM_AWAL);
  const [hasil, setHasil] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState(null);
  const [showAboutModal, setShowAboutModal] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/model-info`)
      .then((r) => r.json())
      .then((d) => d.success && setInfo(d))
      .catch(() => {});
  }, []);

  const ubah = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const teksUsiaLive = hitungTeksUsia(form.tgl_lahir, form.tgl_ukur);

  const handlePredict = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.jk) {
      setError('Pilih jenis kelamin balita.');
      return;
    }
    if (!form.tgl_lahir) {
      setError('Isi tanggal lahir balita.');
      return;
    }
    if (!form.tgl_ukur) {
      setError('Isi tanggal pengukuran.');
      return;
    }
    if (form.tgl_ukur < form.tgl_lahir) {
      setError('Tanggal pengukuran tidak boleh lebih awal dari tanggal lahir.');
      return;
    }
    if (!form.berat || !form.berat.trim() || Number(form.berat) <= 0) {
      setError('Berat badan saat ini wajib diisi dengan angka positif (> 0 kg).');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        jk: form.jk,
        tgl_lahir: form.tgl_lahir,
        tgl_ukur: form.tgl_ukur,
        bb_lahir: form.bb_lahir,
        tb_lahir: form.tb_lahir,
        berat: form.berat,
      };
      const res = await fetch(`${API_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Prediksi gagal diproses server.');
      }
      setHasil(data);
      // Pindah ke langkah 2 (Hasil)
      setCurrentStep('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setHasil(null);
      setError(
        err.message === 'Failed to fetch'
          ? 'Gagal menghubungi backend Flask. Pastikan server Flask sudah berjalan di port 5000.'
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setForm({ ...FORM_AWAL, tgl_ukur: hariIni() });
    setHasil(null);
    setError(null);
    setCurrentStep('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-container">
      {/* NAVBAR */}
      <header className="navbar">
        <div className="nav-brand" onClick={() => setCurrentStep('welcome')}>
          <img src="/logo.png" alt="Logo GROWELL" className="nav-logo" />
          <div className="brand-text">
            <span className="brand-title">GROWELL</span>
            <span className="brand-sub">Puskesmas Ketaping</span>
          </div>
        </div>

        <nav className="nav-menu">
          <button
            type="button"
            className={`nav-link ${currentStep === 'welcome' ? 'active' : ''}`}
            onClick={() => setCurrentStep('welcome')}
          >
            Beranda
          </button>
          <button
            type="button"
            className={`nav-link ${currentStep === 'input' ? 'active' : ''}`}
            onClick={() => setCurrentStep('input')}
          >
            Skrining Balita
          </button>
          <button
            type="button"
            className="nav-link nav-btn-about"
            onClick={() => setShowAboutModal(true)}
          >
            Tentang Model
          </button>
        </nav>
      </header>

      {/* STEPPER PROGRESS BAR (Hanya tampil di alur skrining) */}
      {currentStep !== 'welcome' && (
        <div className="stepper-bar">
          <div className="stepper-inner">
            <div
              className={`step-item ${currentStep === 'input' ? 'active' : 'completed'}`}
              onClick={() => setCurrentStep('input')}
            >
              <span className="step-num">{currentStep !== 'input' ? '✓' : '1'}</span>
              <span className="step-label">Data Balita</span>
            </div>
            <div className="step-connector" />
            <div
              className={`step-item ${currentStep === 'result' ? 'active' : currentStep === 'recommendation' ? 'completed' : 'pending'}`}
              onClick={() => hasil && setCurrentStep('result')}
            >
              <span className="step-num">{currentStep === 'recommendation' ? '✓' : '2'}</span>
              <span className="step-label">Hasil Skrining</span>
            </div>
            <div className="step-connector" />
            <div
              className={`step-item ${currentStep === 'recommendation' ? 'active' : 'pending'}`}
              onClick={() => hasil && setCurrentStep('recommendation')}
            >
              <span className="step-num">3</span>
              <span className="step-label">Tindak Lanjut</span>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT PER STEP */}
      <main className="main-content">
        {/* STEP 0: WELCOME / LANDING PAGE */}
        {currentStep === 'welcome' && (
          <WelcomeScreen
            onStart={() => {
              setCurrentStep('input');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAbout={() => setShowAboutModal(true)}
          />
        )}

        {/* STEP 1: FORM INPUT DATA BALITA */}
        {currentStep === 'input' && (
          <InputStep
            form={form}
            ubah={ubah}
            teksUsiaLive={teksUsiaLive}
            error={error}
            loading={loading}
            handlePredict={handlePredict}
            onBack={() => setCurrentStep('welcome')}
          />
        )}

        {/* STEP 2: HASIL SKRINING & FAKTOR RISIKO */}
        {currentStep === 'result' && hasil && (
          <ResultStep
            hasil={hasil}
            form={form}
            onBackToInput={() => {
              setCurrentStep('input');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onGoToRecommendation={() => {
              setCurrentStep('recommendation');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* STEP 3: PANDUAN TINDAK LANJUT & ALUR RUJUKAN */}
        {currentStep === 'recommendation' && hasil && (
          <RecommendationStep
            hasil={hasil}
            form={form}
            onBackToResult={() => {
              setCurrentStep('result');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNewScreening={handleReset}
          />
        )}
      </main>

      {/* MODAL TENTANG MODEL & EVALUASI */}
      {showAboutModal && info && (
        <AboutModal info={info} onClose={() => setShowAboutModal(false)} />
      )}

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-inner">
          <p>
            <strong>GROWELL</strong> · Sistem Skrining Risiko Stunting Balita Puskesmas Ketaping (Kelompok 13)
          </p>
          <p className="footer-sub">
            Dirancang sebagai alat bantu penapisan awal kader Posyandu, bukan diagnosis medis definitif.
          </p>
        </div>
      </footer>
    </div>
  );
}

/* =========================================================================
   STEP 0: WELCOME SCREEN (HERO & INTRO)
   ========================================================================= */
function WelcomeScreen({ onStart, onOpenAbout }) {
  return (
    <section className="welcome-hero">
      <div className="hero-content">
        <div className="hero-badge">
          <span className="pulse-dot" /> Didukung AI XGBoost · Puskesmas Ketaping 2026
        </div>
        <div className="hero-logo-wrap">
          <img src="/logo.png" alt="Logo GROWELL" className="hero-logo" />
        </div>
        <h1 className="hero-title">
          Selamat Datang di <span className="highlight-text">GROWELL</span>
        </h1>
        <p className="hero-subtitle">
          Sistem Deteksi Dini &amp; Skrining Risiko Stunting Balita Berbasis Kecerdasan Buatan untuk Kader Posyandu.
        </p>
        <p className="hero-desc">
          Cukup dengan memasukkan data penimbangan rutin dan riwayat kelahiran di Buku KIA, GROWELL membantu kader mengenali indikasi perlambatan pertumbuhan (*growth faltering*) secara cepat dan objektif.
        </p>

        <div className="hero-cta-group">
          <button type="button" className="btn btn-hero-primary" onClick={onStart}>
            <span>Mulai Skrining Sekarang</span>
            <span className="btn-arrow">→</span>
          </button>
          <button type="button" className="btn btn-hero-secondary" onClick={onOpenAbout}>
            <span>Bukti Model &amp; Evaluasi</span>
          </button>
        </div>
      </div>

      <div className="features-grid">
        <div className="feature-card">
          <div className="feature-badge-num">01</div>
          <h3>Cepat &amp; Praktis</h3>
          <p>Tanpa alat ukur tinggi/panjang badan saat penapisan awal. Input data penimbangan, hasil langsung keluar dalam hitungan detik.</p>
        </div>
        <div className="feature-card">
          <div className="feature-badge-num">02</div>
          <h3>Penjelasan Transparan</h3>
          <p>Fitur AI menjelaskan alasan di balik skor risiko dengan bahasa sederhana yang mudah dimengerti dan disampaikan ke orang tua balita.</p>
        </div>
        <div className="feature-card">
          <div className="feature-badge-num">03</div>
          <h3>Alur Tindak Lanjut Jelas</h3>
          <p>Dilengkapi rekomendasi rujukan terstandarisasi untuk menentukan balita yang perlu segera dirujuk ke tenaga kesehatan Puskesmas.</p>
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   STEP 1: INPUT DATA BALITA
   ========================================================================= */
function InputStep({ form, ubah, teksUsiaLive, error, loading, handlePredict, onBack }) {
  return (
    <div className="step-wrapper">
      <div className="step-header">
        <div className="step-tag">Langkah 1 dari 3</div>
        <h2>Pengisian Data Penimbangan Balita</h2>
        <p>Silakan isi data balita berdasarkan hasil penimbangan posyandu dan catatan Buku KIA.</p>
      </div>

      <form onSubmit={handlePredict} className="card form-card">
        {/* Identitas Balita */}
        <div className="form-section">
          <div className="section-title">
            <span className="sec-pill">1</span>
            <h3>Identitas &amp; Waktu Pengukuran</h3>
          </div>

          <div className="row">
            <label className="field">
              <span className="label">Nama Balita <em>(opsional)</em></span>
              <input
                type="text"
                name="nama"
                value={form.nama}
                onChange={ubah}
                placeholder="Contoh: Muhammad Arfan"
              />
            </label>
            <label className="field">
              <span className="label">Nama Posyandu <em>(opsional)</em></span>
              <input
                type="text"
                name="posyandu"
                value={form.posyandu}
                onChange={ubah}
                placeholder="Contoh: Posyandu Melati 1"
              />
            </label>
          </div>

          <div className="field">
            <span className="label">Jenis Kelamin <span className="req">*</span></span>
            <div className="segmented">
              {[
                ['L', 'Laki-laki'],
                ['P', 'Perempuan'],
              ].map(([v, t]) => (
                <label key={v} className={form.jk === v ? 'seg active' : 'seg'}>
                  <input type="radio" name="jk" value={v} checked={form.jk === v} onChange={ubah} />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div className="row">
            <label className="field">
              <span className="label">Tanggal Lahir <span className="req">*</span></span>
              <input type="date" name="tgl_lahir" value={form.tgl_lahir} onChange={ubah} max={form.tgl_ukur} />
            </label>
            <label className="field">
              <span className="label">Tanggal Pengukuran <span className="req">*</span></span>
              <input type="date" name="tgl_ukur" value={form.tgl_ukur} onChange={ubah} />
            </label>
          </div>

          {teksUsiaLive && (
            <div className="live-age-badge">
              Usia balita saat diukur: <strong>{teksUsiaLive}</strong>
            </div>
          )}
        </div>

        {/* Data Penimbangan */}
        <div className="form-section">
          <div className="section-title">
            <span className="sec-pill">2</span>
            <h3>Penimbangan Hari Ini</h3>
          </div>

          <label className="field">
            <span className="label">Berat Badan Saat Ini (kg) <span className="req">*</span></span>
            <input
              type="number"
              step="0.05"
              name="berat"
              value={form.berat}
              onChange={ubah}
              placeholder="Contoh: 9.2"
              className="input-prominent"
            />
            <span className="field-hint">Catat angka dari timbangan posyandu standar (kg).</span>
          </label>
        </div>

        {/* Data Riwayat Kelahiran */}
        <div className="form-section">
          <div className="section-title">
            <span className="sec-pill">3</span>
            <h3>Riwayat Kelahiran (Buku KIA)</h3>
          </div>

          <div className="row">
            <label className="field">
              <span className="label">
                Berat Lahir (kg)
                <span className="kia-tag">Buku KIA</span>
              </span>
              <input
                type="number"
                step="0.01"
                name="bb_lahir"
                value={form.bb_lahir}
                onChange={ubah}
                placeholder="Contoh: 3.1"
              />
            </label>
            <label className="field">
              <span className="label">
                Panjang Lahir (cm)
                <span className="kia-tag">Buku KIA</span>
              </span>
              <input
                type="number"
                step="0.1"
                name="tb_lahir"
                value={form.tb_lahir}
                onChange={ubah}
                placeholder="Contoh: 49"
              />
            </label>
          </div>

          <div className="kia-notice">
            <span className="kia-notice-tag">Buku KIA</span>
            <p>
              <strong>Sangat dianjurkan melihat Buku KIA:</strong> Separuh fitur pertumbuhan model bergantung pada riwayat lahir. Bila dikosongkan, model akan menggunakan estimasi median populasi sehingga akurasi berkurang.
            </p>
          </div>
        </div>

        {error && (
          <div className="error-alert">
            <span className="error-badge-tag">Peringatan</span>
            <div>{error}</div>
          </div>
        )}

        <div className="form-actions-split">
          <button type="button" onClick={onBack} className="btn btn-outline">
            ← Kembali ke Beranda
          </button>
          <button type="submit" disabled={loading} className="btn btn-primary-large">
            {loading ? 'Sedang Memproses Analisis...' : 'Lanjut: Analisis Risiko Stunting →'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* =========================================================================
   STEP 2: HASIL SKRINING & FAKTOR RISIKO
   ========================================================================= */
function ResultStep({ hasil, form, onBackToInput, onGoToRecommendation }) {
  const { prediksi, threshold, faktor_utama, ringkasan_narasi, peringatan_data, data_lahir_lengkap, usia_bulan, usia_teks, catatan } = hasil;

  const isTinggi = prediksi.kategori === 'tinggi';
  const isSedang = prediksi.kategori === 'sedang';
  const isRendah = prediksi.kategori === 'rendah';

  const tampilanUsia = usia_teks || hitungTeksUsia(form?.tgl_lahir, form?.tgl_ukur, usia_bulan);

  return (
    <div className="step-wrapper">
      <div className="step-header">
        <div className="step-tag">Langkah 2 dari 3</div>
        <h2>Hasil Analisis Risiko Pertumbuhan</h2>
        <p>Ringkasan tingkat risiko stunting balita dan faktor pertumbuhannya.</p>
      </div>

      <div className="card result-card-main">
        {/* Identitas Ringkas Balita */}
        <div className="child-summary-bar">
          <div className="summary-col">
            <span className="col-label">Balita</span>
            <strong>{form.nama ? form.nama : form.jk === 'L' ? 'Balita Laki-laki' : 'Balita Perempuan'}</strong>
          </div>
          <div className="summary-col">
            <span className="col-label">Usia saat ukur</span>
            <strong>{tampilanUsia}</strong>
          </div>
          <div className="summary-col">
            <span className="col-label">Berat Badan</span>
            <strong>{fmt(form.berat, 1)} kg</strong>
          </div>
          <div className="summary-col">
            <span className="col-label">Data Lahir</span>
            <strong>
              {data_lahir_lengkap ? `${fmt(form.bb_lahir, 2)} kg, ${fmt(form.tb_lahir, 1)} cm` : 'Median (KIA Kosong)'}
            </strong>
          </div>
        </div>

        {/* Peringatan Data Tidak Lazim */}
        {peringatan_data && peringatan_data.length > 0 && (
          <div className="warning-box">
            <div className="warning-title">
              <span className="warning-badge-tag">Perhatian</span> Data Tidak Lazim: Periksa Ulang Penimbangan
            </div>
            <p className="warning-desc">
              Hasil skrining tetap diproses, namun keakuratannya mungkin berkurang karena nilai di luar batas wajar:
            </p>
            <ul className="warning-list">
              {peringatan_data.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Peringatan Buku KIA Kosong */}
        {!data_lahir_lengkap && (
          <div className="kia-warning-badge">
            <span className="kia-badge-tag">Buku KIA</span>
            <div className="badge-body">
              <strong>Akurasi berkurang (data lahir tidak lengkap)</strong>
              <p>Berat atau panjang lahir tidak diisi sehingga menggunakan nilai median data latih. Sebaiknya periksa Buku KIA agar penapisan lebih akurat.</p>
            </div>
          </div>
        )}

        {/* Kartu Status Risiko Utama */}
        <div className={`tier-card tier-${prediksi.kategori}`}>
          <div className="tier-header">
            <div className="tier-title-wrap">
              <span className="tier-status-label">{prediksi.label}</span>
              <span className="tier-basis">
                {isTinggi && 'Ambang Batas Recall 70% (Skor ≥ 0,60)'}
                {isSedang && 'Ambang Batas Recall 80% (Skor 0,34–0,60)'}
                {isRendah && 'Di Bawah Ambang Batas Recall 80% (Skor < 0,34)'}
              </span>
            </div>
          </div>
          <div className="tier-score-pill">
            Skor risiko model: <strong>{fmt(prediksi.persen, 1)}%</strong>
          </div>
        </div>

        {/* Catatan Sensitivitas untuk Kategori Rendah */}
        {isRendah && (
          <div className="sensitivity-alert">
            <span className="sens-badge-tag">Informasi</span>
            <div>
              <strong>Catatan Sensitivitas untuk Kader:</strong>
              <p>
                Hasil ini menunjukkan balita <em>belum terdeteksi berisiko oleh model penimbangan</em>. Namun pada data uji evaluasi, model masih dapat melewatkan 6 dari 16 kasus stunting (karena tinggi badan tidak diukur). Tetap lakukan penimbangan rutin dan pengukuran panjang/tinggi badan balita secara berkala.
              </p>
            </div>
          </div>
        )}

        {/* Gauge / Skala Risiko Visual */}
        <div className="scale-container">
          <div className="scale-title">
            <span>Posisi Skor pada Skala Risiko Penapisan:</span>
            <span className="score-number">{fmt(prediksi.skor_risiko, 2)}</span>
          </div>
          <div className="scale-bar">
            <div className="zone rendah" style={{ width: `${threshold.sedang * 100}%` }}>
              <span className="zone-name">Rendah</span>
            </div>
            <div className="zone sedang" style={{ width: `${(threshold.tinggi - threshold.sedang) * 100}%` }}>
              <span className="zone-name">Perlu Dicek</span>
            </div>
            <div className="zone tinggi" style={{ flex: 1 }}>
              <span className="zone-name">Tinggi</span>
            </div>
            <div
              className="marker"
              style={{ left: `${Math.min(Math.max(prediksi.skor_risiko, 0.02), 0.98) * 100}%` }}
              title={`Skor: ${fmt(prediksi.skor_risiko, 2)}`}
            >
              <div className="marker-pin" />
            </div>
          </div>
          <div className="scale-ticks">
            <span>0</span>
            <span style={{ left: `${threshold.sedang * 100}%` }}>{fmt(threshold.sedang, 2)}</span>
            <span style={{ left: `${threshold.tinggi * 100}%` }}>{fmt(threshold.tinggi, 2)}</span>
            <span className="end">1</span>
          </div>
        </div>

        {/* Bagian: Kenapa Hasilnya Begini? */}
        <div className="why-box">
          <h3>Kenapa hasilnya begini?</h3>

          {ringkasan_narasi && (
            <div className="narrative-summary">
              <span className="quote-mark">“</span>
              <p>{ringkasan_narasi}</p>
            </div>
          )}

          <p className="factor-intro">
            Berikut 3 faktor penentu utama pertumbuhan balita ini:
          </p>

          <ul className="factor-list">
            {faktor_utama && faktor_utama.map((f, idx) => {
              const isUp = f.arah === 'menaikkan risiko';
              return (
                <li key={f.fitur || idx} className={`factor-item ${isUp ? 'factor-up' : 'factor-down'}`}>
                  <div className="factor-main">
                    <span className="factor-rank">{idx + 1}</span>
                    <div className="factor-details">
                      <span className="factor-name">{f.label}</span>
                      <span className="factor-measured">
                        Nilai balita: <strong>{f.tampilan_nilai}</strong>
                        {f.diisi_median && <em className="median-tag">(estimasi median)</em>}
                      </span>
                    </div>
                  </div>
                  <div className={`factor-badge ${isUp ? 'badge-up' : 'badge-down'}`}>
                    <span className="badge-symbol">{isUp ? '▲' : '▼'}</span>
                    <span>{isUp ? 'Menaikkan risiko' : 'Menurunkan risiko'}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="disclaimer-footer">
          <p><strong>Catatan Penting:</strong> {catatan}</p>
        </div>

        {/* Navigasi Antar Step */}
        <div className="form-actions-split">
          <button type="button" onClick={onBackToInput} className="btn btn-outline">
            ← Ubah Data Input
          </button>
          <button type="button" onClick={onGoToRecommendation} className="btn btn-primary-large">
            Lihat Rekomendasi &amp; Tindak Lanjut →
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   STEP 3: REKOMENDASI & TINDAK LANJUT KADER POSYANDU
   ========================================================================= */
function RecommendationStep({ hasil, form, onBackToResult, onNewScreening }) {
  const { prediksi, usia_teks, usia_bulan } = hasil;
  const isTinggi = prediksi.kategori === 'tinggi';
  const isSedang = prediksi.kategori === 'sedang';

  const tampilanUsia = usia_teks || hitungTeksUsia(form?.tgl_lahir, form?.tgl_ukur, usia_bulan);

  return (
    <div className="step-wrapper">
      <div className="step-header">
        <div className="step-tag">Langkah 3 dari 3</div>
        <h2>Rekomendasi &amp; Alur Tindak Lanjut Posyandu</h2>
        <p>Panduan langkah nyata bagi kader dan petugas kesehatan berdasarkan hasil penapisan.</p>
      </div>

      <div className="card recommendation-card-main">
        {/* Ringkasan Status Rujukan */}
        <div className={`action-hero-box action-${prediksi.kategori}`}>
          <div className="hero-status-top">
            <span className="status-pill">Status: {prediksi.label}</span>
            <span className="child-name-tag">
              {form.nama ? form.nama : form.jk === 'L' ? 'Balita Laki-laki' : 'Balita Perempuan'} ({tampilanUsia})
            </span>
          </div>
          <h3 className="action-main-headline">{prediksi.rekomendasi}</h3>
        </div>

        {/* Checklist Operasional Kader */}
        <div className="action-checklist-section">
          <h3>Rencana Tindak Lanjut Kader Posyandu:</h3>

          {isTinggi && (
            <div className="checklist-flow">
              <div className="check-step urgent">
                <span className="step-badge">Langkah 1</span>
                <div>
                  <strong>Konfirmasi Pengukuran Tinggi / Panjang Badan</strong>
                  <p>Lakukan pengukuran panjang/tinggi badan balita secara teliti menggunakan infantometer / stadiometer standar di posyandu.</p>
                </div>
              </div>
              <div className="check-step urgent">
                <span className="step-badge">Langkah 2</span>
                <div>
                  <strong>Penerbitan Rujukan ke Puskesmas Ketaping</strong>
                  <p>Isi formulir rujukan stunting posyandu dan arahkan orang tua untuk segera memeriksakan balita ke dokter/tenaga gizi Puskesmas.</p>
                </div>
              </div>
              <div className="check-step">
                <span className="step-badge">Langkah 3</span>
                <div>
                  <strong>Pemberian Konseling Gizi Awal</strong>
                  <p>Edukasi ibu mengenai asupan protein hewani (telur, ikan, daging) dan evaluasi pola pemberian makan / ASI balita.</p>
                </div>
              </div>
              <div className="check-step">
                <span className="step-badge">Langkah 4</span>
                <div>
                  <strong>Jadwalkan Kunjungan Rumah / Pemantauan 2 Pekan</strong>
                  <p>Lakukan pemantauan berkala kenaikan berat badan dalam 14 hari ke depan untuk mencegah hambatan tumbuh kembang berkelanjutan.</p>
                </div>
              </div>
            </div>
          )}

          {isSedang && (
            <div className="checklist-flow">
              <div className="check-step warning">
                <span className="step-badge">Langkah 1</span>
                <div>
                  <strong>Catat Khusus di Buku Register Posyandu</strong>
                  <p>Tandai nama balita dengan stiker/tanda perhatian kuning untuk dipantau kenaikan berat badannya secara intensif.</p>
                </div>
              </div>
              <div className="check-step warning">
                <span className="step-badge">Langkah 2</span>
                <div>
                  <strong>Ukur Panjang/Tinggi Badan pada Kunjungan Berikutnya</strong>
                  <p>Pastikan pada bulan depan balita hadir tepat waktu dan diukur tinggi badannya untuk memastikan status TB/U definitif.</p>
                </div>
              </div>
              <div className="check-step">
                <span className="step-badge">Langkah 3</span>
                <div>
                  <strong>Konseling Gizi Pencegahan *Weight Faltering*</strong>
                  <p>Ingatkan orang tua mengenai pentingnya variasi menu kaya protein hewani dan kebersihan sanitasi lingkungan rumah.</p>
                </div>
              </div>
            </div>
          )}

          {!isTinggi && !isSedang && (
            <div className="checklist-flow">
              <div className="check-step success">
                <span className="step-badge">Langkah 1</span>
                <div>
                  <strong>Pertahankan Penimbangan Bulanan Rutin</strong>
                  <p>Anak saat ini belum terdeteksi berisiko stunting oleh model berat badan. Ingatkan ibu untuk tetap hadir setiap bulan di posyandu.</p>
                </div>
              </div>
              <div className="check-step success">
                <span className="step-badge">Langkah 2</span>
                <div>
                  <strong>Pengukuran Tinggi Badan Berkala</strong>
                  <p>Tetap lakukan pengukuran tinggi badan balita sesuai jadwal berkala posyandu (minimal pada Bulan Timbang Februari &amp; Agustus).</p>
                </div>
              </div>
              <div className="check-step">
                <span className="step-badge">Langkah 3</span>
                <div>
                  <strong>Apresiasi &amp; Motivasi Pola Asuh Gizi</strong>
                  <p>Berikan apresiasi kepada orang tua atas pola asuh gizi yang baik dan anjurkan mempertahankan pemenuhan gizi seimbang.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Aksi & Cetak */}
        <div className="recommendation-actions">
          <button type="button" onClick={() => window.print()} className="btn btn-print">
            Cetak / Simpan Ringkasan Skrining
          </button>
          <div className="sub-actions">
            <button type="button" onClick={onBackToResult} className="btn btn-outline">
              ← Kembali ke Hasil
            </button>
            <button type="button" onClick={onNewScreening} className="btn btn-primary-large">
              Skrining Balita Lainnya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   MODAL: TENTANG MODEL & EVALUASI
   ========================================================================= */
function AboutModal({ info, onClose }) {
  const h = info.holdout;
  const s = h.pada_threshold_sedang;
  const t = h.tingkat ?? {};
  const totalAnak = info.total_anak || 1812;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <img src="/logo.png" alt="Logo" className="modal-logo" />
            <div>
              <h3>Tentang Sistem GROWELL</h3>
              <span className="modal-tag">Puskesmas Ketaping 2026</span>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-intro">
            <strong>GROWELL</strong> dibangun menggunakan model machine learning <strong>XGBoost Skenario B+</strong> (tanpa fitur tinggi badan &amp; LiLA saat penapisan awal, tanpa SMOTE) dengan 5 fitur turunan pertumbuhan. Model dilatih pada <strong>{info.data_train.jumlah_anak} balita</strong> ({info.data_train.jumlah_stunting} stunting) dari total <strong>{totalAnak} balita unik</strong> di wilayah kerja Puskesmas Ketaping.
          </p>

          <div className="stats-grid">
            <div className="stat-card">
              <strong>{fmt(h.roc_auc, 3)}</strong>
              <span>ROC-AUC Data Uji</span>
              <small>Kemampuan pembeda model</small>
            </div>
            <div className="stat-card">
              <strong>{fmt(h.pr_auc, 3)}</strong>
              <span>PR-AUC Data Uji</span>
              <small>Informatif pada data tidak seimbang</small>
            </div>
            <div className="stat-card highlight">
              <strong>10 dari 16</strong>
              <span>Kasus Tertangkap</span>
              <small>Threshold 0,34 di data uji (363 anak)</small>
            </div>
            <div className="stat-card">
              <strong>{fmt(s.spesifisitas * 100, 1)}%</strong>
              <span>Spesifisitas</span>
              <small>297 dari 347 anak normal tidak ditandai</small>
            </div>
          </div>

          <div className="holdout-explanation">
            <h4>Ringkasan Evaluasi pada Data Uji Independen (Hold-out 363 Anak):</h4>
            <ul>
              <li>
                <strong>Ambang batas 0,34 (Target recall 80% di data latih):</strong> Menandai <strong>60 dari 363 anak</strong> (sekitar 1 dari 6 anak) dan berhasil mendeteksi <strong>10 dari 16 anak stunting aktual</strong>.
              </li>
              <li>
                <strong>Kejujuran Sensitivitas:</strong> Terdapat <strong>6 anak stunting</strong> yang masih terlewat oleh model penimbangan karena tinggi badan tidak diukur saat skrining. Oleh karena itu, skrining ini bukan pengganti pengukuran tinggi badan berkala.
              </li>
              <li>
                <strong>Ambang batas 0,60 (Target recall 70% di data latih):</strong> Mengisolasi <strong>{t.tinggi?.jumlah_anak ?? 22} anak</strong> dengan indikasi risiko paling tinggi untuk diprioritaskan rujukannya.
              </li>
            </ul>
          </div>

          <div className="clinical-ethics-note">
            <strong>Pernyataan Etika Medis:</strong> Hasil skrining GROWELL adalah alat pendukung keputusan bagi kader Posyandu untuk mendeteksi dini anak yang mengalami hambatan pertumbuhan, bukan vonis diagnosis stunting. Diagnosis stunting definitif mutlak ditetapkan oleh tenaga kesehatan Puskesmas menggunakan standar baku antropometri WHO (TB/U &lt; -2 SD).
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
