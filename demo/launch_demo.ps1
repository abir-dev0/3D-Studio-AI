# Lance le backend FastAPI et le frontend Vite pour la démonstration 3D Studio AI
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "Démarrage du serveur FastAPI (http://127.0.0.1:8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload"

Write-Host "Démarrage de l'interface web React/Three.js..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm run dev"

Write-Host "Application prête sur http://127.0.0.1:5173 (ou 5174)" -ForegroundColor Yellow
