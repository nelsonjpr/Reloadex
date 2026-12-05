#!/usr/bin/env python3
"""Script para verificar la conexión con Supabase y el estado de la base de datos."""

import sys
from pathlib import Path

# Agregar el directorio parent al path para importar app
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from app.core.config import get_settings
    from app.db.storage import SupabaseStorage, StorageError
except ImportError as e:
    print(f"❌ Error al importar módulos: {e}")
    print("💡 Asegúrate de estar en el directorio Backend/ y tener las dependencias instaladas")
    sys.exit(1)


def main():
    print("🔍 Verificando configuración de Supabase...\n")
    
    settings = get_settings()
    
    # Verificar variables de entorno
    print("1️⃣ Variables de entorno:")
    print(f"   RELOADEX_STORAGE: {settings.storage}")
    
    if settings.storage != "supabase":
        print(f"   ⚠️  El storage está en modo '{settings.storage}', no 'supabase'")
        print(f"   💡 Cambia RELOADEX_STORAGE=supabase en tu archivo .env")
        return False
    
    print(f"   SUPABASE_URL: {'✅ configurado' if settings.supabase_url else '❌ falta'}")
    print(f"   SUPABASE_ANON_KEY: {'✅ configurado' if settings.supabase_anon_key else '❌ falta'}")
    print(f"   SUPABASE_SERVICE_ROLE_KEY: {'✅ configurado' if settings.supabase_service_role_key else '❌ falta'}")
    print(f"   SUPABASE_JWT_SECRET: {'✅ configurado' if settings.supabase_jwt_secret else '❌ falta'}")
    
    if not all([
        settings.supabase_url,
        settings.supabase_anon_key,
        settings.supabase_service_role_key,
        settings.supabase_jwt_secret
    ]):
        print("\n❌ Faltan variables de entorno requeridas")
        print("💡 Asegúrate de configurar todas las claves en Backend/.env")
        return False
    
    print("\n2️⃣ Probando conexión con Supabase...")
    
    try:
        storage = SupabaseStorage(settings)
        print("   ✅ Conexión establecida correctamente")
    except StorageError as e:
        print(f"   ❌ Error al conectar: {e}")
        return False
    
    print("\n3️⃣ Verificando tablas y datos...")
    
    # Verificar datasets
    try:
        datasets = storage.list_dataset_names()
        print(f"   📦 Datasets encontrados: {len(datasets)}")
        expected_datasets = [
            "reloadex", "pokemonIndex", "teamData", "abilities",
            "legendaries", "moveCatalog", "movePp", "learnsets",
            "objectLocations", "itemGifts", "pokemonAreas", "quests",
            "puzzles", "guide", "faces", "formGroups", "equippableItems", "provenance"
        ]
        missing = set(expected_datasets) - set(datasets)
        if missing:
            print(f"   ⚠️  Datasets faltantes: {', '.join(missing)}")
            print(f"   💡 Ejecuta: python scripts/seed_supabase.py")
        else:
            print(f"   ✅ Todos los datasets esperados están presentes")
    except Exception as e:
        print(f"   ❌ Error al listar datasets: {e}")
        return False
    
    # Verificar conteos de entidades
    print("\n4️⃣ Conteo de registros:")
    
    counts = {
        "pokemon": 1561,
        "abilities": 314,
        "moves": 866,
        "items": 821,
        "quests": 144
    }
    
    all_ok = True
    for table, expected in counts.items():
        try:
            overrides = storage.list_entity_overrides(table)
            actual = len(overrides)
            status = "✅" if actual == expected else "⚠️"
            print(f"   {status} {table}: {actual}/{expected}")
            if actual != expected and actual == 0:
                print(f"      💡 Tabla vacía. Ejecuta: python scripts/seed_supabase.py")
                all_ok = False
            elif actual != expected:
                print(f"      ⚠️  Conteo diferente al esperado (puede ser normal si editaste datos)")
        except Exception as e:
            print(f"   ❌ {table}: Error al contar - {e}")
            all_ok = False
    
    print("\n" + "="*60)
    if all_ok:
        print("✅ ¡Todo OK! Supabase está configurado correctamente")
        print("\n🚀 Puedes iniciar el servidor con:")
        print("   uvicorn app.main:app --reload")
    else:
        print("⚠️  Hay algunos problemas que resolver")
        print("\n📚 Consulta la guía completa en:")
        print("   Docs/GUIA_CONFIGURACION_SUPABASE.md")
    print("="*60)
    
    return all_ok


if __name__ == "__main__":
    try:
        success = main()
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\n⏹️  Verificación cancelada")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Error inesperado: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
