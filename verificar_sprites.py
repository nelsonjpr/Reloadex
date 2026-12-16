#!/usr/bin/env python3
"""
Script para verificar que tus sprites personalizados cumplan con las especificaciones
antes de empaquetarlos para Pokémon Reloaded
"""

from PIL import Image
import os
import sys

# Colores
MAGENTA = (255, 0, 255)
RED = '\033[91m'
GREEN = '\033[92m'
YELLOW = '\033[93m'
BLUE = '\033[94m'
RESET = '\033[0m'

def verificar_dimensiones(ruta, ancho_esperado, alto_esperado):
    """Verifica que una imagen tenga las dimensiones correctas"""
    try:
        img = Image.open(ruta)
        ancho, alto = img.size
        img.close()
        
        if ancho == ancho_esperado and alto == alto_esperado:
            return True, f"{ancho}×{alto}"
        else:
            return False, f"{ancho}×{alto} (esperado: {ancho_esperado}×{alto_esperado})"
    except Exception as e:
        return False, f"Error: {str(e)}"

def verificar_fondo_magenta(ruta):
    """Verifica que la imagen tenga fondo magenta para transparencia"""
    try:
        img = Image.open(ruta)
        pixels = img.load()
        ancho, alto = img.size
        
        # Verifica las esquinas (deberían ser magenta)
        esquinas = [
            (0, 0),
            (ancho-1, 0),
            (0, alto-1),
            (ancho-1, alto-1)
        ]
        
        tiene_magenta = False
        for x, y in esquinas:
            pixel = pixels[x, y]
            if isinstance(pixel, int):  # Imagen en escala de grises
                pixel = (pixel, pixel, pixel)
            
            if pixel[:3] == MAGENTA:
                tiene_magenta = True
                break
        
        img.close()
        return tiene_magenta
        
    except Exception as e:
        return False

def verificar_sprite_set(carpeta, nombre_personaje):
    """Verifica que un set completo de sprites esté presente y sea válido"""
    
    print(f"\n{BLUE}{'='*70}{RESET}")
    print(f"{BLUE}  VERIFICADOR DE SPRITES - POKÉMON RELOADED{RESET}")
    print(f"{BLUE}{'='*70}{RESET}\n")
    
    print(f"📁 Carpeta: {carpeta}")
    print(f"👤 Personaje: {nombre_personaje}\n")
    
    # Lista de archivos esperados
    archivos_walking = [
        (f"{nombre_personaje}_D_strip4.bmp", 76, 31, "Caminar abajo"),
        (f"{nombre_personaje}_U_strip4.bmp", 76, 31, "Caminar arriba"),
        (f"{nombre_personaje}_R_strip4.bmp", 76, 31, "Caminar derecha"),
        (f"{nombre_personaje}_DB_strip4.bmp", 76, 31, "Correr abajo"),
        (f"{nombre_personaje}_UB_strip4.bmp", 76, 31, "Correr arriba"),
        (f"{nombre_personaje}_RB_strip4.bmp", 76, 31, "Correr derecha"),
        (f"{nombre_personaje}_P_D_strip4.bmp", 76, 31, "Pescar abajo"),
        (f"{nombre_personaje}_P_U_strip4.bmp", 76, 31, "Pescar arriba"),
        (f"{nombre_personaje}_P_R_strip4.bmp", 76, 31, "Pescar derecha"),
        (f"{nombre_personaje}_Gira_strip4.bmp", 76, 31, "Girar"),
    ]
    
    archivo_battle = (f"spr_{nombre_personaje}.bmp", 80, 80, "Battle sprite")
    
    todos_los_archivos = archivos_walking + [archivo_battle]
    
    errores = []
    advertencias = []
    exitosos = 0
    
    print("🔍 Verificando archivos...\n")
    
    for archivo, ancho, alto, descripcion in todos_los_archivos:
        ruta = os.path.join(carpeta, archivo)
        
        # Verificar existencia
        if not os.path.exists(ruta):
            print(f"  {RED}✗{RESET} {archivo}")
            print(f"    └─ {RED}ERROR: Archivo no encontrado{RESET}")
            errores.append(f"Falta {archivo}")
            continue
        
        # Verificar dimensiones
        dim_ok, dim_info = verificar_dimensiones(ruta, ancho, alto)
        
        # Verificar fondo magenta
        tiene_magenta = verificar_fondo_magenta(ruta)
        
        if dim_ok and tiene_magenta:
            print(f"  {GREEN}✓{RESET} {archivo}")
            print(f"    └─ {dim_info} • Fondo magenta OK • {descripcion}")
            exitosos += 1
        else:
            print(f"  {YELLOW}⚠{RESET} {archivo}")
            if not dim_ok:
                print(f"    ├─ {RED}Dimensiones incorrectas: {dim_info}{RESET}")
                errores.append(f"Dimensiones incorrectas en {archivo}")
            if not tiene_magenta:
                print(f"    └─ {YELLOW}Advertencia: No se detectó fondo magenta{RESET}")
                advertencias.append(f"Sin fondo magenta en {archivo}")
    
    # Resumen
    print(f"\n{BLUE}{'─'*70}{RESET}")
    print(f"\n📊 RESUMEN:")
    print(f"  • Total de archivos: {len(todos_los_archivos)}")
    print(f"  • {GREEN}Correctos: {exitosos}{RESET}")
    print(f"  • {RED}Errores: {len(errores)}{RESET}")
    print(f"  • {YELLOW}Advertencias: {len(advertencias)}{RESET}")
    
    if errores:
        print(f"\n{RED}❌ ERRORES ENCONTRADOS:{RESET}")
        for error in errores:
            print(f"  • {error}")
    
    if advertencias:
        print(f"\n{YELLOW}⚠️  ADVERTENCIAS:{RESET}")
        for adv in advertencias:
            print(f"  • {adv}")
        print(f"\n{YELLOW}Nota: El fondo magenta (#FF00FF) es necesario para transparencia.{RESET}")
    
    if not errores and not advertencias:
        print(f"\n{GREEN}✅ ¡Todos los sprites están correctos!{RESET}")
        print(f"\n{GREEN}Próximo paso:{RESET}")
        print(f"  1. Comprime todos los archivos .bmp en un archivo ZIP")
        print(f"  2. Asegúrate de que los archivos estén en la raíz del ZIP")
        print(f"  3. Carga el ZIP en Pokémon Reloaded")
        print(f"  4. ¡Disfruta tu personaje personalizado! 🎮")
    elif not errores:
        print(f"\n{YELLOW}⚠️  Los sprites están listos pero con advertencias.{RESET}")
        print(f"Puedes probarlos en el juego, pero verifica que se vean correctos.")
    else:
        print(f"\n{RED}❌ Corrige los errores antes de empaquetar.{RESET}")
    
    print(f"\n{BLUE}{'='*70}{RESET}\n")
    
    return len(errores) == 0

