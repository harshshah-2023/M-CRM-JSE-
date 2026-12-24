@echo off
title MINI CRM
cd /d "%~dp0"
if not exist node_modules call npm install || goto :failed
if not exist dist\index.html call npm run build || goto :failed
node server\index.ts --open
if errorlevel 1 pause
exit /b
:failed
echo.
echo Setup failed. See the messages above.
pause
