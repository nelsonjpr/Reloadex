#!/usr/bin/env python3
"""
Script simplificado para revisar tipos faltantes en Pokémon
"""

import json
from pathlib import Path

# Tipos válidos
VALID_TYPES = {
    'normal', 'fire', 'water', 'electric', 'grass', 'ice',
    'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
    'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'
}

def main():
    # Cargar datos
    base_path = Path(__file__).parent.parent
    reloadex_path = base_path / 'data' / 'reloadex.json'
    
    with open(reloadex_path, 'r', encoding='utf-8') as f:
        pokemon_list = json.load(f)
    
    print(f"Total Pokémon en dataset: {len(pokemon_list)}\n")
    print("=" * 100)
    
    # Contadores
    no_types = []
    invalid_types = []
    valid_count = 0
    
    # Revisar cada Pokémon
    for pkmn in pokemon_list:
        pid = pkmn.get('id')
        name = pkmn.get('name', pkmn.get('displayName', 'Unknown'))
        types = pkmn.get('types', [])
        
        # Pokémon sin tipos
        if not types or len(types) == 0:
            no_types.append({'id': pid, 'name': name})
            continue
        
        # Tipos inválidos
        has_invalid = False
        for t in types:
            if t not in VALID_TYPES:
                invalid_types.append({
                    'id': pid,
                    'name': name,
                    'types': types,
                    'invalid_type': t
                })
                has_invalid = True
                break
        
        if not has_invalid:
            valid_count += 1
    
    # Reporte de Pokémon sin tipos
    if no_types:
        print(f"\n❌ POKÉMON SIN TIPOS ({len(no_types)}):")
        print("-" * 100)
        for p in no_types:
            print(f"  #{p['id']:4d} - {p['name']}")
    
    # Reporte de tipos inválidos
    if invalid_types:
        print(f"\n⚠️  POKÉMON CON TIPOS INVÁLIDOS ({len(invalid_types)}):")
        print("-" * 100)
        for p in invalid_types:
            print(f"  #{p['id']:4d} - {p['name']:25s} → Tipos: {p['types']} (Inválido: {p['invalid_type']})")
    
    # Resumen
    print("\n" + "=" * 100)
    print("RESUMEN:")
    print(f"  ✅ Pokémon con tipos válidos: {valid_count}")
    print(f"  ❌ Pokémon SIN tipos: {len(no_types)}")
    print(f"  ⚠️  Pokémon con tipos INVÁLIDOS: {len(invalid_types)}")
    print(f"  📊 Total problemas: {len(no_types) + len(invalid_types)}")
    print("=" * 100)
    
    # Guardar lista de IDs problemáticos
    if no_types or invalid_types:
        problem_ids = [p['id'] for p in no_types + invalid_types]
        output_path = base_path / 'scripts' / 'pokemon_without_types.json'
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump({
                'no_types': no_types,
                'invalid_types': invalid_types,
                'problem_ids': sorted(problem_ids)
            }, f, indent=2, ensure_ascii=False)
        
        print(f"\n📄 Lista de IDs problemáticos guardada en: pokemon_without_types.json")

if __name__ == '__main__':
    main()
