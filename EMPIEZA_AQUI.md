# 🚀 EMPIEZA AQUÍ - Sprites Personalizados Pokémon Reloaded

## 👋 ¡Hola!

Quieres crear un sprite personalizado como el personaje tipo Kirito que mostraste. Aquí está todo lo que necesitas, **organizado por pasos**.

---

## 📍 Paso 1: Lee esto primero
👉 **`COMO_USAR.md`** ← EMPIEZA AQUÍ

Este archivo te da un tutorial rápido de 5 minutos.

---

## 📍 Paso 2: Genera tus plantillas

Abre PowerShell o CMD en esta carpeta y ejecuta:

```bash
python crear_plantillas_sprite.py
```

**¿No tienes Python?**
1. Descarga: https://www.python.org/downloads/
2. Durante instalación marca "Add Python to PATH"
3. Instala Pillow: `pip install pillow`

El script te preguntará el nombre de tu personaje (ej: "Kirito") y generará automáticamente 11 archivos BMP con las dimensiones correctas.

---

## 📍 Paso 3: Dibuja tus sprites

Abre los archivos BMP generados en:
- Piskel (online): https://www.piskelapp.com/
- GIMP (descarga): https://www.gimp.org/
- O cualquier editor de imágenes

**Importante**:
- El fondo magenta (#FF00FF) es para transparencia (NO lo cambies)
- Walking sprites: 76×31 píxeles (4 frames de 19×31)
- Battle sprite: 80×80 píxeles

**¿No sabes qué dibujar en cada archivo?**
Lee → `EXPLICACION_VISUAL.md` para ver qué representa cada archivo

---

## 📍 Paso 4: Verifica tus sprites (opcional pero recomendado)

Antes de empaquetar, verifica que todo esté correcto:

```bash
python verificar_sprites.py "Plantillas_TuNombre"
```

Este script verificará:
- ✓ Que todos los 11 archivos existan
- ✓ Que tengan las dimensiones correctas
- ✓ Que tengan fondo magenta para transparencia

## 📍 Paso 5: Empaqueta y prueba

1. Selecciona todos los archivos BMP que editaste
2. Clic derecho → "Enviar a" → "Carpeta comprimida"
3. Renombra el ZIP (ej: "Kirito.zip")
4. En Pokémon Reloaded: "Cargar aspecto propio (.zip)"
5. ¡Prueba tu personaje!

---

## 📚 Documentación Adicional

Una vez que hayas empezado, consulta estos archivos según necesites:

| Archivo | Cuándo leerlo |
|---------|---------------|
| `COMO_USAR.md` | **PRIMERO** - Tutorial rápido |
| `EXPLICACION_VISUAL.md` | Cuando no entiendas qué es cada archivo |
| `GUIA_SPRITES_PERSONALIZADOS.md` | Para detalles técnicos completos |
| `README_SPRITES.md` | Resumen general del proyecto |

---

## 🎯 Checklist Rápido

- [ ] Leí `COMO_USAR.md`
- [ ] Instalé Python y Pillow
- [ ] Ejecuté `python crear_plantillas_sprite.py`
- [ ] Generé plantillas con mi nombre de personaje
- [ ] Dibujé el battle sprite (80×80)
- [ ] Dibujé los 10 walking sprites (76×31 cada uno)
- [ ] Verifiqué que el fondo sea magenta (#FF00FF)
- [ ] Ejecuté `python verificar_sprites.py` para verificar
- [ ] ¡Todo pasó la verificación! ✓
- [ ] Comprimí todos los archivos en un ZIP
- [ ] Cargué el ZIP en el juego
- [ ] ¡Funciona! 🎉

---

## 💡 Resumen Ultra-Rápido

```
1. python crear_plantillas_sprite.py
2. Ingresa nombre: "Kirito"
3. Abre Plantillas_Kirito/spr_Kirito.bmp
4. Dibuja personaje en 80×80 píxeles
5. Abre los otros 10 archivos *_strip4.bmp
6. Dibuja 4 frames de animación en cada uno (19×31 por frame)
7. python verificar_sprites.py "Plantillas_Kirito"
8. Comprime todo en Kirito.zip
9. Carga en el juego
10. ¡Listo!
```

---

## 🆘 ¿Problemas?

| Si tienes este problema... | Mira este archivo... |
|----------------------------|----------------------|
| "No entiendo los archivos" | `EXPLICACION_VISUAL.md` |
| "Algo no funciona en el juego" | `GUIA_SPRITES_PERSONALIZADOS.md` → Problemas Comunes |
| "¿Qué dimensiones uso?" | `README_SPRITES.md` → Dimensiones |
| "No tengo Python" | `COMO_USAR.md` → Opción 1 |

---

## 🎨 Sprites de Referencia

Para inspirarte o usarlos como base, mira los sprites originales del juego:

```
D:\reloaded\Proyecto Reloaded The Last Beta 1.9.3.2 x64\data\char_custom\
```

Ahí encontrarás los sprites de Kate y Mark que puedes abrir y estudiar.

---

## 🏁 ¡Listo para empezar!

**Tu siguiente paso**: Abre `COMO_USAR.md` y sigue las instrucciones.

¡Buena suerte creando tu sprite personalizado! 🎮✨

---

*Creado con ❤️ para ayudarte a personalizar Pokémon Reloaded*
