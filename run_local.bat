@echo off
echo ===================================================
echo Starting NammaRoute Chennai (Backend + Frontend)
echo ===================================================

echo [1/2] Starting FastAPI backend on http://localhost:8000 ...
start "NammaRoute Backend (FastAPI)" cmd /k "cd backend && python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

timeout /t 3 /nobreak >nul

echo [2/2] Starting Vite frontend on http://localhost:5173 ...
start "NammaRoute Frontend (Vite)" cmd /k "npm run dev -- --port 5173"

echo.
echo ===================================================
echo Services started!
echo Frontend: http://localhost:5173
echo Backend API Docs: http://localhost:8000/docs
echo ===================================================

