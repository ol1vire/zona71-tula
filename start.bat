@echo off
chcp 65001 >nul
start "" http://localhost:8091
python server.py
pause
