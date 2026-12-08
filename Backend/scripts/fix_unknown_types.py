#!/usr/bin/env python3
"""
Corrige los tipos "unknown" en el dataset
- Mewthree (500, 2249): Psíquico (tipo base, sin tabla equipada)
- MissingNo (1000): Normal/Flying (tipo clásico del glitch)
"""

import json
from pathlib import Path

def main():
    # Rutas
    base_path = Path(__file__).parent.parent
    backend_reloadex = base_path / 'data' / 'reloadex.json'
    frontend_reloadex = base_path.parent / 'Frontend' / 'public' / 'datasets' / 'reloadex.json'
    
    # Correcciones
    TYPE_FIXES = {
        500: ['psychic'],      # Mewthree - tipo base Psíquico (cambia con habilidad Quimera)
        1000: ['normal', 'flying'],  # MissingNo - tipo Normal/Volador (glitch clásico)
        2249: ['psychic'],     # Mewthree forma Star - tipo base Psíquico
    }
    
    for file_path in [backend_reloadex, frontend_reloadex]:
        if not file_path.exists():
            print(f"❌ No existe: {file_path}")
            continue
        
        print(f"\n📝 Procesando: {file_path}")
        
        # Cargar
        with open(file_path, 'r', encoding='utf-8') as f:
            pokemon_list = json.load(f)
        
        # Aplicar correcciones
        fixed_count = 0
        for pkmn in pokemon_list:
            pid = pkmn.get('id')
            if pid in TYPE_FIXES:
                old_types = pkmn.get('types', [])
                new_types = TYPE_FIXES[pid]
                pkmn['types'] = new_types
                pkmn['typesSource'] = 'manual-fix'
                
                name = pkmn.get('name', 'Unknown')
                print(f"  ✅ #{pid:4d} {name:20s} | {old_types} → {new_types}")
                fixed_count += 1
        
        # Guardar
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(pokemon_list, f, indent=2, ensure_ascii=False)
        
        print(f"\n  💾 Guardado: {fixed_count} correcciones aplicadas")
    
    print("\n✅ Tipos corregidos en ambos archivos (Backend y Frontend)")
    print("\n📋 Correcciones aplicadas:")
    print("  • Mewthree (#500): unknown → psychic")
    print("  • MissingNo (#1000): unknown → normal/flying")  
    print("  • Mewthree Star (#2249): unknown → psychic")

if __name__ == '__main__':
    main()
