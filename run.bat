@echo off
echo ===================================================
echo  Sistem Skrining Stunting Balita - Kelompok 13
echo ===================================================

echo [1/2] Memulai server Backend Flask...
start "Backend Flask (Kelompok 13)" cmd /k "cd /d %~dp0backend && venv\Scripts\python.exe app.py"

echo [2/2] Memulai server Frontend Vite...
start "Frontend Vite (Kelompok 13)" cmd /k "cd /d %~dp0frontend && (npm.cmd run dev 2>nul || npm run dev)"

echo.
echo ===================================================
echo  Server sedang berjalan di jendela terpisah!
echo  Backend  : http://127.0.0.1:5000
echo  Frontend : http://localhost:5173
echo ===================================================
