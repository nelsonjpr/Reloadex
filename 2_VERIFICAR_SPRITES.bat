@echo off
chcp 65001 >nul
title Verificar Sprites - Pokémon Reloaded

echo.
echo ═════════════════════════════════════════════════════════════
echo   VERIFICADOR DE SPRITES
echo   Pokémon Reloaded
echo ═════════════════════════════════════════════════════════════
echo.

REM Verificar si Python está instalado
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ ERROR: Python no está instalado.
    echo.
    pause
    exit /b 1
)

REM Pedir la carpeta con los sprites
echo Arrastra aquí la carpeta que contiene tus sprites
echo o escribe la ruta completa:
echo.
set /p carpeta="Ruta de la carpeta: "

REM Eliminar comillas si las hay
set carpeta=%carpeta:"=%

if not exist "%carpeta%" (
    echo.
    echo ❌ ERROR: La carpeta no existe: %carpeta%
    echo.
    pause
    exit /b 1
)

echo.
echo Verificando sprites en: %carpeta%
echo.

REM Ejecutar el verificador
python verificar_sprites.py "%carpeta%"

echo.
pause
