# 🎨 Creador de Sprites Personalizados - Pokémon Reloaded

## 📋 ¿Qué es esto?

Herramientas y guías para crear sprites personalizados para Pokémon Reloaded, como el personaje tipo Kirito que mostraste en tu imagen.

## 🗂️ Archivos Incluidos

| Archivo | Descripción |
|---------|-------------|
| `crear_plantillas_sprite.py` | Script Python que genera automáticamente plantillas BMP con las dimensiones correctas |
| `GUIA_SPRITES_PERSONALIZADOS.md` | Guía completa y detallada con todas las especificaciones técnicas |
| `EXPLICACION_VISUAL.md` | Explicación visual de cada tipo de sprite y cómo se relaciona con tu imagen |
| `COMO_USAR.md` | Tutorial paso a paso rápido para empezar |

## ⚡ Inicio Rápido (5 minutos)

### 1. Genera las plantillas
```bash
# Instala Python si no lo tienes: https://www.python.org/downloads/

# Instala Pillow
pip install pillow

# Genera tus plantillas
python crear_plantillas_sprite.py
```

Cuando te pregunte, ingresa el nombre de tu personaje (ej: "Kirito")

### 2. Edita los sprites
Se creará una carpeta `Plantillas_TuNombre` con 11 archivos BMP:
- 10 archivos de movimiento (76×31 píxeles cada uno)
- 1 archivo de batalla (80×80 píxeles)

Abre cada archivo y dibuja tu personaje. El fondo magenta (#FF00FF) es para transparencia.

### 3. Empaqueta
1. Selecciona todos los archivos BMP editados
2. Comprime en un archivo ZIP
3. Renombra el ZIP con el nombre de tu personaje

### 4. Carga en el juego
1. Abre Pokémon Reloaded
2. Ve a "Cargar aspecto propio (.zip)"
3. Selecciona tu archivo ZIP
4. ¡Disfruta tu personaje personalizado!

## 📚 Documentación Completa

- **¿Primera vez?** → Lee `COMO_USAR.md`
- **¿Necesitas detalles técnicos?** → Lee `GUIA_SPRITES_PERSONALIZADOS.md`
- **¿Qué significa cada archivo?** → Lee `EXPLICACION_VISUAL.md`

## 🎯 Estructura de Archivos Necesarios

Para un personaje llamado "Kirito":

```
Kirito.zip
├── Kirito_D_strip4.bmp       ← Caminar hacia abajo (FRONT)
├── Kirito_U_strip4.bmp       ← Caminar hacia arriba (BACK)
├── Kirito_R_strip4.bmp       ← Caminar hacia derecha (RIGHT)
├── Kirito_DB_strip4.bmp      ← Correr hacia abajo
├── Kirito_UB_strip4.bmp      ← Correr hacia arriba
├── Kirito_RB_strip4.bmp      ← Correr hacia derecha
├── Kirito_P_D_strip4.bmp     ← Pescar hacia abajo
├── Kirito_P_U_strip4.bmp     ← Pescar hacia arriba
├── Kirito_P_R_strip4.bmp     ← Pescar hacia derecha
├── Kirito_Gira_strip4.bmp    ← Animación de giro
└── spr_Kirito.bmp            ← Sprite de batalla (80×80)
```

## 🎨 Dimensiones

- **Walking sprites**: 76×31 píxeles (4 frames de 19×31 cada uno)
- **Battle sprite**: 80×80 píxeles
- **Formato**: BMP (Bitmap) de 24 bits
- **Transparencia**: Color magenta (#FF00FF o RGB: 255,0,255)

## 🛠️ Editores Recomendados

- **Principiantes**: Piskel (online, gratis) → https://www.piskelapp.com/
- **Intermedio**: GIMP (gratis) → https://www.gimp.org/
- **Avanzado**: Aseprite (de pago) → https://www.aseprite.org/

## 💡 Tips Importantes

1. **Fondo magenta obligatorio**: Todo lo magenta será transparente
2. **No uses magenta en tu personaje**: Se volverá invisible
3. **Mantén el estilo chibi**: Cabeza grande (~40%), cuerpo pequeño
4. **4 frames por animación**: Neutral, paso izquierdo, neutral, paso derecho
5. **Estudia los sprites existentes**: Revisa Kate/Mark en la carpeta `char_custom` del juego

## 🔍 Sprites de Referencia

Los sprites originales del juego están en:
```
D:\reloaded\Proyecto Reloaded The Last Beta 1.9.3.2 x64\data\char_custom\
```

Puedes abrirlos para ver exactamente cómo están hechos.

## ❓ Preguntas Frecuentes

### ¿Tengo que crear los 11 archivos?
Sí, el juego necesita los 11 archivos para funcionar correctamente.

### ¿Puedo simplificar el proceso?
Sí, puedes copiar el mismo sprite para las variantes:
- Copia `_D_strip4` como `_DB_strip4` y `_P_D_strip4`
- Repite para U y R

### ¿Qué pasa si no sé dibujar?
- Usa los sprites de Kate/Mark como base
- Modifica colores y pequeños detalles
- O busca sprite sheets en internet (asegúrate de que sean libres de usar)

### ¿El personaje puede ser de cualquier tamaño?
No, debe respetar las dimensiones exactas:
- Walking: 19×31 píxeles por frame
- Battle: 80×80 píxeles

### ¿Puedo usar PNG en vez de BMP?
No, el juego requiere formato BMP específicamente.

## 🐛 Solución de Problemas

| Problema | Solución |
|----------|----------|
| El sprite no se carga | Verifica que el fondo sea magenta puro (#FF00FF) |
| El personaje se ve cortado | Revisa las dimensiones exactas |
| La animación no funciona | Asegúrate de tener 4 frames horizontales |
| El ZIP no se carga | Archivos deben estar en la raíz del ZIP, no en subcarpeta |
| Sprite se ve pixelado/borroso | No redimensiones, dibuja pixel por pixel |

## 📞 Soporte

Si tienes problemas:
1. Revisa la documentación en este repositorio
2. Verifica que seguiste todos los pasos
3. Compara tus archivos con los de Kate/Mark en el juego

## 🎓 Recursos Adicionales

- **Paletas de colores**: https://lospec.com/palette-list
- **Tutorial de pixel art**: https://blog.studiominiboss.com/pixelart
- **Comunidad de pixel art**: https://pixeljoint.com/

## 📄 Licencia

Estas herramientas son para uso personal con Pokémon Reloaded.
Respeta los derechos de autor de los sprites que uses como referencia.

---

**¡Buena suerte creando tu sprite personalizado!** 🎨✨

Si necesitas ayuda adicional, consulta los archivos de documentación detallada.