def main():
    if len(sys.argv) > 1:
        carpeta = sys.argv[1]
    else:
        carpeta = input("Ruta de la carpeta con los sprites: ").strip()
        if not carpeta:
            print(f"{RED}Error: Debes proporcionar una ruta{RESET}")
            return
    
    if not os.path.exists(carpeta):
        print(f"{RED}Error: La carpeta no existe: {carpeta}{RESET}")
        return
    
    # Intentar detectar el nombre del personaje
    archivos = os.listdir(carpeta)
    nombres_posibles = set()
    
    for archivo in archivos:
        # Buscar archivos battle sprite (más confiable)
        if archivo.startswith("spr_") and archivo.endswith(".bmp"):
            nombre = archivo.replace("spr_", "").replace(".bmp", "")
            nombres_posibles.add(nombre)
    
    # Si no se encontró, buscar en walking sprites básicos (no variantes de pesca)
    if not nombres_posibles:
        for archivo in archivos:
            if archivo.endswith("_D_strip4.bmp") and not archivo.endswith("_P_D_strip4.bmp"):
                nombre = archivo.replace("_D_strip4.bmp", "")
                nombres_posibles.add(nombre)
    
    if not nombres_posibles:
        nombre = input("\nNo se detectó el nombre del personaje automáticamente.\n"
                      "Ingresa el nombre del personaje: ").strip()
        if not nombre:
            print(f"{RED}Error: Debes proporcionar un nombre{RESET}")
            return
    elif len(nombres_posibles) == 1:
        nombre = nombres_posibles.pop()
        print(f"\n✓ Personaje detectado: {nombre}")
    else:
        print(f"\n⚠️  Se detectaron múltiples nombres posibles: {nombres_posibles}")
        nombre = input("Ingresa el nombre correcto del personaje: ").strip()
        if not nombre:
            print(f"{RED}Error: Debes seleccionar un nombre{RESET}")
            return
    
    # Verificar
    verificar_sprite_set(carpeta, nombre)

if __name__ == "__main__":
    main()
