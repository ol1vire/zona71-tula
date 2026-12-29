@echo off
chcp 65001 >nul
start "" /B python server.py
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:8091 nokey@localhost.run
pause
