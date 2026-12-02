@echo off
setlocal
cd /d "%~dp0"
if not exist "package.json" goto pasta
if not exist "scripts\hestia.mjs" goto pasta
where node >nul 2>&1 || goto requisitos
where npm.cmd >nul 2>&1 || goto requisitos
rem Banco separado de demonstracao, sem apagar o banco original.
set "DATABASE_URL=sqlite:///./hestia-demo.db"
set "AUTO_SEED_DEMO=true"
set "SUPER_ADMIN_NAME=sindico"
set "SUPER_ADMIN_EMAIL=faetec@gmail.com"
set "SUPER_ADMIN_INITIAL_PASSWORD=12345678"
if not exist "node_modules\.bin\vite.cmd" (
    call npm.cmd install
    if errorlevel 1 goto erro
)
if not exist "backend\.venv\Scripts\python.exe" goto setup
if not exist "backend\.env" goto setup
"backend\.venv\Scripts\python.exe" -c "import fastapi, uvicorn, sqlalchemy, alembic, pwdlib, jwt, pydantic_settings, app" >nul 2>&1
if errorlevel 1 goto setup
goto iniciar
:setup
node scripts/hestia.mjs setup
if errorlevel 1 goto erro
:iniciar
start "HESTIA - API" cmd /k node scripts/hestia.mjs api
start "HESTIA - Site" cmd /k npm.cmd run dev -- --host 127.0.0.1
rem Aguarda API e site antes de abrir o navegador.
powershell -NoProfile -Command "for ($i=0; $i -lt 60; $i++) { try { $a=Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4000/api/health -TimeoutSec 2; $b=Invoke-WebRequest -UseBasicParsing http://localhost:3000 -TimeoutSec 2; if ($a.StatusCode -eq 200 -and $b.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 goto erro
start "" "http://localhost:3000"
echo Usuario: sindico
echo Senha: 12345678
exit /b 0
:pasta
echo Coloque este BAT na pasta do projeto, ao lado de package.json.
goto erro
:requisitos
echo Instale Node.js 22 LTS e Python 3.11 ou superior e tente novamente.
:erro
echo Falha na inicializacao. Confira as mensagens nos terminais.
pause
exit /b 1
