@echo off
setlocal
cd /d "%~dp0"
title MyGameJourney
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js para iniciar MyGameJourney.
  pause
  exit /b 1
)
node -e "fetch('http://127.0.0.1:5173/',{signal:AbortSignal.timeout(2000)}).then(r=>r.text()).then(t=>process.exit(t.includes('MyGameJourney')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://127.0.0.1:5173/"
  exit /b 0
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo MyGameJourney se abrira en tu navegador. Deja esta ventana abierta mientras lo usas.
call npm.cmd start -- --open
if not errorlevel 1 exit /b 0
:failed
echo No se pudo iniciar MyGameJourney. Revisa los mensajes anteriores.
pause
exit /b 1
