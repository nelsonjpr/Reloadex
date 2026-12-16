@echo off
chcp 65001 >nul
title Crear Plantillas de Sprites - Pokémon Reloaded

echo.
echo ═════════════════════════════════════════════════════════════
echo   GENERADOR DE PLANTILLAS DE SPRITES
echo   Pokémon Reloaded
echo ═════════════════════════════════════════════════════════════
echo.

REM Verificar si Python está instalado
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ ERROR: Python no está instalado.
    echo.
    echo Por favor descarga e instala Python desde:
    echo https://www.python.org/downloads/
    echo.
    echo Durante la instalación, marca la opción "Add Python to PATH"
    echo.
    pause
    exit /b 1
)

echo ✓ Python detectado
echo.

REM Verificar si Pillow está instalado
python -c "import PIL" >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Pillow no está instalado. Instalando...
    echo.
    pip install pillow
    if %errorlevel% neq 0 (
        echo.
        echo ❌ ERROR: No se pudo instalar Pillow.
        echo.
        pause
        exit /b 1
    )
    echo.
    echo ✓ Pillow instalado correctamente
    echo.
) else (
    echo ✓ Pillow detectado
    echo.
)

REM Ejecutar el script de creación de plantillas
python crear_plantillas_sprite.py

echo.
echo ═════════════════════════════════════════════════════════════
echo.
pause
