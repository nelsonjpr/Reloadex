#!/usr/bin/env python3
"""
Script para validar datos de Pokémon en reloadex.json
Busca:
- Pokémon sin tipos
- Pokémon con tipos sospechosos
- Movimientos que no deberían estar (como "tambor" en Pokémon que no lo aprenden)
"""

import json
import sys
from pathlib import Path
from collections import defaultdict

# Tipos válidos
VALID_TYPES = {
    'normal', 'fire', 'water', 'electric', 'grass', 'ice',
    'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
    'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'
}

# Movimientos sospechosos que suelen estar mal asignados
SUSPICIOUS_MOVES = ['tambor', 'drum', 'metronome']

def load_json(filepath):
    """Carga un archivo JSON"""
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)

def validate_types(pokemon_list):
    """Valida los tipos de cada Pokémon"""
    issues = []
    
    for pkmn in pokemon_list:
        pid = pkmn.get('id')
        name = pkmn.get('name', pkmn.get('displayName', 'Unknown'))
        types = pkmn.get('types', [])
        
        # Pokémon sin tipos
        if not types or len(types) == 0:
            issues.append({
                'id': pid,
                'name': name,
                'issue': 'NO_TYPES',
                'detail': 'Pokémon sin tipos definidos'
            })
            continue
        
        # Tipos inválidos
        for t in types:
            if t not in VALID_TYPES:
                issues.append({
                    'id': pid,
                    'name': name,
                    'issue': 'INVALID_TYPE',
                    'detail': f'Tipo inválido: {t}'
                })
    
    return issues

def validate_moves(pokemon_list, learnsets):
    """Valida los movimientos de cada Pokémon"""
    issues = []
    
    # Crear índice de learnsets por Pokémon
    learnset_by_id = {}
    for entry in learnsets:
        pid = entry.get('pokemonId')
        if pid:
            learnset_by_id[pid] = entry.get('moves', [])
    
    for pkmn in pokemon_list:
        pid = pkmn.get('id')
        name = pkmn.get('name', pkmn.get('displayName', 'Unknown'))
        
        # Obtener moves del learnset
        moves = learnset_by_id.get(pid, [])
        
        if not moves:
            continue
        
        # Buscar movimientos sospechosos
        for move in moves:
            move_name = move.get('name', '').lower() if isinstance(move, dict) else str(move).lower()
            
            for suspicious in SUSPICIOUS_MOVES:
                if suspicious in move_name:
                    issues.append({
                        'id': pid,
                        'name': name,
                        'issue': 'SUSPICIOUS_MOVE',
                        'detail': f'Movimiento sospechoso: {move_name}'
                    })
    
    return issues

def analyze_type_distribution(pokemon_list):
    """Analiza la distribución de tipos"""
    type_counts = defaultdict(int)
    no_type_count = 0
    
    for pkmn in pokemon_list:
        types = pkmn.get('types', [])
        if not types:
            no_type_count += 1
        else:
            for t in types:
                type_counts[t] += 1
    
    return type_counts, no_type_count

def main():
    # Rutas de archivos
    base_path = Path(__file__).parent.parent
    reloadex_path = base_path / 'data' / 'reloadex.json'
    learnsets_path = base_path / 'data' / 'learnsets.json'
    
    # Cargar datos
    print("Cargando datos...")
    pokemon_list = load_json(reloadex_path)
    learnsets = load_json(learnsets_path)
    
    print(f"Total Pokémon: {len(pokemon_list)}")
    print(f"Total Learnsets: {len(learnsets)}")
    print("-" * 80)
    
    # Validar tipos
    print("\n🔍 VALIDANDO TIPOS...")
    type_issues = validate_types(pokemon_list)
    
    if type_issues:
        print(f"\n⚠️  Encontrados {len(type_issues)} problemas de tipos:")
        for issue in type_issues[:50]:  # Mostrar primeros 50
            print(f"  #{issue['id']:4d} {issue['name']:20s} → {issue['detail']}")
        if len(type_issues) > 50:
            print(f"  ... y {len(type_issues) - 50} más")
    else:
        print("✅ Todos los Pokémon tienen tipos válidos")
    
    # Validar movimientos
    print("\n🔍 VALIDANDO MOVIMIENTOS...")
    move_issues = validate_moves(pokemon_list, learnsets)
    
    if move_issues:
        print(f"\n⚠️  Encontrados {len(move_issues)} movimientos sospechosos:")
        for issue in move_issues[:30]:  # Mostrar primeros 30
            print(f"  #{issue['id']:4d} {issue['name']:20s} → {issue['detail']}")
        if len(move_issues) > 30:
            print(f"  ... y {len(move_issues) - 30} más")
    else:
        print("✅ No se encontraron movimientos sospechosos")
    
    # Análisis de distribución
    print("\n📊 DISTRIBUCIÓN DE TIPOS:")
    type_counts, no_type_count = analyze_type_distribution(pokemon_list)
    
    if no_type_count > 0:
        print(f"\n❌ Pokémon SIN TIPOS: {no_type_count}")
    
    print("\nPokémon por tipo:")
    for type_name in sorted(VALID_TYPES):
        count = type_counts.get(type_name, 0)
        if count > 0:
            bar = "█" * min(50, count // 5)
            print(f"  {type_name:12s}: {count:3d} {bar}")
    
    # Resumen
    print("\n" + "=" * 80)
    print("RESUMEN:")
    print(f"  • Pokémon sin tipos: {len([i for i in type_issues if i['issue'] == 'NO_TYPES'])}")
    print(f"  • Pokémon con tipos inválidos: {len([i for i in type_issues if i['issue'] == 'INVALID_TYPE'])}")
    print(f"  • Movimientos sospechosos: {len(move_issues)}")
    print("=" * 80)
    
    # Guardar reporte detallado
    report_path = base_path / 'scripts' / 'validation_report.json'
    report = {
        'type_issues': type_issues,
        'move_issues': move_issues,
        'type_distribution': dict(type_counts),
        'no_type_count': no_type_count,
        'summary': {
            'total_pokemon': len(pokemon_list),
            'pokemon_no_types': len([i for i in type_issues if i['issue'] == 'NO_TYPES']),
            'pokemon_invalid_types': len([i for i in type_issues if i['issue'] == 'INVALID_TYPE']),
            'suspicious_moves': len(move_issues)
        }
    }
    
    with open(report_path, 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    
    print(f"\n📄 Reporte completo guardado en: {report_path}")
    
    # Salir con código de error si hay problemas
    if type_issues or move_issues:
        sys.exit(1)
    
    sys.exit(0)

if __name__ == '__main__':
    main()
