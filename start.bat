@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "node_modules\vite" (
    echo Первый запуск: устанавливаю зависимости...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo.
        echo Не удалось установить зависимости. Проверьте, что установлен Node.js.
        pause
        exit /b 1
    )
)

echo Запускаю игру в браузере...
call npm run dev
pause
