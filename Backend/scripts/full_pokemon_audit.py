#!/usr/bin/env python3
"""
Auditoría completa de todos los Pokémon
Genera un reporte detallado en HTML para revisar fácilmente
"""

import json
from pathlib import Path
from collections import defaultdict

VALID_TYPES = {
    'normal', 'fire', 'water', 'electric', 'grass', 'ice',
    'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
    'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy', 'unknown'
}

TYPE_COLORS = {
    'normal': '#A8A878', 'fire': '#F08030', 'water': '#6890F0',
    'electric': '#F8D030', 'grass': '#78C850', 'ice': '#98D8D8',
    'fighting': '#C03028', 'poison': '#A040A0', 'ground': '#E0C068',
    'flying': '#A890F0', 'psychic': '#F85888', 'bug': '#A8B820',
    'rock': '#B8A038', 'ghost': '#705898', 'dragon': '#7038F8',
    'dark': '#705848', 'steel': '#B8B8D0', 'fairy': '#EE99AC',
    'unknown': '#68A090'
}

def main():
    base_path = Path(__file__).parent.parent
    reloadex_path = base_path / 'data' / 'reloadex.json'
    
    print("Cargando datos...")
    with open(reloadex_path, 'r', encoding='utf-8') as f:
        pokemon_list = json.load(f)
    
    print(f"Total Pokémon: {len(pokemon_list)}")
    
    # Generar HTML
    html = ['<!DOCTYPE html><html><head><meta charset="UTF-8">']
    html.append('<title>Auditoría Pokémon - Reloadex</title>')
    html.append('<style>')
    html.append('body { font-family: Arial, sans-serif; padding: 20px; background: #1a1a2e; color: #eee; }')
    html.append('h1 { color: #DC143C; }')
    html.append('.pokemon { background: #16213e; border: 1px solid #0f3460; padding: 15px; margin: 10px 0; border-radius: 8px; }')
    html.append('.pokemon-header { display: flex; align-items: center; gap: 15px; margin-bottom: 10px; }')
    html.append('.pokemon-id { font-weight: bold; font-size: 14px; color: #888; min-width: 60px; }')
    html.append('.pokemon-name { font-size: 18px; font-weight: bold; flex: 1; }')
    html.append('.types { display: flex; gap: 8px; flex-wrap: wrap; }')
    html.append('.type { padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: bold; text-transform: uppercase; color: white; }')
    html.append('.no-types { color: #ff4444; font-weight: bold; }')
    html.append('.moves { margin-top: 10px; padding: 10px; background: #0f1419; border-radius: 4px; font-size: 12px; }')
    html.append('.moves-title { font-weight: bold; margin-bottom: 5px; color: #DC143C; }')
    html.append('.move-list { color: #aaa; line-height: 1.6; }')
    html.append('.stats { margin-top: 8px; font-size: 11px; color: #999; }')
    html.append('.problem { border-left: 4px solid #ff4444; }')
    html.append('.summary { background: #0f3460; padding: 20px; border-radius: 8px; margin-bottom: 20px; }')
    html.append('.summary h2 { margin-top: 0; color: #DC143C; }')
    html.append('.filter-box { background: #16213e; padding: 15px; margin-bottom: 20px; border-radius: 8px; }')
    html.append('.filter-box input { padding: 8px; width: 300px; font-size: 14px; border-radius: 4px; border: 1px solid #0f3460; background: #1a1a2e; color: #eee; }')
    html.append('</style>')
    html.append('</head><body>')
    
    html.append('<h1>🔍 Auditoría Completa - Pokémon Reloadex</h1>')
    
    # Resumen
    no_types_count = sum(1 for p in pokemon_list if not p.get('types'))
    invalid_types_count = sum(1 for p in pokemon_list 
                              if p.get('types') and any(t not in VALID_TYPES for t in p['types']))
    
    html.append('<div class="summary">')
    html.append(f'<h2>📊 Resumen</h2>')
    html.append(f'<p>Total Pokémon: <strong>{len(pokemon_list)}</strong></p>')
    html.append(f'<p>✅ Con tipos válidos: <strong>{len(pokemon_list) - no_types_count - invalid_types_count}</strong></p>')
    html.append(f'<p>❌ Sin tipos: <strong>{no_types_count}</strong></p>')
    html.append(f'<p>⚠️ Con tipos inválidos: <strong>{invalid_types_count}</strong></p>')
    html.append('</div>')
    
    # Filtro de búsqueda
    html.append('<div class="filter-box">')
    html.append('<label>🔎 Buscar Pokémon: <input type="text" id="searchBox" placeholder="Nombre o ID..." onkeyup="filterPokemon()"></label>')
    html.append('</div>')
    
    html.append('<div id="pokemonList">')
    
    # Lista de Pokémon
    for pkmn in pokemon_list:
        pid = pkmn.get('id')
        name = pkmn.get('name', pkmn.get('displayName', 'Unknown'))
        types = pkmn.get('types', [])
        moves = pkmn.get('moves', [])
        stats = pkmn.get('stats', {})
        abilities = pkmn.get('abilities', [])
        
        has_problem = not types or any(t not in VALID_TYPES for t in types)
        problem_class = ' problem' if has_problem else ''
        
        html.append(f'<div class="pokemon{problem_class}" data-name="{name.lower()}" data-id="{pid}">')
        html.append('<div class="pokemon-header">')
        html.append(f'<span class="pokemon-id">#{pid:04d}</span>')
        html.append(f'<span class="pokemon-name">{name}</span>')
        html.append('</div>')
        
        # Tipos
        html.append('<div class="types">')
        if not types:
            html.append('<span class="no-types">❌ SIN TIPOS</span>')
        else:
            for t in types:
                color = TYPE_COLORS.get(t, '#888')
                html.append(f'<span class="type" style="background: {color};">{t}</span>')
        html.append('</div>')
        
        # Stats básicas
        if stats:
            total = sum(stats.values()) if isinstance(stats, dict) else 0
            html.append(f'<div class="stats">Total stats: {total} | ')
            html.append(f'HP: {stats.get("hp", 0)} | ')
            html.append(f'Atk: {stats.get("attack", 0)} | ')
            html.append(f'Def: {stats.get("defense", 0)} | ')
            html.append(f'Sp.Atk: {stats.get("spAttack", 0)} | ')
            html.append(f'Sp.Def: {stats.get("spDefense", 0)} | ')
            html.append(f'Speed: {stats.get("speed", 0)}')
            html.append('</div>')
        
        # Habilidades
        if abilities:
            ability_names = []
            for ab in abilities:
                if isinstance(ab, dict):
                    ab_name = ab.get('name', ab.get('key', ''))
                    if ab.get('hidden'):
                        ab_name += ' (Oculta)'
                    ability_names.append(ab_name)
                else:
                    ability_names.append(str(ab))
            if ability_names:
                html.append(f'<div class="stats">Habilidades: {", ".join(ability_names)}</div>')
        
        # Movimientos (si existen)
        if moves and len(moves) > 0:
            html.append('<div class="moves">')
            html.append(f'<div class="moves-title">📚 Movimientos ({len(moves)})</div>')
            move_names = []
            for move in moves[:20]:  # Mostrar solo los primeros 20
                if isinstance(move, dict):
                    move_names.append(move.get('name', 'Unknown'))
                else:
                    move_names.append(str(move))
            html.append(f'<div class="move-list">{", ".join(move_names)}</div>')
            if len(moves) > 20:
                html.append(f'<div class="move-list">... y {len(moves) - 20} más</div>')
            html.append('</div>')
        
        html.append('</div>')
    
    html.append('</div>')
    
    # Script de búsqueda
    html.append('<script>')
    html.append('''
    function filterPokemon() {
        const search = document.getElementById('searchBox').value.toLowerCase();
        const pokemon = document.querySelectorAll('.pokemon');
        pokemon.forEach(p => {
            const name = p.getAttribute('data-name');
            const id = p.getAttribute('data-id');
            if (name.includes(search) || id.includes(search)) {
                p.style.display = '';
            } else {
                p.style.display = 'none';
            }
        });
    }
    ''')
    html.append('</script>')
    
    html.append('</body></html>')
    
    # Guardar HTML
    output_path = base_path / 'scripts' / 'pokemon_audit.html'
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(html))
    
    print(f"\n✅ Reporte generado en: {output_path}")
    print(f"\n📂 Abre el archivo en tu navegador para revisar todos los Pokémon")
    print(f"\nProblemas encontrados:")
    print(f"  - Pokémon sin tipos: {no_types_count}")
    print(f"  - Pokémon con tipos inválidos: {invalid_types_count}")

if __name__ == '__main__':
    main()
