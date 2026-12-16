@echo off
cd /d "%~dp0"
title Aquarium Studio - phone mode
echo Starting for phone access (same Wi-Fi). Look for the http://192... address below.
python serve.py --lan --no-browser
pause
