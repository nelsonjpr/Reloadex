#!/usr/bin/env pwsh
# Script de ayuda para configurar Supabase en Reloadex

Write-Host ""
Write-Host "🎮 Reloadex - Setup de Supabase" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

$projectRoot = $PSScriptRoot

# Verificar que estamos en el directorio correcto
if (-not (Test-Path "$projectRoot/Backend") -or -not (Test-Path "$projectRoot/Frontend")) {
    Write-Host "❌ Error: Este script debe ejecutarse desde la raíz del proyecto Reloadex" -ForegroundColor Red
    exit 1
}

Write-Host "📋 Checklist de configuración:" -ForegroundColor Yellow
Write-Host ""

# 1. Verificar archivos .env
$backendEnvExists = Test-Path "$projectRoot/Backend/.env"
$frontendEnvExists = Test-Path "$projectRoot/Frontend/.env"

Write-Host "1️⃣  Archivos de configuración:"
if ($backendEnvExists) {
    Write-Host "   ✅ Backend/.env existe" -ForegroundColor Green
} else {
    Write-Host "   ❌ Backend/.env no existe" -ForegroundColor Red
    Write-Host "      Creando desde .env.example..." -ForegroundColor Yellow
    Copy-Item "$projectRoot/Backend/.env.example" "$projectRoot/Backend/.env"
    Write-Host "      ✅ Creado. Edita Backend/.env con tus claves de Supabase" -ForegroundColor Green
}

if ($frontendEnvExists) {
    Write-Host "   ✅ Frontend/.env existe" -ForegroundColor Green
} else {
    Write-Host "   ❌ Frontend/.env no existe" -ForegroundColor Red
    Write-Host "      Creando desde .env.example..." -ForegroundColor Yellow
    Copy-Item "$projectRoot/Frontend/.env.example" "$projectRoot/Frontend/.env"
    Write-Host "      ✅ Creado. Edita Frontend/.env con tus claves de Supabase" -ForegroundColor Green
}

Write-Host ""
Write-Host "2️⃣  Variables de entorno requeridas en Backend/.env:"
Write-Host "   - RELOADEX_STORAGE=supabase" -ForegroundColor Gray
Write-Host "   - SUPABASE_URL=https://..." -ForegroundColor Gray
Write-Host "   - SUPABASE_ANON_KEY=eyJ..." -ForegroundColor Gray
Write-Host "   - SUPABASE_SERVICE_ROLE_KEY=eyJ..." -ForegroundColor Gray
Write-Host "   - SUPABASE_JWT_SECRET=..." -ForegroundColor Gray

Write-Host ""
Write-Host "3️⃣  Variables de entorno requeridas en Frontend/.env:"
Write-Host "   - VITE_SUPABASE_URL=https://..." -ForegroundColor Gray
Write-Host "   - VITE_SUPABASE_ANON_KEY=eyJ..." -ForegroundColor Gray
Write-Host "   - VITE_API_URL=http://localhost:8000" -ForegroundColor Gray

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Menú de opciones
Write-Host "¿Qué deseas hacer?" -ForegroundColor Yellow
Write-Host "1) Verificar conexión con Supabase"
Write-Host "2) Cargar datos (seed) a Supabase"
Write-Host "3) Verificar seed (solo conteo, sin modificar)"
Write-Host "4) Ver guía completa de configuración"
Write-Host "5) Iniciar Backend (API)"
Write-Host "6) Iniciar Frontend"
Write-Host "7) Salir"
Write-Host ""

$option = Read-Host "Selecciona una opción (1-7)"

switch ($option) {
    "1" {
        Write-Host ""
        Write-Host "🔍 Verificando conexión con Supabase..." -ForegroundColor Cyan
        Set-Location "$projectRoot/Backend"
        python scripts/check_supabase_connection.py
        Set-Location $projectRoot
    }
    "2" {
        Write-Host ""
        Write-Host "📦 Cargando datos a Supabase..." -ForegroundColor Cyan
        Write-Host "⚠️  Esto puede tardar 2-5 minutos" -ForegroundColor Yellow
        Set-Location "$projectRoot/Backend"
        python scripts/seed_supabase.py
        Set-Location $projectRoot
    }
    "3" {
        Write-Host ""
        Write-Host "✅ Verificando datos en Supabase..." -ForegroundColor Cyan
        Set-Location "$projectRoot/Backend"
        python scripts/seed_supabase.py --verify-only
        Set-Location $projectRoot
    }
    "4" {
        Write-Host ""
        Write-Host "📚 Abriendo guía de configuración..." -ForegroundColor Cyan
        if (Test-Path "$projectRoot/Docs/GUIA_CONFIGURACION_SUPABASE.md") {
            Start-Process "$projectRoot/Docs/GUIA_CONFIGURACION_SUPABASE.md"
        } else {
            Write-Host "❌ No se encontró el archivo de documentación" -ForegroundColor Red
        }
    }
    "5" {
        Write-Host ""
        Write-Host "🚀 Iniciando Backend..." -ForegroundColor Cyan
        Write-Host "   API estará disponible en http://localhost:8000" -ForegroundColor Gray
        Write-Host "   Docs en http://localhost:8000/docs" -ForegroundColor Gray
        Write-Host ""
        Set-Location "$projectRoot/Backend"
        
        # Verificar si existe venv
        if (-not (Test-Path ".venv")) {
            Write-Host "⚠️  No se encontró entorno virtual. Creando..." -ForegroundColor Yellow
            python -m venv .venv
            Write-Host "   Instalando dependencias..." -ForegroundColor Yellow
            .\.venv\Scripts\Activate.ps1
            pip install -r requirements.txt
        } else {
            .\.venv\Scripts\Activate.ps1
        }
        
        python -m uvicorn app.main:app --reload --port 8000
        Set-Location $projectRoot
    }
    "6" {
        Write-Host ""
        Write-Host "🚀 Iniciando Frontend..." -ForegroundColor Cyan
        Write-Host "   App estará disponible en http://localhost:5173" -ForegroundColor Gray
        Write-Host ""
        Set-Location "$projectRoot/Frontend"
        
        # Verificar si existen node_modules
        if (-not (Test-Path "node_modules")) {
            Write-Host "⚠️  No se encontraron dependencias. Instalando..." -ForegroundColor Yellow
            npm install
        }
        
        npm run dev
        Set-Location $projectRoot
    }
    "7" {
        Write-Host ""
        Write-Host "👋 ¡Hasta luego!" -ForegroundColor Cyan
        exit 0
    }
    default {
        Write-Host ""
        Write-Host "❌ Opción inválida" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "✅ Completado" -ForegroundColor Green
Write-Host ""
