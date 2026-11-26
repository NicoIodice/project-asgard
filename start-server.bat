@echo off
rem Starts a local web server for Thor Plan (the app reads JSON files, so it needs HTTP).
rem Usage: start-server.bat [port]   (default 8600)
setlocal
cd /d "%~dp0"
set PORT=%~1
if "%PORT%"=="" set PORT=8600

where python >nul 2>nul
if errorlevel 1 (
  where py >nul 2>nul
  if errorlevel 1 (
    echo Python was not found. Install it from https://www.python.org/downloads/ and try again.
    pause
    exit /b 1
  )
  set PY=py
) else (
  set PY=python
)

echo Serving %cd% at http://localhost:%PORT%/  (Ctrl+C to stop)
start "" "http://localhost:%PORT%/"
%PY% -m http.server %PORT% --bind 127.0.0.1
endlocal
