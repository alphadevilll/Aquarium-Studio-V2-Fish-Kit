@echo off
setlocal
cd /d "%~dp0"
title Aquarium Studio - local server
echo Starting Aquarium Studio...
echo.
where py >nul 2>nul
if not errorlevel 1 ( py -3 serve.py & goto end )
where python >nul 2>nul
if not errorlevel 1 ( python serve.py & goto end )
where uv >nul 2>nul
if not errorlevel 1 ( uv run --no-project --python 3.13 -- python serve.py & goto end )
if exist "%USERPROFILE%\.local\bin\uv.exe" ( "%USERPROFILE%\.local\bin\uv.exe" run --no-project --python 3.13 -- python serve.py & goto end )
echo Could not find Python or uv. Install Python 3 from python.org, then run this again.
:end
echo.
echo Aquarium server has stopped.
pause
