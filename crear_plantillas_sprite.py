#!/usr/bin/env python3
"""
Script para crear plantillas de sprites personalizados para Pokémon Reloaded
Genera archivos BMP con las dimensiones correctas y fondo magenta para transparencia
"""

from PIL import Image
import os

# Color magenta para transparencia
MAGENTA = (255, 0, 255)

# Dimensiones de los sprites
WALKING_WIDTH = 76
WALKING_HEIGHT = 31
BATTLE_SIZE = 80

def crear_sprite_walking(nombre_archivo, ancho=WALKING_WIDTH, alto=WALKING_HEIGHT):
    """Crea un sprite de caminata con 4 frames (strip4)"""
    img = Image.new('RGB', (ancho, alto), MAGENTA)
    
    # Dibuja líneas guía para los 4 frames (cada frame es 19 píxeles de ancho)
    # Esto ayuda a ver dónde va cada frame
    pixels = img.load()
    
    # Líneas verticales separando frames (en blanco para que se vean)
    for frame in range(1, 4):
        x = frame * 19
        for y in range(alto):
            pixels[x, y] = (200, 200, 200)  # Gris claro
    
    # Línea horizontal central como guía
    y_centro = alto // 2
    for x in range(ancho):
        if pixels[x, y_centro] != (200, 200, 200):  # No sobrescribir líneas de frame
            pixels[x, y_centro] = (220, 220, 220)
    
    img.save(nombre_archivo, 'BMP')
    print(f"✓ Creado: {nombre_archivo} ({ancho}×{alto})")

def crear_battle_sprite(nombre_archivo, tamaño=BATTLE_SIZE):
    """Crea un battle sprite"""
    img = Image.new('RGB', (tamaño, tamaño), MAGENTA)
    
    # Dibuja cruz guía en el centro
    pixels = img.load()
    centro = tamaño // 2
    
    # Línea vertical central
    for y in range(tamaño):
        pixels[centro, y] = (200, 200, 200)
    
    # Línea horizontal central
    for x in range(tamaño):
        pixels[x, centro] = (200, 200, 200)
    
    img.save(nombre_archivo, 'BMP')
    print(f"✓ Creado: {nombre_archivo} ({tamaño}×{tamaño})")

def crear_plantillas_completas(nombre_personaje, carpeta_destino="."):
    """Crea todas las plantillas necesarias para un sprite personalizado"""
    
    # Crear carpeta si no existe
    carpeta = os.path.join(carpeta_destino, f"Plantillas_{nombre_personaje}")
    os.makedirs(carpeta, exist_ok=True)
    
    print(f"\n🎨 Creando plantillas para: {nombre_personaje}")
    print(f"📁 Carpeta: {carpeta}\n")
    
    # Lista de sprites de caminata a crear
    sprites_walking = [
        f"{nombre_personaje}_D_strip4.bmp",      # Down (Abajo)
        f"{nombre_personaje}_U_strip4.bmp",      # Up (Arriba)
        f"{nombre_personaje}_R_strip4.bmp",      # Right (Derecha)
        f"{nombre_personaje}_DB_strip4.bmp",     # Down Bike (Abajo corriendo)
        f"{nombre_personaje}_UB_strip4.bmp",     # Up Bike (Arriba corriendo)
        f"{nombre_personaje}_RB_strip4.bmp",     # Right Bike (Derecha corriendo)
        f"{nombre_personaje}_P_D_strip4.bmp",    # Pesca Down
        f"{nombre_personaje}_P_U_strip4.bmp",    # Pesca Up
        f"{nombre_personaje}_P_R_strip4.bmp",    # Pesca Right
        f"{nombre_personaje}_Gira_strip4.bmp",   # Girando
    ]
    
    print("Walking/Running/Fishing Sprites:")
    for sprite in sprites_walking:
        ruta = os.path.join(carpeta, sprite)
        crear_sprite_walking(ruta)
    
    print("\nBattle Sprite:")
    battle_sprite = f"spr_{nombre_personaje}.bmp"
    ruta_battle = os.path.join(carpeta, battle_sprite)
    crear_battle_sprite(ruta_battle)
    
    # Crear archivo README con instrucciones
    readme_path = os.path.join(carpeta, "README.txt")
    with open(readme_path, 'w', encoding='utf-8') as f:
        f.write(f"Plantillas de Sprite para: {nombre_personaje}\n")
        f.write("=" * 50 + "\n\n")
        f.write("INSTRUCCIONES:\n\n")
        f.write("1. Abre cada archivo .bmp en tu editor de píxeles favorito\n")
        f.write("2. Las líneas grises son GUÍAS (bórralas antes de guardar)\n")
        f.write("3. El fondo MAGENTA (#FF00FF) es para transparencia (no lo cambies)\n")
        f.write("4. Para walking sprites: cada cuadro de 19×31 es un frame de animación\n")
        f.write("5. Para battle sprite: dibuja tu personaje en 80×80\n")
        f.write("6. Guarda todos los archivos editados\n")
        f.write("7. Comprime toda la carpeta en un .ZIP\n")
        f.write("8. Carga el ZIP en el juego\n\n")
        f.write("ARCHIVOS INCLUIDOS:\n\n")
        for sprite in sprites_walking:
            f.write(f"  • {sprite} (76×31 píxeles, 4 frames)\n")
        f.write(f"  • {battle_sprite} (80×80 píxeles)\n\n")
        f.write("¡Buena suerte con tu sprite! 🎨\n")
    
    print(f"\n✓ README creado: {readme_path}")
    print(f"\n✅ ¡Plantillas creadas exitosamente!")
    print(f"📁 Ubicación: {os.path.abspath(carpeta)}")
    print(f"\n💡 Siguiente paso: Edita los archivos BMP con tu editor favorito")
    print(f"   y luego comprime la carpeta en un archivo .zip\n")

if __name__ == "__main__":
    import sys
    
    print("=" * 60)
    print("  GENERADOR DE PLANTILLAS - POKÉMON RELOADED")
    print("=" * 60)
    
    if len(sys.argv) > 1:
        nombre = sys.argv[1]
    else:
        nombre = input("\n¿Cómo se llamará tu personaje? (ej: Kirito, Asuna, etc.): ").strip()
        
        if not nombre:
            print("❌ Error: Debes proporcionar un nombre")
            sys.exit(1)
    
    # Limpiar el nombre (quitar espacios y caracteres especiales)
    nombre = nombre.replace(" ", "_")
    nombre = "".join(c for c in nombre if c.isalnum() or c == "_")
    
    # Crear las plantillas
    crear_plantillas_completas(nombre)
